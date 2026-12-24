// Pure helpers for the Messenger Pro social feed.
// No network and no browser globals: every function takes its data as input.

export type PostKind = 'text' | 'image' | 'video';

export const POST_KINDS: PostKind[] = ['text', 'image', 'video'];

export function normalizePostKind(value: unknown): PostKind {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'image' || raw === 'photo' || raw === 'picture') return 'image';
  if (raw === 'video' || raw === 'clip') return 'video';
  return 'text';
}

export type PostPrivacy = 'public' | 'contacts' | 'custom';

export const POST_PRIVACIES: PostPrivacy[] = ['public', 'contacts', 'custom'];

export function normalizePostPrivacy(value: unknown): PostPrivacy {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'contacts' || raw === 'contacts_only' || raw === 'friends') return 'contacts';
  if (raw === 'custom' || raw === 'only_share_with' || raw === 'private') return 'custom';
  return 'public';
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return [];
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      // fall through to a comma split
    }
    return text.split(/[,\s]+/).map((part) => part.trim()).filter(Boolean);
  }
  return [];
}

export interface FeedPostLike {
  id?: unknown;
  author_id?: unknown;
  body?: unknown;
  kind?: unknown;
  privacy?: unknown;
  audience_list?: unknown;
  created_at?: unknown;
  likes_count?: unknown;
  comments_count?: unknown;
}

function postAuthor(post: unknown): string {
  const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
  return String(record.author_id ?? '');
}

export function canSeePost(post: unknown, viewerId: unknown, isContact: boolean | unknown = true): boolean {
  const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
  const viewer = String(viewerId ?? '');
  if (!viewer) return false;
  if (postAuthor(record) === viewer) return true;
  const privacy = normalizePostPrivacy(record.privacy);
  if (privacy === 'public') return true;
  if (privacy === 'contacts') return Boolean(isContact);
  return toStringList(record.audience_list).includes(viewer);
}

export function filterVisiblePosts<T = FeedPostLike>(
  posts: readonly T[] | null | undefined,
  viewerId: unknown,
  contactIds: unknown = undefined
): T[] {
  const contacts = new Set(toStringList(contactIds));
  const hasContacts = contacts.size > 0;
  return (posts || []).filter((post) => {
    const author = postAuthor(post);
    const isContact = hasContacts ? contacts.has(author) : true;
    return canSeePost(post, viewerId, isContact);
  });
}

export type FeedSort = 'recent' | 'top';

export function normalizeFeedSort(value: unknown): FeedSort {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'top' || raw === 'popular' || raw === 'trending' || raw === 'best') return 'top';
  return 'recent';
}

function postTime(post: unknown): number {
  const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
  const time = new Date(String(record.created_at ?? '')).getTime();
  return Number.isFinite(time) ? time : 0;
}

function postScore(post: unknown): number {
  const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
  const likes = Number(record.likes_count ?? 0) || 0;
  const comments = Number(record.comments_count ?? 0) || 0;
  return likes + comments * 2;
}

export function sortFeed<T = FeedPostLike>(posts: readonly T[] | null | undefined, sort: unknown = 'recent'): T[] {
  const list = [...(posts || [])];
  const mode = normalizeFeedSort(sort);
  if (mode === 'top') {
    return list.sort((a, b) => postScore(b) - postScore(a) || postTime(b) - postTime(a));
  }
  return list.sort((a, b) => postTime(b) - postTime(a));
}

export function searchFeed<T = FeedPostLike>(posts: readonly T[] | null | undefined, query: unknown): T[] {
  const needle = String(query ?? '').trim().toLowerCase();
  if (!needle) return [...(posts || [])];
  return (posts || []).filter((post) => {
    const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
    return String(record.body ?? '').toLowerCase().includes(needle);
  });
}

export function paginateFeed<T = FeedPostLike>(
  posts: readonly T[] | null | undefined,
  pageOrOptions: unknown = 0,
  pageSize = 20
): { items: T[]; page: number; pageSize: number; hasMore: boolean } {
  let page = Number(pageOrOptions) || 0;
  let size = Number(pageSize) || 20;
  if (pageOrOptions && typeof pageOrOptions === 'object') {
    const options = pageOrOptions as Record<string, unknown>;
    page = Number(options.page ?? 0) || 0;
    size = Number(options.pageSize ?? options.limit ?? 20) || 20;
  }
  const safePage = Math.max(0, Math.floor(page));
  const safeSize = Math.min(100, Math.max(1, Math.floor(size)));
  const list = posts || [];
  const start = safePage * safeSize;
  const items = list.slice(start, start + safeSize) as T[];
  return { items, page: safePage, pageSize: safeSize, hasMore: start + safeSize < list.length };
}

