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

/**
 * Apple Calendar-inspired 7-day strip fitting Mon–Sun cleanly without scrolling or clipping.
 */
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
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
          {weekLabel || 'This week'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {!isViewingToday && (
            <button
              type="button"
              onClick={() => (onJumpToToday ? onJumpToToday() : onSelectDate(todayStr))}
              className="text-[12px] font-semibold px-2.5 py-1 rounded-full text-[var(--accent)] bg-[var(--accent-soft)] ios-press"
            >
              Today
            </button>
          )}
          {onPreviousWeek && (
            <button
              type="button"
              onClick={onPreviousWeek}
              aria-label="Previous week"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)] ios-press"
            >
              <ChevronLeft className="w-[18px] h-[18px]" />
            </button>
          )}
          {onNextWeek && (
            <button
              type="button"
              onClick={onNextWeek}
              aria-label="Next week"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-tertiary)] ios-press"
            >
              <ChevronRight className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
      </div>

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
              className={`min-h-[58px] py-2 px-0.5 rounded-[16px] flex flex-col items-center justify-center gap-0.5 select-none transition-all duration-150 ios-press ${
                isSelected
                  ? 'bg-[var(--accent)] text-white shadow-[0_2px_10px_rgba(215,25,32,0.28)]'
                  : 'bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[var(--shadow-tile)]'
              }`}
            >
              <span
                className={`text-[10px] font-medium leading-none ${
                  isSelected
                    ? 'text-white/85'
                    : isToday
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {dayName}
              </span>
              <span
                className={`text-[16px] font-semibold leading-tight tabular-nums mt-0.5 ${
                  !isSelected && isToday ? 'text-[var(--accent)]' : ''
                }`}
              >
                {dayNum}
              </span>
              <span
                className={`w-1 h-1 rounded-full ${
                  isToday ? (isSelected ? 'bg-white' : 'bg-[var(--accent)]') : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
