/**
 * Trafikverket adapter
 * 
 * Converts raw Trafikverket API responses into normalized NormalizedTrain objects.
 * This layer handles:
 * - Defensive extraction (fields that might not exist)
 * - Type coercion and validation
 * - Missing field handling
 * - Graceful degradation if source fields change
 * 
 * KEY PRINCIPLE: Uncertainty in external schema stays here; never leaks to UI.
 */

import { NormalizedTrain } from '@/lib/types/train';
import { TrafikverketRawTrain } from './client';

/**
 * Safely extract a field from a raw object
 * Returns the value if it exists and is of the expected type, otherwise undefined
 */
function safeGet<T>(
  obj: unknown,
  key: string,
  type: 'string' | 'number' | 'object'
): T | undefined {
  if (typeof obj !== 'object' || obj === null) return undefined;

  const value = (obj as Record<string, unknown>)[key];
  if (value === undefined || value === null) return undefined;

  if (typeof value !== type) return undefined;

  return value as T;
}

/**
 * Parse latitude from raw train data
 * Trafikverket likely provides as number or string
 */
function parseLatitude(raw: TrafikverketRawTrain): number | undefined {
  const lat =
    safeGet<number>(raw, 'Latitude', 'number') ||
    parseFloat(safeGet<string>(raw, 'Latitude', 'string') ?? '');

  return lat && !isNaN(lat) && lat > 55 && lat < 70 ? lat : undefined;
}

/**
 * Parse longitude from raw train data
 * Trafikverket likely provides as number or string
 */
function parseLongitude(raw: TrafikverketRawTrain): number | undefined {
  const lon =
    safeGet<number>(raw, 'Longitude', 'number') ||
    parseFloat(safeGet<string>(raw, 'Longitude', 'string') ?? '');

  return lon && !isNaN(lon) && lon > 10 && lon < 25 ? lon : undefined;
}

/**
 * Parse bearing (heading) from raw train data
 * May not be present; optional.
 */
function parseBearing(raw: TrafikverketRawTrain): number | undefined {
  const bearing =
    safeGet<number>(raw, 'Bearing', 'number') ||
    parseFloat(safeGet<string>(raw, 'Bearing', 'string') ?? '');

  return bearing && !isNaN(bearing) && bearing >= 0 && bearing <= 360
    ? bearing
    : undefined;
}

/**
 * Parse speed from raw train data
 * May not be present; optional.
 */
function parseSpeed(raw: TrafikverketRawTrain): number | undefined {
  const speed =
    safeGet<number>(raw, 'Speed', 'number') ||
    parseFloat(safeGet<string>(raw, 'Speed', 'string') ?? '');

  return speed !== undefined && !isNaN(speed) && speed >= 0 && speed <= 350 ? speed : undefined;
}

/**
 * Parse train number
 * Trafikverket uses OperationalTrainNumber in the real API
 */
function parseTrainNumber(raw: TrafikverketRawTrain): string | undefined {
  // Prefer AdvertisedTrainNumber — it matches AdvertisedTrainIdent in announcements
  return (
    safeGet<string>(raw, 'AdvertisedTrainNumber', 'string') ||
    safeGet<string>(raw, 'OperationalTrainNumber', 'string') ||
    safeGet<string>(raw, 'TrainNumber', 'string')
  );
}

/**
 * Parse operator/owner name
 * Trafikverket TrainPosition endpoint doesn't provide operator info
 * Try to infer from train number patterns or use fallback "Unknown"
 */
