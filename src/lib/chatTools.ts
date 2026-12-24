// Pure helpers for Messenger Pro chat tools: sorting, filters, quick replies,
// date jumps and counters.

export const PIN_LIMIT = 5;
export const QUICK_REPLY_LIMIT = 30;
export const QUICK_REPLY_MAX_CHARS = 200;

export type ChatSort = 'newest' | 'oldest' | 'unread' | 'alphabetical';

export interface ChatRow {
  id?: string;
  title?: string;
  display_name?: string;
  type?: string;
  is_pinned?: number | boolean;
  is_archived?: number | boolean;
  unread_count?: number;
  last_message_at?: string;
  created_at?: string;
  [key: string]: unknown;
}

export function normalizeSort(value: unknown): ChatSort {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'oldest') return 'oldest';
  if (raw === 'unread') return 'unread';
  if (raw === 'alphabetical' || raw === 'name' || raw === 'az') return 'alphabetical';
  return 'newest';
}

export function chatTitle(row: ChatRow): string {
  return String(row.title ?? row.display_name ?? 'Chat').trim() || 'Chat';
}

export function isPinned(row: ChatRow): boolean {
  return row.is_pinned === 1 || row.is_pinned === true;
}

export function isArchived(row: ChatRow): boolean {
  return row.is_archived === 1 || row.is_archived === true;
}

export function sortChats(rows: readonly ChatRow[] | null | undefined, sort: unknown): ChatRow[] {
  const mode = normalizeSort(sort);
  const list = [...(rows || [])];
  list.sort((a, b) => {
    if (isPinned(a) !== isPinned(b)) return isPinned(a) ? -1 : 1;
    if (mode === 'oldest') return String(a.last_message_at ?? a.created_at ?? '').localeCompare(String(b.last_message_at ?? b.created_at ?? ''));
    if (mode === 'unread') return (Number(b.unread_count) || 0) - (Number(a.unread_count) || 0);
    if (mode === 'alphabetical') return chatTitle(a).localeCompare(chatTitle(b));
    return String(b.last_message_at ?? b.created_at ?? '').localeCompare(String(a.last_message_at ?? a.created_at ?? ''));
  });
  return list;
}

export function filterChats(rows: readonly ChatRow[] | null | undefined, filter: unknown, query: unknown = ''): ChatRow[] {
  const mode = String(filter ?? 'all').trim().toLowerCase();
  const words = String(query ?? '').trim().toLowerCase();
  return (rows || []).filter((row) => {
    if (words && !chatTitle(row).toLowerCase().includes(words)) return false;
    if (mode === 'unread') return (Number(row.unread_count) || 0) > 0;
    if (mode === 'groups') return String(row.type ?? '') === 'group';
    if (mode === 'archived') return isArchived(row);
    if (mode === 'pinned') return isPinned(row);
    return !isArchived(row);
  });
}

export function filterChatsByActivity(
  rows: readonly ChatRow[] | null | undefined,
  mode: unknown,
  options: { from?: unknown; to?: unknown; now?: Date | string | number } = {},
): ChatRow[] {
  const kind = String(mode ?? 'all').trim().toLowerCase();
  const nowDate = options.now === undefined ? new Date() : new Date(options.now);
  const nowMs = nowDate.getTime();
  const dayStart = new Date(nowDate.toISOString().slice(0, 10) + 'T00:00:00.000Z').getTime();
  const weekStart = dayStart - 6 * 24 * 3600_000;
  const monthStart = new Date(nowDate.toISOString().slice(0, 7) + '-01T00:00:00.000Z').getTime();
  const parseBound = (value: unknown, endOfDay: boolean): number | null => {
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return new Date(`${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`).getTime();
    }
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : null;
  };
  const fromMs = parseBound(options.from, false);
  const toMs = parseBound(options.to, true);
  return (rows || []).filter((row) => {
    if (kind === 'muted') return Boolean(row.muted);
    if (!['today', 'week', 'month', 'range', 'custom'].includes(kind)) return !isArchived(row);
    const at = new Date(String(row.last_message_at ?? row.created_at ?? '')).getTime();
    if (!Number.isFinite(at)) return false;
    if (kind === 'today') return at >= dayStart && at < dayStart + 24 * 3600_000;
    if (kind === 'week') return at >= weekStart && at <= nowMs;
    if (kind === 'month') return at >= monthStart && at <= nowMs;
    if (fromMs !== null && at < fromMs) return false;
    if (toMs !== null && at > toMs) return false;
    return fromMs !== null || toMs !== null;
  });
}

