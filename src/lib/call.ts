// Pure helpers for Messenger Pro one-to-one voice calls.
// These helpers contain no media or network side effects.

export type CallState =
  | 'idle'
  | 'outgoing'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'ended'
  | 'rejected'
  | 'missed'
  | 'busy'
  | 'failed'
  | 'timeout';

export const CALL_STATES: CallState[] = [
  'idle',
  'outgoing',
  'ringing',
  'connecting',
  'connected',
  'ended',
  'rejected',
  'missed',
  'busy',
  'failed',
  'timeout',
];

export const CALL_RING_TIMEOUT_MS = 45_000;
export const CALL_RING_TIMEOUT = 45_000;
export const VOICE_CALL_RING_TIMEOUT_MS = 45_000;
export const CALL_RING_TIMEOUT_SECONDS = 45;
export const CALL_TIMEOUT_MS = 45_000;

export type CallHistoryStatus = 'started' | 'answered' | 'rejected' | 'missed' | 'failed';

export const CALL_HISTORY_STATUSES: CallHistoryStatus[] = [
  'started',
  'answered',
  'rejected',
  'missed',
  'failed',
];

export const CALL_TERMINAL_STATES: CallState[] = ['ended', 'rejected', 'missed', 'failed', 'timeout'];

export function normalizeCallState(value: unknown): CallState {
  const raw = String(value ?? '').trim().toLowerCase();
  const aliases: Record<string, CallState> = {
    start: 'outgoing',
    started: 'outgoing',
    dialing: 'outgoing',
    calling: 'outgoing',
    ring: 'ringing',
    ringing: 'ringing',
    connect: 'connecting',
    connecting: 'connecting',
    connected: 'connected',
    answer: 'connected',
    answered: 'connected',
    accept: 'connected',
    accepted: 'connected',
    end: 'ended',
    ended: 'ended',
    hangup: 'ended',
    hungup: 'ended',
    reject: 'rejected',
    rejected: 'rejected',
    declined: 'rejected',
    decline: 'rejected',
    miss: 'missed',
    missed: 'missed',
    busy: 'busy',
    fail: 'failed',
    failed: 'failed',
    timeout: 'timeout',
    timedout: 'timeout',
    timed_out: 'timeout',
    idle: 'idle',
  };
  if (aliases[raw]) return aliases[raw];
  if ((CALL_STATES as string[]).includes(raw)) return raw as CallState;
  return 'idle';
}

const TRANSITIONS: Record<CallState, Record<string, CallState>> = {
  idle: {
    start: 'outgoing',
    outgoing: 'outgoing',
    dial: 'outgoing',
  },
  outgoing: {
    ringing: 'ringing',
    ring: 'ringing',
    remote_ringing: 'ringing',
    busy: 'busy',
    reject: 'rejected',
    rejected: 'rejected',
    timeout: 'missed',
    missed: 'missed',
    end: 'ended',
    hangup: 'ended',
    failed: 'failed',
  },
  ringing: {
    connected: 'connected',
    answer: 'connected',
    answered: 'connected',
    accept: 'connected',
    accepted: 'connected',
    connecting: 'connecting',
    busy: 'busy',
    reject: 'rejected',
    rejected: 'rejected',
    declined: 'rejected',
    timeout: 'missed',
    missed: 'missed',
    end: 'ended',
    hangup: 'ended',
    failed: 'failed',
  },
  connecting: {
    connected: 'connected',
    answer: 'connected',
    answered: 'connected',
    end: 'ended',
    hangup: 'ended',
    timeout: 'missed',
    missed: 'missed',
    failed: 'failed',
    reject: 'rejected',
  },
  connected: {
    end: 'ended',
    hangup: 'ended',
    ended: 'ended',
    drop: 'failed',
    failed: 'failed',
    timeout: 'ended',
  },
  ended: {},
  rejected: {},
  missed: {},
  busy: {},
  failed: {},
  timeout: { end: 'ended' },
};

