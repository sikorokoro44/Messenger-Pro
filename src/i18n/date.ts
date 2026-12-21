import type { Lang } from './types';

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_SS = ['Bhimbidvwane', 'Indlovana', 'Indlovulenkhulu', 'Mabasa', 'Inkhwekhweti', 'Inhlaba', 'Kholwane', 'Ingci', 'Inyoni', 'Imphala', 'Lweti', 'Ingongoni'];

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_SS = ['Lisontfo', 'Umsombuluko', 'Lesibili', 'Lesitsatfu', 'Lesine', 'Lesihlanu', 'Umgcibelo'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function monthName(lang: Lang, index: number): string {
  const arr = lang === 'ss' ? MONTHS_SS : MONTHS_EN;
  return arr[index] || MONTHS_EN[index] || '';
}

export function weekdayName(lang: Lang, index: number): string {
  const arr = lang === 'ss' ? WEEKDAYS_SS : WEEKDAYS_EN;
  return arr[index] || WEEKDAYS_EN[index] || '';
}

export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface DateFormatOptions {
  weekday?: 'short' | 'long';
  day?: 'numeric' | '2-digit';
  month?: 'short' | 'long' | 'numeric' | '2-digit';
  year?: 'numeric' | '2-digit';
}

export function formatDate(date: Date, lang: Lang, opts: DateFormatOptions = {}): string {
  const parts: string[] = [];
  if (opts.weekday) {
    const name = weekdayName(lang, date.getDay());
    parts.push(opts.weekday === 'short' ? name.slice(0, 3) : name);
  }
  if (opts.day) {
    const d = date.getDate();
    parts.push(opts.day === '2-digit' ? pad(d) : String(d));
  }
  if (opts.month) {
    const m = date.getMonth();
    if (opts.month === 'numeric') parts.push(String(m + 1));
    else if (opts.month === '2-digit') parts.push(pad(m + 1));
    else {
      const name = monthName(lang, m);
      parts.push(opts.month === 'short' ? name.slice(0, 3) : name);
    }
  }
  if (opts.year) {
    const y = date.getFullYear();
    parts.push(opts.year === '2-digit' ? String(y).slice(-2) : String(y));
  }
  return parts.join(' ');
}

export function formatDateTime(date: Date, lang: Lang): string {
  return `${formatDate(date, lang, { day: 'numeric', month: 'short' })} ${formatTime(date)}`;
}