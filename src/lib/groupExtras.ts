// Pure helpers for Messenger Pro group extras: pins, announcements,
// mentions, poll closing, events, gallery, search, filters and notices.

export function parseTime(value: unknown): number {
  const time = new Date(String(value ?? '')).getTime();
  return Number.isFinite(time) ? time : NaN;
}

// ---------- Video sharing ----------

export function videoMessageBody(url: unknown, options: unknown = {}): { url: string; caption: string; quality: string } | { error: string } {
  const link = String(url ?? '').trim();
  if (!/^https?:\/\/\S+$/i.test(link)) return { error: 'Add a video link that starts with http' };
  const record = (options && typeof options === 'object' ? options : {}) as Record<string, unknown>;
  const quality = ['low', 'medium', 'high'].includes(String(record.quality ?? '').toLowerCase())
    ? String(record.quality).toLowerCase()
    : 'medium';
  return { url: link.slice(0, 600), caption: String(record.caption ?? '').trim().slice(0, 300), quality };
}

// ---------- Pins ----------

export function canPin(permissions: readonly string[] | null | undefined, has: boolean): boolean {
  if (!has) return false;
  return (permissions || []).includes('pin_messages');
}

export function pinLimitReached(pins: readonly unknown[] | null | undefined, limit = 5): boolean {
  return (pins || []).length >= limit;
}

export function orderPins(pins: readonly any[] | null | undefined): any[] {
  return [...(pins || [])].sort((a, b) => parseTime((b as any)?.created_at) - parseTime((a as any)?.created_at));
}

// ---------- Announcements ----------

export function announcementBody(value: unknown): { text: string } | { error: string } {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const text = String(record.text ?? record.body ?? '').trim();
  if (text.length < 1) return { error: 'Write the announcement first' };
  if (text.length > 2000) return { error: 'Keep the announcement under 2000 letters' };
  return { text };
}

export function canAnnounce(permissions: readonly string[] | null | undefined): boolean {
  return (permissions || []).includes('send_announcements');
}

// ---------- Mentions ----------

export interface MentionSet {
  groups: string[];
  members: string[];
  roles: string[];
  all: string[];
}

export function parseMentions(text: unknown): MentionSet {
  const raw = String(text ?? '');
  const matches = raw.match(/@[a-zA-Z0-9._@-]+/g) || [];
  const groups: string[] = [];
  const members: string[] = [];
  const roles: string[] = [];
  for (const token of matches) {
    const value = token.slice(1).toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!value) continue;
    if (['all', 'everyone', 'here'].includes(value)) groups.push(value);
    else if (['owner', 'admin', 'admins', 'moderator', 'moderators'].includes(value)) roles.push(value);
    else members.push(value);
  }
  return {
    groups: [...new Set(groups)],
    members: [...new Set(members)],
    roles: [...new Set(roles)],
    all: [...new Set([...groups, ...roles, ...members])],
  };
}

export function mentionNotice(text: unknown, actorName: unknown): string | null {
  const mentions = parseMentions(text);
  if (!mentions.all.length) return null;
  const names = mentions.all.map((name) => '@' + name).join(', ');
  return `${actorName} mentioned ${names}`;
}

// ---------- Polls ----------

export function pollClosed(closedAt: unknown, now: unknown = Date.now()): boolean {
  const closed = parseTime(closedAt);
  if (!Number.isFinite(closed)) return false;
  return (Number(now) || Date.now()) >= closed;
}

export function canClosePoll(authorId: unknown, actorId: unknown, canModerate: boolean): boolean {
  return String(authorId ?? '') === String(actorId ?? '') || canModerate;
}

// ---------- Events ----------

export const ATTENDANCE_STATES = ['going', 'maybe', 'not_going'] as const;
export type AttendanceState = (typeof ATTENDANCE_STATES)[number];

export function normalizeAttendance(value: unknown): AttendanceState {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'going' || raw === 'yes') return 'going';
  if (raw === 'maybe' || raw === 'perhaps') return 'maybe';
  return 'not_going';
}

export function eventError(startsAt: unknown, endsAt: unknown = null, now: unknown = Date.now()): string | null {
  const start = parseTime(startsAt);
  if (!Number.isFinite(start)) return 'Choose a date and time';
  if (start <= (Number(now) || Date.now())) return 'Choose a time in the future';
  if (endsAt) {
    const end = parseTime(endsAt);
    if (!Number.isFinite(end)) return 'Choose an end time';
    if (end <= start) return 'The end time must be after the start';
  }
  return null;
}

export function eventReminderTime(startsAt: unknown, minutesBefore: unknown = 30): string {
  const start = parseTime(startsAt);
  if (!Number.isFinite(start)) return '';
  const span = Math.min(1440, Math.max(1, Math.floor(Number(minutesBefore) || 30)));
  return new Date(start - span * 60_000).toISOString();
}

export function eventReminderDue(event: unknown, now: unknown = Date.now()): boolean {
  const record = (event && typeof event === 'object' ? event : {}) as Record<string, unknown>;
  if (record.reminded === true || record.reminded === 1) return false;
  const remind = parseTime(record.remind_at);
  if (!Number.isFinite(remind)) return false;
  return remind <= (Number(now) || Date.now());
}

