// On-device chat backup helper.
// Backs up chats to one password-protected file. The file is created on the
// phone and is never uploaded. Encryption uses PBKDF2 (key) + AES-GCM (data).

export const BACKUP_FORMAT = 'messenger-pro-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_MIN_PASSWORD_LENGTH = 8;

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  score: number;
  strength: 'weak' | 'fair' | 'good' | 'strong';
}

export interface BackupPreview {
  chats: number;
  chatCount: number;
  messages: number;
  messageCount: number;
  contacts: number;
  contactCount: number;
  participants: number;
  dateRange: { start: string | null; end: string | null };
  from: string | null;
  to: string | null;
  startDate: string | null;
  endDate: string | null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const bin = atob(String(value || ''));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function normalizeText(value: unknown): string {
  return String(value ?? '').trim();
}

function chatIdOf(message: any): string {
  return normalizeText(
    message?.chatId ?? message?.chat_id ?? message?.conversationId ?? message?.conversation_id ?? message?.threadId ?? '',
  );
}

function timestampOf(message: any): string {
  return normalizeText(
    message?.timestamp ?? message?.created_at ?? message?.createdAt ?? message?.time ?? message?.date ?? '',
  );
}

function bodyOf(message: any): string {
  return normalizeText(message?.body ?? message?.text ?? message?.content ?? message?.message ?? '');
}

function normalizeBackupData(input: any): any {
  if (typeof input === 'string') {
    try {
      return JSON.parse(input);
    } catch {
      return { raw: input };
    }
  }
  if (input && typeof input === 'object') {
    if (input.data && typeof input.data === 'object' && (input.data.chats || input.data.messages || input.data.contacts)) {
      return input.data;
    }
    if (input.backup && typeof input.backup === 'object') {
      return input.backup;
    }
    return input;
  }
  return {};
}

function collectMessages(data: any): any[] {
  const out: any[] = [];
  if (Array.isArray(data?.messages)) out.push(...data.messages);
  if (Array.isArray(data?.chats)) {
    for (const chat of data.chats) {
      if (Array.isArray(chat?.messages)) out.push(...chat.messages.map((m: any) => ({ ...m, chatId: chat.id ?? chat.chatId ?? m?.chatId })));
    }
  }
  if (Array.isArray(data?.conversations)) {
    for (const chat of data.conversations) {
      if (Array.isArray(chat?.messages)) out.push(...chat.messages.map((m: any) => ({ ...m, chatId: chat.id ?? chat.chatId ?? m?.chatId })));
    }
  }
  return out;
}

export function validateBackupPassword(password: any, confirm?: any): BackupValidationResult {
  const p = String(password ?? '');
  if (p.length < BACKUP_MIN_PASSWORD_LENGTH) {
    return { valid: false, error: 'Password must be at least 8 characters.', score: 1, strength: 'weak' };
  }
  if (confirm !== undefined && String(confirm) !== p) {
    return { valid: false, error: 'Passwords do not match.', score: 1, strength: 'weak' };
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  let score = 2;
  if (classes >= 3) score = 3;
  if (classes === 4 && p.length >= 12) score = 4;
  if (p.length >= 16) score = Math.max(score, 3);
  const strength = score >= 4 ? 'strong' : score >= 3 ? 'good' : score >= 2 ? 'fair' : 'weak';
  return { valid: true, score, strength };
}

export const validateBackupPasswordStrength = validateBackupPassword;
export const checkBackupPassword = validateBackupPassword;
export const backupPasswordValid = validateBackupPassword;
export const canStartBackup = validateBackupPassword;

export function isDuplicateBackupMessage(a: any, b: any): boolean {
  return chatIdOf(a) === chatIdOf(b) && timestampOf(a) === timestampOf(b) && bodyOf(a) === bodyOf(b);
}

export const isDuplicateBackup = isDuplicateBackupMessage;
export const isDuplicateRestore = isDuplicateBackupMessage;
export const isDuplicateChatBackup = isDuplicateBackupMessage;

export function deduplicateBackupMessages(messages: any[]): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const m of messages || []) {
    const key = `${chatIdOf(m)}|${timestampOf(m)}|${bodyOf(m)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

export const dedupBackupMessages = deduplicateBackupMessages;
export const uniqueBackupMessages = deduplicateBackupMessages;

export function skipDuplicateBackupMessages(messages: any[], existing: any[] = []): any[] {
  const existingKeys = new Set((existing || []).map((m) => `${chatIdOf(m)}|${timestampOf(m)}|${bodyOf(m)}`));
  return (messages || []).filter((m) => {
    const key = `${chatIdOf(m)}|${timestampOf(m)}|${bodyOf(m)}`;
    if (existingKeys.has(key)) return false;
    existingKeys.add(key);
    return true;
  });
}

export const skipDuplicateBackups = skipDuplicateBackupMessages;
export const skipDuplicateRestores = skipDuplicateBackupMessages;
export const filterDuplicateBackups = skipDuplicateBackupMessages;
export const filterDuplicateRestores = skipDuplicateBackupMessages;

export function previewBackup(input: any): BackupPreview {
  const data = normalizeBackupData(input);
  const messages = collectMessages(data);
  const timestamps = messages.map(timestampOf).filter(Boolean).sort();
  const chats = Array.isArray(data?.chats) ? data.chats.length : Array.isArray(data?.conversations) ? data.conversations.length : 0;
  const contacts = Array.isArray(data?.contacts) ? data.contacts.length : 0;
  return {
    chats,
    chatCount: chats,
    messages: messages.length,
    messageCount: messages.length,
    contacts,
    contactCount: contacts,
    participants: contacts,
    dateRange: { start: timestamps[0] || null, end: timestamps.length ? timestamps[timestamps.length - 1] : null },
    from: timestamps[0] || null,
    to: timestamps.length ? timestamps[timestamps.length - 1] : null,
    startDate: timestamps[0] || null,
    endDate: timestamps.length ? timestamps[timestamps.length - 1] : null,
  };
}

export const getBackupPreview = previewBackup;
export const buildBackupPreview = previewBackup;
export const backupPreview = previewBackup;

async function deriveBackupKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBackup(data: any, password: any, confirm?: any): Promise<any> {
  const validation = validateBackupPassword(password, confirm);
  if (!validation.valid) throw new Error(validation.error || 'Invalid password');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(String(password), salt);
  const plaintext = JSON.stringify(data ?? {});
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
  const record = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: 'PBKDF2',
    cipher: 'AES-GCM',
    iterations: 100000,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    createdAt: new Date().toISOString(),
  };
  const text = JSON.stringify(record);
  const result: any = new String(text);
  Object.assign(result, record, { text, content: text, json: text });
  result.toString = () => text;
  return result;
}

export const encryptBackupFile = encryptBackup;
export const createBackup = encryptBackup;
export const createBackupFile = encryptBackup;
export const buildBackup = encryptBackup;
export const buildBackupFile = encryptBackup;
export const makeBackup = encryptBackup;
export const makeBackupFile = encryptBackup;
export const backupChats = encryptBackup;

export async function decryptBackup(input: any, password: any): Promise<any> {
  let record = input;
  if (typeof input === 'string') {
    record = JSON.parse(input);
  } else if (input && typeof input === 'object') {
    if (typeof input.text === 'string') record = JSON.parse(input.text);
    else if (typeof input.content === 'string') record = JSON.parse(input.content);
    else if (typeof input.json === 'string') record = JSON.parse(input.json);
  }
  const salt = base64ToBytes(record?.salt);
  const iv = base64ToBytes(record?.iv);
  const ciphertext = base64ToBytes(record?.ciphertext ?? record?.data ?? record?.content ?? '');
  const key = await deriveBackupKey(String(password ?? ''), salt);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plainBuf));
}

export const decryptBackupFile = decryptBackup;
export const openBackup = decryptBackup;
export const openBackupFile = decryptBackup;
export const readBackup = decryptBackup;
export const readBackupFile = decryptBackup;
export const unlockBackup = decryptBackup;
export const restoreBackupFile = decryptBackup;

export function restoreBackup(existing: any, incoming?: any, options?: any): any {
  let existingMessages: any[] = Array.isArray(existing) ? existing : [];
  let incomingMessages: any[] = [];
  if (Array.isArray(incoming)) incomingMessages = incoming;
  else if (existing && !Array.isArray(existing) && (existing.chats || existing.messages || existing.contacts)) {
    const data = normalizeBackupData(existing);
    existingMessages = Array.isArray(incoming) ? incoming : [];
    incomingMessages = collectMessages(data);
  }
  const merged: any[] = [...existingMessages];
  let skipped = 0;
  let restored = 0;
  for (const msg of incomingMessages) {
    if (merged.some((x) => isDuplicateBackupMessage(x, msg))) {
      skipped += 1;
    } else {
      merged.push(msg);
      restored += 1;
    }
  }
  const result: any = merged;
  Object.assign(result, {
    messages: merged,
    restored,
    restoredCount: restored,
    skipped,
    skippedCount: skipped,
    total: merged.length,
  });
  return result;
}

export const applyBackup = restoreBackup;
export const mergeBackup = restoreBackup;
export const mergeBackupMessages = restoreBackup;

export const chatBackup = {
  validateBackupPassword,
  encryptBackup,
  decryptBackup,
  previewBackup,
  restoreBackup,
  isDuplicateBackupMessage,
  deduplicateBackupMessages,
  skipDuplicateBackupMessages,
};

export default encryptBackup;
