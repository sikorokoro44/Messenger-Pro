// Pure helpers for Messenger Pro call extras: links, schedules, reminders,
// history search, notification settings, diagnostics and call safety.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export function parseTime(value: unknown): number {
  const time = new Date(String(value ?? '')).getTime();
  return Number.isFinite(time) ? time : NaN;
}

// ---------- Call links and invitations ----------

export interface LinkState {
  expired: boolean;
  revoked: boolean;
  usable: boolean;
  reason: string | null;
}

export function linkState(link: unknown, now: unknown = Date.now()): LinkState {
  const record = (link && typeof link === 'object' ? link : {}) as Record<string, unknown>;
  const revoked = record.revoked === true || record.revoked === 1;
  const expires = parseTime(record.expires_at);
  const time = Number(now) || Date.now();
  const expired = Number.isFinite(expires) && expires <= time;
  if (revoked) return { expired, revoked: true, usable: false, reason: 'This link was cancelled' };
  if (expired) return { expired: true, revoked: false, usable: false, reason: 'This link has expired' };
  return { expired: false, revoked: false, usable: true, reason: null };
}

export function linkExpiry(hours: unknown, now: unknown = Date.now()): string {
  const span = Math.min(168, Math.max(1, Math.floor(Number(hours) || 24)));
  return new Date((Number(now) || Date.now()) + span * HOUR).toISOString();
}

export function inviteCode(id: unknown): string {
  const base = String(id ?? '').replace(/[^a-zA-Z0-9]/g, '');
  return (base + 'MPCALLROOM').slice(-10).toLowerCase();
}

export function inviteUrl(baseUrl: unknown, code: unknown): string {
  const base = String(baseUrl ?? '').replace(/\/+$/, '');
  return `${base}/join/${String(code ?? '')}`;
}

// ---------- Scheduled calls ----------

export const MAX_SCHEDULE_AHEAD_MS = 90 * 24 * HOUR;

export function scheduleError(when: unknown, now: unknown = Date.now()): string | null {
  const time = parseTime(when);
  if (!Number.isFinite(time)) return 'Choose a date and time for the call';
  const current = Number(now) || Date.now();
  if (time <= current + MINUTE) return 'Choose a time in the future';
  if (time - current > MAX_SCHEDULE_AHEAD_MS) return 'Pick a time within the next 90 days';
  return null;
}

export function reminderTime(when: unknown, minutesBefore: unknown = 10): string {
  const time = parseTime(when);
  const span = Math.min(120, Math.max(1, Math.floor(Number(minutesBefore) || 10)));
  if (!Number.isFinite(time)) return '';
  return new Date(time - span * MINUTE).toISOString();
}

export function scheduleReminderDue(schedule: unknown, now: unknown = Date.now()): boolean {
  const record = (schedule && typeof schedule === 'object' ? schedule : {}) as Record<string, unknown>;
  if (record.reminded === true || record.reminded === 1) return false;
  const remind = parseTime(record.remind_at);
  const time = Number(now) || Date.now();
  if (!Number.isFinite(remind)) return false;
  return remind <= time;
}

// ---------- History search ----------

export interface HistoryFilter {
  q?: string;
  direction?: 'incoming' | 'outgoing' | 'all';
  status?: string;
  since?: string;
  missedOnly?: boolean;
}

export function parseHistoryFilter(query: unknown): HistoryFilter {
  const raw = (query && typeof query === 'object' ? query : {}) as Record<string, unknown>;
  const text = String(raw.q ?? '').trim().slice(0, 60).toLowerCase();
  const directionRaw = String(raw.direction ?? 'all').toLowerCase();
  const direction = directionRaw === 'incoming' || directionRaw === 'outgoing' ? (directionRaw as 'incoming' | 'outgoing') : 'all';
  return {
    q: text || undefined,
    direction,
    status: String(raw.status ?? '').trim().toLowerCase() || undefined,
    since: String(raw.since ?? '').trim() || undefined,
    missedOnly: raw.missedOnly === true || raw.missed === true || raw.missed === 'true',
  };
}

