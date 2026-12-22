// Pure helpers for the Messenger Pro notification center: kinds, priority,
// grouping, quiet hours, privacy and per person settings.

export const NOTIFICATION_KINDS = [
  'message',
  'group',
  'call',
  'missed_call',
  'contact_online',
  'contact_offline',
  'mention',
  'reaction',
  'reply',
  'status',
  'community',
  'event',
  'security',
  'account',
  'backup',
  'storage',
  'connection',
  'delivery_failure',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export function normalizeKind(value: unknown): NotificationKind {
  const raw = String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if ((NOTIFICATION_KINDS as readonly string[]).includes(raw)) return raw as NotificationKind;
  if (raw === 'messages' || raw === 'chat') return 'message';
  if (raw === 'groups') return 'group';
  if (raw === 'calls') return 'call';
  if (raw === 'missedcall' || raw === 'missed_calls') return 'missed_call';
  if (raw === 'mentions') return 'mention';
  if (raw === 'reactions') return 'reaction';
  if (raw === 'replies') return 'reply';
  return 'account';
}

export type NotificationGroup = 'messages' | 'calls' | 'social' | 'system';

export function groupOfKind(value: unknown): NotificationGroup {
  const kind = normalizeKind(value);
  if (kind === 'message' || kind === 'group' || kind === 'mention' || kind === 'reply' || kind === 'reaction') return 'messages';
  if (kind === 'call' || kind === 'missed_call') return 'calls';
  if (kind === 'contact_online' || kind === 'contact_offline' || kind === 'status' || kind === 'community' || kind === 'event') return 'social';
  return 'system';
}

const PRIORITY: Record<NotificationGroup, number> = { calls: 3, messages: 2, social: 1, system: 0 };

export type PriorityMap = Partial<Record<NotificationKind, number>>;

export function normalizePriorityMap(value: unknown): PriorityMap {
  let raw: unknown = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!raw || typeof raw !== 'object') return {};
  const map: PriorityMap = {};
  for (const [key, item] of Object.entries(raw as Record<string, unknown>)) {
    const name = normalizeKind(key);
    const number = Number(item);
    if (!(NOTIFICATION_KINDS as readonly string[]).includes(String(key).trim().toLowerCase())) continue;
    if (!Number.isFinite(number)) continue;
    map[name] = Math.min(5, Math.max(0, Math.round(number)));
  }
  return map;
}

export function priorityOf(value: unknown): number {
  const kind = normalizeKind(value);
  let base = PRIORITY[groupOfKind(kind)];
  if (kind === 'missed_call' || kind === 'mention') base += 1;
  if (kind === 'delivery_failure' || kind === 'security') base += 3;
  return base;
}

export function priorityWithMap(map: unknown, value: unknown): number {
  const kind = normalizeKind(value);
  const overrides = normalizePriorityMap(map);
  if (overrides[kind] !== undefined) return overrides[kind] as number;
  return priorityOf(kind);
}

export function sortByPriority(rows: readonly any[] | null | undefined, map?: unknown): any[] {
  return [...(rows || [])].sort((a, b) => {
    const pa = map === undefined ? priorityOf((a as any)?.category ?? (a as any)?.kind) : priorityWithMap(map, (a as any)?.category ?? (a as any)?.kind);
    const pb = map === undefined ? priorityOf((b as any)?.category ?? (b as any)?.kind) : priorityWithMap(map, (b as any)?.category ?? (b as any)?.kind);
    if (pa !== pb) return pb - pa;
    return new Date(String((b as any)?.created_at ?? 0)).getTime() - new Date(String((a as any)?.created_at ?? 0)).getTime();
  });
}

export function unreadCount(rows: readonly any[] | null | undefined): number {
  return (rows || []).filter((row) => {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    return !(record.is_read === true || record.is_read === 1);
  }).length;
}

export function groupNotifications(rows: readonly any[] | null | undefined): Array<{
  group: NotificationGroup;
  items: any[];
  unread: number;
}> {
  const buckets: Record<NotificationGroup, any[]> = { calls: [], messages: [], social: [], system: [] };
  for (const row of rows || []) {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    buckets[groupOfKind(record.category ?? record.kind)].push(row);
  }
  return (['calls', 'messages', 'social', 'system'] as NotificationGroup[])
    .filter((group) => buckets[group].length > 0)
    .map((group) => ({ group, items: sortByPriority(buckets[group]), unread: unreadCount(buckets[group]) }));
}

// ---------- Privacy ----------

export type PreviewMode = 'full' | 'sender' | 'hidden';

export function normalizePreview(value: unknown): PreviewMode {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'hidden' || raw === 'none' || raw === 'off') return 'hidden';
  if (raw === 'sender' || raw === 'name' || raw === 'partial') return 'sender';
  return 'full';
}

