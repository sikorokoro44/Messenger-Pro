// Pure helpers for Messenger Pro search: scopes, filters, ranking, paging,
// suggestions and saved recent searches.

export const SEARCH_SCOPES = [
  'all',
  'messages',
  'contacts',
  'groups',
  'communities',
  'files',
  'media',
  'links',
  'users',
  'statuses',
  'tasks',
] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number];

export function normalizeScope(value: unknown): SearchScope {
  const raw = String(value ?? '').trim().toLowerCase();
  if ((SEARCH_SCOPES as readonly string[]).includes(raw)) return raw as SearchScope;
  if (raw === 'file') return 'files';
  if (raw === 'photo' || raw === 'photos' || raw === 'image' || raw === 'images' || raw === 'video' || raw === 'videos') return 'media';
  if (raw === 'people' || raw === 'person') return 'contacts';
  if (raw === 'group') return 'groups';
  if (raw === 'community') return 'communities';
  if (raw === 'status') return 'statuses';
  if (raw === 'task' || raw === 'to_do' || raw === 'todo') return 'tasks';
  return 'all';
}

export function normalizeQuery(value: unknown, max = 100): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, Math.max(1, max));
}

export const FILE_TYPES = ['all', 'image', 'video', 'audio', 'document', 'link'] as const;
export type FileType = (typeof FILE_TYPES)[number];

export function normalizeFileType(value: unknown): FileType {
  const raw = String(value ?? '').trim().toLowerCase();
  if ((FILE_TYPES as readonly string[]).includes(raw)) return raw as FileType;
  if (raw === 'photos' || raw === 'images' || raw === 'photo') return 'image';
  if (raw === 'videos' || raw === 'movie') return 'video';
  if (raw === 'voice' || raw === 'music') return 'audio';
  if (raw === 'file' || raw === 'files' || raw === 'pdf') return 'document';
  if (raw === 'url' || raw === 'links') return 'link';
  return 'all';
}

export interface SearchFilters {
  from: string | null;
  to: string | null;
  senderId: string | null;
  conversationId: string | null;
  fileType: FileType;
}

function parseDay(value: unknown, endOfDay: boolean): { value: string | null; error?: string } {
  const raw = String(value ?? '').trim();
  if (!raw) return { value: null };
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const date = new Date(dayOnly ? `${raw}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z` : raw);
  if (Number.isNaN(date.getTime())) return { value: null, error: 'Choose a valid date' };
  return { value: date.toISOString() };
}

export function parseSearchFilters(input: Record<string, unknown>): SearchFilters | { error: string } {
  const from = parseDay(input.from, false);
  if (from.error) return { error: from.error };
  const to = parseDay(input.to, true);
  if (to.error) return { error: to.error };
  if (from.value && to.value && from.value > to.value) return { error: 'The start date must be before the end date' };
  return {
    from: from.value,
    to: to.value,
    senderId: String(input.senderId ?? input.sender ?? '').trim() || null,
    conversationId: String(input.conversationId ?? input.conversation ?? '').trim() || null,
    fileType: normalizeFileType(input.fileType ?? input.type),
  };
}

export type FileKind = 'image' | 'video' | 'audio' | 'document' | 'link' | 'text';

