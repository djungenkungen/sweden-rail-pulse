/* eslint-disable @typescript-eslint/no-require-imports */
// NOTE: This route is for the Sweden Rail Pulse sub-project.
// Imports reference lib/ files that are excluded from the main app bundle.
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck — Sweden Rail Pulse imports live outside app/

import { fetchAndProcessTrains } from '@/lib/trafikverket';
import { MoodFilterId } from '@/lib/types/train';
import { applyMoodFilter, deriveRailwayMood, MOOD_FILTERS } from '@/lib/mood/filters';

export async function GET(request: Request) {
  try {
    console.log('[API] GET /api/trains request received');
    const result = await fetchAndProcessTrains();

    // Parse mood filter from query string
    const url = new URL(request.url);
    const moodParam = url.searchParams.get('mood') || 'all';
    const validMoodIds = MOOD_FILTERS.map((f) => f.id) as string[];
    const moodId: MoodFilterId = validMoodIds.includes(moodParam)
      ? (moodParam as MoodFilterId)
      : 'all';
    
    // Derive railway mood from full dataset (before filtering)
    const mood = deriveRailwayMood(result.trains);

    // Apply mood filter
    const filteredTrains = applyMoodFilter(result.trains, moodId);

    console.log(`[API] Returning ${filteredTrains.length} trains (mood: ${moodId}) from ${result.source} mode`);

    return Response.json(
      {
        trains: filteredTrains,
        stats: result.stats,
        mood,
        activeMood: moodId,
        availableMoods: MOOD_FILTERS,
        source: result.source,
        timestamp: new Date().toISOString(),
        error: result.error,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('[API] Error:', error);
    return Response.json(
      {
        error: error instanceof Error ? error.message : 'Internal server error',
        trains: [],
        stats: null,
        mood: null,
        timestamp: new Date().toISOString(),
      },
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );
  }
}
