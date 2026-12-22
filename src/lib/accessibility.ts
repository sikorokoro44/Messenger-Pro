// Pure helpers for Messenger Pro accessibility: text direction, screen reader
// labels, contrast, motion, keyboard focus and touch targets.

export const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'yi'];
export const MIN_TOUCH_TARGET = 44;

export function normalizeLanguageCode(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().split(/[-_]/)[0];
}

export function isRtlLanguage(value: unknown): boolean {
  return RTL_LANGUAGES.includes(normalizeLanguageCode(value));
}

export function textDirection(language: unknown, explicit: unknown): 'ltr' | 'rtl' {
  const raw = String(explicit ?? '').trim().toLowerCase();
  if (raw === 'rtl' || raw === 'ltr') return raw;
  return isRtlLanguage(language) ? 'rtl' : 'ltr';
}

export interface AccessibilityPrefs {
  screen_reader: boolean;
  talkback: boolean;
  high_contrast: boolean;
  reduced_motion: boolean;
  keyboard_navigation: boolean;
  large_targets: boolean;
}

export function mergeAccessibility(value: unknown): AccessibilityPrefs {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string): boolean => record[key] === true || record[key] === 1 || record[key] === 'true';
  return {
    screen_reader: flag('screen_reader') || flag('screenReader'),
    talkback: flag('talkback'),
    high_contrast: flag('high_contrast'),
    reduced_motion: flag('reduced_motion'),
    keyboard_navigation: flag('keyboard_navigation') || flag('keyboardNavigation'),
    large_targets: flag('large_targets') || flag('largeTargets'),
  };
}

export function touchTargetSize(value: unknown, largeTargets = false): number {
  const base = Number(value);
  const wanted = Number.isFinite(base) && base > 0 ? base : 44;
  const minimum = largeTargets ? 48 : MIN_TOUCH_TARGET;
  return Math.max(minimum, Math.round(wanted));
}

export function motionDuration(value: unknown): number {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const reduced = record.reduced_motion === true || record.reduced_motion === 1;
  return reduced ? 0 : 220;
}

export const KEYBOARD_SHORTCUTS: Record<string, string> = {
  search: 'Ctrl+K',
  new_chat: 'Ctrl+N',
  next_chat: 'Alt+ArrowDown',
  previous_chat: 'Alt+ArrowUp',
  send: 'Enter',
  new_line: 'Shift+Enter',
  close: 'Escape',
};

export function shortcutFor(action: unknown): string | null {
  const key = String(action ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  return KEYBOARD_SHORTCUTS[key] ?? null;
}

export function nextFocusIndex(index: number, direction: unknown, length: number): number {
  if (length <= 0) return -1;
  const current = Math.min(length - 1, Math.max(0, Math.round(Number(index) || 0)));
  const dir = String(direction ?? 'next').trim().toLowerCase();
  if (dir === 'first' || dir === 'home') return 0;
  if (dir === 'last' || dir === 'end') return length - 1;
  if (dir === 'previous' || dir === 'prev' || dir === 'up' || dir === 'back') return current === 0 ? length - 1 : current - 1;
  return current === length - 1 ? 0 : current + 1;
}

function channel(hex: string): number {
  const clean = String(hex ?? '').replace('#', '');
  if (!/^[0-9a-fA-F]{2,6}$/.test(clean)) return 0;
  const value = parseInt(clean.slice(0, 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  return 0.2126 * channel(hex.slice(1, 3)) + 0.7152 * channel(hex.slice(3, 5)) + 0.0722 * channel(hex.slice(5, 7));
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
}

export function meetsWcagAa(foreground: string, background: string, largeText = false): boolean {
  return contrastRatio(foreground, background) >= (largeText ? 3 : 4.5);
}

export function chatLabel(row: Record<string, unknown> | null | undefined, unread = 0): string {
  const name = String(row?.title ?? row?.display_name ?? 'Chat').trim() || 'Chat';
  const count = Math.max(0, Number(unread) || 0);
  return count > 0 ? `${name}, ${count} unread` : name;
}

export function messageLabel(row: Record<string, unknown> | null | undefined): string {
  const sender = String(row?.sender_name ?? 'Someone').trim() || 'Someone';
  const body = String(row?.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return body ? `${sender}: ${body}` : `Message from ${sender}`;
}

export function accessibilitySummary(value: unknown): string {
  const prefs = mergeAccessibility(value);
  const on: string[] = [];
  if (prefs.screen_reader) on.push('Screen reader');
  if (prefs.talkback) on.push('TalkBack');
  if (prefs.high_contrast) on.push('High contrast');
  if (prefs.reduced_motion) on.push('Reduced motion');
  if (prefs.keyboard_navigation) on.push('Keyboard');
  if (prefs.large_targets) on.push('Large buttons');
  return on.length ? on.join(', ') : 'Default';
}
