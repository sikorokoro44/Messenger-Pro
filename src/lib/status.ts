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

// ---------------------------------------------------------------------------
// Status updates part 2: custom audience, view notices, reactions, sharing,
// muting, archiving, saving, captions, stickers and text status options.
// ---------------------------------------------------------------------------

export const STATUS_PART2 = true;
export const STATUS_CAPTION_MAX_LENGTH = 200;
export const STATUS_CAPTION_LIMIT = 200;
export const MAX_STATUS_CAPTION_LENGTH = 200;
export const STATUS_STICKER_LIMIT = 12;
export const STATUS_TEXT_BACKGROUNDS = [
  '#5b7c99', '#6b8e7f', '#8a7f9b', '#9b7f6b', '#7f8fa6', '#6f9b8a',
  '#9a8f7f', '#7f7f9b', '#8f7f9b', '#7f9b8f', '#9b8f7f', '#7f8f9b',
] as const;
export const STATUS_TEXT_FONTS = ['system', 'serif', 'rounded', 'mono'] as const;
export const STATUS_REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '👏', '🔥'] as const;

export function statusAudienceList(status: StatusLike | unknown): string[] {
  return statusAllowed(status as StatusLike);
}
export const audienceList = statusAudienceList;
export const getAllowedAudience = statusAudienceList;
export const statusAllowedList = statusAudienceList;
export const allowedAudience = statusAudienceList;

export function statusViewNoticeKey(statusId: unknown, viewerId: unknown): string {
  return `${String(statusId ?? '')}:${String(viewerId ?? '')}`;
}
export function hasStatusViewNotice(seen: unknown, statusId: unknown, viewerId: unknown): boolean {
  const key = statusViewNoticeKey(statusId, viewerId);
  if (seen instanceof Set) return seen.has(key);
  if (Array.isArray(seen)) return seen.map(String).includes(key);
  if (seen && typeof seen === 'object') {
    const record = seen as Record<string, unknown>;
    return Boolean(record[key]);
  }
  if (typeof seen === 'string') return seen.split(',').map((s) => s.trim()).includes(key);
  return false;
}
export function shouldShowStatusViewNotice(seen: unknown, statusId: unknown, viewerId: unknown): boolean {
  return !hasStatusViewNotice(seen, statusId, viewerId);
}
export function oneStatusViewNoticePerViewer(seen: unknown, statusId: unknown, viewerId: unknown): boolean {
  return shouldShowStatusViewNotice(seen, statusId, viewerId);
}
export function markStatusViewNotice(seen: unknown, statusId: unknown, viewerId: unknown): unknown {
  const key = statusViewNoticeKey(statusId, viewerId);
  if (seen instanceof Set) {
    seen.add(key);
    return seen;
  }
  if (Array.isArray(seen)) {
    if (!seen.map(String).includes(key)) seen.push(key);
    return seen;
  }
  if (seen && typeof seen === 'object') {
    (seen as Record<string, unknown>)[key] = true;
    return seen;
  }
  return [key];
}
export const statusViewNoticeShown = hasStatusViewNotice;
export const viewNoticeShown = hasStatusViewNotice;
export const shouldNotifyStatusView = shouldShowStatusViewNotice;
export const statusViewNotice = shouldShowStatusViewNotice;

function normalizeStatusReactionInput(input: unknown, userId?: unknown, emoji?: unknown, statusId?: unknown) {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const record = input as Record<string, unknown>;
    return {
      status_id: String(record.status_id ?? record.statusId ?? statusId ?? ''),
      user_id: String(record.user_id ?? record.userId ?? record.viewer_id ?? record.viewerId ?? userId ?? ''),
      emoji: String(record.emoji ?? record.reaction ?? emoji ?? ''),
      reaction: String(record.reaction ?? record.emoji ?? emoji ?? ''),
      created_at: record.created_at ?? record.viewed_at ?? new Date().toISOString(),
    };
  }
  if (typeof input === 'string' && userId === undefined && emoji === undefined) {
    return { status_id: '', user_id: '', emoji: input, reaction: input, created_at: new Date().toISOString() };
  }
  return {
    status_id: String(statusId ?? input ?? ''),
    user_id: String(userId ?? ''),
    emoji: String(emoji ?? ''),
    reaction: String(emoji ?? ''),
    created_at: new Date().toISOString(),
  };
}