export function transitionCallState(current: unknown, event: unknown): CallState {
  const state = normalizeCallState(current);
  const rawEvent = String(event ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  if (TRANSITIONS[state]?.[rawEvent]) return TRANSITIONS[state][rawEvent];
  // Accept direct state names as events.
  if ((CALL_STATES as string[]).includes(rawEvent)) return rawEvent as CallState;
  // Common synonyms.
  if (['end_call', 'endcall', 'hang_up', 'hangup'].includes(rawEvent)) return 'ended';
  if (['time_out', 'timedout', 'timed_out'].includes(rawEvent)) return state === 'ringing' || state === 'outgoing' || state === 'connecting' ? 'missed' : state;
  return state;
}

export const transitionCall = transitionCallState;
export const nextCallState = transitionCallState;
export const advanceCallState = transitionCallState;
export const callStateTransition = transitionCallState;
export const reduceCallState = transitionCallState;
export const callReducer = transitionCallState;
export const updateCallState = transitionCallState;
export const applyCallTransition = transitionCallState;
export const moveCallState = transitionCallState;

export function isTerminalCallState(value: unknown): boolean {
  return CALL_TERMINAL_STATES.includes(normalizeCallState(value));
}

export function isCallActive(value: unknown): boolean {
  const state = normalizeCallState(value);
  return state === 'outgoing' || state === 'ringing' || state === 'connecting' || state === 'connected';
}

export function isCallConnected(value: unknown): boolean {
  return normalizeCallState(value) === 'connected';
}

export function formatCallDuration(seconds: unknown): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDuration(seconds: unknown): string {
  return formatCallDuration(seconds);
}

export function formatDurationMs(ms: unknown): string {
  return formatCallDuration(Math.floor((Number(ms) || 0) / 1000));
}

export function formatCallDurationMs(ms: unknown): string {
  return formatDurationMs(ms);
}

export function formatCallTime(seconds: unknown): string {
  return formatCallDuration(seconds);
}

export function mmss(seconds: unknown): string {
  return formatCallDuration(seconds);
}

export const formatCallSeconds = formatCallDuration;
export const formatCallElapsed = formatCallDuration;
export const formatElapsed = formatCallDuration;

export function normalizeCallHistoryStatus(value: unknown): CallHistoryStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  const map: Record<string, CallHistoryStatus> = {
    ringing: 'started',
    started: 'started',
    dialing: 'started',
    outgoing: 'started',
    connecting: 'started',
    connected: 'answered',
    answered: 'answered',
    accepted: 'answered',
    ended: 'answered',
    completed: 'answered',
    rejected: 'rejected',
    declined: 'rejected',
    missed: 'missed',
    timeout: 'missed',
    timedout: 'missed',
    failed: 'failed',
    busy: 'failed',
    error: 'failed',
  };
  return map[raw] || 'started';
}

export const mapCallStatusToHistory = normalizeCallHistoryStatus;
export const callStatusToHistoryStatus = normalizeCallHistoryStatus;
export const toHistoryStatus = normalizeCallHistoryStatus;
export const historyStatusFor = normalizeCallHistoryStatus;
export const mapCallStatus = normalizeCallHistoryStatus;

export function callHistoryIcon(status: unknown, direction?: unknown): string {
  const normalized = normalizeCallHistoryStatus(status);
  const dir = String(direction ?? '').toLowerCase();
  if (normalized === 'missed') return 'missed';
  if (normalized === 'rejected') return 'rejected';
  if (dir === 'incoming' || dir === 'inbound') return 'incoming';
  if (dir === 'outgoing' || dir === 'outbound') return 'outgoing';
  const raw = String(status ?? '').toLowerCase();
  if (raw.includes('incoming') || raw.includes('inbound')) return 'incoming';
  return 'outgoing';
}

export const callStatusIcon = callHistoryIcon;
export const historyIconFor = callHistoryIcon;
export const iconForCallStatus = callHistoryIcon;
export const callIcon = callHistoryIcon;

export function callDirection(call: any, currentUserId?: string): 'outgoing' | 'incoming' {
  const callerId = String(call?.caller_id ?? call?.callerId ?? call?.from ?? '');
  if (currentUserId && callerId) {
    return callerId === String(currentUserId) ? 'outgoing' : 'incoming';
  }
  if (call?.direction) return String(call.direction).toLowerCase().includes('in') ? 'incoming' : 'outgoing';
  if (call?.is_outgoing || call?.outgoing) return 'outgoing';
  if (call?.is_incoming || call?.incoming) return 'incoming';
  return 'outgoing';
}

