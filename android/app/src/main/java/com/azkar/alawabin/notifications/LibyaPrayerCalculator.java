package com.azkar.alawabin.notifications;

import com.azkar.alawabin.notifications.HijriDateProvider.HijriDate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Exact Java port of src/utils/libyaTime.ts and LIBYA_AWQAF_CONFIG.
 * Verified minute-for-minute against tests/fixtures/libya-prayers-golden.json via JUnit.
 */
public final class LibyaPrayerCalculator {

    private LibyaPrayerCalculator() {}

    public static final String TIMEZONE_ID = "Africa/Tripoli";
    public static final int UTC_OFFSET_HOURS = 2; // Fixed UTC+2 all year
    public static final double FAJR_ANGLE_DEG = 19.5;
    public static final double ISHA_ANGLE_DEG = 17.5;
    public static final double SUNRISE_SUNSET_ANGLE_DEG = 0.8333;
    public static final double ASR_SHADOW_FACTOR = 1.0;
    public static final int DUHA_AFTER_SUNRISE_MINUTES = 15;
    public static final int DUHA_BEFORE_DHUHR_MINUTES = 10;

    public static final double OFFSET_FAJR = 4.5;
    public static final double OFFSET_SUNRISE = -1.0;
    public static final double OFFSET_DHUHR = 3.5;
    public static final double OFFSET_ASR = -0.5;
    public static final double OFFSET_MAGHRIB = 3.5;
    public static final double OFFSET_ISHA = 4.0;

    private static final double DEG2RAD = Math.PI / 180.0;
    private static final double RAD2DEG = 180.0 / Math.PI;

    public static final CityMeta DEFAULT_CITY = new CityMeta("tripoli", "طرابلس", 32.8872, 13.1913);

    public enum PrayerId {
        FAJR("fajr", "الفجر"),
        SUNRISE("sunrise", "الشروق"),
        DHUHR("dhuhr", "الظهر"),
        ASR("asr", "العصر"),
        MAGHRIB("maghrib", "المغرب"),
        ISHA("isha", "العشاء");

        public final String key;
        public final String arabicName;

        PrayerId(String key, String arabicName) {
            this.key = key;
            this.arabicName = arabicName;
        }
    }

    public static final class CityMeta {
        public final String id;
        public final String name;
        public final double lat;
        public final double lng;

        public CityMeta(String id, String name, double lat, double lng) {
            this.id = (id != null && !id.isEmpty()) ? id : DEFAULT_CITY.id;
            this.name = (name != null && !name.isEmpty()) ? name : DEFAULT_CITY.name;
            this.lat = Double.isFinite(lat) ? lat : DEFAULT_CITY.lat;
            this.lng = Double.isFinite(lng) ? lng : DEFAULT_CITY.lng;
        }
    }

    public static final class LibyaDateParts {
        public final int year;
        public final int month; // 1..12
        public final int day; // 1..31
        public final int hour; // 0..23
        public final int minute; // 0..59
        public final int second; // 0..59
        public final int weekdayIndex; // 0=Sunday..6=Saturday
        public final String dateKey;

        public LibyaDateParts(
            int year,
            int month,
            int day,
            int hour,
            int minute,
            int second,
            int weekdayIndex
        ) {
            this.year = year;
            this.month = month;
            this.day = day;
            this.hour = hour;
            this.minute = minute;
            this.second = second;
            this.weekdayIndex = weekdayIndex;
            this.dateKey = String.format(Locale.US, "%04d-%02d-%02d", year, month, day);
        }
    }

    public static final class PrayerBreakdown {
        public final CityMeta city;
        public final int year;
        public final int month;
        public final int day;
        public final Map<PrayerId, Integer> rawMinutesRounded;
        public final Map<PrayerId, Integer> finalMinutes;
        public final int zawalMinutesRounded;
        public final int duhaStartMinutes;
        public final int duhaEndAdjustedMinutes;
        public final int duhaEndVsRawZawalMinutes;
        public final int duhaBestMinutes;

