import React, { useState, useEffect, useCallback } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { menuService } from '@/services/menuService';
import { ratingService } from '@/services/ratingService';
import { mealTimingService, normalizeMealTimings, normalizeWeekMenuTimings } from '@/services/mealTimingService';
import { syncService, useSyncStatus } from '@/services/syncService';
import { authService } from '@/services/authService';
import { addDaysISO, getTodayIST, getNowInIST, getSmartCurrentMeal, isMealEligibleToRate } from '@/utils/dateUtils';
import { CalendarX2, WifiOff, RefreshCw } from 'lucide-react';

import { BottomNav, NavTab } from '@/components/common/BottomNav';
import { AppLoadingSkeleton } from '@/components/common/SkeletonMealCard';
import { Toast } from '@/components/common/Toast';
import { DishSearchModal } from '@/components/student/DishSearchModal';
import { RatingModal } from '@/components/student/RatingModal';

import { HomePage } from '@/pages/HomePage';
import { MenuPage, SearchScrollTarget } from '@/pages/MenuPage';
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
  const [scrollTarget, setScrollTarget] = useState<SearchScrollTarget | null>(null);
  const [quickRateMeal, setQuickRateMeal] = useState<MealOccurrence | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  const refreshActiveMenu = useCallback(async () => {
    const menu = await menuService.getWeekMenu(targetDate);
    setWeekMenu(menu);
  }, [targetDate]);

  const handleAdminLoggedOut = useCallback(() => {
    navigateTab('home', { replace: true });
    refreshActiveMenu();
  }, [navigateTab, refreshActiveMenu]);

  useEffect(() => {
    const onHashOrPop = () => setActiveTabState(readRouteFromHash());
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
    return mealTimingService.subscribeToSchedule((schedule) => {
      setWeekMenu((prev) => (prev ? normalizeWeekMenuTimings(prev, schedule) : prev));
      setNextMondayMeals((prev) =>
        prev ? prev.map((m) => normalizeMealTimings(m, schedule)) : prev
      );
    });
  }, []);

  // Automatically keep targetDate synced across midnight IST rollover when viewing Today
  useEffect(() => {
    const checkRollover = () => {
      const currentToday = getTodayIST();
      setTargetDate((prev) => (activeTab === 'home' && prev < currentToday ? currentToday : prev));
    };
    const timer = setInterval(checkRollover, 30000);
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', checkRollover);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', checkRollover);
    };
  }, [activeTab]);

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
    const tomorrowStr = addDaysISO(todayStr, 1);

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

  const handleRateTodaysMeal = useCallback(() => {
    const now = getNowInIST();
    const todayStr = getTodayIST();
    const todayMeals = weekMenu?.days?.[todayStr] || [];
    if (todayMeals.length > 0) {
      const { meal } = getSmartCurrentMeal(
        todayMeals,
        nextMondayMeals,
        now,
        mealTimingService.getCurrentSchedule()
      );
      if (meal && isMealEligibleToRate(meal, now).eligible) {
        setQuickRateMeal(meal);
        return;
      }
      // Fallback to most recent eligible completed meal today
      const eligible = [...todayMeals].reverse().find((m) => isMealEligibleToRate(m, now).eligible);
      if (eligible) {
        setQuickRateMeal(eligible);
        return;
      }
    }
    navigateTab('home');
  }, [weekMenu, nextMondayMeals, navigateTab]);

  const handleRetryLoad = () => {
    setLoading(true);
    menuService.getWeekMenu(targetDate).then((menu) => {
      setWeekMenu(menu);
      setLoading(false);
    });
  };

  if (loading) {
    return <AppLoadingSkeleton />;
  }

  const lastUpdatedAt = weekMenu?.publishedAt || syncState.lastSyncedAt || null;
  const offlineUpdatedLabel = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : null;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--label)] flex flex-col font-sans selection:bg-red-500/15">
      {/* Honest offline strip with timestamp */}
      {!syncState.isOnline && activeTab !== 'admin' && (
        <div className="pt-[env(safe-area-inset-top)] bg-[var(--alt-bg)] border-b border-[var(--alt-border)]">
          <div className="max-w-2xl mx-auto px-4 py-2 flex items-center justify-center gap-1.5 text-caption font-medium text-[var(--alt-label)]">
            <WifiOff className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Showing saved menu{offlineUpdatedLabel ? ` · Updated ${offlineUpdatedLabel}` : ''}
            </span>
          </div>
        </div>
      )}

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
              lastUpdatedAt={lastUpdatedAt}
              onOpenAdminLogin={() => navigateTab('admin')}
              onNavigateToAdmin={() => navigateTab('admin')}
              onLoggedOut={handleAdminLoggedOut}
            />
          ) : activeTab === 'ratings' ? (
            <RatingsPage onRateTodaysMeal={handleRateTodaysMeal} />
          ) : !weekMenu ? (
            <div className="bg-[var(--surface)] rounded-[20px] p-8 shadow-[var(--shadow-card)] text-center space-y-3 my-4">
              <CalendarX2 className="w-7 h-7 text-[var(--label-secondary)] mx-auto" strokeWidth={1.75} />
              <h2 className="text-headline text-[var(--label)]">
                No menu published yet
              </h2>
              <p className="text-meta text-[var(--label-secondary)] max-w-xs mx-auto">
                {!syncState.isOnline
                  ? 'Connect to the internet to load the latest menu.'
                  : 'Check back soon for the updated mess schedule.'}
              </p>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="mt-1 min-h-[48px] px-6 rounded-full bg-[var(--label)] text-[var(--surface)] text-meta font-semibold inline-flex items-center gap-2 ios-press"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
                <span>Retry</span>
              </button>
            </div>
          ) : activeTab === 'home' ? (
            <HomePage
              weekMenu={weekMenu}
              tomorrowMealsOverride={nextMondayMeals}
              liveAggregates={liveAggregates}
              lastUpdatedAt={lastUpdatedAt}
              onRefresh={refreshActiveMenu}
              onShowToast={setToastMessage}
            />
          ) : (
            <MenuPage
              weekMenu={weekMenu}
              initialSelectedDate={selectedMenuDate}
              scrollTarget={scrollTarget}
              onScrollTargetConsumed={() => setScrollTarget(null)}
              liveAggregates={liveAggregates}
              onOpenSearch={() => setIsSearchOpen(true)}
              onNavigateWeek={handleNavigateWeek}
              onJumpToToday={() => {
                const today = getTodayIST();
                setSelectedMenuDate(today);
                setTargetDate(today);
              }}
              onShowToast={setToastMessage}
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
          onSelectMeal={(date, slotId, dishId) => {
            setSelectedMenuDate(date);
            setScrollTarget({ slotId, dishId, nonce: Date.now() });
            navigateTab('menu');
          }}
        />
      )}

      <RatingModal
        meal={quickRateMeal}
        isOpen={Boolean(quickRateMeal)}
        onClose={() => setQuickRateMeal(null)}
        onRatingSubmitted={(_mealId, isOfflinePending) => {
          setToastMessage(isOfflinePending ? 'Saved offline' : 'Rating saved');
        }}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
};

export default App;
