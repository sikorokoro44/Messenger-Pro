// Pure helpers for Messenger Pro call state, audio routing and call safety.
// No browser globals are touched at import time: every function takes its
// input as an argument so the same code runs in tests and in the app.

export type AudioCallState =
  | 'idle'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'busy'
  | 'held'
  | 'ended';

export const AUDIO_CALL_STATES: AudioCallState[] = [
  'idle',
  'ringing',
  'connecting',
  'connected',
  'disconnected',
  'busy',
  'held',
  'ended',
];

export const AUDIO_CALL_TERMINAL_STATES: AudioCallState[] = ['ended'];

export function normalizeAudioCallState(value: unknown): AudioCallState {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) return 'idle';
  const aliases: Record<string, AudioCallState> = {
    idle: 'idle',
    new: 'idle',
    dialing: 'connecting',
    dialling: 'connecting',
    calling: 'connecting',
    ringing: 'ringing',
    incoming: 'ringing',
    outgoing: 'connecting',
    connecting: 'connecting',
    connected: 'connected',
    active: 'connected',
    in_call: 'connected',
    disconnected: 'disconnected',
    reconnecting: 'disconnected',
    dropped: 'disconnected',
    busy: 'busy',
    waiting: 'busy',
    held: 'held',
    hold: 'held',
    on_hold: 'held',
    ended: 'ended',
    end: 'ended',
    rejected: 'ended',
    missed: 'ended',
    timeout: 'ended',
    failed: 'ended',
    reject: 'ended',
    rejected: 'ended',
    missed: 'ended',
    cancelled: 'ended',
    canceled: 'ended',
  };
  return aliases[raw] ?? 'idle';
}

export function transitionAudioCall(current: unknown, event: unknown): AudioCallState {
  const state = normalizeAudioCallState(current);
  const what = String(event ?? '').trim().toLowerCase();
  if (state === 'ended') return 'ended';
  if (what === 'end' || what === 'hangup' || what === 'reject' || what === 'missed' || what === 'fail') return 'ended';
  if (what === 'dial' || what === 'call') return 'connecting';
  if (what === 'ring') return 'ringing';
  if (what === 'answer' || what === 'accept') return 'connecting';
  if (what === 'connect' || what === 'connected') return 'connected';
  if (what === 'disconnect' || what === 'drop') return 'disconnected';
  if (what === 'reconnect') return 'connecting';
  if (what === 'busy' || what === 'waiting') return 'busy';
  if (what === 'hold') return state === 'connected' ? 'held' : state;
  if (what === 'resume') return state === 'held' ? 'connected' : state;
  return state;
}

export const transitionAudioCallState = transitionAudioCall;
export const nextAudioCallState = transitionAudioCall;

export function isAudioCallActive(value: unknown): boolean {
  const state = normalizeAudioCallState(value);
  return state !== 'idle' && state !== 'ended';
}

export function isAudioCallConnected(value: unknown): boolean {
  return normalizeAudioCallState(value) === 'connected';
}

// ---------- Network quality ----------

export type NetworkQuality = 'good' | 'medium' | 'poor';

export const NETWORK_QUALITY_STEPS: NetworkQuality[] = ['good', 'medium', 'poor'];

export const NETWORK_QUALITY_GOOD_MAX_RTT_MS = 150;
export const NETWORK_QUALITY_GOOD_MAX_LOSS_PCT = 1;
export const NETWORK_QUALITY_MEDIUM_MAX_RTT_MS = 350;
export const NETWORK_QUALITY_MEDIUM_MAX_LOSS_PCT = 4;