export function extractPostHashtags(body: unknown): string[] {
  const text = String(body ?? '');
  const tags = new Set<string>();
  for (const match of text.matchAll(/#([\p{L}\p{N}_]{2,50})/gu)) {
    tags.add(match[1].toLowerCase());
  }
  return [...tags];
}

export function trendingHashtags(posts: readonly unknown[] | null | undefined, limit = 10): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const post of posts || []) {
    const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike & { hashtags_json?: unknown };
    const tags = toStringList(record.hashtags_json);
    const list = tags.length > 0 ? tags : extractPostHashtags(record.body);
    for (const tag of list) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, Math.max(1, Math.floor(Number(limit) || 10)));
}

export function applyPostEdit(post: unknown, changes: unknown, editorId: unknown): Record<string, unknown> {
  const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike;
  const patch = (changes && typeof changes === 'object' ? changes : {}) as Record<string, unknown>;
  if (!record || String(record.author_id ?? '') !== String(editorId ?? '')) {
    return { ...(record as Record<string, unknown>) };
  }
  const next: Record<string, unknown> = { ...(record as Record<string, unknown>) };
  if (patch.body !== undefined) next.body = String(patch.body);
  if (patch.privacy !== undefined) next.privacy = normalizePostPrivacy(patch.privacy);
  if (patch.audience_list !== undefined) next.audience_list = toStringList(patch.audience_list);
  next.edited_at = String(patch.edited_at ?? new Date().toISOString());
  return next;
}

export function canEditPost(post: unknown, userId: unknown): boolean {
  return Boolean(post) && postAuthor(post) === String(userId ?? '');
}

export function canDeletePost(post: unknown, userId: unknown, isModerator = false): boolean {
  return Boolean(post) && (postAuthor(post) === String(userId ?? '') || Boolean(isModerator));
}

export function toggleBookmark(bookmarks: unknown, postId: unknown): string[] {
  const list = toStringList(bookmarks);
  const id = String(postId ?? '');
  if (!id) return list;
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function isBookmarked(bookmarks: unknown, postId: unknown): boolean {
  return toStringList(bookmarks).includes(String(postId ?? ''));
}

export type PostReportReason = 'spam' | 'nudity' | 'violence' | 'harassment' | 'other';

export const POST_REPORT_REASONS: PostReportReason[] = ['spam', 'nudity', 'violence', 'harassment', 'other'];

export function normalizePostReportReason(value: unknown): PostReportReason {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw.includes('spam') || raw.includes('advert')) return 'spam';
  if (raw.includes('nud') || raw.includes('sex')) return 'nudity';
  if (raw.includes('violen') || raw.includes('graphic')) return 'violence';
  if (raw.includes('harass') || raw.includes('abuse') || raw.includes('hate')) return 'harassment';
  return 'other';
}

export function sharePostText(body: unknown, authorName: unknown): string {
  const text = String(body ?? '').trim();
  const author = String(authorName ?? '').trim();
  if (!text) return 'Shared a post';
  return author ? `${author}: ${text}`.slice(0, 4000) : text.slice(0, 4000);
}

// ---------- Mentions, hashtags, follows and follow requests ----------

export function extractMentions(body: unknown): string[] {
  const text = String(body ?? '');
  const names = new Set<string>();
  for (const match of text.matchAll(/@([a-zA-Z0-9_.]{2,32})/g)) {
    names.add(match[1].toLowerCase());
  }
  return [...names];
}

