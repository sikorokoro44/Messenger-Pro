// Pure helpers for the offline (Bluetooth) chat. These run on the web side and
// are unit-tested; the native Bluetooth part lives in the Android app.

export const PACKET_DELIMITER = '\n';
export const MAX_PACKET_BYTES = 1024;

export interface BtMessage {
  id: string;
  from: string;
  text: string;
  ts: number;
}

export interface BtDevice {
  address: string;
  name: string;
}

export function normalizeDeviceName(value: unknown): string {
  const name = String(value ?? '').trim();
  return name.length > 0 ? name.slice(0, 64) : 'Unknown device';
}

export function normalizeAddress(value: unknown): string {
  const addr = String(value ?? '').trim().toUpperCase();
  return /^[0-9A-F]{2}(:[0-9A-F]{2}){5}$/.test(addr) ? addr : '';
}

export function encodePacket(message: BtMessage): string {
  return JSON.stringify(message) + PACKET_DELIMITER;
}

export function decodePackets(buffer: string): { messages: BtMessage[]; rest: string } {
  const messages: BtMessage[] = [];
  let rest = buffer;
  let idx = rest.indexOf(PACKET_DELIMITER);
  while (idx !== -1) {
    const chunk = rest.slice(0, idx).trim();
    rest = rest.slice(idx + 1);
    if (chunk.length > 0) {
      try {
        const parsed = JSON.parse(chunk) as BtMessage;
        if (parsed && typeof parsed.id === 'string' && typeof parsed.text === 'string') {
          messages.push({
            id: parsed.id,
            from: String(parsed.from ?? ''),
            text: String(parsed.text),
            ts: Number(parsed.ts) || Date.now(),
          });
        }
      } catch {
        // drop malformed chunk
      }
    }
    idx = rest.indexOf(PACKET_DELIMITER);
  }
  return { messages, rest };
}

export function retryDelay(attempt: unknown, baseMs = 500, maxMs = 8000): number {
  const n = Math.max(0, Math.floor(Number(attempt) || 0));
  const delay = baseMs * Math.pow(2, n);
  return Math.min(maxMs, Math.max(baseMs, delay));
}

export function queueMessage(queue: readonly BtMessage[] | null | undefined, message: BtMessage): BtMessage[] {
  const list = [...(queue || [])];
  if (list.some((m) => m.id === message.id)) return list;
  list.push(message);
  return list;
}

export function flushQueue(queue: readonly BtMessage[] | null | undefined, connected: boolean): { toSend: BtMessage[]; remaining: BtMessage[] } {
  const list = [...(queue || [])];
  if (!connected) return { toSend: [], remaining: list };
  return { toSend: list, remaining: [] };
}

export function isDuplicate(seen: ReadonlySet<string> | null | undefined, id: unknown): boolean {
  return Boolean(seen && seen.has(String(id ?? '')));
}

export function markSeen(seen: Set<string> | null | undefined, id: unknown): Set<string> {
  const set = seen ? new Set(seen) : new Set<string>();
  const value = String(id ?? '').trim();
  if (value) set.add(value);
  return set;
}

export function chunkText(text: unknown, maxBytes = MAX_PACKET_BYTES): string[] {
  const value = String(text ?? '');
  if (value.length === 0) return [];
  const chunks: string[] = [];
  let i = 0;
  while (i < value.length) {
    chunks.push(value.slice(i, i + maxBytes));
    i += maxBytes;
  }
  return chunks;
}

export function makeMessageId(from: unknown, now = Date.now()): string {
  const base = String(from ?? 'me').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'me';
  return `${base}-${now}-${Math.random().toString(36).slice(2, 8)}`;
}