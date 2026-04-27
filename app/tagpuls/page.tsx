'use client';

/**
 * Sweden Rail Pulse - Main application
 * 
 * Orchestrates:
 * - Data fetching (live or mock)
 * - Train display on map
 * - Train detail selection
 * - Stats display
 * - Mood filters
 */

import { useEffect, useState, useCallback } from 'react';
import TrainMap from '@/components/map/TrainMap';
import StatsBar from '@/components/ui/StatsBar';
import TrainDetailSheet from '@/components/ui/TrainDetailSheet';
import MoodBar from '@/components/ui/MoodBar';
import { NormalizedTrain, TrainStats, MoodFilterId, MoodFilter, RailwayMood } from '@/lib/types/train';
import { Moon, Sun } from 'lucide-react';

export default function TagpulsPage() {
  const [trains, setTrains] = useState<NormalizedTrain[]>([]);
  const [stats, setStats] = useState<TrainStats | null>(null);
  const [mood, setMood] = useState<RailwayMood | null>(null);
  const [activeMood, setActiveMood] = useState<MoodFilterId>('all');
  const [availableMoods, setAvailableMoods] = useState<MoodFilter[]>([]);
  const [selectedTrainId, setSelectedTrainId] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [darkMode, setDarkMode] = useState(true);

  const selectedTrain = trains.find((t) => t.id === selectedTrainId);

  const fetchTrainData = useCallback(async (moodFilter?: MoodFilterId) => {
    setIsLoading(true);
    try {
      const moodParam = moodFilter ?? activeMood;
      const response = await fetch(`/api/trains?mood=${moodParam}`);
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      
      setTrains(data.trains || []);
      setStats(data.stats || null);
      setMood(data.mood || null);
      if (data.availableMoods) setAvailableMoods(data.availableMoods);
      setLastUpdate(new Date());
      setError(null);
    } catch (err) {
      console.error('[Page] Fetch error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load trains');
    } finally {
      setIsLoading(false);
    }
  }, [activeMood]);

  // Initial data fetch
  useEffect(() => {
    fetchTrainData();
  }, []);

  // Polling: fetch every 10 seconds when page is visible
  useEffect(() => {
    const interval = setInterval(() => {
      fetchTrainData();
    }, 10000);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearInterval(interval);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchTrainData]);

  const handleMoodChange = (moodId: MoodFilterId) => {
    setActiveMood(moodId);
    fetchTrainData(moodId);
  };

  return (
    <div className={`flex flex-col h-screen w-screen ${darkMode ? 'bg-slate-900' : 'bg-slate-100'}`}>
      {/* Header */}
      <header className={`${darkMode ? 'bg-slate-900 border-slate-700/50' : 'bg-white border-slate-200/50'} border-b px-6 py-3 shadow-sm flex-shrink-0`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div>
              <h1 className={`text-lg font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'}`}>Sweden Rail Pulse</h1>
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'} mt-1`}>
                {mood?.headline || `${trains.length} long-distance trains`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {lastUpdate && (
              <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Updated {lastUpdate.toLocaleTimeString('sv-SE', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-lg transition-colors ${
                darkMode
                  ? 'bg-slate-800 text-amber-400 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => fetchTrainData()}
              disabled={isLoading}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                darkMode
                  ? 'bg-slate-100 text-slate-900 hover:bg-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {isLoading ? 'Updating' : 'Refresh'}
            </button>
          </div>
        </div>
      </header>

      {/* Mood filter bar */}
      <MoodBar
        filters={availableMoods}
        activeFilter={activeMood}
        onFilterChange={handleMoodChange}
        darkMode={darkMode}
      />

      {/* Error message */}
      {error && (
        <div className={`${darkMode ? 'bg-red-900/30 border-red-800/50' : 'bg-red-50/80 border-red-200/50'} backdrop-blur-sm border-b px-6 py-3 flex-shrink-0 animate-in slide-in-from-top duration-300`}>
          <p className={`text-sm ${darkMode ? 'text-red-300' : 'text-red-700'}`}>
            <span className="font-semibold">Connection issue:</span> {error}
          </p>
        </div>
      )}

      {/* Map container */}
      <div className="flex-1 relative min-h-0 w-full">
        <TrainMap
          trains={trains}
          selectedTrainId={selectedTrainId}
          onTrainSelected={setSelectedTrainId}
          isLoading={isLoading}
          darkMode={darkMode}
          activeFilter={activeMood}
        />

        {/* Train detail overlay */}
        <TrainDetailSheet
          train={selectedTrain}
          onClose={() => setSelectedTrainId(undefined)}
          darkMode={darkMode}
        />
      </div>

      {/* Stats bar at bottom */}
      <StatsBar stats={stats} mood={mood} darkMode={darkMode} />
    </div>
  );
}
