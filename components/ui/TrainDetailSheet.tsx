'use client';

/**
 * TrainDetailSheet component
 * 
 * Shows elegant detail view of a selected train.
 * Beautiful, minimal design inspired by living systems.
 * Positioned as an elegant overlay on the map.
 */

import { NormalizedTrain } from '@/lib/types/train';
import { X, Gauge, Clock, MapPin } from 'lucide-react';

interface TrainDetailSheetProps {
  train?: NormalizedTrain | null;
  onClose?: () => void;
  darkMode?: boolean;
}

const TrainDetailSheet: React.FC<TrainDetailSheetProps> = ({ train, onClose, darkMode = false }) => {
  if (!train) {
    return null;
  }

  const delayStatus =
    train.delayMinutes === undefined
      ? 'Unknown'
      : train.delayMinutes === 0
        ? 'On time'
        : `${train.delayMinutes} min delay`;

  const delayColor =
    train.delayMinutes === undefined
      ? 'from-slate-500/20 to-slate-500/5 border-slate-300'
      : train.delayMinutes === 0
        ? 'from-green-500/20 to-green-500/5 border-green-300'
        : train.delayMinutes < 5
          ? 'from-amber-500/20 to-amber-500/5 border-amber-300'
          : 'from-red-500/20 to-red-500/5 border-red-300';

  const delayTextColor =
    train.delayMinutes === undefined
      ? 'text-slate-600'
      : train.delayMinutes === 0
        ? 'text-green-700'
        : train.delayMinutes < 5
          ? 'text-amber-700'
          : 'text-red-700';

  const speedColor =
    train.speed === undefined
      ? 'text-slate-500'
      : train.speed < 50
        ? 'text-amber-600'
        : train.speed > 150
          ? 'text-blue-600'
          : 'text-slate-700';

  return (
    <div className={`absolute bottom-6 left-6 w-96 ${darkMode ? 'bg-slate-800/95 border-slate-700/50' : 'bg-white/95 border-white/50'} backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden z-10 max-h-[calc(100vh-3rem)] border animate-in slide-in-from-bottom-4 duration-300`}>
      {/* Header with gradient accent */}
      <div className={`${darkMode ? 'bg-gradient-to-r from-slate-950 to-slate-900' : 'bg-gradient-to-r from-slate-900 to-slate-800'} px-6 py-5 flex items-start justify-between`}>
        <div className="flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="text-2xl font-light text-white">
              {train.trainNumber || 'Train'}
            </h2>
            {train.operator && (
              <span className="text-sm font-medium text-slate-300">
                {train.operator}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-2">
            {train.label}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors flex-shrink-0"
          aria-label="Close"
        >
          <X className="w-5 h-5 text-slate-300" />
        </button>
      </div>

      {/* Content */}
      <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(100%-5rem)]">
        {/* Status/Delay - prominent */}
        <div className={`bg-gradient-to-br ${delayColor} border rounded-xl p-4`}>
          <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wide mb-2`}>
            Status
          </p>
          <p className={`text-lg font-semibold ${delayTextColor}`}>
            {delayStatus}
          </p>
        </div>

        {/* Speed if available */}
        {train.speed !== undefined && (
          <div className={`flex items-center gap-3 p-3 rounded-lg ${darkMode ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-50 border-slate-100'} border`}>
            <Gauge className={`w-5 h-5 flex-shrink-0 ${speedColor}`} />
            <div>
              <p className={`text-xs font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wide`}>
                Speed
              </p>
              <p className={`text-sm font-semibold mt-0.5 ${speedColor}`}>
                {train.speed.toFixed(0)} km/h
              </p>
            </div>
          </div>
        )}

        {/* Route - Origin & Destination */}
        {(train.origin || train.destination) && (
          <div className="space-y-3">
            <p className={`text-xs font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wide`}>
              Route
            </p>
            <div className="space-y-2">
              {train.origin && (
                <div className={`flex items-start gap-3 p-3 rounded-lg ${darkMode ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-50 border-slate-100'} border`}>
                  <MapPin className={`w-4 h-4 ${darkMode ? 'text-slate-500' : 'text-slate-400'} mt-0.5 flex-shrink-0`} />
                  <div className="min-w-0">
                    <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>From</p>
                    <p className={`text-sm font-semibold ${darkMode ? 'text-slate-100' : 'text-slate-900'} truncate`}>
                      {train.origin}
                    </p>
                  </div>
                </div>
              )}
              {train.destination && (
                <div className={`flex items-start gap-3 p-3 rounded-lg ${darkMode ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-50 border-slate-100'} border`}>
                  <MapPin className={`w-4 h-4 ${darkMode ? 'text-slate-500' : 'text-slate-400'} mt-0.5 flex-shrink-0`} />
                  <div className="min-w-0">
                    <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>To</p>
                    <p className={`text-sm font-semibold ${darkMode ? 'text-slate-100' : 'text-slate-900'} truncate`}>
                      {train.destination}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Next stop */}
        {train.nextStop && (
          <div className={`flex items-start gap-3 p-3 rounded-lg ${darkMode ? 'bg-blue-900/30 border-blue-800/40' : 'bg-blue-50 border-blue-100'} border`}>
            <Clock className={`w-4 h-4 ${darkMode ? 'text-blue-400' : 'text-blue-500'} mt-0.5 flex-shrink-0`} />
            <div className="min-w-0">
              <p className={`text-xs font-medium ${darkMode ? 'text-blue-300' : 'text-blue-700'} uppercase tracking-wide`}>
                Next stop
              </p>
              <p className={`text-sm font-semibold ${darkMode ? 'text-blue-200' : 'text-blue-900'} truncate mt-0.5`}>
                {train.nextStop}
              </p>
            </div>
          </div>
        )}

        {/* Position details - subtle */}
        <div className={`pt-2 border-t ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
          <p className={`text-xs font-medium ${darkMode ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wide mb-3`}>
            Position
          </p>
          <div className={`grid grid-cols-2 gap-2 text-xs font-mono ${darkMode ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-50 border-slate-100'} p-3 rounded-lg border`}>
            <div>
              <span className={`${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Lat</span>
              <p className={`${darkMode ? 'text-slate-100' : 'text-slate-900'} font-semibold mt-1`}>
                {train.lat.toFixed(4)}
              </p>
            </div>
            <div>
              <span className={`${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Lon</span>
              <p className={`${darkMode ? 'text-slate-100' : 'text-slate-900'} font-semibold mt-1`}>
                {train.lon.toFixed(4)}
              </p>
            </div>
          </div>
        </div>

        {/* Last updated - very subtle */}
        {train.lastUpdated && (
          <div className={`pt-2 border-t ${darkMode ? 'border-slate-700' : 'border-slate-100'} text-center`}>
            <p className={`text-xs ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
              Updated {new Date(train.lastUpdated).toLocaleTimeString('sv-SE', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrainDetailSheet;
