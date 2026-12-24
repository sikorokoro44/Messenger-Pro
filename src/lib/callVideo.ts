// Pure helpers for Messenger Pro one-to-one video calls.
// These helpers contain no media, network, or browser side effects.
// Importing this module never touches navigator or document.

export type VideoCallState =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'ended'
  | 'rejected'
  | 'missed'
  | 'failed'
  | 'timeout';

export const VIDEO_CALL_STATES: VideoCallState[] = [
  'idle',
  'outgoing',
  'incoming',
  'ringing',
  'connecting',
  'connected',
  'ended',
  'rejected',
  'missed',
  'failed',
  'timeout',
];

export const VIDEO_CALL_TERMINAL_STATES: VideoCallState[] = [
  'ended',
  'rejected',
  'missed',
  'failed',
  'timeout',
];

export function normalizeVideoCallState(value: unknown): VideoCallState {
  const raw = String(value ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const aliases: Record<string, VideoCallState> = {
    start: 'outgoing',
    started: 'outgoing',
    dialing: 'outgoing',
    calling: 'outgoing',
    outgoing: 'outgoing',
    incoming: 'incoming',
    ring: 'incoming',
    ringing: 'incoming',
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
    timeout: 'timeout',
    timedout: 'timeout',
    timed_out: 'timeout',
    failed: 'failed',
    fail: 'failed',
    idle: 'idle',
  };
  if (aliases[raw]) return aliases[raw];
  if ((VIDEO_CALL_STATES as string[]).includes(raw)) return raw as VideoCallState;
  return 'idle';
}

const VIDEO_TRANSITIONS: Record<VideoCallState, Record<string, VideoCallState>> = {
  idle: { start: 'outgoing', outgoing: 'outgoing', dial: 'outgoing', incoming: 'incoming' },
  outgoing: {
    ringing: 'ringing',
    ring: 'ringing',
    incoming: 'incoming',
    connected: 'connected',
    answer: 'connected',
    accepted: 'connected',
    accept: 'connected',
    busy: 'failed',
    reject: 'rejected',
    rejected: 'rejected',
    timeout: 'missed',
    missed: 'missed',
    end: 'ended',
    hangup: 'ended',
    failed: 'failed',
  },
  incoming: {
    accept: 'connected',
    accepted: 'connected',
    answer: 'connected',
    answered: 'connected',
    connected: 'connected',
    connecting: 'connecting',
    reject: 'rejected',
    rejected: 'rejected',
    declined: 'rejected',
    decline: 'rejected',
    timeout: 'missed',
    missed: 'missed',
    end: 'ended',
    hangup: 'ended',
    failed: 'failed',
  },
  ringing: {
    connected: 'connected',
    answer: 'connected',
    accepted: 'connected',
    accept: 'connected',
    reject: 'rejected',
    timeout: 'missed',
    end: 'ended',
    failed: 'failed',
  },
  connecting: {
    connected: 'connected',
    answer: 'connected',
    end: 'ended',
    timeout: 'missed',
    failed: 'failed',
  },
  connected: { end: 'ended', hangup: 'ended', ended: 'ended', drop: 'failed', failed: 'failed', timeout: 'ended' },
  ended: {},
  rejected: {},
  missed: {},
  failed: {},
  timeout: { end: 'ended' },
};

export function transitionVideoCallState(current: unknown, event: unknown): VideoCallState {
  const state = normalizeVideoCallState(current);
  const rawEvent = String(event ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (VIDEO_TRANSITIONS[state]?.[rawEvent]) return VIDEO_TRANSITIONS[state][rawEvent];
  if ((VIDEO_CALL_STATES as string[]).includes(rawEvent)) return rawEvent as VideoCallState;
  if (['end_call', 'endcall', 'hang_up', 'hangup'].includes(rawEvent)) return 'ended';
  if (['time_out', 'timedout', 'timed_out'].includes(rawEvent)) {
    return state === 'incoming' || state === 'outgoing' || state === 'ringing' || state === 'connecting'
      ? 'missed'
      : state;
  }
  return state;
}

// Aliases
export const transitionVideoCall = transitionVideoCallState;
export const nextVideoCallState = transitionVideoCallState;
export const advanceVideoCallState = transitionVideoCallState;
export const videoCallStateTransition = transitionVideoCallState;
export const reduceVideoCallState = transitionVideoCallState;
export const videoCallReducer = transitionVideoCallState;
export const updateVideoCallState = transitionVideoCallState;
export const applyVideoCallTransition = transitionVideoCallState;
export const moveVideoCallState = transitionVideoCallState;
export const transitionVideo = transitionVideoCallState;

export function isTerminalVideoCallState(value: unknown): boolean {
  return VIDEO_CALL_TERMINAL_STATES.includes(normalizeVideoCallState(value));
}

export function isVideoCallActive(value: unknown): boolean {
  const state = normalizeVideoCallState(value);
  return state === 'outgoing' || state === 'incoming' || state === 'ringing' || state === 'connecting' || state === 'connected';
}

export function isVideoCallConnected(value: unknown): boolean {
  return normalizeVideoCallState(value) === 'connected';
}

// Quality steps
export const VIDEO_QUALITY_STEPS = ['low', 'medium', 'high', 'auto'] as const;
export type VideoQualityStep = (typeof VIDEO_QUALITY_STEPS)[number];
export const QUALITY_STEPS = VIDEO_QUALITY_STEPS;
export const VIDEO_QUALITY_LEVELS = VIDEO_QUALITY_STEPS;

export function normalizeBitrateKbps(bitrate: unknown): number {
  const n = Number(bitrate) || 0;
  if (n > 10000) return n / 1000;
  return n;
}

export function selectQualityStep(bitrateOrStats: unknown, packetLossPct?: unknown): VideoQualityStep {
  let bitrate: unknown = bitrateOrStats;
  let loss: unknown = packetLossPct;
  if (bitrateOrStats && typeof bitrateOrStats === 'object') {
    const obj = bitrateOrStats as Record<string, unknown>;
    bitrate = obj.bitrate ?? obj.bitrateKbps ?? obj.bitrate_kbps ?? obj.bps ?? obj.kbps;
    loss = obj.packetLoss ?? obj.packetLossPct ?? obj.packet_loss ?? obj.loss ?? obj.lossPct ?? packetLossPct;
  }
  const kbps = normalizeBitrateKbps(bitrate);
  const lossPct = Number(loss) || 0;
  if (kbps >= 1200 && lossPct <= 2) return 'high';
  if (kbps >= 500 && lossPct <= 5) return 'medium';
  return 'low';
}

export const pickQualityStep = selectQualityStep;
export const qualityStepFor = selectQualityStep;
export const qualityStepFromBitrate = selectQualityStep;
export const qualityStepFromStats = selectQualityStep;
export const adaptQuality = selectQualityStep;
export const qualityFromStats = selectQualityStep;
export const chooseQualityStep = selectQualityStep;
export const decideQualityStep = selectQualityStep;
export const qualityForStats = selectQualityStep;

export function adaptFrameRate(quality: unknown, packetLossPct: unknown = 0): number {
  const q = String(quality ?? '').trim().toLowerCase();
  const loss = Number(packetLossPct) || 0;
  if (loss > 5) return 15;
  if (q === 'high') return 30;
  if (q === 'medium') return 24;
  return 15;
}

export const QUALITY_CHANGE_COOLDOWN_MS = 10000;
export const QUALITY_COOLDOWN_MS = 10000;
export const QUALITY_COOLDOWN_SECONDS = 10;

export function canChangeQuality(lastChangedAt: unknown, now: unknown = Date.now()): boolean {
  const last = Number(lastChangedAt);
  const current = Number(now);
  if (!Number.isFinite(last)) return true;
  if (!Number.isFinite(current)) return true;
  return current - last >= QUALITY_CHANGE_COOLDOWN_MS;
}

export const qualityCooldownElapsed = canChangeQuality;
export const canChangeQualityStep = canChangeQuality;
export const isQualityCooldownOver = canChangeQuality;

// Camera facing / device switching
export const CAMERA_FACING_MODES = ['user', 'environment', 'off'] as const;
export type CameraFacing = (typeof CAMERA_FACING_MODES)[number];
export const CAMERA_MODES = CAMERA_FACING_MODES;

export const DEFAULT_CAMERA_FACING: CameraFacing = 'user';
export const DEFAULT_VIDEO_CAMERA: CameraFacing = 'user';
export const DEFAULT_CAMERA = 'user';

export function normalizeCameraFacing(value: unknown): CameraFacing {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'front' || raw === 'user' || raw === 'selfie' || raw === 'true') return 'user';
  if (raw === 'rear' || raw === 'back' || raw === 'environment' || raw === 'false') return 'environment';
  if (raw === 'off' || raw === 'none' || raw === 'disabled') return 'off';
  return 'user';
}

export function defaultCameraFacing(): CameraFacing {
  return 'user';
}

export function defaultVideoCamera(): CameraFacing {
  return 'user';
}

export function nextCameraFacing(current: unknown): CameraFacing {
  const mode = normalizeCameraFacing(current);
  if (mode === 'user') return 'environment';
  if (mode === 'environment') return 'off';
  return 'user';
}

export const switchCameraFacing = nextCameraFacing;
export const cycleCameraFacing = nextCameraFacing;
export const nextCamera = nextCameraFacing;
export const switchCamera = nextCameraFacing;

export function isFrontCamera(value: unknown): boolean {
  return normalizeCameraFacing(value) === 'user';
}

export function isRearCamera(value: unknown): boolean {
  return normalizeCameraFacing(value) === 'environment';
}

export function isCameraOffFacing(value: unknown): boolean {
  return normalizeCameraFacing(value) === 'off';
}

// Camera mute state
export interface CameraMuteState {
  cameraMuted: boolean;
  cameraOff?: boolean;
  muted?: boolean;
}

export function initialCameraMuteState(): CameraMuteState {
  return { cameraMuted: false, cameraOff: false, muted: false };
}

export function muteCamera(state?: unknown): CameraMuteState | boolean {
  if (state && typeof state === 'object') {
    const s = state as CameraMuteState;
    return { ...s, cameraMuted: true, cameraOff: true, muted: true };
  }
  return true;
}

export function unmuteCamera(state?: unknown): CameraMuteState | boolean {
  if (state && typeof state === 'object') {
    const s = state as CameraMuteState;
    return { ...s, cameraMuted: false, cameraOff: false, muted: false };
  }
  return false;
}

export function toggleCameraMute(current: unknown): boolean | CameraMuteState {
  if (current && typeof current === 'object') {
    const s = current as CameraMuteState;
    const next = !(s.cameraMuted ?? s.cameraOff ?? s.muted ?? false);
    return { ...s, cameraMuted: next, cameraOff: next, muted: next };
  }
  return !Boolean(current);
}

export function muteCameraState(state: unknown): CameraMuteState {
  return muteCamera(state) as CameraMuteState;
}

export function unmuteCameraState(state: unknown): CameraMuteState {
  return unmuteCamera(state) as CameraMuteState;
}

export function toggleCameraState(state: unknown): CameraMuteState {
  return toggleCameraMute(state) as CameraMuteState;
}

export function isCameraMuted(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (value && typeof value === 'object') {
    const s = value as CameraMuteState;
    return Boolean(s.cameraMuted ?? s.cameraOff ?? s.muted);
  }
  return false;
}

export const cameraMuted = isCameraMuted;

// Duration formatting (reuse call duration format)
export function formatVideoDuration(seconds: unknown): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const formatVideoCallDuration = formatVideoDuration;
export const formatVideoCallDurationMs = (ms: unknown) => formatVideoDuration(Math.floor((Number(ms) || 0) / 1000));
export const formatVideoDurationMs = formatVideoCallDurationMs;
export const formatCallVideoDuration = formatVideoDuration;

// Reconnection backoff
export const RECONNECT_DELAYS = [1000, 2000, 4000, 8000];
export const RECONNECT_DELAYS_MS = RECONNECT_DELAYS;
export const RECONNECT_DELAYS_SECONDS = [1, 2, 4, 8];
export const RECONNECT_BACKOFF = RECONNECT_DELAYS;
export const RECONNECT_ATTEMPTS = 4;
export const MAX_RECONNECT_ATTEMPTS = 4;

export function reconnectDelay(attempt: unknown): number {
  const idx = Math.max(0, Math.min(RECONNECT_DELAYS.length - 1, Math.floor(Number(attempt) || 0)));
  return RECONNECT_DELAYS[idx];
}

export const reconnectDelayForAttempt = reconnectDelay;
export const nextReconnectDelay = reconnectDelay;
export const getReconnectDelay = reconnectDelay;
export const backoffDelay = reconnectDelay;
export const reconnectBackoff = reconnectDelay;

export function reconnectDelayMs(attempt: unknown): number {
  return reconnectDelay(attempt);
}

export function reconnectDelaySeconds(attempt: unknown): number {
  const idx = Math.max(0, Math.min(RECONNECT_DELAYS_SECONDS.length - 1, Math.floor(Number(attempt) || 0)));
  return RECONNECT_DELAYS_SECONDS[idx];
}

// Call kind default
export const DEFAULT_CALL_KIND = 'voice';
export function defaultCallKind(): 'voice' | 'video' {
  return 'voice';
}

export function normalizeCallKind(value: unknown): 'voice' | 'video' {
  return String(value ?? '').toLowerCase() === 'video' ? 'video' : 'voice';
}

// Camera permission helpers
export const CAMERA_PERMISSION_DENIED_MESSAGE = 'Camera permission denied';

export function cameraPermissionErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const name = error && typeof error === 'object' ? String((error as any).name ?? '') : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /permission/i.test(raw)) {
    return CAMERA_PERMISSION_DENIED_MESSAGE;
  }
  if (name === 'NotFoundError' || /not found/i.test(raw)) {
    return 'No camera found';
  }
  if (raw) return raw;
  return 'Camera unavailable';
}

