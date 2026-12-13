import { describe, expect, it } from 'vitest';
import goldenFixture from '../../../tests/fixtures/libya-prayers-golden.json';
import {
  calculateLibyaDailyPrayers,
  calculateLibyaDuhaSchedule,
  calculateLibyaPrayersBreakdownForDate,
  calculateLibyaQiyamSchedule,
  calculateQiblaDirection,
  formatMinutesTo12h,
  getLibyaHijriParts,
  getLibyaWhiteDaysInfo,
  gregorianToTabularHijri,
  LIBYA_AWQAF_CONFIG,
  LIBYAN_CITIES,
  minutesToHHMM,
  type PrayerId,
} from '../libyaTime';

describe('libyaTime — Libya Awqaf prayer times, Duha, Qiyam, Hijri, White Days & Qibla', () => {
  it('contains 77 unique Libyan cities within Libyan geographic bounds', () => {
    expect(LIBYAN_CITIES).toHaveLength(77);
    const ids = new Set(LIBYAN_CITIES.map((c) => c.id));
    expect(ids.size).toBe(77);

    for (const requiredId of ['tripoli', 'benghazi', 'sebha', 'ghadames']) {
      expect(ids.has(requiredId)).toBe(true);
    }

    for (const city of LIBYAN_CITIES) {
      expect(city.name.trim().length).toBeGreaterThan(0);
      expect(city.lat).toBeGreaterThanOrEqual(19);
      expect(city.lat).toBeLessThanOrEqual(34);
      expect(city.lng).toBeGreaterThanOrEqual(9);
      expect(city.lng).toBeLessThanOrEqual(26);
    }
  });

  it('preserves LIBYA_AWQAF_CONFIG parameters and offsets pending specialist review', () => {
    expect(LIBYA_AWQAF_CONFIG.timezone).toBe('Africa/Tripoli');
    expect(LIBYA_AWQAF_CONFIG.utcOffsetHours).toBe(2);
    expect(LIBYA_AWQAF_CONFIG.fajrAngleDeg).toBe(19.5);
    expect(LIBYA_AWQAF_CONFIG.ishaAngleDeg).toBe(17.5);
    expect(LIBYA_AWQAF_CONFIG.asrShadowFactor).toBe(1);
    expect(LIBYA_AWQAF_CONFIG.offsetsMinutes).toEqual({
      fajr: 4.5,
      sunrise: -1,
      dhuhr: 3.5,
      asr: -0.5,
      maghrib: 3.5,
      isha: 4,
    });
    expect(goldenFixture.meta).toEqual({
      timezone: LIBYA_AWQAF_CONFIG.timezone,
      utcOffsetHours: LIBYA_AWQAF_CONFIG.utcOffsetHours,
      fajrAngleDeg: LIBYA_AWQAF_CONFIG.fajrAngleDeg,
      ishaAngleDeg: LIBYA_AWQAF_CONFIG.ishaAngleDeg,
      sunriseSunsetAngleDeg: LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg,
      asrShadowFactor: LIBYA_AWQAF_CONFIG.asrShadowFactor,
      duhaAfterSunriseMinutes: LIBYA_AWQAF_CONFIG.duhaAfterSunriseMinutes,
      duhaBeforeDhuhrMinutes: LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes,
      offsetsMinutes: LIBYA_AWQAF_CONFIG.offsetsMinutes,
    });
  });

  it('matches Golden JSON Fixture 100% across Tripoli, Benghazi, Sebha & Ghadames in all 4 seasons', () => {
    expect(goldenFixture.prayerCases).toHaveLength(16);

    for (const c of goldenFixture.prayerCases) {
      const [yearStr, monthStr, dayStr] = c.date.split('-');
      const breakdown = calculateLibyaPrayersBreakdownForDate(
        c.cityId,
        Number(yearStr),
        Number(monthStr),
        Number(dayStr)
      );

      expect(breakdown.city.id).toBe(c.cityId);
      expect(breakdown.rawMinutesRounded).toEqual(c.rawMinutesRounded);
      expect(breakdown.offsetsMinutes).toEqual(c.offsetsMinutes);
      expect(breakdown.finalMinutes).toEqual(c.finalMinutes);
      expect(breakdown.zawalMinutesRounded).toBe(c.zawalMinutesRounded);
      expect(breakdown.duhaEndVsRawZawalMinutes).toBe(c.duha.endVsRawZawalMinutes);

      // Daily schedule & HH:MM formatting
      const middayInstant = new Date(`${c.date}T12:00:00+02:00`);
      const daily = calculateLibyaDailyPrayers(c.cityId, middayInstant);
      expect(daily.city.id).toBe(c.cityId);
      expect(daily.prayers).toHaveLength(6);

      const orderedIds: PrayerId[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
      expect(daily.prayers.map((p) => p.id)).toEqual(orderedIds);
      for (const p of daily.prayers) {
        expect(p.time12h).toBe(formatMinutesTo12h(c.finalMinutes[p.id]));
        expect(minutesToHHMM(breakdown.finalMinutes[p.id])).toBe(c.finalHHMM[p.id]);
      }

      // Duha schedule
      const duha = calculateLibyaDuhaSchedule(c.cityId, middayInstant);
      expect(duha.startMinutes).toBe(c.duha.startMinutes);
      expect(duha.bestMinutes).toBe(c.duha.bestMinutes);
      expect(duha.endMinutes).toBe(c.duha.endMinutes);
      expect(duha.startHHMM).toBe(c.duha.startHHMM);
      expect(duha.bestHHMM).toBe(c.duha.bestHHMM);
      expect(duha.endHHMM).toBe(c.duha.endHHMM);

      // Qiyam predawn schedule (00:05 Africa/Tripoli)
      const predawnInstant = new Date(`${c.date}T00:05:00+02:00`);
      const qiyam = calculateLibyaQiyamSchedule(c.cityId, predawnInstant);
      expect(qiyam.maghribMinutes).toBe(c.qiyamPredawnAt0005.maghribMinutes);
      expect(qiyam.midnightMinutes).toBe(c.qiyamPredawnAt0005.midnightMinutes);
      expect(qiyam.lastThirdStartMinutes).toBe(c.qiyamPredawnAt0005.lastThirdStartMinutes);
      expect(qiyam.fajrMinutes).toBe(c.qiyamPredawnAt0005.fajrMinutes);
      expect(qiyam.nightDurationMinutes).toBe(c.qiyamPredawnAt0005.nightDurationMinutes);
      expect(qiyam.lastThirdHHMM).toBe(c.qiyamPredawnAt0005.lastThirdHHMM);
    }
  });

  it('matches Golden JSON Fixture for Hijri dates and White Days', () => {
    expect(goldenFixture.hijriAndWhiteDaysCases).toHaveLength(4);

    for (const hCase of goldenFixture.hijriAndWhiteDaysCases) {
      const info = getLibyaWhiteDaysInfo(new Date(`${hCase.date}T12:00:00+02:00`));
      expect(info.todayHijri).toEqual(hCase.hijri);
      expect(info.isTodayWhiteDay).toBe(hCase.isTodayWhiteDay);
      expect(info.isTodayEveOfWhiteDays).toBe(hCase.isTodayEveOfWhiteDays);
      expect(info.daysUntilNextWhiteDay).toBe(hCase.daysUntilNextWhiteDay);
      expect(info.monthNameAr).toBe(hCase.monthNameAr);
      expect(info.hijriYear).toBe(hCase.hijriYear);
      expect(
        info.days.map((dayEntry) => ({
          hijriDay: dayEntry.hijriDay,
          hijriMonth: dayEntry.hijriMonth,
          hijriYear: dayEntry.hijriYear,
          dateKey: dayEntry.dateKey,
        }))
      ).toEqual(hCase.whiteDaysDateKeys);
    }
  });

  it('satisfies astronomical ordering, East-West longitude solar shift, and seasonal shifts', () => {
    const seasonDates: Array<[number, number, number]> = [
      [2026, 1, 15],
      [2026, 3, 21],
      [2026, 6, 21],
      [2026, 9, 23],
    ];

    for (const [y, m, d] of seasonDates) {
      const benghazi = calculateLibyaPrayersBreakdownForDate('benghazi', y, m, d);
      const tripoli = calculateLibyaPrayersBreakdownForDate('tripoli', y, m, d);
      const ghadames = calculateLibyaPrayersBreakdownForDate('ghadames', y, m, d);

      for (const b of [benghazi, tripoli, ghadames]) {
        const f = b.finalMinutes;
        expect(f.fajr).toBeLessThan(f.sunrise);
        expect(f.sunrise).toBeLessThan(f.dhuhr);
        expect(f.dhuhr).toBeLessThan(f.asr);
        expect(f.asr).toBeLessThan(f.maghrib);
        expect(f.maghrib).toBeLessThan(f.isha);
      }

      // East to West: Benghazi solar noon occurs before Tripoli, which occurs before Ghadames
      expect(benghazi.rawMinutesRounded.dhuhr).toBeLessThan(tripoli.rawMinutesRounded.dhuhr);
      expect(tripoli.rawMinutesRounded.dhuhr).toBeLessThan(ghadames.rawMinutesRounded.dhuhr);
    }

    // Seasonal daylight span in Tripoli: longer summer day -> earlier Fajr, later Maghrib
    const winterTripoli = calculateLibyaPrayersBreakdownForDate('tripoli', 2026, 1, 15).finalMinutes;
    const summerTripoli = calculateLibyaPrayersBreakdownForDate('tripoli', 2026, 6, 21).finalMinutes;
    expect(summerTripoli.fajr).toBeLessThan(winterTripoli.fajr);
    expect(summerTripoli.maghrib).toBeGreaterThan(winterTripoli.maghrib);

    // Late-night next prayer wraps to tomorrow's Fajr
    const lateNight = calculateLibyaDailyPrayers('tripoli', new Date('2026-06-21T23:30:00+02:00'));
    expect(lateNight.nextPrayerIsTomorrow).toBe(true);
    expect(lateNight.nextPrayer.id).toBe('fajr');
  });

  it('computes deterministic tabular Hijri fallback and handles invalid dates and midnight rollovers', () => {
    const hSample = gregorianToTabularHijri(2026, 12, 13);
    expect(hSample.year).toBe(1448);
    expect(hSample.month).toBeGreaterThanOrEqual(1);
    expect(hSample.month).toBeLessThanOrEqual(12);
    expect(hSample.day).toBeGreaterThanOrEqual(1);
    expect(hSample.day).toBeLessThanOrEqual(30);
    expect(hSample.monthNameAr.length).toBeGreaterThan(0);

    // Consecutive Gregorian days across leap day advance cleanly
    const leapDay = gregorianToTabularHijri(2024, 2, 29);
    const nextDay = gregorianToTabularHijri(2024, 3, 1);
    expect(nextDay.day === leapDay.day + 1 || (nextDay.day === 1 && nextDay.month !== leapDay.month)).toBe(true);

    // Invalid Date never throws or returns NaN
    const invalidHijri = getLibyaHijriParts(new Date('invalid-date'));
    expect(Number.isFinite(invalidHijri.day)).toBe(true);
    expect(Number.isFinite(invalidHijri.month)).toBe(true);
    expect(Number.isFinite(invalidHijri.year)).toBe(true);

    // Midnight (00:00 Africa/Tripoli) boundary transitions White Days cleanly
    const beforeMidnight = getLibyaWhiteDaysInfo(new Date('2026-03-01T23:59:00+02:00'));
    const afterMidnight = getLibyaWhiteDaysInfo(new Date('2026-03-02T00:01:00+02:00'));
    expect(beforeMidnight.todayHijri.day).toBe(12);
    expect(beforeMidnight.isTodayEveOfWhiteDays).toBe(true);
    expect(beforeMidnight.isTodayWhiteDay).toBe(false);
    expect(afterMidnight.todayHijri.day).toBe(13);
    expect(afterMidnight.isTodayWhiteDay).toBe(true);
  });

  it('computes Qibla bearings accurately and handles Kaaba-exact and antipodal bounds', () => {
    for (const id of ['tripoli', 'benghazi', 'sebha', 'ghadames']) {
      const city = LIBYAN_CITIES.find((c) => c.id === id)!;
      const qibla = calculateQiblaDirection(city.lat, city.lng);
      expect(qibla.isAtKaaba).toBe(false);
      expect(qibla.bearingDegrees).toBeGreaterThan(95);
      expect(qibla.bearingDegrees).toBeLessThan(140);
      expect(qibla.distanceKm).toBeGreaterThan(1900);
      expect(qibla.distanceKm).toBeLessThan(3400);
    }

    // Directly at the Holy Kaaba
    const atKaaba = calculateQiblaDirection(21.422487, 39.826206);
    expect(atKaaba).toEqual({
      bearingDegrees: 0,
      distanceKm: 0,
      cardinalAr: 'أنت عند الكعبة المشرفة',
      isAtKaaba: true,
    });

    // Antipodal coordinates must stay finite without Math.sqrt(negative) NaN
    const antipode = calculateQiblaDirection(-21.422487, -140.173794);
    expect(Number.isFinite(antipode.distanceKm)).toBe(true);
    expect(antipode.distanceKm).toBeGreaterThan(19900);
    expect(antipode.distanceKm).toBeLessThanOrEqual(20020);
    expect(antipode.bearingDegrees).toBeGreaterThanOrEqual(0);
    expect(antipode.bearingDegrees).toBeLessThan(360);
  });
});
