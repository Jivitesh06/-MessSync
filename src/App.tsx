import React, { useState, useEffect, useCallback } from 'react';
import { WeekMenu } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { menuService } from '@/services/menuService';
import { ratingService } from '@/services/ratingService';
import { mealTimingService, normalizeWeekMenuTimings } from '@/services/mealTimingService';
import { syncService, useSyncStatus } from '@/services/syncService';
import { authService } from '@/services/authService';
import { getTodayIST } from '@/utils/dateUtils';
import { CalendarX2, WifiOff, RefreshCw, ShieldCheck } from 'lucide-react';

import { Header } from '@/components/common/Header';
import { BottomNav, NavTab } from '@/components/common/BottomNav';
import { DishSearchModal } from '@/components/student/DishSearchModal';

import { HomePage } from '@/pages/HomePage';
import { MenuPage } from '@/pages/MenuPage';
import { RatingsPage } from '@/pages/RatingsPage';
import { MorePage } from '@/pages/MorePage';
import { AdminPage } from '@/pages/AdminPage';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab | 'admin'>('home');
  const [targetDate, setTargetDate] = useState<string>(getTodayIST());
  const [selectedMenuDate, setSelectedMenuDate] = useState<string | undefined>(undefined);
  const [weekMenu, setWeekMenu] = useState<WeekMenu | null>(null);
  const [nextMondayMeals, setNextMondayMeals] = useState<WeekMenu['days'][string] | undefined>(undefined);
  const [liveAggregates, setLiveAggregates] = useState<Record<string, RatingAggregate>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  const syncState = useSyncStatus();

  // Initialize network & auth listeners on launch
  useEffect(() => {
    syncService.init();
    authService.init();
  }, []);

  // Re-normalize currently displayed menu whenever live timings update
  useEffect(() => {
    return mealTimingService.subscribeToTimings((timings) => {
      setWeekMenu((prev) => (prev ? normalizeWeekMenuTimings(prev, timings) : prev));
    });
  }, []);

  // Fetch initial menu and subscribe to real-time updates (week override + recurring template)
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

    // Preload next week's Monday meals so Sunday evening after 8:50 PM shows real Monday breakfast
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

  // Single Spark-efficient Firestore listener for all confirmed ratings in the displayed week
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

  // Navigate week offset (+7 days, -7 days)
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-chitkara to-chitkara-dark flex items-center justify-center text-white mx-auto shadow-md animate-bounce">
            <span className="font-black text-xl">M</span>
          </div>
          <h2 className="text-base font-extrabold text-slate-800 tracking-tight">
            MessSync
          </h2>
          <p className="text-xs text-slate-400">Syncing live Chitkara mess menu...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-red-100 selection:text-chitkara">
      {/* App Header */}
      <Header
        onOpenSearch={() => setIsSearchOpen(true)}
        onNavigateToAdmin={() => setActiveTab('admin')}
      />

      {/* Offline Banner with Last Sync Timestamp */}
      {!syncState.isOnline && activeTab !== 'admin' && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                <strong>Offline mode:</strong> Showing last published cached menu
                {syncState.lastSyncedAt
                  ? ` (synced ${new Date(syncState.lastSyncedAt).toLocaleString()})`
                  : ''}.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-3 py-2.5 sm:px-4 sm:py-5">
        {activeTab === 'admin' ? (
          <AdminPage
            currentWeekMenu={weekMenu}
            targetDate={targetDate}
            liveAggregates={liveAggregates}
            onMenuUpdated={(updated) => setWeekMenu(updated)}
            onExitToStudent={() => setActiveTab('home')}
          />
        ) : activeTab === 'more' ? (
          <MorePage
            onOpenAdminLogin={() => setActiveTab('admin')}
            onNavigateToAdmin={() => setActiveTab('admin')}
          />
        ) : !weekMenu ? (
          <div className="bg-white rounded-2xl p-8 sm:p-10 border border-slate-200/90 shadow-subtle text-center space-y-4 my-6">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <CalendarX2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900">
                No menu published yet.
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
                {!syncState.isOnline
                  ? 'You are currently offline and no published menu has been cached on this device yet. Connect to the internet to sync.'
                  : 'The mess committee has not published a menu for this week yet. Please check back soon.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={handleRetryLoad}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                onClick={() => setActiveTab('admin')}
                className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-chitkara text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Login</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomePage
                weekMenu={weekMenu}
                tomorrowMealsOverride={nextMondayMeals}
                liveAggregates={liveAggregates}
                onNavigateToTab={(t) => setActiveTab(t)}
                onOpenSearch={() => setIsSearchOpen(true)}
              />
            )}

            {activeTab === 'menu' && (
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

            {activeTab === 'ratings' && (
              <RatingsPage weekMenu={weekMenu} liveAggregates={liveAggregates} />
            )}
          </>
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation (Hidden on Admin screen) */}
      {activeTab !== 'admin' && (
        <BottomNav
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
        />
      )}

      {/* Dish Search Across Menu Modal */}
      {weekMenu && (
        <DishSearchModal
          weekMenu={weekMenu}
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          onSelectMeal={(date) => {
            setSelectedMenuDate(date);
            setActiveTab('menu');
          }}
        />
      )}
    </div>
  );
};

export default App;
