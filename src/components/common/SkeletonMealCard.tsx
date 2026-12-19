import React from 'react';

/**
 * Branded splash / skeleton screen matching real meal card heights so
 * cold loads never flash blank black/white or jump when data arrives.
 */
export const AppLoadingSkeleton: React.FC = () => (
  <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--label)] flex flex-col">
    <div className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] space-y-5">
      {/* Brand mark + Large Title skeleton */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[10px] bg-[var(--brand-fill)] flex items-center justify-center text-white font-bold text-meta shrink-0">
            M
          </div>
          <div className="h-7 w-28 rounded-lg skeleton-block" />
        </div>
        <div className="h-4 w-52 rounded-md skeleton-block" />
      </div>

      {/* Primary Meal Card Skeleton (reserved height prevents CLS) */}
      <div className="bg-[var(--surface)] rounded-[20px] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-4 min-h-[340px]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="h-7 w-36 rounded-lg skeleton-block" />
            <div className="h-4 w-44 rounded-md skeleton-block" />
          </div>
          <div className="h-7 w-24 rounded-full skeleton-block" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[80px] rounded-[16px] skeleton-block" />
          ))}
        </div>

        <div className="pt-3 border-t border-[var(--separator)] flex items-center justify-between">
          <div className="h-5 w-32 rounded-md skeleton-block" />
          <div className="h-11 w-28 rounded-full skeleton-block" />
        </div>
      </div>

      {/* Secondary card skeleton */}
      <div className="bg-[var(--surface)] rounded-[20px] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-3 min-h-[160px]">
        <div className="h-6 w-28 rounded-lg skeleton-block" />
        <div className="grid grid-cols-2 gap-2.5">
          <div className="h-[68px] rounded-[16px] skeleton-block" />
          <div className="h-[68px] rounded-[16px] skeleton-block" />
        </div>
      </div>
    </div>
  </div>
);

export const RatingsSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading ratings">
    <div className="bg-[var(--surface)] rounded-[20px] p-6 shadow-[var(--shadow-card)] flex flex-col items-center gap-3 min-h-[158px]">
      <div className="h-4 w-32 rounded skeleton-block" />
      <div className="h-12 w-24 rounded-lg skeleton-block" />
      <div className="h-4 w-28 rounded skeleton-block" />
    </div>
    <div className="space-y-2">
      <div className="h-4 w-20 rounded skeleton-block ml-1" />
      <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)]">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="px-4 py-4 flex items-center justify-between">
            <div className="h-5 w-28 rounded skeleton-block" />
            <div className="h-5 w-24 rounded skeleton-block" />
          </div>
        ))}
      </div>
    </div>
  </div>
);