        public PrayerBreakdown(
            CityMeta city,
            int year,
            int month,
            int day,
            Map<PrayerId, Integer> rawMinutesRounded,
            Map<PrayerId, Integer> finalMinutes,
            int zawalMinutesRounded,
            int duhaStartMinutes,
            int duhaEndAdjustedMinutes,
            int duhaEndVsRawZawalMinutes,
            int duhaBestMinutes
        ) {
            this.city = city;
            this.year = year;
            this.month = month;
            this.day = day;
            this.rawMinutesRounded = Collections.unmodifiableMap(rawMinutesRounded);
            this.finalMinutes = Collections.unmodifiableMap(finalMinutes);
            this.zawalMinutesRounded = zawalMinutesRounded;
            this.duhaStartMinutes = duhaStartMinutes;
            this.duhaEndAdjustedMinutes = duhaEndAdjustedMinutes;
            this.duhaEndVsRawZawalMinutes = duhaEndVsRawZawalMinutes;
            this.duhaBestMinutes = duhaBestMinutes;
        }
    }

    public static final class QiyamResult {
        public final int maghribMinutes;
        public final int midnightMinutes;
        public final int lastThirdStartMinutes;
        public final int fajrMinutes;
        public final int nightDurationMinutes;
        public final String lastThirdHHMM;
        public final String fajrLabel;

        public QiyamResult(
            int maghribMinutes,
            int midnightMinutes,
            int lastThirdStartMinutes,
            int fajrMinutes,
            int nightDurationMinutes
        ) {
            this.maghribMinutes = maghribMinutes;
            this.midnightMinutes = midnightMinutes;
            this.lastThirdStartMinutes = lastThirdStartMinutes;
            this.fajrMinutes = fajrMinutes;
            this.nightDurationMinutes = nightDurationMinutes;
            this.lastThirdHHMM = minutesToHHMM(lastThirdStartMinutes);
            this.fajrLabel = formatMinutesTo12h(fajrMinutes);
        }
    }

    public static final class WhiteDayEntry {
        public final int hijriDay;
        public final int hijriMonth;
        public final int hijriYear;
        public final String dateKey;

        public WhiteDayEntry(int hijriDay, int hijriMonth, int hijriYear, String dateKey) {
            this.hijriDay = hijriDay;
            this.hijriMonth = hijriMonth;
            this.hijriYear = hijriYear;
            this.dateKey = dateKey;
        }
    }

    public static final class WhiteDaysResult {
        public final HijriDate todayHijri;
        public final boolean isTodayWhiteDay;
        public final boolean isTodayEveOfWhiteDays;
        public final int daysUntilNextWhiteDay;
        public final String monthNameAr;
        public final int hijriYear;
        public final String headline;
        public final List<WhiteDayEntry> days;

        public WhiteDaysResult(
            HijriDate todayHijri,
            boolean isTodayWhiteDay,
            boolean isTodayEveOfWhiteDays,
            int daysUntilNextWhiteDay,
            String monthNameAr,
            int hijriYear,
            String headline,
            List<WhiteDayEntry> days
        ) {
            this.todayHijri = todayHijri;
            this.isTodayWhiteDay = isTodayWhiteDay;
            this.isTodayEveOfWhiteDays = isTodayEveOfWhiteDays;
            this.daysUntilNextWhiteDay = daysUntilNextWhiteDay;
            this.monthNameAr = monthNameAr;
            this.hijriYear = hijriYear;
            this.headline = headline;
            this.days = Collections.unmodifiableList(days);
        }
    }

    private static int jsRound(double value) {
        return (int) Math.floor(value + 0.5d);
    }

    private static double julianDate(int year, int month, int day) {
        int y = year;
        int m = month;
        if (m <= 2) {
            y -= 1;
            m += 12;
        }
        double a = Math.floor(y / 100.0);
        double b = 2.0 - a + Math.floor(a / 4.0);
        return (
            Math.floor(365.25 * (y + 4716))
            + Math.floor(30.6001 * (m + 1))
            + day
            + b
            - 1524.5
        );
    }

