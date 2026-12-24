// Pure helpers for Messenger Pro account and session rules.

export const DELETION_GRACE_DAYS = 30;
export const SESSION_DAYS = 30;
export const LOCKOUT_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export const ACCOUNT_DATA_VERSION = 2;

export function migrateAccountData(input: unknown): { version: number; account: Record<string, unknown> } {
  let raw: unknown = input;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = {};
    }
  }
  const record = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const version = Number(record.version) || 0;
  if (version >= ACCOUNT_DATA_VERSION) {
    const account = record.account && typeof record.account === 'object' ? (record.account as Record<string, unknown>) : {};
    return { version: ACCOUNT_DATA_VERSION, account: { ...account } };
  }
  // Older stored shapes wrote the account object directly at the top level.
  const account = record.account && typeof record.account === 'object' ? (record.account as Record<string, unknown>) : record;
  const { version: _oldVersion, ...rest } = account;
  return { version: ACCOUNT_DATA_VERSION, account: { ...rest } };
}

export const ROLES = ['user', 'moderator', 'admin'] as const;
export const ACCOUNT_STATUSES = ['pending_verification', 'active', 'suspended'] as const;
export const TIMEZONES = ['Africa/Mbabane', 'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'UTC'];

export function normalizeRole(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return ROLES.includes(raw as (typeof ROLES)[number]) ? raw : 'user';
}

export function roleRank(value: unknown): number {
  const role = normalizeRole(value);
  if (role === 'admin') return 3;
  if (role === 'moderator') return 2;
  return 1;
}

export function canDo(role: unknown, needed: unknown): boolean {
  return roleRank(role) >= roleRank(needed || 'user');
}

export function normalizeAccountStatus(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'suspended' || raw === 'active' || raw === 'pending_verification') return raw;
  return 'active';
}

export function accountActive(value: unknown): boolean {
  return normalizeAccountStatus(value) === 'active';
}

export function suspensionReason(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) || 'No reason given';
}

export function graceDaysLeft(requestedAt: unknown, now = new Date()): number {
  const raw = String(requestedAt ?? '').trim();
  if (!raw) return 0;
  const started = new Date(raw).getTime();
  if (Number.isNaN(started)) return 0;
  const used = Math.floor((now.getTime() - started) / 86400000);
  return Math.max(0, DELETION_GRACE_DAYS - used);
}

export function canRestoreAccount(requestedAt: unknown, now = new Date()): boolean {
  return graceDaysLeft(requestedAt, now) > 0;
}

export function sessionExpiry(now = new Date()): string {
  return new Date(now.getTime() + SESSION_DAYS * 86400000).toISOString();
}

export function sessionExpired(expiresAt: unknown, now = new Date()): boolean {
  const at = new Date(String(expiresAt ?? '')).getTime();
  if (Number.isNaN(at)) return true;
  return at <= now.getTime();
}

export function lockoutAfter(failedAttempts: unknown): { locked: boolean; minutes: number } {
  const count = Math.max(0, Math.round(Number(failedAttempts) || 0));
  return { locked: count >= LOCKOUT_ATTEMPTS, minutes: count >= LOCKOUT_ATTEMPTS ? LOCKOUT_MINUTES : 0 };
}

export function phoneChangeError(currentPhone: unknown, newPhone: unknown): string | null {
  const current = String(currentPhone ?? '').trim();
  const next = String(newPhone ?? '').trim();
  if (!next) return 'Add the new phone number';
  if (!/^\+[1-9]\d{7,14}$/.test(next)) return 'Use a full phone number with the country code';
  if (next === current) return 'This is already your number';
  return null;
}

export function normalizeTimezone(value: unknown, fallback = 'Africa/Mbabane'): string {
  const raw = String(value ?? '').trim();
  if (!raw) return fallback;
  try {
    new Intl.DateTimeFormat('en', { timeZone: raw });
    return raw;
  } catch {
    return fallback;
  }
}

