/**
 * Train data enrichment service
 * 
 * Enriches train position data with journey information (origin, destination, delay).
 * Uses TrainAnnouncement (v1.9) filtered to specific train numbers from position data,
 * and TrainStation for human-readable station name resolution.
 * 
 * Key design: we query announcements only for trains we see on the map (IN filter),
 * which guarantees coverage instead of hoping our trains appear in a random 15K batch.
 */

export interface JourneyInfo {
  origin?: string;
  destination?: string;
  nextStop?: string;
  delayMinutes?: number;
  currentLocation?: string;
  productInfo?: string; // e.g. "SJ Snabbtåg", "Västtågen"
  trainOwner?: string;
  scheduledDeparture?: string; // ISO timestamp of first departure
  hasReachedDestination?: boolean; // true if train is at its final stop
  hasDeparted?: boolean; // true if train has left its origin
}

/** Structured location from TrainAnnouncement v1.9 */
interface LocationRef {
  LocationName: string;
  Priority: number;
  Order: number;
}

interface AnnounceEvent {
  AdvertisedTrainIdent?: string;
  LocationSignature?: string;
  FromLocation?: LocationRef[];
  ToLocation?: LocationRef[];
  AdvertisedTimeAtLocation?: string;
  EstimatedTimeAtLocation?: string;
  TimeAtLocation?: string; // actual time (when train has passed)
  ActivityType?: string; // "Avgang" or "Ankomst"
  TrainOwner?: string;
  ProductInformation?: { Code: string; Description: string }[];
  TypeOfTraffic?: { Code: string; Description: string }[];
  ScheduledDepartureDateTime?: string;
}

// ──────────────────────────────────────────────
// Station name resolution
// ──────────────────────────────────────────────

let stationNameCache: Map<string, string> | null = null;
let stationCacheTime = 0;
const STATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

async function getStationNameMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (stationNameCache && now - stationCacheTime < STATION_CACHE_TTL_MS) {
    return stationNameCache;
  }

  try {
    console.log('[Enrichment] Fetching station names...');
    const response = await fetch('https://api.trafikinfo.trafikverket.se/v2/data.json', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: `
<REQUEST>
  <LOGIN authenticationkey="${process.env.TRAFIKVERKET_API_KEY}" />
  <QUERY objecttype="TrainStation" schemaversion="1" limit="10000">
    <INCLUDE>LocationSignature</INCLUDE>
    <INCLUDE>AdvertisedLocationName</INCLUDE>
    <FILTER>
      <EQ name="Advertised" value="true" />
    </FILTER>
  </QUERY>
</REQUEST>`.trim(),
    });

    if (!response.ok) {
      console.error(`[Enrichment] TrainStation API error: ${response.status}`);
      return stationNameCache ?? new Map();
    }

    const data = await response.json();
    const stations = data.RESPONSE?.RESULT?.[0]?.TrainStation || [];
    const map = new Map<string, string>();
    for (const s of stations) {
      if (s.LocationSignature && s.AdvertisedLocationName) {
        map.set(s.LocationSignature, s.AdvertisedLocationName);
      }
    }

    console.log(`[Enrichment] Loaded ${map.size} station names`);
    stationNameCache = map;
    stationCacheTime = now;
    return map;
  } catch (error) {
    console.error('[Enrichment] Failed to fetch station names:', error);
    return stationNameCache ?? new Map();
  }
}

function resolveStationName(
  code: string | undefined,
  stationNames: Map<string, string>
): string | undefined {
  if (!code) return undefined;
  return stationNames.get(code) || code;
}

// ──────────────────────────────────────────────
// Journey extraction
// ──────────────────────────────────────────────