export function addStatusReaction(
  reactions: unknown,
  inputOrStatusId?: unknown,
  userId?: unknown,
  emoji?: unknown
): any[] {
  const list = Array.isArray(reactions) ? [...reactions] : [];
  const reaction = normalizeStatusReactionInput(
    typeof inputOrStatusId === 'object' ? inputOrStatusId : { status_id: inputOrStatusId, user_id: userId, emoji },
    userId,
    emoji,
    inputOrStatusId
  );
  const filtered = list.filter((r) => {
    const rr = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    return !(String(rr.status_id ?? rr.statusId ?? '') === reaction.status_id &&
      String(rr.user_id ?? rr.userId ?? rr.viewer_id ?? '') === reaction.user_id);
  });
  filtered.push(reaction as any);
  return filtered;
}
export function addReaction(...args: unknown[]): any[] {
  return addStatusReaction(args[0], args[1], args[2], args[3]);
}
export function statusReactionAdd(...args: unknown[]): any[] {
  return addStatusReaction(args[0], args[1], args[2], args[3]);
}

export function removeStatusReaction(reactions: unknown, statusId: unknown, userId: unknown): any[] {
  const list = Array.isArray(reactions) ? [...reactions] : [];
  return list.filter((r) => {
    const rr = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    const sameStatus = statusId === undefined || String(rr.status_id ?? rr.statusId ?? '') === String(statusId ?? '');
    const sameUser = userId === undefined || String(rr.user_id ?? rr.userId ?? rr.viewer_id ?? '') === String(userId ?? '');
    return !(sameStatus && sameUser);
  });
}
export function removeReaction(...args: unknown[]): any[] {
  return removeStatusReaction(args[0], args[1], args[2]);
}

function reactionStatusId(r: any): string {
  return String(r?.status_id ?? r?.statusId ?? r?.id ?? '');
}
function reactionUserId(r: any): string {
  return String(r?.user_id ?? r?.userId ?? r?.viewer_id ?? r?.viewerId ?? '');
}
function reactionEmoji(r: any): string {
  return String(r?.emoji ?? r?.reaction ?? '');
}

export function countStatusReactions(reactions: unknown, statusId?: unknown, emoji?: unknown): number {
  const list = Array.isArray(reactions) ? reactions : [];
  return list.filter((r) => {
    if (statusId !== undefined && reactionStatusId(r) !== String(statusId)) return false;
    if (emoji !== undefined && reactionEmoji(r) !== String(emoji)) return false;
    return true;
  }).length;
}
export function statusReactionCount(...args: unknown[]): number {
  return countStatusReactions(args[0], args[1], args[2]);
}
export function countReactions(...args: unknown[]): number {
  return countStatusReactions(args[0], args[1], args[2]);
}
export function statusReactionsFor(reactions: unknown, statusId: unknown): any[] {
  const list = Array.isArray(reactions) ? reactions : [];
  return list.filter((r) => reactionStatusId(r) === String(statusId));
}
export const reactionsForStatus = statusReactionsFor;

