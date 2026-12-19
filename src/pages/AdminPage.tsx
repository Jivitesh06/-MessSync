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
  Clock,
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
}) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(authService.getCurrentUser());
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [reviewedCandidateMenu, setReviewedCandidateMenu] = useState<WeekMenu | null>(null);

  const effectiveWeekMenu = currentWeekMenu || createEmptyWeekShell(targetDate);

  useEffect(() => {
    return authService.subscribe((user) => setCurrentUser(user));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    setResetMessage(null);

    try {
      await authService.loginAdmin(email, password);
      setIsLoggingIn(false);
    } catch (err: any) {
      setLoginError(err.message || 'Login failed');
      setIsLoggingIn(false);
    }
  };

  const handlePasswordReset = async () => {
    setLoginError(null);
    setResetMessage(null);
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
    await authService.logout();
    setActiveTab('overview');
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

  // 1. If not authenticated as Admin, show protected login screen
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-elevated space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-chitkara text-white flex items-center justify-center mx-auto shadow-xs">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              MessSync Administrator
            </h2>
            <p className="text-xs text-slate-500">
              Chitkara University Hostel Dining Committee &amp; Warden Portal
            </p>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{loginError}</span>
            </div>
          )}

          {resetMessage && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{resetMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 block mb-1">
                Admin Email:
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter authorized admin email"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-chitkara focus:ring-1 focus:ring-chitkara"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Password:
                </label>
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="text-[11px] font-semibold text-chitkara hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-chitkara focus:ring-1 focus:ring-chitkara"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-chitkara hover:bg-chitkara-dark text-white font-bold text-sm shadow-xs transition-colors active-press disabled:opacity-60"
            >
              {isLoggingIn ? 'Verifying Credentials...' : 'Sign In as Administrator'}
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-400">
            Access is restricted to accounts explicitly assigned the admin role via Firebase Authentication custom claims or Firestore <code>users/{'{uid}'}</code>.
          </p>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onExitToStudent}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
            >
              ← Return to Student Mess Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Authenticated Admin Dashboard
  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 text-white p-4 rounded-2xl shadow-elevated">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-chitkara flex items-center justify-center font-black text-sm">
            M
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base">MessSync Admin Hub</span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-red-600/60 px-2 py-0.5 rounded-md">
                Chitkara
              </span>
            </div>
            <p className="text-xs text-slate-400">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={onExitToStudent}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Student View</span>
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Sign out of Admin"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs">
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
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-chitkara text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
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
