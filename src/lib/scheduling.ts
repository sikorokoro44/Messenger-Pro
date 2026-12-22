// Pure helpers for Messenger Pro calendar events, meeting links, reminders,
// scheduled messages and drafts.

export const EVENT_REMINDER_CHOICES = [0, 5, 10, 15, 30, 60, 1440];

export interface EventInput {
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  show_reminder: number;
  notes: string;
  invitees: string[];
}

export function normalizeEventInput(input: Record<string, unknown>, now: number = Date.now()): { ok: true; value: EventInput } | { ok: false; error: string } {
  const title = String(input.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!title) return { ok: false, error: 'Event title required' };
  const startRaw = String(input.starts_at ?? input.startsAt ?? '').trim();
  if (!startRaw) return { ok: false, error: 'Choose a start time' };
  const start = new Date(startRaw);
  if (Number.isNaN(start.getTime())) return { ok: false, error: 'Choose a valid start time' };
  const endRaw = String(input.ends_at ?? input.endsAt ?? '').trim();
  let end: Date | null = null;
  if (endRaw) {
    end = new Date(endRaw);
    if (Number.isNaN(end.getTime())) return { ok: false, error: 'Choose a valid end time' };
    if (end.getTime() <= start.getTime()) return { ok: false, error: 'The end time must be after the start' };
  }
  if (!input.allow_past && start.getTime() < now - 60_000) return { ok: false, error: 'Choose a time in the future' };
  const reminder = Math.min(1440, Math.max(0, Math.round(Number(input.reminder_minutes ?? input.reminderMinutes ?? 15) || 0)));
  const inviteesRaw = Array.isArray(input.invitees) ? input.invitees : Array.isArray(input.userIds) ? input.userIds : [];
  const invitees = [...new Set(inviteesRaw.map((id) => String(id)).filter(Boolean))].slice(0, 100);
  return {
    ok: true,
    value: {
      title,
      description: String(input.description ?? '').trim().slice(0, 2000),
      starts_at: start.toISOString(),
      ends_at: end ? end.toISOString() : null,
      show_reminder: reminder,
      notes: normalizeMeetingNotes(input.notes),
      invitees,
    },
  };
}

export function eventReminderAt(startsAt: unknown, minutes: unknown): string | null {
  const at = Date.parse(String(startsAt ?? ''));
  if (Number.isNaN(at)) return null;
  const before = Math.min(1440, Math.max(0, Math.round(Number(minutes) || 0)));
  return new Date(at - before * 60_000).toISOString();
}

export function eventReminderDue(row: Record<string, unknown> | null | undefined, now: number = Date.now()): boolean {
  if (!row) return false;
  if (row.reminded === true || row.reminded === 1) return false;
  const remind = Date.parse(String(row.remind_at ?? eventReminderAt(row.starts_at, row.reminder_minutes) ?? ''));
  if (Number.isNaN(remind)) return false;
  const start = Date.parse(String(row.starts_at ?? ''));
  if (!Number.isNaN(start) && start < now - 86_400_000) return false;
  return remind <= now;
}

// ---------- Meeting links ----------

export function meetingLinkFor(id: unknown): string {
  const clean = String(id ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return clean ? `https://messenger.pro/call/${clean}` : '';
}

export function normalizeMeetingLink(value: unknown, id?: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return id === undefined ? null : meetingLinkFor(id);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  return url.toString().slice(0, 500);
}

export function normalizeMeetingNotes(value: unknown): string {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, 4000);
}

// ---------- Calendar ranges ----------

export function calendarMonthRange(month: unknown): { from: string; to: string } {
  const raw = String(month ?? '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})$/);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getUTCFullYear();
  const monthIndex = match ? Math.min(12, Math.max(1, Number(match[2]))) - 1 : now.getUTCMonth();
  const from = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const to = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));
  return { from: from.toISOString(), to: to.toISOString() };
}

