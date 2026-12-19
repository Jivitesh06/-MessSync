import React from 'react';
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

/**
 * Floating iOS pill navigation bar:
 * - Fixed 16px from left/right, calc(12px + safe-area-inset-bottom) from bottom.
 * - 68px tall, fully rounded, frosted blur + saturate, 1px subtle border & soft shadow.
 * - Smoothly sliding translucent brand-red pill behind the active tab (300ms spring-like curve).
 */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.id === activeTab));

  return (
    <div
      className="fixed left-4 right-4 z-40 pointer-events-none flex justify-center"
      style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <nav
        aria-label="Main navigation"
        role="tablist"
        style={{
          height: '68px',
          borderRadius: '999px',
          backgroundColor: 'var(--pill-tab-bg)',
          borderColor: 'var(--pill-tab-border)',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        }}
        className="pointer-events-auto w-full max-w-[420px] border p-1.5 relative flex items-center"
      >
        {/* Sliding active indicator pill */}
        <div
          className="relative grid grid-cols-4 w-full h-full items-center"
        >
          <span
            aria-hidden="true"
            className="pill-tab-indicator absolute inset-y-0 left-0 w-1/4 rounded-full pointer-events-none"
            style={{
              backgroundColor: 'var(--pill-tab-active-bg)',
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />

          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onTabChange(tab.id)}
                className="pill-tab-btn relative z-10 flex flex-col items-center justify-center gap-[3px] min-h-[48px] h-full rounded-full select-none focus-visible:outline-2 focus-visible:outline-offset-0"
                style={{
                  color: isActive ? 'var(--brand)' : 'var(--pill-tab-inactive)',
                }}
              >
                <Icon
                  className="w-6 h-6 shrink-0"
                  strokeWidth={isActive ? 2.2 : 1.75}
                  fill={isActive && tab.id === 'ratings' ? 'currentColor' : 'none'}
                />
                <span
                  className={`text-[11px] leading-none tracking-[0.01em] ${
                    isActive ? 'font-bold' : 'font-medium'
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
