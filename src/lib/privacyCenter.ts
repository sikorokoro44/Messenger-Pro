// Pure helpers for the Messenger Pro privacy centre.

export const VISIBILITY_VALUES = ['everyone', 'contacts', 'nobody'] as const;
export type Visibility = (typeof VISIBILITY_VALUES)[number];

export function normalizeVisibility(value: unknown, fallback: Visibility = 'contacts'): Visibility {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'all' || raw === 'everyone' || raw === 'public') return 'everyone';
  if (raw === 'nobody' || raw === 'none' || raw === 'hidden') return 'nobody';
  if (raw === 'contacts' || raw === 'friends') return 'contacts';
  return fallback;
}

export interface PrivacySettings {
  last_seen: Visibility;
  profile_photo: Visibility;
  about: Visibility;
  read_receipts: boolean;
  screenshot_warning: boolean;
  default_disappearing_ttl: number;
}

export const DISAPPEARING_CHOICES = [0, 86400, 604800, 7776000];

export function normalizeDisappearingTtl(value: unknown): number {
  const seconds = Math.round(Number(value) || 0);
  if (seconds <= 0) return 0;
  return DISAPPEARING_CHOICES.includes(seconds) ? seconds : 86400;
}

export function mergePrivacy(value: unknown): PrivacySettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 1 || raw === 'true';
  };
  return {
    last_seen: normalizeVisibility(record.last_seen_visibility ?? record.last_seen),
    profile_photo: normalizeVisibility(record.profile_photo_visibility ?? record.profile_photo),
    about: normalizeVisibility(record.about_visibility ?? record.about),
    read_receipts: flag('read_receipts', true),
    screenshot_warning: flag('screenshot_warning', true),
    default_disappearing_ttl: normalizeDisappearingTtl(record.default_disappearing_ttl),
  };
}

export function canSee(visibility: unknown, isContact: boolean): boolean {
  const value = normalizeVisibility(visibility);
  if (value === 'everyone') return true;
  if (value === 'nobody') return false;
  return isContact;
}

export interface BlockRow {
  blocked_user_id?: string;
  display_name?: string;
  phone_e164?: string;
}

export function normalizeBlockList(rows: readonly BlockRow[] | null | undefined): Array<{ user_id: string; name: string; phone: string }> {
  return (rows || []).map((row) => ({
    user_id: String(row.blocked_user_id ?? ''),
    name: String(row.display_name ?? 'Unknown').trim() || 'Unknown',
    phone: String(row.phone_e164 ?? ''),
  }));
}

export function blockError(blockerId: unknown, targetId: unknown): string | null {
  const blocker = String(blockerId ?? '').trim();
  const target = String(targetId ?? '').trim();
  if (!target) return 'Choose a person to block';
  if (blocker && blocker === target) return 'You cannot block yourself';
  return null;
}

export function privacyScore(settings: PrivacySettings): { score: number; level: 'low' | 'medium' | 'high'; tips: string[] } {
  let score = 0;
  const tips: string[] = [];
  if (settings.last_seen !== 'everyone') score += 20;
  else tips.push('Limit who can see your last seen time');
  if (settings.profile_photo !== 'everyone') score += 20;
  else tips.push('Limit who can see your profile photo');
  if (settings.about !== 'everyone') score += 15;
  else tips.push('Limit who can see your about text');
  if (!settings.read_receipts) score += 15;
  if (settings.screenshot_warning) score += 15;
  else tips.push('Turn on the screenshot warning');
  if (settings.default_disappearing_ttl > 0) score += 15;
  else tips.push('Set a default timer for disappearing messages');
  const level = score >= 80 ? 'high' : score >= 50 ? 'medium' : 'low';
  return { score, level, tips };
}

export function disappearingLabel(seconds: unknown): string {
  const ttl = normalizeDisappearingTtl(seconds);
  if (ttl === 0) return 'Off';
  if (ttl === 86400) return '24 hours';
  if (ttl === 604800) return '7 days';
  if (ttl === 7776000) return '90 days';
  return `${Math.round(ttl / 3600)} hours`;
}
