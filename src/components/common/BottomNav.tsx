import React, { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { Utensils, CalendarDays, Star, MoreHorizontal, LucideIcon } from 'lucide-react';

export type NavTab = 'home' | 'menu' | 'ratings' | 'more';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const TABS: Array<{ id: NavTab; label: string; icon: LucideIcon }> = [
  { id: 'home', label: 'Today', icon: Utensils },
  { id: 'menu', label: 'Menu', icon: CalendarDays },
  { id: 'ratings', label: 'Ratings', icon: Star },
  { id: 'more', label: 'More', icon: MoreHorizontal },
];

const SPRING_TRANSITION = 'transform 350ms cubic-bezier(0.34, 1.4, 0.64, 1), box-shadow 260ms ease';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function triggerHaptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(5);
    }
  } catch {}
}

/**
 * Floating pill navigation bar with iOS-style liquid glass drag physics:
 * - Translucent glass bubble lifts (scale 1.08) on pointerdown.
 * - Tracks finger smoothly via rAF + translateX with zero transition while dragging.
 * - Applies velocity-driven horizontal liquid stretch (scaleX up to 1.15).
 * - Highlights nearest tab live (brand red + scale 1.1) with subtle Android haptic.
 * - Springs to nearest tab center on release (350ms overshoot curve).
 */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.id === activeTab));
  // Single source of truth for bubble + icon/label color during drag AND tap transitions
  const [dragHighlightIndex, setDragHighlightIndex] = useState<number | null>(null);
  const selectedIndex = dragHighlightIndex !== null ? dragHighlightIndex : activeIndex;
  const [isPressed, setIsPressed] = useState<boolean>(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    lastClientX: number;
    lastTime: number;
    currentX: number; // px relative to track left
    velocity: number; // px / ms
    didDrag: boolean;
    highlighted: number;
    trackWidth: number;
    slotWidth: number;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    lastClientX: 0,
    lastTime: 0,
    currentX: 0,
    velocity: 0,
    didDrag: false,
    highlighted: activeIndex,
    trackWidth: 0,
    slotWidth: 0,
  });

  const applyBubbleTransform = useCallback(
    (xPx: number, scaleX: number, scaleY: number, animate: boolean, lifted: boolean) => {
      const bubble = bubbleRef.current;
      if (!bubble) return;
      const reduced = prefersReducedMotion();
      bubble.style.transition = animate && !reduced ? SPRING_TRANSITION : 'none';
      bubble.style.boxShadow = lifted
        ? 'var(--pill-bubble-shadow-active)'
        : 'var(--pill-bubble-shadow)';

      if (reduced) {
        bubble.style.transform = `translateX(${xPx}px)`;
      } else {
        bubble.style.transform = `translateX(${xPx}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }
    },
    []
  );

  // Sync bubble when activeTab changes externally (tap, route change, back button)
  const snapToIndex = useCallback(
    (idx: number, animate: boolean) => {
      const track = trackRef.current;
      if (!track) return;
      const slotWidth = track.clientWidth / TABS.length;
      const targetX = idx * slotWidth;
      applyBubbleTransform(targetX, 1, 1, animate, false);
    },
    [applyBubbleTransform]
  );

  useLayoutEffect(() => {
    snapToIndex(selectedIndex, false);
  }, []);

  useEffect(() => {
    if (!dragStateRef.current.active) {
      setDragHighlightIndex(null);
      snapToIndex(activeIndex, true);
    }
  }, [activeIndex, snapToIndex]);

  // Keep bubble aligned on viewport resize / orientation change
  useEffect(() => {
    snapToIndex(activeIndex, false);
    const onResize = () => {
      if (!dragStateRef.current.active) {
        snapToIndex(activeIndex, false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [activeIndex, snapToIndex]);

  const computeNearestIndex = (xPx: number, slotWidth: number) =>
    Math.max(0, Math.min(TABS.length - 1, Math.round(xPx / slotWidth)));

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const track = trackRef.current;
    if (!track || (e.pointerType === 'mouse' && e.button !== 0)) return;

    const rect = track.getBoundingClientRect();
    const slotWidth = rect.width / TABS.length;
    const maxOffset = rect.width - slotWidth;
    const now = performance.now();

    // Start bubble under current active tab if user begins dragging from outside it,
    // or smoothly keep it anchored to the active index until movement starts
    const currentBubbleX = activeIndex * slotWidth;

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      lastClientX: e.clientX,
      lastTime: now,
      currentX: Math.max(0, Math.min(maxOffset, currentBubbleX)),
      velocity: 0,
      didDrag: false,
      highlighted: activeIndex,
      trackWidth: rect.width,
      slotWidth,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    setIsPressed(true);
    applyBubbleTransform(dragStateRef.current.currentX, 1.08, 1.08, true, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state.active || e.pointerId !== state.pointerId) return;

    const totalDelta = Math.abs(e.clientX - state.startClientX);
    if (!state.didDrag && totalDelta > 6) {
      state.didDrag = true;
    }
    if (!state.didDrag) return;

    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    const slotWidth = state.slotWidth;
    const maxOffset = state.trackWidth - slotWidth;

    const rawX = e.clientX - rect.left - slotWidth / 2;
    const clampedX = Math.max(0, Math.min(maxOffset, rawX));

    const now = performance.now();
    const dt = Math.max(8, now - state.lastTime);
    const instVel = (e.clientX - state.lastClientX) / dt;
    state.velocity = state.velocity * 0.55 + instVel * 0.45;
    state.lastClientX = e.clientX;
    state.lastTime = now;
    state.currentX = clampedX;

    const speed = Math.abs(state.velocity);
    // Liquid stretch: scaleX up to 1.15 based on drag velocity
    const scaleX = Math.min(1.15, 1.08 + speed * 0.09);
    const scaleY = Math.max(1.01, 1.08 - speed * 0.05);

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      applyBubbleTransform(clampedX, scaleX, scaleY, false, true);
    });

    const nearest = computeNearestIndex(clampedX, slotWidth);
    if (nearest !== state.highlighted) {
      state.highlighted = nearest;
      setDragHighlightIndex(nearest);
      triggerHaptic();
    }
  };

  const finishInteraction = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
    const state = dragStateRef.current;
    if (!state.active || e.pointerId !== state.pointerId) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    let targetIdx = activeIndex;
    if (!cancelled) {
      if (state.didDrag) {
        targetIdx = computeNearestIndex(state.currentX, state.slotWidth);
      } else {
        // Normal tap: pick slot based on pointer X coordinate inside track
        const track = trackRef.current;
        if (track) {
          const rect = track.getBoundingClientRect();
          const relX = e.clientX - rect.left;
          targetIdx = Math.max(0, Math.min(TABS.length - 1, Math.floor(relX / (rect.width / TABS.length))));
        }
      }
    }

    state.active = false;
    state.pointerId = null;
    state.didDrag = false;
    state.velocity = 0;

    setIsPressed(false);
    setDragHighlightIndex(null);
    snapToIndex(targetIdx, true);

    if (!cancelled && TABS[targetIdx].id !== activeTab) {
      onTabChange(TABS[targetIdx].id);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % TABS.length;
      onTabChange(TABS[next].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + TABS.length) % TABS.length;
      onTabChange(TABS[prev].id);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onTabChange(TABS[idx].id);
    }
  };

  return (
    <div
      className="fixed left-4 right-4 z-40 pointer-events-none flex justify-center"
      style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <nav
        aria-label="Main navigation"
        role="tablist"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishInteraction(e, false)}
        onPointerCancel={(e) => finishInteraction(e, true)}
        style={{
          height: '68px',
          borderRadius: '999px',
          backgroundColor: 'var(--pill-tab-bg)',
          borderColor: 'var(--pill-tab-border)',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        }}
        className="liquid-pill-bar pointer-events-auto w-full max-w-[420px] border p-1.5 relative flex items-center"
      >
        <div ref={trackRef} className="relative grid grid-cols-4 w-full h-full items-center">
          {/* Liquid glass bubble indicator */}
          <span
            ref={bubbleRef}
            aria-hidden="true"
            className="liquid-glass-bubble absolute inset-y-0 left-0 w-1/4 rounded-full pointer-events-none border"
            style={{
              background: 'var(--pill-bubble-bg)',
              borderColor: 'var(--pill-bubble-border)',
              boxShadow: isPressed
                ? 'var(--pill-bubble-shadow-active)'
                : 'var(--pill-bubble-shadow)',
              backdropFilter: 'blur(16px) saturate(180%)',
              WebkitBackdropFilter: 'blur(16px) saturate(180%)',
            }}
          />

          {TABS.map((tab, idx) => {
            const Icon = tab.icon;
            const isSelected = selectedIndex === idx;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-current={isSelected ? 'page' : undefined}
                data-highlighted={isSelected ? 'true' : 'false'}
                onClick={(e) => {
                  // Handle synthetic assistive-tech activation without double-firing pointerup taps
                  if (e.detail === 0 && TABS[idx].id !== activeTab) {
                    onTabChange(TABS[idx].id);
                  }
                }}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className="liquid-tab-btn relative z-10 flex flex-col items-center justify-center gap-[3px] min-h-[48px] h-full rounded-full focus-visible:outline-2 focus-visible:outline-offset-0"
                style={{
                  color: isSelected ? 'var(--brand)' : 'var(--pill-tab-inactive)',
                }}
              >
                <Icon
                  className="w-6 h-6 shrink-0 pointer-events-none"
                  strokeWidth={isSelected ? 2.2 : 1.75}
                  fill={isSelected && tab.id === 'ratings' ? 'currentColor' : 'none'}
                />
                <span
                  className={`text-[11px] leading-none tracking-[0.01em] pointer-events-none ${
                    isSelected ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
