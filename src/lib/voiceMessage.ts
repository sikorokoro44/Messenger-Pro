export type VoiceRecordingStatus = 'idle' | 'recording' | 'paused' | 'stopped' | 'cancelled';

export interface VoiceRecordingState {
  status: VoiceRecordingStatus;
  elapsedSeconds: number;
  cancelled: boolean;
  hasAudio: boolean;
}

export const VOICE_PLAYBACK_SPEEDS = [1, 1.5, 2] as const;
export type VoicePlaybackSpeed = (typeof VOICE_PLAYBACK_SPEEDS)[number];

export const VOICE_SIZE_WARNING_BYTES = 2 * 1024 * 1024;

export function initialVoiceRecordingState(): VoiceRecordingState {
  return { status: 'idle', elapsedSeconds: 0, cancelled: false, hasAudio: false };
}

export function startVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  return { status: 'recording', elapsedSeconds: 0, cancelled: false, hasAudio: false };
}

export function pauseVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  if (state.status !== 'recording') return state;
  return { ...state, status: 'paused' };
}

export function resumeVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  if (state.status !== 'paused') return state;
  return { ...state, status: 'recording' };
}

export function stopVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  if (state.status !== 'recording' && state.status !== 'paused') return state;
  return { ...state, status: 'stopped', hasAudio: true };
}

export function cancelVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  return { status: 'cancelled', elapsedSeconds: 0, cancelled: true, hasAudio: false };
}

export function tickVoiceRecording(state: VoiceRecordingState): VoiceRecordingState {
  if (state.status !== 'recording') return state;
  return { ...state, elapsedSeconds: state.elapsedSeconds + 1 };
}

export function resetVoiceRecording(): VoiceRecordingState {
  return initialVoiceRecordingState();
}

export function formatVoiceDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatVoiceDurationMs(ms: number): string {
  return formatVoiceDuration(Math.round(ms / 1000));
}

export function nextVoicePlaybackSpeed(current: number): VoicePlaybackSpeed {
  const idx = VOICE_PLAYBACK_SPEEDS.indexOf(current as VoicePlaybackSpeed);
  const next = idx >= 0 ? (idx + 1) % VOICE_PLAYBACK_SPEEDS.length : 0;
  return VOICE_PLAYBACK_SPEEDS[next];
}

export function applyVoicePlaybackSpeed(audio: { playbackRate: number } | null, speed: number): void {
  if (audio) audio.playbackRate = speed;
}

export function isSpeechRecognitionSupported(win: any): boolean {
  if (!win) return false;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function shouldShowTranscriptionButton(supported: boolean): boolean {
  return Boolean(supported);
}

export function transcriptionUnsupportedReason(): string {
  return 'This browser does not support speech recognition, so voice transcription is not available here.';
}

export function shouldWarnVoiceSize(sizeBytes: number, threshold: number = VOICE_SIZE_WARNING_BYTES): boolean {
  return Number(sizeBytes) > threshold;
}

export function voiceSizeLabel(sizeBytes: number): string {
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isVoiceMessage(message: { msg_type?: string; attachment?: { mime_type?: string } | null }): boolean {
  if (message?.msg_type === 'audio') return true;
  const mime = message?.attachment?.mime_type || '';
  return mime.startsWith('audio/');
}

export function voiceDeleteScope(isMine: boolean, everyone: boolean): 'me' | 'everyone' {
  if (isMine && everyone) return 'everyone';
  return 'me';
}

export function voiceRecordingAllowsSend(state: VoiceRecordingState): boolean {
  return state.status === 'stopped' && state.hasAudio && !state.cancelled;
}

export function voiceRecordingIsCancelled(state: VoiceRecordingState): boolean {
  return state.status === 'cancelled' || state.cancelled;
}

export function voiceStateTransition(from: VoiceRecordingStatus, action: string): VoiceRecordingStatus {
  switch (action) {
    case 'start':
      return 'recording';
    case 'pause':
      return from === 'recording' ? 'paused' : from;
    case 'resume':
      return from === 'paused' ? 'recording' : from;
    case 'stop':
      return from === 'recording' || from === 'paused' ? 'stopped' : from;
    case 'cancel':
      return 'cancelled';
    case 'reset':
      return 'idle';
    default:
      return from;
  }
}

export function buildWaveform(samples: ArrayLike<number> | null | undefined, bars = 20): number[] {
  const count = Math.max(1, Math.floor(Number(bars) || 20));
  const list = Array.from(samples ?? [], (value) => Number(value) || 0);
  if (!list.length) return Array.from({ length: count }, () => 4);
  return Array.from({ length: count }, (_, i) => {
    const value = list[Math.floor((i / count) * list.length)] || 0;
    return Math.max(4, Math.round((value / 255) * 40));
  });
}
