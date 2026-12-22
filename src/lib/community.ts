// Pure helpers for Messenger Pro communities and channels.

export const COMMUNITY_ROLES = ['owner', 'admin', 'moderator', 'member'];
export const CHANNEL_KINDS = ['announcement', 'discussion', 'read_only'];
export const COMMUNITY_DELETE_GRACE_DAYS = 30;

export interface CommunityRow {
  id?: string;
  name?: string;
  description?: string;
  banner_url?: string;
  brand_color?: string;
  is_public?: number;
  join_approval?: number;
  rules?: string;
  owner_id?: string;
  created_at?: string;
  deleted_at?: string | null;
  [key: string]: unknown;
}

export interface MembershipRow {
  community_id?: string;
  user_id?: string;
  role?: string;
  status?: string;
  verified?: number;
  joined_at?: string;
  [key: string]: unknown;
}

export function communityName(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function communityError(value: unknown): string | null {
  const name = communityName(value);
  if (!name) return 'Give the community a name';
  if (name.length < 3) return 'The name is too short';
  return null;
}

export function communityDescription(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
}

export function brandColor(value: unknown, fallback = '#2563eb'): string {
  const raw = String(value ?? '').trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}$/.test(raw) ? `#${raw}`.toLowerCase() : fallback;
}

export function normalizeCommunityRole(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return COMMUNITY_ROLES.includes(raw) ? raw : 'member';
}

export function roleRank(value: unknown): number {
  const role = normalizeCommunityRole(value);
  if (role === 'owner') return 4;
  if (role === 'admin') return 3;
  if (role === 'moderator') return 2;
  return 1;
}

export function canManageCommunity(role: unknown): boolean {
  return roleRank(role) >= 3;
}

export function canModerateCommunity(role: unknown): boolean {
  return roleRank(role) >= 2;
}

export function isPublicCommunity(row: CommunityRow | null | undefined): boolean {
  return Number(row?.is_public ?? 1) === 1;
}

export function needsApproval(row: CommunityRow | null | undefined): boolean {
  if (!row) return false;
  return !isPublicCommunity(row) || Number(row.join_approval) === 1;
}

export function membershipStatus(row: MembershipRow | null | undefined): string {
  const raw = String(row?.status ?? '').toLowerCase();
  if (raw === 'approved' || raw === 'pending' || raw === 'rejected' || raw === 'banned') return raw;
  return row ? 'approved' : 'none';
}

export function canJoin(row: CommunityRow | null | undefined, membership: MembershipRow | null | undefined): { ok: boolean; pending: boolean; reason?: string } {
  const status = membershipStatus(membership);
  if (status === 'approved') return { ok: false, pending: false, reason: 'You are already a member' };
  if (status === 'banned') return { ok: false, pending: false, reason: 'You are banned from this community' };
  if (status === 'pending') return { ok: false, pending: true, reason: 'Your request is waiting for approval' };
  if (needsApproval(row)) return { ok: true, pending: true };
  return { ok: true, pending: false };
}

export function normalizeChannelKind(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'announcement' || raw === 'announcements') return 'announcement';
  if (raw === 'read_only' || raw === 'readonly' || raw === 'read only') return 'read_only';
  return 'discussion';
}

export function canPostInChannel(kind: unknown, role: unknown): boolean {
  const type = normalizeChannelKind(kind);
  if (type === 'read_only') return canManageCommunity(role);
  if (type === 'announcement') return canModerateCommunity(role);
  return true;
}

export function channelPermissions(kind: unknown): { post: boolean; announce: boolean; react: boolean } {
  const type = normalizeChannelKind(kind);
  if (type === 'read_only') return { post: false, announce: false, react: true };
  if (type === 'announcement') return { post: false, announce: true, react: true };
  return { post: true, announce: false, react: true };
}

export function inviteCode(username: unknown, communityId: unknown): string {
  const base = `${String(username ?? 'user')}-${String(communityId ?? 'community')}`;
  let hash = 0;
  for (let i = 0; i < base.length; i += 1) hash = (hash * 31 + base.charCodeAt(i)) % 2147483647;
  return `c${hash.toString(36)}`;
}

export function inviteLink(baseUrl: unknown, code: unknown): string {
  const base = (String(baseUrl ?? '').trim() || 'https://messenger-pro-web.onrender.com').replace(/\/+$/, '');
  const clean = String(code ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
  return clean ? `${base}/community/join/${clean}` : `${base}/community`;
}

export function rulesText(value: unknown): string {
  return String(value ?? '').replace(/\r/g, '').split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 20).join('\n');
}

export function searchMembers(rows: readonly MembershipRow[] | null | undefined, query: unknown): MembershipRow[] {
  const words = String(query ?? '').trim().toLowerCase();
  if (!words) return (rows || []).slice();
  return (rows || []).filter((row) => `${row.display_name ?? ''} ${row.username ?? ''}`.toLowerCase().includes(words));
}

export function directoryMembers(rows: readonly MembershipRow[] | null | undefined): MembershipRow[] {
  return [...(rows || [])]
    .filter((row) => membershipStatus(row) === 'approved')
    .sort((a, b) => roleRank(b.role) - roleRank(a.role) || String(a.display_name ?? '').localeCompare(String(b.display_name ?? '')));
}

export function searchCommunities(rows: readonly CommunityRow[] | null | undefined, query: unknown): CommunityRow[] {
  const words = String(query ?? '').trim().toLowerCase();
  return (rows || []).filter((row) => {
    if (row.deleted_at) return false;
    if (!words) return isPublicCommunity(row);
    return isPublicCommunity(row) && `${row.name ?? ''} ${row.description ?? ''}`.toLowerCase().includes(words);
  });
}

export const COMMUNITY_ITEM_KINDS = ['post', 'event', 'poll', 'file'];

export function normalizeItemKind(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return COMMUNITY_ITEM_KINDS.includes(raw) ? raw : 'post';
}

export function activityFeed(rows: Array<Record<string, unknown>> | null | undefined, limit = 30): Array<Record<string, unknown>> {
  return [...(rows || [])]
    .filter((row) => !row.deleted_at)
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
    .slice(0, Math.max(1, limit));
}

export function communityAnalytics(input: { members?: number; pending?: number; posts?: number; events?: number; polls?: number; files?: number; active?: number } | null | undefined): {
  members: number;
  pending: number;
  items: number;
  active: number;
  text: string;
} {
  const data = input ?? {};
  const members = Math.max(0, Number(data.members) || 0);
  const pending = Math.max(0, Number(data.pending) || 0);
  const items = Math.max(0, Number(data.posts) || 0) + Math.max(0, Number(data.events) || 0) + Math.max(0, Number(data.polls) || 0) + Math.max(0, Number(data.files) || 0);
  const active = Math.max(0, Number(data.active) || 0);
  return { members, pending, items, active, text: `${members} members, ${pending} waiting, ${items} items` };
}

export function deletionDaysLeft(deletedAt: unknown, now = new Date()): number {
  const raw = String(deletedAt ?? '').trim();
  if (!raw) return 0;
  const at = new Date(raw).getTime();
  if (Number.isNaN(at)) return 0;
  const used = Math.floor((now.getTime() - at) / 86400000);
  return Math.max(0, COMMUNITY_DELETE_GRACE_DAYS - used);
}

export function canRestoreCommunity(deletedAt: unknown, now = new Date()): boolean {
  return deletionDaysLeft(deletedAt, now) > 0;
}
