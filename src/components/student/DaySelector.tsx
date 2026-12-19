import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getTodayIST } from '@/utils/dateUtils';

interface DaySelectorProps {
  dates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onPreviousWeek?: () => void;
  onNextWeek?: () => void;
  disablePrevWeek?: boolean;
  disableNextWeek?: boolean;
  onJumpToToday?: () => void;
  weekLabel?: string;
  isUnconfirmedWeek?: boolean;
}

/**
 * Day pills and bounded week navigation with >= 48dp hit targets,
 * distinct Today vs Selected markers, and honest "Typical week" badge.
 */
export const DaySelector: React.FC<DaySelectorProps> = ({
  dates,
  selectedDate,
  onSelectDate,
  onPreviousWeek,
  onNextWeek,
  disablePrevWeek = false,
  disableNextWeek = false,
  onJumpToToday,
  weekLabel,
  isUnconfirmedWeek = false,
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
        <div className="min-w-0">
          <span className="text-meta text-[var(--label-secondary)] block truncate">
            {weekLabel || 'This week'}
          </span>
          {isUnconfirmedWeek && (
            <span className="inline-block mt-1 text-caption font-semibold px-2.5 py-0.5 rounded-full bg-[var(--alt-bg)] text-[var(--alt-label)] border border-[var(--alt-border)]">
              Typical week — not yet confirmed
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!isViewingToday && (
            <button
              type="button"
              onClick={() => (onJumpToToday ? onJumpToToday() : onSelectDate(todayStr))}
              className="min-h-[44px] px-3 rounded-full text-caption font-semibold text-[var(--brand)] bg-[var(--accent-soft)] ios-press"
            >
              Today
            </button>
          )}
          {onPreviousWeek && (
            <button
              type="button"
              onClick={onPreviousWeek}
              disabled={disablePrevWeek}
              aria-label="Previous week"
              className="min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[var(--label)] hover:bg-[var(--surface-tertiary)] ios-press disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={1.75} />
            </button>
          )}
          {onNextWeek && (
            <button
              type="button"
              onClick={onNextWeek}
              disabled={disableNextWeek}
              aria-label="Next week"
              className="min-w-[48px] min-h-[48px] rounded-full flex items-center justify-center text-[var(--label)] hover:bg-[var(--surface-tertiary)] ios-press disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="group" aria-label="Select day">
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
              className={`min-h-[60px] py-2 px-0.5 rounded-[16px] flex flex-col items-center justify-center gap-0.5 select-none ios-press ${
                !isSelected && isToday ? 'border-[1.5px] border-[var(--brand)]' : ''
              }`}
              style={{
                backgroundColor: isSelected ? 'var(--brand-fill)' : 'var(--surface)',
                color: isSelected ? '#FFFFFF' : 'var(--label)',
                boxShadow: isSelected ? undefined : 'var(--shadow-card)',
              }}
            >
              <span
                className="text-caption leading-none"
                style={{
                  color: isSelected
                    ? 'rgba(255,255,255,0.9)'
                    : isToday
                    ? 'var(--brand)'
                    : 'var(--label-secondary)',
                }}
              >
                {dayName.slice(0, 3)}
              </span>
              <span className="text-[16px] font-bold leading-tight tabular-nums mt-0.5">
                {dayNum}
              </span>
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isToday
                    ? isSelected
                      ? '#FFFFFF'
                      : 'var(--brand)'
                    : 'transparent',
                }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
