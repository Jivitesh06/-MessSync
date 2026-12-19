import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { authService } from '@/services/authService';

interface HeaderProps {
  onNavigateToAdmin?: () => void;
  onLogoClick?: () => void;
}

/**
 * Minimal global header: MessSync branding only, plus an Admin return shortcut
 * solely when an administrator is actively signed in.
 */
export const Header: React.FC<HeaderProps> = ({ onNavigateToAdmin, onLogoClick }) => {
  const isAdmin = authService.isAdmin();

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80 pt-[env(safe-area-inset-top)]">
      <div className="max-w-2xl mx-auto px-4 h-12 sm:h-13 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2 min-w-0 focus:outline-hidden"
          aria-label="MessSync Home"
        >
          <span className="w-7 h-7 rounded-lg bg-chitkara flex items-center justify-center text-white shrink-0">
            <span className="font-bold text-sm tracking-tight">M</span>
          </span>
          <span className="font-semibold text-slate-900 dark:text-white text-[17px] tracking-tight truncate">
            MessSync
          </span>
        </button>

        {isAdmin && onNavigateToAdmin && (
          <button
            type="button"
            onClick={onNavigateToAdmin}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold bg-chitkara text-white hover:bg-chitkara-dark active-press shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        )}
      </div>
    </header>
  );
};
