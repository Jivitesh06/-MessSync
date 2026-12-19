import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { WeekMenu, Dish } from '@/types/menu';
import { Search, X, ChevronRight } from 'lucide-react';
import { getTodayIST, getWeekBoundaries } from '@/utils/dateUtils';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { DietaryMark } from '@/components/common/DietaryMark';
import { DishIcon } from '@/components/common/DishIcon';

interface DishSearchModalProps {
  weekMenu: WeekMenu;
  isOpen: boolean;
  onClose: () => void;
  onSelectMeal?: (date: string, slotId: string, dishId: string) => void;
}

interface SearchResult {
  dishId: string;
  label: string;
  isVegetarian: boolean;
  date: string;
  formattedDate: string;
  mealName: string;
  slotId: string;
  mealId: string;
  isUnconfirmed: boolean;
}

function formatSearchDate(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T12:00:00Z');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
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
  const dragPointerIdRef = useRef<number | null>(null);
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

  const todayStr = getTodayIST();
  const currentWeekMonday = getWeekBoundaries(todayStr).monday;
  const isUnconfirmedWeek =
    weekMenu.startDate > currentWeekMonday && Boolean(weekMenu.isRecurringTemplate);

  const results: SearchResult[] = [];
  const cleanQ = queryText.trim().toLowerCase();

  if (cleanQ.length >= 2) {
    Object.entries(weekMenu.days).forEach(([date, meals]) => {
      const formattedDate = formatSearchDate(date);
      meals.forEach((meal) => {
        const mealLabel = meal.slotId === 'snacks' ? 'Evening Snacks' : meal.name;

        meal.dishes.forEach((dish: Dish) => {
          const resolved = resolveDishStructure(dish);
          if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
            resolved.options.forEach((opt) => {
              if (
                opt.name.toLowerCase().includes(cleanQ) ||
                (opt.servingCondition && opt.servingCondition.toLowerCase().includes(cleanQ))
              ) {
                results.push({
                  dishId: dish.id,
                  label: opt.servingCondition ? `${opt.name} (${opt.servingCondition})` : opt.name,
                  isVegetarian: opt.isVegetarian,
                  date,
                  formattedDate,
                  mealName: mealLabel,
                  slotId: meal.slotId,
                  mealId: meal.id,
                  isUnconfirmed: isUnconfirmedWeek,
                });
              }
            });
          } else if (
            dish.name.toLowerCase().includes(cleanQ) ||
            (resolved.servingCondition && resolved.servingCondition.toLowerCase().includes(cleanQ))
          ) {
            results.push({
              dishId: dish.id,
              label: dish.name,
              isVegetarian: dish.isVegetarian,
              date,
              formattedDate,
              mealName: mealLabel,
              slotId: meal.slotId,
              mealId: meal.id,
              isUnconfirmed: isUnconfirmedWeek,
            });
          }
        });
      });
    });
  }

  const onDragDown = (e: React.PointerEvent<HTMLElement>) => {
    dragStartYRef.current = e.clientY;
    dragPointerIdRef.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };
  const onDragMove = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartYRef.current === null || e.pointerId !== dragPointerIdRef.current) return;
    const dy = e.clientY - dragStartYRef.current;
    if (dy > 0) setDragY(dy);
  };
  const onDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerId !== dragPointerIdRef.current) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    const shouldClose = dragY > 80;
    dragStartYRef.current = null;
    dragPointerIdRef.current = null;
    setDragY(0);
    if (shouldClose) onClose();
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
          className="cursor-grab active:cursor-grabbing touch-none select-none flex justify-center pt-3 pb-1 shrink-0"
          style={{ WebkitUserSelect: 'none' }}
          onPointerDown={onDragDown}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <span className="w-10 h-[5px] rounded-full bg-[var(--surface-tertiary)]" />
        </div>

        <div className="px-4 py-2.5 border-b border-[var(--separator)] flex items-center gap-2 shrink-0">
          <div className="flex-1 flex items-center gap-2 bg-[var(--surface-secondary)] rounded-[12px] pl-3 pr-0.5 min-h-[46px]">
            <Search className="w-4 h-4 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
            {/* Use type="text" + inputMode="search" so browsers do NOT inject a duplicate native × icon */}
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search dishes this week"
              className="flex-1 min-w-0 text-body font-normal text-[var(--label)] placeholder:text-[var(--label-secondary)] bg-transparent focus:outline-hidden"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => {
                  setQueryText('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[var(--label-secondary)] hover:text-[var(--label)] shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-2.5 text-body font-semibold text-[var(--brand)] ios-press shrink-0"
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
                className="min-h-[44px] px-5 rounded-full bg-[var(--surface-secondary)] text-meta font-semibold text-[var(--brand)] ios-press"
              >
                Clear search
              </button>
            </div>
          ) : (
            results.map((res, idx) => (
              <button
                type="button"
                key={`${res.mealId}-${res.dishId}-${idx}`}
                onClick={() => {
                  onSelectMeal?.(res.date, res.slotId, res.dishId);
                  onClose();
                }}
                className="w-full text-left min-h-[60px] px-3.5 py-3 rounded-[16px] bg-[var(--surface-secondary)] flex items-center justify-between gap-3 ios-press"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <DishIcon dishName={res.label} className="w-5 h-5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <DietaryMark dishName={res.label} isVegetarian={res.isVegetarian} size="sm" />
                      <span className="text-body text-[var(--label)] truncate">{res.label}</span>
                    </div>
                    <p className="text-meta text-[var(--label-secondary)]">
                      {res.formattedDate} · {res.mealName}
                    </p>
                    {res.isUnconfirmed && (
                      <span className="inline-block mt-1 text-caption font-semibold px-2 py-0.5 rounded-full bg-[var(--alt-bg)] text-[var(--alt-label)] border border-[var(--alt-border)]">
                        Typical week — not yet confirmed
                      </span>
                    )}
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
