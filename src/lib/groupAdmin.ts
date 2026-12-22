// Pure helpers for Messenger Pro group profiles, invitations, members,
// administrators, ownership transfer and the group activity log.

export const GROUP_ROLES = ['owner', 'admin', 'moderator', 'member'] as const;
export type GroupRole = (typeof GROUP_ROLES)[number];

const RANK: Record<GroupRole, number> = { owner: 3, admin: 2, moderator: 1, member: 0 };

export function normalizeGroupRole(value: unknown): GroupRole {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'owner' || raw === 'creator') return 'owner';
  if (raw === 'admin' || raw === 'administrator') return 'admin';
  if (raw === 'moderator' || raw === 'mod') return 'moderator';
  return 'member';
}

export function roleRank(value: unknown): number {
  return RANK[normalizeGroupRole(value)];
}

/** Owner and admins may change group settings and members. */
export function canManageGroup(role: unknown): boolean {
  return roleRank(role) >= 2;
}

/** Moderators may remove messages and mute people, no settings. */
export function canModerate(role: unknown): boolean {
  return roleRank(role) >= 1;
}

export function canAssignRole(actorRole: unknown, targetRole: unknown, nextRole: unknown): boolean {
  const actor = roleRank(actorRole);
  const target = roleRank(targetRole);
  const next = roleRank(nextRole);
  if (normalizeGroupRole(nextRole) === 'owner') return false;
  if (actor < 2) return false;
  return next < actor && target < actor;
}

export function canRemoveMember(actorRole: unknown, targetRole: unknown, isSelf = false): boolean {
  if (isSelf) return false;
  if (normalizeGroupRole(targetRole) === 'owner') return false;
  return roleRank(actorRole) > roleRank(targetRole) && canManageGroup(actorRole);
}

export function canTransferOwnership(actorRole: unknown, targetRole: unknown, isSelf = false): boolean {
  if (isSelf) return false;
  return normalizeGroupRole(actorRole) === 'owner' && normalizeGroupRole(targetRole) !== 'owner';
}

// ---------- Permissions ----------

export const GROUP_PERMISSIONS = [
  'change_settings',
  'invite_members',
  'remove_members',
  'assign_roles',
  'pin_messages',
  'delete_messages',
  'send_announcements',
  'transfer_ownership',
  'view_activity',
  'start_call',
  'share_screen',
] as const;

export type GroupPermission = (typeof GROUP_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<GroupRole, GroupPermission[]> = {
  owner: [...GROUP_PERMISSIONS],
  admin: [
    'change_settings',
    'invite_members',
    'remove_members',
    'assign_roles',
    'pin_messages',
    'delete_messages',
    'send_announcements',
    'view_activity',
    'start_call',
    'share_screen',
  ],
  moderator: ['remove_members', 'pin_messages', 'delete_messages', 'view_activity', 'start_call', 'share_screen'],
  member: ['start_call', 'share_screen'],
};

export function rolePermissions(role: unknown): GroupPermission[] {
  return [...ROLE_PERMISSIONS[normalizeGroupRole(role)]];
}

export function normalizePermission(value: unknown): GroupPermission | null {
  const raw = String(value ?? '').trim().toLowerCase();
  return (GROUP_PERMISSIONS as readonly string[]).includes(raw) ? (raw as GroupPermission) : null;
}

export interface PermissionOverride {
  allow: GroupPermission[];
  deny: GroupPermission[];
}

export function parsePermissionOverride(value: unknown): PermissionOverride {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const list = (raw: unknown): GroupPermission[] => {
    const items = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
    return items.map((item) => normalizePermission(item)).filter((item): item is GroupPermission => item !== null);
  };
  return { allow: list(record.allow ?? record.allow_csv), deny: list(record.deny ?? record.deny_csv) };
}

export function effectivePermissions(role: unknown, override: unknown = null): GroupPermission[] {
  const base = rolePermissions(role);
  const extra = parsePermissionOverride(override);
  if (normalizeGroupRole(role) === 'owner') return base;
  const allowed = new Set<GroupPermission>(base);
  for (const key of extra.allow) allowed.add(key);
  for (const key of extra.deny) allowed.delete(key);
  return GROUP_PERMISSIONS.filter((key) => allowed.has(key));
}

export function hasGroupPermission(role: unknown, permission: unknown, override: unknown = null): boolean {
  const key = normalizePermission(permission);
  if (!key) return false;
  return effectivePermissions(role, override).includes(key);
}

export function canBeAdmin(role: unknown): boolean {
  return ['owner', 'admin'].includes(normalizeGroupRole(role));
}

export function canBeModerator(role: unknown): boolean {
  return ['owner', 'admin', 'moderator'].includes(normalizeGroupRole(role));
}

export function adminCount(members: readonly any[] | null | undefined): number {
  return (members || []).filter((row) => ['owner', 'admin'].includes(normalizeGroupRole((row && typeof row === 'object' ? row : {})?.role))).length;
}

// ---------- Profile ----------

export const DEFAULT_MEMBER_LIMIT = 1024;
export const MAX_MEMBER_LIMIT = 5000;

export function normalizeMemberLimit(value: unknown): number {
  const n = Math.floor(Number(value) || DEFAULT_MEMBER_LIMIT);
  return Math.min(MAX_MEMBER_LIMIT, Math.max(2, n));
}

export interface GroupProfile {
  title: string;
  description: string;
  photo: string;
  cover: string;
  rules: string;
  memberLimit: number;
  joinApproval: boolean;
  inviteLinkEnabled: boolean;
}

export function normalizeGroupProfile(value: unknown): GroupProfile {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const text = (key: string, max = 500): string => String(record[key] ?? '').trim().slice(0, max);
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1;
  };
  const profile = String(record.photo ?? record.photo_url ?? record.group_photo ?? '').trim();
  const cover = String(record.cover ?? record.cover_url ?? record.cover_image ?? '').trim();
  return {
    title: text('title', 80) || 'Group',
    description: text('description', 500),
    photo: /^https?:\/\//.test(profile) ? profile.slice(0, 600) : '',
    cover: /^https?:\/\//.test(cover) ? cover.slice(0, 600) : '',
    rules: text('rules', 1000),
    memberLimit: normalizeMemberLimit(record.memberLimit ?? record.member_limit),
    joinApproval: flag('joinApproval', flag('join_approval', false)),
    inviteLinkEnabled: flag('inviteLinkEnabled', flag('invite_link_enabled', true)),
  };
}

