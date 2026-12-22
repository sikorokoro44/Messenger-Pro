export const OFFLINE_QUEUE_LIMIT = 200;

export interface OfflineQueuedMessage {
  id: string; // client id
  clientId?: string;
  client_id?: string;
  conversationId: string;
  body: string;
  attachmentId?: string | null;
  attachment_id?: string | null;
  replyToId?: string | null;
  reply_to_id?: string | null;
  createdAt: string;
  created_at?: string;
  attempts?: number;
  status?: 'queued' | 'sending' | 'failed' | 'not_sent' | 'not-sent';
  error?: string | null;
  lastError?: string | null;
  failed?: boolean;
  notSent?: boolean;
}

export type OfflineQueueFlushResult = {
  sent: string[];
  failed: string[];
  remaining: OfflineQueuedMessage[];
};

export function makeOfflineQueueKey(userId: string): string {
  return `mp_offline_queue_${userId}`;
}

export function offlineQueueStorageKey(userId: string): string {
  return makeOfflineQueueKey(userId);
}

export function getClientId(item: OfflineQueuedMessage): string {
  return String(item.clientId || item.client_id || item.id);
}

export function normalizeOfflineQueuedMessage(item: OfflineQueuedMessage): OfflineQueuedMessage {
  const clientId = getClientId(item);
  return {
    ...item,
    id: clientId,
    clientId,
    client_id: clientId,
    createdAt: item.createdAt || item.created_at || new Date().toISOString(),
    created_at: item.created_at || item.createdAt || new Date().toISOString(),
    attempts: item.attempts ?? 0,
    status: item.status || (item.failed || item.notSent ? 'not_sent' : 'queued'),
  };
}

export function enqueueOfflineMessage(
  queue: OfflineQueuedMessage[],
  item: OfflineQueuedMessage,
  limit: number = OFFLINE_QUEUE_LIMIT,
): OfflineQueuedMessage[] {
  const normalized = normalizeOfflineQueuedMessage(item);
  if (queue.some((entry) => getClientId(entry) === getClientId(normalized))) return [...queue.map(normalizeOfflineQueuedMessage)];
  const next = [...queue.map(normalizeOfflineQueuedMessage), normalized];
  if (next.length <= limit) return next;
  // Drop the oldest messages first when the queue is full.
  return next.slice(next.length - limit);
}

export function enqueueOfflineMessageWithLimit(
  queue: OfflineQueuedMessage[],
  item: OfflineQueuedMessage,
  limit: number = OFFLINE_QUEUE_LIMIT,
): { queue: OfflineQueuedMessage[]; dropped: OfflineQueuedMessage[] } {
  const normalized = normalizeOfflineQueuedMessage(item);
  if (queue.some((entry) => getClientId(entry) === getClientId(normalized))) {
    return { queue: queue.map(normalizeOfflineQueuedMessage), dropped: [] };
  }
  const previous = queue.map(normalizeOfflineQueuedMessage);
  const next = [...previous, normalized];
  if (next.length <= limit) return { queue: next, dropped: [] };
  const dropped = next.slice(0, next.length - limit);
  return { queue: next.slice(next.length - limit), dropped };
}

export function removeOfflineMessage(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return queue
    .map(normalizeOfflineQueuedMessage)
    .filter((entry) => getClientId(entry) !== id);
}

export function removeOfflineMessageByClientId(
  queue: OfflineQueuedMessage[],
  clientId: string,
): OfflineQueuedMessage[] {
  return removeOfflineMessage(queue, clientId);
}

export function markOfflineMessageAttempt(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return queue.map((entry) => {
    const normalized = normalizeOfflineQueuedMessage(entry);
    if (getClientId(normalized) !== id) return normalized;
    return { ...normalized, attempts: (normalized.attempts ?? 0) + 1, status: 'sending' };
  });
}

export function markOfflineMessageSent(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return removeOfflineMessage(queue, id);
}

