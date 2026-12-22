// Pure helpers for Messenger Pro group calls, lobbies and screen sharing.
// No browser globals at import time.

export type GroupCallKind = 'voice' | 'video';
export type GroupCallStatus = 'lobby' | 'live' | 'ended';

export const GROUP_CALL_STATUSES: GroupCallStatus[] = ['lobby', 'live', 'ended'];

export function normalizeGroupCallKind(value: unknown): GroupCallKind {
  return String(value ?? '').trim().toLowerCase() === 'video' ? 'video' : 'voice';
}

export function normalizeGroupCallStatus(value: unknown): GroupCallStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'live' || raw === 'active' || raw === 'started') return 'live';
  if (raw === 'ended' || raw === 'closed') return 'ended';
  return 'lobby';
}

export const DEFAULT_GROUP_CALL_CAPACITY = 32;
export const MAX_GROUP_CALL_CAPACITY = 100;

export function normalizeCapacity(value: unknown): number {
  const n = Math.floor(Number(value) || DEFAULT_GROUP_CALL_CAPACITY);
  return Math.min(MAX_GROUP_CALL_CAPACITY, Math.max(2, n));
}

export type ParticipantState = 'invited' | 'waiting' | 'joined' | 'left' | 'removed';

export function normalizeParticipantState(value: unknown): ParticipantState {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'joined' || raw === 'in_call') return 'joined';
  if (raw === 'waiting' || raw === 'lobby') return 'waiting';
  if (raw === 'left') return 'left';
  if (raw === 'removed' || raw === 'kicked') return 'removed';
  return 'invited';
}

export const CALL_ROLES = ['host', 'moderator', 'member'] as const;
export type CallRole = (typeof CALL_ROLES)[number];

export function normalizeCallRole(value: unknown): CallRole {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'host' || raw === 'owner') return 'host';
  if (raw === 'moderator' || raw === 'admin') return 'moderator';
  return 'member';
}

export function canControlCall(role: unknown): boolean {
  const normalized = normalizeCallRole(role);
  return normalized === 'host' || normalized === 'moderator';
}

export function canRemoveParticipant(role: unknown, isSelf = false): boolean {
  return !isSelf && canControlCall(role);
}

export function canMuteOthers(role: unknown): boolean {
  return canControlCall(role);
}

function rowState(row: any): ParticipantState {
  if (row && typeof row === 'object') return normalizeParticipantState(row.state);
  return normalizeParticipantState(row);
}

export function participantCount(participants: readonly any[] | null | undefined): number {
  return (participants || []).filter((row) => rowState(row) === 'joined').length;
}

export function hasRoom(participants: readonly any[] | null | undefined, capacity: unknown): boolean {
  return participantCount(participants) < normalizeCapacity(capacity);
}

export function canJoinGroupCall(
  participants: readonly any[] | null | undefined,
  capacity: unknown,
  options: { allowed?: boolean; status?: unknown } = {}
): { allowed: boolean; reason: string | null } {
  if (options.allowed === false) return { allowed: false, reason: 'You are not allowed to join this call' };
  if (normalizeGroupCallStatus(options.status ?? 'live') === 'ended') return { allowed: false, reason: 'This call has ended' };
  if (!hasRoom(participants, capacity)) return { allowed: false, reason: 'This call is full' };
  return { allowed: true, reason: null };
}

export type JoinDecision = 'join' | 'lobby' | 'refuse';

export interface LobbySettings {
  lobbyEnabled: boolean;
  admitOnlyHost: boolean;
}

export function mergeLobbySettings(value: unknown): LobbySettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1;
  };
  return {
    lobbyEnabled: flag('lobbyEnabled', true),
    admitOnlyHost: flag('admitOnlyHost', false),
  };
}

export function decideJoin(
  participants: readonly any[] | null | undefined,
  capacity: unknown,
  options: { allowed?: boolean; status?: unknown; role?: unknown; lobby?: unknown; isAdmitted?: boolean } = {}
): JoinDecision {
  const check = canJoinGroupCall(participants, capacity, options);
  if (!check.allowed) return 'refuse';
  const role = normalizeCallRole(options.role);
  if (role === 'host' || role === 'moderator') return 'join';
  if (options.isAdmitted) return 'join';
  const lobby = mergeLobbySettings(options.lobby);
  return lobby.lobbyEnabled ? 'lobby' : 'join';
}

export function admitParticipant(role: unknown, lobby: unknown): boolean {
  if (canControlCall(role)) return true;
  return mergeLobbySettings(lobby).admitOnlyHost ? false : canControlCall(role);
}

