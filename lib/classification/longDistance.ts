/**
 * Long-distance train classification
 * 
 * Determines whether a train should be displayed in the current product scope.
 * Modular and config-driven.
 */

import { NormalizedTrain, TrainClassification } from '@/lib/types/train';
import {
  LONG_DISTANCE_OPERATORS,
  LONG_DISTANCE_CATEGORIES,
  LONG_DISTANCE_ROUTES,
  LONG_DISTANCE_MIN_DISTANCE_KM,
  getClassificationMode,
} from './config';

/**
 * Check if operator matches long-distance operators list
 */
function isLongDistanceByOperator(train: NormalizedTrain): boolean {
  if (!train.operator) return false;
  return LONG_DISTANCE_OPERATORS.some((op) =>
    train.operator!.toLowerCase().includes(op.toLowerCase())
  );
}

/**
 * Check if service type indicates long-distance
 */
function isLongDistanceByServiceType(train: NormalizedTrain): boolean {
  if (!train.serviceType) return false;
  return LONG_DISTANCE_CATEGORIES.some((cat) =>
    train.serviceType!.toLowerCase().includes(cat.toLowerCase())
  );
}

/**
 * Calculate distance between two coordinates in km
 * Using Haversine formula (approximate)
 */
function getDistanceBetweenCoords(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Check if route matches known long-distance routes
 */
function isLongDistanceByRoute(train: NormalizedTrain): boolean {
  const origin = train.origin?.toLowerCase().split(' ')[0]; // Take first word
  const dest = train.destination?.toLowerCase().split(' ')[0];

  if (!origin || !dest) return false;

  return LONG_DISTANCE_ROUTES.some(
    ([from, to]) =>
      (from.toLowerCase() === origin && to.toLowerCase() === dest) ||
      (to.toLowerCase() === origin && from.toLowerCase() === dest)
  );
}

/**
 * Check if distance of route suggests long-distance
 * (heuristic fallback)
 */
function isLongDistanceByDistance(train: NormalizedTrain): boolean {
  // If we don't have origin/dest info, can't estimate distance
  // This heuristic is weak anyway; prefer explicit classification
  return false;
}

/**
 * Classify a single train as long-distance or not
 * Returns a classification result with reasoning
 */
export function classifyTrain(train: NormalizedTrain): TrainClassification {
  const reason: string[] = [];

  // Check multiple signals
  const byOperator = isLongDistanceByOperator(train);
  if (byOperator) reason.push('operator');

  const byServiceType = isLongDistanceByServiceType(train);
  if (byServiceType) reason.push('serviceType');

  const byRoute = isLongDistanceByRoute(train);
  if (byRoute) reason.push('route');

  // Vote: if any strong signal matches, classify as long-distance
  const isLongDistance = byOperator || byServiceType || byRoute;

  return {
    trainId: train.id,
    isLongDistance,
    reason: reason.length > 0 ? reason.join(', ') : 'no signals matched',
  };
}

/**
 * Filter a list of trains based on current classification mode
 */
export function filterTrainsByClassification(trains: NormalizedTrain[]): NormalizedTrain[] {
  const mode = getClassificationMode();

  if (mode === 'allPassenger') {
    // Show all trains
    return trains;
  }

  // Default: filter for long-distance only
  return trains.filter((train) => {
    const classification = classifyTrain(train);
    return classification.isLongDistance;
  });
}
