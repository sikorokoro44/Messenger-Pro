import React, { useState } from 'react';
import { useT } from '../i18n';
import {
  MAX_ROOM_SIZE, makeRoomCode, isValidRoomCode, isValidRoomTitle, normalizeRoomTitle,
  capacityForConnection, canJoin, isHost, canMute, toggleHandRaise, activeSpeaker,
  removeParticipant, setMuted, type VoiceRoom, type RoomParticipant,
} from '../lib/voiceRoom';

interface Props {
  currentUser: { id: string; display_name?: string };
}

export function VoiceRoomView({ currentUser }: Props) {
  const t = useT();
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<VoiceRoom | null>(null);
  const [hands, setHands] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const hasMic = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  const createRoom = () => {
    const nt = normalizeRoomTitle(title);
    if (!nt) { setError('Title must be 3 to 60 characters'); return; }
    const cap = capacityForConnection(true);
    const newRoom: VoiceRoom = {
      code: makeRoomCode(title),
      title: nt,
      hostId: currentUser.id,
      capacity: cap.capacity,
      participants: [{ id: currentUser.id, name: currentUser.display_name || 'Host', muted: false, handRaised: false, level: 0 }],
    };
    setRoom(newRoom);
    setCode(newRoom.code);
    setError('');
    setNotice('Room created');
  };

  const joinRoom = () => {
    if (!isValidRoomCode(code)) { setError('Enter a valid 6-character code'); return; }
    if (!room || room.code !== code.trim().toUpperCase()) { setError('Room not found'); return; }
    const check = canJoin(room, currentUser.id);
    if (!check.allowed) { setError(check.reason || 'Cannot join'); return; }
    if (!room.participants.some((p) => p.id === currentUser.id)) {
      const p: RoomParticipant = { id: currentUser.id, name: currentUser.display_name || 'Guest', muted: false, handRaised: false, level: 0 };
      setRoom({ ...room, participants: [...room.participants, p] });
    }
    setError('');
    setNotice('Joined room');
  };

  const leaveRoom = () => {
    if (!room) return;
    if (isHost(room, currentUser.id)) {
      setRoom(null);
    } else {
      setRoom(removeParticipant(room, currentUser.id));
    }
    setHands(new Set());
    setNotice('Left room');
  };

  const toggleMuteSelf = () => {
    if (!room) return;
    const me = room.participants.find((p) => p.id === currentUser.id);
    if (!me) return;
    setRoom(setMuted(room, currentUser.id, !me.muted));
  };

  const hostMute = (targetId: string) => {
    if (!room || !canMute(room, currentUser.id, targetId)) return;
    const target = room.participants.find((p) => p.id === targetId);
    if (!target) return;
    setRoom(setMuted(room, targetId, !target.muted));
  };

  const hostRemove = (targetId: string) => {
    if (!room || !isHost(room, currentUser.id) || targetId === currentUser.id) return;
    setRoom(removeParticipant(room, targetId));
  };

  const raiseHand = () => {
    setHands(toggleHandRaise(hands, currentUser.id));
  };

  const speakerId = room ? activeSpeaker(room.participants) : null;

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="text-sm font-semibold">Live voice rooms</div>
      <div className="text-xs text-muted">Audio only, up to {MAX_ROOM_SIZE} people. Free TURN relay.</div>
      {!hasMic && (
        <div className="text-xs text-amber-600">No microphone found. The room screen still opens, but audio will not work.</div>
      )}
      {!room && (
        <>
          <input
            className="px-3 py-2 rounded-xl surface border border-line"
            placeholder="Room title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {!isValidRoomTitle(title) && title.length > 0 && <div className="text-xs text-red-500">Title must be 3 to 60 characters</div>}
          <button
            type="button"
            className="px-3 py-2 rounded-xl bg-accent text-white text-sm disabled:opacity-50"
            disabled={!isValidRoomTitle(title)}
            onClick={createRoom}
          >
            Create room
          </button>
          <div className="flex gap-2">
            <input
              className="flex-1 px-3 py-2 rounded-xl surface border border-line"
              placeholder="Join by code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button
              type="button"
              className="px-3 py-2 rounded-xl surface border border-line text-sm"
              onClick={joinRoom}
            >
              Join
            </button>
          </div>
          {error && <div className="text-xs text-red-500">{error}</div>}
        </>
      )}
      {room && (
        <>
          <div className="text-sm font-semibold">{room.title} <span className="text-xs text-muted">({room.code})</span></div>
          <div className="text-xs text-muted">{room.participants.length}/{room.capacity} people</div>
          <ul className="flex flex-col gap-2">
            {room.participants.map((p) => (
              <li key={p.id} className={`flex items-center justify-between px-3 py-2 rounded-xl surface border border-line ${speakerId === p.id ? 'ring-2 ring-accent' : ''}`}>
                <span className="text-sm">
                  {p.name} {p.muted ? '(muted)' : ''} {hands.has(p.id) ? '✋' : ''}
                </span>
                <div className="flex gap-1">
                  {p.id === currentUser.id && (
                    <button type="button" className="text-xs px-2 py-1 rounded-lg surface border border-line" onClick={toggleMuteSelf}>
                      {p.muted ? 'Unmute' : 'Mute'}
                    </button>
                  )}
                  {isHost(room, currentUser.id) && p.id !== currentUser.id && (
                    <>
                      <button type="button" className="text-xs px-2 py-1 rounded-lg surface border border-line" onClick={() => hostMute(p.id)}>
                        {p.muted ? 'Unmute' : 'Mute'}
                      </button>
                      <button type="button" className="text-xs px-2 py-1 rounded-lg surface border border-line" onClick={() => hostRemove(p.id)}>
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button type="button" className="px-3 py-2 rounded-xl surface border border-line text-sm" onClick={raiseHand}>
              {hands.has(currentUser.id) ? 'Lower hand' : 'Raise hand'}
            </button>
            <button type="button" className="px-3 py-2 rounded-xl bg-red-500 text-white text-sm" onClick={leaveRoom}>
              Leave room
            </button>
          </div>
          {notice && <div className="text-xs text-muted">{notice}</div>}
          {error && <div className="text-xs text-red-500">{error}</div>}
        </>
      )}
    </div>
  );
}