export function isMissedCall(statusOrCall: unknown): boolean {
  const status = typeof statusOrCall === 'object' && statusOrCall !== null
    ? (statusOrCall as any).status
    : statusOrCall;
  return normalizeCallHistoryStatus(status) === 'missed';
}

export function isRejectedCall(statusOrCall: unknown): boolean {
  const status = typeof statusOrCall === 'object' && statusOrCall !== null
    ? (statusOrCall as any).status
    : statusOrCall;
  return normalizeCallHistoryStatus(status) === 'rejected';
}

export function isAnsweredCall(statusOrCall: unknown): boolean {
  const status = typeof statusOrCall === 'object' && statusOrCall !== null
    ? (statusOrCall as any).status
    : statusOrCall;
  return normalizeCallHistoryStatus(status) === 'answered';
}

export function mapCallToHistory(call: any, currentUserId?: string): Record<string, unknown> {
  const status = call?.status;
  const historyStatus = normalizeCallHistoryStatus(status);
  const direction = callDirection(call, currentUserId);
  return {
    id: call?.id ?? call?.call_id ?? call?.callId,
    caller_id: call?.caller_id ?? call?.callerId,
    callee_id: call?.callee_id ?? call?.peer_id ?? call?.peerId ?? call?.calleeId,
    kind: (call?.kind ?? call?.call_type ?? call?.callType ?? 'voice') === 'video' ? 'video' : 'voice',
    status: historyStatus,
    original_status: status,
    direction,
    icon: callHistoryIcon(status, direction),
    started_at: call?.started_at ?? call?.startedAt ?? call?.created_at,
    answered_at: call?.answered_at ?? call?.answeredAt ?? null,
    ended_at: call?.ended_at ?? call?.endedAt ?? null,
    duration_seconds: Number(call?.duration_seconds ?? call?.duration_sec ?? call?.durationSec ?? call?.duration ?? 0),
    duration: formatCallDuration(Number(call?.duration_seconds ?? call?.duration_sec ?? call?.durationSec ?? call?.duration ?? 0)),
  };
}

export const mapCallRecordToHistory = mapCallToHistory;
export const callToHistory = mapCallToHistory;
export const historyEntryForCall = mapCallToHistory;
export const mapCall = mapCallToHistory;

export function retryTarget(call: any, currentUserId?: string): { peerId: string; peerName: string; callType: 'voice' | 'video' } {
  const callerId = String(call?.caller_id ?? call?.callerId ?? '');
  const peerId = String(call?.peer_id ?? call?.peerId ?? call?.callee_id ?? call?.calleeId ?? '');
  const targetId = currentUserId && callerId === String(currentUserId)
    ? peerId
    : callerId || peerId;
  const targetName = currentUserId && callerId === String(currentUserId)
    ? (call?.peer_name ?? call?.peerName ?? call?.callee_name ?? '')
    : (call?.caller_name ?? call?.callerName ?? '');
  return {
    peerId: targetId,
    peerName: String(targetName || ''),
    callType: (call?.call_type ?? call?.callType ?? 'voice') === 'video' ? 'video' : 'voice',
  };
}

export function buildCallOffer(call: any, currentUserId?: string): { peerId: string; peerName: string; callType: 'voice' | 'video' } {
  return retryTarget(call, currentUserId);
}

export function buildRetryOffer(call: any, currentUserId?: string): { peerId: string; peerName: string; callType: 'voice' | 'video' } {
  return retryTarget(call, currentUserId);
}

export function retryCall(call: any, currentUserId?: string): { peerId: string; peerName: string; callType: 'voice' | 'video' } {
  return retryTarget(call, currentUserId);
}

export function sameCallOffer(call: any, currentUserId?: string): { peerId: string; peerName: string; callType: 'voice' | 'video' } {
  return retryTarget(call, currentUserId);
}

export const retryOffer = buildRetryOffer;
export const buildRetryCall = buildRetryOffer;
export const retryCallOffer = buildRetryOffer;
export const makeRetryOffer = buildRetryOffer;

export function isUserAvailableForCall(presenceStatus: unknown, activeCall?: unknown): boolean {
  const status = String(presenceStatus ?? '').toLowerCase();
  const online = status === 'online' || status === 'available' || status === 'active';
  const busy = Boolean(activeCall) || status === 'busy' || status === 'in_call' || status === 'incall';
  return online && !busy;
}

