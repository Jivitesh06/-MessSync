import React, { useState, useEffect } from 'react';
import { WeekMenu, MenuDraft, MenuVersion } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { authService } from '@/services/authService';
import { menuService } from '@/services/menuService';
import { UserProfile } from '@/types/user';
import { OcrExtractionResult } from '@/services/ocrService';
import { getWeekBoundaries } from '@/utils/dateUtils';
import { OFFICIAL_MESS_GUIDELINES, OFFICIAL_MENU_SOURCE, DAY_NAMES } from '@/data/chitkaraInitialMenu';
import {
  ShieldCheck,
  Lock,
  Mail,
  LayoutDashboard,
  Upload,
  Edit3,
  Star,
  History,
  LogOut,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Clock,
  Loader2,
} from 'lucide-react';

import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { PhotoUploadView } from '@/components/admin/PhotoUploadView';
import { OcrReviewView } from '@/components/admin/OcrReviewView';
import { MenuDiffView } from '@/components/admin/MenuDiffView';
import { ManualEditorView } from '@/components/admin/ManualEditorView';
import { MealTimingsConfigView } from '@/components/admin/MealTimingsConfigView';
import { RatingModerationView } from '@/components/admin/RatingModerationView';
import { VersionHistoryView } from '@/components/admin/VersionHistoryView';

interface AdminPageProps {
  currentWeekMenu: WeekMenu | null;
  targetDate: string;
  liveAggregates: Record<string, RatingAggregate>;
  onMenuUpdated: (updated: WeekMenu) => void;
  onExitToStudent: () => void;
  onLoggedOut: () => void;
}

export type AdminTab =
  | 'overview'
  | 'upload'
  | 'ocr_review'
  | 'menu_diff'
  | 'manual'
  | 'timings'
  | 'ratings'
  | 'history';

function createEmptyWeekShell(targetDate: string): WeekMenu {
  const b = getWeekBoundaries(targetDate);
  const days: WeekMenu['days'] = {};
  const start = new Date(b.monday + 'T12:00:00Z');
  DAY_NAMES.forEach((dayName, idx) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + idx);
    const dateStr = d.toISOString().split('T')[0];
    days[dateStr] = [];
  });
  return {
    id: `week-${b.monday}`,
    startDate: b.monday,
    endDate: b.sunday,
    label: b.label,
    isPublished: false,
    source: OFFICIAL_MENU_SOURCE,
    guidelines: OFFICIAL_MESS_GUIDELINES,
    version: 0,
    days,
  };
}

