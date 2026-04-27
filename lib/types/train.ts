/**
 * Normalized train data model
 * 
 * This is the single internal contract for train data across the entire app.
 * It represents a train regardless of the source (live Trafikverket or mock data).
 * 
 * All UI components consume this model.
 * Source adapters must normalize to this shape.
 */

export type NormalizedTrain = {
  // Core identification
  id: string;
  
  // Position and movement
  lat: number;
  lon: number;
  bearing?: number; // degrees, 0-360
  speed?: number; // km/h
  
  // Train metadata
  operator?: string;
  serviceType?: string; // e.g. "LongDistance", "Regional", etc.
  trainNumber?: string;
  label?: string; // Display name
  
  // Origin and destination
  origin?: string;
  destination?: string;
  nextStop?: string;
  
  // Status
  delayMinutes?: number;
  
  // Timing
  lastUpdated: string; // ISO 8601 timestamp
  
  // Debug: keep raw source for inspection if needed
  rawSource?: unknown;
};

/**
 * Classification result for a train
 */
export type TrainClassification = {
  trainId: string;
  isLongDistance: boolean;
  reason?: string; // Why this classification was chosen
};

/**
 * Summary statistics about current train view
 */
export type TrainStats = {
  totalTrains: number;
  averageDelayMinutes: number;
  trainsByOperator: Record<string, number>;
  trainsByStatus: {
    onTime: number;
    delayed: number;
    unknown: number;
  };
  busiestCorridor?: {
    from: string;
    to: string;
    trainCount: number;
  };
};

// ──────────────────────────────────────────────
// Mood filters — playful editorial layer
// ──────────────────────────────────────────────

/** All available mood filter IDs */
export type MoodFilterId =
  | 'all'          // No filter — show everything
  | 'chaos'        // The struggle: most delayed trains (10+ min)
  | 'speedDemons'  // Fastest trains right now
  | 'nightOwls'    // Night trains currently moving
  | 'mainLines';   // Trains on Swedish stambanor

export type MoodFilter = {
  id: MoodFilterId;
  label: string;
  emoji: string;
  description: string;
};

/** National mood derived from all active train data */
export type RailwayMood = {
  overall: 'flowing' | 'calm' | 'strained' | 'chaotic';
  headline: string;       // e.g. "Sweden is flowing today"
  delayedPercent: number;
  avgDelay: number;
  fastestTrain?: { trainNumber: string; speed: number; route: string };
  mostDelayed?: { trainNumber: string; delayMinutes: number; route: string };
  topCorridor?: { from: string; to: string; count: number };
};
