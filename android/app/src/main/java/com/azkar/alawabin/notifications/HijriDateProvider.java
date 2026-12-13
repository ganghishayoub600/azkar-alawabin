package com.azkar.alawabin.notifications;

import android.icu.util.IslamicCalendar;
import android.icu.util.TimeZone;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.chrono.HijrahDate;
import java.time.temporal.ChronoField;

/**
 * Provides Hijri (Umm al-Qura) date resolution with deterministic Kuwaiti tabular fallback.
 * Abstracts Android ICU IslamicCalendar from JVM HijrahDate so local JUnit tests run cleanly
 * without Robolectric while matching production behavior on Android 7.0+ (API 24+).
 */
public interface HijriDateProvider {

    String[] HIJRI_MONTHS_AR = new String[] {
        "محرم",
        "صفر",
        "ربيع الأول",
        "ربيع الآخر",
        "جمادى الأولى",
        "جمادى الآخرة",
        "رجب",
        "شعبان",
        "رمضان",
        "شوال",
        "ذو القعدة",
        "ذو الحجة"
    };

    final class HijriDate {
        public final int day;
        public final int month; // 1..12
        public final int year;
        public final String monthNameAr;

        public HijriDate(int day, int month, int year, String monthNameAr) {
            this.day = day;
            this.month = month;
            this.year = year;
            this.monthNameAr = monthNameAr != null && !monthNameAr.isEmpty()
                ? monthNameAr
                : monthNameForIndex(month);
        }
    }

    HijriDate getHijriDate(int gregorianYear, int gregorianMonth, int gregorianDay);

    static String monthNameForIndex(int oneBasedMonth) {
        int idx = ((oneBasedMonth - 1) % 12 + 12) % 12;
        return HIJRI_MONTHS_AR[idx];
    }

    static HijriDateProvider androidIcuProvider() {
        return (gregorianYear, gregorianMonth, gregorianDay) -> {
            try {
                long middayUtcMs = LocalDate.of(gregorianYear, gregorianMonth, gregorianDay)
                    .atTime(10, 0)
                    .toInstant(ZoneOffset.UTC)
                    .toEpochMilli();
                IslamicCalendar cal = new IslamicCalendar(TimeZone.getTimeZone(LibyaPrayerCalculator.TIMEZONE_ID));
                cal.setCalculationType(IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
                cal.setTimeInMillis(middayUtcMs);

                int day = cal.get(IslamicCalendar.DAY_OF_MONTH);
                int month = cal.get(IslamicCalendar.MONTH) + 1;
                int year = cal.get(IslamicCalendar.YEAR);
                if (day >= 1 && day <= 30 && month >= 1 && month <= 12 && year >= 1300) {
                    return new HijriDate(day, month, year, monthNameForIndex(month));
                }
            } catch (Throwable ignored) {
                // Fall back to deterministic Kuwaiti tabular algorithm below
            }
            return LibyaPrayerCalculator.gregorianToTabularHijri(gregorianYear, gregorianMonth, gregorianDay);
        };
    }

    static HijriDateProvider jvmHijrahProvider() {
        return (gregorianYear, gregorianMonth, gregorianDay) -> {
            try {
                LocalDate gDate = LocalDate.of(gregorianYear, gregorianMonth, gregorianDay);
                HijrahDate hDate = HijrahDate.from(gDate);
                int day = hDate.get(ChronoField.DAY_OF_MONTH);
                int month = hDate.get(ChronoField.MONTH_OF_YEAR);
                int year = hDate.get(ChronoField.YEAR);
                if (day >= 1 && day <= 30 && month >= 1 && month <= 12 && year >= 1300) {
                    return new HijriDate(day, month, year, monthNameForIndex(month));
                }
            } catch (Throwable ignored) {
                // Fall back to deterministic Kuwaiti tabular algorithm below
            }
            return LibyaPrayerCalculator.gregorianToTabularHijri(gregorianYear, gregorianMonth, gregorianDay);
        };
    }
}
