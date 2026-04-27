'use client';

/**
 * StatsBar component
 * 
 * Displays lightweight summary statistics about current train view.
 * Positioned below the map.
 * Calm, elegant design that feels like a living system.
 */

import { TrainStats, RailwayMood } from '@/lib/types/train';
import { Gauge, Clock, TrendingUp, Zap, Flame, Rocket } from 'lucide-react';

interface StatsBarProps {
  stats: TrainStats | null;
  mood: RailwayMood | null;
  darkMode?: boolean;
}

const StatsBar: React.FC<StatsBarProps> = ({ stats, mood, darkMode = false }) => {
  if (!stats) {
    return null;
  }

  const total = stats.trainsByStatus.onTime + stats.trainsByStatus.delayed + stats.trainsByStatus.unknown;
  const onTimePercentage = total > 0
    ? Math.round((stats.trainsByStatus.onTime / total) * 100)
    : 0;

  return (
    <div className={`${darkMode ? 'bg-slate-900 border-slate-700/50' : 'bg-white border-slate-200/50'} border-t px-6 py-4 shadow-sm`}>
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {/* Total trains */}
          <div className="group">
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-blue-900/40 group-hover:bg-blue-900/60' : 'bg-blue-50 group-hover:bg-blue-100'} flex items-center justify-center transition-colors`}>
                <Gauge className={`w-5 h-5 ${darkMode ? 'text-blue-400' : 'text-blue-600'}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                  Trains active
                </p>
                <p className={`text-2xl font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 leading-none`}>
                  {stats.totalTrains}
                </p>
              </div>
            </div>
          </div>

          {/* Average delay */}
          <div className="group">
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-amber-900/40 group-hover:bg-amber-900/60' : 'bg-amber-50 group-hover:bg-amber-100'} flex items-center justify-center transition-colors`}>
                <Clock className={`w-5 h-5 ${darkMode ? 'text-amber-400' : 'text-amber-600'}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                  Average delay
                </p>
                <p className={`text-2xl font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 leading-none`}>
                  {stats.averageDelayMinutes || 0}
                  <span className="text-sm ml-1 font-normal">min</span>
                </p>
              </div>
            </div>
          </div>

          {/* On-time percentage */}
          <div className="group">
            <div className="flex items-center gap-3 mb-2">
              <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-green-900/40 group-hover:bg-green-900/60' : 'bg-green-50 group-hover:bg-green-100'} flex items-center justify-center transition-colors`}>
                <TrendingUp className={`w-5 h-5 ${darkMode ? 'text-green-400' : 'text-green-600'}`} />
              </div>
              <div>
                <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                  On time
                </p>
                <p className={`text-2xl font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 leading-none`}>
                  {onTimePercentage}
                  <span className="text-sm ml-1 font-normal">%</span>
                </p>
              </div>
            </div>
          </div>

          {stats.busiestCorridor && (
            <div className="group">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-purple-900/40 group-hover:bg-purple-900/60' : 'bg-purple-50 group-hover:bg-purple-100'} flex items-center justify-center transition-colors`}>
                  <Zap className={`w-5 h-5 ${darkMode ? 'text-purple-400' : 'text-purple-600'}`} />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                    Busiest route
                  </p>
                  <p className={`text-sm ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 truncate font-light`}>
                    {stats.busiestCorridor.from}
                    <span className={`mx-1 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>→</span>
                    {stats.busiestCorridor.to}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Fastest train */}
          {mood?.fastestTrain && (
            <div className="group">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-cyan-900/40 group-hover:bg-cyan-900/60' : 'bg-cyan-50 group-hover:bg-cyan-100'} flex items-center justify-center transition-colors`}>
                  <Rocket className={`w-5 h-5 ${darkMode ? 'text-cyan-400' : 'text-cyan-600'}`} />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                    Fastest
                  </p>
                  <p className={`text-2xl font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 leading-none`}>
                    {mood.fastestTrain.speed.toFixed(0)}
                    <span className="text-sm ml-1 font-normal">km/h</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Delayed percentage */}
          {mood && (
            <div className="group">
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg ${darkMode ? 'bg-red-900/40 group-hover:bg-red-900/60' : 'bg-red-50 group-hover:bg-red-100'} flex items-center justify-center transition-colors`}>
                  <Flame className={`w-5 h-5 ${darkMode ? 'text-red-400' : 'text-red-600'}`} />
                </div>
                <div>
                  <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>
                    Delayed
                  </p>
                  <p className={`text-2xl font-light ${darkMode ? 'text-slate-100' : 'text-slate-900'} mt-0.5 leading-none`}>
                    {mood.delayedPercent}
                    <span className="text-sm ml-1 font-normal">%</span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StatsBar;
