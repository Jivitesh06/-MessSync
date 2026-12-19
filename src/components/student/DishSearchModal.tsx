import React, { useState } from 'react';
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

  if (!isOpen) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 sm:pt-20 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search dishes"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[80dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <Search className="w-4 h-4 text-slate-400 ml-1 shrink-0" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search dishes..."
            className="flex-1 text-sm sm:text-base text-slate-900 dark:text-white placeholder-slate-400 bg-transparent focus:outline-hidden"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear search"
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white px-2 py-1"
          >
            Close
          </button>
        </div>

        {/* Results */}
        <div className="overflow-y-auto p-4 space-y-3">
          {cleanQ.length < 2 ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-sm text-slate-400">Type at least 2 characters to search.</p>
              <div className="flex flex-wrap justify-center gap-2">
                {['Paneer', 'Rajma', 'Dal Makhani', 'Chana', 'Kheer', 'Bhature'].map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    onClick={() => setQueryText(sug)}
                    className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-1.5 rounded-full transition-colors"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <p className="text-center py-6 text-sm text-slate-500 dark:text-slate-400">
              No dishes found matching &ldquo;{queryText}&rdquo;.
            </p>
          ) : (
            <div className="space-y-2.5">
              {results.map((res, idx) => {
                const resolved = resolveDishStructure(res.dish);
                return (
                  <button
                    type="button"
                    key={`${res.mealId}-${res.dish.id}-${idx}`}
                    onClick={() => {
                      onSelectMeal?.(res.date, res.mealId);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-chitkara/50 transition-colors flex items-center justify-between gap-3"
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
                      <p className="text-xs text-slate-500 dark:text-slate-400 px-0.5">
                        {res.dayOfWeek} · {res.mealName} · {formatTime12h(res.startTime)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