function numberOr(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function networkQualityFrom(stats: unknown): NetworkQuality {
  const record = (stats && typeof stats === 'object' ? stats : {}) as Record<string, unknown>;
  const rtt = numberOr(record.rttMs ?? record.rtt ?? record.roundTripTime ?? 0);
  const loss = numberOr(record.packetLossPct ?? record.packetLoss ?? record.loss ?? 0);
  if (rtt <= NETWORK_QUALITY_GOOD_MAX_RTT_MS && loss <= NETWORK_QUALITY_GOOD_MAX_LOSS_PCT) return 'good';
  if (rtt <= NETWORK_QUALITY_MEDIUM_MAX_RTT_MS && loss <= NETWORK_QUALITY_MEDIUM_MAX_LOSS_PCT) return 'medium';
  return 'poor';
}

export function networkQualityBars(stats: unknown): 1 | 2 | 3 {
  const quality = networkQualityFrom(stats);
  if (quality === 'good') return 3;
  if (quality === 'medium') return 2;
  return 1;
}

export const qualityFromCallStats = networkQualityFrom;
export const callNetworkQuality = networkQualityFrom;

// ---------- Microphone mute ----------

export interface MicrophoneState {
  muted: boolean;
}

export function initialMicrophoneState(muted = false): MicrophoneState {
  return { muted: Boolean(muted) };
}

export function muteMicrophone(state?: unknown): MicrophoneState {
  void state;
  return { muted: true };
}

export function unmuteMicrophone(state?: unknown): MicrophoneState {
  void state;
  return { muted: false };
}

export function toggleMicrophone(state: unknown): MicrophoneState {
  const muted = isMicrophoneMuted(state);
  return { muted: !muted };
}

export function isMicrophoneMuted(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return record.muted === true || record.isMuted === true || record.micMuted === true;
  }
  return false;
}

// ---------- Audio routes ----------

export type AudioRoute = 'speaker' | 'earpiece' | 'headphones' | 'bluetooth';

export const AUDIO_ROUTES: AudioRoute[] = ['speaker', 'earpiece', 'headphones', 'bluetooth'];

export const DEFAULT_AUDIO_ROUTE: AudioRoute = 'earpiece';

export function normalizeAudioRoute(value: unknown): AudioRoute {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'speaker' || raw === 'speakerphone' || raw === 'loudspeaker') return 'speaker';
  if (raw === 'headphones' || raw === 'headphone' || raw === 'wired') return 'headphones';
  if (raw === 'bluetooth' || raw === 'bt' || raw === 'headset') return 'bluetooth';
  return 'earpiece';
}

export function nextAudioRoute(current: unknown): AudioRoute {
  const route = normalizeAudioRoute(current);
  const index = AUDIO_ROUTES.indexOf(route);
  return AUDIO_ROUTES[(index + 1) % AUDIO_ROUTES.length];
}

export function isBluetoothRoute(value: unknown): boolean {
  return normalizeAudioRoute(value) === 'bluetooth';
}

export function audioRouteFromDevice(label: unknown, kind: unknown = 'audiooutput'): AudioRoute {
  const text = String(label ?? '').toLowerCase();
  if (String(kind).toLowerCase() === 'audioinput' && text.includes('bluetooth')) return 'bluetooth';
  if (text.includes('bluetooth')) return 'bluetooth';
  if (text.includes('headphone') || text.includes('headset') || text.includes('wired')) return 'headphones';
  if (text.includes('speaker') || text.includes('loudspeaker')) return 'speaker';
  return 'earpiece';
}

export function pickAudioRoute(devices: unknown, current: unknown): AudioRoute {
  const fallback = normalizeAudioRoute(current);
  if (!Array.isArray(devices) || devices.length === 0) return fallback;
  for (const device of devices) {
    const record = (device && typeof device === 'object' ? device : {}) as Record<string, unknown>;
    const kind = String(record.kind ?? record.type ?? 'audiooutput');
    if (kind.toLowerCase() !== 'audiooutput') continue;
    const route = audioRouteFromDevice(record.label ?? record.name, kind);
    if (route === 'bluetooth') return 'bluetooth';
  }
  return fallback;
}

export function serializeAudioRoute(value: unknown): string {
  return normalizeAudioRoute(value);
}

export function parseAudioRoute(value: unknown): AudioRoute {
  return normalizeAudioRoute(value);
}

// ---------- Audio processing constraints ----------

export interface CallAudioSettings {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  startMuted: boolean;
  hideCallerIdentity: boolean;
}

export const DEFAULT_CALL_AUDIO_SETTINGS: CallAudioSettings = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  startMuted: false,
  hideCallerIdentity: false,
};