export function canPin(row: ChatRow, pinnedCount: number): { ok: boolean; reason?: string } {
  if (isPinned(row)) return { ok: true };
  if (Number(pinnedCount) >= PIN_LIMIT) return { ok: false, reason: `You can pin ${PIN_LIMIT} chats` };
  return { ok: true };
}

export function markAllReadTargets(rows: readonly ChatRow[] | null | undefined, filter: unknown = 'unread'): string[] {
  return filterChats(rows, filter)
    .filter((row) => (Number(row.unread_count) || 0) > 0)
    .map((row) => String(row.id ?? ''))
    .filter(Boolean);
}

export function dateBucket(value: unknown, now = new Date()): string {
  const raw = String(value ?? '').trim();
  if (!raw) return 'Older';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return 'Older';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((today - target) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return 'This week';
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function jumpToDateIndex(rows: Array<Record<string, unknown>> | null | undefined, iso: unknown): number {
  const target = new Date(String(iso ?? '')).getTime();
  if (Number.isNaN(target)) return -1;
  const list = rows || [];
  for (let i = 0; i < list.length; i += 1) {
    const at = new Date(String(list[i].created_at ?? '')).getTime();
    if (!Number.isNaN(at) && at >= target) return i;
  }
  return list.length > 0 ? list.length - 1 : -1;
}

export interface QuickReply {
  id?: string;
  text?: string;
  [key: string]: unknown;
}

export function quickReplyText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, QUICK_REPLY_MAX_CHARS);
}

export function quickReplyError(value: unknown, existing = 0): string | null {
  const text = quickReplyText(value);
  if (!text) return 'Write the quick reply';
  if (Number(existing) >= QUICK_REPLY_LIMIT) return `You can keep ${QUICK_REPLY_LIMIT} quick replies`;
  return null;
}

export function applyCannedResponse(template: unknown, values: Record<string, unknown> = {}): string {
  const text = String(template ?? '');
  return text.replace(/\{(\w+)\}/g, (_all, key: string) => {
    const value = values[key];
    return value === undefined || value === null ? '' : String(value);
  }).trim();
}

export function shouldShowDivider(lastReadAt: unknown, messageAt: unknown): boolean {
  const read = String(lastReadAt ?? '').trim();
  const sent = String(messageAt ?? '').trim();
  if (!read || !sent) return false;
  return sent > read;
}

export function emptyStateTip(filter: unknown): string {
  const mode = String(filter ?? 'all').trim().toLowerCase();
  if (mode === 'unread') return 'You read all your messages';
  if (mode === 'groups') return 'No groups yet. Make one from the plus button';
  if (mode === 'archived') return 'No archived chats';
  if (mode === 'pinned') return 'Pin a chat to keep it on top';
  return 'No chats yet. Start one with the plus button';
}

export function counterSummary(rows: readonly ChatRow[] | null | undefined): { chats: number; unread: number; pinned: number; archived: number } {
  const list = rows || [];
  return {
    chats: list.filter((r) => !isArchived(r)).length,
    unread: list.reduce((sum, r) => sum + Math.max(0, Number(r.unread_count) || 0), 0),
    pinned: list.filter(isPinned).length,
    archived: list.filter(isArchived).length,
  };
}

export function isHighlightedMessage(messageId: unknown, highlightedId: unknown): boolean {
  return Boolean(highlightedId) && String(messageId ?? '') === String(highlightedId ?? '');
}