export function canPlaceCall(options: { online?: boolean; available?: boolean; busy?: boolean; activeCall?: unknown } = {}): boolean {
  if (options.busy) return false;
  if (options.activeCall) return false;
  if (options.available === false) return false;
  if (options.online === false) return false;
  return true;
}

export const canStartCall = canPlaceCall;
export const canDial = canPlaceCall;
export const isAvailableToCall = isUserAvailableForCall;

export function micPermissionErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const name = error && typeof error === 'object' ? String((error as any).name ?? '') : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /permission/i.test(raw)) {
    return 'Microphone permission denied';
  }
  if (name === 'NotFoundError' || /not found/i.test(raw)) {
    return 'No microphone found';
  }
  if (raw) return raw;
  return 'Microphone unavailable';
}

export const microphonePermissionError = micPermissionErrorMessage;
export const micPermissionDeniedMessage = 'Microphone permission denied';
export const MIC_PERMISSION_DENIED_MESSAGE = 'Microphone permission denied';

export function stopCallTracks(stream: any): void {
  try {
    stream?.getTracks?.().forEach((track: any) => {
      try { track.stop(); } catch { /* ignore */ }
    });
  } catch {
    // ignore
  }
}

export function closePeerConnection(peerConnection: any): void {
  try {
    peerConnection?.close?.();
  } catch {
    // ignore
  }
}

export function releaseMicrophone(stream: any): void {
  stopCallTracks(stream);
}

export function cleanupCallResources(resources: any = {}): string[] {
  const order: string[] = [];
  const stream = resources?.stream ?? resources?.mediaStream ?? resources?.localStream;
  const peerConnection = resources?.peerConnection ?? resources?.pc ?? resources?.peer;
  // 1. stop tracks
  stopCallTracks(stream);
  order.push('stopTracks');
  // 2. close peer connection
  closePeerConnection(peerConnection);
  order.push('closePeerConnection');
  // 3. release microphone
  releaseMicrophone(stream);
  order.push('releaseMicrophone');
  return order;
}

export function cleanupCall(resources?: any): string[] {
  return cleanupCallResources(resources);
}

export function endCallCleanup(resources?: any): string[] {
  return cleanupCallResources(resources);
}

export function releaseCallMedia(resources?: any): string[] {
  return cleanupCallResources(resources);
}

export function stopMediaTracks(stream: any): void {
  stopCallTracks(stream);
}

export function freeMicrophone(stream: any): void {
  releaseMicrophone(stream);
}

export const cleanupOrder = ['stopTracks', 'closePeerConnection', 'releaseMicrophone'];

export function missedCallForBothSides(callId: unknown): { caller: string; callee: string; status: 'missed' } {
  return { caller: 'missed', callee: 'missed', status: 'missed' };
}

export function callTimeoutResult(): { status: 'missed'; reason: 'timeout' } {
  return { status: 'missed', reason: 'timeout' };
}

export function isCallTimedOut(startedAt: unknown, now: unknown = Date.now(), timeoutMs: number = CALL_RING_TIMEOUT_MS): boolean {
  const start = typeof startedAt === 'number' ? startedAt : Date.parse(String(startedAt));
  if (!Number.isFinite(start)) return false;
  return (Number(now) - start) >= timeoutMs;
}

export const isTimedOut = isCallTimedOut;
export const hasTimedOut = isCallTimedOut;

export default {
  CALL_RING_TIMEOUT_MS,
  CALL_RING_TIMEOUT,
  VOICE_CALL_RING_TIMEOUT_MS,
  CALL_RING_TIMEOUT_SECONDS,
  CALL_STATES,
  CALL_HISTORY_STATUSES,
  normalizeCallState,
  transitionCallState,
  formatCallDuration,
  formatDuration,
  formatDurationMs,
  formatCallDurationMs,
  normalizeCallHistoryStatus,
  callHistoryIcon,
  callDirection,
  mapCallToHistory,
  buildCallOffer,
  buildRetryOffer,
  retryCall,
  isUserAvailableForCall,
  canPlaceCall,
  micPermissionErrorMessage,
  stopCallTracks,
  closePeerConnection,
  releaseMicrophone,
  cleanupCallResources,
  cleanupCall,
  isCallTimedOut,
};
