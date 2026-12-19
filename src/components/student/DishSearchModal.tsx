import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { WeekMenu, Dish } from '@/types/menu';
import { Search, X, ChevronRight } from 'lucide-react';
import { formatTime12h, getTodayIST } from '@/utils/dateUtils';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { DietaryMark } from '@/components/common/DietaryMark';
import { DishIcon } from '@/components/common/DishIcon';

interface DishSearchModalProps {
  weekMenu: WeekMenu;
  isOpen: boolean;
  onClose: () => void;
  onSelectMeal?: (date: string, mealId: string) => void;
}

interface SearchResult {
  label: string;
  isVegetarian: boolean;
  date: string;
  dayShort: string;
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
  const [dragY, setDragY] = useState<number>(0);
  const dragStartYRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setDragY(0);

    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const results: SearchResult[] = [];
  const cleanQ = queryText.trim().toLowerCase();

  if (cleanQ.length >= 2) {
    Object.entries(weekMenu.days).forEach(([date, meals]) => {
      meals.forEach((meal) => {
        const dayShort = meal.dayOfWeek.slice(0, 3);
        const mealShort = meal.slotId === 'snacks' ? 'Snacks' : meal.name;

        meal.dishes.forEach((dish: Dish) => {
          const resolved = resolveDishStructure(dish);
          if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
            resolved.options.forEach((opt) => {
              if (
                opt.name.toLowerCase().includes(cleanQ) ||
                (opt.servingCondition && opt.servingCondition.toLowerCase().includes(cleanQ))
              ) {
                results.push({
                  label: opt.servingCondition ? `${opt.name} (${opt.servingCondition})` : opt.name,
                  isVegetarian: opt.isVegetarian,
                  date,
                  dayShort,
                  mealName: mealShort,
                  startTime: meal.startTime,
                  mealId: meal.id,
                });
              }
            });
          } else if (
            dish.name.toLowerCase().includes(cleanQ) ||
            (resolved.servingCondition && resolved.servingCondition.toLowerCase().includes(cleanQ))
          ) {
            results.push({
              label: dish.name,
              isVegetarian: dish.isVegetarian,
              date,
              dayShort,
              mealName: mealShort,
              startTime: meal.startTime,
              mealId: meal.id,
            });
          }
        });
      });
    });
  }

  const todayStr = getTodayIST();

  const onTouchStart = (e: React.TouchEvent) => { dragStartYRef.current = e.touches[0].clientY; };
  const onTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null) return;
    const dy = e.touches[0].clientY - dragStartYRef.current;
    if (dy > 0) setDragY(dy);
  };
  const onTouchEnd = () => {
    if (dragY > 90) onClose();
    setDragY(0);
    dragStartYRef.current = null;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-start justify-center p-0 sm:p-4 sm:pt-16 bg-black/45 backdrop-blur-[2px] ios-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search dishes"
    >
      <div
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY > 0 ? 'none' : 'transform 220ms var(--ease-out)',
        }}
        className="w-full max-w-lg bg-[var(--surface)] rounded-t-[24px] sm:rounded-[20px] shadow-[var(--shadow-sheet)] overflow-hidden flex flex-col max-h-[86dvh] ios-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sm:hidden flex justify-center pt-3 pb-1 shrink-0 touch-none"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <span className="w-10 h-[5px] rounded-full bg-[var(--surface-tertiary)]" />
        </div>

        <div className="px-4 py-3 border-b border-[var(--separator)] flex items-center gap-2 shrink-0">
          <div className="flex-1 flex items-center gap-2 bg-[var(--surface-secondary)] rounded-[12px] px-3 min-h-[44px]">
            <Search className="w-4 h-4 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
            <input
              ref={inputRef}
              type="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search dishes this week"
              className="flex-1 text-body font-normal text-[var(--label)] placeholder:text-[var(--label-secondary)] bg-transparent focus:outline-hidden"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                aria-label="Clear search"
                className="w-10 h-10 -mr-2 flex items-center justify-center text-[var(--label-secondary)]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-2.5 text-body font-semibold text-[var(--brand)] ios-press shrink-0"
          >
            Done
          </button>
        </div>

        <div className="overflow-y-auto scroll-container px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5">
          {cleanQ.length < 2 ? (
            <div className="text-center py-4 space-y-3">
              <p className="text-meta text-[var(--label-secondary)]">
                Find when a dish is served this week.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {['Paneer', 'Rajma', 'Dal Makhani', 'Chana', 'Kheer', 'Bhature'].map((sug) => (
                  <button
                    type="button"
                    key={sug}
                    onClick={() => setQueryText(sug)}
                    className="min-h-[44px] text-meta bg-[var(--surface-secondary)] text-[var(--label)] px-4 rounded-full ios-press"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-body text-[var(--label)]">
                No dish matches &ldquo;{queryText.trim()}&rdquo; this week.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQueryText('');
                  inputRef.current?.focus();
                }}
                className="min-h-[48px] px-5 rounded-full bg-[var(--surface-secondary)] text-meta font-semibold text-[var(--brand)] ios-press"
              >
                Clear search
              </button>
            </div>
          ) : (
            results.map((res, idx) => (
              <button
                type="button"
                key={`${res.mealId}-${res.label}-${idx}`}
                onClick={() => {
                  onSelectMeal?.(res.date, res.mealId);
                  onClose();
                }}
                className="w-full text-left min-h-[60px] px-3.5 py-3 rounded-[16px] bg-[var(--surface-secondary)] flex items-center justify-between gap-3 ios-press"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <DishIcon dishName={res.label} className="w-5 h-5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <DietaryMark dishName={res.label} isVegetarian={res.isVegetarian} size="sm" />
                      <span className="text-body text-[var(--label)] truncate">{res.label}</span>
                    </div>
                    <p className="text-meta text-[var(--label-secondary)] mt-0.5">
                      {res.date === todayStr ? 'Today' : res.dayShort} {res.mealName} · {formatTime12h(res.startTime)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