    private static double[] solarPosition(double jd) {
        double d = jd - 2451545.0;
        double g = ((357.529 + 0.98560028 * d) % 360.0 + 360.0) % 360.0;
        double q = ((280.459 + 0.98564736 * d) % 360.0 + 360.0) % 360.0;
        double l = ((q + 1.915 * Math.sin(g * DEG2RAD) + 0.02 * Math.sin(2.0 * g * DEG2RAD)) % 360.0 + 360.0) % 360.0;
        double e = 23.439 - 0.00000036 * d;

        double ra = ((Math.atan2(Math.cos(e * DEG2RAD) * Math.sin(l * DEG2RAD), Math.cos(l * DEG2RAD)) * RAD2DEG) / 15.0 + 24.0) % 24.0;
        double declination = Math.asin(Math.sin(e * DEG2RAD) * Math.sin(l * DEG2RAD)) * RAD2DEG;
        double eqTime = q / 15.0 - ra;
        if (eqTime > 12.0) eqTime -= 24.0;
        if (eqTime < -12.0) eqTime += 24.0;

        return new double[] { declination, eqTime };
    }

    private static double computeMidDayHour(double dayStartJd, double lng, double approxLocalHours) {
        double[] pos = solarPosition(dayStartJd + (approxLocalHours - UTC_OFFSET_HOURS) / 24.0);
        double eqTime = pos[1];
        return 12.0 + UTC_OFFSET_HOURS - lng / 15.0 - eqTime;
    }

    private static double computeSolarAngleHour(
        double dayStartJd,
        double lat,
        double lng,
        double angleDeg,
        double approxLocalHours,
        boolean beforeNoon
    ) {
        double[] pos = solarPosition(dayStartJd + (approxLocalHours - UTC_OFFSET_HOURS) / 24.0);
        double declination = pos[0];
        double eqTime = pos[1];
        double noon = 12.0 + UTC_OFFSET_HOURS - lng / 15.0 - eqTime;

        double cosVal =
            (-Math.sin(angleDeg * DEG2RAD) - Math.sin(lat * DEG2RAD) * Math.sin(declination * DEG2RAD))
            / (Math.cos(lat * DEG2RAD) * Math.cos(declination * DEG2RAD));
        double clamped = Math.max(-1.0, Math.min(1.0, cosVal));
        double hourAngle = (Math.acos(clamped) * RAD2DEG) / 15.0;
        return beforeNoon ? noon - hourAngle : noon + hourAngle;
    }

    private static double computeAsrHourIterative(
        double dayStartJd,
        double lat,
        double lng,
        double approxLocalHours,
        double shadowFactor
    ) {
        double[] pos = solarPosition(dayStartJd + (approxLocalHours - UTC_OFFSET_HOURS) / 24.0);
        double declination = pos[0];
        double eqTime = pos[1];
        double noon = 12.0 + UTC_OFFSET_HOURS - lng / 15.0 - eqTime;

        double angleRad = Math.atan(1.0 / (shadowFactor + Math.tan(Math.abs(lat - declination) * DEG2RAD)));
        double cosVal =
            (Math.sin(angleRad) - Math.sin(lat * DEG2RAD) * Math.sin(declination * DEG2RAD))
            / (Math.cos(lat * DEG2RAD) * Math.cos(declination * DEG2RAD));
        double clamped = Math.max(-1.0, Math.min(1.0, cosVal));
        double hourAngle = (Math.acos(clamped) * RAD2DEG) / 15.0;
        return noon + hourAngle;
    }

