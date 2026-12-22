// Pure helpers for Messenger Pro chat organization: folders, labels, priority,
// important messages, unread counts and bulk actions.

export const CHAT_FOLDERS = ['All', 'Unread', 'Groups', 'Favorites', 'Archived'];
export const LABEL_LIMIT = 8;
export const BULK_ID_LIMIT = 100;

export function normalizeChatFolder(value: unknown, fallback = 'All'): string {
  const name = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 32);
  return name || fallback;
}

export function normalizeLabel(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return '';
  return raw.replace(/[^a-z0-9 _-]/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
}

export function parseLabels(value: unknown): string[] {
  let list: unknown = value;
  if (typeof list === 'string') {
    const text: string = list;
    try {
      list = JSON.parse(text);
    } catch {
      list = text.split(',');
    }
  }
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const item of list) {
    const label = normalizeLabel(item);
    if (label && !out.includes(label)) out.push(label);
    if (out.length >= LABEL_LIMIT) break;
  }
  return out;
}

export function addLabel(value: unknown, label: unknown): string[] {
  const clean = normalizeLabel(label);
  const list = parseLabels(value);
  if (!clean || list.includes(clean) || list.length >= LABEL_LIMIT) return list;
  return [...list, clean];
}

export function removeLabel(value: unknown, label: unknown): string[] {
  const clean = normalizeLabel(label);
  return parseLabels(value).filter((item) => item !== clean);
}

export function normalizePriority(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(3, Math.max(0, Math.round(number)));
}

export function chatPriority(row: Record<string, unknown> | null | undefined): number {
  const base = normalizePriority(row?.chat_priority);
  const pinned = row?.pinned === true || row?.pinned === 1;
  const favorite = parseLabels(row?.labels_json ?? row?.labels).includes('favorite');
  return Math.min(3, base + (pinned ? 1 : 0) + (favorite ? 1 : 0));
}

export function sortChats(rows: readonly Record<string, unknown>[] | null | undefined, mode: unknown = 'recent'): Record<string, unknown>[] {
  const sort = String(mode ?? 'recent').trim().toLowerCase();
  return [...(rows || [])].sort((a, b) => {
    if (sort === 'priority') {
      const diff = chatPriority(b) - chatPriority(a);
      if (diff !== 0) return diff;
    }
    if (sort === 'unread') {
      const ua = Number(a.unread_count ?? 0);
      const ub = Number(b.unread_count ?? 0);
      if (ua !== ub) return ub - ua;
    }
    const at = Date.parse(String(a.last_message_at ?? a.created_at ?? 0));
    const bt = Date.parse(String(b.last_message_at ?? b.created_at ?? 0));
    return (Number.isNaN(bt) ? 0 : bt) - (Number.isNaN(at) ? 0 : at);
  });
}

export function chatsInFolder(rows: readonly Record<string, unknown>[] | null | undefined, folder: unknown): Record<string, unknown>[] {
  const name = String(folder ?? 'All').trim().toLowerCase();
  const list = [...(rows || [])];
  if (!name || name === 'all') return list.filter((row) => !(row.archived === true || row.archived === 1));
  if (name === 'archived') return list.filter((row) => row.archived === true || row.archived === 1);
  if (name === 'unread') return list.filter((row) => Number(row.unread_count ?? 0) > 0);
  if (name === 'favorites') return list.filter((row) => chatPriority(row) >= 1 || parseLabels(row.labels_json).includes('favorite'));
  return list.filter((row) => String(row.folder ?? 'All').toLowerCase() === name);
}

export function labeledChats(rows: readonly Record<string, unknown>[] | null | undefined, label: unknown): Record<string, unknown>[] {
  const clean = normalizeLabel(label);
  if (!clean) return [...(rows || [])];
  return (rows || []).filter((row) => parseLabels(row.labels_json ?? row.labels).includes(clean));
}

export function folderCounts(rows: readonly Record<string, unknown>[] | null | undefined): Record<string, number> {
  const counts: Record<string, number> = { All: 0, Unread: 0, Groups: 0, Favorites: 0, Archived: 0 };
  for (const row of rows || []) {
    const archived = row.archived === true || row.archived === 1;
    if (archived) {
      counts.Archived += 1;
      continue;
    }
    counts.All += 1;
    if (Number(row.unread_count ?? 0) > 0) counts.Unread += 1;
    if (String(row.type ?? '') === 'group' || String(row.folder ?? '') === 'Groups') counts.Groups += 1;
    if (chatPriority(row) >= 1 || parseLabels(row.labels_json).includes('favorite')) counts.Favorites += 1;
  }
  return counts;
}

// ---------- Important messages ----------

export function importantMessages(rows: readonly Record<string, unknown>[] | null | undefined): Record<string, unknown>[] {
  return (rows || []).filter((row) => row.is_pinned === true || row.is_pinned === 1 || row.is_starred === true || row.is_starred === 1);
}

// ---------- Unread ----------

export function unreadSummary(rows: readonly Record<string, unknown>[] | null | undefined): { chats: number; messages: number } {
  let chats = 0;
  let messages = 0;
  for (const row of rows || []) {
    const unread = Math.max(0, Number(row.unread_count ?? 0));
    if (unread > 0) {
      chats += 1;
      messages += unread;
    }
  }
  return { chats, messages };
}

// ---------- Bulk actions ----------

export const CHAT_BULK_ACTIONS = ['archive', 'unarchive', 'mute', 'unmute', 'pin', 'unpin', 'read', 'folder', 'label', 'delete'] as const;
export const MESSAGE_BULK_ACTIONS = ['delete', 'star', 'unstar', 'read'] as const;

export function normalizeChatBulkAction(value: unknown): (typeof CHAT_BULK_ACTIONS)[number] | null {
  const raw = String(value ?? '').trim().toLowerCase();
  return (CHAT_BULK_ACTIONS as readonly string[]).includes(raw) ? (raw as (typeof CHAT_BULK_ACTIONS)[number]) : null;
}

export function normalizeMessageBulkAction(value: unknown): (typeof MESSAGE_BULK_ACTIONS)[number] | null {
  const raw = String(value ?? '').trim().toLowerCase();
  return (MESSAGE_BULK_ACTIONS as readonly string[]).includes(raw) ? (raw as (typeof MESSAGE_BULK_ACTIONS)[number]) : null;
}

export function cleanIds(value: unknown, limit = BULK_ID_LIMIT): string[] {
  const list = Array.isArray(value) ? value : [];
  const out: string[] = [];
  for (const item of list) {
    const id = String(item ?? '').trim();
    if (!id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= limit) break;
  }
  return out;
}

export function bulkPatch(action: unknown, value?: unknown): Record<string, unknown> | null {
  const name = normalizeChatBulkAction(action);
  if (!name) return null;
  if (name === 'archive') return { archived: 1 };
  if (name === 'unarchive') return { archived: 0 };
  if (name === 'mute') return { muted: 1 };
  if (name === 'unmute') return { muted: 0 };
  if (name === 'pin') return { pinned: 1 };
  if (name === 'unpin') return { pinned: 0 };
  if (name === 'folder') return { folder: normalizeChatFolder(value) };
  if (name === 'read' || name === 'delete') return null;
  if (name === 'label') return null;
  return null;
}

export function bulkSummary(action: unknown, rows: readonly Record<string, unknown>[] | null | undefined): { action: string; chats: number; messages: number } {
  const list = [...(rows || [])];
  return {
    action: String(action ?? ''),
    chats: list.length,
    messages: list.reduce((sum, row) => sum + Math.max(0, Number(row.unread_count ?? 0)), 0),
  };
}