export function filterPostsByHashtag<T = FeedPostLike>(posts: readonly T[] | null | undefined, tag: unknown): T[] {
  const needle = String(tag ?? '').replace(/^#/, '').trim().toLowerCase();
  if (!needle) return [...(posts || [])];
  return (posts || []).filter((post) => {
    const record = (post && typeof post === 'object' ? post : {}) as FeedPostLike & { hashtags_json?: unknown };
    const tags = toStringList(record.hashtags_json).map((tag) => String(tag).replace(/^#/, '').trim().toLowerCase());
    const list = tags.length > 0 ? tags : extractPostHashtags(record.body).map((tag) => String(tag).replace(/^#/, '').trim().toLowerCase());
    return list.includes(needle);
  });
}

export type FollowStatus = 'approved' | 'pending' | 'rejected';

export function normalizeFollowStatus(value: unknown): FollowStatus {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'pending') return 'pending';
  if (raw === 'rejected' || raw === 'declined') return 'rejected';
  return 'approved';
}

export function normalizeFollowDecision(value: unknown): 'approve' | 'reject' {
  const raw = String(value ?? '').trim().toLowerCase();
  return raw === 'reject' || raw === 'decline' || raw === 'no' ? 'reject' : 'approve';
}

export function shouldAskForApproval(privacySettings: unknown): boolean {
  if (typeof privacySettings === 'string') {
    try {
      const parsed = JSON.parse(privacySettings);
      return Boolean((parsed as Record<string, unknown>)?.follow_approval);
    } catch {
      return false;
    }
  }
  const record = (privacySettings && typeof privacySettings === 'object' ? privacySettings : {}) as Record<string, unknown>;
  return Boolean(record.follow_approval);
}

export function followResult(status: unknown): { following: boolean; status: FollowStatus } {
  const normalized = normalizeFollowStatus(status);
  return { following: normalized === 'approved', status: normalized };
}

export function splitFollowLists(rows: readonly unknown[] | null | undefined): {
  approved: string[];
  pending: string[];
} {
  const approved: string[] = [];
  const pending: string[] = [];
  for (const row of rows || []) {
    const record = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
    const id = String(record.follower_id ?? record.user_id ?? record.id ?? '');
    if (!id) continue;
    if (normalizeFollowStatus(record.status) === 'pending') pending.push(id);
    else approved.push(id);
  }
  return { approved, pending };
}

export function socialNotification(category: unknown, actorName: unknown, action: unknown): { title: string; body: string } {
  const who = String(actorName ?? 'Someone').trim() || 'Someone';
  const what = String(action ?? 'followed you').trim();
  const kind = String(category ?? 'social');
  return { title: who, body: `${who} ${what}`.slice(0, 200) };
}

export function mentionNotification(actorName: unknown, where: unknown = 'a post'): { title: string; body: string } {
  const who = String(actorName ?? 'Someone').trim() || 'Someone';
  return { title: who, body: `${who} mentioned you in ${String(where)}`.slice(0, 200) };
}

// ---------- Profiles, discovery, activity and moderation ----------

export function socialProfileLink(username: unknown): string {
  const name = String(username ?? '').trim().replace(/^@/, '');
  return name ? `/u/${encodeURIComponent(name)}` : '/u';
}

export interface SocialSharingSettings {
  sharePostsToFeed: boolean;
  allowMentions: boolean;
  allowTagging: boolean;
  activityVisibility: 'public' | 'contacts' | 'only_me';
}

export const DEFAULT_SOCIAL_SHARING_SETTINGS: SocialSharingSettings = {
  sharePostsToFeed: true,
  allowMentions: true,
  allowTagging: true,
  activityVisibility: 'contacts',
};

export function normalizeActivityVisibility(value: unknown): SocialSharingSettings['activityVisibility'] {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'public' || raw === 'everyone') return 'public';
  if (raw === 'only_me' || raw === 'private' || raw === 'me') return 'only_me';
  return 'contacts';
}

export function mergeSocialSharingSettings(value: unknown): SocialSharingSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback: boolean): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 'true' || raw === 1 || raw === '1';
  };
  return {
    sharePostsToFeed: flag('sharePostsToFeed', DEFAULT_SOCIAL_SHARING_SETTINGS.sharePostsToFeed),
    allowMentions: flag('allowMentions', DEFAULT_SOCIAL_SHARING_SETTINGS.allowMentions),
    allowTagging: flag('allowTagging', DEFAULT_SOCIAL_SHARING_SETTINGS.allowTagging),
    activityVisibility: normalizeActivityVisibility(
      record.activityVisibility ?? record.activity_visibility ?? DEFAULT_SOCIAL_SHARING_SETTINGS.activityVisibility
    ),
  };
}

export interface DiscoveryFilters {
  hideFollowed: boolean;
  hideContacts: boolean;
  publicOnly: boolean;
}

export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilters = { hideFollowed: false, hideContacts: false, publicOnly: false };

export function mergeDiscoveryFilters(value: unknown): DiscoveryFilters {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string): boolean => record[key] === true || record[key] === 'true' || record[key] === 1;
  return {
    hideFollowed: flag('hideFollowed'),
    hideContacts: flag('hideContacts'),
    publicOnly: flag('publicOnly'),
  };
}

function idsOf(values: unknown): Set<string> {
  return new Set(toStringList(values));
}

export function recommendUsers(
  candidates: readonly any[] | null | undefined,
  options: { following?: unknown; contacts?: unknown; filters?: unknown; limit?: number } = {}
): any[] {
  const following = idsOf(options.following);
  const contacts = idsOf(options.contacts);
  const filters = mergeDiscoveryFilters(options.filters);
  const limit = Math.max(1, Math.floor(Number(options.limit ?? 10) || 10));
  return (candidates || [])
    .filter((candidate) => {
      const record = (candidate && typeof candidate === 'object' ? candidate : {}) as Record<string, unknown>;
      const id = String(record.id ?? record.user_id ?? '');
      if (!id) return false;
      if (filters.hideFollowed && following.has(id)) return false;
      if (filters.hideContacts && contacts.has(id)) return false;
      if (filters.publicOnly && record.is_public === false) return false;
      return true;
    })
    .slice(0, limit);
}