    public static PrayerBreakdown calculatePrayersBreakdownForDate(
        CityMeta city,
        int year,
        int month,
        int day
    ) {
        double dayStartJd = julianDate(year, month, day);

        double fajrH = 5.0;
        double sunriseH = 6.5;
        double dhuhrH = 12.5;
        double asrH = 15.5;
        double maghribH = 18.0;
        double ishaH = 19.5;

        for (int i = 0; i < 3; i++) {
            fajrH = computeSolarAngleHour(dayStartJd, city.lat, city.lng, FAJR_ANGLE_DEG, fajrH, true);
            sunriseH = computeSolarAngleHour(dayStartJd, city.lat, city.lng, SUNRISE_SUNSET_ANGLE_DEG, sunriseH, true);
            dhuhrH = computeMidDayHour(dayStartJd, city.lng, dhuhrH);
            asrH = computeAsrHourIterative(dayStartJd, city.lat, city.lng, asrH, ASR_SHADOW_FACTOR);
            maghribH = computeSolarAngleHour(dayStartJd, city.lat, city.lng, SUNRISE_SUNSET_ANGLE_DEG, maghribH, false);
            ishaH = computeSolarAngleHour(dayStartJd, city.lat, city.lng, ISHA_ANGLE_DEG, ishaH, false);
        }

        double fajrMin = fajrH * 60.0;
        double sunriseMin = sunriseH * 60.0;
        double dhuhrMin = dhuhrH * 60.0;
        double asrMin = asrH * 60.0;
        double maghribMin = maghribH * 60.0;
        double ishaMin = ishaH * 60.0;

        Map<PrayerId, Integer> rawRounded = new LinkedHashMap<>();
        rawRounded.put(PrayerId.FAJR, jsRound(fajrMin));
        rawRounded.put(PrayerId.SUNRISE, jsRound(sunriseMin));
        rawRounded.put(PrayerId.DHUHR, jsRound(dhuhrMin));
        rawRounded.put(PrayerId.ASR, jsRound(asrMin));
        rawRounded.put(PrayerId.MAGHRIB, jsRound(maghribMin));
        rawRounded.put(PrayerId.ISHA, jsRound(ishaMin));

        Map<PrayerId, Integer> finalMins = new LinkedHashMap<>();
        finalMins.put(PrayerId.FAJR, jsRound(fajrMin + OFFSET_FAJR));
        finalMins.put(PrayerId.SUNRISE, jsRound(sunriseMin + OFFSET_SUNRISE));
        finalMins.put(PrayerId.DHUHR, jsRound(dhuhrMin + OFFSET_DHUHR));
        finalMins.put(PrayerId.ASR, jsRound(asrMin + OFFSET_ASR));
        finalMins.put(PrayerId.MAGHRIB, jsRound(maghribMin + OFFSET_MAGHRIB));
        finalMins.put(PrayerId.ISHA, jsRound(ishaMin + OFFSET_ISHA));

        int zawalRounded = rawRounded.get(PrayerId.DHUHR);
        int duhaStart = finalMins.get(PrayerId.SUNRISE) + DUHA_AFTER_SUNRISE_MINUTES;
        int duhaEndAdjusted = Math.max(duhaStart + 30, finalMins.get(PrayerId.DHUHR) - DUHA_BEFORE_DHUHR_MINUTES);
        int duhaEndVsRawZawal = Math.max(duhaStart + 30, zawalRounded - DUHA_BEFORE_DHUHR_MINUTES);
        int duhaBest = jsRound((duhaStart + duhaEndAdjusted) / 2.0);

        return new PrayerBreakdown(
            city,
            year,
            month,
            day,
            rawRounded,
            finalMins,
            zawalRounded,
            duhaStart,
            duhaEndAdjusted,
            duhaEndVsRawZawal,
            duhaBest
        );
    }

    /**
     * Computes predawn Qiyam times for the given Libya calendar date (evaluated at 00:05).
     */
    public static QiyamResult calculateQiyamForPredawn(CityMeta city, int year, int month, int day) {
        LocalDate current = LocalDate.of(year, month, day);
        LocalDate yesterday = current.minusDays(1);

        PrayerBreakdown yesterdayBreakdown = calculatePrayersBreakdownForDate(
            city,
            yesterday.getYear(),
            yesterday.getMonthValue(),
            yesterday.getDayOfMonth()
        );
        PrayerBreakdown todayBreakdown = calculatePrayersBreakdownForDate(
            city,
            current.getYear(),
            current.getMonthValue(),
            current.getDayOfMonth()
        );

        int maghribMinutes = yesterdayBreakdown.finalMinutes.get(PrayerId.MAGHRIB);
        int fajrMinutes = todayBreakdown.finalMinutes.get(PrayerId.FAJR);
        int nightDurationMinutes = fajrMinutes + 1440 - maghribMinutes;
        int midnightMinutes = (maghribMinutes + jsRound(nightDurationMinutes / 2.0)) % 1440;
        int lastThirdStartMinutes = (maghribMinutes + jsRound((nightDurationMinutes * 2.0) / 3.0)) % 1440;

        return new QiyamResult(
            maghribMinutes,
            midnightMinutes,
            lastThirdStartMinutes,
            fajrMinutes,
            nightDurationMinutes
        );
    }

