package com.azkar.alawabin;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import com.azkar.alawabin.notifications.HijriDateProvider;
import com.azkar.alawabin.notifications.HijriDateProvider.HijriDate;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.CityMeta;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.PrayerBreakdown;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.PrayerId;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.QiyamResult;
import com.azkar.alawabin.notifications.LibyaPrayerCalculator.WhiteDaysResult;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

/**
 * Shared Golden JSON Fixture parity test verifying that Java LibyaPrayerCalculator
 * produces 100% minute-by-minute parity with TypeScript libyaTime.ts across Tripoli,
 * Benghazi, Sebha, and Ghadames in all 4 seasons + Hijri Umm al-Qura White Days.
 */
public class LibyaPrayerCalculatorTest {

    private static JSONObject loadGoldenFixture() throws Exception {
        File[] candidates = new File[] {
            new File("../../tests/fixtures/libya-prayers-golden.json"),
            new File("../tests/fixtures/libya-prayers-golden.json"),
            new File("tests/fixtures/libya-prayers-golden.json")
        };
        File found = null;
        for (File candidate : candidates) {
            if (candidate.isFile()) {
                found = candidate;
                break;
            }
        }
        assertNotNull("Golden fixture tests/fixtures/libya-prayers-golden.json not found", found);
        String raw = new String(Files.readAllBytes(found.toPath()), StandardCharsets.UTF_8);
        return new JSONObject(raw);
    }

    @Test
    public void awqafConfigConstantsMatchGoldenMeta() throws Exception {
        JSONObject root = loadGoldenFixture();
        JSONObject meta = root.getJSONObject("meta");

        assertEquals(LibyaPrayerCalculator.TIMEZONE_ID, meta.getString("timezone"));
        assertEquals(LibyaPrayerCalculator.UTC_OFFSET_HOURS, meta.getInt("utcOffsetHours"));
        assertEquals(LibyaPrayerCalculator.FAJR_ANGLE_DEG, meta.getDouble("fajrAngleDeg"), 1e-6);
        assertEquals(LibyaPrayerCalculator.ISHA_ANGLE_DEG, meta.getDouble("ishaAngleDeg"), 1e-6);
        assertEquals(LibyaPrayerCalculator.SUNRISE_SUNSET_ANGLE_DEG, meta.getDouble("sunriseSunsetAngleDeg"), 1e-6);
        assertEquals(LibyaPrayerCalculator.ASR_SHADOW_FACTOR, meta.getDouble("asrShadowFactor"), 1e-6);
        assertEquals(LibyaPrayerCalculator.DUHA_AFTER_SUNRISE_MINUTES, meta.getInt("duhaAfterSunriseMinutes"));
        assertEquals(LibyaPrayerCalculator.DUHA_BEFORE_DHUHR_MINUTES, meta.getInt("duhaBeforeDhuhrMinutes"));

        JSONObject offsets = meta.getJSONObject("offsetsMinutes");
        assertEquals(LibyaPrayerCalculator.OFFSET_FAJR, offsets.getDouble("fajr"), 1e-6);
        assertEquals(LibyaPrayerCalculator.OFFSET_SUNRISE, offsets.getDouble("sunrise"), 1e-6);
        assertEquals(LibyaPrayerCalculator.OFFSET_DHUHR, offsets.getDouble("dhuhr"), 1e-6);
        assertEquals(LibyaPrayerCalculator.OFFSET_ASR, offsets.getDouble("asr"), 1e-6);
        assertEquals(LibyaPrayerCalculator.OFFSET_MAGHRIB, offsets.getDouble("maghrib"), 1e-6);
        assertEquals(LibyaPrayerCalculator.OFFSET_ISHA, offsets.getDouble("isha"), 1e-6);
    }

