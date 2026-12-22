// Pure helpers for Messenger Pro status updates (stories).
// No network, no storage side effects beyond the optional duration helpers.

export type StatusKind = 'text' | 'image' | 'video';

export type StatusAudienceMode =
  | 'all_contacts'
  | 'contacts_except'
  | 'only_share_with'
  | 'all'
  | 'everyone'
  | 'contacts'
  | 'custom';

export interface StatusLike {
  id?: string;
  status_id?: string;
  user_id?: string;
  owner_id?: string;
  author_id?: string;
  kind?: StatusKind | string;
  media_type?: string;
  body?: string | null;
  content?: string | null;
  media_path?: string | null;
  background?: string | null;
  bg_color?: string | null;
  font_size?: string | null;
  font_style?: string | null;
  created_at?: string | number | Date | null;
  expires_at?: string | number | Date | null;
  audience?: StatusAudienceMode | string | null;
  audience_exceptions?: unknown;
  exceptions?: unknown;
  excluded?: unknown;
  allowed?: unknown;
  included?: unknown;
  audience_list?: unknown;
  duration_hours?: number | string | null;
  [key: string]: unknown;
}

export const STATUS_DURATIONS = [6, 12, 24] as const;
export const STATUS_DURATION_OPTIONS = [6, 12, 24] as const;
export const STATUS_DEFAULT_DURATION_HOURS = 24;
export const STATUS_DEFAULT_DURATION = 24;
export const STATUS_EXPIRY_HOURS_DEFAULT = 24;
export const STATUS_REPLY_QUOTE = 'Replied to your status';
export const STATUS_DURATION_STORAGE_KEY = 'mp_status_duration_hours';

