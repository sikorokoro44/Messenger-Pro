// Pure helpers for Messenger Pro voice note transcripts and message translation.

export const TRANSCRIPT_MAX_CHARS = 4000;
export const TRANSLATE_MAX_CHARS = 2000;

export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  ss: 'siSwati',
  zu: 'isiZulu',
  af: 'Afrikaans',
  st: 'Sesotho',
  ts: 'Xitsonga',
  tn: 'Setswana',
  nr: 'isiNdebele',
  pt: 'Portuguese',
  fr: 'French',
  sw: 'Swahili',
  ar: 'Arabic',
  hi: 'Hindi',
  es: 'Spanish',
  zh: 'Chinese',
};

export function normalizeLang(value: unknown, fallback = 'en'): string {
  const raw = String(value ?? '').trim().toLowerCase().split(/[-_]/)[0];
  return LANGUAGE_NAMES[raw] ? raw : fallback;
}

export function languageName(value: unknown): string {
  return LANGUAGE_NAMES[normalizeLang(value)] ?? 'English';
}

export function needsTranslation(text: unknown, target: unknown, detected?: unknown): boolean {
  const body = String(text ?? '').trim();
  if (!body) return false;
  const to = normalizeLang(target);
  const from = normalizeLang(detected, to);
  return from !== to;
}

export function transcriptText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, TRANSCRIPT_MAX_CHARS);
}

export function transcriptExcerpt(value: unknown, length = 120): string {
  const text = transcriptText(value);
  if (text.length <= length) return text;
  return `${text.slice(0, Math.max(0, length - 3))}...`;
}

export function shouldTranscribe(durationSeconds: unknown, enabled = true): boolean {
  if (!enabled) return false;
  const duration = Math.max(0, Number(durationSeconds) || 0);
  return duration > 0 && duration <= 600;
}

export function searchTranscripts(rows: Array<Record<string, unknown>> | null | undefined, query: unknown): Array<Record<string, unknown>> {
  const words = String(query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return (rows || []).filter((row) => {
    const text = String(row.text ?? '').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function translateRequest(text: unknown, target: unknown): { text: string; target: string; language: string } | null {
  const body = String(text ?? '').trim().slice(0, TRANSLATE_MAX_CHARS);
  if (!body) return null;
  const to = normalizeLang(target);
  return { text: body, target: to, language: languageName(to) };
}

export function translatePrompt(text: unknown, target: unknown): string | null {
  const request = translateRequest(text, target);
  if (!request) return null;
  return `Translate this message to ${request.language}. Answer with the translation only.\n\n${request.text}`;
}

export function translationLabel(original: unknown, translated: unknown): string {
  const first = String(original ?? '').trim();
  const second = String(translated ?? '').trim();
  if (!second) return 'Translation not ready';
  return second;
}
