import React, { useState, useEffect, useCallback } from 'react';
import { WeekMenu } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { menuService } from '@/services/menuService';
import { ratingService } from '@/services/ratingService';
import { mealTimingService, normalizeWeekMenuTimings } from '@/services/mealTimingService';
import { syncService, useSyncStatus } from '@/services/syncService';
import { authService } from '@/services/authService';
import { getTodayIST } from '@/utils/dateUtils';
import { CalendarX2, WifiOff, RefreshCw } from 'lucide-react';

import { BottomNav, NavTab } from '@/components/common/BottomNav';
import { DishSearchModal } from '@/components/student/DishSearchModal';

import { HomePage } from '@/pages/HomePage';
import { MenuPage } from '@/pages/MenuPage';
import { RatingsPage } from '@/pages/RatingsPage';
import { MorePage } from '@/pages/MorePage';
import { AdminPage } from '@/pages/AdminPage';

type AppRoute = NavTab | 'admin';

function readRouteFromHash(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const h = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (h === 'menu' || h === 'ratings' || h === 'more' || h === 'admin') {
    return h;
  }
  return 'home';
}

export const App: React.FC = () => {
  const [activeTab, setActiveTabState] = useState<AppRoute>(() => readRouteFromHash());
  const [targetDate, setTargetDate] = useState<string>(getTodayIST());
  const [selectedMenuDate, setSelectedMenuDate] = useState<string | undefined>(undefined);
  const [weekMenu, setWeekMenu] = useState<WeekMenu | null>(null);
  const [nextMondayMeals, setNextMondayMeals] = useState<WeekMenu['days'][string] | undefined>(undefined);
  const [liveAggregates, setLiveAggregates] = useState<Record<string, RatingAggregate>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  const syncState = useSyncStatus();

  const navigateTab = useCallback((tab: AppRoute, options?: { replace?: boolean }) => {
    setActiveTabState(tab);
    const desired = tab === 'home' ? '#today' : `#${tab}`;
    if (options?.replace) {
      window.history.replaceState(null, '', desired);
    } else if (window.location.hash !== desired) {
      window.history.pushState(null, '', desired);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleAdminLoggedOut = useCallback(() => {
    navigateTab('home', { replace: true });
    // Refresh active menu view seamlessly without requiring page reload
    menuService.getWeekMenu(targetDate).then((menu) => {
      setWeekMenu(menu);
    });
  }, [navigateTab, targetDate]);

  useEffect(() => {
    const onHashOrPop = () => {
      setActiveTabState(readRouteFromHash());
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  useEffect(() => {
    syncService.init();
    authService.init();
  }, []);

  useEffect(() => {
    return mealTimingService.subscribeToTimings((timings) => {
      setWeekMenu((prev) => (prev ? normalizeWeekMenuTimings(prev, timings) : prev));
    });
  }, []);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    menuService.getWeekMenu(targetDate).then((menu) => {
      if (isMounted) {
        setWeekMenu(menu);
        setLoading(false);
      }
    });

    const unsub = menuService.subscribeToWeekMenu(targetDate, (updatedMenu) => {
      if (isMounted) {
        setWeekMenu(updatedMenu);
        setLoading(false);
      }
    });

    const todayStr = getTodayIST();
    const d = new Date(todayStr + 'T12:00:00Z');
    const tomorrow = new Date(d);
    tomorrow.setUTCDate(d.getUTCDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    menuService.getWeekMenu(tomorrowStr).then((tomorrowWeek) => {
      if (isMounted && tomorrowWeek?.days?.[tomorrowStr]) {
        setNextMondayMeals(tomorrowWeek.days[tomorrowStr]);
      }
    });

    return () => {
      isMounted = false;
      unsub();
    };
  }, [targetDate]);

  useEffect(() => {
    if (!weekMenu) {
      setLiveAggregates({});
      return;
    }
    const unsub = ratingService.subscribeToWeekRatings(
      weekMenu.startDate,
      weekMenu.endDate,
      (aggMap) => {
        setLiveAggregates(aggMap);
      }
    );
    return unsub;
  }, [weekMenu?.startDate, weekMenu?.endDate]);

  const handleNavigateWeek = useCallback(
    (offsetDays: number) => {
      const d = new Date(targetDate + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + offsetDays);
      const nextDate = d.toISOString().split('T')[0];
      setSelectedMenuDate(nextDate);
      setTargetDate(nextDate);
    },
    [targetDate]
  );

  const handleRetryLoad = () => {
    setLoading(true);
    menuService.getWeekMenu(targetDate).then((menu) => {
      setWeekMenu(menu);
      setLoading(false);
    });
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-main)] flex items-center justify-center p-4">
        <div className="w-6 h-6 rounded-full border-2 border-[var(--separator)] border-t-[var(--accent)] animate-spin" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col font-sans selection:bg-red-500/15">
      {/* Contextual offline strip — only rendered when actually offline */}
      {!syncState.isOnline && activeTab !== 'admin' && (
        <div className="pt-[env(safe-area-inset-top)] bg-amber-500/10 border-b border-amber-500/20">
          <div className="max-w-2xl mx-auto px-4 py-1.5 flex items-center justify-center gap-1.5 text-[12px] font-medium text-amber-800 dark:text-amber-300">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline — showing saved menu</span>
          </div>
        </div>
      )}

      {/* Main Content starts naturally below native iOS status bar / safe area */}
      <main
        className={`flex-1 max-w-2xl w-full mx-auto px-4 sm:px-5 ${
          !syncState.isOnline && activeTab !== 'admin'
            ? 'pt-3'
            : 'pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-6'
        }`}
      >
        <div key={activeTab} className="ios-fade-in">
          {activeTab === 'admin' ? (
            <AdminPage
              currentWeekMenu={weekMenu}
              targetDate={targetDate}
              liveAggregates={liveAggregates}
              onMenuUpdated={(updated) => setWeekMenu(updated)}
              onExitToStudent={() => navigateTab('home')}
              onLoggedOut={handleAdminLoggedOut}
            />
          ) : activeTab === 'more' ? (
            <MorePage
              onOpenAdminLogin={() => navigateTab('admin')}
              onNavigateToAdmin={() => navigateTab('admin')}
              onLoggedOut={handleAdminLoggedOut}
            />
          ) : activeTab === 'ratings' ? (
            <RatingsPage />
          ) : !weekMenu ? (
            <div className="bg-[var(--surface-primary)] rounded-[var(--radius-card)] p-8 shadow-[var(--shadow-card)] text-center space-y-3 my-4">
              <CalendarX2 className="w-7 h-7 text-[var(--text-secondary)] mx-auto" />
              <h2 className="text-[17px] font-semibold text-[var(--text-primary)] tracking-tight">
                No menu published yet
              </h2>
              <p className="text-[14px] text-[var(--text-secondary)] max-w-xs mx-auto leading-relaxed">
                {!syncState.isOnline
                  ? 'Connect to the internet to load the latest menu.'
                  : 'Check back soon for the updated mess schedule.'}
              </p>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="mt-1 px-4 py-2 rounded-full bg-[var(--text-primary)] text-[var(--surface-primary)] text-[13px] font-semibold inline-flex items-center gap-1.5 ios-press"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : activeTab === 'home' ? (
            <HomePage
              weekMenu={weekMenu}
              tomorrowMealsOverride={nextMondayMeals}
              liveAggregates={liveAggregates}
            />
          ) : (
            <MenuPage
              weekMenu={weekMenu}
              initialSelectedDate={selectedMenuDate}
              liveAggregates={liveAggregates}
              onOpenSearch={() => setIsSearchOpen(true)}
              onNavigateWeek={handleNavigateWeek}
              onJumpToToday={() => {
                const today = getTodayIST();
                setSelectedMenuDate(today);
                setTargetDate(today);
              }}
            />
          )}
        </div>
      </main>

      {activeTab !== 'admin' && (
        <BottomNav activeTab={activeTab} onTabChange={navigateTab} />
      )}

      {weekMenu && (
        <DishSearchModal
          weekMenu={weekMenu}
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          onSelectMeal={(date) => {
            setSelectedMenuDate(date);
            navigateTab('menu');
          }}
        />
      )}
    </div>
  );
};

export default App;
