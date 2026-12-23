// Pure helpers for live voice rooms (audio only, small rooms first).

export const MAX_ROOM_SIZE = 6;
export const FALLBACK_ROOM_SIZE = 4;
export const MIN_ROOM_SIZE = 2;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_TITLE_MIN = 3;
export const ROOM_TITLE_MAX = 60;

export interface RoomParticipant {
  id: string;
  name: string;
  muted: boolean;
  handRaised: boolean;
  level: number; // 0..1 audio level
}

export interface VoiceRoom {
  code: string;
  title: string;
  hostId: string;
  capacity: number;
  participants: RoomParticipant[];
}

export function normalizeRoomTitle(value: unknown): string {
  const t = String(value ?? '').trim();
  if (t.length < ROOM_TITLE_MIN || t.length > ROOM_TITLE_MAX) return '';
  return t;
}

export function isValidRoomTitle(value: unknown): boolean {
  return normalizeRoomTitle(value) !== '';
}

export function isValidRoomCode(value: unknown): boolean {
  const code = String(value ?? '').trim().toUpperCase();
  return new RegExp(`^[A-Z0-9]{${ROOM_CODE_LENGTH}}$`).test(code);
}

export function makeRoomCode(seed?: unknown): string {
  const base = String(seed ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (base.length >= ROOM_CODE_LENGTH) return base.slice(0, ROOM_CODE_LENGTH);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = base;
  // deterministic-ish filler using a simple hash of the seed string
  let h = 0;
  const s = String(seed ?? Date.now());
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  while (out.length < ROOM_CODE_LENGTH) {
    out += chars[h % chars.length];
    h = (h * 13 + 7) >>> 0;
  }
  return out.slice(0, ROOM_CODE_LENGTH);
}

export function capacityForConnection(canCarrySix: boolean): { capacity: number; reason: string | null } {
  if (canCarrySix) return { capacity: MAX_ROOM_SIZE, reason: null };
  return { capacity: FALLBACK_ROOM_SIZE, reason: 'Connection is slow, so the room is limited to 4 people.' };
}

export function canJoin(room: VoiceRoom | null, userId: unknown): { allowed: boolean; reason: string | null } {
  if (!room) return { allowed: false, reason: 'Room not found' };
  const uid = String(userId ?? '').trim();
  if (!uid) return { allowed: false, reason: 'Missing user' };
  if (room.participants.some((p) => p.id === uid)) return { allowed: true, reason: null }; // rejoin
  if (room.participants.length >= room.capacity) return { allowed: false, reason: 'Room is full' };
  return { allowed: true, reason: null };
}

export function isHost(room: VoiceRoom | null, userId: unknown): boolean {
  return Boolean(room && room.hostId === String(userId ?? '').trim());
}

export function canMute(room: VoiceRoom | null, actorId: unknown, targetId: unknown): boolean {
  if (!room) return false;
  const actor = String(actorId ?? '').trim();
  const target = String(targetId ?? '').trim();
  if (!actor || !target) return false;
  if (actor === target) return true; // self mute
  return isHost(room, actor); // host can mute others
}

export function toggleHandRaise(hands: ReadonlySet<string>, userId: unknown): Set<string> {
  const uid = String(userId ?? '').trim();
  const next = new Set(hands);
  if (!uid) return next;
  if (next.has(uid)) next.delete(uid);
  else next.add(uid);
  return next;
}

export function activeSpeaker(participants: readonly RoomParticipant[]): string | null {
  if (!participants || participants.length === 0) return null;
  let best: RoomParticipant | null = null;
  for (const p of participants) {
    if (p.muted) continue;
    if (!best || p.level > best.level) best = p;
  }
  if (!best || best.level <= 0) return null;
  return best.id;
}

export function removeParticipant(room: VoiceRoom, targetId: unknown): VoiceRoom {
  return { ...room, participants: room.participants.filter((p) => p.id !== String(targetId ?? '').trim()) };
}

export function setMuted(room: VoiceRoom, targetId: unknown, muted: boolean): VoiceRoom {
  const tid = String(targetId ?? '').trim();
  return { ...room, participants: room.participants.map((p) => (p.id === tid ? { ...p, muted } : p)) };
}