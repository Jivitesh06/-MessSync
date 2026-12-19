import React from 'react';
import { Utensils, CalendarDays, Star, MoreHorizontal } from 'lucide-react';

export type NavTab = 'home' | 'menu' | 'ratings' | 'more';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'home' as NavTab, label: 'Today', icon: Utensils },
    { id: 'menu' as NavTab, label: 'Menu', icon: CalendarDays },
    { id: 'ratings' as NavTab, label: 'Ratings', icon: Star },
    { id: 'more' as NavTab, label: 'More', icon: MoreHorizontal },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-[max(0.35rem,env(safe-area-inset-bottom))]">
      <div className="max-w-md mx-auto grid grid-cols-4 h-13 sm:h-14 pt-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors select-none ${
                isActive ? 'text-chitkara' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <div
                className={`px-3 py-0.5 rounded-full transition-colors ${
                  isActive ? 'bg-red-50' : 'bg-transparent'
                }`}
              >
                <Icon className={`w-[19px] h-[19px] ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              </div>
              <span className={`text-[10px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
