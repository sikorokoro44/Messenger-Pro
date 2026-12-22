// Pure helpers for the Messenger Pro media library and attachments.

export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;
export const MEDIA_KINDS = ['photo', 'video', 'audio', 'document'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

export const BLOCKED_EXTENSIONS = ['exe', 'bat', 'cmd', 'msi', 'scr', 'vbs', 'js', 'jar', 'com', 'ps1', 'apk'];

export function extensionOf(name: unknown): string {
  const clean = String(name ?? '').trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot > 0 ? clean.slice(dot + 1) : '';
}

export function isBlockedFile(name: unknown): boolean {
  return BLOCKED_EXTENSIONS.includes(extensionOf(name));
}

export function attachmentError(input: { name?: unknown; size?: unknown; mime?: unknown } | null | undefined): string | null {
  if (!input) return 'No file';
  const size = Number(input.size) || 0;
  if (size <= 0) return 'Empty file';
  if (size > ATTACHMENT_MAX_BYTES) return 'File is larger than 25 MB';
  if (isBlockedFile(input.name)) return 'This file type is not allowed';
  const mime = String(input.mime ?? '').toLowerCase();
  if (mime.startsWith('text/html') || mime.includes('javascript')) return 'This file type is not allowed';
  return null;
}

export function mediaKindOf(mime: unknown, name: unknown): MediaKind {
  const type = String(mime ?? '').toLowerCase();
  if (type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'].includes(extensionOf(name))) return 'photo';
  if (type.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv'].includes(extensionOf(name))) return 'video';
  if (type.startsWith('audio/') || ['mp3', 'ogg', 'm4a', 'wav', 'opus'].includes(extensionOf(name))) return 'audio';
  return 'document';
}

export function normalizeMediaFilter(value: unknown): 'all' | MediaKind {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'all' || !raw) return 'all';
  if (MEDIA_KINDS.includes(raw as MediaKind)) return raw as MediaKind;
  if (raw === 'photos' || raw === 'image') return 'photo';
  if (raw === 'videos') return 'video';
  if (raw === 'audio' || raw === 'voice') return 'audio';
  if (raw === 'documents' || raw === 'files' || raw === 'document') return 'document';
  return 'all';
}

export interface MediaRow {
  id?: string;
  mime_type?: string;
  file_name?: string;
  size_bytes?: number;
  created_at?: string;
  [key: string]: unknown;
}

export function mediaItems(rows: readonly MediaRow[] | null | undefined, filter: unknown = 'all'): Array<MediaRow & { kind: MediaKind }> {
  const wanted = normalizeMediaFilter(filter);
  return (rows || [])
    .map((row) => ({ ...row, kind: mediaKindOf(row.mime_type, row.file_name) }))
    .filter((row) => wanted === 'all' || row.kind === wanted);
}

export function monthKey(value: unknown): string {
  const raw = String(value ?? '').trim();
  const date = raw ? new Date(raw) : new Date();
  if (Number.isNaN(date.getTime())) return 'unknown';
  return date.toISOString().slice(0, 7);
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const index = Number(month) - 1;
  if (!year || !months[index]) return 'Unknown date';
  return `${months[index]} ${year}`;
}

export function groupByMonth(rows: readonly MediaRow[] | null | undefined): Array<{ key: string; label: string; items: MediaRow[] }> {
  const groups: Record<string, MediaRow[]> = {};
  for (const row of rows || []) {
    const key = monthKey(row.created_at);
    groups[key] = groups[key] || [];
    groups[key].push(row);
  }
  return Object.keys(groups)
    .sort((a, b) => (a < b ? 1 : -1))
    .map((key) => ({ key, label: monthLabel(key), items: groups[key] }));
}

export function forwardedTargets(value: unknown, limit = 20): string[] {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',');
  const out: string[] = [];
  for (const item of list) {
    const id = String(item ?? '').trim();
    if (id && !out.includes(id) && out.length < limit) out.push(id);
  }
  return out;
}

export function captionText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 1024);
}

export function shouldWarnLargeMedia(sizeBytes: unknown, network: unknown): string | null {
  const size = Math.max(0, Number(sizeBytes) || 0);
  const net = String(network ?? '').trim().toLowerCase();
  if (size < 5 * 1024 * 1024) return null;
  const mb = (size / (1024 * 1024)).toFixed(1);
  if (net === 'mobile' || net === 'cellular') return `This file is ${mb} MB. Mobile data will be used.`;
  return `This file is ${mb} MB. It may take time to send.`;
}

export function exportManifest(rows: readonly MediaRow[] | null | undefined): { count: number; total_bytes: number; by_kind: Record<string, number> } {
  const byKind: Record<string, number> = { photo: 0, video: 0, audio: 0, document: 0 };
  let total = 0;
  for (const row of rows || []) {
    const kind = mediaKindOf(row.mime_type, row.file_name);
    const size = Math.max(0, Number(row.size_bytes) || 0);
    byKind[kind] += size;
    total += size;
  }
  return { count: (rows || []).length, total_bytes: total, by_kind: byKind };
}
