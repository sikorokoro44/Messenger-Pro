// Pure helpers for the Messenger Pro security and privacy suite.

export const LOCK_TIMEOUT_CHOICES = [0, 30, 60, 300, 900] as const;
export const LOCK_MODES = ['pin', 'pattern', 'biometric'] as const;
export const MAX_UNLOCK_ATTEMPTS = 5;
export const UNLOCK_LOCKOUT_SECONDS = 300;

export function normalizeLockTimeout(value: unknown): number {
  const seconds = Math.round(Number(value) || 0);
  return (LOCK_TIMEOUT_CHOICES as readonly number[]).includes(seconds) ? seconds : 60;
}

export function normalizeLockMode(value: unknown): string | null {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'pin' || raw === 'password') return 'pin';
  if (raw === 'pattern') return 'pattern';
  if (raw === 'biometric' || raw === 'face' || raw === 'fingerprint') return 'biometric';
  return null;
}

export function relockDue(lastActiveAt: unknown, timeoutSeconds: unknown, now: Date = new Date()): boolean {
  const timeout = normalizeLockTimeout(timeoutSeconds);
  if (timeout === 0) return true;
  const last = Date.parse(String(lastActiveAt ?? ''));
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= timeout * 1000;
}

export interface UnlockState {
  allowed: boolean;
  waitSeconds: number;
  attemptsLeft: number;
}

export function unlockState(failedAttempts: unknown, lockedUntil: unknown, now: Date = new Date()): UnlockState {
  const fails = Math.max(0, Math.round(Number(failedAttempts) || 0));
  const until = Date.parse(String(lockedUntil ?? ''));
  if (Number.isFinite(until) && until > now.getTime()) {
    return { allowed: false, waitSeconds: Math.ceil((until - now.getTime()) / 1000), attemptsLeft: 0 };
  }
  return { allowed: true, waitSeconds: 0, attemptsLeft: Math.max(0, MAX_UNLOCK_ATTEMPTS - fails) };
}

export function nextUnlockFailure(failedAttempts: unknown, now: Date = new Date()): { fails: number; lockedUntil: string | null; locked: boolean } {
  const fails = Math.max(0, Math.round(Number(failedAttempts) || 0)) + 1;
  if (fails >= MAX_UNLOCK_ATTEMPTS) {
    return { fails, lockedUntil: new Date(now.getTime() + UNLOCK_LOCKOUT_SECONDS * 1000).toISOString(), locked: true };
  }
  return { fails, lockedUntil: null, locked: false };
}

export function lockModeAllowed(mode: unknown, capabilities: { pin?: boolean; biometric?: boolean } = {}): boolean {
  const value = normalizeLockMode(mode);
  if (value === 'biometric') return capabilities.biometric === true;
  return capabilities.pin !== false;
}

// ---------- privacy matrix ----------

export const AUDIENCES = ['everyone', 'contacts', 'nobody', 'custom'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const PRIVACY_KEYS = [
  'last_seen',
  'online_status',
  'profile_photo',
  'bio',
  'status',
  'read_receipts',
  'typing_indicator',
  'group_invites',
  'contact_discovery',
  'phone_number',
] as const;

export type PrivacyKey = (typeof PRIVACY_KEYS)[number];

export const DEFAULT_PRIVACY_MATRIX: Record<PrivacyKey, Audience> = {
  last_seen: 'contacts',
  online_status: 'contacts',
  profile_photo: 'everyone',
  bio: 'everyone',
  status: 'contacts',
  read_receipts: 'contacts',
  typing_indicator: 'contacts',
  group_invites: 'everyone',
  contact_discovery: 'contacts',
  phone_number: 'contacts',
};

export function normalizeAudience(value: unknown, fallback: Audience = 'contacts'): Audience {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'everyone' || raw === 'all' || raw === 'public') return 'everyone';
  if (raw === 'contacts' || raw === 'friends') return 'contacts';
  if (raw === 'nobody' || raw === 'none') return 'nobody';
  if (raw === 'custom' || raw === 'lists') return 'custom';
  return fallback;
}

