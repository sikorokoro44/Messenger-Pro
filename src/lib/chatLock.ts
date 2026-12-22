// On-device chat lock helper.
// Hides chosen chats behind the app lock. State is stored in the app's own
// storage (localStorage), keyed by the signed-in user id. No server call.

export const LOCKED_CHAT_LABEL = 'Locked chat';
export const LOCKED_CHAT_TITLE = 'Locked chat';

export type ChatLockStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function defaultStorage(): ChatLockStorage | null {
  try {
    const ls = (globalThis as { localStorage?: ChatLockStorage }).localStorage;
    if (ls && typeof ls.getItem === 'function') return ls;
  } catch {
    // ignore
  }
  return null;
}

function resolveStorage(arg?: ChatLockStorage | { storage?: ChatLockStorage } | null): ChatLockStorage | null {
  if (!arg) return defaultStorage();
  if (typeof (arg as ChatLockStorage).getItem === 'function') return arg as ChatLockStorage;
  if ((arg as { storage?: ChatLockStorage }).storage) return (arg as { storage?: ChatLockStorage }).storage || null;
  return defaultStorage();
}

export function chatLockKey(userId: string): string {
  return `mp_locked_chats:${userId || 'anon'}`;
}
export const lockedChatsKey = chatLockKey;
export const storageKey = chatLockKey;
export const keyForUser = chatLockKey;

function readIds(userId: string, storage?: ChatLockStorage | { storage?: ChatLockStorage } | null): string[] {
  const s = resolveStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(chatLockKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((x) => String(x)).filter(Boolean);
  } catch {
    // ignore corrupt
  }
  return [];
}

function writeIds(userId: string, ids: string[], storage?: ChatLockStorage | { storage?: ChatLockStorage } | null): void {
  const s = resolveStorage(storage);
  if (!s) return;
  try {
    s.setItem(chatLockKey(userId), JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore corrupt
  }
}

export function getLockedChatIds(userId: string, storage?: ChatLockStorage | { storage?: ChatLockStorage } | null): string[] {
  return readIds(userId, resolveStorage(storage));
}
export const getLockedChats = getLockedChatIds;
export const loadLockedChats = getLockedChatIds;
export const getLocked = getLockedChatIds;

export function isChatLocked(
  userId: string,
  chatId: string,
  storage?: ChatLockStorage | { storage?: ChatLockStorage } | null,
): boolean {
  if (!chatId) return false;
  return getLockedChatIds(userId, storage).includes(String(chatId));
}
export const isLocked = isChatLocked;

export function lockChat(
  userId: string,
  chatId: string,
  storage?: ChatLockStorage | { storage?: ChatLockStorage } | null,
): void {
  if (!chatId) return;
  const ids = getLockedChatIds(userId, storage);
  if (!ids.includes(String(chatId))) ids.push(String(chatId));
  writeIds(userId, ids, storage);
}
export const lock = lockChat;

export function unlockChat(
  userId: string,
  chatId: string,
  storage?: ChatLockStorage | { storage?: ChatLockStorage } | null,
): void {
  if (!chatId) return;
  const ids = getLockedChatIds(userId, storage).filter((id) => id !== String(chatId));
  writeIds(userId, ids, storage);
}
export const unlock = unlockChat;

export function toggleChatLock(
  userId: string,
  chatId: string,
  storage?: ChatLockStorage | { storage?: ChatLockStorage } | null,
): boolean {
  if (isChatLocked(userId, chatId, storage)) {
    unlockChat(userId, chatId, storage);
    return false;
  }
  lockChat(userId, chatId, storage);
  return true;
}
export const toggle = toggleChatLock;

export function saveLockedChats(
  userId: string,
  ids: string[],
  storage?: ChatLockStorage | { storage?: ChatLockStorage } | null,
): void {
  writeIds(userId, ids || [], storage);
}

// Preview hiding.
export function lockedChatPreview(_original?: string | null): string {
  return LOCKED_CHAT_LABEL;
}
export function hideLockedChatPreview(locked: boolean, original?: string | null): string {
  return locked ? LOCKED_CHAT_LABEL : (original || '');
}
export function previewForLockedChat(locked: boolean, original?: string | null): string {
  return hideLockedChatPreview(locked, original);
}
export function chatListPreview(conv: { last_message_body?: string | null } | null | undefined, locked: boolean): string {
  if (locked) return LOCKED_CHAT_LABEL;
  return (conv && conv.last_message_body) || '';
}
export const hidePreview = hideLockedChatPreview;

// PIN verification.
export function verifyUnlockPin(input: string, expected: string): boolean {
  const a = String(input || '').trim();
  const b = String(expected || '').trim();
  if (!a || !b) return false;
  return a === b;
}
export const verifyPin = verifyUnlockPin;
export const checkPin = verifyUnlockPin;
export const verifyChatUnlockPin = verifyUnlockPin;

export type OpenLockedChatResult = { ok: boolean; reason?: string };
export function canOpenLockedChat(opts: {
  locked: boolean;
  appLockEnabled: boolean;
  pinInput?: string;
  expectedPin?: string;
}): OpenLockedChatResult {
  if (!opts.locked) return { ok: true };
  if (!opts.appLockEnabled) {
    return { ok: false, reason: 'app_lock_required' };
  }
  if (!verifyUnlockPin(opts.pinInput || '', opts.expectedPin || '')) {
    return { ok: false, reason: 'wrong_pin' };
  }
  return { ok: true };
}
export const openLockedChat = canOpenLockedChat;

// Search filtering: drop items whose id is in locked set.
export function filterLockedFromSearch<T>(
  items: T[] | null | undefined,
  lockedIds: string[],
  getId: (item: T) => string = (item: any) => String((item as any)?.conversation_id ?? (item as any)?.id ?? ''),
): T[] {
  const set = new Set((lockedIds || []).map(String));
  return (items || []).filter((item) => !set.has(getId(item)));
}
export const filterLocked = filterLockedFromSearch;

// Clear open chat when app goes to background.
export function clearOpenChat(): null {
  return null;
}
export const onBackgroundOpenChat = clearOpenChat;
export const clearOpenConversation = clearOpenChat;

const chatLock = {
  LOCKED_CHAT_LABEL,
  chatLockKey,
  getLockedChatIds,
  isChatLocked,
  lockChat,
  unlockChat,
  toggleChatLock,
  saveLockedChats,
  lockedChatPreview,
  hideLockedChatPreview,
  verifyUnlockPin,
  canOpenLockedChat,
  filterLockedFromSearch,
  clearOpenChat,
};

export default chatLock;
