import React from 'react';
import { Wifi, WifiOff, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useSyncStatus, syncService } from '@/services/syncService';
import { authService } from '@/services/authService';

interface HeaderProps {
  onOpenSearch?: () => void;
  onNavigateToAdmin?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSearch, onNavigateToAdmin }) => {
  const syncState = useSyncStatus();
  const isAdmin = authService.isAdmin();

  const handleManualSync = async () => {
    await syncService.triggerSync();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs transition-colors">
      <div className="max-w-2xl mx-auto px-3 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-2">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-br from-chitkara to-chitkara-dark flex items-center justify-center text-white shadow-xs shrink-0">
            <span className="font-extrabold text-sm sm:text-base tracking-tight">M</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate">
                MessSync
              </span>
              <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded-full bg-red-50 text-chitkara border border-red-100 shrink-0">
                Chitkara
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-none hidden sm:block">
              Hostel Mess • Always in sync
            </p>
          </div>
        </div>

        {/* Right Actions: Quick Search + Sync Status + Admin */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              aria-label="Search dishes"
              title="Search dishes"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/80 transition-colors active-press"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Network / Offline pill */}
          <button
            onClick={handleManualSync}
            title={syncState.isOnline ? 'Online • Tap to refresh data' : 'Offline • Using cached menu'}
            className={`flex items-center gap-1 h-8 px-2.5 rounded-full text-[11px] font-semibold border transition-all active-press ${
              syncState.isOnline
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/70'
                : 'bg-amber-50 text-amber-700 border-amber-300 animate-pulse'
            }`}
          >
            {syncState.isSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : syncState.isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span className="hidden xs:inline">
              {syncState.isSyncing ? 'Syncing' : syncState.isOnline ? 'Live' : 'Offline'}
            </span>
            {syncState.pendingCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500" title={`${syncState.pendingCount} pending ratings`} />
            )}
          </button>

          {/* Admin badge shortcut if logged in */}
          {isAdmin && (
            <button
              onClick={onNavigateToAdmin}
              className="flex items-center gap-1 h-8 px-2.5 rounded-full text-[11px] font-semibold bg-red-600 text-white shadow-xs hover:bg-red-700 active-press"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
