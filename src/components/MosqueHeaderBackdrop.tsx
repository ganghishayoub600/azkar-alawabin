import { memo } from 'react';

export interface MosqueHeaderBackdropProps {
  readonly className?: string;
}

export const MosqueHeaderBackdrop = memo(function MosqueHeaderBackdrop({
  className = '',
}: Readonly<MosqueHeaderBackdropProps>) {
  return (
    <svg
      viewBox="0 0 800 180"
      fill="none"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={className}
    >
      {/* Subtle Mosque Domes & Minarets Silhouette */}
      <g fill="currentColor" opacity="0.11">
        {/* Left Minaret */}
        <rect x="78" y="46" width="14" height="134" />
        <path d="M74 52 L85 20 L96 52 Z" />
        <circle cx="85" cy="18" r="3" />
        {/* Left Small Dome */}
        <path d="M110 180 V128 C110 96 170 96 170 128 V180 Z" />
        {/* Central Grand Dome */}
        <path d="M295 180 V112 C295 48 505 48 505 112 V180 Z" />
        <path d="M398 56 V36" stroke="currentColor" strokeWidth="3" />
        <circle cx="400" cy="34" r="4.5" />
        {/* Right Small Dome */}
        <path d="M625 180 V126 C625 94 685 94 685 126 V180 Z" />
        {/* Right Minaret */}
        <rect x="708" y="42" width="14" height="138" />
        <path d="M704 48 L715 16 L726 48 Z" />
        <circle cx="715" cy="14" r="3" />
        {/* Side Arches Base */}
        <path d="M0 180 V148 Q40 128 80 148 T160 148 T240 148 T320 148 T400 148 T480 148 T560 148 T640 148 T720 148 T800 148 V180 Z" />
      </g>
    </svg>
  );
});
