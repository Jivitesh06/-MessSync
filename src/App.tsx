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

import { Header } from '@/components/common/Header';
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

  // Sync active tab with URL hash so browser back/forward and deep links work cleanly
  const navigateTab = useCallback((tab: AppRoute) => {
    setActiveTabState(tab);
    const desired = tab === 'home' ? '#today' : `#${tab}`;
    if (window.location.hash !== desired) {
      window.history.pushState(null, '', desired);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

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

  // Initialize network & auth listeners on launch
  useEffect(() => {
    syncService.init();
    authService.init();
  }, []);

  // Keep menu timings synchronized dynamically
  useEffect(() => {
    return mealTimingService.subscribeToTimings((timings) => {
      setWeekMenu((prev) => (prev ? normalizeWeekMenuTimings(prev, timings) : prev));
    });
  }, []);

  // Fetch & subscribe to published week menu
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

    // Preload tomorrow's week so Sunday night rolls cleanly into Monday breakfast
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

  // Single Firestore listener for confirmed ratings in the displayed week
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
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-2.5">
          <div className="w-10 h-10 rounded-2xl bg-chitkara flex items-center justify-center text-white mx-auto">
            <span className="font-bold text-lg">M</span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading menu...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans text-slate-900 dark:text-slate-100 selection:bg-red-100 selection:text-chitkara">
      <Header
        onLogoClick={() => navigateTab('home')}
        onNavigateToAdmin={() => navigateTab('admin')}
      />

      {/* Contextual offline message — only rendered when actually offline */}
      {!syncState.isOnline && activeTab !== 'admin' && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-900 px-4 py-2">
          <div className="max-w-2xl mx-auto flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline — showing saved menu.</span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-4 sm:pt-5">
        {activeTab === 'admin' ? (
          <AdminPage
            currentWeekMenu={weekMenu}
            targetDate={targetDate}
            liveAggregates={liveAggregates}
            onMenuUpdated={(updated) => setWeekMenu(updated)}
            onExitToStudent={() => navigateTab('home')}
          />
        ) : activeTab === 'more' ? (
          <MorePage
            onOpenAdminLogin={() => navigateTab('admin')}
            onNavigateToAdmin={() => navigateTab('admin')}
          />
        ) : activeTab === 'ratings' ? (
          <RatingsPage />
        ) : !weekMenu ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200/80 dark:border-slate-800 text-center space-y-3 my-4">
            <CalendarX2 className="w-7 h-7 text-slate-400 mx-auto" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              No menu published yet.
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              {!syncState.isOnline
                ? 'Connect to the internet to load the latest menu.'
                : 'Check back soon for the updated mess schedule.'}
            </p>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="mt-1 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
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