export function statusConversationMemberIds(conversation: unknown): string[] {
  if (Array.isArray(conversation)) return conversation.map(String).filter(Boolean);
  if (conversation && typeof conversation === 'object') {
    const record = conversation as Record<string, unknown>;
    const raw = record.members ?? record.member_ids ?? record.memberIds ?? record.ids ?? record.users ?? record.participants;
    if (Array.isArray(raw)) {
      return raw.map((item) => {
        if (item && typeof item === 'object') {
          const r = item as Record<string, unknown>;
          return String(r.id ?? r.user_id ?? r.userId ?? r.member_id ?? '');
        }
        return String(item);
      }).filter(Boolean);
    }
    if (typeof raw === 'string') return raw.split(/[,\\s]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function canShareStatusToConversation(status: StatusLike | unknown, conversation: unknown, contactsOrContext?: unknown): boolean {
  const members = statusConversationMemberIds(conversation);
  const ownerId = statusOwner(status as StatusLike);
  const others = members.filter((m) => m !== ownerId);
  if (others.length === 0) return true;
  const context = contactsOrContext !== undefined ? contactsOrContext : members;
  return others.every((member) => isInAudience(status as StatusLike, member, context, undefined));
}
export function statusShareAllowed(...args: unknown[]): boolean {
  return canShareStatusToConversation(args[0], args[1], args[2]);
}
export function canShareStatus(...args: unknown[]): boolean {
  return canShareStatusToConversation(args[0], args[1], args[2]);
}
export function shareStatusAllowed(...args: unknown[]): boolean {
  return canShareStatusToConversation(args[0], args[1], args[2]);
}
export function statusShareRefusalReason(status: StatusLike | unknown, conversation: unknown, contactsOrContext?: unknown): string | null {
  return canShareStatusToConversation(status, conversation, contactsOrContext) ? null : 'A conversation member is outside the status audience';
}
export const shareRefusalReason = statusShareRefusalReason;

export function sortStatusContactsByMute<T = any>(contacts: readonly T[] | null | undefined, muted: unknown): T[] {
  const list = Array.isArray(contacts) ? [...contacts] : [];
  const mutedSet = new Set(
    Array.isArray(muted)
      ? muted.map(String)
      : muted && typeof muted === 'object'
      ? Object.keys(muted as Record<string, unknown>)
      : typeof muted === 'string'
      ? muted.split(/[,\\s]+/).map((s) => s.trim()).filter(Boolean)
      : []
  );
  // also support map of id->boolean
  if (muted && typeof muted === 'object' && !Array.isArray(muted)) {
    for (const [key, value] of Object.entries(muted as Record<string, unknown>)) {
      if (value === false || value === 0 || value === 'false') mutedSet.delete(key);
      else mutedSet.add(key);
    }
  }
  const isMuted = (c: any) => {
    const id = String(c?.id ?? c?.user_id ?? c?.userId ?? c?.contact_id ?? '');
    return mutedSet.has(id);
  };
  const active = list.filter((c) => !isMuted(c));
  const mutedContacts = list.filter((c) => isMuted(c));
  return [...active, ...mutedContacts];
}
export function orderMutedContacts(...args: unknown[]): any[] {
  return sortStatusContactsByMute(args[0] as any, args[1]);
}
export function moveMutedContactsToBottom(...args: unknown[]): any[] {
  return sortStatusContactsByMute(args[0] as any, args[1]);
}
export function sortMutedFirst(...args: unknown[]): any[] {
  return sortStatusContactsByMute(args[0] as any, args[1]);
}
export const muteOrdering = sortStatusContactsByMute;

export function searchStatusArchive(statuses: readonly any[] | null | undefined, queryOrOptions?: unknown, options?: unknown): any[] {
  const list = Array.isArray(statuses) ? [...statuses] : [];
  let query = '';
  let opts = options;
  if (queryOrOptions && typeof queryOrOptions === 'object' && !Array.isArray(queryOrOptions)) {
    const q = queryOrOptions as Record<string, unknown>;
    query = String(q.query ?? q.text ?? q.q ?? q.search ?? '');
    opts = { ...q, ...((options as any) || {}) };
  } else {
    query = String(queryOrOptions ?? '');
  }
  const o = (opts && typeof opts === 'object' ? opts : {}) as Record<string, unknown>;
  const needle = query.trim().toLowerCase();
  const from = o.from ?? o.start ?? o.startDate ?? o.after;
  const to = o.to ?? o.end ?? o.endDate ?? o.before;
  const fromMs = from !== undefined ? new Date(from as any).getTime() : NaN;
  const toMs = to !== undefined ? new Date(to as any).getTime() : NaN;
  return list.filter((s) => {
    const record = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    const text = String(record.body ?? record.content ?? record.text ?? record.caption ?? '').toLowerCase();
    if (needle && !text.includes(needle)) return false;
    const created = new Date(String(record.created_at ?? record.createdAt ?? record.archived_at ?? '')).getTime();
    if (Number.isFinite(fromMs) && Number.isFinite(created) && created < fromMs) return false;
    if (Number.isFinite(toMs) && Number.isFinite(created) && created > toMs) return false;
    return true;
  });
}
export function filterStatusArchive(...args: unknown[]): any[] {
  return searchStatusArchive(args[0] as any, args[1], args[2]);
}
export function searchArchivedStatuses(...args: unknown[]): any[] {
  return searchStatusArchive(args[0] as any, args[1], args[2]);
}
export const filterArchivedStatuses = searchStatusArchive;

export function canSaveStatusMedia(status: StatusLike | unknown, settings?: unknown): boolean {
  const record = (status && typeof status === 'object' ? status : {}) as Record<string, unknown>;
  const statusFlags = [
    record.allow_download, record.allowDownload, record.can_save, record.canSave,
    record.save_allowed, record.saveAllowed, record.downloadable, record.download,
  ];
  for (const flag of statusFlags) {
    if (flag === false || flag === 0 || flag === 'false' || flag === 'no' || flag === 'off') return false;
  }
  const s = (settings && typeof settings === 'object' ? settings : {}) as Record<string, unknown>;
  const settingsFlags = [
    s.saveStatuses, s.save_statuses, s.statusDownload, s.status_download,
    s.allowDownload, s.allow_download, s.downloadStatuses, s.download_statuses,
  ];
  // If an explicit false exists, refuse.
  for (const flag of settingsFlags) {
    if (flag === false || flag === 0 || flag === 'false' || flag === 'no' || flag === 'off') return false;
  }
  // data saver true means refuse downloads
  if (s.dataSaver === true || s.data_saver === true) return false;
  return true;
}
export function canSaveStatus(...args: unknown[]): boolean {
  return canSaveStatusMedia(args[0], args[1]);
}
export function statusDownloadAllowed(...args: unknown[]): boolean {
  return canSaveStatusMedia(args[0], args[1]);
}
export function canDownloadStatus(...args: unknown[]): boolean {
  return canSaveStatusMedia(args[0], args[1]);
}
export function statusSaveAllowed(...args: unknown[]): boolean {
  return canSaveStatusMedia(args[0], args[1]);
}
export const allowStatusSave = canSaveStatusMedia;
export const allowStatusDownload = canSaveStatusMedia;

export function trimStatusCaption(text: unknown, max: unknown = STATUS_CAPTION_MAX_LENGTH): string {
  const limit = Number.isFinite(Number(max)) ? Number(max) : STATUS_CAPTION_MAX_LENGTH;
  return String(text ?? '').trim().slice(0, limit);
}
export function normalizeStatusCaption(text: unknown, max?: unknown): string {
  return trimStatusCaption(text, max);
}
export function statusCaption(text: unknown, max?: unknown): string {
  return trimStatusCaption(text, max);
}
export function captionTrim(...args: unknown[]): string {
  return trimStatusCaption(args[0], args[1]);
}

function numberFromUnknown(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function clampStickerPosition(position: unknown, bounds?: unknown): { x: number; y: number } {
  const pos = (position && typeof position === 'object' ? position : {}) as Record<string, unknown>;
  const b = (bounds && typeof bounds === 'object' ? bounds : {}) as Record<string, unknown>;
  const maxX = numberFromUnknown(b.maxX ?? b.width ?? b.w ?? 100, 100);
  const maxY = numberFromUnknown(b.maxY ?? b.height ?? b.h ?? 100, 100);
  const minX = numberFromUnknown(b.minX, 0);
  const minY = numberFromUnknown(b.minY, 0);
  const x = Math.min(Math.max(numberFromUnknown(pos.x, 0), minX), maxX);
  const y = Math.min(Math.max(numberFromUnknown(pos.y, 0), minY), maxY);
  return { x, y };
}
export function stickerPosition(x?: unknown, y?: unknown): { x: number; y: number } {
  if (x && typeof x === 'object') {
    const record = x as Record<string, unknown>;
    return { x: numberFromUnknown(record.x, 0), y: numberFromUnknown(record.y, 0) };
  }
  return { x: numberFromUnknown(x, 0), y: numberFromUnknown(y, 0) };
}
export function placeSticker(start: unknown, delta?: unknown, bounds?: unknown): { x: number; y: number } {
  const s = (start && typeof start === 'object' ? start : {}) as Record<string, unknown>;
  const d = (delta && typeof delta === 'object' ? delta : {}) as Record<string, unknown>;
  const pos = {
    x: numberFromUnknown(s.x, 0) + numberFromUnknown(d.x ?? d.dx ?? d.deltaX, 0),
    y: numberFromUnknown(s.y, 0) + numberFromUnknown(d.y ?? d.dy ?? d.deltaY, 0),
  };
  return bounds ? clampStickerPosition(pos, bounds) : pos;
}
export function stickerDragPosition(...args: unknown[]): { x: number; y: number } {
  return placeSticker(args[0], args[1], args[2]);
}
export function draggedStickerPosition(...args: unknown[]): { x: number; y: number } {
  return placeSticker(args[0], args[1], args[2]);
}
export function stickerPlacement(...args: unknown[]): { x: number; y: number } {
  return placeSticker(args[0], args[1], args[2]);
}
export const placeStickerOnStatus = placeSticker;

// ---------- Status image crop rectangle ----------

export type StatusCropMode = 'square' | 'phone';

export interface StatusCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function statusCropRect(
  crop: unknown,
  width: unknown,
  height: unknown
): StatusCropRect | null {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const mode = String(crop ?? '').trim().toLowerCase();
  if (mode === 'square') {
    const s = Math.min(w, h);
    return { x: (w - s) / 2, y: (h - s) / 2, width: s, height: s };
  }
  if (mode === 'phone') {
    return { x: 8, y: 8, width: Math.max(0, w - 16), height: Math.max(0, h - 16) };
  }
  return null;
}

// ---------- Status location tag with consent ----------

export interface StatusLocationTag {
  label: string;
  latitude: number | null;
  longitude: number | null;
}

export function statusLocationTag(
  location: unknown,
  consent: unknown = false
): StatusLocationTag | null {
  if (!consent) return null;
  if (typeof location === 'string') {
    const label = location.trim();
    if (!label) return null;
    return { label, latitude: null, longitude: null };
  }
  if (location && typeof location === 'object') {
    const record = location as Record<string, unknown>;
    const label = String(record.label ?? record.name ?? record.place ?? '').trim();
    if (!label) return null;
    const lat = record.latitude ?? record.lat;
    const lng = record.longitude ?? record.lng ?? record.lon;
    return {
      label,
      latitude: Number.isFinite(Number(lat)) ? Number(lat) : null,
      longitude: Number.isFinite(Number(lng)) ? Number(lng) : null,
    };
  }
  return null;
}