export function suggestCommunities(communities: readonly any[] | null | undefined, joinedIds: unknown = [], limit = 5): any[] {
  const joined = idsOf(joinedIds);
  return (communities || [])
    .filter((community) => {
      const record = (community && typeof community === 'object' ? community : {}) as Record<string, unknown>;
      const id = String(record.id ?? '');
      return Boolean(id) && !joined.has(id) && record.is_public !== 0 && record.is_public !== false;
    })
    .slice(0, Math.max(1, Math.floor(Number(limit) || 5)));
}

export const suggestGroups = suggestCommunities;

export function suggestContacts(contacts: readonly any[] | null | undefined, alreadyAdded: unknown = [], limit = 5): any[] {
  const added = idsOf(alreadyAdded);
  return (contacts || [])
    .filter((contact) => {
      const record = (contact && typeof contact === 'object' ? contact : {}) as Record<string, unknown>;
      const id = String(record.id ?? record.user_id ?? record.contact_user_id ?? '');
      return Boolean(id) && !added.has(id);
    })
    .slice(0, Math.max(1, Math.floor(Number(limit) || 5)));
}

export type ActivityPeriod = 'today' | 'week' | 'month' | 'custom';

export function normalizeActivityPeriod(value: unknown): ActivityPeriod {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'week' || raw === 'weekly') return 'week';
  if (raw === 'month' || raw === 'monthly') return 'month';
  if (raw === 'custom' || raw === 'range') return 'custom';
  return 'today';
}

export function activityRange(period: unknown, now: unknown = Date.now()): { from: number; to: number } {
  const end = Number(now) || Date.now();
  const kind = normalizeActivityPeriod(period);
  const day = 24 * 60 * 60 * 1000;
  const startOfDay = new Date(end);
  startOfDay.setHours(0, 0, 0, 0);
  if (kind === 'week') return { from: end - 7 * day, to: end };
  if (kind === 'month') return { from: end - 30 * day, to: end };
  if (kind === 'custom') return { from: end - day, to: end };
  return { from: startOfDay.getTime(), to: end };
}

export function isActivityOnline(event: unknown): boolean {
  const record = (event && typeof event === 'object' ? event : {}) as Record<string, unknown>;
  return Boolean(record.online ?? record.is_online ?? record.connected);
}

export function summarizeActivity(
  events: readonly any[] | null | undefined,
  options: { period?: unknown; from?: unknown; to?: unknown; now?: unknown } = {}
): {
  period: ActivityPeriod;
  total: number;
  online: number;
  offline: number;
  from: string;
  to: string;
} {
  const period = normalizeActivityPeriod(options.period);
  const range = activityRange(period, options.now);
  const from = options.from !== undefined ? new Date(String(options.from)).getTime() : range.from;
  const to = options.to !== undefined ? new Date(String(options.to)).getTime() : range.to;
  const list = (events || []).filter((event) => {
    const record = (event && typeof event === 'object' ? event : {}) as Record<string, unknown>;
    const time = new Date(String(record.created_at ?? record.at ?? '')).getTime();
    if (!Number.isFinite(time)) return true;
    return time >= from && time <= to;
  });
  const online = list.filter((event) => isActivityOnline(event)).length;
  return {
    period,
    total: list.length,
    online,
    offline: list.length - online,
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
  };
}

export function engagementStats(posts: readonly any[] | null | undefined): {
  posts: number;
  likes: number;
  comments: number;
  shares: number;
  averageEngagement: number;
} {
  const list = posts || [];
  let likes = 0;
  let comments = 0;
  let shares = 0;
  for (const post of list) {
    const record = (post && typeof post === 'object' ? post : {}) as Record<string, unknown>;
    likes += Number(record.likes_count ?? 0) || 0;
    comments += Number(record.comments_count ?? 0) || 0;
    shares += Number(record.shares_count ?? record.share_count ?? 0) || 0;
  }
  const total = likes + comments + shares;
  return {
    posts: list.length,
    likes,
    comments,
    shares,
    averageEngagement: list.length === 0 ? 0 : Math.round((total / list.length) * 10) / 10,
  };
}

export const personalSocialDashboard = engagementStats;

export function canModerateContent(role: unknown): boolean {
  const raw = String(role ?? '').trim().toLowerCase();
  return raw === 'admin' || raw === 'moderator';
}
