import fs from 'node:fs';
import path from 'node:path';
import {
  calculateLibyaDuhaSchedule,
  calculateLibyaPrayersBreakdownForDate,
  calculateLibyaQiyamSchedule,
  formatMinutesTo12h,
  getLibyaWhiteDaysInfo,
  LIBYA_AWQAF_CONFIG,
  minutesToHHMM,
  type PrayerId,
} from '../src/utils/libyaTime';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const REPORT_PATH = path.join(ROOT_DIR, 'reports', 'libya-prayers-audit-report.md');
const GOLDEN_PATH = path.join(ROOT_DIR, 'tests', 'fixtures', 'libya-prayers-golden.json');

const REPRESENTATIVE_CITIES = ['tripoli', 'benghazi', 'sebha', 'ghadames'] as const;

const SEASON_DATES = [
  { key: 'winter', labelAr: 'الشتاء (يناير)', year: 2026, month: 1, day: 15, date: '2026-01-15' },
  { key: 'spring', labelAr: 'الربيع (الاعتدال الربيعي)', year: 2026, month: 3, day: 21, date: '2026-03-21' },
  { key: 'summer', labelAr: 'الصيف (الانقلاب الصيفي)', year: 2026, month: 6, day: 21, date: '2026-06-21' },
  { key: 'autumn', labelAr: 'الخريف (الاعتدال الخريفي)', year: 2026, month: 9, day: 23, date: '2026-09-23' },
] as const;

const HIJRI_SAMPLE_DATES = [
  '2026-01-01',
  '2026-03-02',
  '2026-06-27',
  '2026-12-22',
] as const;

const PRAYER_LABELS: Record<PrayerId, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

function formatOffset(offsetMin: number): string {
  const sign = offsetMin > 0 ? '+' : '';
  return `${sign}${offsetMin} د`;
}

