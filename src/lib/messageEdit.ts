// On-device message edit and delete helper.
// Pure helpers for editing a sent message and deleting for me / for everyone.
// No network or storage side effects; the server and UI call these.

export const EDIT_WINDOW_MS = 15 * 60 * 1000;
export const EDIT_WINDOW_MINUTES = 15;
export const MESSAGE_EDIT_WINDOW_MS = EDIT_WINDOW_MS;
export const MESSAGE_EDIT_WINDOW_MINUTES = EDIT_WINDOW_MINUTES;

export const DELETED_MESSAGE_TEXT = 'This message was deleted.';
export const DELETED_FOR_EVERYONE_TEXT = DELETED_MESSAGE_TEXT;
export const MESSAGE_DELETED_TEXT = DELETED_MESSAGE_TEXT;

export type EditableMessage = {
  id?: string;
  sender_id?: string;
  senderId?: string;
  body?: string;
  msg_type?: string;
  msgType?: string;
  created_at?: string;
  createdAt?: string;
  edited_at?: string | null;
  editedAt?: string | null;
  edit_history?: Array<{ body: string; edited_at: string }>;
  edit_history_json?: string;
  deleted_for_everyone?: boolean | number;
  deletedForEveryone?: boolean | number;
};

export type EditPermission = { allowed: boolean; ok: boolean; reason: string | null };

function senderIdOf(m: any): string {
  return String(m?.sender_id ?? m?.senderId ?? m?.sender ?? '');
}

function createdAtOf(m: any): string {
  return String(m?.created_at ?? m?.createdAt ?? m?.timestamp ?? '');
}

function msgTypeOf(m: any): string {
  return String(m?.msg_type ?? m?.msgType ?? 'text');
}

function isDeleted(m: any): boolean {
  return Boolean(m?.deleted_for_everyone ?? m?.deletedForEveryone) || String(m?.body ?? '') === DELETED_MESSAGE_TEXT;
}

export function isOwnMessage(message: any, userId: any): boolean {
  return senderIdOf(message) === String(userId ?? '');
}

export const isOwn = isOwnMessage;
export const isMine = isOwnMessage;
export const isOwnMsg = isOwnMessage;

export function isMessageDeleted(message: any): boolean {
  return isDeleted(message);
}

export const isDeletedMessage = isMessageDeleted;
export const wasDeletedForEveryone = isMessageDeleted;

export function isE2eeMessageBody(body: any): boolean {
  return typeof body === 'string' && body.startsWith('[MP-E2EE:v1]');
}

export function isE2eeMessage(message: any): boolean {
  return isE2eeMessageBody(message?.body);
}

export function validateEditBody(body: any): boolean {
  return typeof body === 'string' && body.trim().length > 0;
}

export const validateEdit = validateEditBody;
export const isEditBodyValid = validateEditBody;
export const canSaveEdit = validateEditBody;

export function editRefusalReason(message: any, userId: any, now: number = Date.now()): string | null {
  if (!message) return 'Message not found';
  if (!isOwnMessage(message, userId)) return 'You can only edit your own messages';
  if (msgTypeOf(message) !== 'text') return 'Only text messages can be edited';
  if (isDeleted(message)) return 'Deleted messages cannot be edited';
  const createdMs = new Date(createdAtOf(message)).getTime();
  if (Number.isFinite(createdMs) && now - createdMs > EDIT_WINDOW_MS) return 'Edit window expired';
  const body = String(message?.body ?? '');
  if (body.startsWith('[MP-E2EE:v1]')) return null; // allowed, history not kept
  return null;
}

export function canEditMessage(message: any, userId: any, now: number = Date.now()): any {
  const reason = editRefusalReason(message, userId, now);
  const allowed = reason === null;
  return { allowed, ok: allowed, valid: allowed, reason };
}

export const canEdit = canEditMessage;
export const mayEditMessage = canEditMessage;
export const isMessageEditable = (message: any, userId: any, now?: number) => canEditMessage(message, userId, now).allowed;

export function canEditInsideWindow(message: any, userId: any, now: number = Date.now()): boolean {
  return canEditMessage(message, userId, now).allowed;
}

export function appendEditHistory(message: any, newBody: any, editedAt: any = new Date().toISOString(), options?: { keepHistory?: boolean }): Array<{ body: string; edited_at: string }> {
  const keep = options?.keepHistory ?? !isE2eeMessageBody(message?.body);
  if (!keep) return [];
  const history = Array.isArray(message?.edit_history) ? [...message.edit_history] : [];
  // also support edit_history_json
  if (!Array.isArray(message?.edit_history) && message?.edit_history_json) {
    try {
      const parsed = JSON.parse(String(message.edit_history_json));
      if (Array.isArray(parsed)) history.push(...parsed);
    } catch {
      // ignore
    }
  }
  history.push({ body: String(message?.body ?? ''), edited_at: String(message?.edited_at ?? message?.editedAt ?? message?.created_at ?? message?.createdAt ?? editedAt) });
  return history;
}

