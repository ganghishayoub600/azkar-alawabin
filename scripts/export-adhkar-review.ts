import fs from 'node:fs';
import path from 'node:path';
import { HISN_CATEGORIES } from '../src/data/azkarData';
import {
  ALARM_SACRED_QUOTES,
  classifyDhikrSharia,
} from '../src/data/shariaMetadata';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const MD_PATH = path.join(ROOT_DIR, 'reports', 'adhkar-sharia-review.md');
const CSV_PATH = path.join(ROOT_DIR, 'reports', 'adhkar-sharia-review.csv');

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeMdCell(val: string | number): string {
  return String(val ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function main() {
  let totalChapters = 0;
  let totalItems = 0;
  let ungradedCount = 0;
  let secondarySourceCount = 0;
  let instructionalProseCount = 0;
  const gradeBreakdown = new Map<string, number>();

  const mdRows: string[] = [];
  const csvRows: string[] = [];

  csvRows.push(
    [
      'الرقم',
      'النوع',
      'المعرّف',
      'التصنيف',
      'الباب_أو_التنبيه',
      'النص',
      'الفضل',
      'التكرار',
      'المصدر',
      'الدرجة_الصريحة',
      'ملاحظة_للمراجع',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  let rowNum = 0;

  for (const cat of HISN_CATEGORIES) {
    for (const ch of cat.chapters) {
      totalChapters += 1;
      for (const item of ch.items) {
        totalItems += 1;
        rowNum += 1;

        const sharia = classifyDhikrSharia(item);
        const gradeLabel = sharia.explicitGrade ?? 'غير محددة صراحةً';
        gradeBreakdown.set(gradeLabel, (gradeBreakdown.get(gradeLabel) ?? 0) + 1);

        if (sharia.explicitGrade === null) ungradedCount += 1;
        if (sharia.isSecondarySource) secondarySourceCount += 1;
        if (sharia.hasInstructionalProse) instructionalProseCount += 1;

        const noteText =
          sharia.reviewerNotes.length > 0 ? sharia.reviewerNotes.join('؛ ') : '—';
        const virtueText = item.virtue?.trim() || '—';

        mdRows.push(
          `| ${rowNum} | \`${item.id}\` | ${escapeMdCell(cat.title)} | ${escapeMdCell(ch.title)} | ${escapeMdCell(item.text)} | ${escapeMdCell(virtueText)} | ${item.count} | ${escapeMdCell(item.source)} | ${escapeMdCell(gradeLabel)} | ${escapeMdCell(noteText)} |`
        );

        csvRows.push(
          [
            rowNum,
            'ذكر',
            item.id,
            cat.title,
            ch.title,
            item.text,
            virtueText,
            item.count,
            item.source,
            gradeLabel,
            noteText,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    }
  }

  // Also include the 8 AlarmAlertModal sacred quotes for complete Sharia review
  const alarmMdRows: string[] = [];
  ALARM_SACRED_QUOTES.forEach((quote, idx) => {
    rowNum += 1;
    const sharia = classifyDhikrSharia({ text: quote.text, source: quote.source });
    const gradeLabel = sharia.explicitGrade ?? 'غير محددة صراحةً';
    const noteText =
      sharia.reviewerNotes.length > 0 ? sharia.reviewerNotes.join('؛ ') : '—';

    alarmMdRows.push(
      `| ${idx + 1} | \`alarm:${quote.kind}\` | ${escapeMdCell(quote.labelAr)} | ${escapeMdCell(quote.text)} | ${escapeMdCell(quote.source)} | ${escapeMdCell(gradeLabel)} | ${escapeMdCell(noteText)} |`
    );

    csvRows.push(
      [
        rowNum,
        'اقتباس تنبيه',
        `alarm:${quote.kind}`,
        'شاشة التنبيه',
        quote.labelAr,
        quote.text,
        '—',
        1,
        quote.source,
        gradeLabel,
        noteText,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  });

  const mdLines: string[] = [
    '# ملف المراجعة الشرعية الكامل — أذكار الأوابين (`v1.1.0-rc`)',
    '',
    '## ملخص إحصائي',
    '',
    `- **إجمالي التصنيفات:** ${HISN_CATEGORIES.length}`,
    `- **إجمالي الأبواب:** ${totalChapters}`,
    `- **إجمالي الأذكار والأدعية:** ${totalItems}`,
    `- **الاقتباسات الشرعية المدمجة في شاشة التنبيهات:** ${ALARM_SACRED_QUOTES.length}`,
    `- **الأذكار غير محددة الدرجة صراحةً في المصدر:** ${ungradedCount}`,
    `- **الأذكار المعزوة لمصادر ثانوية/مسانيد (خارج الصحيحين):** ${secondarySourceCount}`,
    `- **الأذكار المحتوية على إرشاد/سرد متداخل مع لفظ الذكر:** ${instructionalProseCount}`,
    '',
    '### توزيع الشارات الصريحة المستخرجة من حقل المصدر',
    '',
    '| الدرجة الصريحة | العدد |',
    '|:---|:---:|',
    ...Array.from(gradeBreakdown.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([grade, cnt]) => `| ${grade} | ${cnt} |`),
    '',
    '## أولاً: جدول الأذكار والأدعية الكامل (241 ذكراً عبر 136 باباً)',
    '',
    '| م | المعرّف | التصنيف | الباب | النص المشكول | الفضل | التكرار | المصدر | الدرجة الصريحة | ملاحظة للمراجع |',
    '|:-:|:---|:---|:---|:---|:---|:-:|:---|:---|:---|',
    ...mdRows,
    '',
    '## ثانياً: الاقتباسات الشرعية المدمجة في نافذة التنبيهات (`AlarmAlertModal`)',
    '',
    '| م | المعرّف | موضع التنبيه | النص | المصدر | الدرجة الصريحة | ملاحظة للمراجع |',
    '|:-:|:---|:---|:---|:---|:---|:---|',
    ...alarmMdRows,
    '',
  ];

  fs.mkdirSync(path.dirname(MD_PATH), { recursive: true });
  fs.writeFileSync(MD_PATH, mdLines.join('\n'), 'utf8');
  fs.writeFileSync(CSV_PATH, '\uFEFF' + csvRows.join('\n') + '\n', 'utf8');

  console.log(
    JSON.stringify(
      {
        categories: HISN_CATEGORIES.length,
        chapters: totalChapters,
        items: totalItems,
        alarmQuotes: ALARM_SACRED_QUOTES.length,
        ungradedCount,
        secondarySourceCount,
        instructionalProseCount,
        gradeBreakdown: Object.fromEntries(gradeBreakdown.entries()),
        outputs: [
          path.relative(ROOT_DIR, MD_PATH),
          path.relative(ROOT_DIR, CSV_PATH),
        ],
      },
      null,
      2
    )
  );
}

main();
