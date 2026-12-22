// Pure helpers for Messenger Pro contacts: sorting, filters, duplicates,
// invites, QR codes and activity.

export const PAGE_SIZE = 50;
export const CONTACT_CATEGORIES = ['family', 'friend', 'work', 'school', 'other'];

export interface ContactRow {
  id?: string;
  contact_user_id?: string;
  display_name?: string;
  local_alias?: string;
  phone_e164?: string;
  category?: string;
  is_favorite?: number;
  is_pinned?: number;
  is_blocked?: number;
  presence_status?: string;
  last_seen_at?: string;
  last_message_at?: string;
  sort_order?: number;
  avatar_url?: string;
  birthday?: string;
  [key: string]: unknown;
}

export function contactName(row: ContactRow): string {
  return String(row.local_alias ?? row.display_name ?? row.phone_e164 ?? 'Contact').trim() || 'Contact';
}

export function normalizeCategory(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return CONTACT_CATEGORIES.includes(raw) ? raw : 'other';
}

export function isFavorite(row: ContactRow): boolean {
  return Number(row.is_favorite) === 1;
}

export function isBlocked(row: ContactRow): boolean {
  return Number(row.is_blocked) === 1;
}

export type ContactSort = 'name' | 'recent' | 'online' | 'favorites' | 'custom';

export function normalizeContactSort(value: unknown): ContactSort {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'recent' || raw === 'recently_active') return 'recent';
  if (raw === 'online' || raw === 'online_first') return 'online';
  if (raw === 'favorites' || raw === 'favorites_first') return 'favorites';
  if (raw === 'custom') return 'custom';
  return 'name';
}

export function onlineNow(row: ContactRow): boolean {
  const presence = String(row.presence_status ?? '');
  return presence === 'available' || presence === 'busy' || presence === 'dnd';
}

export function sortContacts(rows: readonly ContactRow[] | null | undefined, sort: unknown): ContactRow[] {
  const mode = normalizeContactSort(sort);
  const list = [...(rows || [])];
  list.sort((a, b) => {
    if (Number(a.is_pinned) !== Number(b.is_pinned)) return Number(b.is_pinned) - Number(a.is_pinned);
    if (mode === 'recent') return String(b.last_message_at ?? b.last_seen_at ?? '').localeCompare(String(a.last_message_at ?? a.last_seen_at ?? ''));
    if (mode === 'online') return Number(onlineNow(b)) - Number(onlineNow(a)) || contactName(a).localeCompare(contactName(b));
    if (mode === 'favorites') return Number(isFavorite(b)) - Number(isFavorite(a)) || contactName(a).localeCompare(contactName(b));
    if (mode === 'custom') return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
    return contactName(a).localeCompare(contactName(b));
  });
  return list;
}

function withinDays(value: unknown, days: number, now: Date): boolean {
  const at = new Date(String(value ?? '')).getTime();
  if (Number.isNaN(at)) return false;
  return now.getTime() - at <= days * 86400000;
}

export function filterContacts(
  rows: readonly ContactRow[] | null | undefined,
  filter: unknown,
  options: { category?: unknown; days?: unknown; now?: Date } = {}
): ContactRow[] {
  const mode = String(filter ?? 'all').trim().toLowerCase();
  const now = options.now ?? new Date();
  return (rows || []).filter((row) => {
    if (options.category && normalizeCategory(row.category) !== normalizeCategory(options.category)) return false;
    if (mode === 'online') return onlineNow(row);
    if (mode === 'offline') return !onlineNow(row);
    if (mode === 'blocked') return isBlocked(row);
    if (mode === 'favorites') return isFavorite(row);
    if (mode === 'today') return withinDays(row.last_seen_at, 1, now);
    if (mode === 'week') return withinDays(row.last_seen_at, 7, now);
    if (mode === 'month') return withinDays(row.last_seen_at, 30, now);
    return !isBlocked(row);
  });
}

export function contactPage(rows: readonly ContactRow[] | null | undefined, page: unknown, pageSize = PAGE_SIZE): { items: ContactRow[]; page: number; pages: number; total: number } {
  const list = rows || [];
  const size = Math.max(1, pageSize);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const index = Math.min(pages, Math.max(1, Math.round(Number(page) || 1)));
  return { items: list.slice((index - 1) * size, index * size), page: index, pages, total: list.length };
}

export function activityDateRange(from: unknown, to: unknown): { from: string | null; to: string | null; error?: string } {
  const start = String(from ?? '').trim();
  const end = String(to ?? '').trim();
  if (start && Number.isNaN(new Date(start).getTime())) return { from: null, to: null, error: 'Start date is not a date' };
  if (end && Number.isNaN(new Date(end).getTime())) return { from: null, to: null, error: 'End date is not a date' };
  if (start && end && end < start) return { from: null, to: null, error: 'End date is before the start date' };
  return { from: start || null, to: end || null };
}

