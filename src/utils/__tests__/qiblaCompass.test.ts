import { describe, expect, it } from 'vitest';
import {
  applyMagneticDeclination,
  computeTiltCompensatedHeading,
  computeTiltFromHorizontalDeg,
  estimateLibyaMagneticDeclinationDeg,
  EXCESSIVE_TILT_THRESHOLD_DEG,
  normalizeAngle360,
  shortestAngleDelta,
  TILT_RECOVERY_THRESHOLD_DEG,
} from '../qiblaCompass';

describe('qiblaCompass — Libya magnetic declination & Z-X\'-Y\'\' tilt compensation', () => {
  it('normalizes angles and computes shortest signed angular deltas cleanly', () => {
    expect(normalizeAngle360(-30)).toBe(330);
    expect(normalizeAngle360(725)).toBe(5);
    expect(shortestAngleDelta(355, 5)).toBe(10);
    expect(shortestAngleDelta(5, 355)).toBe(-10);
    expect(shortestAngleDelta(0, 180)).toBe(-180);
  });

  it('estimates realistic Eastward Libya magnetic declination and increases West -> East', () => {
    const ghadames = estimateLibyaMagneticDeclinationDeg(30.1337, 9.5007, 2026);
    const tripoli = estimateLibyaMagneticDeclinationDeg(32.8872, 13.1913, 2026);
    const sebha = estimateLibyaMagneticDeclinationDeg(27.0377, 14.4283, 2026);
    const benghazi = estimateLibyaMagneticDeclinationDeg(32.1194, 20.0868, 2026);

    expect(ghadames).toBeGreaterThan(2.5);
    expect(ghadames).toBeLessThan(3.5);
    expect(tripoli).toBeGreaterThan(3.4);
    expect(tripoli).toBeLessThan(4.2);
    expect(sebha).toBeGreaterThan(3.2);
    expect(sebha).toBeLessThan(4.0);
    expect(benghazi).toBeGreaterThan(4.5);
    expect(benghazi).toBeLessThan(5.4);

    // Eastward gradient across Libya
    expect(ghadames).toBeLessThan(tripoli);
    expect(tripoli).toBeLessThan(benghazi);

    // Outside Libya bounds or non-finite inputs fall back safely to 0
    expect(estimateLibyaMagneticDeclinationDeg(51.5074, -0.1278, 2026)).toBe(0);
    expect(estimateLibyaMagneticDeclinationDeg(Number.NaN, 13.2, 2026)).toBe(0);
  });

  it('applies magnetic declination with True North = (magnetic + decl + 360) % 360', () => {
    expect(applyMagneticDeclination(0, 3.7)).toBeCloseTo(3.7, 5);
    expect(applyMagneticDeclination(358, 4.9)).toBeCloseTo(2.9, 5);
    expect(applyMagneticDeclination(2, -5)).toBeCloseTo(357, 5);
  });

  it('computes tilt angle from horizontal across flat, angled, vertical, and null inputs', () => {
    expect(computeTiltFromHorizontalDeg(0, 0)).toBeCloseTo(0, 5);
    expect(computeTiltFromHorizontalDeg(45, 0)).toBeCloseTo(45, 5);
    expect(computeTiltFromHorizontalDeg(90, 0)).toBeCloseTo(90, 5);
    expect(computeTiltFromHorizontalDeg(null, 20)).toBe(0);
    expect(computeTiltFromHorizontalDeg(10, undefined)).toBe(0);
  });

  it('computes accurate compass headings when device lies flat (Z-X\'-Y\'\')', () => {
    expect(EXCESSIVE_TILT_THRESHOLD_DEG).toBeGreaterThan(TILT_RECOVERY_THRESHOLD_DEG);

    // DeviceOrientation alpha is counter-clockwise around Z:
    // alpha=0 -> North (0°), alpha=270 -> East (90°), alpha=180 -> South (180°), alpha=90 -> West (270°)
    const north = computeTiltCompensatedHeading({ alpha: 0, beta: 0, gamma: 0 });
    expect(north.magneticHeadingDeg).toBeCloseTo(0, 4);
    expect(north.isExcessiveTilt).toBe(false);

    const east = computeTiltCompensatedHeading({ alpha: 270, beta: 0, gamma: 0 });
    expect(east.magneticHeadingDeg).toBeCloseTo(90, 4);

    const south = computeTiltCompensatedHeading({ alpha: 180, beta: 0, gamma: 0 });
    expect(south.magneticHeadingDeg).toBeCloseTo(180, 4);

    const west = computeTiltCompensatedHeading({ alpha: 90, beta: 0, gamma: 0 });
    expect(west.magneticHeadingDeg).toBeCloseTo(270, 4);

    // Landscape screen rotation (+90° clockwise relative to portrait top edge)
    const rotated = computeTiltCompensatedHeading({
      alpha: 0,
      beta: 0,
      gamma: 0,
      screenOrientationDeg: 90,
    });
    expect(rotated.magneticHeadingDeg).toBeCloseTo(90, 4);
  });

  it('preserves heading stability under moderate tilt and flags excessive tilt >= 55°', () => {
    // Tilted 45° forward along pitch axis while facing East (alpha=270)
    const tilted45 = computeTiltCompensatedHeading({ alpha: 270, beta: 45, gamma: 0 });
    expect(tilted45.tiltFromHorizontalDeg).toBeCloseTo(45, 3);
    expect(tilted45.isExcessiveTilt).toBe(false);
    expect(tilted45.magneticHeadingDeg).toBeCloseTo(90, 3);

    // Tilted 60°: triggers excessive tilt warning
    const tilted60 = computeTiltCompensatedHeading({ alpha: 180, beta: 60, gamma: 0 });
    expect(tilted60.tiltFromHorizontalDeg).toBeCloseTo(60, 3);
    expect(tilted60.isExcessiveTilt).toBe(true);
    expect(tilted60.magneticHeadingDeg).toBeCloseTo(180, 3);

    // Vertical fallback (90° upright -> horizLen < 0.25 uses camera-back vector)
    const verticalNorth = computeTiltCompensatedHeading({ alpha: 0, beta: 90, gamma: 0 });
    expect(verticalNorth.magneticHeadingDeg).toBeCloseTo(0, 3);
    expect(verticalNorth.isExcessiveTilt).toBe(true);

    const verticalEast = computeTiltCompensatedHeading({ alpha: 270, beta: 90, gamma: 0 });
    expect(verticalEast.magneticHeadingDeg).toBeCloseTo(90, 3);

    // Null beta/gamma falls back smoothly
    const nullTilt = computeTiltCompensatedHeading({ alpha: 90, beta: null, gamma: null });
    expect(nullTilt.magneticHeadingDeg).toBeCloseTo(270, 4);
    expect(nullTilt.tiltFromHorizontalDeg).toBe(0);
    expect(nullTilt.isExcessiveTilt).toBe(false);
  });
});
