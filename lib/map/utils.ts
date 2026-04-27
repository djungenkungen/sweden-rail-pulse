/**
 * Map utilities for renderering train positions
 */

export const SWEDEN_CENTER = {
  lat: 62.0,
  lon: 15.0,
};

export const SWEDEN_BOUNDS = {
  minLat: 55.3,
  maxLat: 69.1,
  minLon: 10.0,
  maxLon: 24.2,
};

/**
 * Get a color for a train based on its delay status
 */
export function getTrainColor(delayMinutes?: number): string {
  if (delayMinutes === undefined) {
    return '#6B7280'; // gray - unknown
  }
  if (delayMinutes === 0) {
    return '#10B981'; // green - on time
  }
  if (delayMinutes < 5) {
    return '#F59E0B'; // amber - minor delay
  }
  return '#EF4444'; // red - significant delay
}

/**
 * Create SVG marker for a train
 */
export function createTrainMarkerSvg(color: string, bearing?: number): string {
  const rotation = bearing ? `rotate(${bearing})` : '';
  return `
    <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="transform: ${rotation}">
      <path d="M12 2L8 8L8 16L16 16L16 8Z" fill="${color}" stroke="white" stroke-width="0.5" />
      <circle cx="12" cy="13" r="1" fill="white" />
    </svg>
  `;
}

/**
 * Format a delay value for display
 */
export function formatDelay(delayMinutes?: number): string {
  if (delayMinutes === undefined) {
    return '—';
  }
  if (delayMinutes === 0) {
    return 'On time';
  }
  return `${delayMinutes}m`;
}

/**
 * Parse coordinate from map click event
 */
export function getCoordinatesFromMapClick(event: { lngLat: { lat: number; lng: number } }): {
  lat: number;
  lon: number;
} {
  return {
    lat: event.lngLat.lat,
    lon: event.lngLat.lng,
  };
}