export function mergeCallAudioSettings(value: unknown): CallAudioSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1 || raw === '1';
  };
  return {
    echoCancellation: flag('echoCancellation', DEFAULT_CALL_AUDIO_SETTINGS.echoCancellation),
    noiseSuppression: flag('noiseSuppression', DEFAULT_CALL_AUDIO_SETTINGS.noiseSuppression),
    autoGainControl: flag('autoGainControl', DEFAULT_CALL_AUDIO_SETTINGS.autoGainControl),
    startMuted: flag('startMuted', DEFAULT_CALL_AUDIO_SETTINGS.startMuted),
    hideCallerIdentity: flag('hideCallerIdentity', DEFAULT_CALL_AUDIO_SETTINGS.hideCallerIdentity),
  };
}

export function buildAudioConstraints(value: unknown): {
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
} {
  const settings = mergeCallAudioSettings(value);
  return {
    echoCancellation: settings.echoCancellation,
    noiseSuppression: settings.noiseSuppression,
    autoGainControl: settings.autoGainControl,
  };
}

export function shouldStartMuted(value: unknown): boolean {
  return mergeCallAudioSettings(value).startMuted;
}

export function shouldHideCallerIdentity(value: unknown): boolean {
  return mergeCallAudioSettings(value).hideCallerIdentity;
}

// ---------- Call waiting, hold and interruption ----------

export function canOfferCallWaiting(activeState: unknown, incomingState: unknown = 'ringing'): boolean {
  const active = normalizeAudioCallState(activeState);
  const incoming = normalizeAudioCallState(incomingState);
  if (!isAudioCallActive(active)) return false;
  return incoming === 'ringing' || incoming === 'connecting';
}

export function holdOnWaiting(activeState: unknown, acceptance: unknown): AudioCallState {
  const active = normalizeAudioCallState(activeState);
  if (!canOfferCallWaiting(active)) return active;
  return String(acceptance ?? '').toLowerCase() === 'accept' ? 'held' : active;
}

export function isHeld(value: unknown): boolean {
  return normalizeAudioCallState(value) === 'held';
}

export const INTERRUPTION_EVENTS = ['pagehide', 'phone-call', 'audio-focus-loss', 'blur'] as const;

export function shouldMuteOnInterruption(event: unknown): boolean {
  const what = String(event ?? '').trim().toLowerCase();
  return (INTERRUPTION_EVENTS as readonly string[]).includes(what);
}

export function isInterruptionOver(event: unknown): boolean {
  const what = String(event ?? '').trim().toLowerCase();
  return what === 'pageshow' || what === 'focus' || what === 'audio-focus-gain';
}

// ---------- Failure reporting ----------

export type CallFailureReason =
  | 'permission-denied'
  | 'device-unavailable'
  | 'network'
  | 'reconnect-failed'
  | 'busy'
  | 'blocked'
  | 'unknown';

export const CALL_FAILURE_REASONS: CallFailureReason[] = [
  'permission-denied',
  'device-unavailable',
  'network',
  'reconnect-failed',
  'busy',
  'blocked',
  'unknown',
];

export function normalizeCallFailureReason(value: unknown): CallFailureReason {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw.includes('permission') || raw.includes('notallowed') || raw.includes('denied')) return 'permission-denied';
  if (raw.includes('device') || raw.includes('notfound') || raw.includes('microphone')) return 'device-unavailable';
  if (raw.includes('reconnect')) return 'reconnect-failed';
  if (raw.includes('busy') || raw.includes('waiting')) return 'busy';
  if (raw.includes('block')) return 'blocked';
  if (raw.includes('network') || raw.includes('ice') || raw.includes('timeout') || raw.includes('failed')) return 'network';
  return 'unknown';
}

export function callFailureMessage(reason: unknown): string {
  const normalized = normalizeCallFailureReason(reason);
  const messages: Record<CallFailureReason, string> = {
    'permission-denied': 'The microphone was not allowed. Please allow it in your phone settings.',
    'device-unavailable': 'No microphone or speaker was found on this phone.',
    network: 'The network dropped the call. Please try again.',
    'reconnect-failed': 'The call could not reconnect. Please try again.',
    busy: 'The person is on another call.',
    blocked: 'This call is not available.',
    unknown: 'The call could not be made. Please try again.',
  };
  return messages[normalized];
}

export function isCallFailureFinal(reason: unknown): boolean {
  const normalized = normalizeCallFailureReason(reason);
  return normalized !== 'unknown';
}