function toTime(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value > 1e12 ? value : value * (value < 1e10 ? 1000 : 1);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return Date.now();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && trimmed === String(numeric)) {
      return numeric > 1e12 ? numeric : numeric * (numeric < 1e10 ? 1000 : 1);
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function toDate(value: unknown): Date {
  return new Date(toTime(value));
}

export function normalizeStatusDuration(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return STATUS_DEFAULT_DURATION_HOURS;
  if ((STATUS_DURATIONS as readonly number[]).includes(n)) return n;
  if (n <= 6) return 6;
  if (n >= 24) return 24;
  // nearest option
  return STATUS_DURATIONS.reduce((best, option) =>
    Math.abs(option - n) < Math.abs(best - n) ? option : best
  , STATUS_DEFAULT_DURATION_HOURS);
}

export function isValidStatusDuration(value: unknown): boolean {
  return (STATUS_DURATIONS as readonly number[]).includes(Number(value));
}

export function statusDurationMs(hours: unknown): number {
  return normalizeStatusDuration(hours) * 60 * 60 * 1000;
}

export function statusExpiresAt(
  createdAt: unknown = new Date(),
  durationHours: unknown = STATUS_DEFAULT_DURATION_HOURS
): string {
  const base = toDate(createdAt);
  return new Date(base.getTime() + statusDurationMs(durationHours)).toISOString();
}

export function computeExpiry(createdAt: unknown, durationHours?: unknown): string {
  return statusExpiresAt(createdAt, durationHours ?? STATUS_DEFAULT_DURATION_HOURS);
}

export function computeExpiresAt(createdAt: unknown, durationHours?: unknown): string {
  return statusExpiresAt(createdAt, durationHours ?? STATUS_DEFAULT_DURATION_HOURS);
}

export function expiresAtFor(createdAt: unknown, durationHours?: unknown): string {
  return statusExpiresAt(createdAt, durationHours ?? STATUS_DEFAULT_DURATION_HOURS);
}

export function isStatusExpired(status: StatusLike | unknown, now: unknown = Date.now()): boolean {
  const record = (status && typeof status === 'object' ? status : {}) as StatusLike;
  const expiry = record.expires_at ?? record.expiresAt ?? status;
  return toTime(expiry) <= toTime(now);
}

export function isExpired(status: StatusLike | unknown, now?: unknown): boolean {
  return isStatusExpired(status, now);
}

export function isStatusActive(status: StatusLike | unknown, now: unknown = Date.now()): boolean {
  return !isStatusExpired(status, now);
}

export function isActiveStatus(status: StatusLike | unknown, now?: unknown): boolean {
  return isStatusActive(status, now);
}

export function filterActiveStatuses<T = StatusLike>(statuses: readonly T[] | null | undefined, now: unknown = Date.now()): T[] {
  return (statuses || []).filter((status) => isStatusActive(status as StatusLike, now));
}

export function filterNonExpired<T = StatusLike>(statuses: readonly T[] | null | undefined, now?: unknown): T[] {
  return filterActiveStatuses(statuses, now);
}

export function filterExpired<T = StatusLike>(statuses: readonly T[] | null | undefined, now?: unknown): T[] {
  return (statuses || []).filter((status) => isStatusExpired(status as StatusLike, now));
}

function normalizeContacts(contacts: unknown): string[] {
  if (!contacts) return [];
  if (Array.isArray(contacts)) {
    return contacts
      .map((entry) => {
        if (typeof entry === 'string') return entry;
        if (entry && typeof entry === 'object') {
          const record = entry as Record<string, unknown>;
          return String(record.id ?? record.user_id ?? record.contact_user_id ?? record.userId ?? '');
        }
        return String(entry ?? '');
      })
      .filter(Boolean);
  }
  if (typeof contacts === 'object') {
    const record = contacts as Record<string, unknown>;
    return normalizeContacts(record.contacts ?? record.contactIds ?? record.ids ?? record.members);
  }
  return [String(contacts)];
}

function statusOwner(status: StatusLike): string {
  return String(status.user_id ?? status.owner_id ?? status.author_id ?? status.userId ?? '');
}

function statusAudience(status: StatusLike): string {
  return String(status.audience ?? status.audience_mode ?? status.privacy ?? 'all_contacts').toLowerCase();
}

function normalizeAudienceMode(value: unknown): 'all_contacts' | 'contacts_except' | 'only_share_with' {
  const v = String(value ?? '').toLowerCase();
  if (v.includes('except')) return 'contacts_except';
  if (v.includes('only') || v.includes('custom') || v.includes('selected')) return 'only_share_with';
  return 'all_contacts';
}

function statusExceptions(status: StatusLike): string[] {
  const raw =
    status.audience_exceptions ??
    status.exceptions ??
    status.excluded ??
    status.blocked ??
    status.exception_list ??
    null;
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function statusAllowed(status: StatusLike): string[] {
  const raw =
    status.allowed ??
    status.included ??
    status.audience_list ??
    status.shared_with ??
    status.allow_list ??
    null;
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string') {
    return raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function isInAudience(
  status: StatusLike | unknown,
  viewerId: unknown,
  contactsOrContext: unknown = undefined,
  exceptionsArg: unknown = undefined
): boolean {
  const record = (status && typeof status === 'object' ? status : {}) as StatusLike;
  const viewer = String(viewerId ?? '');
  const owner = statusOwner(record);
  if (!viewer) return false;
  if (owner && viewer === owner) return true;

  let contacts = contactsOrContext;
  let exceptions = exceptionsArg;
  if (contactsOrContext && typeof contactsOrContext === 'object' && !Array.isArray(contactsOrContext)) {
    const ctx = contactsOrContext as Record<string, unknown>;
    contacts = ctx.contacts ?? ctx.contactIds ?? ctx.ids ?? ctx.members ?? contacts;
    exceptions = exceptions ?? ctx.exceptions ?? ctx.excluded ?? ctx.blocked;
  }

  const contactIds = normalizeContacts(contacts);
  const hasContacts = contactIds.length > 0;
  const isContact = hasContacts ? contactIds.includes(viewer) : true;

  const mode = normalizeAudienceMode(statusAudience(record));
  const ex = exceptions !== undefined && exceptions !== null ? normalizeContacts(exceptions) : statusExceptions(record);
  const allowed = statusAllowed(record);

  if (mode === 'all_contacts') {
    if (!isContact) return false;
    if (ex.includes(viewer)) return false;
    return true;
  }
  if (mode === 'contacts_except') {
    if (!isContact) return false;
    return !ex.includes(viewer);
  }
  if (mode === 'only_share_with') {
    const list = allowed.length ? allowed : ex;
    return list.includes(viewer);
  }
  return isContact;
}

export function canViewStatus(
  status: StatusLike | unknown,
  viewerId: unknown,
  contactsOrContext?: unknown,
  exceptionsArg?: unknown
): boolean {
  return isInAudience(status, viewerId, contactsOrContext, exceptionsArg);
}

export function audienceAllows(...args: unknown[]): boolean {
  return isInAudience(args[0], args[1], args[2], args[3]);
}

export function statusVisibleTo(...args: unknown[]): boolean {
  return isInAudience(args[0], args[1], args[2], args[3]);
}

export function filterStatusesByAudience<T = StatusLike>(
  statuses: readonly T[] | null | undefined,
  viewerId: unknown,
  contactsOrContext?: unknown,
  exceptionsArg?: unknown
): T[] {
  return (statuses || []).filter((status) => isInAudience(status as StatusLike, viewerId, contactsOrContext, exceptionsArg));
}

export function filterAudienceStatuses<T = StatusLike>(...args: unknown[]): T[] {
  return filterStatusesByAudience(args[0] as readonly T[], args[1], args[2], args[3]);
}

export function filterByAudience<T = StatusLike>(...args: unknown[]): T[] {
  return filterStatusesByAudience(args[0] as readonly T[], args[1], args[2], args[3]);
}

export function applyAudienceFilter<T = StatusLike>(...args: unknown[]): T[] {
  return filterStatusesByAudience(args[0] as readonly T[], args[1], args[2], args[3]);
}

export function audienceFilter<T = StatusLike>(...args: unknown[]): T[] {
  return filterStatusesByAudience(args[0] as readonly T[], args[1], args[2], args[3]);
}

export function filterVisibleStatuses<T = StatusLike>(...args: unknown[]): T[] {
  return filterStatusesByAudience(args[0] as readonly T[], args[1], args[2], args[3]);
}

// Sequence helpers
export function statusUserId(status: StatusLike): string {
  return statusOwner(status);
}

export function groupStatusesByUser<T = StatusLike>(statuses: readonly T[] | null | undefined): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const status of statuses || []) {
    const key = statusUserId(status as StatusLike) || 'unknown';
    (groups[key] ||= []).push(status);
  }
  return groups;
}

export function sortByCreatedAt<T = StatusLike>(statuses: readonly T[] | null | undefined, direction: 'asc' | 'desc' = 'asc'): T[] {
  const copy = [...(statuses || [])];
  copy.sort((a, b) => {
    const diff = toTime((a as StatusLike).created_at) - toTime((b as StatusLike).created_at);
    return direction === 'asc' ? diff : -diff;
  });
  return copy;
}

export function orderStatusUpdates<T = StatusLike>(statuses: readonly T[] | null | undefined): T[] {
  return sortByCreatedAt(statuses, 'asc');
}

export function sortStatusesNewestFirst<T = StatusLike>(statuses: readonly T[] | null | undefined): T[] {
  return sortByCreatedAt(statuses, 'desc');
}

export function nextStatusIndex(currentIndex: unknown, total: unknown): number | null {
  const current = Number(currentIndex);
  const count = Number(total);
  if (!Number.isFinite(current) || !Number.isFinite(count) || count <= 0) return null;
  const next = current + 1;
  return next < count ? next : null;
}

export function previousStatusIndex(currentIndex: unknown, total: unknown): number | null {
  const current = Number(currentIndex);
  const count = Number(total);
  if (!Number.isFinite(current) || !Number.isFinite(count) || count <= 0) return null;
  const prev = current - 1;
  return prev >= 0 ? prev : null;
}

export function nextStatus(currentIndex: unknown, total: unknown): number | null {
  return nextStatusIndex(currentIndex, total);
}

export function previousStatus(currentIndex: unknown, total: unknown): number | null {
  return previousStatusIndex(currentIndex, total);
}

export function goForward(currentIndex: unknown, total: unknown): number | null {
  return nextStatusIndex(currentIndex, total);
}

export function goBack(currentIndex: unknown, total: unknown): number | null {
  return previousStatusIndex(currentIndex, total);
}

export function advanceStatus(currentIndex: unknown, total: unknown, direction: 'next' | 'prev' | 'forward' | 'back' = 'next'): number | null {
  return direction === 'prev' || direction === 'back'
    ? previousStatusIndex(currentIndex, total)
    : nextStatusIndex(currentIndex, total);
}

// Progress bar positions (left offsets as percentages).
export function progressBarPositions(count: unknown, currentIndex?: unknown, progress?: unknown): number[] {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  // If only count is provided, return left offsets for each bar.
  if (currentIndex === undefined) {
    if (n <= 1) return n === 1 ? [0] : [];
    return Array.from({ length: n }, (_, i) => (i / n) * 100);
  }
  // Otherwise return fill percentages.
  const ci = Number(currentIndex);
  const p = Number(progress ?? 0);
  const result: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (i < ci) result.push(100);
    else if (i === ci) result.push(Math.max(0, Math.min(100, p)));
    else result.push(0);
  }
  return result;
}