function extractJourneyInfo(
  trainNumber: string,
  announcements: AnnounceEvent[],
  stationNames: Map<string, string>
): JourneyInfo {
  const trainEvents = announcements.filter(
    (e) => e.AdvertisedTrainIdent === trainNumber
  );

  if (trainEvents.length === 0) {
    return {};
  }

  // Sort by scheduled time
  const sorted = trainEvents.sort((a, b) => {
    const timeA = new Date(a.AdvertisedTimeAtLocation || '').getTime();
    const timeB = new Date(b.AdvertisedTimeAtLocation || '').getTime();
    return timeA - timeB;
  });

  // Origin: first departure event's FromLocation, fallback to first event's location
  const firstDeparture = sorted.find((e) => e.ActivityType === 'Avgang') || sorted[0];
  const originCode =
    firstDeparture?.FromLocation?.[0]?.LocationName ||
    sorted[0]?.LocationSignature;
  const origin = resolveStationName(originCode, stationNames);

  // Destination: last event's ToLocation
  const destCode = sorted[sorted.length - 1]?.ToLocation?.[0]?.LocationName;
  const destination = resolveStationName(destCode, stationNames);

  // Product info from first event
  const productInfo = sorted[0]?.ProductInformation?.[0]?.Description;
  const trainOwner = sorted[0]?.TrainOwner;

  // Walk through events to find next stop, delay, and active status
  const now = new Date();
  let nextStop: string | undefined;
  let currentLocation: string | undefined;
  let delayMinutes: number | undefined;
  let lastPassedIndex = -1;

  for (let i = 0; i < sorted.length; i++) {
    const event = sorted[i];
    const scheduledTime = new Date(event.AdvertisedTimeAtLocation || '');

    // A stop is "passed" if it has a TimeAtLocation (actual time recorded)
    // OR if its scheduled time is in the past
    const hasPassed = event.TimeAtLocation || scheduledTime <= now;

    if (hasPassed) {
      lastPassedIndex = i;
      currentLocation = resolveStationName(event.LocationSignature, stationNames);

      // Calculate delay from actual vs scheduled
      if (event.TimeAtLocation) {
        const actualTime = new Date(event.TimeAtLocation);
        delayMinutes = Math.round((actualTime.getTime() - scheduledTime.getTime()) / 60000);
      } else if (event.EstimatedTimeAtLocation) {
        const estimatedTime = new Date(event.EstimatedTimeAtLocation);
        delayMinutes = Math.round((estimatedTime.getTime() - scheduledTime.getTime()) / 60000);
      }
    } else if (!nextStop) {
      // First future stop — but skip if it's the origin (train hasn't departed yet)
      const stopName = resolveStationName(event.LocationSignature, stationNames);
      if (stopName && stopName === origin && lastPassedIndex < 0) {
        // This is the origin and train hasn't departed; skip to find the real next stop
      } else {
        nextStop = stopName;
      }
      // Use estimated delay for future stop if no past delay calculated
      if (event.EstimatedTimeAtLocation && delayMinutes === undefined) {
        const estimatedTime = new Date(event.EstimatedTimeAtLocation);
        delayMinutes = Math.round((estimatedTime.getTime() - scheduledTime.getTime()) / 60000);
      }
    }
  }

  // If no delay info was found at all, default to 0 (on time)
  // - Train has passed at least one stop (active), OR
  // - Train has announcements (it's scheduled in the system)
  if (delayMinutes === undefined && (lastPassedIndex >= 0 || trainEvents.length > 0)) {
    delayMinutes = 0;
  }

  // Check if train has departed (passed at least the first stop)
  const hasDeparted = lastPassedIndex >= 0;

  // Check if train has reached its final destination
  // (last arrival event has been passed)
  const lastEvent = sorted[sorted.length - 1];
  const lastIsArrival = lastEvent?.ActivityType === 'Ankomst';
  const hasReachedDestination =
    lastIsArrival && lastPassedIndex === sorted.length - 1;

  const scheduledDeparture =
    sorted[0]?.ScheduledDepartureDateTime || sorted[0]?.AdvertisedTimeAtLocation;

  return {
    origin,
    destination,
    nextStop,
    delayMinutes,
    currentLocation,
    productInfo,
    trainOwner,
    scheduledDeparture,
    hasDeparted,
    hasReachedDestination,
  };
}

// ──────────────────────────────────────────────
// Announcement fetching — batched by train number
// ──────────────────────────────────────────────

const BATCH_SIZE = 100; // Max train numbers per IN query

/**
 * Fetch announcements for a specific batch of train numbers.
 * Uses the IN operator to only get data for trains we have positions for.
 * Time window: 6h past to 12h ahead covers active journeys without overflow.
 */
async function fetchAnnouncementsForBatch(
  trainNumbers: string[]
): Promise<AnnounceEvent[]> {
  if (trainNumbers.length === 0) return [];

  const inValue = trainNumbers.join(', ');

  try {
    const response = await fetch('https://api.trafikinfo.trafikverket.se/v2/data.json', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: `
<REQUEST>
  <LOGIN authenticationkey="${process.env.TRAFIKVERKET_API_KEY}" />
  <QUERY objecttype="TrainAnnouncement" schemaversion="1.9" limit="15000">
    <FILTER>
      <AND>
        <IN name="AdvertisedTrainIdent" value="${inValue}" />
        <GT name="AdvertisedTimeAtLocation" value="$dateadd(-0.06:00:00)" />
        <LT name="AdvertisedTimeAtLocation" value="$dateadd(0.12:00:00)" />
      </AND>
    </FILTER>
    <INCLUDE>AdvertisedTrainIdent</INCLUDE>
    <INCLUDE>LocationSignature</INCLUDE>
    <INCLUDE>FromLocation</INCLUDE>
    <INCLUDE>ToLocation</INCLUDE>
    <INCLUDE>AdvertisedTimeAtLocation</INCLUDE>
    <INCLUDE>EstimatedTimeAtLocation</INCLUDE>
    <INCLUDE>TimeAtLocation</INCLUDE>
    <INCLUDE>ActivityType</INCLUDE>
    <INCLUDE>TrainOwner</INCLUDE>
    <INCLUDE>ProductInformation</INCLUDE>
    <INCLUDE>ScheduledDepartureDateTime</INCLUDE>
  </QUERY>
</REQUEST>`.trim(),
    });

    if (!response.ok) {
      console.error(`[Enrichment] Batch API error: ${response.status}`);
      return [];
    }

    const data = await response.json();
    return data.RESPONSE?.RESULT?.[0]?.TrainAnnouncement || [];
  } catch (error) {
    console.error('[Enrichment] Batch fetch failed:', error);
    return [];
  }
}

