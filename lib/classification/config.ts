/**
 * Long-distance train classification configuration
 * 
 * Defines what makes a train "long-distance" vs. other types.
 * Decouples the classification logic from UI rendering.
 * 
 * Future-proof: easy to create new classifications without rewriting UI.
 */

/**
 * Operators known to run long-distance services in Sweden
 */
export const LONG_DISTANCE_OPERATORS = [
  'SJ',
  'SJ AB',
  'Snälltåget',
  'MTR',
  'Thalys', // International
];

/**
 * Service types/categories that indicate long-distance
 * (from Trafikverket TrainCategory field, when available)
 */
export const LONG_DISTANCE_CATEGORIES = [
  'InterCityExpress',
  'LongDistance',
  'NightTrain',
  'CityTrain', // Some SJ regional are actually inter-city distance
];

/**
 * Geographic routes that are considered "long-distance"
 * Specified as [origin, destination] pairs
 * Useful for explicit override when operator/category are unclear
 */
export const LONG_DISTANCE_ROUTES: Array<[string, string]> = [
  // Stockholm hubs
  ['Stockholm', 'Gothenburg'],
  ['Gothenburg', 'Stockholm'],
  ['Stockholm', 'Malmö'],
  ['Malmö', 'Stockholm'],
  ['Stockholm', 'Kiruna'],
  ['Kiruna', 'Stockholm'],
  ['Stockholm', 'Sundsvall'],
  ['Sundsvall', 'Stockholm'],
  // Other major routes
  ['Gothenburg', 'Malmö'],
  ['Malmö', 'Gothenburg'],
];

/**
 * Minimum route distance (km) to be considered long-distance
 * Used as a fallback heuristic if other signals are uncertain
 */
export const LONG_DISTANCE_MIN_DISTANCE_KM = 200;

/**
 * Environment variable to override classification mode
 * For testing, can force specific behavior
 */
export function getClassificationMode(): 'longDistanceOnly' | 'allPassenger' {
  const mode = process.env.NEXT_PUBLIC_TRAIN_CLASSIFICATION_MODE;
  return mode === 'allPassenger' ? 'allPassenger' : 'longDistanceOnly';
}
