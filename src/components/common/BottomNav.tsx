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
 * Frosted native tab bar (90% opacity + 24px blur, 1px hairline, no heavy shadow).
 * Selected state uses brand color + filled icon + bold label + aria-selected.
 * Every tab hit area >= 48dp; tab bar itself never animates.
 */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  return (
    <nav
      aria-label="Main navigation"
      role="tablist"
      style={{
        backgroundColor: 'var(--tab-bg)',
        borderTopColor: 'var(--tab-border)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
      }}
      className="fixed bottom-0 inset-x-0 z-40 border-t pb-[max(0.35rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 h-[56px]">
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
              className="flex flex-col items-center justify-center gap-1 min-h-[48px] select-none"
              style={{
                color: isActive ? 'var(--brand)' : 'var(--label-secondary)',
              }}
            >
              <Icon
                className="w-[22px] h-[22px]"
                strokeWidth={isActive ? 2.25 : 1.75}
                fill={isActive && tab.id === 'ratings' ? 'currentColor' : 'none'}
              />
              <span
                className={`text-caption leading-none ${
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
  );
};