export function fileKindOf(record: Record<string, unknown> | null | undefined): FileKind {
  const row = record ?? {};
  const mime = String(row.mime_type ?? row.mimeType ?? '').toLowerCase();
  const type = String(row.msg_type ?? row.kind ?? row.type ?? '').toLowerCase();
  const body = String(row.body ?? '');
  if (mime.startsWith('image/') || type === 'image' || type === 'photo' || type === 'sticker') return 'image';
  if (mime.startsWith('video/') || type === 'video') return 'video';
  if (mime.startsWith('audio/') || type === 'audio' || type === 'voice') return 'audio';
  if (mime || (type && type !== 'text' && type !== 'link')) return 'document';
  if (/https?:\/\//i.test(body)) return 'link';
  return 'text';
}

export function messageMatchesFilters(record: Record<string, unknown>, filters: SearchFilters): boolean {
  const created = String(record.created_at ?? '');
  if (filters.from && created && created < filters.from) return false;
  if (filters.to && created && created > filters.to) return false;
  if (filters.senderId && String(record.sender_id ?? '') !== filters.senderId) return false;
  if (filters.conversationId && String(record.conversation_id ?? '') !== filters.conversationId) return false;
  if (filters.fileType !== 'all' && fileKindOf(record) !== filters.fileType) return false;
  return true;
}

export function messageMatchesScope(record: Record<string, unknown>, scope: SearchScope): boolean {
  const kind = fileKindOf(record);
  if (scope === 'files') return kind !== 'text';
  if (scope === 'media') return kind === 'image' || kind === 'video';
  if (scope === 'links') return kind === 'link';
  if (scope === 'messages') return true;
  return true;
}

// ---------- Ranking ----------

export interface SearchHit {
  type: string;
  id: string;
  title?: string;
  subtitle?: string | null;
  body?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export function scoreHit(query: string, hit: SearchHit, now = Date.now()): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const title = String(hit.title ?? '').toLowerCase();
  const body = String(hit.body ?? hit.subtitle ?? '').toLowerCase();
  let score = 0;
  if (title === q) score += 100;
  else if (title.startsWith(q)) score += 70;
  else if (title.includes(q)) score += 50;
  if (body === q) score += 60;
  else if (body.includes(q)) score += 30;
  const index = body.indexOf(q);
  if (index >= 0) score += Math.max(0, 10 - Math.floor(index / 20));
  const typeBoost: Record<string, number> = { contact: 8, group: 6, conversation: 6, message: 5, user: 4, community: 3, status: 2, task: 2, file: 1 };
  score += typeBoost[hit.type] ?? 0;
  const created = Date.parse(String(hit.created_at ?? ''));
  if (!Number.isNaN(created)) {
    const days = Math.max(0, (now - created) / 86_400_000);
    score += Math.max(0, 15 - days);
  }
  return Math.round(score * 100) / 100;
}

export function rankHits(query: string, hits: readonly SearchHit[] | null | undefined): SearchHit[] {
  return [...(hits || [])]
    .map((hit) => ({ ...hit, score: scoreHit(query, hit) }))
    .sort((a, b) => {
      if ((b as any).score !== (a as any).score) return (b as any).score - (a as any).score;
      return new Date(String(b.created_at ?? 0)).getTime() - new Date(String(a.created_at ?? 0)).getTime();
    });
}

// ---------- Paging ----------

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  has_more: boolean;
}

export function paginate<T>(items: readonly T[] | null | undefined, pageValue: unknown = 1, sizeValue: unknown = 20): Page<T> {
  const all = [...(items || [])];
  const pageSize = Math.min(100, Math.max(1, Math.round(Number(sizeValue) || 20)));
  const pages = Math.max(1, Math.ceil(all.length / pageSize));
  const page = Math.min(pages, Math.max(1, Math.round(Number(pageValue) || 1)));
  const start = (page - 1) * pageSize;
  return {
    items: all.slice(start, start + pageSize),
    total: all.length,
    page,
    pageSize,
    pages,
    has_more: page < pages,
  };
}

// ---------- Sections and counts ----------

export interface SearchPayload {
  [section: string]: unknown;
}

const SECTION_ORDER: Array<{ key: string; label: string }> = [
  { key: 'contacts', label: 'Contacts' },
  { key: 'groups', label: 'Groups' },
  { key: 'communities', label: 'Communities' },
  { key: 'messages', label: 'Messages' },
  { key: 'files', label: 'Files' },
  { key: 'users', label: 'People' },
  { key: 'statuses', label: 'Statuses' },
  { key: 'tasks', label: 'Tasks' },
];

function sectionLength(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === 'object' && Array.isArray((value as any).items)) return (value as any).items.length;
  return 0;
}

export function searchCounts(payload: SearchPayload | null | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const section of SECTION_ORDER) counts[section.key] = sectionLength((payload ?? {})[section.key]);
  counts.total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return counts;
}

export function groupSearchSections(payload: SearchPayload | null | undefined): Array<{ key: string; label: string; count: number; items: unknown[] }> {
  const source = payload ?? {};
  return SECTION_ORDER.filter((section) => sectionLength(source[section.key]) > 0).map((section) => {
    const value = source[section.key];
    const items = Array.isArray(value) ? value : ((value as any)?.items ?? []);
    return { key: section.key, label: section.label, count: items.length, items };
  });
}

// ---------- Recent searches and suggestions ----------

export const RECENT_SEARCH_LIMIT = 10;

export function normalizeRecentSearches(value: unknown): string[] {
  let list: unknown = value;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of list) {
    const query = normalizeQuery(item, 100);
    const key = query.toLowerCase();
    if (!query || seen.has(key)) continue;
    seen.add(key);
    clean.push(query);
    if (clean.length >= RECENT_SEARCH_LIMIT) break;
  }
  return clean;
}

export function addRecentSearch(value: unknown, query: unknown, limit = RECENT_SEARCH_LIMIT): string[] {
  const clean = normalizeQuery(query, 100);
  const list = normalizeRecentSearches(value).filter((item) => item.toLowerCase() !== clean.toLowerCase());
  if (!clean) return list;
  return [clean, ...list].slice(0, Math.max(1, limit));
}

export function suggestQueries(query: unknown, recent: unknown, extra: readonly string[] = [], limit = 6): string[] {
  const q = normalizeQuery(query, 100).toLowerCase();
  const pool = [...normalizeRecentSearches(recent), ...extra.map((item) => normalizeQuery(item, 100)).filter(Boolean)];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of pool) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    if (q && !key.includes(q)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}