export function filterCallHistory(calls: readonly any[] | null | undefined, filter: HistoryFilter, meId: unknown): any[] {
  const me = String(meId ?? '');
  const since = filter.since ? parseTime(filter.since) : NaN;
  return (calls || []).filter((call) => {
    const record = (call && typeof call === 'object' ? call : {}) as Record<string, unknown>;
    if (filter.status && String(record.status ?? '').toLowerCase() !== filter.status) return false;
    if (filter.missedOnly && String(record.status ?? '').toLowerCase() !== 'missed') return false;
    const isOutgoing = String(record.caller_id ?? '') === me;
    if (filter.direction === 'outgoing' && !isOutgoing) return false;
    if (filter.direction === 'incoming' && isOutgoing) return false;
    if (Number.isFinite(since)) {
      const started = parseTime(record.started_at);
      if (!Number.isFinite(started) || started < since) return false;
    }
    if (filter.q) {
      const haystack = `${record.peer_name ?? ''} ${record.caller_name ?? ''}`.toLowerCase();
      if (!haystack.includes(filter.q)) return false;
    }
    return true;
  });
}

// ---------- Missed call reminders ----------

export function needsMissedReminder(call: unknown, now: unknown = Date.now(), windowHours = 48): boolean {
  const record = (call && typeof call === 'object' ? call : {}) as Record<string, unknown>;
  if (String(record.status ?? '').toLowerCase() !== 'missed') return false;
  if (record.callback_at) return false;
  const started = parseTime(record.started_at);
  if (!Number.isFinite(started)) return false;
  return (Number(now) || Date.now()) - started <= windowHours * HOUR;
}

export function missedReminderText(call: unknown): string {
  const record = (call && typeof call === 'object' ? call : {}) as Record<string, unknown>;
  const name = String(record.caller_name ?? record.peer_name ?? 'Someone');
  return `You missed a call from ${name}. Call back?`;
}

// ---------- Call preferences ----------

export interface CallPreferences {
  notifications: boolean;
  ringtone: string;
  vibration: boolean;
  captions: boolean;
  speakerBoost: boolean;
  lowBandwidth: boolean;
}

export const RINGTONES = ['classic', 'soft', 'bright', 'pulse', 'silent'] as const;

export function defaultCallPreferences(): CallPreferences {
  return { notifications: true, ringtone: 'classic', vibration: true, captions: false, speakerBoost: false, lowBandwidth: false };
}

export function mergeCallPreferences(value: unknown): CallPreferences {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const defaults = defaultCallPreferences();
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1;
  };
  const ringtoneRaw = String((record.ringtone ?? '')).trim().toLowerCase();
  const ringtone = (RINGTONES as readonly string[]).includes(ringtoneRaw) ? ringtoneRaw : defaults.ringtone;
  const first = (...keys: string[]): unknown => {
    for (const key of keys) {
      const raw = record[key];
      if (raw !== undefined && raw !== null) return raw;
    }
    return undefined;
  };
  const pick = (key: string, aliases: string[], fallback: boolean): boolean => {
    const raw = first(key, ...aliases);
    if (raw === undefined) return fallback;
    return raw === true || raw === 'true' || raw === 1;
  };
  return {
    notifications: pick('notifications', [], defaults.notifications),
    ringtone,
    vibration: pick('vibration', [], defaults.vibration),
    captions: pick('captions', [], defaults.captions),
    speakerBoost: pick('speakerBoost', ['speaker_boost', 'accessible_audio'], defaults.speakerBoost),
    lowBandwidth: pick('lowBandwidth', ['low_bandwidth', 'data_saver'], defaults.lowBandwidth),
  };
}

// ---------- Low bandwidth and diagnostics ----------

export function shouldUseAudioOnly(quality: unknown, preferences: unknown): boolean {
  const prefs = mergeCallPreferences(preferences);
  if (prefs.lowBandwidth) return true;
  return String(quality ?? '').toLowerCase() === 'poor';
}

export interface Diagnostics {
  quality: 'good' | 'medium' | 'poor';
  rtt_ms: number;
  loss_pct: number;
  relay: boolean;
  advice: string;
}

export function buildDiagnostics(stats: unknown, iceServers: unknown = []): Diagnostics {
  const record = (stats && typeof stats === 'object' ? stats : {}) as Record<string, unknown>;
  const rtt = Math.max(0, Math.round(Number(record.rtt_ms ?? record.rtt ?? 0) || 0));
  const loss = Math.min(100, Math.max(0, Number(record.loss_pct ?? record.loss ?? 0) || 0));
  let quality: Diagnostics['quality'] = 'good';
  if (rtt > 350 || loss > 4) quality = 'poor';
  else if (rtt > 150 || loss > 1) quality = 'medium';
  const relay = Array.isArray(iceServers) && iceServers.some((server: any) => String(server?.urls ?? server ?? '').startsWith('turn:'));
  const advice =
    quality === 'good'
      ? 'Your connection is good for calls'
      : quality === 'medium'
        ? 'Your connection is fair. Move closer to your router'
        : 'Your connection is weak. Switch to a Wi-Fi network or try audio only';
  return { quality, rtt_ms: rtt, loss_pct: loss, relay, advice };
}

