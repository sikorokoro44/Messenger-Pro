import React, { useEffect, useRef, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import {
  Activity,
  Hand,
  Link2,
  Mic,
  MicOff,
  MonitorUp,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  Maximize2,
  PictureInPicture2,
  Play,
  RefreshCw,
  Users,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { GroupCallView } from './GroupCallView';
import { classifyCallQuality } from '../lib/crypto';
import type { CallLinkRecord, CallRecord, CallSignalPayload, ContactRecord, UserProfile } from '../lib/types';

export interface ActiveCallState {
  callId: string;
  peerId: string;
  peerName: string;
  callType: 'voice' | 'video';
  status: 'ringing' | 'connected';
  isInitiator?: boolean;
}

interface RoomParticipant {
  userId: string;
  displayName: string;
  handRaised: boolean;
}

interface CallsWorkspaceProps {
  currentUser: UserProfile;
  contacts: ContactRecord[];
  activeCall: ActiveCallState | null;
  incomingSignal: CallSignalPayload | null;
  roomParticipants: RoomParticipant[];
  activeRoomId: string | null;
  onStartCall: (peerId: string, peerName: string, callType: 'voice' | 'video') => void;
  onEndCall: (durationSec: number) => void;
  onSendSignal: (payload: Omit<CallSignalPayload, 'fromUserId'>) => void;
  onJoinRoom: (roomId: string) => void;
  onLeaveRoom: (roomId: string) => void;
  onToggleHand: (roomId: string, raised: boolean) => void;
}

export const CallsWorkspace: React.FC<CallsWorkspaceProps> = ({
  currentUser,
  contacts,
  activeCall,
  incomingSignal,
  roomParticipants,
  activeRoomId,
  onStartCall,
  onEndCall,
  onSendSignal,
  onJoinRoom,
  onLeaveRoom,
  onToggleHand,
}) => {
  const t = useT();
  const lang = useLanguage().lang;
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [callLinks, setCallLinks] = useState<CallLinkRecord[]>([]);
  const [search, setSearch] = useState('');
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [videoQuality, setVideoQuality] = useState<'low' | 'medium' | 'high'>('medium');
  const [onHold, setOnHold] = useState(false);
  const [peerOnHold, setPeerOnHold] = useState(false);
  const [speakerMode, setSpeakerMode] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [roomTitle, setRoomTitle] = useState('');
  const [handRaised, setHandRaised] = useState(false);
  const [iceState, setIceState] = useState<string>('idle');
  const [iceMode, setIceMode] = useState<'stun-only' | 'stun+turn'>('stun-only');
  const [callSettings, setCallSettings] = useState<{ notifications: boolean; ringtone: string; vibration: boolean; captions: boolean; speakerBoost: boolean; lowBandwidth: boolean } | null>(null);
  const [missedReminders, setMissedReminders] = useState<Array<{ callId: string; text: string }>>([]);
  const [diagnostics, setDiagnostics] = useState<{ quality?: string; rtt_ms?: number; loss_pct?: number } | null>(null);
  const [analytics, setAnalytics] = useState<{ reliability?: { score?: number }; quality?: { averageRtt?: number } } | null>(null);
  const [schedules, setSchedules] = useState<Array<{ id: string; title: string; starts_at: string; call_type: string }>>([]);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [schedulePeer, setSchedulePeer] = useState('');
  const [scheduleStart, setScheduleStart] = useState('');
  const [scheduleType, setScheduleType] = useState<'voice' | 'video'>('voice');
  const [callMsg, setCallMsg] = useState('');
  const [callErr, setCallErr] = useState('');
  const [netStats, setNetStats] = useState<{ rttMs: number; lossPct: number; grade: string; bars: number }>({
    rttMs: 24,
    lossPct: 0,
    grade: t("Excellent"),
    bars: 4,
  });
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedMic, setSelectedMic] = useState('');
  const [selectedSpeaker, setSelectedSpeaker] = useState('');
  const [audioEnhancements, setAudioEnhancements] = useState({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
  const [callState, setCallState] = useState<'ringing' | 'connecting' | 'connected' | 'disconnected' | 'busy' | 'failed'>('ringing');
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [retryCallInfo, setRetryCallInfo] = useState<{ peerId: string; peerName: string; callType: 'voice' | 'video' } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'default');
  const [blockedCallers, setBlockedCallers] = useState<Array<{ id: string; display_name: string }>>([]);
  const [unknownToMissed, setUnknownToMissed] = useState(false);
  const [largeButtons, setLargeButtons] = useState(false);
  const [textSize, setTextSize] = useState<'normal' | 'large'>('normal');
  const [waitingCall, setWaitingCall] = useState(false);
  const [callTimedOut, setCallTimedOut] = useState(false);
  const [historyTab, setHistoryTab] = useState<'all' | 'missed'>('all');
  const [interrupted, setInterrupted] = useState(false);
  const [permState, setPermState] = useState<{ mic: string; camera: string }>({ mic: 'unknown', camera: 'unknown' });
  const [incomingVideoOffer, setIncomingVideoOffer] = useState<any>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const loadBlockedCallers = async () => {
    try {
      const res = await apiFetch<{ blocked: Array<{ id: string; display_name: string }> }>('/api/users/blocked').catch(() => ({ blocked: [] }));
      setBlockedCallers(res.blocked || []);
    } catch {
      // ignore
    }
  };

  const loadAudioDevices = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setAudioInputs(devices.filter((d) => d.kind === 'audioinput'));
      setAudioOutputs(devices.filter((d) => d.kind === 'audiooutput'));
    } catch {
      // ignore
    }
  };

  const checkPermissions = async () => {
    try {
      if (navigator.permissions) {
        const mic = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        const cam = await navigator.permissions.query({ name: 'camera' as PermissionName });
        setPermState({ mic: mic.state, camera: cam.state });
      }
    } catch {
      setPermState({ mic: 'unknown', camera: 'unknown' });
    }
  };

  const fixPermission = async (kind: 'mic' | 'camera') => {
    try {
      if (kind === 'mic') await navigator.mediaDevices.getUserMedia({ audio: true });
      else await navigator.mediaDevices.getUserMedia({ video: true });
      await checkPermissions();
    } catch {
      setMediaNotice(t('Permission denied'));
    }
  };

  const loadHistory = async () => {
    try {
      const [callsRes, linksRes, iceRes] = await Promise.all([
        apiFetch<{ calls: CallRecord[] }>('/api/calls'),
        apiFetch<{ links: CallLinkRecord[] }>('/api/calls/links'),
        apiFetch<{ mode?: 'stun-only' | 'stun+turn'; turnConfigured?: boolean }>('/api/calls/ice-config').catch(() => ({
          mode: 'stun-only' as const,
          turnConfigured: false,
        })),
      ]);
      setCalls(callsRes.calls);
      setCallLinks(linksRes.links);
      setIceMode(iceRes.mode === 'stun+turn' || iceRes.turnConfigured ? 'stun+turn' : 'stun-only');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    if (activeCall) setRetryCallInfo({ peerId: activeCall.peerId, peerName: activeCall.peerName, callType: activeCall.callType });
  }, [activeCall]);

  const loadCallExtras = async () => {
    try {
      const [settingsRes, remindersRes, diagRes, analyticsRes, schedRes] = await Promise.all([
        apiFetch<{ settings: any }>('/api/calls/settings').catch(() => ({ settings: null })),
        apiFetch<{ reminders: Array<{ callId: string; text: string }> }>('/api/calls/missed-reminders').catch(() => ({ reminders: [] })),
        apiFetch<{ diagnostics: any }>('/api/calls/diagnostics?rtt=50&loss=1').catch(() => ({ diagnostics: null })),
        apiFetch<{ reliability: any; quality: any }>('/api/calls/analytics').catch(() => ({ reliability: null, quality: null })),
        apiFetch<{ schedules: Array<{ id: string; title: string; starts_at: string; call_type: string }> }>('/api/calls/schedule').catch(() => ({ schedules: [] })),
      ]);
      setCallSettings(settingsRes.settings);
      setMissedReminders(remindersRes.reminders || []);
      setDiagnostics(diagRes.diagnostics || null);
      setAnalytics({ reliability: analyticsRes.reliability, quality: analyticsRes.quality });
      setSchedules(schedRes.schedules || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCallExtras();
    loadBlockedCallers();
    loadAudioDevices();
    const onVis = () => {
      if (document.hidden && activeCall) {
        setInterrupted(true);
        setOnHold(true);
        streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = false; });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [activeCall]);

  useEffect(() => {
    if (incomingSignal?.signalType === 'offer' && incomingSignal?.callType === 'video') {
      setIncomingVideoOffer(incomingSignal);
    }
  }, [incomingSignal]);

  // Setup RTCPeerConnection + local media when a 1:1 call becomes active
  useEffect(() => {
    if (!activeCall) {
      setElapsedSec(0);
      setOnHold(false);
      setPeerOnHold(false);
      setIceState('idle');
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      pcRef.current?.close();
      pcRef.current = null;
      pendingCandidatesRef.current = [];
      return;
    }

    let cancelled = false;
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);

    const initWebRtc = async () => {
      let iceServers: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
      try {
        const cfg = await apiFetch<{ iceServers: RTCIceServer[]; mode?: 'stun-only' | 'stun+turn'; turnConfigured?: boolean }>(
          '/api/calls/ice-config'
        );
        if (cfg.iceServers?.length) iceServers = cfg.iceServers;
        setIceMode(cfg.mode === 'stun+turn' || cfg.turnConfigured ? 'stun+turn' : 'stun-only');
      } catch {
        setIceMode('stun-only');
      }

      if (cancelled || typeof RTCPeerConnection === 'undefined') return;
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;
      setIceState(pc.iceConnectionState || 'new');
      setCallState('connecting');
      setCallTimedOut(false);

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          setCallState('connected');
          setReconnectAttempts(0);
        } else if (state === 'connecting') {
          setCallState('connecting');
        } else if (state === 'disconnected') {
          setCallState('disconnected');
          setReconnectAttempts((a) => {
            const next = a + 1;
            if (next >= 3) {
              setCallState('failed');
              if (activeCall) apiFetch(`/api/calls/${activeCall.callId}/failure`, { method: 'POST', body: JSON.stringify({ reason: 'reconnect_failed' }) }).catch(() => {});
            }
            return next;
          });
        } else if (state === 'failed') {
          setCallState('failed');
          if (activeCall) apiFetch(`/api/calls/${activeCall.callId}/failure`, { method: 'POST', body: JSON.stringify({ reason: 'connection_failed' }) }).catch(() => {});
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          onSendSignal({
            callId: activeCall.callId,
            targetUserId: activeCall.peerId,
            signalType: 'ice',
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        setIceState(pc.iceConnectionState);
      };

      pc.ontrack = (ev) => {
        if (remoteVideoRef.current && ev.streams[0]) {
          remoteVideoRef.current.srcObject = ev.streams[0];
        }
      };

      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: activeCall.callType === 'video' ? { facingMode, width: videoQuality === 'high' ? 1280 : videoQuality === 'medium' ? 640 : 320, height: videoQuality === 'high' ? 720 : videoQuality === 'medium' ? 480 : 240, frameRate: videoQuality === 'high' ? 30 : 15 } : false,
            audio: {
              echoCancellation: audioEnhancements.echoCancellation,
              noiseSuppression: audioEnhancements.noiseSuppression,
              autoGainControl: audioEnhancements.autoGainControl,
              deviceId: selectedMic ? { exact: selectedMic } : undefined,
            },
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (localVideoRef.current) localVideoRef.current.srcObject = stream;
          for (const track of stream.getTracks()) {
            pc.addTrack(track, stream);
          }
          setMediaNotice(null);
        } catch {
          setMediaNotice(t('Camera/microphone hardware unavailable; WebRTC data/signaling active.'));
          if (pc.createDataChannel) pc.createDataChannel('messenger-call-control');
        }
      } else if (pc.createDataChannel) {
        pc.createDataChannel('messenger-call-control');
      }

      if (activeCall.isInitiator) {
        try {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: activeCall.callType === 'video',
          });
          await pc.setLocalDescription(offer);
          onSendSignal({
            callId: activeCall.callId,
            targetUserId: activeCall.peerId,
            signalType: 'offer',
            sdp: offer,
            callType: activeCall.callType,
          });
        } catch {
          // ignore if peer connection closed mid-setup
        }
      }
    };

    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        setCallTimedOut(true);
        setCallState('failed');
        if (activeCall) apiFetch(`/api/calls/${activeCall.callId}/failure`, { method: 'POST', body: JSON.stringify({ reason: 'timeout_60s' }) }).catch(() => {});
      }
    }, 60000);

    initWebRtc();

    const clearT = () => clearTimeout(timeoutId);

    const statsInterval = window.setInterval(async () => {
      const pc = pcRef.current;
      if (!pc || !pc.getStats) return;
      try {
        const stats = await pc.getStats();
        let rttMs = 24;
        let lossPct = 0;
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded' && typeof report.currentRoundTripTime === 'number') {
            rttMs = Math.round(report.currentRoundTripTime * 1000);
          }
          if (report.type === 'inbound-rtp' && typeof report.packetsLost === 'number' && typeof report.packetsReceived === 'number') {
            const total = report.packetsLost + report.packetsReceived;
            if (total > 0) lossPct = Math.round((report.packetsLost / total) * 1000) / 10;
          }
        });
        const q = classifyCallQuality(rttMs, lossPct);
        setNetStats({ rttMs, lossPct, grade: q.grade, bars: q.bars });
      } catch {
        // ignore
      }
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(timer);
      clearInterval(statsInterval);
      clearTimeout(timeoutId);
    };
  }, [activeCall?.callId]);

  useEffect(() => {
    if (!activeCall || activeCall.callType !== 'video') return;
    const poor = netStats.lossPct > 5 || netStats.rttMs > 300;
    if (callSettings?.lowBandwidth || poor) {
      setVideoQuality('low');
      setCameraOff(true);
      streamRef.current?.getVideoTracks().forEach((t) => { t.enabled = false; });
    }
  }, [netStats, callSettings?.lowBandwidth, activeCall]);

  // Handle incoming WebRTC signaling frames
  useEffect(() => {
    if (!incomingSignal || !activeCall) return;
    const pc = pcRef.current;

    const handleSignal = async () => {
      if (activeCall && incomingSignal.signalType === 'offer') {
        setWaitingCall(true);
      }
      if (incomingSignal.signalType === 'hold') {
        setPeerOnHold(true);
        return;
      }
      if (incomingSignal.signalType === 'resume') {
        setPeerOnHold(false);
        return;
      }
      if (incomingSignal.signalType === 'hangup') {
        onEndCall(elapsedSec);
        return;
      }
      if (!pc) return;

      try {
        if (incomingSignal.signalType === 'offer' && incomingSignal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(incomingSignal.sdp));
          for (const cand of pendingCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          pendingCandidatesRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          onSendSignal({
            callId: activeCall.callId,
            targetUserId: incomingSignal.fromUserId,
            signalType: 'answer',
            sdp: answer,
          });
        } else if (incomingSignal.signalType === 'answer' && incomingSignal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(incomingSignal.sdp));
          for (const cand of pendingCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          }
          pendingCandidatesRef.current = [];
        } else if (incomingSignal.signalType === 'ice' && incomingSignal.candidate) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(incomingSignal.candidate));
          } else {
            pendingCandidatesRef.current.push(incomingSignal.candidate);
          }
        }
      } catch {
        // Ignore transient negotiation race
      }
    };

    handleSignal();
  }, [incomingSignal]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next && !onHold;
    });
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    setCameraOff(next);
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next && !onHold;
    });
  };

  const toggleHold = () => {
    const next = !onHold;
    setOnHold(next);
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    if (activeCall) {
      onSendSignal({
        callId: activeCall.callId,
        targetUserId: activeCall.peerId,
        signalType: next ? 'hold' : 'resume',
      });
      apiFetch(`/api/calls/${activeCall.callId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'connected', held: next }),
      }).catch(() => {});
    }
  };

  const switchCamera = async () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (!navigator.mediaDevices?.getUserMedia || !streamRef.current) return;
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextMode } });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;
      const oldTrack = streamRef.current.getVideoTracks()[0];
      if (oldTrack) {
        streamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      streamRef.current.addTrack(newTrack);
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) await sender.replaceTrack(newTrack);
      if (localVideoRef.current) localVideoRef.current.srcObject = streamRef.current;
    } catch {
      setMediaNotice(t('Only one camera available on this device.'));
    }
  };

  const switchMic = async (deviceId: string) => {
    setSelectedMic(deviceId);
    if (!navigator.mediaDevices?.getUserMedia || !streamRef.current) return;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId }, echoCancellation: audioEnhancements.echoCancellation, noiseSuppression: audioEnhancements.noiseSuppression, autoGainControl: audioEnhancements.autoGainControl } });
      const newTrack = newStream.getAudioTracks()[0];
      if (!newTrack) return;
      const oldTrack = streamRef.current.getAudioTracks()[0];
      if (oldTrack) {
        streamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      streamRef.current.addTrack(newTrack);
      const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) await sender.replaceTrack(newTrack);
    } catch {
      setMediaNotice(t('Microphone switch failed.'));
    }
  };

  const switchSpeaker = async (deviceId: string) => {
    setSelectedSpeaker(deviceId);
    const el = remoteVideoRef.current || localVideoRef.current;
    if (el && 'setSinkId' in el) {
      try {
        await (el as any).setSinkId(deviceId);
      } catch {
        setMediaNotice(t('Speaker switch failed.'));
      }
    }
  };

  const togglePictureInPicture = async () => {
    const el = remoteVideoRef.current || localVideoRef.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && el.requestPictureInPicture) {
        await el.requestPictureInPicture();
      } else {
        setMediaNotice(t('Picture-in-Picture is unavailable until a video stream is active.'));
      }
    } catch {
      setMediaNotice(t('Picture-in-Picture requires an active video frame.'));
    }
  };

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      try { new Notification(t('Call notifications enabled')); } catch { /* ignore */ }
    }
  };

  const startVideoCallWithPermission = async (peerId: string, peerName: string) => {
    try {
      await navigator.mediaDevices.getUserMedia({ video: true });
    } catch {
      setMediaNotice(t('Camera permission denied; video call cannot start.'));
      return;
    }
    onStartCall(peerId, peerName, 'video');
  };

  const toggleScreenShare = async () => {
    if (!screenSharing && navigator.mediaDevices?.getDisplayMedia) {
      if (!window.confirm(t('Share your screen?'))) return;
      try {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = display.getVideoTracks()[0];
        if (localVideoRef.current) localVideoRef.current.srcObject = display;
        const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && screenTrack) await sender.replaceTrack(screenTrack);
        setScreenSharing(true);
      } catch {
        setMediaNotice(t('Screen sharing cancelled or unavailable.'));
      }
    } else {
      setScreenSharing(false);
    }
  };

  const createCallLink = async () => {
    const res = await apiFetch<{ link: CallLinkRecord }>('/api/calls/links', {
      method: 'POST',
      body: JSON.stringify({ title: roomTitle.trim() || `${currentUser.display_name}'s Call Room`, call_type: 'video' }),
    });
    const url = `${window.location.origin}/?call=${res.link.id}`;
    setGeneratedLink(url);
    setRoomTitle('');
    await loadHistory();
  };

  const saveCallSettings = async () => {
    if (!callSettings) return;
    setCallMsg('');
    try {
      await apiFetch('/api/calls/settings', {
        method: 'PATCH',
        body: JSON.stringify(callSettings),
      });
      setCallMsg(t('callscenter.saveSettings'));
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const scheduleCall = async () => {
    if (!scheduleTitle.trim() || !scheduleStart) return;
    setCallMsg('');
    try {
      await apiFetch('/api/calls/schedule', {
        method: 'POST',
        body: JSON.stringify({ title: scheduleTitle, peerId: schedulePeer || null, startsAt: scheduleStart, callType: scheduleType }),
      });
      setScheduleTitle('');
      setScheduleStart('');
      setCallMsg(t('callscenter.scheduleNow'));
      await loadCallExtras();
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const cancelSchedule = async (id: string) => {
    try {
      await apiFetch(`/api/calls/schedule/${id}/cancel`, { method: 'POST' });
      await loadCallExtras();
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const callbackMissed = async (callId: string) => {
    try {
      const res = await apiFetch<{ callerId: string }>(`/api/calls/${callId}/callback`, { method: 'POST' });
      if (res.callerId) onStartCall(res.callerId, t('Callback'), 'voice');
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const reportCall = async (callId: string) => {
    if (!window.confirm(t('callscenter.report'))) return;
    try {
      await apiFetch(`/api/calls/${callId}/report`, { method: 'POST', body: JSON.stringify({ reason: 'spam', details: '' }) });
      setCallMsg(t('callscenter.reported'));
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const blockCaller = async (callId: string) => {
    if (!window.confirm(t('callscenter.block'))) return;
    try {
      await apiFetch(`/api/calls/${callId}/block`, { method: 'POST' });
      setCallMsg(t('callscenter.blocked'));
    } catch (err) {
      setCallErr((err as Error).message);
    }
  };

  const filteredCalls = calls.filter(
    (c) =>
      !search.trim() ||
      c.caller_name.toLowerCase().includes(search.toLowerCase()) ||
      c.peer_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={`flex-1 overflow-y-auto app-bg p-4 sm:p-6 ${largeButtons ? 'text-lg' : ''} ${textSize === 'large' ? 'text-base' : ''}`}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold">{t("Voice & Video Calls")}</h1>
              <span className="text-xs font-mono px-2.5 py-1 rounded-lg border border-line surface-2 text-ink-2">
                {iceMode === 'stun+turn' ? t('STUN + TURN Relay') : t('STUN Direct (TURN Optional)')}
              </span>
            </div>
            <p className="text-sm text-ink-3 mt-1">
              {t('WebRTC DTLS-SRTP calling over WebSockets, live quality telemetry, screen sharing, and joinable call rooms.')}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <input
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              placeholder={t("Room title (optional)")}
              className="input text-sm"
            />
            <button
              type="button"
              onClick={createCallLink}
              className="btn btn-secondary text-xs w-full sm:w-auto"
            >
              <Link2 className="w-4 h-4 accent-text" />
              <span>{t("Create Call Link")}</span>
            </button>
          </div>
        </div>

        {generatedLink && (
          <div className="p-4 rounded-2xl bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] border border-[color-mix(in_srgb,var(--accent-color)_22%,transparent)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <span className="font-mono break-all">{generatedLink}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(generatedLink)}
                className="btn btn-primary text-xs flex-1 sm:flex-none"
              >
                {t('Copy Link')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = new URL(generatedLink).searchParams.get('call');
                  if (id) onJoinRoom(id);
                }}
                className="btn btn-secondary text-xs flex-1 sm:flex-none"
              >
                {t('Enter Lobby')}
              </button>
            </div>
          </div>
        )}

        <GroupCallView currentUser={currentUser} />

        {/* Group Call Room Lobby */}
        {activeRoomId && (
          <div className="rounded-2xl border border-line bg-slate-950 text-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono accent-text">{t('GROUP CALL LOBBY')} · {activeRoomId}</div>
                <h2 className="font-display text-lg font-bold flex items-center gap-2 mt-0.5">
                  <Users className="w-4 h-4 accent-text" />
                  <span>{t('Active Participants ({count})', { count: roomParticipants.length })}</span>
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !handRaised;
                    setHandRaised(next);
                    onToggleHand(activeRoomId, next);
                  }}
                  className={`btn text-xs ${handRaised ? 'bg-amber-500 text-slate-950 border-amber-500' : 'border border-white/10 bg-white/10 hover:bg-white/15 text-white'}`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>{handRaised ? t('Lower Hand') : t('Raise Hand')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLeaveRoom(activeRoomId)}
                  className="btn btn-danger-solid text-xs"
                >
                  {t('Leave Room')}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {roomParticipants.map((p) => (
                <div key={p.userId} className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate">{p.displayName}</span>
                  {p.handRaised ? (
                    <span className="text-amber-400 font-mono inline-flex items-center gap-1">
                      <Hand className="w-3.5 h-3.5" /> {t('Hand Up')}
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-mono">{t("Connected")}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {incomingVideoOffer && (
          <div className="card p-4 space-y-3">
            <h2 className="font-display text-lg font-bold">{t('Incoming video call')}</h2>
            <video autoPlay playsInline muted className="w-full aspect-video rounded-xl bg-slate-900" />
            <div className="flex gap-2">
              <button type="button" onClick={() => { setIncomingVideoOffer(null); onStartCall(incomingVideoOffer.fromUserId, t('Incoming'), 'video'); }} className="btn btn-primary text-xs">{t('Accept')}</button>
              <button type="button" onClick={() => setIncomingVideoOffer(null)} className="btn btn-secondary text-xs">{t('Reject')}</button>
            </div>
          </div>
        )}

        {screenSharing && (
          <div className="bg-red-600 text-white text-xs px-3 py-2 rounded-xl">{t('Screen sharing active')}</div>
        )}

        {interrupted && (
          <div className="card p-4 space-y-2">
            <p className="text-sm">{t('Call paused')}</p>
            <button type="button" onClick={() => { setInterrupted(false); setOnHold(false); streamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = true; }); }} className="btn btn-primary text-xs">{t('Resume call')}</button>
          </div>
        )}

        {/* Active 1:1 WebRTC Call Stage */}
        {activeCall && (
          <div className="rounded-2xl bg-slate-950 text-white p-4 sm:p-6 border border-white/10 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-emerald-400 flex items-center gap-2">
                  <span>
                    {callState === 'connected' ? t('Encrypted in the browser with DTLS-SRTP') : t(callState)} · ICE: {iceState} · {iceMode === 'stun+turn' ? t('TURN Relay Ready') : t('STUN')}
                  </span>
                  <span>·</span>
                  <span>
                    {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold mt-1">
                  {activeCall.peerName} {onHold ? t('(On Hold)') : peerOnHold ? t('(Peer Placed Hold)') : ''}
                </h2>
                {reconnectAttempts > 0 && reconnectAttempts < 3 && (
                  <p className="text-xs text-amber-400">{t('Reconnecting')} ({reconnectAttempts}/3)</p>
                )}
                {(callState === 'failed' || callTimedOut) && (
                  <div className="flex items-center gap-2 mt-2">
                    <p className="text-xs text-red-400">{t('Call failed')}</p>
                    <button type="button" onClick={() => { if (retryCallInfo) onStartCall(retryCallInfo.peerId, retryCallInfo.peerName, retryCallInfo.callType); }} className="btn btn-secondary text-xs">{t('Retry')}</button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 inline-flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {netStats.grade} ({netStats.rttMs}ms · {netStats.lossPct}% loss)
                  </span>
                </span>
                <span className="text-ink-3 uppercase">{activeCall.callType} call</span>
              </div>
            </div>

            {activeCall.callType === 'video' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="relative aspect-video w-full rounded-xl bg-slate-900 border border-white/10 overflow-hidden flex items-center justify-center">
                  <video ref={localVideoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${cameraOff ? 'hidden' : ''}`} />
                  {(cameraOff || mediaNotice) && (
                    <div className="text-center p-4 text-xs text-ink-3">{mediaNotice || t('Local camera muted')}</div>
                  )}
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-[10px] font-mono">{t("You")}</span>
                </div>
                <div className="relative aspect-video w-full rounded-xl bg-slate-900 border border-white/10 overflow-hidden flex items-center justify-center">
                  <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-[10px] font-mono">
                    {activeCall.peerName} ({iceState})
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? t('Unmute microphone') : t('Mute microphone')}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${
                  muted ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white/10 hover:bg-white/15 border border-white/10 text-white'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{muted ? t("Unmute") : t("Mute")}</span>
              </button>
              <button
                type="button"
                onClick={() => setSpeakerMode((s) => !s)}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                <span>{speakerMode ? t("Speaker") : t("Earpiece")}</span>
              </button>
              <button
                type="button"
                onClick={toggleHold}
                className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${
                  onHold ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white/10 hover:bg-white/15 border border-white/10 text-white'
                }`}
              >
                {onHold ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span>{onHold ? t("Resume") : t("Hold")}</span>
              </button>
              {activeCall.callType === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={toggleCamera}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    {cameraOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                    <span>{cameraOff ? t('Camera On') : t('Camera Off')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={switchCamera}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{t("Flip Camera")}</span>
                  </button>
                  <select
                    value={videoQuality}
                    onChange={(e) => setVideoQuality(e.target.value as 'low' | 'medium' | 'high')}
                    className="min-h-[44px] px-2 rounded-xl bg-white/10 border border-white/10 text-white text-xs"
                  >
                    <option value="low">{t('Low')}</option>
                    <option value="medium">{t('Medium')}</option>
                    <option value="high">{t('High')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const el = remoteVideoRef.current || localVideoRef.current;
                        if (el && el.requestFullscreen) await el.requestFullscreen();
                      } catch {
                        setMediaNotice(t('Full screen is unavailable.'));
                      }
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span>{t('Full screen')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePictureInPicture}
                    className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                    <span>{t("PiP")}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleScreenShare}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <MonitorUp className="w-4 h-4" />
                <span>{screenSharing ? t('Stop Share') : t('Share Screen')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSendSignal({
                    callId: activeCall.callId,
                    targetUserId: activeCall.peerId,
                    signalType: 'hangup',
                  });
                  onEndCall(elapsedSec);
                }}
                className="btn btn-danger-solid text-xs min-h-[44px]"
              >
                <PhoneOff className="w-4 h-4" />
                <span>{t("End Call")}</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick Dial Contacts */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t("Quick Dial")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {contacts.slice(0, 6).map((c) => (
              <div
                key={c.contact_user_id}
                className="card p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{c.display_name}</div>
                  <div className="text-xs text-ink-3 capitalize">{c.presence_status}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(c.contact_user_id, c.display_name, 'voice')}
                    aria-label={t('Voice call {name}', { name: c.display_name })}
                    className="icon-btn icon-btn-bordered"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startVideoCallWithPermission(c.contact_user_id, c.display_name)}
                    aria-label={t('Video call {name}', { name: c.display_name })}
                    className="icon-btn icon-btn-bordered"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Saved Call Links */}
        {callLinks.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-ink-2">{t("Active Call Links")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {callLinks.map((lnk) => (
                <div key={lnk.id} className="card p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{lnk.title}</div>
                    <div className="text-ink-3 font-mono truncate">
                      {lnk.id} · Host: {lnk.creator_name || 'Member'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(lnk.id)}
                    className="btn btn-primary text-xs shrink-0"
                  >
                    {t('Join Room')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Call History */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex gap-2">
              <button type="button" onClick={() => setHistoryTab('all')} className={`btn text-xs ${historyTab === 'all' ? 'btn-primary' : 'btn-secondary'}`}>{t('All')}</button>
              <button type="button" onClick={() => setHistoryTab('missed')} className={`btn text-xs ${historyTab === 'missed' ? 'btn-primary' : 'btn-secondary'}`}>{t('Missed')}</button>
            </div>
            <h2 className="font-display text-sm font-semibold text-ink-2">{t("Recent Call History")}</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search call history...")}
              className="input text-sm sm:w-64"
            />
          </div>
          <div className="card overflow-hidden divide-y divide-line">
            {filteredCalls.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-3">{t("No call records yet.")}</div>
            ) : (
              filteredCalls.filter((c) => historyTab === 'missed' ? c.status === 'missed' : true).map((call) => (
                <div key={call.id} className="p-4 flex items-start gap-3 text-sm">
                  <div className="flex items-start gap-3 min-w-0">
                    {call.call_type === 'video' ? <Video className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" /> : call.status === 'missed' ? (
                      <PhoneMissed className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    ) : (
                      <PhoneIncoming className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold break-words">
                        {call.caller_name} → {call.peer_name}
                      </div>
                      <div className="text-xs text-ink-3 font-mono tabular-nums break-words">
                        {call.call_type} · {call.status} · {call.duration_sec}s · {formatDateTime(new Date(call.started_at), lang)}
                      </div>
                    </div>
                  </div>
                  {call.status === 'missed' && (
                    <button type="button" onClick={() => callbackMissed(call.id)} className="btn btn-primary text-xs shrink-0">{t('Call back')}</button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Call Settings */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.settings')}</h2>
          {callMsg && <p className="text-sm text-green-600">{callMsg}</p>}
          {callErr && <p className="text-sm text-red-500">{callErr}</p>}
          {callSettings && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={callSettings.notifications} onChange={(e) => setCallSettings({ ...callSettings, notifications: e.target.checked })} />
                {t('callscenter.notifications')}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={callSettings.vibration} onChange={(e) => setCallSettings({ ...callSettings, vibration: e.target.checked })} />
                {t('callscenter.vibration')}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={callSettings.captions} onChange={(e) => setCallSettings({ ...callSettings, captions: e.target.checked })} />
                {t('callscenter.captions')}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={callSettings.speakerBoost} onChange={(e) => setCallSettings({ ...callSettings, speakerBoost: e.target.checked })} />
                {t('callscenter.speakerBoost')}
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={callSettings.lowBandwidth} onChange={(e) => setCallSettings({ ...callSettings, lowBandwidth: e.target.checked })} />
                {t('callscenter.lowBandwidth')}
              </label>
              <label className="text-sm">
                <span className="block text-ink-3 mb-1">{t('callscenter.ringtone')}</span>
                <input className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={callSettings.ringtone} onChange={(e) => setCallSettings({ ...callSettings, ringtone: e.target.value })} />
              </label>
            </div>
          )}
          <button type="button" onClick={saveCallSettings} className="btn btn-primary text-xs">{t('callscenter.saveSettings')}</button>
        </div>

        {/* Audio devices */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Audio devices')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <label className="text-sm">
              <span className="block text-ink-3 mb-1">{t('Microphone')}</span>
              <select value={selectedMic} onChange={(e) => switchMic(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]">
                {audioInputs.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || t('Microphone')} {/bluetooth/i.test(d.label) ? t('Bluetooth') : ''}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="block text-ink-3 mb-1">{t('Speaker')}</span>
              <select value={selectedSpeaker} onChange={(e) => switchSpeaker(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]">
                {audioOutputs.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || t('Speaker')} {/bluetooth/i.test(d.label) ? t('Bluetooth') : ''}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={audioEnhancements.echoCancellation} onChange={(e) => setAudioEnhancements({ ...audioEnhancements, echoCancellation: e.target.checked })} />{t('Echo cancellation')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={audioEnhancements.noiseSuppression} onChange={(e) => setAudioEnhancements({ ...audioEnhancements, noiseSuppression: e.target.checked })} />{t('Noise suppression')}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={audioEnhancements.autoGainControl} onChange={(e) => setAudioEnhancements({ ...audioEnhancements, autoGainControl: e.target.checked })} />{t('Automatic gain control')}</label>
          </div>
          <p className="text-xs text-ink-3">{t('The device may ignore these requests.')}</p>
        </div>

        {/* Call notifications */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Call notifications')}</h2>
          <p className="text-xs text-ink-3">{t('Notification permission')}: {notificationPermission}</p>
          <button type="button" onClick={requestNotifications} className="btn btn-secondary text-xs">{t('Ask for notification permission')}</button>
        </div>

        {/* Call privacy */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Call privacy')}</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={unknownToMissed} onChange={(e) => setUnknownToMissed(e.target.checked)} />{t('Send unknown callers to missed call')}</label>
          <div className="space-y-2">
            {blockedCallers.map((b) => (
              <div key={b.id} className="flex items-center justify-between text-xs">
                <span>{b.display_name}</span>
                <button type="button" onClick={async () => { await apiFetch(`/api/users/${b.id}/block`, { method: 'POST', body: JSON.stringify({ blocked: false }) }); await loadBlockedCallers(); }} className="btn btn-secondary text-xs">{t('Unblock')}</button>
              </div>
            ))}
            {blockedCallers.length === 0 && <p className="text-xs text-ink-3">{t('No blocked callers')}</p>}
          </div>
        </div>

        {/* Accessibility */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Call accessibility')}</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={largeButtons} onChange={(e) => setLargeButtons(e.target.checked)} />{t('Large buttons')}</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={textSize === 'large'} onChange={(e) => setTextSize(e.target.checked ? 'large' : 'normal')} />{t('Large text')}</label>
        </div>

        {/* Call waiting notice */}
        {waitingCall && (
          <div className="card p-4 space-y-2">
            <p className="text-sm">{t('Incoming call waiting')}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setWaitingCall(false)} className="btn btn-primary text-xs">{t('Accept')}</button>
              <button type="button" onClick={() => setWaitingCall(false)} className="btn btn-secondary text-xs">{t('Decline')}</button>
              <button type="button" onClick={() => setWaitingCall(false)} className="btn btn-secondary text-xs">{t('Switch')}</button>
            </div>
          </div>
        )}

        {/* Failure report */}
        {activeCall && (
          <div className="card p-4 space-y-2">
            <button type="button" onClick={() => apiFetch(`/api/calls/${activeCall.callId}/failure`, { method: 'POST', body: JSON.stringify({ reason: 'manual' }) })} className="btn btn-danger text-xs">{t('Report failure')}</button>
          </div>
        )}

        {/* Media not recorded */}
        <p className="text-xs text-ink-3">{t('Media is not recorded or stored.')}</p>

        {/* Permission management */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Call permissions')}</h2>
          <button type="button" onClick={checkPermissions} className="btn btn-secondary text-xs">{t('Check permissions')}</button>
          <p className="text-xs text-ink-3">{t('Microphone')}: {permState.mic} · {t('Camera')}: {permState.camera}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => fixPermission('mic')} className="btn btn-secondary text-xs">{t('Fix microphone')}</button>
            <button type="button" onClick={() => fixPermission('camera')} className="btn btn-secondary text-xs">{t('Fix camera')}</button>
          </div>
        </div>

        {/* Reliability monitoring */}
        <div className="card p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('Call reliability')}</h2>
          <p className="text-xs text-ink-3">{t('Total calls')}: {calls.length} · {t('Failed')}: {calls.filter((c: any) => c.status === 'failed').length} · {t('Average duration')}: {Math.round(calls.reduce((s, c) => s + (c.duration_sec || 0), 0) / (calls.length || 1))}s</p>
          <p className="text-xs text-ink-3">{t('Last failure')}: {(calls.find((c: any) => c.status === 'failed') as any)?.failure_reason || '-'}</p>
        </div>

        {/* Missed Reminders */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.missedReminders')}</h2>
          <div className="card overflow-hidden divide-y divide-line">
            {missedReminders.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-3">{t('callscenter.noMissedReminders')}</div>
            ) : (
              missedReminders.map((r) => (
                <div key={r.callId} className="p-4 flex items-center justify-between gap-3 text-sm">
                  <span className="text-ink-2">{r.text}</span>
                  <button type="button" onClick={() => callbackMissed(r.callId)} className="btn btn-primary text-xs">{t('callscenter.callback')}</button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Diagnostics & Analytics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="card p-4 space-y-2 text-sm">
            <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.diagnostics')}</h2>
            {diagnostics && (
              <div className="text-ink-3">
                {t('callscenter.turnStatus')}: {diagnostics.quality || 'n/a'} · RTT {diagnostics.rtt_ms ?? '-'}ms · Loss {diagnostics.loss_pct ?? '-'}%
              </div>
            )}
            <p className="text-xs text-ink-3">ICE: {iceMode} · {iceState}</p>
          </div>
          <div className="card p-4 space-y-2 text-sm">
            <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.analytics')}</h2>
            {analytics && (
              <div className="text-ink-3">
                {t('callscenter.reliability')}: {analytics.reliability?.score ?? '-'} · {t('callscenter.diagnostics')}: {analytics.quality?.averageRtt ?? '-'}ms
              </div>
            )}
          </div>
        </div>

        {/* Scheduled Calls */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.schedule')}</h2>
          <div className="card p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input className="px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" placeholder={t('callscenter.scheduleTitle')} value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} />
              <input className="px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" placeholder="peer id" value={schedulePeer} onChange={(e) => setSchedulePeer(e.target.value)} />
              <input type="datetime-local" className="px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={scheduleStart} onChange={(e) => setScheduleStart(e.target.value)} />
              <select className="px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={scheduleType} onChange={(e) => setScheduleType(e.target.value as 'voice' | 'video')}>
                <option value="voice">voice</option>
                <option value="video">video</option>
              </select>
            </div>
            <button type="button" onClick={scheduleCall} className="btn btn-primary text-xs">{t('callscenter.scheduleNow')}</button>
          </div>
          <div className="card overflow-hidden divide-y divide-line">
            {schedules.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-3">{t('callscenter.noSchedules')}</div>
            ) : (
              schedules.map((s) => (
                <div key={s.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-xs text-ink-3">{s.call_type} · {formatDateTime(new Date(s.starts_at), lang)}</div>
                  </div>
                  <button type="button" onClick={() => cancelSchedule(s.id)} className="btn btn-danger text-xs">{t('callscenter.cancelSchedule')}</button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Actions on history */}
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-ink-2">{t('callscenter.allHistory')}</h2>
          <div className="card overflow-hidden divide-y divide-line">
            {filteredCalls.map((call) => (
              <div key={call.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold break-words">{call.caller_name} → {call.peer_name}</div>
                  <div className="text-xs text-ink-3">{call.call_type} · {call.status} · {call.duration_sec}s</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => reportCall(call.id)} className="btn btn-secondary text-xs">{t('callscenter.report')}</button>
                  <button type="button" onClick={() => blockCaller(call.id)} className="btn btn-danger text-xs">{t('callscenter.block')}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