export function previewText(title: unknown, body: unknown, mode: unknown): string {
  const modeValue = normalizePreview(mode);
  if (modeValue === 'hidden') return 'New notification';
  if (modeValue === 'sender') return String(title ?? '').trim() || 'New notification';
  return `${String(title ?? '').trim()} ${String(body ?? '').trim()}`.trim() || 'New notification';
}

// ---------- Quiet hours and do not disturb ----------

export interface QuietSettings {
  enabled: boolean;
  start: string;
  end: string;
  dnd: boolean;
}

export function normalizeClock(value: unknown, fallback: string): string {
  const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function mergeQuietSettings(value: unknown): QuietSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string): boolean => record[key] === true || record[key] === 1 || record[key] === 'true';
  return {
    enabled: flag('quietEnabled') || flag('quiet_enabled') || flag('enabled'),
    start: normalizeClock(record.quiet_start ?? record.start, '22:00'),
    end: normalizeClock(record.quiet_end ?? record.end, '07:00'),
    dnd: flag('dnd') || flag('do_not_disturb'),
  };
}

export function minutesOfDay(clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function inQuietHours(settings: unknown, now: Date | string | number = new Date()): boolean {
  const quiet = mergeQuietSettings(settings);
  if (quiet.dnd) return true;
  if (!quiet.enabled) return false;
  const date = now instanceof Date ? now : new Date(now);
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  const start = minutesOfDay(quiet.start);
  const end = minutesOfDay(quiet.end);
  if (start === end) return false;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
}

// ---------- Settings ----------

export interface NotificationPrefs {
  kind: Record<NotificationKind, boolean>;
  sound: boolean;
  vibration: boolean;
  preview: PreviewMode;
  priority: PriorityMap;
  quiet: QuietSettings;
}

export function defaultNotificationPrefs(): NotificationPrefs {
  const kind = {} as Record<NotificationKind, boolean>;
  for (const name of NOTIFICATION_KINDS) kind[name] = true;
  return { kind, sound: true, vibration: true, preview: 'full', priority: {}, quiet: { enabled: false, start: '22:00', end: '07:00', dnd: false } };
}

export function mergeNotificationPrefs(value: unknown): NotificationPrefs {
  const base = defaultNotificationPrefs();
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const off = String(record.muted_kinds ?? record.muted ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 1 || raw === 'true';
  };
  for (const name of NOTIFICATION_KINDS) {
    const clean = normalizeKind(name);
    if (off.includes(name) || off.includes(clean)) base.kind[name] = false;
  }
  if (record.kind && typeof record.kind === 'object') {
    const map = record.kind as Record<string, unknown>;
    for (const name of NOTIFICATION_KINDS) {
      const value = map[name];
      if (value === false || value === 0 || value === 'false') base.kind[name] = false;
      if (value === true || value === 1 || value === 'true') base.kind[name] = true;
    }
  }
  return {
    kind: base.kind,
    sound: flag('sound', base.sound),
    vibration: flag('vibration', base.vibration),
    preview: normalizePreview(record.preview ?? base.preview),
    priority: normalizePriorityMap(record.priority_json ?? record.priority ?? base.priority),
    quiet: mergeQuietSettings({ ...base.quiet, ...(record.quiet && typeof record.quiet === 'object' ? record.quiet : record) }),
  };
}

export function shouldDeliver(prefs: unknown, kind: unknown, options: { force?: boolean; isContact?: boolean; now?: Date | string | number } = {}): {
  deliver: boolean;
  reason: string | null;
} {
  const value = mergeNotificationPrefs(prefs);
  const name = normalizeKind(kind);
  if (options.force) return { deliver: true, reason: null };
  if (!value.kind[name]) return { deliver: false, reason: 'muted' };
  if (options.isContact && inQuietHours(value.quiet, options.now ?? new Date())) {
    const urgent = priorityWithMap(value.priority, name) >= 4;
    if (!urgent) return { deliver: false, reason: 'quiet_hours' };
  }
  return { deliver: true, reason: null };
}

export function normalizeTarget(value: unknown): { type: string; id: string } {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const typeRaw = String(record.targetType ?? record.target_type ?? '').toLowerCase();
  const type = typeRaw === 'contact' ? 'contact' : typeRaw === 'community' ? 'community' : 'group';
  return { type, id: String(record.targetId ?? record.target_id ?? '') };
}

export function targetMuted(mutes: readonly any[] | null | undefined, target: { type: string; id: string }): boolean {
  if (!target.id) return false;
  return (mutes || []).some((row) => {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    const raw = String(record.target_id ?? record.id ?? '');
    return raw === `${target.type}:${target.id}` || raw === target.id;
  });
}
