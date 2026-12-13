import { memo } from 'react';
import { TimeOfDayPhaseId } from '../utils/libyaTime';

export interface TimeOfDayBackdropProps {
  readonly phase: TimeOfDayPhaseId;
}

/**
 * Pure CSS-only celestial sky atmosphere layered inside the main Adhkar curved header
 * behind the Mosque silhouette. Adapts automatically to Libya's astronomical prayer phases.
 */
export const HeaderSkyAtmosphere = memo(function HeaderSkyAtmosphere({
  phase,
}: Readonly<TimeOfDayBackdropProps>) {
  const showSun = phase === 'sunrise' || phase === 'day' || phase === 'sunset';
  const showMoonAndStars = phase === 'night' || phase === 'fajr';
  const showClouds = phase === 'sunrise' || phase === 'day' || phase === 'sunset';

  return (
    <div aria-hidden="true" className={`sky-scene sky-scene--${phase}`}>
      {/* Horizon glow right behind the mosque domes */}
      <div className={`sky-horizon-glow sky-horizon-glow--${phase}`} />

      {/* CSS-only glowing sun orb for Sunrise, Day, and Sunset */}
      {showSun && <div className={`sky-sun-orb sky-sun-orb--${phase}`} />}

      {/* CSS-only twinkling starfield & crescent moon for Night and Fajr */}
      {showMoonAndStars && (
        <>
          <div className={`sky-stars ${phase === 'fajr' ? 'sky-stars--fajr' : ''}`} />
          <div className={`sky-crescent ${phase === 'fajr' ? 'sky-crescent--fajr' : ''}`} />
        </>
      )}

      {/* Subtle CSS-only drifting cloud wisps */}
      {showClouds && (
        <>
          <div className={`sky-cloud sky-cloud--primary sky-cloud--${phase}`} />
          <div className={`sky-cloud sky-cloud--secondary sky-cloud--${phase}`} />
        </>
      )}

      {/* Measured contrast scrim ensuring white header typography remains crisp */}
      <div className="sky-readability-scrim" />
    </div>
  );
});

/**
 * Whisper-light CSS-only ambient color wash behind the main Adhkar screen cards.
 * Keeps the 60-30-10 neutral canvas clean and high-contrast in both Light and Dark modes.
 */
export const PageTimeBackdrop = memo(function PageTimeBackdrop({
  phase,
}: Readonly<TimeOfDayBackdropProps>) {
  return <div aria-hidden="true" className={`page-atmosphere page-atmosphere--${phase}`} />;
});
