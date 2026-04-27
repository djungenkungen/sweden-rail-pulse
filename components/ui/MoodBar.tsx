'use client';

/**
 * MoodBar — playful filter strip for Sweden Rail Pulse
 *
 * Horizontally scrollable pill bar with mood filters.
 * Shows a tiny national-mood indicator and headlines.
 */

import { MoodFilter, MoodFilterId } from '@/lib/types/train';

interface MoodBarProps {
  filters: MoodFilter[];
  activeFilter: MoodFilterId;
  onFilterChange: (id: MoodFilterId) => void;
  darkMode?: boolean;
}

const MoodBar: React.FC<MoodBarProps> = ({
  filters,
  activeFilter,
  onFilterChange,
  darkMode = false,
}) => {
  if (filters.length === 0) return null;

  return (
    <div className={`${darkMode ? 'bg-slate-900/80 border-slate-700/50' : 'bg-white/80 border-slate-200/50'} backdrop-blur-sm border-b flex-shrink-0`}>
      <div className="max-w-7xl mx-auto px-6 py-2.5 flex items-center gap-4">
        {/* Scrollable filter pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-0.5">
          {filters.map((filter) => {
            const isActive = filter.id === activeFilter;
            return (
              <button
                key={filter.id}
                onClick={() => onFilterChange(filter.id)}
                title={filter.description}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
                  whitespace-nowrap transition-all duration-200
                  ${
                    isActive
                      ? darkMode
                        ? 'bg-slate-100 text-slate-900 shadow-sm'
                        : 'bg-slate-900 text-white shadow-sm'
                      : darkMode
                        ? 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }
                `}
              >
                <span className="text-sm">{filter.emoji}</span>
                <span>{filter.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default MoodBar;