/**
 * Fetch announcements for all trains by batching IN queries.
 * Collects both AdvertisedTrainNumber and OperationalTrainNumber from raw position data.
 */
async function fetchAllAnnouncements(
  rawTrains: any[]
): Promise<AnnounceEvent[]> {
  // Collect all unique train numbers from position data
  const trainNumbers = new Set<string>();
  for (const raw of rawTrains) {
    const advertised = raw.AdvertisedTrainNumber;
    const operational = raw.OperationalTrainNumber;
    if (advertised) trainNumbers.add(String(advertised));
    if (operational) trainNumbers.add(String(operational));
  }

  const allNumbers = Array.from(trainNumbers);
  console.log(`[Enrichment] Querying announcements for ${allNumbers.length} unique train numbers in batches of ${BATCH_SIZE}...`);

  // Split into batches
  const batches: string[][] = [];
  for (let i = 0; i < allNumbers.length; i += BATCH_SIZE) {
    batches.push(allNumbers.slice(i, i + BATCH_SIZE));
  }

  // Fetch all batches in parallel (max 5 concurrent to be nice to the API)
  const MAX_CONCURRENT = 5;
  const allAnnouncements: AnnounceEvent[] = [];

  for (let i = 0; i < batches.length; i += MAX_CONCURRENT) {
    const chunk = batches.slice(i, i + MAX_CONCURRENT);
    const results = await Promise.all(chunk.map(fetchAnnouncementsForBatch));
    for (const batch of results) {
      allAnnouncements.push(...batch);
    }
  }

  console.log(`[Enrichment] Fetched ${allAnnouncements.length} announcement events across ${batches.length} batches`);
  return allAnnouncements;
}

// ──────────────────────────────────────────────
// Journey map building
// ──────────────────────────────────────────────

function buildJourneyMap(
  announcements: AnnounceEvent[],
  stationNames: Map<string, string>
): Map<string, JourneyInfo> {
  const map = new Map<string, JourneyInfo>();

  const trainIdentifiers = new Set<string>();
  for (const event of announcements) {
    if (event.AdvertisedTrainIdent) {
      trainIdentifiers.add(String(event.AdvertisedTrainIdent));
    }
  }

  let enrichedCount = 0;
  for (const trainNumber of trainIdentifiers) {
    const journey = extractJourneyInfo(trainNumber, announcements, stationNames);
    if (journey.origin || journey.destination) {
      enrichedCount++;
    }
    map.set(trainNumber, journey);

    // Also map by numeric-only variant for matching flexibility
    const numericPart = trainNumber.replace(/\D/g, '');
    if (numericPart && numericPart !== trainNumber) {
      map.set(numericPart, journey);
    }
  }

  console.log(`[Enrichment] Built journey map for ${trainIdentifiers.size} trains (${enrichedCount} with origin/destination)`);

  // Log sample journeys
  let sampleCount = 0;
  for (const trainNumber of trainIdentifiers) {
    if (sampleCount >= 5) break;
    const journey = map.get(trainNumber);
    if (journey?.origin || journey?.destination) {
      console.log(`[Enrichment] Sample - Train ${trainNumber}: ${journey.origin} → ${journey.destination} (delay: ${journey.delayMinutes ?? '?'}min, product: ${journey.productInfo ?? '-'})`);
      sampleCount++;
    }
  }

  return map;
}

// ──────────────────────────────────────────────
// Public API
// ──────────────────────────────────────────────

/**
 * Enrich train data by fetching announcements for the specific trains
 * we have position data for, plus station names for human-readable output.
 */
export async function enrichTrainData(
  rawTrains: any[]
): Promise<Map<string, JourneyInfo>> {
  // Fetch station names and announcements in parallel
  const [stationNames, announcements] = await Promise.all([
    getStationNameMap(),
    fetchAllAnnouncements(rawTrains),
  ]);

  return buildJourneyMap(announcements, stationNames);
}

/**
 * Get journey info for a specific train.
 * Uses cached journey map, refreshed every 2 minutes.
 */
let cachedJourneyMap: Map<string, JourneyInfo> | null = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 120000; // 2 minutes

export async function getJourneyInfo(
  train: any
): Promise<JourneyInfo | undefined> {
  const trainNumber =
    train.OperationalTrainNumber ||
    train.AdvertisedTrainNumber ||
    train.TrainNumber;

  if (!trainNumber) return undefined;

  const now = Date.now();
  const needsRefresh = !cachedJourneyMap || now - lastCacheTime > CACHE_TTL_MS;

  if (needsRefresh) {
    console.log('[Enrichment] Refreshing journey map...');
    cachedJourneyMap = await enrichTrainData([]);
    lastCacheTime = now;
  }

  return cachedJourneyMap?.get(String(trainNumber));
}
