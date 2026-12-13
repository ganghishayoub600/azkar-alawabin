import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Compass,
  Crosshair,
  Info,
  MapPin,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  calculateQiblaDirection,
  getLibyanCityById,
} from '../utils/libyaTime';
import {
  applyMagneticDeclination,
  computeTiltCompensatedHeading,
  estimateLibyaMagneticDeclinationDeg,
  EXCESSIVE_TILT_THRESHOLD_DEG,
  normalizeAngle360,
  shortestAngleDelta,
  TILT_RECOVERY_THRESHOLD_DEG,
} from '../utils/qiblaCompass';
import { formatDigits } from '../utils/themeAndDigits';
import { MosqueHeaderBackdrop } from './MosqueHeaderBackdrop';

export interface QiblaViewProps {
  readonly cityId: string;
  readonly useArabicDigits: boolean;
  readonly onNotify: (message: string) => void;
}

interface CoordinatesState {
  lat: number;
  lng: number;
  label: string;
  isGps: boolean;
}

const COMPASS_SMOOTHING_ALPHA = 0.14; // Low-pass filter factor (0.12 - 0.15)
const COMPASS_DEADBAND_DEG = 1.25; // Ignore micro-jitter smaller than 1.25°
const JITTER_SAMPLE_WINDOW = 16;
const UNSTABLE_JITTER_THRESHOLD_DEG = 10;
const STABLE_JITTER_THRESHOLD_DEG = 5;

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const screenAngle = window.screen?.orientation?.angle;
  return typeof screenAngle === 'number' && Number.isFinite(screenAngle)
    ? screenAngle
    : 0;
}

