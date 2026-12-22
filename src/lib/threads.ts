// Pure helpers for Messenger Pro reply threads.

export const THREAD_TITLE_LIMIT = 80;

export interface ThreadMessage {
  id?: string;
  reply_to_id?: string | null;
  sender_id?: string;
  body?: string;
  created_at?: string;
  deleted_for_everyone?: number;
  [key: string]: unknown;
}

export function threadRootId(row: ThreadMessage | null | undefined): string | null {
  const parent = String(row?.reply_to_id ?? '').trim();
  return parent || null;
}

export function threadTitle(row: ThreadMessage | null | undefined): string {
  const body = String(row?.body ?? '').replace(/\s+/g, ' ').trim();
  if (!body) return 'Thread';
  return body.length > THREAD_TITLE_LIMIT ? `${body.slice(0, THREAD_TITLE_LIMIT)}...` : body;
}

export function threadReplies(rows: readonly ThreadMessage[] | null | undefined, rootId: unknown): ThreadMessage[] {
  const root = String(rootId ?? '').trim();
  if (!root) return [];
  return (rows || [])
    .filter((row) => String(row.reply_to_id ?? '') === root && !Number(row.deleted_for_everyone))
    .slice()
    .sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));
}

export function threadParticipants(rows: readonly ThreadMessage[] | null | undefined): string[] {
  const out: string[] = [];
  for (const row of rows || []) {
    const id = String(row.sender_id ?? '').trim();
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

export function threadSummary(root: ThreadMessage | null | undefined, replies: readonly ThreadMessage[] | null | undefined): string {
  const count = (replies || []).length;
  if (count === 0) return 'No replies yet';
  return `${count} ${count === 1 ? 'reply' : 'replies'} by ${threadParticipants(replies).length} ${threadParticipants(replies).length === 1 ? 'person' : 'people'}`;
}

export function shouldNotifyThread(follow: { muted?: unknown; created_at?: unknown } | null | undefined, lastReplyAt: unknown): boolean {
  if (!follow) return false;
  if (follow.muted === true || follow.muted === 1) return false;
  const since = String(follow.created_at ?? '').trim();
  const reply = String(lastReplyAt ?? '').trim();
  if (!since || !reply) return true;
  return reply >= since;
}

export function threadList(rows: readonly ThreadMessage[] | null | undefined): Array<{ root: ThreadMessage; replies: number; last_reply_at: string | null }> {
  const counts: Record<string, { replies: number; last_reply_at: string | null }> = {};
  const byId: Record<string, ThreadMessage> = {};
  for (const row of rows || []) {
    if (row.id) byId[String(row.id)] = row;
  }
  for (const row of rows || []) {
    if (Number(row.deleted_for_everyone)) continue;
    const parent = String(row.reply_to_id ?? '').trim();
    if (!parent) continue;
    const entry = counts[parent] || { replies: 0, last_reply_at: null };
    entry.replies += 1;
    const at = String(row.created_at ?? '');
    if (!entry.last_reply_at || at > entry.last_reply_at) entry.last_reply_at = at;
    counts[parent] = entry;
  }
  return Object.keys(counts)
    .filter((id) => byId[id])
    .map((id) => ({ root: byId[id], replies: counts[id].replies, last_reply_at: counts[id].last_reply_at }))
    .sort((a, b) => String(b.last_reply_at ?? '').localeCompare(String(a.last_reply_at ?? '')));
}
