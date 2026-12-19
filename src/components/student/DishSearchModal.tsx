import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { WeekMenu, Dish } from '@/types/menu';
import { Search, X, ChevronRight } from 'lucide-react';
import { formatTime12h, getTodayIST } from '@/utils/dateUtils';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { FoodTile } from './FoodTile';
import { AlternativeFoodTile } from './AlternativeFoodTile';

interface DishSearchModalProps {
  weekMenu: WeekMenu;
  isOpen: boolean;
  onClose: () => void;
  onSelectMeal?: (date: string, mealId: string) => void;
}

interface SearchResult {
  dish: Dish;
  date: string;
  dayOfWeek: string;
  mealName: string;
  startTime: string;
  mealId: string;
}

export const DishSearchModal: React.FC<DishSearchModalProps> = ({
  weekMenu,
  isOpen,
  onClose,
  onSelectMeal,
}) => {
  const [queryText, setQueryText] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  const results: SearchResult[] = [];
  const cleanQ = queryText.trim().toLowerCase();
  const todayStr = getTodayIST();

  if (cleanQ.length >= 2) {
    Object.entries(weekMenu.days).forEach(([date, meals]) => {
      meals.forEach((meal) => {
        meal.dishes.forEach((dish) => {
          const resolved = resolveDishStructure(dish);
          const matchesOption = resolved.options.some(
            (o) =>
              o.name.toLowerCase().includes(cleanQ) ||
              (o.servingCondition && o.servingCondition.toLowerCase().includes(cleanQ))
          );
          const matchesName = dish.name.toLowerCase().includes(cleanQ);
          const matchesCondition = Boolean(
            resolved.servingCondition &&
              resolved.servingCondition.toLowerCase().includes(cleanQ)
          );

          if (matchesName || matchesOption || matchesCondition) {
            results.push({
              dish,
              date,
              dayOfWeek: meal.dayOfWeek,
              mealName: meal.name,
              startTime: meal.startTime,
              mealId: meal.id,
            });
          }
        });
      });
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-start justify-center p-0 sm:p-4 sm:pt-20 bg-black/45 backdrop-blur-[2px] ios-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search dishes"
    >
      <div
        className="w-full max-w-lg bg-[var(--surface-primary)] rounded-t-[26px] sm:rounded-[24px] shadow-[var(--shadow-ios-sheet)] overflow-hidden flex flex-col max-h-[85dvh] ios-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-9 h-[5px] rounded-full bg-[var(--surface-tertiary)]" />
        </div>

        <div className="px-4 py-3 border-b border-[var(--separator)] flex items-center gap-2.5 shrink-0">
          <div className="flex-1 flex items-center gap-2 bg-[var(--surface-secondary)] rounded-[12px] px-3 h-10">
            <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            <input
              type="text"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search dishes"
              className="flex-1 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] bg-transparent focus:outline-hidden"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Clear search"
                className="text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[15px] font-medium text-[var(--accent)] px-1 ios-press"
          >
            Done
          </button>
        </div>

        <div className="overflow-y-auto scroll-container px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5">
          {cleanQ.length < 2 ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-[14px] text-[var(--text-secondary)]">
                Find when a dish is served this week.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {['Paneer', 'Rajma', 'Dal Makhani', 'Chana', 'Kheer', 'Bhature'].map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    onClick={() => setQueryText(sug)}
                    className="text-[13px] font-medium bg-[var(--surface-secondary)] text-[var(--text-primary)] px-3.5 py-1.5 rounded-full ios-press"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <p className="text-center py-8 text-[14px] text-[var(--text-secondary)]">
              No dishes matching &ldquo;{queryText}&rdquo;.
            </p>
          ) : (
            results.map((res, idx) => {
              const resolved = resolveDishStructure(res.dish);
              return (
                <button
                  type="button"
                  key={`${res.mealId}-${res.dish.id}-${idx}`}
                  onClick={() => {
                    onSelectMeal?.(res.date, res.mealId);
                    onClose();
                  }}
                  className="w-full text-left p-3 rounded-[18px] bg-[var(--surface-secondary)]/60 flex items-center justify-between gap-3 ios-press"
                >
                  <div className="flex-1 min-w-0 space-y-2">
                    {resolved.itemType === 'alternative' && resolved.options.length >= 2 ? (
                      <AlternativeFoodTile
                        dish={res.dish}
                        isToday={res.date === todayStr}
                        compact
                      />
                    ) : (
                      <FoodTile dish={res.dish} compact />
                    )}
                    <p className="text-[12px] text-[var(--text-secondary)] px-0.5">
                      {res.dayOfWeek} · {res.mealName} · {formatTime12h(res.startTime)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
