export type Lang = 'en' | 'ss';

export type Dictionary = Record<string, string>;

export const SUPPORTED_LANGS: Lang[] = ['en', 'ss'];

export const LANG_LABELS: Record<Lang, string> = {
  en: 'English',
  ss: 'siSwati',
};