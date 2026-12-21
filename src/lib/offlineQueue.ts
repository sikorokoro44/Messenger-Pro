export interface OfflineQueuedMessage {
  id: string;
  conversationId: string;
  body: string;
  attachmentId?: string | null;
  createdAt: string;
  attempts?: number;
}

export function makeOfflineQueueKey(userId: string): string {
  return `mp_offline_queue_${userId}`;
}

export function enqueueOfflineMessage(
  queue: OfflineQueuedMessage[],
  item: OfflineQueuedMessage,
): OfflineQueuedMessage[] {
  if (queue.some((entry) => entry.id === item.id)) return queue;
  return [...queue, { ...item, attempts: item.attempts ?? 0 }];
}

export function removeOfflineMessage(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return queue.filter((entry) => entry.id !== id);
}

export function markOfflineMessageAttempt(
  queue: OfflineQueuedMessage[],
  id: string,
): OfflineQueuedMessage[] {
  return queue.map((entry) =>
    entry.id === id ? { ...entry, attempts: (entry.attempts ?? 0) + 1 } : entry,
  );
}

export function queueForConversation(
  queue: OfflineQueuedMessage[],
  conversationId: string,
): OfflineQueuedMessage[] {
  return queue.filter((entry) => entry.conversationId === conversationId);
}

export function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export function parseOfflineQueue(raw: string | null): OfflineQueuedMessage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function serializeOfflineQueue(queue: OfflineQueuedMessage[]): string {
  return JSON.stringify(queue);
}