export function progressPositions(...args: unknown[]): number[] {
  return progressBarPositions(args[0], args[1], args[2]);
}

export function progressSegments(...args: unknown[]): number[] {
  return progressBarPositions(args[0], args[1], args[2]);
}

export function progressBarWidths(count: unknown, currentIndex: unknown = 0, progress: unknown = 0): number[] {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const ci = Number(currentIndex);
  const p = Number(progress ?? 0);
  const result: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (i < ci) result.push(100);
    else if (i === ci) result.push(Math.max(0, Math.min(100, p)));
    else result.push(0);
  }
  return result;
}

export function progressBarFills(...args: unknown[]): number[] {
  return progressBarWidths(args[0], args[1], args[2]);
}

export function progressFills(...args: unknown[]): number[] {
  return progressBarWidths(args[0], args[1], args[2]);
}

export function progressBarOffsets(count: unknown): number[] {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 1) return n === 1 ? [0] : [];
  return Array.from({ length: n }, (_, i) => (i / n) * 100);
}

// Reply helpers
export function statusReplyQuote(): string {
  return STATUS_REPLY_QUOTE;
}

export function formatStatusReply(text: unknown): string {
  return String(text ?? '');
}

export function buildStatusReply(text: unknown, statusId?: unknown): Record<string, unknown> {
  return {
    body: String(text ?? ''),
    quoted: STATUS_REPLY_QUOTE,
    reply_to_status_id: statusId ?? null,
    msg_type: 'text',
  };
}

