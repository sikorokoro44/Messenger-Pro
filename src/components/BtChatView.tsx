import React, { useEffect, useState } from 'react';

type BtDevice = { address: string; name: string };
type BtMessage = { id: string; from: string; text: string; ts: number };

interface BtBridge {
  isAvailable(): boolean;
  isEnabled(): boolean;
  startDiscovery(): void;
  stopDiscovery(): void;
  getDevices(): string; // JSON array
  connect(address: string): boolean;
  send(text: string): boolean;
  disconnect(): void;
}

declare global {
  interface Window {
    MessengerBT?: BtBridge;
    onBtDevices?: (json: string) => void;
    onBtMessage?: (json: string) => void;
    onBtStatus?: (status: string) => void;
  }
}

export function BtChatView() {
  const bridge = typeof window !== 'undefined' ? window.MessengerBT : undefined;
  const [status, setStatus] = useState<string>(bridge ? 'ready' : 'unavailable');
  const [devices, setDevices] = useState<BtDevice[]>([]);
  const [connected, setConnected] = useState<string | null>(null);
  const [messages, setMessages] = useState<BtMessage[]>([]);
  const [text, setText] = useState('');

  useEffect(() => {
    if (!bridge) return;
    window.onBtDevices = (json: string) => {
      try {
        const parsed = JSON.parse(json) as BtDevice[];
        setDevices(Array.isArray(parsed) ? parsed : []);
      } catch {
        setDevices([]);
      }
    };
    window.onBtMessage = (json: string) => {
      try {
        const parsed = JSON.parse(json) as BtMessage;
        setMessages((prev) => [...prev, parsed]);
      } catch {
        // ignore
      }
    };
    window.onBtStatus = (s: string) => setStatus(s);
    if (!bridge.isEnabled()) setStatus('disabled');
    return () => {
      window.onBtDevices = undefined;
      window.onBtMessage = undefined;
      window.onBtStatus = undefined;
    };
  }, [bridge]);

  if (!bridge) {
    return (
      <div className="p-6 text-center text-sm text-muted">
        Bluetooth chat is only available in the Android app. Open this screen on a phone with Bluetooth.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-4 gap-3">
      <div className="text-sm font-semibold">Offline Bluetooth chat</div>
      <div className="text-xs text-muted">Status: {status}</div>
      {!connected && (
        <>
          <button
            type="button"
            className="px-3 py-2 rounded-xl bg-accent text-white text-sm"
            onClick={() => bridge.startDiscovery()}
          >
            Find nearby phones
          </button>
          <ul className="flex flex-col gap-2">
            {devices.map((d) => (
              <li key={d.address}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 rounded-xl surface border border-line"
                  onClick={() => {
                    if (bridge.connect(d.address)) setConnected(d.address);
                  }}
                >
                  {d.name} <span className="text-xs text-muted">({d.address})</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {connected && (
        <>
          <div className="flex-1 overflow-y-auto flex flex-col gap-2">
            {messages.map((m) => (
              <div key={m.id} className="text-sm">
                <span className="font-semibold">{m.from}: </span>
                {m.text}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              className="flex-1 px-3 py-2 rounded-xl surface border border-line"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message"
            />
            <button
              type="button"
              className="px-3 py-2 rounded-xl bg-accent text-white text-sm"
              onClick={() => {
                if (bridge.send(text)) {
                  setMessages((prev) => [...prev, { id: `me-${Date.now()}`, from: 'me', text, ts: Date.now() }]);
                  setText('');
                }
              }}
            >
              Send
            </button>
            <button
              type="button"
              className="px-3 py-2 rounded-xl surface border border-line text-sm"
              onClick={() => {
                bridge.disconnect();
                setConnected(null);
              }}
            >
              Disconnect
            </button>
          </div>
        </>
      )}
    </div>
  );
}
