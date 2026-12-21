import React, { createContext, useContext, useMemo, useState } from 'react';
import type { Lang } from './types';
import { SUPPORTED_LANGS, LANG_LABELS } from './types';
import * as core from './core';

export { type Lang, SUPPORTED_LANGS, LANG_LABELS } from './types';
export { en, siswati } from './core';
export { normalizeLang, t, formatTemplate } from './core';
export * from './date';

const DEVICE_LANG_KEY = 'mp_device_language';

export function getDeviceLanguage(): Lang {
  try {
    return core.normalizeLang(window.localStorage.getItem(DEVICE_LANG_KEY));
  } catch {
    return 'en';
  }
}

export function setDeviceLanguage(lang: Lang): void {
  try {
    window.localStorage.setItem(DEVICE_LANG_KEY, lang);
  } catch {
    // Ignore storage failures.
  }
}

export function getUserLanguageKey(userId: string): string {
  return `mp_user_language_${userId}`;
}

export function getStoredUserLanguage(userId: string): Lang | null {
  try {
    const v = window.localStorage.getItem(getUserLanguageKey(userId));
    if (v === null) return null;
    return core.normalizeLang(v);
  } catch {
    return null;
  }
}

export function setStoredUserLanguage(userId: string, lang: Lang): void {
  try {
    window.localStorage.setItem(getUserLanguageKey(userId), lang);
  } catch {
    // Ignore storage failures.
  }
}

export const DICTIONARIES = core.DICTIONARIES;

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => core.t(key, 'en'),
});

export const LanguageProvider: React.FC<{
  language: Lang;
  onLanguageChange?: (lang: Lang) => void;
  children: React.ReactNode;
}> = ({ language, onLanguageChange, children }) => {
  const [lang, setLangState] = useState<Lang>(core.normalizeLang(language));
  React.useEffect(() => {
    setLangState(core.normalizeLang(language));
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const setLang = (next: Lang) => {
      const n = core.normalizeLang(next);
      setLangState(n);
      setDeviceLanguage(n);
      onLanguageChange?.(n);
    };
    return {
      lang,
      setLang,
      t: (key, vars) => {
        const template = core.t(key, lang);
        return vars ? core.formatTemplate(template, vars) : template;
      },
    };
  }, [lang, onLanguageChange]);

  return React.createElement(LanguageContext.Provider, { value }, children);
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function useT(): (key: string, vars?: Record<string, string | number>) => string {
  return useLanguage().t;
}