export function markOfflineMessageFailed(
  queue: OfflineQueuedMessage[],
  id: string,
  error?: string,
): OfflineQueuedMessage[] {
  return queue.map((entry) => {
    const normalized = normalizeOfflineQueuedMessage(entry);
    if (getClientId(normalized) !== id) return normalized;
    return {
      ...normalized,
      status: 'not_sent',
      failed: true,
      notSent: true,
      error: error ?? normalized.error ?? null,
      lastError: error ?? normalized.lastError ?? null,
    };
  });
}

export function markOfflineMessageNotSent(
  queue: OfflineQueuedMessage[],
  id: string,
  error?: string,
): OfflineQueuedMessage[] {
  return markOfflineMessageFailed(queue, id, error);
}

export function retryOfflineMessage(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return queue.map((entry) => {
    const normalized = normalizeOfflineQueuedMessage(entry);
    if (getClientId(normalized) !== id) return normalized;
    return {
      ...normalized,
      status: 'queued',
      failed: false,
      notSent: false,
      error: null,
      lastError: null,
    };
  });
}

export function queueForConversation(
  queue: OfflineQueuedMessage[],
  conversationId: string,
): OfflineQueuedMessage[] {
  return queue
    .map(normalizeOfflineQueuedMessage)
    .filter((entry) => entry.conversationId === conversationId);
}

export function sortOfflineQueue(queue: OfflineQueuedMessage[]): OfflineQueuedMessage[] {
  return [...queue].map(normalizeOfflineQueuedMessage).sort((a, b) => {
    const aTime = Date.parse(a.createdAt);
    const bTime = Date.parse(b.createdAt);
    if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
}

export function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export function parseOfflineQueue(raw: string | null): OfflineQueuedMessage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeOfflineQueuedMessage).slice(-OFFLINE_QUEUE_LIMIT);
  } catch {
    return [];
  }
}

export function serializeOfflineQueue(queue: OfflineQueuedMessage[]): string {
  return JSON.stringify(queue.map(normalizeOfflineQueuedMessage));
}

export function loadOfflineQueue(userId: string): OfflineQueuedMessage[] {
  if (typeof window === 'undefined') return [];
  return parseOfflineQueue(window.localStorage.getItem(makeOfflineQueueKey(userId)));
}

export function saveOfflineQueue(userId: string, queue: OfflineQueuedMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(makeOfflineQueueKey(userId), serializeOfflineQueue(queue));
  } catch {
    // Storage may be full or unavailable; the in-memory queue still works.
  }
}

export async function flushOfflineQueue(
  queue: OfflineQueuedMessage[],
  send: (item: OfflineQueuedMessage) => Promise<void>,
): Promise<OfflineQueueFlushResult> {
  const ordered = sortOfflineQueue(queue);
  const sent: string[] = [];
  const failed: string[] = [];
  const remaining: OfflineQueuedMessage[] = [];

  for (const item of ordered) {
    const normalized = normalizeOfflineQueuedMessage(item);
    try {
      await send(normalized);
      sent.push(getClientId(normalized));
    } catch (error) {
      failed.push(getClientId(normalized));
      remaining.push(markOfflineMessageFailed([normalized], getClientId(normalized), String(error))[0]);
    }
  }

  return { sent, failed, remaining };
}

// Backwards-compatible aliases for older call sites and tests.
export const enqueueQueuedMessage = enqueueOfflineMessage;
export const dequeueOfflineMessage = removeOfflineMessage;
export const getQueuedMessagesForConversation = queueForConversation;
export const offlineQueueKey = makeOfflineQueueKey;
export const getOfflineQueue = loadOfflineQueue;
export const setOfflineQueue = saveOfflineQueue;
export const flushQueuedMessages = flushOfflineQueue;
export const retryQueuedMessage = retryOfflineMessage;
export const markQueuedMessageFailed = markOfflineMessageFailed;
export const markQueuedMessageNotSent = markOfflineMessageNotSent;
