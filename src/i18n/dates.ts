import { daysBetween, startOfDay } from '../data/model';
import type { Lang } from './strings';

/**
 * Hand-rolled rather than `Intl` — ICU date data is not guaranteed to be present
 * in every Hermes build, and the design needs Urdu-Indic digits in dates while
 * keeping Latin digits in money.
 */

const WEEKDAYS: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ur: ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'],
};

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ur: [
    'جنوری',
    'فروری',
    'مارچ',
    'اپریل',
    'مئی',
    'جون',
    'جولائی',
    'اگست',
    'ستمبر',
    'اکتوبر',
    'نومبر',
    'دسمبر',
  ],
};

const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** 17 → ۱۷ when the UI is Urdu. Money keeps Latin digits, as in the design. */
export function localDigits(value: string | number, lang: Lang): string {
  const s = String(value);
  if (lang !== 'ur') return s;
  return s.replace(/\d/g, (d) => URDU_DIGITS[Number(d)]);
}

export function weekdayName(ts: number, lang: Lang): string {
  return WEEKDAYS[lang][new Date(ts).getDay()];
}

export function monthName(index: number, lang: Lang): string {
  return MONTHS[lang][((index % 12) + 12) % 12];
}

/** "Fri 17" / "جمعہ ۱۷" */
export function shortDate(ts: number, lang: Lang): string {
  const d = new Date(ts);
  return `${weekdayName(ts, lang)} ${localDigits(d.getDate(), lang)}`;
}

/** "28 Jul" / "۲۸ جولائی" */
export function dayMonth(ts: number, lang: Lang): string {
  const d = new Date(ts);
  return lang === 'ur'
    ? `${localDigits(d.getDate(), lang)} ${monthName(d.getMonth(), lang)}`
    : `${d.getDate()} ${monthName(d.getMonth(), lang)}`;
}

/**
 * The label shown on an order card. Mirrors the design's `dues` map, but derived
 * from a real timestamp: Today / Tomorrow / N days late / Fri 17.
 */
export function dueLabel(
  dueAt: number,
  lang: Lang,
  words: { today: string; tomorrow: string; lateOne: string; lateMany: string },
): string {
  const diff = daysBetween(Date.now(), dueAt);
  if (diff === 0) return words.today;
  if (diff === 1) return words.tomorrow;
  if (diff < 0) {
    const n = Math.abs(diff);
    return `${localDigits(n, lang)} ${n === 1 ? words.lateOne : words.lateMany}`;
  }
  return diff <= 6 ? shortDate(dueAt, lang) : dayMonth(dueAt, lang);
}

/** Chips offered on the "ready by" picker: today .. +7 days. */
export function dueChoices(lang: Lang): { ts: number; label: string }[] {
  const base = startOfDay(Date.now());
  return Array.from({ length: 8 }, (_, i) => {
    const ts = base + i * 86400000;
    return { ts, label: dayMonth(ts, lang) };
  });
}

export function relativeDayLabel(ts: number, lang: Lang, todayWord: string): string {
  return daysBetween(Date.now(), ts) === 0 ? todayWord : dayMonth(ts, lang);
}
