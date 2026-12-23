import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { apiFetch } from '../lib/api';
import { Users, Mic, MicOff, Hand, Monitor, X, Check, Shield } from 'lucide-react';

interface GroupCallViewProps {
  currentUser: { id: string; display_name?: string };
}

export const GroupCallView: React.FC<GroupCallViewProps> = ({ currentUser }) => {
  const t = useT();
  const [conversationId, setConversationId] = useState('');
  const [callId, setCallId] = useState('');
  const [loadId, setLoadId] = useState('');
  const [kind, setKind] = useState<'voice' | 'video'>('voice');
  const [capacity, setCapacity] = useState('8');
  const [lobbyEnabled, setLobbyEnabled] = useState(true);
  const [screenAllowed, setScreenAllowed] = useState(true);
  const [screenHostOnly, setScreenHostOnly] = useState(false);
  const [call, setCall] = useState<Record<string, unknown> | null>(null);
  const [participants, setParticipants] = useState<Array<Record<string, unknown>>>([]);
  const [speaker, setSpeaker] = useState<Record<string, unknown> | null>(null);
  const [hands, setHands] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [screenQuality, setScreenQuality] = useState('1280x720@15');
  const [cameraError, setCameraError] = useState('');
  const [screenSharing, setScreenSharing] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (call && String(call.kind) === 'video' && !localStream) {
      navigator.mediaDevices?.getUserMedia({ video: true, audio: true }).then((s) => setLocalStream(s)).catch(() => setLocalStream(null));
    }
  }, [call, localStream]);

  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  const loadCall = async (id: string) => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ call: Record<string, unknown>; participants: Array<Record<string, unknown>>; speaker: Record<string, unknown>; raised_hands: Array<Record<string, unknown>> }>(`/api/group-calls/${id}`);
      setCall(data.call || null);
      setParticipants(Array.isArray(data.participants) ? data.participants : []);
      setSpeaker(data.speaker || null);
      setHands(Array.isArray(data.raised_hands) ? data.raised_hands : []);
      setCallId(id);
    } catch (e) {
      setError((e as Error).message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const startCall = async () => {
    if (!conversationId.trim()) {
      setError(t('Conversation required'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ id: string }>(`/api/group-calls`, {
        method: 'POST',
        body: JSON.stringify({
          conversationId: conversationId.trim(),
          kind,
          capacity: Number(capacity) || 8,
          lobby: { lobbyEnabled },
          screenShare: { allowed: screenAllowed, hostOnly: screenHostOnly },
        }),
      });
      setNotice(t('Group call started'));
      await loadCall(data.id);
    } catch (e) {
      setError((e as Error).message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const joinCall = async () => {
    if (!callId) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ state: string; lobby: boolean }>(`/api/group-calls/${callId}/join`, { method: 'POST' });
      setNotice(data.lobby ? t('You are in the lobby') : t('Joined call'));
      await loadCall(callId);
    } catch (e) {
      setError((e as Error).message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const leaveCall = async () => {
    if (!callId) return;
    await apiFetch(`/api/group-calls/${callId}/leave`, { method: 'POST' });
    setNotice(t('Left call'));
    await loadCall(callId);
  };

  const endCall = async () => {
    if (!callId) return;
    if (!window.confirm(t('End call for everyone?'))) return;
    await apiFetch(`/api/group-calls/${callId}/end`, { method: 'POST' });
    setNotice(t('Call ended'));
    await loadCall(callId);
  };

  const muteUser = async (userId: string, muted: boolean) => {
    await apiFetch(`/api/group-calls/${callId}/mute/${userId}`, { method: 'POST', body: JSON.stringify({ muted }) });
    await loadCall(callId);
  };

  const admitUser = async (userId: string) => {
    await apiFetch(`/api/group-calls/${callId}/admit/${userId}`, { method: 'POST' });
    await loadCall(callId);
  };

  const removeUser = async (userId: string) => {
    if (!window.confirm(t('Remove this participant?'))) return;
    await apiFetch(`/api/group-calls/${callId}/remove/${userId}`, { method: 'POST' });
    await loadCall(callId);
  };

  const toggleHand = async () => {
    await apiFetch(`/api/group-calls/${callId}/hand`, { method: 'POST' });
    await loadCall(callId);
  };

  const startScreenShare = async () => {
    if (!window.confirm(t('Share your screen?'))) return;
    setCameraError('');
    try {
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
      const track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      const [w, h, fps] = screenQuality.split(/x|@/).map((v) => Number(v));
      await apiFetch(`/api/group-calls/${callId}/screen-share`, {
        method: 'POST',
        body: JSON.stringify({ action: 'start', width: w || settings.width, height: h || settings.height, fps: fps || 15 }),
      });
      setNotice(t('Screen sharing started'));
      setScreenSharing(true);
      stream.getTracks().forEach((tr: MediaStreamTrack) => tr.stop());
      await loadCall(callId);
    } catch (e) {
      setCameraError((e as Error).message || t('Screen sharing denied'));
    }
  };

  const stopScreenShare = async () => {
    await apiFetch(`/api/group-calls/${callId}/screen-share`, { method: 'POST', body: JSON.stringify({ action: 'stop' }) });
    setNotice(t('Screen sharing stopped'));
    setScreenSharing(false);
    await loadCall(callId);
  };

  const inviteMembers = async () => {
    if (!conversationId || !callId) return;
    try {
      await apiFetch(`/api/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ body: `Join call: ${window.location.origin}/?call=${callId}` }) });
      setNotice(t('Invites sent'));
    } catch (e) {
      setError((e as Error).message || t('common.error'));
    }
  };

  const role = (p: Record<string, unknown>) => String(p.role ?? 'member');
  const isHost = participants.some((p) => p.user_id === currentUser.id && role(p) === 'host');
  const myParticipant = participants.find((p) => p.user_id === currentUser.id);
  const waiting = participants.filter((p) => p.state === 'waiting');
  const joined = participants.filter((p) => p.state === 'joined');

  useEffect(() => {
    if (callId) void loadCall(callId);
  }, []);

  return (
    <div className="space-y-4">
      <div className="card p-4 space-y-3">
        <h2 className="font-display text-lg font-bold">{t('Group calls')}</h2>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {notice && <p className="text-sm text-green-600">{notice}</p>}
        {cameraError && <p className="text-sm text-red-500">{cameraError}</p>}
        {screenSharing && <div className="bg-red-600 text-white text-xs px-3 py-2 rounded-xl">{t('Screen sharing active')}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t('Start a group call')}</h3>
            <input className="input text-sm" placeholder={t('Conversation id')} value={conversationId} onChange={(e) => setConversationId(e.target.value)} />
            <select className="input text-sm" value={kind} onChange={(e) => setKind(e.target.value as 'voice' | 'video')}>
              <option value="voice">{t('Voice')}</option>
              <option value="video">{t('Video')}</option>
            </select>
            <input className="input text-sm" placeholder={t('Capacity')} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={lobbyEnabled} onChange={(e) => setLobbyEnabled(e.target.checked)} /> {t('Lobby')}</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={screenAllowed} onChange={(e) => setScreenAllowed(e.target.checked)} /> {t('Allow screen share')}</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={screenHostOnly} onChange={(e) => setScreenHostOnly(e.target.checked)} /> {t('Host only screen share')}</label>
            <button type="button" onClick={startCall} disabled={loading} className="btn btn-primary text-xs w-full">{t('Start')}</button>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t('Join or load a call')}</h3>
            <input className="input text-sm" placeholder={t('Call id')} value={loadId} onChange={(e) => setLoadId(e.target.value)} />
            <div className="flex gap-2">
              <button type="button" onClick={() => { setCallId(loadId); void loadCall(loadId); }} className="btn btn-secondary text-xs flex-1">{t('Load')}</button>
              <button type="button" onClick={joinCall} className="btn btn-primary text-xs flex-1">{t('Join')}</button>
            </div>
            {call && (
              <div className="text-xs text-ink-2 space-y-1">
                <div>{t('Status')}: {String(call.status)}</div>
                <div>{t('Kind')}: {String(call.kind)}</div>
                <div>{t('Capacity')}: {String(call.capacity)}</div>
                <div>{t('Host')}: {String(call.host_id)}</div>
              </div>
            )}
          </div>
        </div>

        {call && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={toggleHand} className="btn btn-secondary text-xs">{t('Raise hand')}</button>
              <button type="button" onClick={leaveCall} className="btn btn-secondary text-xs">{t('Leave')}</button>
              {isHost && <button type="button" onClick={endCall} className="btn btn-danger-solid text-xs">{t('End for all')}</button>}
              <select className="input text-xs w-auto" value={screenQuality} onChange={(e) => setScreenQuality(e.target.value)}>
                <option value="1280x720@15">720p</option>
                <option value="1920x1080@30">1080p</option>
                <option value="640x480@10">480p</option>
              </select>
              <button type="button" onClick={startScreenShare} className="btn btn-secondary text-xs">{t('Share screen')}</button>
              <button type="button" onClick={inviteMembers} className="btn btn-secondary text-xs">{t('Invite')}</button>
              <button type="button" onClick={stopScreenShare} className="btn btn-secondary text-xs">{t('Stop sharing')}</button>
            </div>

            {waiting.length > 0 && (
              <div className="card p-3 space-y-2">
                <h3 className="text-sm font-bold">{t('Lobby waiting list')}</h3>
                {waiting.map((p) => (
                  <div key={String(p.user_id)} className="flex items-center justify-between text-xs">
                    <span>{String(p.user_id)}</span>
                    <div className="flex gap-2">
                      {isHost && <button type="button" onClick={() => admitUser(String(p.user_id))} className="btn btn-primary text-xs">{t('Admit')}</button>}
                      {isHost && <button type="button" onClick={() => removeUser(String(p.user_id))} className="btn btn-secondary text-xs">{t('Deny')}</button>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {call && String(call.kind) === 'video' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {joined.map((p) => {
                  const highlighted = speaker && speaker.userId === p.user_id;
                  const isSelf = p.user_id === currentUser.id;
                  return (
                    <div key={String(p.user_id)} className={`aspect-video rounded-xl border-2 ${highlighted ? 'border-[var(--accent-color)]' : 'border-white/10'} bg-slate-900 flex items-center justify-center text-xs overflow-hidden`}>
                      {isSelf && localStream ? (
                        <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        <span>{String(p.user_id)}{highlighted ? ` (${t('Speaker')})` : ''}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="card p-3 space-y-2">
              <h3 className="text-sm font-bold">{t('Participants')}</h3>
              {joined.map((p) => {
                const highlighted = speaker && speaker.userId === p.user_id;
                return (
                  <div key={String(p.user_id)} className={`flex items-center justify-between text-xs rounded-lg p-2 ${highlighted ? 'bg-[var(--accent-color)] text-white' : 'surface-2'}`}>
                    <span className="font-semibold">{String(p.user_id)}{p.user_id === currentUser.id ? ` (${t('You')})` : ''}</span>
                    <div className="flex items-center gap-2">
                      {Boolean(p.hand_raised) && <Hand className="w-3.5 h-3.5 text-amber-400" />}
                      {Boolean(p.sharing_screen) && <Monitor className="w-3.5 h-3.5" />}
                      <span>{p.muted ? t('Muted') : t('Speaking')}</span>
                      {p.user_id === currentUser.id && (
                        <button type="button" onClick={() => muteUser(String(p.user_id), !Boolean(p.muted))} className="icon-btn">
                          {p.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>
                      )}
                      {isHost && p.user_id !== currentUser.id && (
                        <>
                          <button type="button" onClick={() => muteUser(String(p.user_id), true)} className="icon-btn" title={t('Mute')}>
                            <MicOff className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => removeUser(String(p.user_id))} className="icon-btn" title={t('Remove')}>
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {hands.length > 0 && (
              <div className="card p-3 space-y-2">
                <h3 className="text-sm font-bold">{t('Raised hands')}</h3>
                {hands.map((h, idx) => (
                  <div key={idx} className="text-xs">{String(h.user_id ?? h.userId)}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
