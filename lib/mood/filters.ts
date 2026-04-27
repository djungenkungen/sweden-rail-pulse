/**
 * Mood filters — playful editorial layer for Sweden Rail Pulse
 *
 * Each filter slices the train list to tell a different story.
 * The "railway mood" summarises the whole network's vibe.
 */

import {
  NormalizedTrain,
  MoodFilter,
  MoodFilterId,
  RailwayMood,
} from '@/lib/types/train';
import { isOnStambana } from '@/lib/map/stambanor';

// ──────────────────────────────────────────────
// Filter catalogue
// ──────────────────────────────────────────────

export const MOOD_FILTERS: MoodFilter[] = [
  {
    id: 'all',
    label: 'All trains',
    emoji: '🚆',
    description: 'The full picture',
  },
  {
    id: 'chaos',
    label: 'The struggle',
    emoji: '🔥',
    description: 'Trains delayed 10+ minutes',
  },
  {
    id: 'speedDemons',
    label: 'Speed demons',
    emoji: '⚡',
    description: 'Fastest trains on the network',
  },
  {
    id: 'nightOwls',
    label: 'Night owls',
    emoji: '🦉',
    description: 'Trains running through the night',
  },
  {
    id: 'mainLines',
    label: 'Main lines only',
    emoji: '🛤️',
    description: 'Trains on the stambanor',
  },
];

// ──────────────────────────────────────────────
// Apply a mood filter to the train list
// ──────────────────────────────────────────────

export function applyMoodFilter(
  trains: NormalizedTrain[],
  filterId: MoodFilterId,
): NormalizedTrain[] {
  switch (filterId) {
    case 'all':
      return trains;

    case 'chaos':
      // Delayed ≥ 10 min, sorted worst first
      return trains
        .filter((t) => t.delayMinutes !== undefined && t.delayMinutes >= 10)
        .sort((a, b) => (b.delayMinutes ?? 0) - (a.delayMinutes ?? 0));

    case 'speedDemons':
      // Top ~20% fastest trains (min 100 km/h), sorted by speed desc
      return trains
        .filter((t) => t.speed !== undefined && t.speed >= 100)
        .sort((a, b) => (b.speed ?? 0) - (a.speed ?? 0));

    case 'nightOwls': {
      // Trains whose scheduled departure is between 22:00–05:00
      const hour = new Date().getHours();
      const isNightNow = hour >= 22 || hour < 5;
      if (isNightNow) {
        // At night, every moving train is a night owl
        return trains.filter((t) => t.speed === undefined || t.speed > 0);
      }
      // During the day, show trains with "natt" in service type or label
      return trains.filter(
        (t) =>
          t.serviceType?.toLowerCase().includes('natt') ||
          t.label?.toLowerCase().includes('natt') ||
          t.serviceType?.toLowerCase().includes('night'),
      );
    }

    case 'mainLines': {
      // Trains whose current GPS position is on or near a stambana
      return trains.filter((t) => isOnStambana(t.lat, t.lon));
    }

    default:
      return trains;
  }
}

// ──────────────────────────────────────────────
// Derive the national railway mood
// ──────────────────────────────────────────────

export function deriveRailwayMood(trains: NormalizedTrain[]): RailwayMood {
  const delayed = trains.filter((t) => (t.delayMinutes ?? 0) > 0);
  const delayedPercent =
    trains.length > 0
      ? Math.round((delayed.length / trains.length) * 100)
      : 0;

  const totalDelay = delayed.reduce((s, t) => s + (t.delayMinutes ?? 0), 0);
  const avgDelay = delayed.length > 0 ? Math.round(totalDelay / delayed.length) : 0;

  // Overall mood thresholds
  let overall: RailwayMood['overall'];
  if (delayedPercent < 10) overall = 'flowing';
  else if (delayedPercent < 25) overall = 'calm';
  else if (delayedPercent < 50) overall = 'strained';
  else overall = 'chaotic';

  const headlines: Record<RailwayMood['overall'], string[]> = {
    flowing: [
      'Sweden is flowing beautifully',
      'Smooth rails across the country',
      'Almost zen-like movement today',
    ],
    calm: [
      'A few hiccups, mostly calm',
      'Minor delays, nothing dramatic',
      'Sweden is gently humming along',
    ],
    strained: [
      'Some tension on the rails',
      'Delays building up in places',
      'The network is working through it',
    ],
    chaotic: [
      "It's one of those days",
      'Hold onto your tickets',
      'The struggle is real today',
    ],
  };
  const headlineOptions = headlines[overall];
  // Deterministic pick based on minute of the hour (changes every ~20 min)
  const headlineIndex = Math.floor(new Date().getMinutes() / 20) % headlineOptions.length;
  const headline = headlineOptions[headlineIndex];

  // Fastest train
  const withSpeed = trains.filter((t) => t.speed !== undefined && t.speed > 0);
  const fastest = withSpeed.sort((a, b) => (b.speed ?? 0) - (a.speed ?? 0))[0];
  const fastestTrain = fastest
    ? {
        trainNumber: fastest.trainNumber || '?',
        speed: fastest.speed!,
        route: [fastest.origin, fastest.destination].filter(Boolean).join(' → ') || 'unknown route',
      }
    : undefined;

  // Most delayed
  const mostDelayedTrain = delayed.sort(
    (a, b) => (b.delayMinutes ?? 0) - (a.delayMinutes ?? 0),
  )[0];
  const mostDelayed = mostDelayedTrain
    ? {
        trainNumber: mostDelayedTrain.trainNumber || '?',
        delayMinutes: mostDelayedTrain.delayMinutes!,
        route:
          [mostDelayedTrain.origin, mostDelayedTrain.destination]
            .filter(Boolean)
            .join(' → ') || 'unknown route',
      }
    : undefined;

  // Top corridor
  const corridors: Record<string, number> = {};
  for (const t of trains) {
    if (t.origin && t.destination) {
      const key = [t.origin, t.destination].sort().join('|');
      corridors[key] = (corridors[key] || 0) + 1;
    }
  }
  let topCorridor: RailwayMood['topCorridor'];
  let maxCount = 0;
  for (const [key, count] of Object.entries(corridors)) {
    if (count > maxCount) {
      maxCount = count;
      const [from, to] = key.split('|');
      topCorridor = { from, to, count };
    }
  }

  return {
    overall,
    headline,
    delayedPercent,
    avgDelay,
    fastestTrain,
    mostDelayed,
    topCorridor,
  };
}
