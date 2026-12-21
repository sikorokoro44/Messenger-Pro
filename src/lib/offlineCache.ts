export function conversationCacheKey(userId: string): string {
  return `mp_conversation_cache_${userId}`;
}

export function messageCacheKey(userId: string, conversationId: string): string {
  return `mp_message_cache_${userId}_${conversationId}`;
}

export function readCachedJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeCachedJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be full or unavailable; cache is best-effort.
  }
}
