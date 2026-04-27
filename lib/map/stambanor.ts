/**
 * Swedish stambanor (main railway lines) — approximate GeoJSON coordinates
 * for rendering on the map, and helpers for proximity checks.
 */

/** Distance threshold in km — a train within this distance of a line is "on" it */
const PROXIMITY_KM = 12;

export const STAMBANOR_GEOJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Västra stambanan', id: 'vastra' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [18.0586, 59.3308],  // Stockholm C
          [17.6253, 59.1955],  // Södertälje Syd
          [17.3967, 59.1244],  // Järna
          [16.2064, 58.9969],  // Katrineholm
          [15.1089, 59.0667],  // Hallsberg
          [14.6167, 58.8833],  // Laxå
          [13.8458, 58.3914],  // Skövde
          [13.5522, 58.1739],  // Falköping
          [12.9411, 57.7750],  // Alingsås
          [11.9739, 57.7089],  // Göteborg C
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Södra stambanan', id: 'sodra' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [13.0001, 55.6092],  // Malmö C
          [13.1875, 55.7047],  // Lund C
          [13.3536, 55.8372],  // Eslöv
          [13.7631, 56.1589],  // Hässleholm
          [14.5553, 56.8997],  // Alvesta
          [14.6978, 57.6528],  // Nässjö
          [14.9753, 58.2350],  // Tranås
          [15.1339, 58.3239],  // Mjölby
          [15.6253, 58.4108],  // Linköping
          [16.1783, 58.5964],  // Norrköping
          [16.2064, 58.9969],  // Katrineholm
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Södra stambanan (kust)', id: 'sodra-kust' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [16.1783, 58.5964],  // Norrköping
          [17.0086, 58.7531],  // Nyköping
          [17.3967, 59.1244],  // Järna
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Norra stambanan', id: 'norra' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [18.0586, 59.3308],  // Stockholm C
          [17.6456, 59.8586],  // Uppsala C
          [17.1414, 60.6750],  // Gävle C
          [17.0639, 61.2278],  // Söderhamn
          [17.1058, 61.7281],  // Hudiksvall
          [17.3089, 62.3908],  // Sundsvall C
          [15.6592, 62.5247],  // Ånge
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Stambanan genom övre Norrland (väst)', id: 'ovre-vast' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.6592, 62.5247],  // Ånge
          [16.0397, 62.7853],  // Bräcke
          [14.6361, 63.1792],  // Östersund
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Stambanan genom övre Norrland (öst)', id: 'ovre-ost' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [15.6592, 62.5247],  // Ånge
          [17.6333, 63.2417],  // Härnösand
          [16.5039, 63.0894],  // Långsele
          [19.7681, 63.8258],  // Umeå C
          [19.5250, 64.0500],  // Vännäs
          [19.0833, 64.7500],  // Bastuträsk
          [20.3000, 65.7500],  // Boden C
          [22.1561, 65.5847],  // Luleå C
        ],
      },
    },
  ],
};

// ──────────────────────────────────────────────
// Geo helpers — check if a point is near the stambanor
// ──────────────────────────────────────────────

/** Pre-extract all line segments [lon,lat][][] for fast iteration */
const _segments: [number, number][][] = STAMBANOR_GEOJSON.features.map(
  (f) => (f.geometry as GeoJSON.LineString).coordinates as [number, number][],
);

/** Haversine distance between two [lon, lat] points in km */
function haversineKm(
  lon1: number, lat1: number,
  lon2: number, lat2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Minimum distance from point P to line segment AB, in km.
 * Projects P onto AB; if projection falls outside segment, uses nearest endpoint.
 */
function pointToSegmentKm(
  pLon: number, pLat: number,
  aLon: number, aLat: number,
  bLon: number, bLat: number,
): number {
  const dx = bLon - aLon;
  const dy = bLat - aLat;
  if (dx === 0 && dy === 0) return haversineKm(pLon, pLat, aLon, aLat);
  // Parameter t of the projection onto AB (0 = A, 1 = B)
  let t = ((pLon - aLon) * dx + (pLat - aLat) * dy) / (dx * dx + dy * dy);
  t = Math.max(0, Math.min(1, t));
  const projLon = aLon + t * dx;
  const projLat = aLat + t * dy;
  return haversineKm(pLon, pLat, projLon, projLat);
}

/**
 * Returns true if the given position is within PROXIMITY_KM of any stambanor line.
 */
export function isOnStambana(lat: number, lon: number): boolean {
  for (const coords of _segments) {
    for (let i = 0; i < coords.length - 1; i++) {
      const [aLon, aLat] = coords[i];
      const [bLon, bLat] = coords[i + 1];
      if (pointToSegmentKm(lon, lat, aLon, aLat, bLon, bLat) <= PROXIMITY_KM) {
        return true;
      }
    }
  }
  return false;
}
