// Pure helpers for Messenger Pro stickers.

export const STICKER_RECENT_LIMIT = 12;
export const STICKER_TAG_MAX = 5;

export interface StickerRow {
  id?: string;
  pack_id?: string;
  emoji?: string;
  tags?: string;
  file_path?: string;
  favourite?: number;
  uses?: number;
  last_used_at?: string;
  [key: string]: unknown;
}

export function stickerTags(value: unknown): string[] {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',');
  const out: string[] = [];
  for (const item of list) {
    const tag = String(item ?? '').trim().toLowerCase().slice(0, 20);
    if (tag && !out.includes(tag) && out.length < STICKER_TAG_MAX) out.push(tag);
  }
  return out;
}

export function normalizeSticker(value: unknown): { emoji: string; tags: string[]; file_path: string } {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const emoji = String(record.emoji ?? '').trim().slice(0, 8);
  const path = String(record.file_path ?? record.filePath ?? '').trim().slice(0, 300);
  return { emoji: emoji || '🙂', tags: stickerTags(record.tags), file_path: path };
}

export function stickerError(value: unknown): string | null {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const emoji = String(record.emoji ?? '').trim();
  const path = String(record.file_path ?? record.filePath ?? '').trim();
  if (!emoji && !path) return 'Add an emoji or an image';
  if (path && !/^(https?:\/\/|\/)/.test(path)) return 'Image link is not safe';
  return null;
}

export function searchStickers(rows: readonly StickerRow[] | null | undefined, query: unknown): StickerRow[] {
  const words = String(query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return (rows || []).slice();
  return (rows || []).filter((row) => {
    const haystack = `${row.emoji ?? ''} ${row.tags ?? ''}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export function recentStickers(rows: readonly StickerRow[] | null | undefined, limit = STICKER_RECENT_LIMIT): StickerRow[] {
  const seen: string[] = [];
  const out: StickerRow[] = [];
  for (const row of [...(rows || [])].sort((a, b) => String(b.last_used_at ?? '').localeCompare(String(a.last_used_at ?? '')))) {
    const id = String(row.id ?? '');
    if (!id || seen.includes(id)) continue;
    seen.push(id);
    out.push(row);
    if (out.length >= Math.max(1, limit)) break;
  }
  return out;
}

export function favouriteStickers(rows: readonly StickerRow[] | null | undefined): StickerRow[] {
  return (rows || []).filter((row) => Number(row.favourite) === 1);
}

export function packName(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'My stickers';
}

export function packError(value: unknown, existing = 0): string | null {
  const name = String(value ?? '').trim();
  if (!name) return 'Give the sticker pack a name';
  if (existing >= 20) return 'You can keep 20 sticker packs';
  return null;
}