// ---------- Invitations ----------

export function normalizeUsername(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 40);
}

export function normalizePhone(value: unknown): string {
  const raw = String(value ?? '').trim();
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return '+' + digits.slice(1).replace(/\D/g, '').slice(0, 15);
  const plain = digits.replace(/\D/g, '');
  return plain ? '+' + plain.slice(0, 15) : '';
}

export type InviteTarget = 'username' | 'phone' | 'link';

export function inviteTarget(body: unknown): { target: InviteTarget; value: string } | { error: string } {
  const record = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const username = normalizeUsername(record.username);
  if (username) return { target: 'username', value: username };
  const phone = normalizePhone(record.phone);
  if (phone && phone.length >= 7) return { target: 'phone', value: phone };
  if (record.link === true || record.target === 'link') return { target: 'link', value: '' };
  return { error: 'Add a username or a phone number' };
}

export function inviteExpiry(hours: unknown, now: unknown = Date.now()): string {
  const span = Math.min(24 * 30, Math.max(1, Math.floor(Number(hours) || 72)));
  return new Date((Number(now) || Date.now()) + span * 3_600_000).toISOString();
}

export function inviteUsable(invite: unknown, now: unknown = Date.now()): { usable: boolean; reason: string | null } {
  const record = (invite && typeof invite === 'object' ? invite : {}) as Record<string, unknown>;
  if (record.revoked === true || record.revoked === 1) return { usable: false, reason: 'This invitation was cancelled' };
  const expires = new Date(String(record.expires_at ?? '')).getTime();
  if (Number.isFinite(expires) && expires <= (Number(now) || Date.now())) {
    return { usable: false, reason: 'This invitation has expired' };
  }
  if (record.max_uses && Number(record.used_count) >= Number(record.max_uses)) {
    return { usable: false, reason: 'This invitation was already used' };
  }
  return { usable: true, reason: null };
}

// ---------- Members ----------

export function memberFits(memberTotal: unknown, limit: unknown): boolean {
  return (Number(memberTotal) || 0) < normalizeMemberLimit(limit);
}

export function searchMembers(members: readonly any[] | null | undefined, query: unknown): any[] {
  const text = String(query ?? '').trim().toLowerCase();
  if (!text) return [...(members || [])];
  return (members || []).filter((row) => {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    const haystack = `${record.display_name ?? record.name ?? ''} ${record.username ?? ''} ${record.phone ?? ''}`.toLowerCase();
    return haystack.includes(text);
  });
}

// ---------- Ownership transfer ----------

export function transferCode(seed: unknown): string {
  const text = String(seed ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 37 + text.charCodeAt(i)) % 1_000_000;
  return String(hash).padStart(6, '0');
}

export function verifyTransfer(stored: unknown, given: unknown): boolean {
  const a = String(stored ?? '').trim();
  const b = String(given ?? '').trim();
  return a.length > 0 && a === b;
}

// ---------- Activity log ----------

export const GROUP_ACTIONS = [
  'group_created',
  'profile_updated',
  'settings_updated',
  'member_invited',
  'invite_revoked',
  'member_joined',
  'member_left',
  'member_removed',
  'role_changed',
  'owner_transferred',
] as const;

export function activityEntry(actorId: unknown, action: unknown, detail: unknown = ''): {
  actor_id: string;
  action: string;
  detail: string;
} {
  const name = String(action ?? '').trim().toLowerCase();
  return {
    actor_id: String(actorId ?? ''),
    action: (GROUP_ACTIONS as readonly string[]).includes(name) ? name : 'profile_updated',
    detail: String(detail ?? '').slice(0, 300),
  };
}

export function activityText(row: unknown): string {
  const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
  const actor = String(record.actor_name ?? record.actor_id ?? 'Someone');
  switch (String(record.action ?? '')) {
    case 'group_created':
      return `${actor} created this group`;
    case 'profile_updated':
      return `${actor} changed the group profile`;
    case 'settings_updated':
      return `${actor} changed the group settings`;
    case 'member_invited':
      return `${actor} invited someone${record.detail ? ` (${record.detail})` : ''}`;
    case 'invite_revoked':
      return `${actor} cancelled an invitation`;
    case 'member_joined':
      return `${actor} joined the group`;
    case 'member_left':
      return `${actor} left the group`;
    case 'member_removed':
      return `${actor} removed a member`;
    case 'role_changed':
      return `${actor} changed a member role${record.detail ? ` to ${record.detail}` : ''}`;
    case 'owner_transferred':
      return `${actor} handed the group to a new owner`;
    default:
      return `${actor} did something in this group`;
  }
}
