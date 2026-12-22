// Pure helpers for Messenger Pro presence.

export const PRESENCE_VALUES = ['available', 'busy', 'away', 'dnd', 'invisible', 'offline'] as const;
export type Presence = (typeof PRESENCE_VALUES)[number];

export const PRESENCE_LABELS: Record<Presence, string> = {
  available: 'Available',
  busy: 'Busy',
  away: 'Away',
  dnd: 'Do not disturb',
  invisible: 'Invisible',
  offline: 'Offline',
};

export function normalizePresence(value: unknown, fallback: Presence = 'available'): Presence {
  const raw = String(value ?? '').trim().toLowerCase();
  if (PRESENCE_VALUES.includes(raw as Presence)) return raw as Presence;
  if (raw === 'online') return 'available';
  if (raw === 'donotdisturb' || raw === 'do_not_disturb') return 'dnd';
  if (raw === 'idle') return 'away';
  return fallback;
}

export function presenceLabel(value: unknown): string {
  return PRESENCE_LABELS[normalizePresence(value)] ?? 'Available';
}

export function presenceVisible(value: unknown): boolean {
  const presence = normalizePresence(value);
  return presence !== 'invisible' && presence !== 'offline';
}

export function canShowLastSeen(visibility: unknown, isContact: boolean): boolean {
  const mode = String(visibility ?? 'contacts').trim().toLowerCase();
  if (mode === 'everyone') return true;
  if (mode === 'nobody') return false;
  return isContact;
}

export function canNotifyPresence(alerts: unknown, online: boolean): boolean {
  const record = (alerts && typeof alerts === 'object' ? alerts : {}) as Record<string, unknown>;
  const key = online ? 'on_online' : 'on_offline';
  return record[key] === true || record[key] === 1;
}

export function presenceExpiry(minutes: unknown, now = new Date()): string | null {
  const value = Math.round(Number(minutes) || 0);
  if (value <= 0) return null;
  return new Date(now.getTime() + Math.min(1440, value) * 60000).toISOString();
}

export function presenceExpired(expiresAt: unknown, now = new Date()): boolean {
  const raw = String(expiresAt ?? '').trim();
  if (!raw) return false;
  const at = new Date(raw).getTime();
  if (Number.isNaN(at)) return false;
  return at <= now.getTime();
}

export function activePresence(input: { presence?: unknown; presence_expires_at?: unknown; custom_text?: unknown } | null | undefined, now = new Date()): { presence: Presence; label: string; text: string; expired: boolean } {
  const data = input ?? {};
  const expired = presenceExpired(data.presence_expires_at, now);
  const presence = expired ? 'available' : normalizePresence(data.presence);
  return {
    presence,
    label: presenceLabel(presence),
    text: String(data.custom_text ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
    expired,
  };
}

export function idlePresence(lastActiveAt: unknown, now = new Date(), idleMinutes = 10): Presence {
  const at = new Date(String(lastActiveAt ?? '')).getTime();
  if (Number.isNaN(at)) return 'offline';
  return now.getTime() - at > idleMinutes * 60000 ? 'away' : 'available';
}

export function typingIndicator(input: { typing?: unknown; last_typing_at?: unknown } | null | undefined, now = new Date()): { typing: boolean; label: string } {
  const data = input ?? {};
  const at = new Date(String(data.last_typing_at ?? '')).getTime();
  const fresh = !Number.isNaN(at) && now.getTime() - at < 5000;
  const typing = Boolean(data.typing) && fresh;
  return { typing, label: typing ? 'typing...' : '' };
}

export function presenceSummary(rows: Array<Record<string, unknown>> | null | undefined): { online: number; away: number; offline: number } {
  let online = 0;
  let away = 0;
  let offline = 0;
  for (const row of rows || []) {
    const presence = normalizePresence(row.presence_status);
    if (presence === 'available' || presence === 'busy' || presence === 'dnd') online += 1;
    else if (presence === 'away') away += 1;
    else offline += 1;
  }
  return { online, away, offline };
}
