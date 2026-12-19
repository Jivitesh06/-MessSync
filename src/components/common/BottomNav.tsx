import React from 'react';
import { Utensils, CalendarDays, Star, MoreHorizontal } from 'lucide-react';

export type NavTab = 'home' | 'menu' | 'ratings' | 'more';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

const TABS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Today', icon: Utensils },
  { id: 'menu', label: 'Menu', icon: CalendarDays },
  { id: 'ratings', label: 'Ratings', icon: Star },
  { id: 'more', label: 'More', icon: MoreHorizontal },
];

/**
 * Native iOS-inspired translucent tab bar with controlled backdrop blur,
 * crisp outline icons, subtle active accent, and bottom safe-area spacing.
 */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  return (
    <nav
      aria-label="Main navigation"
      style={{
        backgroundColor: 'var(--tab-bg)',
        borderTopColor: 'var(--tab-border)',
      }}
      className="fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-xl pb-[max(0.35rem,env(safe-area-inset-bottom))]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 h-[50px]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-[3px] min-h-[44px] select-none transition-colors duration-150 active:scale-[0.95] ${
                isActive
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon
                className={`w-[22px] h-[22px] transition-all duration-150 ${
                  isActive ? 'stroke-[2.2]' : 'stroke-[1.65]'
                }`}
              />
              <span
                className={`text-[10px] tracking-[0.01em] leading-none ${
                  isActive ? 'font-semibold' : 'font-medium'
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