export function createStatusReply(text: unknown, statusId?: unknown): Record<string, unknown> {
  return buildStatusReply(text, statusId);
}

export function createStatusReplyMessage(text: unknown, statusId?: unknown): Record<string, unknown> {
  return { ...buildStatusReply(text, statusId), msg_type: 'text' };
}

export function statusReplyBody(text: unknown): string {
  return String(text ?? '');
}

// Duration settings
export function loadStatusDuration(): number {
  try {
    if (typeof localStorage === 'undefined') return STATUS_DEFAULT_DURATION_HOURS;
    const raw = localStorage.getItem(STATUS_DURATION_STORAGE_KEY);
    return normalizeStatusDuration(raw);
  } catch {
    return STATUS_DEFAULT_DURATION_HOURS;
  }
}

export function saveStatusDuration(hours: unknown): number {
  const value = normalizeStatusDuration(hours);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STATUS_DURATION_STORAGE_KEY, String(value));
    }
  } catch {
    // ignore
  }
  return value;
}

export function statusDurationSetting(hours?: unknown): number {
  if (hours === undefined) return loadStatusDuration();
  return saveStatusDuration(hours);
}

// Aliases for compatibility.
export const isStatusExpiredAlias = isStatusExpired;
export const statusIsExpired = isStatusExpired;
export const statusIsActive = isStatusActive;
export const activeStatuses = filterActiveStatuses;
export const visibleStatuses = filterActiveStatuses;
export const filterActive = filterActiveStatuses;
export const audienceFilterStatuses = filterStatusesByAudience;
export const filterByAudienceStatuses = filterStatusesByAudience;
export const groupByUser = groupStatusesByUser;
export const groupStatuses = groupStatusesByUser;
export const orderStatuses = orderStatusUpdates;
export const sortStatuses = sortByCreatedAt;
export const nextStatusUpdate = nextStatusIndex;
export const previousStatusUpdate = previousStatusIndex;
export const forwardStatus = goForward;
export const backwardStatus = goBack;
export const progressPosition = progressBarPositions;
export const progressPositionsFor = progressBarPositions;
export const replyToStatus = buildStatusReply;
export const statusReply = buildStatusReply;
export const createReply = createStatusReply;
export const replyQuote = statusReplyQuote;
export const repliedToYourStatus = STATUS_REPLY_QUOTE;
export const durationOptions = STATUS_DURATION_OPTIONS;
export const statusDurations = STATUS_DURATIONS;

export default {
  STATUS_DURATIONS,
  STATUS_DURATION_OPTIONS,
  STATUS_DEFAULT_DURATION_HOURS,
  STATUS_REPLY_QUOTE,
  STATUS_DURATION_STORAGE_KEY,
  normalizeStatusDuration,
  isValidStatusDuration,
  statusDurationMs,
  statusExpiresAt,
  isStatusExpired,
  isStatusActive,
  filterActiveStatuses,
  isInAudience,
  canViewStatus,
  filterStatusesByAudience,
  groupStatusesByUser,
  orderStatusUpdates,
  nextStatusIndex,
  previousStatusIndex,
  progressBarPositions,
  progressBarWidths,
  buildStatusReply,
  loadStatusDuration,
  saveStatusDuration,
};
