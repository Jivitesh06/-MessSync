import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayIST } from '@/utils/dateUtils';

interface DaySelectorProps {
  dates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onPreviousWeek?: () => void;
  onNextWeek?: () => void;
  onJumpToToday?: () => void;
  weekLabel?: string;
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  dates,
  selectedDate,
  onSelectDate,
  onPreviousWeek,
  onNextWeek,
  onJumpToToday,
  weekLabel,
}) => {
  const todayStr = getTodayIST();
  const isViewingToday = selectedDate === todayStr;

  const getDayInfo = (dateStr: string) => {
    const d = new Date(dateStr + 'T12:00:00Z');
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNum = d.getUTCDate();
    const isToday = dateStr === todayStr;
    return { dayName, dayNum, isToday };
  };

  return (
    <div className="space-y-2">
      {/* Week Pagination Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300 truncate">
          {weekLabel || 'This week'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {!isViewingToday && (
            <button
              type="button"
              onClick={() => (onJumpToToday ? onJumpToToday() : onSelectDate(todayStr))}
              className="text-xs font-semibold px-2.5 py-1 rounded-full text-chitkara dark:text-red-400 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-950 transition-colors"
            >
              Today
            </button>
          )}
          {onPreviousWeek && (
            <button
              type="button"
              onClick={onPreviousWeek}
              aria-label="Previous week"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 active-press transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          {onNextWeek && (
            <button
              type="button"
              onClick={onNextWeek}
              aria-label="Next week"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 active-press transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Mon–Sun Selector */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {dates.map((dateStr) => {
          const { dayName, dayNum, isToday } = getDayInfo(dateStr);
          const isSelected = dateStr === selectedDate;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              aria-pressed={isSelected}
              aria-label={`${dayName} ${dayNum}${isToday ? ' (Today)' : ''}`}
              className={`min-h-[54px] py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center transition-all active-press select-none ${
                isSelected
                  ? 'bg-chitkara text-white font-semibold'
                  : isToday
                  ? 'bg-red-50/80 dark:bg-red-950/40 text-chitkara dark:text-red-300 border border-chitkara/30'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`text-[10px] leading-tight ${
                  isSelected ? 'text-white/85' : isToday ? 'text-chitkara/80 dark:text-red-300/80' : 'text-slate-400'
                }`}
              >
                {dayName}
              </span>
              <span className="text-[15px] font-semibold leading-tight mt-0.5">
                {dayNum}
              </span>
              <span
                className={`w-1 h-1 rounded-full mt-0.5 ${
                  isToday ? (isSelected ? 'bg-white' : 'bg-chitkara') : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
