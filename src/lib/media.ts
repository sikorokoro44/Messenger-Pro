// Pure helpers for the Messenger Pro media pipeline: images, video, audio,
// documents and upload jobs.

export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'archive' | 'other';

export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'bmp'];
export const VIDEO_EXT = ['mp4', 'mov', 'm4v', 'webm', '3gp', 'mkv'];
export const AUDIO_EXT = ['m4a', 'mp3', 'ogg', 'opus', 'aac', 'wav', 'amr'];
export const DOC_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'rtf', 'odt'];
export const ARCHIVE_EXT = ['zip', 'rar', '7z', 'tar', 'gz'];

export const SIZE_LIMIT_MB: Record<MediaKind, number> = {
  image: 16,
  video: 64,
  audio: 16,
  document: 32,
  archive: 32,
  other: 16,
};

export function extensionOf(filename: unknown): string {
  const name = String(filename ?? '').trim().toLowerCase();
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1);
}

export function detectKind(filename: unknown, mime?: unknown): MediaKind {
  const ext = extensionOf(filename);
  const type = String(mime ?? '').toLowerCase();
  if (IMAGE_EXT.includes(ext) || type.startsWith('image/')) return 'image';
  if (VIDEO_EXT.includes(ext) || type.startsWith('video/')) return 'video';
  if (AUDIO_EXT.includes(ext) || type.startsWith('audio/')) return 'audio';
  if (ARCHIVE_EXT.includes(ext)) return 'archive';
  if (DOC_EXT.includes(ext) || type.startsWith('application/pdf') || type.startsWith('text/')) return 'document';
  return 'other';
}

export const ALLOWED_EXT = [...IMAGE_EXT, ...VIDEO_EXT, ...AUDIO_EXT, ...DOC_EXT, ...ARCHIVE_EXT];

export function fileCheck(filename: unknown, sizeBytes: unknown, mime?: unknown): { ok: boolean; kind: MediaKind; limitMb: number; reason: string | null } {
  const kind = detectKind(filename, mime);
  const limit = SIZE_LIMIT_MB[kind];
  const name = String(filename ?? '').trim();
  if (!name) return { ok: false, kind, limitMb: limit, reason: 'The file has no name' };
  const ext = extensionOf(name);
  if (!ext) return { ok: false, kind, limitMb: limit, reason: 'The file has no extension' };
  if (!ALLOWED_EXT.includes(ext)) return { ok: false, kind, limitMb: limit, reason: `Files of type ${ext} are not allowed` };
  const mb = Number(sizeBytes) / (1024 * 1024);
  if (!Number.isFinite(mb) || mb <= 0) return { ok: false, kind, limitMb: limit, reason: 'The file is empty' };
  if (mb > limit) return { ok: false, kind, limitMb: limit, reason: `Keep ${kind} files under ${limit} MB` };
  return { ok: true, kind, limitMb: limit, reason: null };
}