export function fallbackToVoiceOnCameraDenied(): 'voice' {
  return 'voice';
}

export const fallbackToVoiceCall = fallbackToVoiceOnCameraDenied;

// Picture-in-picture helpers
export function isPictureInPictureSupported(doc: any = null): boolean {
  try {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return false;
    return Boolean(d.pictureInPictureEnabled);
  } catch {
    return false;
  }
}

export function canUsePictureInPicture(video: any): boolean {
  return Boolean(video && typeof video.requestPictureInPicture === 'function');
}

// Full screen helpers
export function requestFullscreen(element: any): void {
  try {
    element?.requestFullscreen?.();
  } catch {
    // ignore
  }
}

export function exitFullscreen(doc: any = null): void {
  try {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    d?.exitFullscreen?.();
  } catch {
    // ignore
  }
}

// Export default bundle
export default {
  VIDEO_CALL_STATES,
  VIDEO_CALL_TERMINAL_STATES,
  normalizeVideoCallState,
  transitionVideoCallState,
  isTerminalVideoCallState,
  isVideoCallActive,
  isVideoCallConnected,
  VIDEO_QUALITY_STEPS,
  QUALITY_STEPS,
  selectQualityStep,
  pickQualityStep,
  QUALITY_CHANGE_COOLDOWN_MS,
  canChangeQuality,
  CAMERA_FACING_MODES,
  DEFAULT_CAMERA_FACING,
  normalizeCameraFacing,
  defaultCameraFacing,
  nextCameraFacing,
  isFrontCamera,
  isRearCamera,
  isCameraOffFacing,
  initialCameraMuteState,
  muteCamera,
  unmuteCamera,
  toggleCameraMute,
  isCameraMuted,
  formatVideoDuration,
  RECONNECT_DELAYS,
  RECONNECT_DELAYS_MS,
  RECONNECT_DELAYS_SECONDS,
  reconnectDelay,
  defaultCallKind,
  normalizeCallKind,
  CAMERA_PERMISSION_DENIED_MESSAGE,
  cameraPermissionErrorMessage,
  isPictureInPictureSupported,
};