export function eventSummary(event: unknown, attendance: readonly any[] | null | undefined): {
  going: number;
  maybe: number;
  not_going: number;
} {
  const counts = { going: 0, maybe: 0, not_going: 0 };
  for (const row of attendance || []) {
    const state = normalizeAttendance((row && typeof row === 'object' ? row : {})?.state);
    counts[state] += 1;
  }
  const total = String((event as any)?.title ?? '');
  if (!total) return counts;
  return counts;
}

export function calendarEntries(events: readonly any[] | null | undefined, from: unknown, to: unknown): any[] {
  const start = parseTime(from);
  const end = parseTime(to);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  return [...(events || [])]
    .filter((event) => {
      const time = parseTime((event && typeof event === 'object' ? event : {})?.starts_at);
      return Number.isFinite(time) && time >= start && time <= end;
    })
    .sort((a, b) => parseTime((a as any)?.starts_at) - parseTime((b as any)?.starts_at));
}

// ---------- Description links ----------

export function linksIn(text: unknown): string[] {
  const matches = String(text ?? '').match(/https?:\/\/[^\s)]+/gi) || [];
  return [...new Set(matches.map((link) => link.replace(/[.,;]$/, '')))].slice(0, 10);
}

// ---------- Gallery ----------

export function galleryKind(mime: unknown, kind: unknown = ''): 'photo' | 'video' | 'file' {
  const value = String(kind ?? '').toLowerCase();
  if (value === 'video') return 'video';
  if (value === 'photo' || value === 'image') return 'photo';
  const type = String(mime ?? '').toLowerCase();
  if (type.startsWith('image/')) return 'photo';
  if (type.startsWith('video/')) return 'video';
  return 'file';
}

export function groupGallery(items: readonly any[] | null | undefined): { photos: any[]; videos: any[]; files: any[] } {
  const photos: any[] = [];
  const videos: any[] = [];
  const files: any[] = [];
  for (const item of items || []) {
    const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const bucket = galleryKind(record.mime_type ?? record.mime, record.kind);
    if (bucket === 'photo') photos.push(record);
    else if (bucket === 'video') videos.push(record);
    else files.push(record);
  }
  return { photos, videos, files };
}

// ---------- Search and filters ----------

export const CHAT_FILTERS = ['all', 'photos', 'videos', 'files', 'links', 'polls', 'pinned'] as const;
export type ChatFilter = (typeof CHAT_FILTERS)[number];

export function normalizeChatFilter(value: unknown): ChatFilter {
  const raw = String(value ?? '').trim().toLowerCase();
  return (CHAT_FILTERS as readonly string[]).includes(raw) ? (raw as ChatFilter) : 'all';
}

export function filterMessages(messages: readonly any[] | null | undefined, filter: unknown): any[] {
  const mode = normalizeChatFilter(filter);
  if (mode === 'all') return [...(messages || [])];
  return (messages || []).filter((item) => {
    const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const kind = String(record.kind ?? record.message_type ?? 'text').toLowerCase();
    const body = String(record.body ?? record.text ?? '');
    switch (mode) {
      case 'photos':
        return kind === 'photo' || kind === 'image';
      case 'videos':
        return kind === 'video';
      case 'files':
        return kind === 'file' || kind === 'document';
      case 'links':
        return linksIn(body).length > 0;
      case 'polls':
        return kind === 'poll';
      case 'pinned':
        return record.pinned === true || record.pinned === 1;
      default:
        return true;
    }
  });
}

export function searchMessages(messages: readonly any[] | null | undefined, query: unknown): any[] {
  const text = String(query ?? '').trim().toLowerCase();
  if (!text) return [];
  return (messages || []).filter((item) => {
    const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return `${record.body ?? record.text ?? ''}`.toLowerCase().includes(text);
  });
}

// ---------- Unread ----------

export function unreadCount(messages: readonly any[] | null | undefined, lastReadAt: unknown, meId: unknown): number {
  const since = parseTime(lastReadAt);
  const me = String(meId ?? '');
  return (messages || []).filter((item) => {
    const record = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    if (String(record.sender_id ?? record.user_id ?? '') === me) return false;
    const sent = parseTime(record.created_at ?? record.sent_at);
    if (!Number.isFinite(since)) return true;
    return Number.isFinite(sent) && sent > since;
  }).length;
}

// ---------- Notification settings ----------

export const NOTIFY_LEVELS = ['all', 'mentions', 'none'] as const;
export type NotifyLevel = (typeof NOTIFY_LEVELS)[number];

export function normalizeNotifyLevel(value: unknown): NotifyLevel {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'mentions') return 'mentions';
  if (raw === 'none' || raw === 'mute' || raw === 'muted') return 'none';
  return 'all';
}

export function shouldNotify(level: unknown, mentionsMe: boolean): boolean {
  const mode = normalizeNotifyLevel(level);
  if (mode === 'none') return false;
  if (mode === 'mentions') return mentionsMe;
  return true;
}