export function duplicateGroups(rows: readonly ContactRow[] | null | undefined): Array<{ key: string; contacts: ContactRow[] }> {
  const groups: Record<string, ContactRow[]> = {};
  for (const row of rows || []) {
    const phone = String(row.phone_e164 ?? '').trim();
    if (!phone) continue;
    groups[phone] = groups[phone] || [];
    groups[phone].push(row);
  }
  return Object.keys(groups)
    .filter((key) => groups[key].length > 1)
    .map((key) => ({ key, contacts: groups[key] }));
}

export function mergeContacts(local: ContactRow | null | undefined, remote: ContactRow | null | undefined): { merged: ContactRow | null; conflict: boolean; fields: string[] } {
  if (!local && !remote) return { merged: null, conflict: false, fields: [] };
  if (!local) return { merged: { ...remote }, conflict: false, fields: [] };
  if (!remote) return { merged: { ...local }, conflict: false, fields: [] };
  const fields = ['display_name', 'local_alias', 'category', 'avatar_url'].filter(
    (field) => String(local[field] ?? '') !== '' && String(remote[field] ?? '') !== '' && String(local[field] ?? '') !== String(remote[field] ?? '')
  );
  const merged = { ...remote, ...local };
  merged.is_favorite = Number(local.is_favorite) === 1 || Number(remote.is_favorite) === 1 ? 1 : 0;
  merged.is_blocked = Number(local.is_blocked) === 1 || Number(remote.is_blocked) === 1 ? 1 : 0;
  return { merged, conflict: fields.length > 0, fields };
}

export function invitePhoneError(value: unknown): string | null {
  const phone = String(value ?? '').trim();
  if (!phone) return 'Add a phone number';
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return 'Use the full number with the country code';
  return null;
}

export function inviteLink(baseUrl: unknown, username: unknown): string {
  const base = (String(baseUrl ?? '').trim() || 'https://messenger-pro-web.onrender.com').replace(/\/+$/, '');
  const name = String(username ?? '').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32);
  return name ? `${base}/invite/${name}` : `${base}/invite`;
}

export function profileLink(baseUrl: unknown, username: unknown): string {
  const base = (String(baseUrl ?? '').trim() || 'https://messenger-pro-web.onrender.com').replace(/\/+$/, '');
  const name = String(username ?? '').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32);
  return name ? `${base}/u/${name}` : `${base}/profile`;
}

export function qrPayload(username: unknown, phone: unknown): string {
  const name = String(username ?? '').trim();
  const number = String(phone ?? '').replace(/[^0-9+]/g, '');
  if (!name && !number) return '';
  return `messengerpro://contact?u=${encodeURIComponent(name)}&p=${encodeURIComponent(number)}`;
}

export function parseQrPayload(value: unknown): { username: string; phone: string } | null {
  const raw = String(value ?? '').trim();
  if (!raw.startsWith('messengerpro://contact?')) return null;
  const query = raw.split('?')[1] ?? '';
  const params: Record<string, string> = {};
  for (const part of query.split('&')) {
    const [key, val] = part.split('=');
    if (key) params[key] = decodeURIComponent(val ?? '');
  }
  if (!params.u && !params.p) return null;
  return { username: params.u ?? '', phone: params.p ?? '' };
}

export function birthdayDue(birthday: unknown, now = new Date()): boolean {
  const raw = String(birthday ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [, month, day] = raw.split('-');
  return Number(month) === now.getMonth() + 1 && Number(day) === now.getDate();
}

export function interactionCounts(rows: Array<Record<string, unknown>> | null | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows || []) {
    const other = String(row.sender_id ?? row.peer_id ?? '');
    if (!other) continue;
    counts[other] = (counts[other] || 0) + 1;
  }
  return counts;
}

export function frequentContacts(rows: readonly ContactRow[] | null | undefined, counts: Record<string, number>, limit = 10): ContactRow[] {
  return [...(rows || [])]
    .sort((a, b) => (counts[String(b.contact_user_id ?? b.id ?? '')] || 0) - (counts[String(a.contact_user_id ?? a.id ?? '')] || 0))
    .filter((row) => counts[String(row.contact_user_id ?? row.id ?? '')] > 0)
    .slice(0, Math.max(1, limit));
}

export function recentlyAdded(rows: readonly ContactRow[] | null | undefined, limit = 20): ContactRow[] {
  return [...(rows || [])]
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
    .slice(0, Math.max(1, limit));
}