function parseOperator(raw: TrafikverketRawTrain): string | undefined {
  // Try explicit fields first
  const explicit =
    safeGet<string>(raw, 'TrainOwner', 'string') ||
    safeGet<string>(raw, 'TrainOperator', 'string');
  
  if (explicit) return explicit;

  // Infer from train number patterns
  const trainNumber = safeGet<string>(raw, 'OperationalTrainNumber', 'string') ||
                      safeGet<string>(raw, 'AdvertisedTrainNumber', 'string');
  
  if (trainNumber) {
    const num = parseInt(trainNumber, 10);
    
    // Common Swedish train number ranges by operator
    // SJ: 1-999, 1000-1999, 9000-9999
    if (num >= 1 && num <= 999) return 'SJ';
    if (num >= 1000 && num <= 1999) return 'SJ';
    if (num >= 9000 && num <= 9999) return 'SJ';
    
    // MTR (previously Arriva): 2000-2999
    if (num >= 2000 && num <= 2999) return 'MTR';
    
    // Snälltåget: 5000-5999
    if (num >= 5000 && num <= 5999) return 'Snälltåget';
    
    // Regional etc: 3000-4999, 6000-8999
    // Assume they're regional/commuter
  }
  
  return undefined;
}

/**
 * Parse last updated timestamp
 * Trafikverket uses ModifiedTime in the real API
 */
function parseLastUpdated(raw: TrafikverketRawTrain): string {
  const timestamp =
    safeGet<string>(raw, 'ModifiedTime', 'string') ||
    safeGet<string>(raw, 'LastUpdatedDateTime', 'string');
  
  if (timestamp) {
    try {
      // Validate it's valid ISO string
      new Date(timestamp);
      return timestamp;
    } catch {
      // Fall through
    }
  }
  return new Date().toISOString();
}

/**
 * Generate a unique ID for a train
 * Based on train number + operator for uniqueness
 */
function generateId(raw: TrafikverketRawTrain): string {
  const trainNumber = parseTrainNumber(raw);
  const operator = parseOperator(raw);
  if (trainNumber && operator) {
    return `${operator.toLowerCase()}-${trainNumber}`;
  }
  // Fallback: use a hash of the object
  return `train-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Normalize a single raw train record
 * Returns undefined if the record is missing critical fields (lat/lon)
 */
export function normalizeTrainRecord(raw: TrafikverketRawTrain): NormalizedTrain | undefined {
  const lat = parseLatitude(raw);
  const lon = parseLongitude(raw);

  // Critical fields: must have position
  if (lat === undefined || lon === undefined) {
    console.warn('[Adapter] Train missing lat/lon:', raw);
    return undefined;
  }

  const trainNumber = parseTrainNumber(raw);
  const operator = parseOperator(raw);

  const normalized = {
    id: generateId(raw),
    lat,
    lon,
    bearing: parseBearing(raw),
    speed: parseSpeed(raw),
    operator,
    serviceType: 'LongDistance', // Trafikverket API doesn't provide this; classification layer will filter
    trainNumber,
    label: trainNumber ? `Train ${trainNumber}` : operator ? `${operator} train` : 'Unknown train',
    lastUpdated: parseLastUpdated(raw),
    rawSource: raw, // Keep for debugging
  };

  return normalized;
}

/**
 * Normalize a batch of raw train records
 * Silently drops records that fail validation
 */
export function normalizeTrainBatch(
  rawTrains: TrafikverketRawTrain[]
): NormalizedTrain[] {
  if (!Array.isArray(rawTrains)) {
    console.warn('normalizeTrainBatch: expected array, got', typeof rawTrains);
    return [];
  }

  const normalized: NormalizedTrain[] = [];

  for (const raw of rawTrains) {
    try {
      const train = normalizeTrainRecord(raw);
      if (train) {
        normalized.push(train);
      }
    } catch (error) {
      // Log but don't crash
      console.warn('Failed to normalize train record:', error, raw);
    }
  }

  // Deduplicate by ID — keep the most recently updated position
  const byId = new Map<string, NormalizedTrain>();
  for (const train of normalized) {
    const existing = byId.get(train.id);
    if (!existing) {
      byId.set(train.id, train);
    } else {
      // Keep the one with the latest lastUpdated timestamp
      const existingTime = existing.lastUpdated ? new Date(existing.lastUpdated).getTime() : 0;
      const newTime = train.lastUpdated ? new Date(train.lastUpdated).getTime() : 0;
      if (newTime > existingTime) {
        byId.set(train.id, train);
      }
    }
  }

  return Array.from(byId.values());
}
