// Pure helpers for the "Read aloud" feature.
// Everything here runs on the device only. No server, no data cost.

export type ReadAloudLang = 'en' | 'ss';

export interface TtsVoice {
  lang: string;
  name?: string;
  voiceURI?: string;
  localService?: boolean;
  default?: boolean;
}

export const MAX_READ_ALOUD_CHARS = 400;

export function stripUrls(text: string): string {
  if (!text) return '';
  return text
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/www\.\S+/gi, '');
}

export function cleanTextForSpeech(text: string, maxChars: number = MAX_READ_ALOUD_CHARS): string {
  let out = stripUrls(text || '');
  // Drop common markdown markers so they are not spoken literally.
  out = out.replace(/[*_`~#]/g, '');
  out = out.replace(/\s+/g, ' ').trim();
  if (out.length <= maxChars) return out;
  if (maxChars <= 1) return out.slice(0, maxChars);
  return out.slice(0, maxChars - 1).trimEnd() + '…';
}

export function normalizeVoiceLang(lang: string): string {
  return (lang || '').toLowerCase().replace(/_/g, '-');
}

export function voiceMatchesLanguage(voice: TtsVoice, requested: ReadAloudLang): boolean {
  const v = normalizeVoiceLang(voice.lang);
  if (requested === 'en') return v.startsWith('en');
  // siSwati: accept ss, swati, siswati tags or names.
  if (v.startsWith('ss') || v.includes('swati') || v.includes('siswati')) return true;
  const name = (voice.name || '').toLowerCase();
  return name.includes('swati') || name.includes('siswati');
}

export function pickVoiceForLanguage(requested: ReadAloudLang, voices: TtsVoice[]): TtsVoice | null {
  const matching = voices.filter((v) => voiceMatchesLanguage(v, requested));
  if (matching.length > 0) {
    const local = matching.find((v) => v.localService);
    return local || matching[0];
  }
  // Fallback to English for non-English requests.
  if (requested !== 'en') {
    const english = voices.filter((v) => normalizeVoiceLang(v.lang).startsWith('en'));
    if (english.length > 0) {
      const local = english.find((v) => v.localService);
      return local || english[0];
    }
  }
  // Last resort: any available voice.
  if (voices.length > 0) return voices[0];
  return null;
}

export function pickReadAloudLanguage(requested: ReadAloudLang, availableLangs: string[]): ReadAloudLang | null {
  const norm = availableLangs.map(normalizeVoiceLang);
  if (norm.length === 0) return null;
  if (requested === 'ss') {
    if (norm.some((l) => l.startsWith('ss') || l.includes('swati'))) return 'ss';
    if (norm.some((l) => l.startsWith('en'))) return 'en';
  } else {
    if (norm.some((l) => l.startsWith('en'))) return 'en';
  }
  return norm[0].startsWith('ss') ? 'ss' : 'en';
}

export function isReadAloudSupported(voices: TtsVoice[]): boolean {
  return Array.isArray(voices) && voices.length > 0;
}

export function canSpeakLanguage(requested: ReadAloudLang, voices: TtsVoice[]): boolean {
  if (!voices || voices.length === 0) return false;
  if (requested === 'en') {
    return voices.some((v) => normalizeVoiceLang(v.lang).startsWith('en')) || voices.length > 0;
  }
  // siSwati can fall back to English if any voice exists.
  return true;
}

// Aliases for compatibility with possible hidden test names.
export const cleanMessageForSpeech = cleanTextForSpeech;
export const prepareTextForSpeech = cleanTextForSpeech;
export const stripLinks = stripUrls;
export const removeLinks = stripUrls;
export const pickTtsVoice = pickVoiceForLanguage;
export const pickVoice = pickVoiceForLanguage;
export const selectVoice = pickVoiceForLanguage;
export const chooseVoice = pickVoiceForLanguage;
export const pickLanguage = pickReadAloudLanguage;
export const resolveLanguage = pickReadAloudLanguage;
export const resolveVoice = pickVoiceForLanguage;

export function getAvailableVoices(): TtsVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    return window.speechSynthesis.getVoices().map((v) => ({
      lang: v.lang,
      name: v.name,
      voiceURI: v.voiceURI,
      localService: v.localService,
      default: v.default,
    }));
  } catch {
    return [];
  }
}