export const AdminPage: React.FC<AdminPageProps> = ({
  currentWeekMenu,
  targetDate,
  liveAggregates,
  onMenuUpdated,
  onExitToStudent,
  onLoggedOut,
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(authService.getCurrentUser());
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [reviewedCandidateMenu, setReviewedCandidateMenu] = useState<WeekMenu | null>(null);

  const effectiveWeekMenu = currentWeekMenu || createEmptyWeekShell(targetDate);

  useEffect(() => {
    return authService.subscribe((user) => setCurrentUser(user));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setResetMessage(null);
    setEmailError(null);
    setPasswordError(null);

    let hasErr = false;
    if (!email.trim()) {
      setEmailError('Enter your email');
      hasErr = true;
    }
    if (!password) {
      setPasswordError('Enter your password');
      hasErr = true;
    }
    if (hasErr) return;

    setIsLoggingIn(true);
    try {
      await authService.loginAdmin(email, password);
      setIsLoggingIn(false);
    } catch (err: any) {
      // Keep email, clear ONLY password on failure
      setPassword('');
      const msg = err?.message || 'Email or password is incorrect';
      setLoginError(
        msg.toLowerCase().includes('invalid email or password')
          ? 'Email or password is incorrect'
          : msg
      );
      setIsLoggingIn(false);
    }
  };

  const handlePasswordReset = async () => {
    setLoginError(null);
    setResetMessage(null);
    setEmailError(null);
    if (!email.trim()) {
      setEmailError('Enter your email');
      return;
    }
    try {
      await authService.sendPasswordReset(email);
      setResetMessage(
        'If an account exists for that email, a Firebase password reset link has been sent.'
      );
    } catch (err: any) {
      setLoginError(err.message || 'Could not send password reset email.');
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await authService.logout();
      setActiveTab('overview');
      setOcrResult(null);
      setUploadedPhotoUrl(null);
      setReviewedCandidateMenu(null);
      setEmail('');
      setPassword('');
      onLoggedOut();
    } catch (err: any) {
      console.error('[AdminPage] Logout failed:', err);
      setLogoutError('Could not sign out. Please check your connection and try again.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleOcrExtractionDone = (
    result: OcrExtractionResult,
    photoUrl: string,
    _targetMonday: string
  ) => {
    setOcrResult(result);
    setUploadedPhotoUrl(photoUrl);
    setReviewedCandidateMenu(result.menu);
    setActiveTab('ocr_review');
  };

  const handleProceedToDiff = (reviewedMenu: WeekMenu) => {
    setReviewedCandidateMenu(reviewedMenu);
    setActiveTab('menu_diff');
  };

  const handleFinalPublish = async (finalMenu: WeekMenu, changeSummary: string) => {
    if (!currentUser?.email) throw new Error('Administrator session required.');
    const published = await menuService.publishWeekMenu(
      finalMenu,
      currentUser.email,
      changeSummary
    );
    onMenuUpdated(published);
    setActiveTab('overview');
  };

  const handlePublishRecurring = async (menu: WeekMenu, changeSummary: string) => {
    if (!currentUser?.email) throw new Error('Administrator session required.');
    const published = await menuService.publishAsRecurringTemplate(
      menu,
      currentUser.email,
      changeSummary
    );
    onMenuUpdated(published);
    setActiveTab('overview');
  };

  const handleSaveDraft = async (draftMenu: WeekMenu) => {
    if (!currentUser?.email) throw new Error('Administrator session required.');
    const draft: MenuDraft = {
      id: `draft-${Date.now()}`,
      weekId: draftMenu.id,
      startDate: draftMenu.startDate,
      endDate: draftMenu.endDate,
      label: draftMenu.label,
      days: draftMenu.days,
      sourcePhotoUrl: uploadedPhotoUrl || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: currentUser.email,
      hasUncertainDishes: Object.values(draftMenu.days)
        .flat()
        .some((m) => m.dishes.some((d) => d.needsReview)),
    };
    await menuService.saveDraft(draft);
  };

  const handleRestoreVersion = async (versionRecord: MenuVersion) => {
    if (!currentUser?.email) throw new Error('Administrator session required.');
    const restored = await menuService.publishWeekMenu(
      versionRecord.data,
      currentUser.email,
      `Rollback to v${versionRecord.version}`
    );
    onMenuUpdated(restored);
  };

  const handleResumeDraft = (draft: MenuDraft) => {
    const restoredWeek: WeekMenu = {
      id: draft.weekId,
      startDate: draft.startDate,
      endDate: draft.endDate,
      label: draft.label,
      isPublished: false,
      version: effectiveWeekMenu.version,
      days: draft.days,
    };
    setReviewedCandidateMenu(restoredWeek);
    if (draft.sourcePhotoUrl) {
      setUploadedPhotoUrl(draft.sourcePhotoUrl);
      setActiveTab('ocr_review');
    } else {
      setActiveTab('manual');
    }
  };

  // 1. If not authenticated as Admin, show theme-aware protected login screen
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-[82dvh] flex items-center justify-center py-6">
        <div className="w-full max-w-md bg-[var(--surface)] rounded-[24px] p-6 sm:p-8 shadow-[var(--shadow-card)] border border-[var(--separator)] space-y-6">
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-2.5 justify-center">
              <span
                className="w-10 h-10 rounded-[12px] flex items-center justify-center text-white font-bold text-headline"
                style={{ backgroundColor: 'var(--brand-fill)' }}
                aria-hidden="true"
              >
                M
              </span>
              <span className="text-headline text-[var(--label)]">MessSync</span>
            </div>
            <h2 className="text-title text-[var(--label)]">Administrator Login</h2>
            <p className="text-meta text-[var(--label-secondary)]">
              Authorized administrators only.
            </p>
          </div>

          {loginError && (
            <div
              role="alert"
              className="p-3.5 rounded-[14px] text-meta flex items-center gap-2"
              style={{ backgroundColor: 'var(--error-soft)', color: 'var(--error)' }}
            >
              <AlertCircle className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              <span>{loginError}</span>
            </div>
          )}

          {resetMessage && (
            <div
              role="status"
              className="p-3.5 rounded-[14px] text-meta flex items-center gap-2"
              style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              <span>{resetMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] block"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--label-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'admin-email-error' : undefined}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  placeholder="Enter admin email"
                  className="w-full min-h-[48px] pl-10 pr-3.5 rounded-[13px] bg-[var(--surface-secondary)] border border-[var(--separator)] text-body font-normal text-[var(--label)] placeholder:text-[var(--label-secondary)]"
                />
              </div>
              {emailError && (
                <p
                  id="admin-email-error"
                  role="alert"
                  className="inline-flex items-center gap-1.5 text-caption font-medium pt-0.5"
                  style={{ color: 'var(--error)' }}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{emailError}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="admin-password"
                  className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="min-h-[44px] px-1 text-caption font-semibold text-[var(--brand)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--label-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'admin-password-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  placeholder="Enter password"
                  className="w-full min-h-[48px] pl-10 pr-12 rounded-[13px] bg-[var(--surface-secondary)] border border-[var(--separator)] text-body font-normal text-[var(--label)] placeholder:text-[var(--label-secondary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[var(--label-secondary)] hover:text-[var(--label)]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
              {passwordError && (
                <p
                  id="admin-password-error"
                  role="alert"
                  className="inline-flex items-center gap-1.5 text-caption font-medium pt-0.5"
                  style={{ color: 'var(--error)' }}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{passwordError}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full min-h-[50px] rounded-[14px] text-white font-semibold text-body flex items-center justify-center gap-2 ios-press disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand-fill)' }}
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onExitToStudent}
              className="min-h-[44px] px-4 text-meta text-[var(--label-secondary)] hover:text-[var(--label)] transition-colors ios-press"
            >
              ← Return to Student Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Authenticated Admin Dashboard (wrapped in .admin-shell for seamless dark/light token adaptation)
  return (
    <div className="admin-shell space-y-5 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--surface-primary)] border border-[var(--separator)] p-4 rounded-[20px] shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent)] text-white flex items-center justify-center font-bold text-sm shrink-0">
            M
          </div>
          <div className="min-w-0">
            <span className="font-bold text-[15px] text-[var(--text-primary)] block truncate">
              MessSync Admin
            </span>
            <p className="text-[12px] text-[var(--text-secondary)] truncate">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onExitToStudent}
            className="px-3 py-1.5 rounded-[10px] bg-[var(--surface-secondary)] text-[var(--text-primary)] text-[12px] font-semibold flex items-center gap-1.5 ios-press"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Student View</span>
          </button>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-[10px] bg-[var(--accent)] text-white text-[12px] font-semibold flex items-center gap-1.5 ios-press disabled:opacity-60"
            title="Sign out"
          >
            {isLoggingOut ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LogOut className="w-3.5 h-3.5" />
            )}
            <span>{isLoggingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {logoutError && (
        <div className="p-3.5 rounded-[14px] bg-red-500/10 border border-red-500/20 text-[var(--accent)] text-[13px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{logoutError}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto scroll-container bg-[var(--surface-primary)] p-1.5 rounded-[16px] border border-[var(--separator)] shadow-[var(--shadow-tile)]">
        {[
          { id: 'overview' as AdminTab, label: 'Overview', icon: LayoutDashboard },
          { id: 'upload' as AdminTab, label: 'Photo Upload & OCR', icon: Upload },
          ...(ocrResult && uploadedPhotoUrl
            ? [{ id: 'ocr_review' as AdminTab, label: 'Review OCR', icon: Sparkles }]
            : []),
          ...(reviewedCandidateMenu
            ? [{ id: 'menu_diff' as AdminTab, label: 'Compare & Publish', icon: ShieldCheck }]
            : []),
          { id: 'manual' as AdminTab, label: 'Manual Editor', icon: Edit3 },
          { id: 'timings' as AdminTab, label: 'Meal Timings', icon: Clock },
          { id: 'ratings' as AdminTab, label: 'Rating Analytics', icon: Star },
          { id: 'history' as AdminTab, label: 'Versions & Drafts', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-[11px] text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                isActive
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <AdminDashboard
          weekMenu={effectiveWeekMenu}
          liveAggregates={liveAggregates}
          onNavigateTab={(tab) => setActiveTab(tab as AdminTab)}
        />
      )}

      {activeTab === 'upload' && (
        <PhotoUploadView
          currentPublishedWeek={effectiveWeekMenu}
          onExtractionComplete={handleOcrExtractionDone}
        />
      )}

      {activeTab === 'ocr_review' && ocrResult && uploadedPhotoUrl && (
        <OcrReviewView
          photoUrl={uploadedPhotoUrl}
          extractedResult={ocrResult}
          onProceedToDiff={handleProceedToDiff}
          onSaveDraft={handleSaveDraft}
          onBack={() => setActiveTab('upload')}
        />
      )}

      {activeTab === 'menu_diff' && reviewedCandidateMenu && (
        <MenuDiffView
          existingMenu={currentWeekMenu}
          proposedMenu={reviewedCandidateMenu}
          onPublishConfirmed={handleFinalPublish}
          onBack={() => setActiveTab('ocr_review')}
        />
      )}

      {activeTab === 'manual' && (
        <ManualEditorView
          initialMenu={effectiveWeekMenu}
          onPublish={async (updated, summary) => {
            await handleFinalPublish(updated, summary);
          }}
          onPublishRecurring={async (updated, summary) => {
            await handlePublishRecurring(updated, summary);
          }}
          onSaveDraft={handleSaveDraft}
        />
      )}

      {activeTab === 'timings' && (
        <MealTimingsConfigView
          currentWeekMenu={currentWeekMenu || undefined}
          onMenuUpdated={onMenuUpdated}
        />
      )}

      {activeTab === 'ratings' && (
        <RatingModerationView
          weekMenu={effectiveWeekMenu}
          liveAggregates={liveAggregates}
        />
      )}

      {activeTab === 'history' && (
        <VersionHistoryView
          currentWeek={effectiveWeekMenu}
          onRestoreVersion={handleRestoreVersion}
          onResumeDraft={handleResumeDraft}
        />
      )}
    </div>
  );
};