export function mergePrivacyMatrix(value: unknown): Record<PrivacyKey, Audience> {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_PRIVACY_MATRIX };
  for (const key of PRIVACY_KEYS) {
    if (record[key] !== undefined) out[key] = normalizeAudience(record[key], DEFAULT_PRIVACY_MATRIX[key]);
  }
  return out;
}

export interface ViewerContext {
  isContact?: boolean;
  isBlocked?: boolean;
  inCustomList?: boolean;
}

export function maySee(audience: unknown, viewer: ViewerContext = {}): boolean {
  if (viewer.isBlocked) return false;
  const value = normalizeAudience(audience);
  if (value === 'everyone') return true;
  if (value === 'nobody') return false;
  if (value === 'custom') return viewer.inCustomList === true;
  return viewer.isContact === true;
}

export function privacyKeyLabel(key: string): string {
  const labels: Record<string, string> = {
    last_seen: 'Last seen',
    online_status: 'Online status',
    profile_photo: 'Profile photo',
    bio: 'Bio',
    status: 'Status',
    read_receipts: 'Read receipts',
    typing_indicator: 'Typing indicator',
    group_invites: 'Group invites',
    contact_discovery: 'Contact discovery',
    phone_number: 'Phone number',
  };
  return labels[key] ?? key;
}

// ---------- lists and exceptions ----------

export function listNameError(name: unknown): string | null {
  const clean = String(name ?? '').trim();
  if (!clean) return 'Give the list a name';
  if (clean.length > 40) return 'Keep the name under 40 letters';
  return null;
}