export function turnServersFrom(env: unknown): Array<{ urls: string; username?: string; credential?: string }> {
  const record = (env && typeof env === 'object' ? env : {}) as Record<string, unknown>;
  const url = String(record.TURN_SERVER_URL ?? '').trim();
  if (!url) return [];
  const server: { urls: string; username?: string; credential?: string } = { urls: url };
  const user = String(record.TURN_USERNAME ?? '').trim();
  const secret = String(record.TURN_CREDENTIAL ?? '').trim();
  if (user) server.username = user;
  if (secret) server.credential = secret;
  return [server];
}

export function stunServersFrom(env: unknown): Array<{ urls: string }> {
  const record = (env && typeof env === 'object' ? env : {}) as Record<string, unknown>;
  const raw = String(record.STUN_SERVER_URLS ?? 'stun:stun.l.google.com:19302').trim();
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((urls) => ({ urls }));
}

export function webrtcPolicy(quality: unknown): { audio: boolean; video: boolean; videoProfile: 'low' | 'medium' | 'high' } {
  const value = String(quality ?? '').toLowerCase();
  if (value === 'poor') return { audio: true, video: false, videoProfile: 'low' };
  if (value === 'medium') return { audio: true, video: true, videoProfile: 'medium' };
  return { audio: true, video: true, videoProfile: 'high' };
}

// ---------- Signalling and encryption ----------

export function signallingChannel(callId: unknown, secret: unknown): string {
  const id = String(callId ?? '');
  const key = String(secret ?? '');
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) % 0x7fffffff;
  }
  return `mp-signal:${id}:${hash.toString(16)}`;
}

export function callEncryptionLabel(fingerprint: unknown): string {
  const raw = String(fingerprint ?? '').replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (!raw) return '';
  const groups: string[] = [];
  for (let i = 0; i < raw.length && groups.length < 4; i += 4) {
    groups.push(raw.slice(i, i + 4));
  }
  return groups.join(' ');
}

// ---------- Abuse reporting and blocking ----------

export const CALL_ABUSE_REASONS = ['harassment', 'threats', 'spam', 'impersonation', 'other'] as const;

export function normalizeAbuseReason(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return (CALL_ABUSE_REASONS as readonly string[]).includes(raw) ? raw : 'other';
}

export function blockFromCall(userId: unknown): { action: string; userId: string } {
  const id = String(userId ?? '').trim();
  return { action: 'block', userId: id };
}

// ---------- Reliability and quality analytics ----------

export interface CallStats {
  total: number;
  answered: number;
  missed: number;
  rejected: number;
  success_rate: number;
  average_duration_sec: number;
}

export function callReliability(calls: readonly any[] | null | undefined): CallStats {
  const rows = (calls || []).map((call) => (call && typeof call === 'object' ? call : {}) as Record<string, unknown>);
  const total = rows.length;
  const answered = rows.filter((row) => String(row.status ?? '') === 'ended').length;
  const missed = rows.filter((row) => String(row.status ?? '') === 'missed').length;
  const rejected = rows.filter((row) => String(row.status ?? '') === 'rejected').length;
  const durations = rows.map((row) => Number(row.duration_sec) || 0).filter((value) => value > 0);
  const average = durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : 0;
  return {
    total,
    answered,
    missed,
    rejected,
    success_rate: total ? Math.round((answered / total) * 100) : 0,
    average_duration_sec: average,
  };
}

export function callQualityAnalytics(calls: readonly any[] | null | undefined): {
  good: number;
  medium: number;
  poor: number;
  failure_reasons: Record<string, number>;
} {
  const rows = (calls || []).map((call) => (call && typeof call === 'object' ? call : {}) as Record<string, unknown>);
  const bucket = { good: 0, medium: 0, poor: 0 };
  const reasons: Record<string, number> = {};
  for (const row of rows) {
    const quality = String(row.quality ?? row.network_quality ?? '').toLowerCase();
    if (quality === 'good' || quality === 'medium' || quality === 'poor') bucket[quality] += 1;
    const reason = String(row.failure_reason ?? '').trim().toLowerCase();
    if (reason) reasons[reason] = (reasons[reason] || 0) + 1;
  }
  return { ...bucket, failure_reasons: reasons };
}
