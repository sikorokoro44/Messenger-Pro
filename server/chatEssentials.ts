export type MessageDeleteScope = 'me' | 'everyone';

export interface StarState {
  is_pinned?: number | boolean | null;
  is_starred?: number | boolean | null;
}

export interface StarMutationInput {
  starred?: boolean;
  is_pinned?: boolean;
}

export interface StarMutation {
  action: 'delete' | 'upsert';
  is_pinned: number;
  is_starred: number;
}

export function parseDeleteScope(value: unknown): MessageDeleteScope {
  return String(value ?? '').trim().toLowerCase() === 'me' ? 'me' : 'everyone';
}

export function resolveStarMutation(existing: StarState | undefined, input: StarMutationInput): StarMutation {
  const existingStarred = existing ? existing.is_starred === undefined || existing.is_starred === null ? true : Boolean(existing.is_starred) : false;
  const existingPinned = Boolean(existing?.is_pinned);
  let nextStarred = existingStarred;
  let nextPinned = existingPinned;

  if (typeof input.starred === 'boolean') nextStarred = input.starred;
  if (typeof input.is_pinned === 'boolean') {
    nextPinned = input.is_pinned;
    if (input.is_pinned) nextStarred = true;
  }
  if (!existing && typeof input.starred !== 'boolean' && typeof input.is_pinned !== 'boolean') {
    nextStarred = true;
  }

  if (!nextStarred && !nextPinned) {
    return { action: 'delete', is_pinned: 0, is_starred: 0 };
  }
  return { action: 'upsert', is_pinned: nextPinned ? 1 : 0, is_starred: nextStarred ? 1 : 0 };
}

export const REPORT_TARGET_TYPES = new Set(['user', 'message', 'conversation', 'group', 'community']);

export interface ReportInput {
  targetType: string;
  targetId: string;
  reason: string;
}

export function validateReportInput(body: unknown): { ok: true; value: ReportInput } | { ok: false; error: string } {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const targetType = String(record.target_type ?? '').trim().toLowerCase();
  const targetId = String(record.target_id ?? '').trim();
  const reason = String(record.reason ?? '').trim().slice(0, 500);
  if (!REPORT_TARGET_TYPES.has(targetType)) return { ok: false, error: 'Choose a valid report target.' };
  if (!targetId || targetId.length > 160) return { ok: false, error: 'Report target is required.' };
  if (reason.length < 3) return { ok: false, error: 'Tell us what happened (at least 3 characters).' };
  return { ok: true, value: { targetType, targetId, reason } };
}

export function isHiddenByClear(messageCreatedAt: string, clearedAt?: string | null): boolean {
  if (!clearedAt) return false;
  if (!messageCreatedAt) return false;
  return messageCreatedAt <= clearedAt;
}

export function canDirectMessage(blockedByMe: boolean, blockedMe: boolean): boolean {
  return !blockedByMe && !blockedMe;
}
