/**
 * Train data orchestration
 * 
 * Coordinates mock vs. live data fetching.
 * Handles normalization, enrichment, classification, and stats derivation.
 */

import { NormalizedTrain, TrainStats } from '@/lib/types/train';
import { fetchMockTrains } from './mock';
import TrafikverketClient from './client';
import { normalizeTrainBatch } from './adapter';
import { filterTrainsByClassification } from '@/lib/classification/longDistance';
import { deriveTrainStats } from '@/lib/stats/summary';
import { enrichTrainData, JourneyInfo } from './enrichment';

export async function fetchAndProcessTrains(): Promise<{
  trains: NormalizedTrain[];
  stats: TrainStats;
  source: 'mock' | 'live';
  error?: string;
}> {
  const source = process.env.NEXT_PUBLIC_TRAIN_DATA_SOURCE || 'mock';
  const apiKey = process.env.TRAFIKVERKET_API_KEY;
  
  console.log(`[Data] Using source: ${source}`);
  console.log(`[Data] API key available: ${apiKey ? 'YES' : 'NO'}`);
  console.log(`[Data] API key length: ${apiKey?.length || 0}`);

  try {
    let rawTrains: any[] = [];

    if (source === 'live') {
      if (!apiKey) {
        console.warn(
          '[Data] TRAFIKVERKET_API_KEY not set; falling back to mock mode'
        );
        return fetchAndProcessTrains_Mock();
      }

      try {
        console.log('[Data] Fetching from live Trafikverket API...');
        const client = new TrafikverketClient(apiKey);
        rawTrains = await client.fetchTrainPositions();
        console.log(`[Data] Got ${rawTrains.length} raw train records from live API`);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error('[Data] Live fetch failed:', errorMsg);
        console.warn('[Data] Note: If error is "ObjectType TrainPosition does not exists", your API key may not have permission for real-time train positions.');
        console.warn('[Data] Please verify your Trafikverket API permissions at: https://www.trafikverket.se/tjanster/oppna-data/');
        console.warn('[Data] Falling back to mock mode...');
        // Fallback to mock on error
        return fetchAndProcessTrains_Mock();
      }

      // Normalize
      const normalized = normalizeTrainBatch(rawTrains);
      console.log(`[Data] Normalized to ${normalized.length} trains`);

      // Enrich with journey data (origin, destination, delay)
      console.log('[Data] Enriching with journey data...');
      const journeyMap = await enrichTrainData(rawTrains);
      console.log(`[Data] Journey map size: ${journeyMap.size}`);
      
      let matchedCount = 0;
      const enriched = normalized.map((train) => {
        const trainNumber = train.trainNumber;
        if (!trainNumber) return train;

        // Try exact match on trainNumber (now AdvertisedTrainNumber preferred)
        let journey: JourneyInfo | undefined = journeyMap.get(trainNumber);
        let matchType = journey ? 'exact' : 'none';

        // Try OperationalTrainNumber from raw record (different from Advertised)
        if (!journey) {
          const raw = train.rawSource as any;
          const operational = raw?.OperationalTrainNumber;
          if (operational) {
            journey = journeyMap.get(String(operational));
            matchType = journey ? 'operational' : 'none';
          }
        }

        // Try numeric-only fallback
        if (!journey) {
          const numericOnly = trainNumber.replace(/\D/g, '');
          if (numericOnly) {
            journey = journeyMap.get(numericOnly);
            matchType = journey ? 'numeric-only' : 'none';
          }
        }

        if (journey) {
          matchedCount++;
          return {
            ...train,
            origin: journey.origin || train.origin,
            destination: journey.destination || train.destination,
            nextStop: journey.nextStop || train.nextStop,
            delayMinutes: journey.delayMinutes ?? train.delayMinutes,
            serviceType: journey.productInfo || train.serviceType,
            // Stash journey metadata for active-train filtering
            _hasReachedDestination: journey.hasReachedDestination,
            _hasDeparted: journey.hasDeparted,
          };
        }
        return train;
      });
      console.log(`[Data] Enriched ${matchedCount}/${enriched.length} trains with journey data`);

      // Filter to only active/en-route trains:
      // Remove trains that have reached their final destination
      // Remove trains that haven't departed yet (speed 0, no departure recorded)
      // Remove unenriched stationary trains (no journey data, not moving)
      const activeTrains = enriched.filter((train: any) => {
        // If enriched and has reached destination → remove
        if (train._hasReachedDestination === true) return false;
        // If enriched and hasn't departed yet → remove
        if (train._hasDeparted === false && train.speed === 0) return false;
        // If not enriched (no origin) and stationary → remove (parked/depot trains)
        if (!train.origin && (train.speed === 0 || train.speed === undefined || train.speed === null)) return false;
        // Keep everything else
        return true;
      });
      // Clean up internal metadata
      const cleanedTrains = activeTrains.map((train: any) => {
        const { _hasReachedDestination, _hasDeparted, ...rest } = train;
        return rest as NormalizedTrain;
      });
      console.log(`[Data] Active trains: ${cleanedTrains.length}/${enriched.length} (filtered ${enriched.length - cleanedTrains.length} arrived/not-departed)`);

      // Classify (filter to long-distance)
      const classified = filterTrainsByClassification(cleanedTrains);
      console.log(`[Data] Classified to ${classified.length} long-distance trains`);

      // Derive stats
      const stats = deriveTrainStats(classified);

      return {
        trains: classified,
        stats,
        source: 'live',
      };
    }

    // Default: mock mode
    return fetchAndProcessTrains_Mock();
  } catch (error) {
    console.error('[Data] Processing error:', error);
    return {
      trains: [],
      stats: {
        totalTrains: 0,
        averageDelayMinutes: 0,
        trainsByOperator: {},
        trainsByStatus: { onTime: 0, delayed: 0, unknown: 0 },
      },
      source: 'mock',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function fetchAndProcessTrains_Mock(): Promise<{
  trains: NormalizedTrain[];
  stats: TrainStats;
  source: 'mock';
}> {
  console.log('[Data] Using MOCK mode');
  const trains = await fetchMockTrains();
  console.log(`[Data] Generated ${trains.length} mock trains`);

  // Classify (filter to long-distance)
  const classified = filterTrainsByClassification(trains);

  // Derive stats
  const stats = deriveTrainStats(classified);

  return {
    trains: classified,
    stats,
    source: 'mock',
  };
}
