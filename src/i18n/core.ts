import { en } from './en';
import { siswati } from './siswati';
import type { Lang, Dictionary } from './types';

export { en, siswati };
export type { Lang, Dictionary };

export function normalizeLang(value: unknown): Lang {
  if (typeof value !== 'string') return 'en';
  const v = value.toLowerCase();
  if (v === 'ss' || v === 'siswati' || v === 'swati') return 'ss';
  if (v === 'en' || v.startsWith('en')) return 'en';
  return 'en';
}

export const DICTIONARIES: Record<Lang, Dictionary> = {
  en,
  ss: siswati,
};

export function t(key: string, lang: Lang = 'en'): string {
  const dict = DICTIONARIES[lang];
  if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
    return dict[key];
  }
  if (Object.prototype.hasOwnProperty.call(en, key)) {
    return en[key];
  }
  return key;
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}