export const addEditHistory = appendEditHistory;
export const pushEditHistory = appendEditHistory;
export const recordEditHistory = appendEditHistory;

export function applyMessageEdit(message: any, newBody: any, editedAt: any = new Date().toISOString(), options?: { keepHistory?: boolean }): any {
  const history = appendEditHistory(message, newBody, editedAt, options);
  return {
    ...message,
    body: String(newBody ?? '').trim(),
    edited_at: editedAt,
    editedAt: editedAt,
    edit_history: history,
    edit_history_json: JSON.stringify(history),
  };
}

export const editMessage = applyMessageEdit;
export const applyEdit = applyMessageEdit;
export const saveEdit = applyMessageEdit;

export function deleteForEveryone(message: any): any {
  return {
    ...message,
    body: DELETED_MESSAGE_TEXT,
    deleted_for_everyone: true,
    deletedForEveryone: true,
    edited_at: message?.edited_at ?? message?.editedAt ?? null,
  };
}

export const deleteMessageForEveryone = deleteForEveryone;
export const markDeletedForEveryone = deleteForEveryone;
export const setDeletedForEveryone = deleteForEveryone;

export function deleteForMeLocally(hidden: any, messageId: any): Set<string> {
  const set = new Set(Array.isArray(hidden) ? hidden : hidden instanceof Set ? Array.from(hidden) : []);
  set.add(String(messageId));
  return set;
}

export const deleteForMe = deleteForMeLocally;
export const hideMessageForUser = deleteForMeLocally;
export const hideMessageLocally = deleteForMeLocally;
export const hideForMe = deleteForMeLocally;

export function isHiddenForUser(hidden: any, messageId: any): boolean {
  const set = new Set(Array.isArray(hidden) ? hidden : hidden instanceof Set ? Array.from(hidden) : []);
  return set.has(String(messageId));
}

export const isMessageHiddenForUser = isHiddenForUser;
export const isHiddenForMe = isHiddenForUser;

export function canDeleteForEveryone(message: any, userId: any, now: number = Date.now(), received: boolean = true): any {
  if (!isOwnMessage(message, userId)) {
    return { allowed: false, ok: false, reason: 'You can only delete your own messages' };
  }
  if (isDeleted(message)) {
    return { allowed: true, ok: true, reason: null };
  }
  const createdMs = new Date(createdAtOf(message)).getTime();
  const withinWindow = Number.isFinite(createdMs) && now - createdMs <= EDIT_WINDOW_MS;
  if (withinWindow || !received) {
    return { allowed: true, ok: true, reason: null };
  }
  return { allowed: false, ok: false, reason: 'Delete window expired' };
}

export const mayDeleteForEveryone = canDeleteForEveryone;

export function buildEditPayload(message: any, newBody: string): { body: string } {
  return { body: String(newBody ?? '').trim() };
}


export function deleteNeedsConfirmation(scope: unknown): boolean {
  const value = String(scope ?? '').trim().toLowerCase();
  return value === 'me' || value === 'everyone';
}

export function deleteConfirmation(scope: unknown): { needsConfirmation: boolean; title: string; detail: string; confirmLabel: string } {
  const value = String(scope ?? '').trim().toLowerCase();
  if (value === 'me') {
    return {
      needsConfirmation: true,
      title: 'Delete message for you?',
      detail: 'This message is hidden only for you. Other people still see it.',
      confirmLabel: 'Delete for me',
    };
  }
  if (value === 'everyone') {
    return {
      needsConfirmation: true,
      title: 'Delete message for everyone?',
      detail: 'This message is replaced with a deleted notice for everyone in this chat.',
      confirmLabel: 'Delete for everyone',
    };
  }
  return { needsConfirmation: false, title: '', detail: '', confirmLabel: '' };
}

export default {
  EDIT_WINDOW_MS,
  EDIT_WINDOW_MINUTES,
  DELETED_MESSAGE_TEXT,
  isOwnMessage,
  isMessageDeleted,
  canEditMessage,
  validateEditBody,
  appendEditHistory,
  applyMessageEdit,
  deleteForEveryone,
  deleteForMeLocally,
  isHiddenForUser,
  canDeleteForEveryone,
  deleteNeedsConfirmation,
  deleteConfirmation,
};