function main() {
  const writeGoldenFlag = process.argv.includes('--write-golden');

  const prayerCases: Array<{
    cityId: string;
    cityName: string;
    lat: number;
    lng: number;
    seasonKey: string;
    seasonLabelAr: string;
    date: string;
    rawMinutesRounded: Record<PrayerId, number>;
    rawHHMM: Record<PrayerId, string>;
    offsetsMinutes: Record<PrayerId, number>;
    finalMinutes: Record<PrayerId, number>;
    finalHHMM: Record<PrayerId, string>;
    zawalMinutesRounded: number;
    zawalHHMM: string;
    duha: {
      startMinutes: number;
      bestMinutes: number;
      endMinutes: number;
      endVsRawZawalMinutes: number;
      startHHMM: string;
      bestHHMM: string;
      endHHMM: string;
      endVsRawZawalHHMM: string;
    };
    qiyamPredawnAt0005: {
      maghribMinutes: number;
      midnightMinutes: number;
      lastThirdStartMinutes: number;
      fajrMinutes: number;
      nightDurationMinutes: number;
      lastThirdHHMM: string;
    };
  }> = [];

  for (const cityId of REPRESENTATIVE_CITIES) {
    for (const season of SEASON_DATES) {
      const breakdown = calculateLibyaPrayersBreakdownForDate(
        cityId,
        season.year,
        season.month,
        season.day
      );
      const middayInstant = new Date(`${season.date}T12:00:00+02:00`);
      const duha = calculateLibyaDuhaSchedule(cityId, middayInstant);
      const predawnInstant = new Date(`${season.date}T00:05:00+02:00`);
      const qiyam = calculateLibyaQiyamSchedule(cityId, predawnInstant);

      const rawHHMM = {
        fajr: minutesToHHMM(breakdown.rawMinutesRounded.fajr),
        sunrise: minutesToHHMM(breakdown.rawMinutesRounded.sunrise),
        dhuhr: minutesToHHMM(breakdown.rawMinutesRounded.dhuhr),
        asr: minutesToHHMM(breakdown.rawMinutesRounded.asr),
        maghrib: minutesToHHMM(breakdown.rawMinutesRounded.maghrib),
        isha: minutesToHHMM(breakdown.rawMinutesRounded.isha),
      };

      const finalHHMM = {
        fajr: minutesToHHMM(breakdown.finalMinutes.fajr),
        sunrise: minutesToHHMM(breakdown.finalMinutes.sunrise),
        dhuhr: minutesToHHMM(breakdown.finalMinutes.dhuhr),
        asr: minutesToHHMM(breakdown.finalMinutes.asr),
        maghrib: minutesToHHMM(breakdown.finalMinutes.maghrib),
        isha: minutesToHHMM(breakdown.finalMinutes.isha),
      };

      prayerCases.push({
        cityId: breakdown.city.id,
        cityName: breakdown.city.name,
        lat: breakdown.city.lat,
        lng: breakdown.city.lng,
        seasonKey: season.key,
        seasonLabelAr: season.labelAr,
        date: season.date,
        rawMinutesRounded: breakdown.rawMinutesRounded,
        rawHHMM,
        offsetsMinutes: breakdown.offsetsMinutes,
        finalMinutes: breakdown.finalMinutes,
        finalHHMM,
        zawalMinutesRounded: breakdown.zawalMinutesRounded,
        zawalHHMM: minutesToHHMM(breakdown.zawalMinutesRounded),
        duha: {
          startMinutes: duha.startMinutes,
          bestMinutes: duha.bestMinutes,
          endMinutes: duha.endMinutes,
          endVsRawZawalMinutes: breakdown.duhaEndVsRawZawalMinutes,
          startHHMM: duha.startHHMM,
          bestHHMM: duha.bestHHMM,
          endHHMM: duha.endHHMM,
          endVsRawZawalHHMM: minutesToHHMM(breakdown.duhaEndVsRawZawalMinutes),
        },
        qiyamPredawnAt0005: {
          maghribMinutes: qiyam.maghribMinutes,
          midnightMinutes: qiyam.midnightMinutes,
          lastThirdStartMinutes: qiyam.lastThirdStartMinutes,
          fajrMinutes: qiyam.fajrMinutes,
          nightDurationMinutes: qiyam.nightDurationMinutes,
          lastThirdHHMM: qiyam.lastThirdHHMM,
        },
      });
    }
  }

  const hijriAndWhiteDaysCases = HIJRI_SAMPLE_DATES.map((dateStr) => {
    const instant = new Date(`${dateStr}T12:00:00+02:00`);
    const info = getLibyaWhiteDaysInfo(instant);
    return {
      date: dateStr,
      hijri: info.todayHijri,
      isTodayWhiteDay: info.isTodayWhiteDay,
      isTodayEveOfWhiteDays: info.isTodayEveOfWhiteDays,
      daysUntilNextWhiteDay: info.daysUntilNextWhiteDay,
      monthNameAr: info.monthNameAr,
      hijriYear: info.hijriYear,
      whiteDaysDateKeys: info.days.map((d) => ({
        hijriDay: d.hijriDay,
        hijriMonth: d.hijriMonth,
        hijriYear: d.hijriYear,
        dateKey: d.dateKey,
      })),
    };
  });

  // Write Golden Fixture if missing or --write-golden explicitly requested
  fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
  const goldenPayload = {
    meta: {
      timezone: LIBYA_AWQAF_CONFIG.timezone,
      utcOffsetHours: LIBYA_AWQAF_CONFIG.utcOffsetHours,
      fajrAngleDeg: LIBYA_AWQAF_CONFIG.fajrAngleDeg,
      ishaAngleDeg: LIBYA_AWQAF_CONFIG.ishaAngleDeg,
      sunriseSunsetAngleDeg: LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg,
      asrShadowFactor: LIBYA_AWQAF_CONFIG.asrShadowFactor,
      duhaAfterSunriseMinutes: LIBYA_AWQAF_CONFIG.duhaAfterSunriseMinutes,
      duhaBeforeDhuhrMinutes: LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes,
      offsetsMinutes: LIBYA_AWQAF_CONFIG.offsetsMinutes,
    },
    prayerCases,
    hijriAndWhiteDaysCases,
  };

  if (writeGoldenFlag || !fs.existsSync(GOLDEN_PATH)) {
    fs.writeFileSync(GOLDEN_PATH, JSON.stringify(goldenPayload, null, 2) + '\n', 'utf8');
  }

  // Generate Human-Readable Arabic Markdown Report for Astronomical Specialist
  const lines: string[] = [];
  lines.push('# تقرير مطابقة مواقيت الصلاة والتقويم التعبدي — للمختص الفلكي');
  lines.push('');
  lines.push(`- **التطبيق:** أذكار الأوابين (\`com.azkar.alawabin\` — \`v1.1.0-rc\`)`);
  lines.push(`- **المنطقة الزمنية:** \`${LIBYA_AWQAF_CONFIG.timezone}\` (\`UTC+${LIBYA_AWQAF_CONFIG.utcOffsetHours}\` طوال العام)`);
  lines.push(`- **زوايا الحساب:** الفجر \`${LIBYA_AWQAF_CONFIG.fajrAngleDeg}°\` · العشاء \`${LIBYA_AWQAF_CONFIG.ishaAngleDeg}°\` · الأفق (الشروق/الغروب) \`${LIBYA_AWQAF_CONFIG.sunriseSunsetAngleDeg}°\` · العصر: ظل المثل (\`${LIBYA_AWQAF_CONFIG.asrShadowFactor}\`)`);
  lines.push('');
  lines.push('## 1. ثوابت دقائق الاحتياط المعتمدة حالياً (`LIBYA_AWQAF_CONFIG.offsetsMinutes`)');
  lines.push('');
  lines.push('| الصلاة | دقيقة الاحتياط | الملاحظة |');
  lines.push('|:---|:---:|:---|');
  for (const pid of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
    lines.push(
      `| ${PRAYER_LABELS[pid]} | ${formatOffset(LIBYA_AWQAF_CONFIG.offsetsMinutes[pid])} | تُضاف على الوقت الفلكي الخام وتُقرّب لأقرب دقيقة |`
    );
  }
  lines.push('');
  lines.push('## 2. ملاحظتان فلكيتان/شرعيتان مهمتان للمراجعة');
  lines.push('');
  lines.push('1. **نهاية وقت صلاة الضحى (مقارنة الزوال الفلكي vs الظهر المعدّل):**');
  lines.push(`   - يحسب التطبيق حالياً نهاية وقت الضحى بـ **\`الظهر النهائي المعدّل - ${LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes} دقائق\`** (أي قبل أذان الظهر الظاهر في التطبيق بـ 10 دقائق، أي عملياً \`الزوال الفلكي ${formatOffset(LIBYA_AWQAF_CONFIG.offsetsMinutes.dhuhr - LIBYA_AWQAF_CONFIG.duhaBeforeDhuhrMinutes)}\`).`);
  lines.push('   - يظهر في الجداول أدناه **كلا العمودين** للمراجعة: نهاية الضحى وفق الظهر المعدّل (`-10 د`)، ونهاية الضحى وفق الزوال الفلكي الخام (`-10 د`) ليبتّ المختص الفلكي/الشرعي في المعتمد الرسمي.');
  lines.push('2. **آلية تبديل اليوم الهجري في التقويم والأيام البيض:**');
  lines.push('   - يعتمد التطبيق حالياً تقويم **أم القرى (`islamic-umalqura`)** مرتبطاً بتبديل اليوم المدني عند **منتصف الليل (`00:00`) بتوقيت ليبيا (`Africa/Tripoli`)** لأغراض العدّ التنازلي والتنبيهات اليومية، لا عند غروب الشمس الشرعي.');
  lines.push('');
  lines.push('## 3. جداول المطابقة للمدن الليبية الأربع عبر الفصول الأربعة (2026)');
  lines.push('');

  for (const cityId of REPRESENTATIVE_CITIES) {
    const cityCases = prayerCases.filter((c) => c.cityId === cityId);
    const first = cityCases[0];
    lines.push(`### ${first.cityName} (\`${first.lat.toFixed(4)}° N, ${first.lng.toFixed(4)}° E\`)`);
    lines.push('');
    lines.push('| الفصل / التاريخ | الصلاة | الوقت الفلكي الخام | الاحتياط | الوقت النهائي (24س) | الوقت النهائي (12س) |');
    lines.push('|:---|:---|:---:|:---:|:---:|:---:|');

    for (const c of cityCases) {
      for (const pid of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
        lines.push(
          `| ${c.seasonLabelAr} (\`${c.date}\`) | ${PRAYER_LABELS[pid]} | ${c.rawHHMM[pid]} | ${formatOffset(c.offsetsMinutes[pid])} | **${c.finalHHMM[pid]}** | ${formatMinutesTo12h(c.finalMinutes[pid])} |`
        );
      }
    }

    lines.push('');
    lines.push(`#### صلاة الضحى وقيام الليل (الساعة \`00:05\` فجراً) — ${first.cityName}`);
    lines.push('');
    lines.push('| الفصل / التاريخ | بداية الضحى | أفضل الضحى | نهاية الضحى (ظهر معدّل - 10د) | الزوال الفلكي الخام | نهاية الضحى (زوال خام - 10د) | منتصف الليل | بداية الثلث الأخير |');
    lines.push('|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|');
    for (const c of cityCases) {
      lines.push(
        `| ${c.seasonLabelAr} (\`${c.date}\`) | ${c.duha.startHHMM} | ${c.duha.bestHHMM} | **${c.duha.endHHMM}** | ${c.zawalHHMM} | ${c.duha.endVsRawZawalHHMM} | ${minutesToHHMM(c.qiyamPredawnAt0005.midnightMinutes)} | ${c.qiyamPredawnAt0005.lastThirdHHMM} |`
      );
    }
    lines.push('');
  }

  lines.push('## 4. عيّنة التقويم الهجري (أم القرى) والأيام البيض بتوقيت ليبيا (تبديل عند `00:00`)');
  lines.push('');
  lines.push('| التاريخ الميلادي | التاريخ الهجري (أم القرى) | الشهر الهجري | أيام 13، 14، 15 الميلادية الموافقة |');
  lines.push('|:---|:---:|:---|:---|');
  for (const h of hijriAndWhiteDaysCases) {
    const wdText = h.whiteDaysDateKeys
      .map((w) => `${w.hijriDay} (${w.dateKey})`)
      .join(' · ');
    lines.push(
      `| \`${h.date}\` | ${h.hijri.day}/${h.hijri.month}/${h.hijri.year} هـ | ${h.hijri.monthNameAr} | ${wdText} |`
    );
  }
  lines.push('');

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');

  console.log(`Generated ${path.relative(ROOT_DIR, REPORT_PATH)} (${prayerCases.length} prayer cases).`);
  console.log(
    `Golden fixture ${fs.existsSync(GOLDEN_PATH) ? 'ready' : 'missing'} at ${path.relative(ROOT_DIR, GOLDEN_PATH)}.`
  );
}

main();