// ---------- Active speaker ----------

const SPEAKING_LEVEL = 0.05;
const SPEAKING_HOLD_MS = 1500;

export function isSpeaking(level: unknown): boolean {
  const value = Number(level) || 0;
  return value >= SPEAKING_LEVEL;
}

export function activeSpeaker(
  participants: readonly any[] | null | undefined,
  now: unknown = Date.now()
): string | null {
  const time = Number(now) || Date.now();
  let best: { id: string; level: number } | null = null;
  for (const row of participants || []) {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    const level = Number(record.level ?? record.audio_level ?? 0) || 0;
    if (level < SPEAKING_LEVEL) continue;
    const last = new Date(String(record.last_spoke_at ?? record.updated_at ?? '')).getTime();
    if (Number.isFinite(last) && time - last > SPEAKING_HOLD_MS) continue;
    const id = String(record.user_id ?? record.id ?? '');
    if (!id) continue;
    if (!best || level > best.level) best = { id, level };
  }
  return best ? best.id : null;
}

export function highlightSpeaker(participants: readonly any[] | null | undefined, now: unknown = Date.now()): string[] {
  const speaker = activeSpeaker(participants, now);
  return speaker ? [speaker] : [];
}

// ---------- Microphone controls ----------

export function participantMuted(participant: unknown): boolean {
  const record = (participant && typeof participant === 'object' ? participant : {}) as Record<string, unknown>;
  return record.muted === true || record.muted === 1 || record.muted === 'true';
}

export function setParticipantMute(participant: unknown, muted: boolean): Record<string, unknown> {
  const record = (participant && typeof participant === 'object' ? participant : {}) as Record<string, unknown>;
  return { ...record, muted: Boolean(muted) };
}

export function muteAllExcept(participants: readonly any[] | null | undefined, keepUserId: unknown): any[] {
  const keep = String(keepUserId ?? '');
  return (participants || []).map((row) => {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    const id = String(record.user_id ?? record.id ?? '');
    return setParticipantMute(record, id === keep ? false : true);
  });
}

export function sortParticipants(participants: readonly any[] | null | undefined, hostId: unknown = ''): any[] {
  const host = String(hostId ?? '');
  return [...(participants || [])]
    .filter((row) => rowState(row) === 'joined')
    .sort((a, b) => {
      const ar = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
      const br = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
      const aHost = String(ar.user_id ?? ar.id ?? '') === host ? 0 : 1;
      const bHost = String(br.user_id ?? br.id ?? '') === host ? 0 : 1;
      if (aHost !== bHost) return aHost - bHost;
      const aMuted = participantMuted(ar) ? 1 : 0;
      const bMuted = participantMuted(br) ? 1 : 0;
      return aMuted - bMuted;
    });
}

// ---------- Hand raising ----------

export function toggleHand(participant: unknown): Record<string, unknown> {
  const record = (participant && typeof participant === 'object' ? participant : {}) as Record<string, unknown>;
  return { ...record, hand_raised: !(record.hand_raised === true || record.hand_raised === 1) };
}

export function raisedHands(participants: readonly any[] | null | undefined): string[] {
  return (participants || [])
    .filter((row) => {
      const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
      return record.hand_raised === true || record.hand_raised === 1;
    })
    .map((row) => String((row as Record<string, unknown>).user_id ?? (row as Record<string, unknown>).id ?? ''))
    .filter(Boolean);
}

// ---------- Screen sharing ----------

export interface ScreenShareSettings {
  allowed: boolean;
  hostOnly: boolean;
}

export function mergeScreenShareSettings(value: unknown): ScreenShareSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1;
  };
  return { allowed: flag('allowed', true), hostOnly: flag('hostOnly', false) };
}

export function canStartScreenShare(role: unknown, settings: unknown): boolean {
  const config = mergeScreenShareSettings(settings);
  if (!config.allowed) return false;
  if (!config.hostOnly) return true;
  return normalizeCallRole(role) === 'host';
}

export function canStopScreenShare(sharerId: unknown, actorId: unknown, role: unknown): boolean {
  const isSharer = String(sharerId ?? '') === String(actorId ?? '');
  return isSharer || canControlCall(role);
}

export function screenShareQuality(width: unknown, height: unknown, fps: unknown): 'low' | 'medium' | 'high' {
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  const rate = Number(fps) || 0;
  if (w >= 1280 && h >= 720 && rate >= 24) return 'high';
  if (w >= 854 && rate >= 15) return 'medium';
  return 'low';
}
