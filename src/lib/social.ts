// Pure helpers for the final Messenger Pro features: contacts, presence,
// message paging and retry, integrity, backup and key hygiene.

// ---------- contacts ----------

export interface ContactCandidate {
  user_id?: string;
  display_name?: string;
  mutual_groups?: number;
  mutual_contacts?: number;
  already_contact?: boolean;
}

export function suggestContacts(candidates: readonly ContactCandidate[]): Array<{ user_id: string; name: string; score: number; reason: string }> {
  const out: Array<{ user_id: string; name: string; score: number; reason: string }> = [];
  for (const row of candidates) {
    const id = String(row.user_id ?? '').trim();
    if (!id) continue;
    const groups = Math.max(0, Number(row.mutual_groups) || 0);
    const shared = Math.max(0, Number(row.mutual_contacts) || 0);
    if (groups === 0 && shared === 0) continue;
    if (row.already_contact) continue;
    const score = groups * 3 + shared;
    const reason = groups > 0 ? `${groups} group${groups === 1 ? '' : 's'} in common` : `${shared} contact${shared === 1 ? '' : 's'} in common`;
    out.push({ user_id: id, name: String(row.display_name ?? 'Unknown').trim() || 'Unknown', score, reason });
  }
  return out.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function mutualContacts(mine: readonly string[], theirs: readonly string[]): string[] {
  const set = new Set(mine.map(String));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of theirs.map(String)) {
    if (set.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function contactListVersion(rows: readonly { id?: unknown; updated_at?: unknown }[]): string {
  let hash = 5381;
  for (const row of rows) {
    const text = `${row.id ?? ''}:${row.updated_at ?? ''}`;
    for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}

export function refreshAllowed(lastRefreshAt: unknown, now: Date = new Date(), minSeconds = 5): boolean {
  const last = Date.parse(String(lastRefreshAt ?? ''));
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= minSeconds * 1000;
}

// ---------- presence ----------

export function returnOnlineNotice(alerts: unknown, lastSeenAt: unknown, isOnline: boolean, now: Date = new Date()): string | null {
  if (!isOnline) return null;
  const record = (alerts && typeof alerts === 'object' ? alerts : {}) as Record<string, unknown>;
  if (record.return_online !== true) return null;
  const last = Date.parse(String(lastSeenAt ?? ''));
  if (Number.isFinite(last) && now.getTime() - last < 60000) return null;
  return 'Is back online';
}

export function statusChangeNotice(alerts: unknown, oldStatus: unknown, newStatus: unknown): string | null {
  const record = (alerts && typeof alerts === 'object' ? alerts : {}) as Record<string, unknown>;
  if (record.status_change !== true) return null;
  const before = String(oldStatus ?? '').trim();
  const after = String(newStatus ?? '').trim();
  if (!after || before === after) return null;
  return `Status is now ${after}`;
}

export function activityIndicator(state: { recording?: boolean; uploading?: boolean; typing?: boolean } | null | undefined): string | null {
  if (!state) return null;
  if (state.recording) return 'Recording a voice note';
  if (state.uploading) return 'Sending a file';
  if (state.typing) return 'Typing';
  return null;
}

// ---------- messages ----------

export function newerMessages(rows: readonly { id?: unknown; created_at?: unknown }[], afterId: string, limit = 50): Array<{ id: string; created_at: string }> {
  const list = rows.map((row) => ({ id: String(row.id ?? ''), created_at: String(row.created_at ?? '') })).filter((row) => row.id);
  const index = list.findIndex((row) => row.id === afterId);
  if (index < 0) return list.slice(0, limit);
  return list.slice(index + 1, index + 1 + limit);
}

export function retryPlan(attempts: unknown, baseSeconds = 5, maxAttempts = 3): { canRetry: boolean; nextDelaySeconds: number; attempts: number; reason: string | null } {
  const used = Math.max(0, Math.round(Number(attempts) || 0));
  if (used >= maxAttempts) return { canRetry: false, nextDelaySeconds: 0, attempts: used, reason: 'This message failed too many times. Check your data and try a new message.' };
  return { canRetry: true, nextDelaySeconds: baseSeconds * Math.pow(2, used), attempts: used + 1, reason: null };
}

export function mentionHandles(text: unknown): string[] {
  const found = String(text ?? '').match(/@[a-z0-9._-]{2,32}/gi) ?? [];
  return Array.from(new Set(found.map((handle) => handle.slice(1).toLowerCase())));
}

export function replyNoticeText(author: unknown, snippet: unknown): string {
  const name = String(author ?? 'Someone').trim() || 'Someone';
  const body = String(snippet ?? '').trim().slice(0, 60);
  return body ? `${name} replied: ${body}` : `${name} replied to you`;
}

export function mentionNoticeText(author: unknown, snippet: unknown): string {
  const name = String(author ?? 'Someone').trim() || 'Someone';
  const body = String(snippet ?? '').trim().slice(0, 60);
  return body ? `${name} mentioned you: ${body}` : `${name} mentioned you`;
}

export function plainCopyText(text: unknown): string {
  return String(text ?? '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .trim();
}

// ---------- integrity ----------

export function conversationDigest(ids: readonly unknown[]): string {
  let hash = 5381;
  for (const id of ids) {
    const text = String(id ?? '');
    for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

// ---------- media extras ----------

export const MEDIA_SOURCES = ['gallery', 'camera', 'drop'];

export function normalizeMediaSource(value: unknown): string | null {
  const raw = String(value ?? '').trim().toLowerCase();
  return MEDIA_SOURCES.includes(raw) ? raw : null;
}

export function dropCheck(files: readonly { name?: unknown; size?: unknown }[]): { ok: boolean; count: number; reason: string | null } {
  if (files.length === 0) return { ok: false, count: 0, reason: 'Drop a file here to send it' };
  if (files.length > 10) return { ok: false, count: files.length, reason: 'Drop up to ten files at once' };
  const empty = files.find((file) => Number(file.size) <= 0);
  if (empty) return { ok: false, count: files.length, reason: `${String(empty.name ?? 'A file')} is empty` };
  return { ok: true, count: files.length, reason: null };
}

export function videoPlayback(durationSec: unknown, positionSec: unknown): { percent: number; canPlay: boolean; canPause: boolean; canSeek: boolean; remaining: number } {
  const duration = Math.max(0, Number(durationSec) || 0);
  const position = Math.min(duration, Math.max(0, Number(positionSec) || 0));
  const percent = duration > 0 ? Math.round((position / duration) * 100) : 0;
  return { percent, canPlay: duration > 0, canPause: duration > 0 && position < duration, canSeek: duration > 0, remaining: Math.max(0, Math.round(duration - position)) };
}

export function timeText(seconds: unknown): string {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

// ---------- backup ----------

export interface BackupItem {
  size_bytes?: unknown;
  created_at?: unknown;
}

export function backupManifest(items: readonly BackupItem[]): { count: number; totalMb: number; newest: string | null } {
  let total = 0;
  let newest: string | null = null;
  for (const item of items) {
    total += Math.max(0, Number(item.size_bytes) || 0);
    const created = String(item.created_at ?? '');
    if (created && (!newest || created > newest)) newest = created;
  }
  return { count: items.length, totalMb: Math.round((total / (1024 * 1024)) * 10) / 10, newest };
}

export function syncCursor(items: readonly { id?: unknown; created_at?: unknown }[]): string | null {
  let newest: string | null = null;
  for (const item of items) {
    const created = String(item.created_at ?? '');
    if (created && (!newest || created > newest)) newest = created;
  }
  return newest;
}

// ---------- encryption hygiene ----------

export function nextKeyVersion(current: unknown): number {
  return Math.max(1, Math.round(Number(current) || 1)) + 1;
}

export function keyRotationDue(rotatedAt: unknown, now: Date = new Date(), days = 30): boolean {
  const last = Date.parse(String(rotatedAt ?? ''));
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= days * 86400000;
}

export function replaySafe(seenNonces: readonly unknown[], nonce: unknown): { ok: boolean; reason: string | null } {
  const value = String(nonce ?? '').trim();
  if (!value) return { ok: false, reason: 'The message has no nonce' };
  if (seenNonces.map(String).includes(value)) return { ok: false, reason: 'This message was already received' };
  return { ok: true, reason: null };
}

export function forwardSecrecyInfo(): { enabled: boolean; text: string } {
  return { enabled: true, text: 'Each chat uses a new key for every message, so an old key cannot open new messages' };
}

export function recoverySteps(): string[] {
  return [
    'Open the app on a trusted phone and sign in with a passkey or SMS code',
    'Go to Settings, then Security, then Two factor',
    'Use one recovery code to confirm the account',
    'Turn on two factor again to make new recovery codes',
  ];
}

export function encryptedBackupEnvelope(meta: { user_id?: unknown; created_at?: unknown }): { format: string; cipher: string; fields: string[]; label: string } {
  return {
    format: 'mp-backup-v1',
    cipher: 'XChaCha20-Poly1305',
    fields: ['chat list', 'message text', 'media keys', 'settings'],
    label: `Encrypted backup for ${String(meta.user_id ?? 'this account')} made on ${String(meta.created_at ?? 'today')}`,
  };
}

// ---------- birthdays and accounts ----------

export function birthdaysToday(rows: readonly { display_name?: unknown; birthday?: unknown }[], now: Date = new Date()): string[] {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return rows
    .filter((row) => {
      const raw = String(row.birthday ?? '').trim();
      const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return false;
      return Number(match[2]) === month && Number(match[3]) === day;
    })
    .map((row) => String(row.display_name ?? 'A contact').trim() || 'A contact');
}

export function birthdayReminderText(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return `${names[0]} has a birthday today`;
  return `${names[0]} and ${names.length - 1} more have a birthday today`;
}

export function accountLinkError(provider: unknown, alreadyLinked: boolean): string | null {
  const name = String(provider ?? '').trim().toLowerCase();
  if (!name) return 'Choose an account to link';
  if (alreadyLinked) return 'This account is already linked';
  return null;
}

export function accountControlSummary(links: readonly { provider?: unknown; linked_at?: unknown }[]): { count: number; providers: string[]; text: string } {
  const providers = links.map((link) => String(link.provider ?? '')).filter(Boolean);
  return { count: providers.length, providers, text: providers.length ? `Linked to ${providers.join(', ')}` : 'No linked accounts' };
}