export function sizeText(bytes: unknown): string {
  const value = Math.max(0, Number(bytes) || 0);
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${Math.round(value)} B`;
}

export function previewable(kind: MediaKind): boolean {
  return kind === 'image' || kind === 'video' || kind === 'audio' || kind === 'document';
}

// Images
export const ROTATION_CHOICES = [0, 90, 180, 270];

export function normalizeRotation(value: unknown): number {
  const deg = Math.round(Number(value) || 0);
  const wrapped = ((deg % 360) + 360) % 360;
  return ROTATION_CHOICES.includes(wrapped) ? wrapped : 0;
}

export interface ImageEdit {
  rotate: number;
  annotate: string | null;
  markup: string | null;
  crop: { x: number; y: number; w: number; h: number } | null;
}

export function validateImageEdit(input: unknown): { ok: boolean; edit: ImageEdit; error: string | null } {
  const record = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const edit: ImageEdit = { rotate: normalizeRotation(record.rotate), annotate: null, markup: null, crop: null };
  if (record.annotate !== undefined && record.annotate !== null) {
    const text = String(record.annotate).trim().slice(0, 160);
    if (text) edit.annotate = text;
  }
  if (record.markup !== undefined && record.markup !== null) {
    const text = String(record.markup).trim().slice(0, 500);
    if (!text) return { ok: false, edit, error: 'The drawing is empty' };
    edit.markup = text;
  }
  if (record.crop && typeof record.crop === 'object') {
    const crop = record.crop as Record<string, unknown>;
    const x = Number(crop.x);
    const y = Number(crop.y);
    const w = Number(crop.w);
    const h = Number(crop.h);
    if ([x, y, w, h].some((v) => !Number.isFinite(v) || v < 0) || w <= 0 || h <= 0) {
      return { ok: false, edit, error: 'The crop area is not valid' };
    }
    edit.crop = { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }
  return { ok: true, edit, error: null };
}

export const METADATA_FIELDS = ['gps', 'camera_model', 'serial', 'date_taken', 'software', 'owner_name'];

export function stripMetadataFields(): { stripped: string[]; text: string } {
  return { stripped: [...METADATA_FIELDS], text: 'Location, camera and owner data are removed before the photo is sent' };
}

export const DOWNLOAD_POLICIES = ['everyone', 'chat', 'nobody'];

export function normalizeDownloadPolicy(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'everyone' || raw === 'all') return 'everyone';
  if (raw === 'nobody' || raw === 'none' || raw === 'off') return 'nobody';
  return 'chat';
}

export function canDownload(policy: unknown, isChatMember: boolean): boolean {
  const value = normalizeDownloadPolicy(policy);
  if (value === 'everyone') return true;
  if (value === 'nobody') return false;
  return isChatMember;
}

export function isGalleryMedia(mime: unknown): boolean {
  const type = String(mime ?? '').toLowerCase();
  return type.startsWith('image/') || type.startsWith('video/');
}

export const MULTI_IMAGE_LIMIT = 10;

// Video
export const VIDEO_QUALITIES = ['144p', '360p', '480p', '720p'];
export const PLAYBACK_SPEEDS = [0.5, 1, 1.25, 1.5, 2];
export const CAPTION_FORMATS = ['vtt', 'srt'];

export function normalizeVideoQuality(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return VIDEO_QUALITIES.includes(raw) ? raw : '360p';
}

export function normalizeSpeed(value: unknown): number {
  const speed = Number(value);
  return PLAYBACK_SPEEDS.includes(speed) ? speed : 1;
}

export function trimWindow(startSec: unknown, endSec: unknown, durationSec: unknown): { ok: boolean; start: number; end: number; reason: string | null } {
  const duration = Math.max(0, Number(durationSec) || 0);
  const start = Math.max(0, Number(startSec) || 0);
  const end = Number(endSec) === undefined ? duration : Math.max(0, Number(endSec) || 0);
  if (duration <= 0) return { ok: false, start, end, reason: 'The video length is not known' };
  if (end <= start) return { ok: false, start, end, reason: 'The end must come after the start' };
  if (end > duration + 0.5) return { ok: false, start, end, reason: 'The end is past the video' };
  if (end - start < 1) return { ok: false, start, end, reason: 'Keep at least one second' };
  return { ok: true, start, end, reason: null };
}

export function videoCompressionPlan(quality: unknown, durationSec: unknown): { quality: string; bitrateKbps: number; estimatedMb: number } {
  const q = normalizeVideoQuality(quality);
  const bitrate = q === '144p' ? 120 : q === '360p' ? 400 : q === '480p' ? 800 : 1600;
  const seconds = Math.max(0, Number(durationSec) || 0);
  return { quality: q, bitrateKbps: bitrate, estimatedMb: Math.round(((bitrate * seconds) / 8 / 1024) * 10) / 10 };
}

export function captionTrack(file: unknown): { ok: boolean; format: string | null; reason: string | null } {
  const ext = extensionOf(file);
  if (!CAPTION_FORMATS.includes(ext)) return { ok: false, format: null, reason: 'Captions must be a vtt or srt file' };
  return { ok: true, format: ext, reason: null };
}

// Audio
export const AUDIO_BITRATES = [32, 64, 96, 128];

export function normalizeBitrate(value: unknown): number {
  const rate = Math.round(Number(value) || 0);
  return AUDIO_BITRATES.includes(rate) ? rate : 64;
}

export function recordingIndicator(startedAt: unknown, stoppedAt: unknown, now: Date = new Date()): { recording: boolean; seconds: number } {
  const started = Date.parse(String(startedAt ?? ''));
  if (!Number.isFinite(started)) return { recording: false, seconds: 0 };
  const stopped = Date.parse(String(stoppedAt ?? ''));
  const end = Number.isFinite(stopped) ? stopped : now.getTime();
  return { recording: !Number.isFinite(stopped), seconds: Math.max(0, Math.round((end - started) / 1000)) };
}

export const MAX_VOICE_FORWARD = 5;

// Upload jobs
export type JobStatus = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled';

export function normalizeJobStatus(value: unknown): JobStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (['queued', 'running', 'paused', 'done', 'failed', 'cancelled'].includes(raw)) return raw as JobStatus;
  return 'queued';
}

export function jobProgress(bytesDone: unknown, bytesTotal: unknown): { percent: number; text: string; complete: boolean } {
  const done = Math.max(0, Number(bytesDone) || 0);
  const total = Math.max(0, Number(bytesTotal) || 0);
  if (total <= 0) return { percent: 0, text: 'Waiting', complete: false };
  const percent = Math.min(100, Math.round((done / total) * 100));
  return { percent, text: `${percent}%`, complete: percent >= 100 };
}

export function resumeOffset(bytesDone: unknown, bytesTotal: unknown): { offset: number; restart: boolean } {
  const done = Math.max(0, Number(bytesDone) || 0);
  const total = Math.max(0, Number(bytesTotal) || 0);
  if (done <= 0 || done >= total) return { offset: 0, restart: done >= total ? false : true };
  return { offset: done, restart: false };
}

export function nextJobStatus(current: unknown, action: unknown): { ok: boolean; status: JobStatus; reason: string | null } {
  const now = normalizeJobStatus(current);
  const verb = String(action ?? '').trim().toLowerCase();
  if (verb === 'cancel') {
    if (now === 'done') return { ok: false, status: now, reason: 'This transfer is already finished' };
    return { ok: true, status: 'cancelled', reason: null };
  }
  if (verb === 'pause') {
    if (now !== 'running' && now !== 'queued') return { ok: false, status: now, reason: 'Only a running transfer can pause' };
    return { ok: true, status: 'paused', reason: null };
  }
  if (verb === 'resume') {
    if (now !== 'paused' && now !== 'failed') return { ok: false, status: now, reason: 'Only a paused or failed transfer can resume' };
    return { ok: true, status: 'running', reason: null };
  }
  if (verb === 'start') {
    if (now !== 'queued') return { ok: false, status: now, reason: 'This transfer already started' };
    return { ok: true, status: 'running', reason: null };
  }
  if (verb === 'finish') return { ok: true, status: 'done', reason: null };
  if (verb === 'fail') return { ok: true, status: 'failed', reason: null };
  return { ok: false, status: now, reason: 'Unknown action' };
}

// Files
export function renameCheck(name: unknown): { ok: boolean; name: string; reason: string | null } {
  const clean = String(name ?? '').trim().replace(/[\\/]/g, '-');
  if (!clean) return { ok: false, name: '', reason: 'Give the file a name' };
  if (clean.length > 120) return { ok: false, name: clean.slice(0, 120), reason: 'Keep the name under 120 letters' };
  if (!extensionOf(clean)) return { ok: false, name: clean, reason: 'Keep the file extension' };
  return { ok: true, name: clean, reason: null };
}

export function fileTypeLabel(kind: MediaKind): string {
  const labels: Record<MediaKind, string> = {
    image: 'Photo',
    video: 'Video',
    audio: 'Voice or audio',
    document: 'Document',
    archive: 'Archive',
    other: 'File',
  };
  return labels[kind];
}

export function multipleSelectionCheck(count: unknown, kind: MediaKind): { ok: boolean; limit: number; reason: string | null } {
  const used = Math.max(0, Math.round(Number(count) || 0));
  const limit = kind === 'image' ? MULTI_IMAGE_LIMIT : kind === 'document' ? 5 : 1;
  if (used === 0) return { ok: false, limit, reason: 'Choose at least one file' };
  if (used > limit) return { ok: false, limit, reason: `Choose up to ${limit} ${kind} files at once` };
  return { ok: true, limit, reason: null };
}

export function uploadPlan(files: readonly { size?: unknown }[], chunkMb = 4): { count: number; totalMb: number; chunks: number } {
  const chunk = Math.max(1, Number(chunkMb) || 4) * 1024 * 1024;
  let total = 0;
  let chunks = 0;
  for (const file of files) {
    const size = Math.max(0, Number(file.size) || 0);
    total += size;
    chunks += Math.ceil(size / chunk);
  }
  return { count: files.length, totalMb: Math.round((total / (1024 * 1024)) * 10) / 10, chunks };
}
