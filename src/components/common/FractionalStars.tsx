import React from 'react';

interface FractionalStarsProps {
  value: number; // 0.0 to 5.0
  size?: number;
  ariaLabel?: string;
}

const STAR_PATH =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

/**
 * Renders exact fractional star fill (e.g. 3.4 renders 3 full stars + 40% filled 4th star).
 */
export const FractionalStars: React.FC<FractionalStarsProps> = ({
  value,
  size = 18,
  ariaLabel,
}) => {
  const clamped = Math.max(0, Math.min(5, value || 0));

  return (
    <span
      className="inline-flex items-center gap-[2px] shrink-0"
      role="img"
      aria-label={ariaLabel || `${clamped.toFixed(1)} out of 5 stars`}
    >
      {[0, 1, 2, 3, 4].map((idx) => {
        const fillPct = Math.max(0, Math.min(1, clamped - idx)) * 100;
        const clipId = `star-fill-${idx}-${Math.round(fillPct)}`;

        return (
          <svg
            key={idx}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            className="shrink-0"
            aria-hidden="true"
          >
            {/* Empty track */}
            <path
              d={STAR_PATH}
              fill="var(--surface-tertiary)"
              stroke="none"
            />
            {/* Partial / full amber fill */}
            {fillPct > 0 && (
              <>
                <defs>
                  <clipPath id={clipId}>
                    <rect x="0" y="0" width={`${(fillPct / 100) * 24}`} height="24" />
                  </clipPath>
                </defs>
                <path
                  d={STAR_PATH}
                  fill="#F59E0B"
                  clipPath={`url(#${clipId})`}
                />
              </>
            )}
          </svg>
        );
      })}
    </span>
  );
};
