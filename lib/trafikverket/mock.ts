/**
 * Mock data provider for Sweden Rail Pulse
 * 
 * Provides realistic fake train data for development and testing.
 * Trains move smoothly along realistic Swedish long-distance routes.
 */

import { NormalizedTrain } from '@/lib/types/train';

// Swedish long-distance routes with realistic coordinates
const MOCK_ROUTES = [
  {
    name: 'Stockholm - Gothenburg',
    origin: 'Stockholm Central',
    destination: 'Gothenburg Central',
    startLat: 59.3293,
    startLon: 18.0686,
    endLat: 57.7289,
    endLon: 11.9746,
    operators: ['SJ', 'Snälltåget'],
  },
  {
    name: 'Stockholm - Malmö',
    origin: 'Stockholm Central',
    destination: 'Malmö Central',
    startLat: 59.3293,
    startLon: 18.0686,
    endLat: 55.6052,
    endLon: 12.9924,
    operators: ['SJ', 'Snälltåget'],
  },
  {
    name: 'Stockholm - Sundsvall',
    origin: 'Stockholm Central',
    destination: 'Sundsvall Central',
    startLat: 59.3293,
    startLon: 18.0686,
    endLat: 62.3883,
    endLon: 17.3860,
    operators: ['SJ'],
  },
  {
    name: 'Gothenburg - Stockholm',
    origin: 'Gothenburg Central',
    destination: 'Stockholm Central',
    startLat: 57.7289,
    startLon: 11.9746,
    endLat: 59.3293,
    endLon: 18.0686,
    operators: ['SJ', 'Snälltåget'],
  },
  {
    name: 'Malmö - Stockholm',
    origin: 'Malmö Central',
    destination: 'Stockholm Central',
    startLat: 55.6052,
    startLon: 12.9924,
    endLat: 59.3293,
    endLon: 18.0686,
    operators: ['SJ'],
  },
  {
    name: 'Stockholm - Kiruna',
    origin: 'Stockholm Central',
    destination: 'Kiruna Central',
    startLat: 59.3293,
    startLon: 18.0686,
    endLat: 67.8557,
    endLon: 20.2256,
    operators: ['SJ'],
  },
];

/**
 * Generate mock trains that smoothly move across their routes
 * Position varies with a simple time-based interpolation
 */
export function generateMockTrains(): NormalizedTrain[] {
  const now = new Date();
  const timeOffset = (now.getTime() % (60 * 60 * 1000)) / (60 * 60 * 1000); // fraction of hour

  return MOCK_ROUTES.flatMap((route, routeIdx) => {
    return Array.from({ length: 2 }, (_, trainIdx) => {
      // Each train moves slightly out of phase
      const phaseOffset = (trainIdx * 0.5) % 1;
      const normalizedProgress = (timeOffset + phaseOffset) % 1;

      // Interpolate position along route
      const lat = route.startLat + (route.endLat - route.startLat) * normalizedProgress;
      const lon = route.startLon + (route.endLon - route.startLon) * normalizedProgress;

      // Calculate bearing
      const dLat = route.endLat - route.startLat;
      const dLon = route.endLon - route.startLon;
      const bearing = (Math.atan2(dLon, dLat) * 180) / Math.PI;

      // Simulate realistic variation: some trains delayed, some on time
      const delayVariation = Math.sin(routeIdx + trainIdx) * 15;
      const delay =
        delayVariation > 10
          ? Math.round(15 + Math.random() * 10)
          : delayVariation < -10
            ? 0
            : Math.round(Math.random() * 3);

      const operator = route.operators[trainIdx % route.operators.length];
      const trainNumber = `${1000 + routeIdx * 100 + trainIdx}`;

      return {
        id: `mock-${routeIdx}-${trainIdx}`,
        lat,
        lon,
        bearing: bearing % 360,
        speed: 180 + Math.random() * 40, // 180-220 km/h
        operator,
        serviceType: 'LongDistance',
        trainNumber,
        label: `${operator} ${trainNumber}`,
        origin: route.origin,
        destination: route.destination,
        // Next stop is a bit abstract for now
        nextStop:
          normalizedProgress < 0.5
            ? route.origin
            : normalizedProgress < 0.7
              ? 'Västerås'
              : route.destination,
        delayMinutes: delay,
        lastUpdated: new Date().toISOString(),
      };
    });
  });
}

/**
 * Fetch mock trains (simulates API call)
 */
export async function fetchMockTrains(): Promise<NormalizedTrain[]> {
  // Simulate network latency
  await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200));
  return generateMockTrains();
}
