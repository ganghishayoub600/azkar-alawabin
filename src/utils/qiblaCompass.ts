const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const EXCESSIVE_TILT_THRESHOLD_DEG = 55;
export const TILT_RECOVERY_THRESHOLD_DEG = 45;

export function normalizeAngle360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
}

/**
 * يقدّر زاوية الانحراف المغناطيسي (Magnetic Declination) شرقاً بالدرجات داخل ليبيا
 * وفق تقريب معاير على نموذج المجال المغناطيسي العالمي (WMM2025):
 * طرابلس ≈ +3.7° شرقاً، بنغازي ≈ +4.9° شرقاً، سبها ≈ +3.6° شرقاً، غدامس ≈ +3.1° شرقاً.
 */
export function estimateLibyaMagneticDeclinationDeg(
  lat: number,
  lng: number,
  year: number = 2026
): number {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(year)) {
    return 0;
  }
  if (lat < 18 || lat > 36 || lng < 8 || lng > 27) {
    return 0;
  }
  const decl = 3.6 + 0.185 * (lng - 13.2) + 0.025 * (lat - 32.9) + 0.08 * (year - 2025);
  return Math.round(decl * 10) / 10;
}

/**
 * يحوّل الاتجاه المغناطيسي إلى اتجاه الشمال الحقيقي:
 * trueHeading = (magneticHeading + declinationDeg + 360) % 360
 * (الإشارة الموجبة للانحراف تعني انحراف الشمال المغناطيسي شرق الشمال الحقيقي).
 */
export function applyMagneticDeclination(
  magneticHeadingDeg: number,
  declinationDeg: number
): number {
  return normalizeAngle360(magneticHeadingDeg + declinationDeg);
}

/**
 * يحسب زاوية ميل الهاتف عن المستوى الأفقي (0° = مستوٍ أفقياً، 90° = عمودي).
 */
export function computeTiltFromHorizontalDeg(
  betaDeg: number | null | undefined,
  gammaDeg: number | null | undefined
): number {
  if (
    typeof betaDeg !== 'number' ||
    !Number.isFinite(betaDeg) ||
    typeof gammaDeg !== 'number' ||
    !Number.isFinite(gammaDeg)
  ) {
    return 0;
  }
  const cosTilt = Math.max(
    -1,
    Math.min(1, Math.cos(betaDeg * DEG2RAD) * Math.cos(gammaDeg * DEG2RAD))
  );
  return Math.acos(cosTilt) * RAD2DEG;
}

export interface TiltCompensatedHeadingInput {
  alpha: number;
  beta: number | null | undefined;
  gamma: number | null | undefined;
  screenOrientationDeg?: number;
}

export interface TiltCompensatedHeadingResult {
  magneticHeadingDeg: number;
  tiltFromHorizontalDeg: number;
  isExcessiveTilt: boolean;
}

/**
 * يحسب اتجاه البوصلة المغناطيسي مع تعويض الإمالة ثلاثي الأبعاد وفق مصفوفة دوران W3C
 * (ترتيب الزوايا الذاتية Z-X'-Y'': alpha ثم beta ثم gamma) مع مراعاة دوران الشاشة.
 */
export function computeTiltCompensatedHeading(
  input: TiltCompensatedHeadingInput
): TiltCompensatedHeadingResult {
  const screenDeg =
    typeof input.screenOrientationDeg === 'number' &&
    Number.isFinite(input.screenOrientationDeg)
      ? input.screenOrientationDeg
      : 0;

  if (
    typeof input.beta !== 'number' ||
    !Number.isFinite(input.beta) ||
    typeof input.gamma !== 'number' ||
    !Number.isFinite(input.gamma)
  ) {
    return {
      magneticHeadingDeg: normalizeAngle360(360 - input.alpha + screenDeg),
      tiltFromHorizontalDeg: 0,
      isExcessiveTilt: false,
    };
  }

  const tiltFromHorizontalDeg = computeTiltFromHorizontalDeg(input.beta, input.gamma);
  const aRad = input.alpha * DEG2RAD;
  const bRad = input.beta * DEG2RAD;
  const gRad = input.gamma * DEG2RAD;
  const sRad = screenDeg * DEG2RAD;

  const cz = Math.cos(aRad);
  const sz = Math.sin(aRad);
  const cx = Math.cos(bRad);
  const sx = Math.sin(bRad);
  const cy = Math.cos(gRad);
  const sy = Math.sin(gRad);

  // Unit vector pointing to the top of the screen rotated by screenOrientationDeg
  const ux = Math.sin(sRad);
  const uy = Math.cos(sRad);

  // Columns 1 & 2 of W3C intrinsic R = Rz(alpha) * Rx(beta) * Ry(gamma)
  const eTop = (cz * cy - sz * sx * sy) * ux + (-sz * cx) * uy;
  const nTop = (sz * cy + cz * sx * sy) * ux + (cz * cx) * uy;
  const horizLen = Math.hypot(eTop, nTop);

  let magneticHeadingDeg: number;
  if (horizLen >= 0.25) {
    magneticHeadingDeg = normalizeAngle360(Math.atan2(eTop, nTop) * RAD2DEG);
  } else {
    // Near-vertical fallback: project camera-back vector (0, 0, -1) onto horizontal plane
    const eBack = -cz * sy - sz * sx * cy;
    const nBack = -sz * sy + cz * sx * cy;
    magneticHeadingDeg = normalizeAngle360(Math.atan2(eBack, nBack) * RAD2DEG);
  }

  return {
    magneticHeadingDeg,
    tiltFromHorizontalDeg,
    isExcessiveTilt: tiltFromHorizontalDeg >= EXCESSIVE_TILT_THRESHOLD_DEG,
  };
}