    /**
     * Exact port of Kuwaiti tabular Islamic calendar fallback from libyaTime.ts.
     */
    public static HijriDate gregorianToTabularHijri(int year, int month, int day) {
        int y = year;
        int m = month;
        int d = day;

        int a = (int) Math.floor((14.0 - m) / 12.0);
        y = y + 4800 - a;
        m = m + 12 * a - 3;
        int jd =
            d
            + (int) Math.floor((153.0 * m + 2.0) / 5.0)
            + 365 * y
            + (int) Math.floor(y / 4.0)
            - (int) Math.floor(y / 100.0)
            + (int) Math.floor(y / 400.0)
            - 32045;

        int l0 = jd - 1948440 + 10632;
        int n = (int) Math.floor((l0 - 1.0) / 10631.0);
        int l1 = l0 - 10631 * n + 354;
        int j =
            ((int) Math.floor((10985.0 - l1) / 5316.0)) * ((int) Math.floor((50.0 * l1) / 17719.0))
            + ((int) Math.floor(l1 / 5670.0)) * ((int) Math.floor((43.0 * l1) / 15238.0));
        int l2 =
            l1
            - ((int) Math.floor((30.0 - j) / 15.0)) * ((int) Math.floor((17719.0 * j) / 50.0))
            - ((int) Math.floor(j / 16.0)) * ((int) Math.floor((15238.0 * j) / 43.0))
            + 29;
        int hMonth = (int) Math.floor((24.0 * l2) / 709.0);
        int hDay = l2 - (int) Math.floor((709.0 * hMonth) / 24.0);
        int hYear = 30 * n + j - 30;

        return new HijriDate(hDay, hMonth, hYear, HijriDateProvider.monthNameForIndex(hMonth));
    }

    public static WhiteDaysResult getWhiteDaysInfo(
        int year,
        int month,
        int day,
        HijriDateProvider hijriProvider
    ) {
        LocalDate baseDate = LocalDate.of(year, month, day);
        HijriDate todayHijri = hijriProvider.getHijriDate(year, month, day);
        boolean isTodayWhiteDay =
            todayHijri.day == 13 || todayHijri.day == 14 || todayHijri.day == 15;
        boolean isTodayEveOfWhiteDays = todayHijri.day == 12;

        int startOffset = isTodayWhiteDay ? -(todayHijri.day - 13) : 0;
        List<WhiteDayEntry> found = new ArrayList<>();
        int firstUpcomingOffset = -1;

        for (int offset = startOffset; offset <= 35 && found.size() < 3; offset++) {
            LocalDate probeDate = baseDate.plusDays(offset);
            HijriDate h = hijriProvider.getHijriDate(
                probeDate.getYear(),
                probeDate.getMonthValue(),
                probeDate.getDayOfMonth()
            );
            if (h.day == 13 || h.day == 14 || h.day == 15) {
                if (!found.isEmpty() && (h.month != found.get(0).hijriMonth || h.year != found.get(0).hijriYear)) {
                    break;
                }
                if (found.isEmpty() && offset >= 0) {
                    firstUpcomingOffset = offset;
                }
                String pDateKey = String.format(
                    Locale.US,
                    "%04d-%02d-%02d",
                    probeDate.getYear(),
                    probeDate.getMonthValue(),
                    probeDate.getDayOfMonth()
                );
                found.add(new WhiteDayEntry(h.day, h.month, h.year, pDateKey));
            }
        }

        int daysUntilNextWhiteDay;
        if (isTodayWhiteDay) {
            daysUntilNextWhiteDay = 0;
        } else if (firstUpcomingOffset >= 0) {
            daysUntilNextWhiteDay = firstUpcomingOffset;
        } else {
            daysUntilNextWhiteDay = Math.max(1, 13 - todayHijri.day);
        }

        String targetMonth = !found.isEmpty()
            ? HijriDateProvider.monthNameForIndex(found.get(0).hijriMonth)
            : todayHijri.monthNameAr;
        int targetYear = !found.isEmpty() ? found.get(0).hijriYear : todayHijri.year;

        String headline = "";
        if (isTodayWhiteDay) {
            if (todayHijri.day == 13) {
                headline = "اليوم الأول من الأيام البيض (13)";
            } else if (todayHijri.day == 14) {
                headline = "اليوم الثاني من الأيام البيض (14)";
            } else {
                headline = "اليوم الثالث من الأيام البيض (15)";
            }
        } else if (isTodayEveOfWhiteDays) {
            headline = "غداً أول الأيام البيض";
        }

        return new WhiteDaysResult(
            todayHijri,
            isTodayWhiteDay,
            isTodayEveOfWhiteDays,
            daysUntilNextWhiteDay,
            targetMonth,
            targetYear,
            headline,
            found
        );
    }

