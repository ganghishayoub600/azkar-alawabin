import React, { memo, useId } from 'react';

export interface ProgressRingProps {
  readonly progress: number; // 0 to 1
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly trackClassName?: string;
  readonly indicatorClassName?: string;
  readonly gradientColors?: readonly [string, string];
  readonly showOrnament?: boolean;
  readonly children?: React.ReactNode;
}

export const ProgressRing = memo(function ProgressRing({
  progress,
  size = 64,
  strokeWidth = 5,
  trackClassName = 'text-slate-200 dark:text-slate-700',
  indicatorClassName = 'theme-text',
  gradientColors,
  showOrnament = false,
  children,
}: Readonly<ProgressRingProps>) {
  const gradientId = useId();
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped);
  const innerRadius = Math.max(4, radius - strokeWidth - 5);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        {gradientColors && (
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradientColors[0]} />
              <stop offset="100%" stopColor={gradientColors[1]} />
            </linearGradient>
          </defs>
        )}

        {showOrnament && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={innerRadius}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="2.5 5"
            className="text-white/25"
          />
        )}

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={trackClassName}
        />

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={gradientColors ? `url(#${gradientId})` : 'currentColor'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${gradientColors ? '' : indicatorClassName} transition-[stroke-dashoffset] duration-500 ease-out`}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
});