    @Test
    public void prayerDuhaAndQiyamMatchGoldenFixtureMinuteByMinute() throws Exception {
        JSONObject root = loadGoldenFixture();
        JSONArray prayerCases = root.getJSONArray("prayerCases");
        assertEquals(16, prayerCases.length());

        for (int i = 0; i < prayerCases.length(); i++) {
            JSONObject c = prayerCases.getJSONObject(i);
            String cityId = c.getString("cityId");
            String cityName = c.getString("cityName");
            double lat = c.getDouble("lat");
            double lng = c.getDouble("lng");
            String dateStr = c.getString("date");
            String[] ymd = dateStr.split("-");
            int year = Integer.parseInt(ymd[0]);
            int month = Integer.parseInt(ymd[1]);
            int day = Integer.parseInt(ymd[2]);

            String label = cityId + " @ " + dateStr;
            CityMeta city = new CityMeta(cityId, cityName, lat, lng);
            PrayerBreakdown breakdown = LibyaPrayerCalculator.calculatePrayersBreakdownForDate(city, year, month, day);

            JSONObject expectedRaw = c.getJSONObject("rawMinutesRounded");
            JSONObject expectedRawHHMM = c.getJSONObject("rawHHMM");
            JSONObject expectedFinal = c.getJSONObject("finalMinutes");
            JSONObject expectedFinalHHMM = c.getJSONObject("finalHHMM");

            for (PrayerId pid : PrayerId.values()) {
                int rawMin = breakdown.rawMinutesRounded.get(pid);
                int finalMin = breakdown.finalMinutes.get(pid);
                assertEquals(label + " raw " + pid.key, expectedRaw.getInt(pid.key), rawMin);
                assertEquals(label + " rawHHMM " + pid.key, expectedRawHHMM.getString(pid.key), LibyaPrayerCalculator.minutesToHHMM(rawMin));
                assertEquals(label + " final " + pid.key, expectedFinal.getInt(pid.key), finalMin);
                assertEquals(label + " finalHHMM " + pid.key, expectedFinalHHMM.getString(pid.key), LibyaPrayerCalculator.minutesToHHMM(finalMin));
            }

            assertEquals(label + " zawal", c.getInt("zawalMinutesRounded"), breakdown.zawalMinutesRounded);

            JSONObject expectedDuha = c.getJSONObject("duha");
            assertEquals(label + " duha start", expectedDuha.getInt("startMinutes"), breakdown.duhaStartMinutes);
            assertEquals(label + " duha best", expectedDuha.getInt("bestMinutes"), breakdown.duhaBestMinutes);
            assertEquals(label + " duha end", expectedDuha.getInt("endMinutes"), breakdown.duhaEndAdjustedMinutes);
            assertEquals(label + " duha endVsZawal", expectedDuha.getInt("endVsRawZawalMinutes"), breakdown.duhaEndVsRawZawalMinutes);

            JSONObject expectedQiyam = c.getJSONObject("qiyamPredawnAt0005");
            QiyamResult qiyam = LibyaPrayerCalculator.calculateQiyamForPredawn(city, year, month, day);
            assertEquals(label + " qiyam maghrib", expectedQiyam.getInt("maghribMinutes"), qiyam.maghribMinutes);
            assertEquals(label + " qiyam midnight", expectedQiyam.getInt("midnightMinutes"), qiyam.midnightMinutes);
            assertEquals(label + " qiyam lastThird", expectedQiyam.getInt("lastThirdStartMinutes"), qiyam.lastThirdStartMinutes);
            assertEquals(label + " qiyam fajr", expectedQiyam.getInt("fajrMinutes"), qiyam.fajrMinutes);
            assertEquals(label + " qiyam duration", expectedQiyam.getInt("nightDurationMinutes"), qiyam.nightDurationMinutes);
            assertEquals(label + " qiyam HHMM", expectedQiyam.getString("lastThirdHHMM"), qiyam.lastThirdHHMM);
        }
    }

    @Test
    public void hijriAndWhiteDaysMatchGoldenFixture() throws Exception {
        JSONObject root = loadGoldenFixture();
        JSONArray hijriCases = root.getJSONArray("hijriAndWhiteDaysCases");
        assertEquals(4, hijriCases.length());

        HijriDateProvider jvmProvider = HijriDateProvider.jvmHijrahProvider();
        for (int i = 0; i < hijriCases.length(); i++) {
            JSONObject hCase = hijriCases.getJSONObject(i);
            String dateStr = hCase.getString("date");
            String[] ymd = dateStr.split("-");
            int year = Integer.parseInt(ymd[0]);
            int month = Integer.parseInt(ymd[1]);
            int day = Integer.parseInt(ymd[2]);

            WhiteDaysResult actual = LibyaPrayerCalculator.getWhiteDaysInfo(year, month, day, jvmProvider);
            JSONObject expectedHijri = hCase.getJSONObject("hijri");

            assertEquals(dateStr + " hijri day", expectedHijri.getInt("day"), actual.todayHijri.day);
            assertEquals(dateStr + " hijri month", expectedHijri.getInt("month"), actual.todayHijri.month);
            assertEquals(dateStr + " hijri year", expectedHijri.getInt("year"), actual.todayHijri.year);
            assertEquals(dateStr + " hijri monthName", expectedHijri.getString("monthNameAr"), actual.todayHijri.monthNameAr);
            assertEquals(dateStr + " isTodayWhiteDay", hCase.getBoolean("isTodayWhiteDay"), actual.isTodayWhiteDay);
            assertEquals(dateStr + " isTodayEve", hCase.getBoolean("isTodayEveOfWhiteDays"), actual.isTodayEveOfWhiteDays);
            assertEquals(dateStr + " daysUntilNext", hCase.getInt("daysUntilNextWhiteDay"), actual.daysUntilNextWhiteDay);

            JSONArray expectedDays = hCase.getJSONArray("whiteDaysDateKeys");
            List<LibyaPrayerCalculator.WhiteDayEntry> actualDays = actual.days;
            assertEquals(expectedDays.length(), actualDays.size());
            for (int j = 0; j < expectedDays.length(); j++) {
                JSONObject expEntry = expectedDays.getJSONObject(j);
                LibyaPrayerCalculator.WhiteDayEntry actEntry = actualDays.get(j);
                assertEquals(expEntry.getInt("hijriDay"), actEntry.hijriDay);
                assertEquals(expEntry.getInt("hijriMonth"), actEntry.hijriMonth);
                assertEquals(expEntry.getInt("hijriYear"), actEntry.hijriYear);
                assertEquals(expEntry.getString("dateKey"), actEntry.dateKey);
            }
        }
    }

    @Test
    public void tabularHijriFallbackProducesValidConsistentDates() {
        HijriDate sample = LibyaPrayerCalculator.gregorianToTabularHijri(2026, 12, 13);
        assertEquals(1448, sample.year);
        assertTrue(sample.month >= 1 && sample.month <= 12);
        assertTrue(sample.day >= 1 && sample.day <= 30);

        HijriDate leap = LibyaPrayerCalculator.gregorianToTabularHijri(2024, 2, 29);
        assertTrue(leap.day >= 1 && leap.day <= 30);
        assertTrue(leap.month >= 1 && leap.month <= 12);
    }
}