    public static LibyaDateParts getLibyaDateParts(long epochMs) {
        var zdt = Instant.ofEpochMilli(epochMs).atOffset(ZoneOffset.ofHours(UTC_OFFSET_HOURS));
        // java.time DayOfWeek: MON(1)..SUN(7) -> Sunday=0, Monday=1, ..., Saturday=6
        int weekdayIndex = zdt.getDayOfWeek().getValue() % 7;
        return new LibyaDateParts(
            zdt.getYear(),
            zdt.getMonthValue(),
            zdt.getDayOfMonth(),
            zdt.getHour(),
            zdt.getMinute(),
            zdt.getSecond(),
            weekdayIndex
        );
    }

    public static long libyaMinutesToEpochMs(int year, int month, int day, int minutesFromMidnight) {
        int normalizedMin = ((minutesFromMidnight % 1440) + 1440) % 1440;
        int hour = normalizedMin / 60;
        int minute = normalizedMin % 60;
        return LocalDate.of(year, month, day)
            .atStartOfDay(ZoneOffset.ofHours(UTC_OFFSET_HOURS))
            .toInstant()
            .toEpochMilli()
            + ((hour * 60L) + minute) * 60_000L;
    }

    public static String formatLibyaTime12h(int hour24, int minute) {
        int normalizedH = ((hour24 % 24) + 24) % 24;
        String period = normalizedH >= 12 ? "م" : "ص";
        int h12 = (normalizedH % 12 == 0) ? 12 : (normalizedH % 12);
        return String.format(Locale.US, "%d:%02d %s", h12, Math.max(0, minute), period);
    }

    public static String formatMinutesTo12h(int totalMinutes) {
        int wrapped = ((totalMinutes % 1440) + 1440) % 1440;
        int h = wrapped / 60;
        int m = wrapped % 60;
        return formatLibyaTime12h(h, m);
    }

    public static String minutesToHHMM(int totalMinutes) {
        int wrapped = ((totalMinutes % 1440) + 1440) % 1440;
        int h = wrapped / 60;
        int m = wrapped % 60;
        return String.format(Locale.US, "%02d:%02d", h, m);
    }

    public static int parseHHMMToMinutes(String hhmm) {
        if (hhmm == null || hhmm.isEmpty()) return 150;
        String[] parts = hhmm.split(":");
        if (parts.length != 2) return 150;
        try {
            int h = Integer.parseInt(parts[0].trim());
            int m = Integer.parseInt(parts[1].trim());
            return ((h % 24) * 60 + (m % 60) + 1440) % 1440;
        } catch (NumberFormatException ignored) {
            return 150;
        }
    }

    public static String formatDigits(String text, boolean useArabicDigits) {
        if (text == null || !useArabicDigits) return text == null ? "" : text;
        StringBuilder sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c >= '0' && c <= '9') {
                sb.append((char) ('\u0660' + (c - '0')));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }
}