export const QiblaView = memo(function QiblaView({
  cityId,
  useArabicDigits,
  onNotify,
}: Readonly<QiblaViewProps>) {
  const defaultCity = getLibyanCityById(cityId);
  const [coords, setCoords] = useState<CoordinatesState>({
    lat: defaultCity.lat,
    lng: defaultCity.lng,
    label: `${defaultCity.name} (افتراضي)`,
    isGps: false,
  });
  const [locating, setLocating] = useState(false);
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [sensorActive, setSensorActive] = useState(false);
  const [isAbsoluteSensor, setIsAbsoluteSensor] = useState(false);
  const [needsCalibration, setNeedsCalibration] = useState(false);
  const [isTiltedTooMuch, setIsTiltedTooMuch] = useState(false);
  const [showCalibrationModal, setShowCalibrationModal] = useState(false);

  const compassSvgRef = useRef<SVGSVGElement | null>(null);
  const coordsRef = useRef(coords);
  coordsRef.current = coords;
  const hasAbsoluteEventRef = useRef(false);
  const sensorActiveRef = useRef(false);
  const latestRawHeadingRef = useRef<number | null>(null);
  const prevRawHeadingRef = useRef<number | null>(null);
  const filteredHeadingRef = useRef<number | null>(null);
  const displayedHeadingRef = useRef<number | null>(null);
  const cumulativeHeadingRef = useRef<number>(0);
  const lastCommittedIntRef = useRef<number | null>(null);
  const recentRawDeltasRef = useRef<number[]>([]);
  const needsCalibrationRef = useRef(false);
  const tiltedTooMuchRef = useRef(false);

  const d = (val: string | number) => formatDigits(val, useArabicDigits);

  // Sync default city if user hasn't granted GPS yet
  useEffect(() => {
    if (!coords.isGps) {
      const city = getLibyanCityById(cityId);
      setCoords({
        lat: city.lat,
        lng: city.lng,
        label: `${city.name} (افتراضي)`,
        isGps: false,
      });
    }
  }, [cityId, coords.isGps]);

  const qibla = useMemo(
    () => calculateQiblaDirection(coords.lat, coords.lng),
    [coords.lat, coords.lng]
  );

  // Listen to Android compass orientation (preferring deviceorientationabsolute)
  // with Z-X'-Y'' tilt compensation, magnetic declination correction for Libya, and rAF smoothing
  useEffect(() => {
    let rafId: number | null = null;
    let isMounted = true;

    const recordRawHeading = (
      rawHeading: number,
      tiltDeg: number,
      isPoorAccuracy = false
    ) => {
      const normalized = normalizeAngle360(rawHeading);
      latestRawHeadingRef.current = normalized;

      if (!sensorActiveRef.current) {
        sensorActiveRef.current = true;
        setSensorActive(true);
      }

      // Gentle excessive-tilt hint with hysteresis
      if (!tiltedTooMuchRef.current && tiltDeg >= EXCESSIVE_TILT_THRESHOLD_DEG) {
        tiltedTooMuchRef.current = true;
        setIsTiltedTooMuch(true);
      } else if (tiltedTooMuchRef.current && tiltDeg <= TILT_RECOVERY_THRESHOLD_DEG) {
        tiltedTooMuchRef.current = false;
        setIsTiltedTooMuch(false);
      }

      if (rafId === null && isMounted) {
        rafId = window.requestAnimationFrame(animateCompass);
      }

      // Measure high-frequency raw jitter to detect magnetic interference / calibration need
      if (prevRawHeadingRef.current !== null) {
        const rawStep = Math.abs(shortestAngleDelta(prevRawHeadingRef.current, normalized));
        const buf = recentRawDeltasRef.current;
        buf.push(rawStep);
        if (buf.length > JITTER_SAMPLE_WINDOW) {
          buf.shift();
        }
        if (buf.length >= 8) {
          const avgJitter = buf.reduce((sum, v) => sum + v, 0) / buf.length;
          if (!needsCalibrationRef.current && (isPoorAccuracy || avgJitter >= UNSTABLE_JITTER_THRESHOLD_DEG)) {
            needsCalibrationRef.current = true;
            setNeedsCalibration(true);
          } else if (
            needsCalibrationRef.current &&
            !isPoorAccuracy &&
            avgJitter <= STABLE_JITTER_THRESHOLD_DEG
          ) {
            needsCalibrationRef.current = false;
            setNeedsCalibration(false);
          }
        }
      }
      prevRawHeadingRef.current = normalized;
    };

    const handleAbsoluteOrientation = (event: DeviceOrientationEvent) => {
      if (typeof event.alpha !== 'number' || Number.isNaN(event.alpha)) return;
      if (!hasAbsoluteEventRef.current) {
        hasAbsoluteEventRef.current = true;
        setIsAbsoluteSensor(true);
      }
      const { magneticHeadingDeg, tiltFromHorizontalDeg } = computeTiltCompensatedHeading({
        alpha: event.alpha,
        beta: event.beta,
        gamma: event.gamma,
        screenOrientationDeg: getScreenOrientationAngle(),
      });
      const declinationDeg = estimateLibyaMagneticDeclinationDeg(
        coordsRef.current.lat,
        coordsRef.current.lng
      );
      const trueHeading = applyMagneticDeclination(magneticHeadingDeg, declinationDeg);
      recordRawHeading(trueHeading, tiltFromHorizontalDeg, false);
    };

    const handleFallbackOrientation = (event: DeviceOrientationEvent) => {
      // On Android, ignore relative deviceorientation once deviceorientationabsolute is active
      if (hasAbsoluteEventRef.current) return;

      if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        const { magneticHeadingDeg, tiltFromHorizontalDeg } = computeTiltCompensatedHeading({
          alpha: event.alpha,
          beta: event.beta,
          gamma: event.gamma,
          screenOrientationDeg: getScreenOrientationAngle(),
        });
        let heading = magneticHeadingDeg;
        if (event.absolute) {
          setIsAbsoluteSensor(true);
          const declinationDeg = estimateLibyaMagneticDeclinationDeg(
            coordsRef.current.lat,
            coordsRef.current.lng
          );
          heading = applyMagneticDeclination(magneticHeadingDeg, declinationDeg);
        }
        recordRawHeading(heading, tiltFromHorizontalDeg, false);
      }
    };

    const animateCompass = () => {
      if (!isMounted) return;

      const raw = latestRawHeadingRef.current;
      if (raw !== null) {
        if (filteredHeadingRef.current === null || displayedHeadingRef.current === null) {
          filteredHeadingRef.current = raw;
          displayedHeadingRef.current = raw;
          cumulativeHeadingRef.current = raw;
          if (compassSvgRef.current) {
            compassSvgRef.current.style.transform = `rotate(${-raw}deg)`;
          }
          const initialInt = Math.round(raw) % 360;
          lastCommittedIntRef.current = initialInt;
          setDeviceHeading(raw);
        } else {
          // 1. Low-pass filter along shortest angular distance
          const filterDelta = shortestAngleDelta(filteredHeadingRef.current, raw);
          const nextFiltered = normalizeAngle360(
            filteredHeadingRef.current + COMPASS_SMOOTHING_ALPHA * filterDelta
          );
          filteredHeadingRef.current = nextFiltered;

          // 2. Deadband filter + continuous cumulative angle (zero 0°/360° wraparound jump)
          const displayDelta = shortestAngleDelta(displayedHeadingRef.current, nextFiltered);
          if (Math.abs(displayDelta) >= COMPASS_DEADBAND_DEG) {
            cumulativeHeadingRef.current += displayDelta;
            displayedHeadingRef.current = nextFiltered;

            // 3. Direct GPU transform update in rAF without conflicting CSS transition
            if (compassSvgRef.current) {
              compassSvgRef.current.style.transform = `rotate(${-cumulativeHeadingRef.current}deg)`;
            }

            const nextInt = Math.round(nextFiltered) % 360;
            if (nextInt !== lastCommittedIntRef.current) {
              lastCommittedIntRef.current = nextInt;
              setDeviceHeading(nextFiltered);
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(animateCompass);
    };

    window.addEventListener(
      'deviceorientationabsolute',
      handleAbsoluteOrientation as EventListener,
      true
    );
    window.addEventListener('deviceorientation', handleFallbackOrientation, true);

    return () => {
      isMounted = false;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener(
        'deviceorientationabsolute',
        handleAbsoluteOrientation as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', handleFallbackOrientation, true);
    };
  }, []);

  // Sync manual slider into direct SVG transform smoothly when sensor is inactive
  useEffect(() => {
    if (sensorActive) return;
    const prevManual = displayedHeadingRef.current ?? 0;
    const delta = shortestAngleDelta(prevManual, manualHeading);
    cumulativeHeadingRef.current += delta;
    displayedHeadingRef.current = manualHeading;
    if (compassSvgRef.current) {
      compassSvgRef.current.style.transform = `rotate(${-cumulativeHeadingRef.current}deg)`;
    }
  }, [manualHeading, sensorActive]);

  // Close calibration modal with Escape key
  useEffect(() => {
    if (!showCalibrationModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCalibrationModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCalibrationModal]);

  const handleUseSelectedCity = () => {
    const city = getLibyanCityById(cityId);
    setCoords({
      lat: city.lat,
      lng: city.lng,
      label: `${city.name} (افتراضي)`,
      isGps: false,
    });
    onNotify(`تم الرجوع إلى إحداثيات ${city.name}`);
  };

  const handleRequestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onNotify(`خدمة تحديد الموقع غير متوفرة، تم استخدام إحداثيات ${defaultCity.name}`);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'موقعك الحالي (GPS)',
          isGps: true,
        });
        setLocating(false);
        onNotify('تم تحديث موقعك وحساب اتجاه القبلة بدقة');
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          onNotify(
            `لم يُسمح بإذن الموقع — فعّله من إعدادات أندرويد أو استخدم إحداثيات ${defaultCity.name}`
          );
        } else if (err.code === 3) {
          onNotify(
            `انتهت مهلة التقاط إشارة GPS — تم الإبقاء على إحداثيات ${defaultCity.name}`
          );
        } else {
          onNotify(
            `تأكد من تفعيل خدمة الموقع (GPS) على الهاتف — تم الإبقاء على ${defaultCity.name}`
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleOpenCalibrationGuide = () => {
    setShowCalibrationModal(true);
  };

  const activeHeading = sensorActive && deviceHeading !== null ? deviceHeading : manualHeading;
  const relativeAngle = ((qibla.bearingDegrees - activeHeading) % 360 + 360) % 360;
  const signedDelta = relativeAngle > 180 ? relativeAngle - 360 : relativeAngle;
  const isAligned = Boolean(qibla.isAtKaaba) || Math.abs(signedDelta) <= 6;

  return (
    <div className="space-y-5">
      {/* Curved Primary Theme Header */}
      <header className="relative overflow-hidden rounded-b-3xl theme-header-gradient text-white px-5 pt-safe-header pb-6 shadow-md">
        <MosqueHeaderBackdrop className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full text-white" />

        <div className="relative z-10 max-w-4xl mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-6 h-6 text-white/90 shrink-0" />
              <h1 className="text-2xl font-bold">اتجاه القبلة</h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRequestLocation}
                disabled={locating}
                className="min-h-[38px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-md text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
              >
                <Crosshair className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
                <span>{locating ? 'جاري التحديد...' : 'تحديد موقعي'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCalibrationGuide}
                className="min-h-[38px] px-3.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-md text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>معايرة</span>
              </button>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-white/85 inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>{coords.label}</span>
          </p>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-4">
        {/* Main Interactive Compass Card */}
        <section className="rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-xs flex flex-col items-center space-y-5">
          {/* Card Split Header: Qibla Angle & Distance to Kaaba */}
          <div className="w-full flex items-start justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAligned ? 'حالة الاتجاه' : 'زاوية القبلة'}
              </p>
              {isAligned ? (
                <p className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5 mt-0.5">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {qibla.isAtKaaba
                      ? 'أنت عند الكعبة المشرفة'
                      : 'أنت متجه نحو القبلة المشرفة تماماً'}
                  </span>
                </p>
              ) : (
                <p className="text-base sm:text-lg font-bold theme-text tabular-nums mt-0.5">
                  {d(qibla.bearingDegrees)}° ({qibla.cardinalAr})
                </p>
              )}
            </div>

            <div className="text-left shrink-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                المسافة إلى الكعبة المشرفة
              </p>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1 tabular-nums mt-0.5">
                <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{d(qibla.distanceKm.toLocaleString('en-US'))} كم</span>
              </p>
            </div>
          </div>

          {/* Interactive SVG Qibla Compass Dial inside Soft Outer Halo Ring */}
          <div className="relative w-full max-w-[276px] sm:max-w-[308px] aspect-square flex items-center justify-center select-none">
            {/* Fixed Top Pointer Notch */}
            <div
              aria-hidden="true"
              className={`absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-x-[8px] border-x-transparent border-b-[12px] z-20 transition-colors ${
                isAligned ? 'border-b-emerald-500' : 'border-b-slate-400 dark:border-b-slate-500'
              }`}
            />

            <div className="w-full h-full rounded-full border-2 border-slate-200/70 dark:border-slate-800 bg-app-inset/70 dark:bg-app-inset-dark/70 shadow-inner p-3 flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-app-surface dark:bg-app-surface-dark border border-slate-200/60 dark:border-slate-800 shadow-xs flex items-center justify-center">
                {/* Outer Compass Ring rotating opposite to continuous cumulative heading */}
                <svg
                  ref={compassSvgRef}
                  viewBox="0 0 280 280"
                  className="w-full h-full will-change-transform"
                >
                  {/* Outer Circle */}
                  <circle
                    cx="140"
                    cy="140"
                    r="130"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={
                      isAligned
                        ? 'text-emerald-500'
                        : 'text-slate-200 dark:text-slate-700'
                    }
                  />
                  <circle
                    cx="140"
                    cy="140"
                    r="108"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeDasharray="3 6"
                    className="text-slate-200 dark:text-slate-700"
                  />

                  {/* Degree Ticks */}
                  {Array.from({ length: 36 }).map((_, i) => {
                    const deg = i * 10;
                    const major = deg % 90 === 0;
                    const y1 = major ? 12 : 16;
                    const y2 = major ? 26 : 23;
                    return (
                      <line
                        key={deg}
                        x1="140"
                        y1={y1}
                        x2="140"
                        y2={y2}
                        stroke="currentColor"
                        strokeWidth={major ? 2.5 : 1.2}
                        transform={`rotate(${deg} 140 140)`}
                        className={
                          deg === 0
                            ? 'text-rose-500'
                            : major
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-slate-300 dark:text-slate-600'
                        }
                      />
                    );
                  })}

                  {/* Cardinal Labels */}
                  <text
                    x="140"
                    y="45"
                    textAnchor="middle"
                    className="fill-rose-500 text-[15px] font-bold"
                  >
                    ش
                  </text>
                  <text
                    x="236"
                    y="145"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[14px] font-bold"
                  >
                    ق
                  </text>
                  <text
                    x="140"
                    y="246"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[14px] font-bold"
                  >
                    ج
                  </text>
                  <text
                    x="44"
                    y="145"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[14px] font-bold"
                  >
                    غ
                  </text>

                  {/* Qibla Direction Arrow & Kaaba Emblem */}
                  <g transform={`rotate(${qibla.bearingDegrees} 140 140)`}>
                    <line
                      x1="140"
                      y1="140"
                      x2="140"
                      y2="46"
                      stroke="var(--theme-primary)"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <polygon
                      points="140,30 131,52 149,52"
                      fill={isAligned ? '#10B981' : 'var(--theme-primary)'}
                    />
                    {/* Stylized Kaaba Icon near Tip */}
                    <g transform="translate(128, 56)">
                      <rect
                        x="0"
                        y="0"
                        width="24"
                        height="24"
                        rx="5"
                        fill="#18181B"
                        stroke="#F59E0B"
                        strokeWidth="1.5"
                      />
                      <line x1="2" y1="7" x2="22" y2="7" stroke="#F59E0B" strokeWidth="2.2" />
                    </g>
                  </g>

                  {/* Center Hub */}
                  <circle
                    cx="140"
                    cy="140"
                    r="10"
                    fill={isAligned ? '#10B981' : 'var(--theme-primary)'}
                  />
                  <circle cx="140" cy="140" r="4" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
          </div>

          {/* 3-Column Inset Readout Tiles */}
          <div className="w-full grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark py-2.5 px-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">زاوية القبلة</p>
              <p className="text-base sm:text-lg font-bold tabular-nums theme-text mt-0.5">
                {d(qibla.bearingDegrees)}°
              </p>
            </div>
            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark py-2.5 px-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">اتجاه الجهاز</p>
              <p className="text-base sm:text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {d(Math.round(activeHeading) % 360)}°
              </p>
            </div>
            <div className="rounded-xl bg-app-inset dark:bg-app-inset-dark py-2.5 px-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">الاتجاه</p>
              <p className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {qibla.cardinalAr}
              </p>
            </div>
          </div>

          {/* Gentle Tilt Hint when Phone is Tilted Past Horizontal Threshold */}
          {sensorActive && isTiltedTooMuch && (
            <div className="w-full rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 px-4 py-2.5 flex items-center gap-2.5 text-right">
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <p className="text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
                لثبات واستقرار قراءة البوصلة، يُفضَّل إمساك الهاتف بشكل أفقي مستوٍ قدر الإمكان.
              </p>
            </div>
          )}

          {/* Unstable Sensor / Calibration Hint Banner */}
          {sensorActive && (needsCalibration || !isAbsoluteSensor) && (
            <div className="w-full rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-4 py-3 flex items-center justify-between gap-3 text-right">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  {needsCalibration
                    ? `قراءات البوصلة غير مستقرة — حرّك الهاتف على شكل رقم (${d(8)}) للمعايرة وأبعده عن المعادن.`
                    : `لأفضل دقة نحو الشمال الحقيقي، حرّك الهاتف على شكل رقم (${d(8)}) وأمسكه أفقياً.`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenCalibrationGuide}
                className="min-h-[34px] px-2.5 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[11px] font-bold whitespace-nowrap shrink-0"
              >
                دليل المعايرة
              </button>
            </div>
          )}

          {/* Manual Alignment Control when magnetometer sensor is not active */}
          {!sensorActive && (
            <div className="w-full rounded-2xl bg-app-inset dark:bg-app-inset-dark border border-slate-200/60 dark:border-slate-800 p-4 space-y-2.5 text-right">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="manual-compass-slider"
                  className="font-bold text-slate-700 dark:text-slate-200"
                >
                  تدوير البوصلة يدوياً (عند غياب الحساس)
                </label>
                <span className="tabular-nums font-bold theme-text">
                  {d(manualHeading)}°
                </span>
              </div>
              <input
                id="manual-compass-slider"
                type="range"
                min={0}
                max={359}
                value={manualHeading}
                onChange={(e) => setManualHeading(Number(e.target.value))}
                className="w-full theme-range"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                حرّك المؤشر لمطابقة اتجاه الشمال الحقيقي مع علامة (ش) الحمراء أو الكعبة عند الزاوية {d(qibla.bearingDegrees)}°.
              </p>
            </div>
          )}
        </section>

        {/* Coordinates & Calibration Guide Card */}
        <div className="rounded-2xl bg-app-surface dark:bg-app-surface-dark border border-slate-200/80 dark:border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-[18px] h-[18px] theme-text shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الإحداثيات الحالية
              </p>
              <p
                className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                dir="ltr"
              >
                {d(Math.abs(coords.lat).toFixed(4))}° {coords.lat >= 0 ? 'N' : 'S'},{' '}
                {d(Math.abs(coords.lng).toFixed(4))}° {coords.lng >= 0 ? 'E' : 'W'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {coords.isGps && (
              <button
                type="button"
                onClick={handleUseSelectedCity}
                className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
              >
                استخدام {defaultCity.name}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCalibrationModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold theme-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Info className="w-3.5 h-3.5" />
              <span>دليل المعايرة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compass Calibration Guide Modal */}
      {showCalibrationModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 pb-safe bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCalibrationModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-app-surface dark:bg-app-surface-dark border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                معايرة بوصلة القبلة
              </h2>
              <button
                type="button"
                onClick={() => setShowCalibrationModal(false)}
                aria-label="إغلاق"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-decimal list-inside">
              <li>أبعد الهاتف عن الأجسام المعدنية والمغناطيسية والأجهزة الإلكترونية.</li>
              <li>حرّك الهاتف في الهواء على شكل رقم (8) لثوانٍ عدة لتنشيط حساس البوصلة.</li>
              <li>ضع الهاتف بشكل أفقي مستوٍ وأدر جسمك حتى ينطبق السهم والكعبة مع المؤشر العلوي.</li>
            </ol>

            <button
              type="button"
              onClick={() => setShowCalibrationModal(false)}
              className="w-full min-h-[46px] rounded-2xl theme-bg text-white text-sm font-bold"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