export interface ConsentRecord {
  terms: boolean;
  privacy: boolean;
  accepted_at: string | null;
}

export function mergeConsent(value: unknown): ConsentRecord {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    terms: record.terms === true || record.terms === 1,
    privacy: record.privacy === true || record.privacy === 1,
    accepted_at: typeof record.accepted_at === 'string' ? record.accepted_at : null,
  };
}

export function consentComplete(value: unknown): boolean {
  const consent = mergeConsent(value);
  return consent.terms && consent.privacy;
}

export const ONBOARDING_STEPS = ['phone', 'profile', 'privacy', 'notifications', 'contacts'];

export function onboardingProgress(step: unknown): { step: string; index: number; percent: number; done: boolean } {
  const raw = String(step ?? '').trim().toLowerCase();
  const index = ONBOARDING_STEPS.indexOf(raw);
  if (index < 0) return { step: 'phone', index: 0, percent: 0, done: false };
  const percent = Math.round(((index + 1) / ONBOARDING_STEPS.length) * 100);
  return { step: raw, index, percent, done: index === ONBOARDING_STEPS.length - 1 };
}

export interface SecurityInput {
  phone_verified?: unknown;
  totp_enabled?: unknown;
  pin_hash?: unknown;
  app_lock_enabled?: unknown;
  recovery_codes?: number;
  sessions?: number;
}

export function securityScore(input: SecurityInput | null | undefined): { score: number; level: 'weak' | 'fair' | 'strong'; tips: string[] } {
  const data = input ?? {};
  let score = 0;
  const tips: string[] = [];
  if (data.phone_verified === true || data.phone_verified === 1) score += 20;
  else tips.push('Verify your phone number');
  if (data.totp_enabled === true || data.totp_enabled === 1) score += 30;
  else tips.push('Turn on two step verification');
  if (data.pin_hash) score += 20;
  else tips.push('Set an app PIN');
  if (data.app_lock_enabled === true || data.app_lock_enabled === 1) score += 15;
  else tips.push('Turn on app lock');
  if ((Number(data.recovery_codes) || 0) > 0) score += 10;
  else tips.push('Save recovery codes');
  if ((Number(data.sessions) || 0) <= 3) score += 5;
  else tips.push('Sign out old devices');
  const level = score >= 80 ? 'strong' : score >= 50 ? 'fair' : 'weak';
  return { score: Math.min(100, score), level, tips };
}

export function riskLevel(input: { failed_attempts?: unknown; new_device?: unknown; country_change?: unknown; sessions?: unknown } | null | undefined): 'low' | 'medium' | 'high' {
  const data = input ?? {};
  let points = 0;
  if ((Number(data.failed_attempts) || 0) >= 3) points += 2;
  else if ((Number(data.failed_attempts) || 0) > 0) points += 1;
  if (data.new_device === true) points += 1;
  if (data.country_change === true) points += 2;
  if ((Number(data.sessions) || 0) > 5) points += 1;
  if (points >= 4) return 'high';
  if (points >= 2) return 'medium';
  return 'low';
}

export function accountSummary(row: Record<string, unknown> | null | undefined): {
  id: string;
  username: string;
  display_name: string;
  role: string;
  status: string;
  created_at: string;
  last_login_at: string;
  complete: boolean;
} {
  const data = row ?? {};
  const displayName = String(data.display_name ?? '').trim();
  return {
    id: String(data.id ?? ''),
    username: String(data.username ?? ''),
    display_name: displayName,
    role: normalizeRole(data.role),
    status: normalizeAccountStatus(data.account_status ?? (data.suspended ? 'suspended' : 'active')),
    created_at: String(data.created_at ?? ''),
    last_login_at: String(data.last_login_at ?? ''),
    complete: displayName.length > 0 && Boolean(data.username),
  };
}

export function portableSections(): string[] {
  return ['account', 'settings', 'contacts', 'messages', 'tasks'];
}
