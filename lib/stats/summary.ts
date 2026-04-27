/**
 * Train stats derivation
 * 
 * Computes lightweight, derived statistics from a set of trains.
 * Used for the summary stats display.
 */

import { NormalizedTrain, TrainStats } from '@/lib/types/train';

/**
 * Calculate average delay for a set of trains
 */
function calculateAverageDelay(trains: NormalizedTrain[]): number {
  if (trains.length === 0) return 0;

  let totalDelay = 0;
  let count = 0;

  for (const train of trains) {
    if (train.delayMinutes !== undefined && !isNaN(train.delayMinutes)) {
      totalDelay += train.delayMinutes;
      count++;
    }
  }

  return count > 0 ? Math.round(totalDelay / count) : 0;
}

/**
 * Group trains by operator
 */
function countTrainsByOperator(
  trains: NormalizedTrain[]
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const train of trains) {
    const op = train.operator || 'Unknown';
    counts[op] = (counts[op] || 0) + 1;
  }

  return counts;
}

/**
 * Categorize trains by delay status
 */
function countTrainsByStatus(trains: NormalizedTrain[]): {
  onTime: number;
  delayed: number;
  unknown: number;
} {
  let onTime = 0;
  let delayed = 0;
  let unknown = 0;

  for (const train of trains) {
    if (train.delayMinutes === undefined) {
      unknown++;
    } else if (train.delayMinutes <= 0) {
      onTime++;
    } else {
      delayed++;
    }
  }

  return { onTime, delayed, unknown };
}

/**
 * Find the busiest corridor (route with most trains)
 * Very basic: just counts trains with same origin->dest pairs
 */
function findBusiestCorridor(
  trains: NormalizedTrain[]
): { from: string; to: string; trainCount: number } | undefined {
  const corridors: Record<string, number> = {};

  for (const train of trains) {
    if (train.origin && train.destination) {
      // Normalize direction (consistent ordering)
      const key = [train.origin, train.destination].sort().join('|');
      corridors[key] = (corridors[key] || 0) + 1;
    }
  }

  let busiest: { key: string; count: number } | undefined;
  for (const [key, count] of Object.entries(corridors)) {
    if (!busiest || count > busiest.count) {
      busiest = { key, count };
    }
  }

  if (!busiest) return undefined;

  const [from, to] = busiest.key.split('|');
  return { from, to, trainCount: busiest.count };
}

/**
 * Derive all summary statistics from a set of trains
 */
export function deriveTrainStats(trains: NormalizedTrain[]): TrainStats {
  return {
    totalTrains: trains.length,
    averageDelayMinutes: calculateAverageDelay(trains),
    trainsByOperator: countTrainsByOperator(trains),
    trainsByStatus: countTrainsByStatus(trains),
    busiestCorridor: findBusiestCorridor(trains),
  };
}