export function eventsInRange(
  events: readonly Record<string, unknown>[] | null | undefined,
  from: unknown,
  to: unknown
): Record<string, unknown>[] {
  const start = Date.parse(String(from ?? ''));
  const end = Date.parse(String(to ?? ''));
  return (events || [])
    .filter((row) => {
      const at = Date.parse(String(row.starts_at ?? ''));
      if (Number.isNaN(at)) return false;
      if (!Number.isNaN(start) && at < start) return false;
      if (!Number.isNaN(end) && at >= end) return false;
      return true;
    })
    .sort((a, b) => Date.parse(String(a.starts_at)) - Date.parse(String(b.starts_at)));
}

export function upcomingEvents(
  events: readonly Record<string, unknown>[] | null | undefined,
  now: number = Date.now(),
  limit = 10
): Record<string, unknown>[] {
  return (events || [])
    .filter((row) => {
      const at = Date.parse(String(row.starts_at ?? ''));
      return !Number.isNaN(at) && at >= now;
    })
    .sort((a, b) => Date.parse(String(a.starts_at)) - Date.parse(String(b.starts_at)))
    .slice(0, Math.max(1, limit));
}

export function eventInviteState(status: unknown): 'going' | 'maybe' | 'not_going' | 'invited' {
  const raw = String(status ?? '').trim().toLowerCase();
  if (raw === 'yes' || raw === 'going' || raw === 'accepted') return 'going';
  if (raw === 'maybe' || raw === 'perhaps') return 'maybe';
  if (raw === 'no' || raw === 'not_going' || raw === 'declined') return 'not_going';
  return 'invited';
}

// ---------- Scheduled messages ----------

export function scheduleError(scheduledFor: unknown, body: unknown, now: number = Date.now()): string | null {
  const at = Date.parse(String(scheduledFor ?? ''));
  if (Number.isNaN(at)) return 'Choose a time to send';
  if (at <= now) return 'Choose a time in the future';
  if (at > now + 366 * 86_400_000) return 'Choose a time within one year';
  if (!String(body ?? '').trim()) return 'Write the message first';
  return null;
}

export function scheduledState(row: Record<string, unknown> | null | undefined, now: number = Date.now()): 'scheduled' | 'due' | 'sent' {
  if (!row) return 'sent';
  const at = Date.parse(String(row.scheduled_for ?? ''));
  if (Number.isNaN(at)) return 'sent';
  if (at > now) return 'scheduled';
  return 'due';
}

export function sortScheduled(rows: readonly Record<string, unknown>[] | null | undefined): Record<string, unknown>[] {
  return [...(rows || [])].sort((a, b) => Date.parse(String(a.scheduled_for ?? 0)) - Date.parse(String(b.scheduled_for ?? 0)));
}

// ---------- Drafts ----------

export interface Draft {
  conversation_id: string;
  body: string;
  updated_at: string;
}

export function draftBody(value: unknown): string {
  return String(value ?? '').replace(/\r\n/g, '\n').slice(0, 8000);
}

export function draftPreview(body: unknown, max = 60): string {
  const clean = String(body ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length > max ? `${clean.slice(0, Math.max(1, max - 3))}...` : clean;
}

export function mergeDrafts(rows: readonly Record<string, unknown>[] | null | undefined): Draft[] {
  const seen = new Map<string, Draft>();
  for (const row of rows || []) {
    const id = String(row.conversation_id ?? '');
    if (!id) continue;
    const body = draftBody(row.body);
    if (!body.trim()) continue;
    const updated_at = String(row.updated_at ?? '');
    const current = seen.get(id);
    if (!current || updated_at > current.updated_at) seen.set(id, { conversation_id: id, body, updated_at });
  }
  return [...seen.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function removeDraft<T extends { conversation_id?: unknown }>(rows: readonly T[] | null | undefined, conversationId: unknown): T[] {
  const id = String(conversationId ?? '');
  return (rows || []).filter((row) => String(row.conversation_id ?? '') !== id);
}