export function uniqueIds(ids: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    const value = String(id ?? '').trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

// ---------- view once ----------

export const VIEW_ONCE_TTL_SECONDS = 600;

export interface ViewOnceResult {
  viewable: boolean;
  reason: string | null;
  expiresInSeconds: number;
}

export function viewOnceState(row: { opened_at?: string | null; expires_at?: string | null } | null | undefined, now: Date = new Date()): ViewOnceResult {
  if (!row) return { viewable: false, reason: 'Media not found', expiresInSeconds: 0 };
  if (row.opened_at) return { viewable: false, reason: 'This media can open only once', expiresInSeconds: 0 };
  const expires = Date.parse(String(row.expires_at ?? ''));
  if (Number.isFinite(expires) && expires <= now.getTime()) {
    return { viewable: false, reason: 'This media has expired', expiresInSeconds: 0 };
  }
  const left = Number.isFinite(expires) ? Math.max(0, Math.ceil((expires - now.getTime()) / 1000)) : VIEW_ONCE_TTL_SECONDS;
  return { viewable: true, reason: null, expiresInSeconds: left };
}

export function sensitiveWarning(kind: unknown): string | null {
  const value = String(kind ?? '').trim().toLowerCase();
  if (value === 'nudity' || value === 'adult') return 'This media may show adult content. Tap to open.';
  if (value === 'violence' || value === 'graphic') return 'This media may show graphic content. Tap to open.';
  return null;
}

// ---------- security events and health ----------

export const SECURITY_EVENT_KINDS = [
  'login',
  'login_failed',
  'new_device',
  'device_removed',
  'password_changed',
  'totp_enabled',
  'totp_disabled',
  'lock_failed',
  'lock_changed',
  'privacy_changed',
  'export_requested',
  'delete_requested',
  'report_sent',
] as const;

export function securityEventText(kind: unknown): string {
  const texts: Record<string, string> = {
    login: 'New sign in',
    login_failed: 'Failed sign in',
    new_device: 'New device added',
    device_removed: 'A device was removed',
    password_changed: 'Password changed',
    totp_enabled: 'Two factor turned on',
    totp_disabled: 'Two factor turned off',
    lock_failed: 'Wrong app lock code',
    lock_changed: 'App lock changed',
    privacy_changed: 'Privacy settings changed',
    export_requested: 'Data export asked for',
    delete_requested: 'Account delete asked for',
    report_sent: 'A report was sent',
  };
  return texts[String(kind ?? '')] ?? 'Security event';
}

export interface HealthCheck {
  key: string;
  ok: boolean;
  weight?: number;
}

export function securityHealth(checks: readonly HealthCheck[]): { score: number; level: 'low' | 'medium' | 'high'; open: string[] } {
  let total = 0;
  let got = 0;
  const open: string[] = [];
  for (const check of checks) {
    const weight = Math.max(1, Math.round(Number(check.weight) || 1));
    total += weight;
    if (check.ok) got += weight;
    else open.push(check.key);
  }
  const score = total === 0 ? 0 : Math.round((got / total) * 100);
  const level: 'low' | 'medium' | 'high' = score >= 80 ? 'high' : score >= 50 ? 'medium' : 'low';
  return { score, level, open };
}

// ---------- retention and consent ----------

export const RETENTION_CHOICES = [0, 30, 90, 365] as const;

export function normalizeRetentionDays(value: unknown): number {
  const days = Math.round(Number(value) || 0);
  return (RETENTION_CHOICES as readonly number[]).includes(days) ? days : 0;
}

export const CONSENT_KINDS = ['terms', 'privacy', 'analytics', 'marketing'] as const;

export function normalizeConsentKind(value: unknown): string | null {
  const raw = String(value ?? '').trim().toLowerCase();
  return (CONSENT_KINDS as readonly string[]).includes(raw) ? raw : null;
}

export function consentText(kind: string): string {
  const texts: Record<string, string> = {
    terms: 'I accept the terms of use',
    privacy: 'I have read the privacy notice',
    analytics: 'Send anonymous usage data to improve the app',
    marketing: 'Send me product news',
  };
  return texts[kind] ?? 'I agree';
}

export function canForward(chat: { forwarding_locked?: boolean | number | null } | null | undefined): boolean {
  if (!chat) return false;
  return !(chat.forwarding_locked === true || chat.forwarding_locked === 1);
}

// ---------- input and transport hardening ----------

export const DANGEROUS_EXTENSIONS = ['exe', 'apk', 'bat', 'cmd', 'scr', 'msi', 'jar', 'js', 'vbs', 'ps1', 'com', 'pif'];

export function dangerousAttachment(filename: unknown): boolean {
  const name = String(filename ?? '').trim().toLowerCase();
  if (!name) return false;
  const dot = name.lastIndexOf('.');
  if (dot < 0) return false;
  const ext = name.slice(dot + 1);
  return DANGEROUS_EXTENSIONS.includes(ext) || name.endsWith('.docm') || name.endsWith('.xlsm');
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function cleanText(value: unknown, maxLength = 200): string {
  const raw = String(value ?? '');
  const stripped = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return stripped.slice(0, Math.max(1, Math.round(maxLength)));
}

export function isValidId(value: unknown): boolean {
  const raw = String(value ?? '').trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(raw);
}

export interface LoginAnomaly {
  suspicious: boolean;
  reason: string | null;
}

export function loginAnomaly(previous: { ip?: string | null; device?: string | null } | null | undefined, next: { ip?: string | null; device?: string | null }): LoginAnomaly {
  if (!previous) return { suspicious: true, reason: 'This is the first sign in from this device' };
  if (previous.ip && next.ip && previous.ip !== next.ip) {
    return { suspicious: true, reason: 'This sign in came from a new address' };
  }
  if (previous.device && next.device && previous.device !== next.device) {
    return { suspicious: true, reason: 'This sign in came from a new device' };
  }
  return { suspicious: false, reason: null };
}

export function sqlUsesParameters(queries: readonly string[]): boolean {
  return queries.every((query) => !/\$\{/.test(query));
}
