import React, { useEffect, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import {
  Activity,
  Archive,
  BellOff,
  Bookmark,
  Pencil,

  Calendar,
  Check,
  Eye,
  Heart,
  MessageCircle,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { statusLocationTag } from '../lib/status';
import { StatusImageEditor } from './StatusImageEditor';
import type {
  SocialPostRecord,
  StatusUpdateRecord,
  UserProfile,
} from '../lib/types';

interface StatusSocialCenterViewProps {
  currentUser: UserProfile;
}

const STATUS_COLORS = ['#1e3a8a', '#0f172a', '#065f46', '#7c2d12', '#4c1d95', '#5b7c99'];
const REPORT_REASONS = ['spam', 'nudity', 'violence', 'harassment', 'other'];

export const StatusSocialCenterView: React.FC<StatusSocialCenterViewProps> = ({ currentUser }) => {
  const _cu = currentUser;
  const t = useT();
  const lang = useLanguage().lang;
  const [tab, setTab] = useState<'status' | 'feed' | 'social' | 'activity'>('status');

  // Status state
  const [statuses, setStatuses] = useState<StatusUpdateRecord[]>([]);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [composingStatus, setComposingStatus] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [statusColor, setStatusColor] = useState(STATUS_COLORS[0]);
  const [statusFontSize, setStatusFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [statusDuration, setStatusDuration] = useState(24);
  const [statusAudience, setStatusAudience] = useState('all_contacts');
  const [statusLocation, setStatusLocation] = useState('');
  const [statusCaption, setStatusCaption] = useState('');
  const [statusAllowDownload, setStatusAllowDownload] = useState(true);
  const [statusViewNotify, setStatusViewNotify] = useState(true);
  const [socialNotifications, setSocialNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [suggestedGroups, setSuggestedGroups] = useState<Array<{ id: string; title: string }>>([]);
  const [statusFontFamily, setStatusFontFamily] = useState('sans');
  const [statusBold, setStatusBold] = useState(false);
  const [statusItalic, setStatusItalic] = useState(false);
  const [statusTextColor, setStatusTextColor] = useState('#ffffff');
  const [statusMusicSong, setStatusMusicSong] = useState('');
  const [statusMusicArtist, setStatusMusicArtist] = useState('');
  const [statusQueue, setStatusQueue] = useState<Array<Record<string, unknown>>>([]);
  const [imageEditorOpen, setImageEditorOpen] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageUploadError, setImageUploadError] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<StatusUpdateRecord | null>(null);
  const [statusViewers, setStatusViewers] = useState<Array<Record<string, unknown>>>([]);
  const [statusViewersLoading, setStatusViewersLoading] = useState(false);
  const [statusViewersError, setStatusViewersError] = useState('');
  const [statusReactionBusy, setStatusReactionBusy] = useState(false);
  const [editingStatus, setEditingStatus] = useState<StatusUpdateRecord | null>(null);
  const [editStatusText, setEditStatusText] = useState('');
  const [editStatusCaption, setEditStatusCaption] = useState('');
  const [mutedUsers, setMutedUsers] = useState<string[]>([]);
  const [mutedLoading, setMutedLoading] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState('');
  const [archivedStatuses, setArchivedStatuses] = useState<StatusUpdateRecord[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [statusReplyText, setStatusReplyText] = useState('');
  const [statusReplyConversation, setStatusReplyConversation] = useState('');
  const [conversations, setConversations] = useState<Array<Record<string, unknown>>>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);

  // Feed state
  const [posts, setPosts] = useState<SocialPostRecord[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [feedSort, setFeedSort] = useState<'recent' | 'top'>('recent');
  const [feedSearch, setFeedSearch] = useState('');
  const [feedHashtag, setFeedHashtag] = useState('');
  const [feedPage, setFeedPage] = useState(0);
  const [feedHasMore, setFeedHasMore] = useState(false);
  const [newPostBody, setNewPostBody] = useState('');
  const [newPostPrivacy, setNewPostPrivacy] = useState<'public' | 'contacts' | 'custom'>('public');
  const [newPostMedia, setNewPostMedia] = useState('');
  const [newPostKind, setNewPostKind] = useState<'text' | 'image' | 'video'>('text');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingPostBody, setEditingPostBody] = useState('');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [replyParent, setReplyParent] = useState<Record<string, string | null>>({});
  const [trendingTags, setTrendingTags] = useState<Array<{ tag: string; count: number }>>([]);
  const [bookmarks, setBookmarks] = useState<SocialPostRecord[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksError, setBookmarksError] = useState('');

  // Social graph state
  const [followRequests, setFollowRequests] = useState<Array<Record<string, unknown>>>([]);
  const [followers, setFollowers] = useState<Array<Record<string, unknown>>>([]);
  const [following, setFollowing] = useState<Array<Record<string, unknown>>>([]);
  const [suggestions, setSuggestions] = useState<{ users: Array<Record<string, unknown>>; communities: Array<Record<string, unknown>>; contacts: Array<Record<string, unknown>> }>({ users: [], communities: [], contacts: [] });
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState('');
  const [socialSettings, setSocialSettings] = useState<Record<string, unknown>>({});
  const [birthdays, setBirthdays] = useState<{ names: string[]; reminder: string | null }>({ names: [], reminder: null });

  // Activity state
  const [activityPeriod, setActivityPeriod] = useState('today');
  const [activitySummary, setActivitySummary] = useState<Record<string, unknown> | null>(null);
  const [activityEvents, setActivityEvents] = useState<Array<Record<string, unknown>>>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [linkedAccounts, setLinkedAccounts] = useState<Array<Record<string, unknown>>>([]);

  const loadConversations = async () => {
    setConversationsLoading(true);
    try {
      const res = await apiFetch<{ conversations: Array<Record<string, unknown>> }>('/api/conversations');
      setConversations(res.conversations || []);
    } catch (e) {
      setConversations([]);
    } finally {
      setConversationsLoading(false);
    }
  };

  const loadStatuses = async () => {
    setStatusLoading(true);
    setStatusError('');
    try {
      const res = await apiFetch<{ statuses: StatusUpdateRecord[] }>('/api/statuses');
      setStatuses(res.statuses || []);
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    } finally {
      setStatusLoading(false);
    }
  };

  const loadFeed = async (page = 0) => {
    setFeedLoading(true);
    setFeedError('');
    try {
      const params = new URLSearchParams();
      params.set('sort', feedSort);
      params.set('page', String(page));
      params.set('pageSize', '20');
      if (feedSearch.trim()) params.set('search', feedSearch.trim());
      if (feedHashtag.trim()) params.set('hashtag', feedHashtag.trim());
      const res = await apiFetch<{ posts: SocialPostRecord[]; has_more: boolean }>(`/api/social/posts?${params.toString()}`);
      if (page === 0) setPosts(res.posts || []);
      else setPosts((prev) => [...prev, ...(res.posts || [])]);
      setFeedHasMore(Boolean(res.has_more));
      setFeedPage(page);
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    } finally {
      setFeedLoading(false);
    }
  };

  const loadTrendingTags = async () => {
    try {
      const res = await apiFetch<{ hashtags: Array<{ tag: string; count: number }> }>('/api/social/hashtags/trending?limit=10');
      setTrendingTags(res.hashtags || []);
    } catch {
      setTrendingTags([]);
    }
  };

  const loadBookmarks = async () => {
    setBookmarksLoading(true);
    setBookmarksError('');
    try {
      const res = await apiFetch<{ posts: SocialPostRecord[] }>('/api/social/bookmarks');
      setBookmarks(res.posts || []);
    } catch (e) {
      setBookmarksError((e as Error).message || t('common.error'));
    } finally {
      setBookmarksLoading(false);
    }
  };

  const loadSocial = async () => {
    setSocialLoading(true);
    setSocialError('');
    try {
      const [reqs, followersRes, followingRes, sugg, settings, bdays] = await Promise.all([
        apiFetch<{ requests: Array<Record<string, unknown>> }>('/api/social/follow-requests'),
        apiFetch<{ followers: Array<Record<string, unknown>> }>(`/api/social/users/${currentUser.id}/followers`),
        apiFetch<{ following: Array<Record<string, unknown>> }>(`/api/social/users/${currentUser.id}/following`),
        apiFetch<{ users: Array<Record<string, unknown>>; communities: Array<Record<string, unknown>>; contacts: Array<Record<string, unknown>> }>('/api/social/suggestions?limit=8'),
        apiFetch<{ social: Record<string, unknown> }>('/api/social/settings'),
        apiFetch<{ names: string[]; reminder: string | null }>('/api/birthdays/today'),
      ]);
      setFollowRequests(reqs.requests || []);
      setFollowers(followersRes.followers || []);
      setFollowing(followingRes.following || []);
      setSuggestions({ users: sugg.users || [], communities: sugg.communities || [], contacts: sugg.contacts || [] });
      setSocialSettings(settings.social || {});
      setBirthdays({ names: bdays.names || [], reminder: bdays.reminder || null });
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    } finally {
      setSocialLoading(false);
    }
  };

  const loadActivity = async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      const res = await apiFetch<{ summary: Record<string, unknown>; events: Array<Record<string, unknown>> }>(`/api/social/activity?period=${activityPeriod}`);
      setActivitySummary(res.summary || null);
      setActivityEvents(res.events || []);
    } catch (e) {
      setActivityError((e as Error).message || t('common.error'));
    } finally {
      setActivityLoading(false);
    }
  };

  const loadDashboard = async () => {
    setDashboardLoading(true);
    setDashboardError('');
    try {
      const res = await apiFetch<{ dashboard: Record<string, unknown> }>('/api/social/dashboard');
      setDashboard(res.dashboard || null);
    } catch (e) {
      setDashboardError((e as Error).message || t('common.error'));
    } finally {
      setDashboardLoading(false);
    }
  };

  const loadLinkedAccounts = async () => {
    try {
      const res = await apiFetch<{ links: Array<Record<string, unknown>> }>('/api/accounts/links');
      setLinkedAccounts(res.links || []);
    } catch {
      setLinkedAccounts([]);
    }
  };

  useEffect(() => {
    loadStatuses();
    loadConversations();
  }, []);

  useEffect(() => {
    if (tab === 'feed') {
      loadFeed(0);
      loadTrendingTags();
      loadBookmarks();
    } else if (tab === 'social') {
      loadSocial();
    } else if (tab === 'activity') {
      loadActivity();
      loadDashboard();
      loadLinkedAccounts();
    }
  }, [tab]);

  useEffect(() => {
    if (tab === 'activity') loadActivity();
  }, [activityPeriod]);

  const buildCaption = (extra?: string) => {
    const parts = [statusCaption.trim(), extra, statusMusicSong.trim() ? `Song: ${statusMusicSong.trim()}${statusMusicArtist.trim() ? ` - ${statusMusicArtist.trim()}` : ''}` : ''].filter(Boolean);
    return parts.join(' | ') || null;
  };

  const publishOne = async (text: string) => {
    await apiFetch('/api/statuses', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'text',
        body: text.trim(),
        content: text.trim(),
        background: statusColor,
        bg_color: statusColor,
                  font_size: statusFontSize,
          font_family: statusFontFamily,
          text_color: statusTextColor,
          bold: statusBold,
          italic: statusItalic,
          background_color: statusColor,
          music_title: statusMusicSong.trim() || null,
          music_artist: statusMusicArtist.trim() || null,
          audience: statusAudience,
          duration_hours: statusDuration,
          location_tag: statusLocationTag(statusLocation, true)?.label ?? null,
          caption: buildCaption(),
          allow_download: statusAllowDownload,
        }),
    });
  };

  const publishStatus = async () => {
    const items = [statusText.trim(), ...statusQueue.map((q) => String(q.text || ''))].filter(Boolean);
    if (items.length === 0) return;
    try {
      for (const item of items) {
        await publishOne(item);
      }
      setStatusText('');
      setStatusLocation('');
      setStatusCaption('');
      setStatusMusicSong('');
      setStatusMusicArtist('');
      setStatusQueue([]);
      setComposingStatus(false);
      await loadStatuses();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const addToQueue = () => {
    if (!statusText.trim()) return;
    setStatusQueue((prev) => [...prev, { text: statusText.trim() }]);
    setStatusText('');
  };

  const handleImageFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result || ''));
      setImageEditorOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const publishImageStatus = async (dataUrl: string) => {
    setImageUploadError('');
    try {
      const res = await apiFetch<{ attachment: { download_url: string } }>('/api/attachments/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: 'status.jpg', mimeType: 'image/jpeg', base64Data: dataUrl }),
      });
      const url = res.attachment.download_url;
      await apiFetch('/api/statuses', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'image',
          media_type: 'image',
          body: statusText.trim() || ' ',
          content: statusText.trim() || ' ',
          media_path: url,
          background: statusColor,
          bg_color: statusColor,
          font_size: statusFontSize,
          font_family: statusFontFamily,
          text_color: statusTextColor,
          bold: statusBold,
          italic: statusItalic,
          background_color: statusColor,
          music_title: statusMusicSong.trim() || null,
          music_artist: statusMusicArtist.trim() || null,
          audience: statusAudience,
          duration_hours: statusDuration,
          location_tag: statusLocationTag(statusLocation, true)?.label ?? null,
          caption: buildCaption(),
          allow_download: statusAllowDownload,
        }),
      });
      setImageEditorOpen(false);
      setImageDataUrl('');
      setStatusText('');
      setStatusLocation('');
      setStatusCaption('');
      setStatusMusicSong('');
      setStatusMusicArtist('');
      await loadStatuses();
      setComposingStatus(false);
    } catch (e) {
      setImageUploadError((e as Error).message || t('common.error'));
    }
  };

  const removeStatus = async (id: string) => {
    if (!window.confirm(t('statussocial.confirmDeleteStatus'))) return;
    try {
      await apiFetch(`/api/statuses/${id}`, { method: 'DELETE' });
      setSelectedStatus(null);
      await loadStatuses();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const loadMuted = async () => {
    setMutedLoading(true);
    try {
      const res = await apiFetch<{ muted: string[] }>('/api/statuses/muted');
      setMutedUsers(res.muted || []);
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    } finally {
      setMutedLoading(false);
    }
  };

  const muteUser = async (userId: string) => {
    try {
      await apiFetch(`/api/statuses/mute/${userId}`, { method: 'POST' });
      await loadMuted();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const unmuteUser = async (userId: string) => {
    if (!window.confirm(t('statussocial.confirmUnmute'))) return;
    try {
      await apiFetch(`/api/statuses/mute/${userId}`, { method: 'DELETE' });
      await loadMuted();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const archiveStatus = async (id: string) => {
    try {
      await apiFetch(`/api/statuses/${id}/archive`, { method: 'POST' });
      await loadStatuses();
      await loadArchive();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const unarchiveStatus = async (id: string) => {
    try {
      await apiFetch(`/api/statuses/${id}/archive`, { method: 'DELETE' });
      await loadArchive();
      await loadStatuses();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const loadArchive = async () => {
    setArchiveLoading(true);
    try {
      const res = await apiFetch<{ statuses: StatusUpdateRecord[] }>(`/api/statuses/archive?q=${encodeURIComponent(archiveQuery)}`);
      setArchivedStatuses(res.statuses || []);
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    } finally {
      setArchiveLoading(false);
    }
  };

  const saveStatusEdit = async () => {
    if (!editingStatus) return;
    try {
      await apiFetch(`/api/statuses/${editingStatus.id}`, { method: 'PATCH', body: JSON.stringify({ text: editStatusText, caption: editStatusCaption }) });
      setEditingStatus(null);
      await loadStatuses();
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const loadStatusViewers = async (id: string) => {
    setStatusViewersLoading(true);
    setStatusViewersError('');
    try {
      const res = await apiFetch<{ viewers: Array<Record<string, unknown>> }>(`/api/statuses/${id}/viewers`);
      setStatusViewers(res.viewers || []);
    } catch (e) {
      setStatusViewersError((e as Error).message || t('common.error'));
    } finally {
      setStatusViewersLoading(false);
    }
  };

  const reactToStatus = async (status: StatusUpdateRecord, emoji: string) => {
    setStatusReactionBusy(true);
    try {
      const my = status.my_reaction;
      if (my === emoji) {
        await apiFetch(`/api/statuses/${status.id}/reactions`, { method: 'DELETE' });
      } else {
        await apiFetch(`/api/statuses/${status.id}/reactions`, {
          method: 'POST',
          body: JSON.stringify({ emoji }),
        });
      }
      await loadStatuses();
      if (selectedStatus?.id === status.id) {
        const fresh = (await apiFetch<{ statuses: StatusUpdateRecord[] }>('/api/statuses')).statuses?.find((s) => s.id === status.id);
        if (fresh) setSelectedStatus(fresh);
      }
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    } finally {
      setStatusReactionBusy(false);
    }
  };

  const viewStatus = async (status: StatusUpdateRecord, reaction?: string) => {
    try {
      await apiFetch(`/api/statuses/${status.id}/view`, {
        method: 'POST',
        body: JSON.stringify(reaction ? { reaction } : {}),
      });
    } catch {
      // ignore
    }
  };

  const replyToStatus = async () => {
    if (!selectedStatus || !statusReplyText.trim() || !statusReplyConversation) return;
    try {
      await apiFetch(`/api/statuses/${selectedStatus.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ conversation_id: statusReplyConversation, text: statusReplyText.trim() }),
      });
      setStatusReplyText('');
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const shareStatus = async (status: StatusUpdateRecord, conversationId: string) => {
    try {
      await apiFetch(`/api/statuses/${status.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ conversation_id: conversationId }),
      });
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const reportStatus = async (status: StatusUpdateRecord, reason: string) => {
    try {
      await apiFetch(`/api/statuses/${status.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const saveStatusCheck = async (status: StatusUpdateRecord) => {
    try {
      const res = await apiFetch<{ ok: boolean; media_path: string | null }>(`/api/statuses/${status.id}/save`);
      if (res.media_path) window.open(res.media_path, '_blank');
    } catch (e) {
      setStatusError((e as Error).message || t('common.error'));
    }
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostBody.trim()) return;
    try {
      await apiFetch('/api/social/posts', {
        method: 'POST',
        body: JSON.stringify({
          body: newPostBody.trim(),
          privacy: newPostPrivacy,
          media_url: newPostMedia.trim() || null,
          kind: newPostKind,
        }),
      });
      setNewPostBody('');
      setNewPostMedia('');
      await loadFeed(0);
    } catch (err) {
      setFeedError((err as Error).message || t('common.error'));
    }
  };

  const likePost = async (post: SocialPostRecord) => {
    try {
      await apiFetch(`/api/social/posts/${post.id}/like`, { method: 'POST' });
      await loadFeed(feedPage);
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const bookmarkPost = async (post: SocialPostRecord) => {
    try {
      await apiFetch(`/api/social/posts/${post.id}/bookmark`, { method: 'POST' });
      await loadFeed(feedPage);
      await loadBookmarks();
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const removePost = async (post: SocialPostRecord) => {
    if (!window.confirm(t('statussocial.confirmDeletePost'))) return;
    try {
      await apiFetch(`/api/social/posts/${post.id}`, { method: 'DELETE' });
      await loadFeed(0);
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const savePostEdit = async (post: SocialPostRecord) => {
    try {
      await apiFetch(`/api/social/posts/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ body: editingPostBody.trim() }),
      });
      setEditingPostId(null);
      setEditingPostBody('');
      await loadFeed(feedPage);
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const submitComment = async (post: SocialPostRecord) => {
    const txt = commentInputs[post.id] || '';
    if (!txt.trim()) return;
    try {
      await apiFetch(`/api/social/posts/${post.id}/comment`, {
        method: 'POST',
        body: JSON.stringify({ body: txt.trim(), parent_id: replyParent[post.id] || null }),
      });
      setCommentInputs((p) => ({ ...p, [post.id]: '' }));
      setReplyParent((p) => ({ ...p, [post.id]: null }));
      await loadFeed(feedPage);
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const reportPost = async (post: SocialPostRecord, reason: string) => {
    try {
      await apiFetch(`/api/social/posts/${post.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const sharePost = async (post: SocialPostRecord, conversationId: string) => {
    try {
      await apiFetch(`/api/social/posts/${post.id}/share`, {
        method: 'POST',
        body: JSON.stringify({ conversation_id: conversationId }),
      });
    } catch (e) {
      setFeedError((e as Error).message || t('common.error'));
    }
  };

  const followUser = async (userId: string) => {
    try {
      await apiFetch(`/api/social/follow/${userId}`, { method: 'POST' });
      await loadSocial();
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    }
  };

  const unfollowUser = async (userId: string) => {
    try {
      await apiFetch(`/api/social/follow/${userId}`, { method: 'DELETE' });
      await loadSocial();
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    }
  };

  const decideFollowRequest = async (userId: string, decision: 'approve' | 'reject') => {
    try {
      await apiFetch(`/api/social/follow-requests/${userId}/${decision}`, { method: 'POST' });
      await loadSocial();
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    }
  };

  const saveSocialSettings = async (patch: Record<string, unknown>) => {
    try {
      const res = await apiFetch<{ social: Record<string, unknown> }>('/api/social/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setSocialSettings(res.social || socialSettings);
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    }
  };

  const notifyBirthdays = async () => {
    try {
      await apiFetch('/api/birthdays/notify', { method: 'POST' });
      await loadSocial();
    } catch (e) {
      setSocialError((e as Error).message || t('common.error'));
    }
  };

  const renderStatusTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">{t('statussocial.statusTitle')}</h2>
        <button type="button" className="btn btn-primary text-xs" onClick={() => setComposingStatus(true)}>
          <Plus className="w-4 h-4" /> {t('statussocial.newStatus')}
        </button>
      </div>

      {statusLoading && <div className="text-sm text-ink-3">{t('common.loading')}</div>}
      {statusError && (
        <div className="text-sm text-red-500">
          {statusError}{' '}
          <button type="button" className="underline" onClick={loadStatuses}>{t('common.retry')}</button>
        </div>
      )}

      {!statusLoading && !statusError && statuses.length === 0 && (
        <div className="card p-6 text-center text-sm text-ink-3">{t('statussocial.noStatuses')}</div>
      )}

      <div className="space-y-2">
        {statuses.map((s) => (
          <div key={s.id} className="card p-3 flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex items-center gap-3 min-w-0 text-left flex-1"
              onClick={async () => {
                setSelectedStatus(s);
                setStatusViewers([]);
                await viewStatus(s);
                if (String(s.user_id) === currentUser.id) await loadStatusViewers(s.id);
              }}
            >
              <div className="avatar avatar-md overflow-hidden ring-2 ring-[var(--accent-color)] shrink-0">
                {s.author_avatar ? (
                  <img src={s.author_avatar} alt={s.author_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  (s.author_name || 'U').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{s.author_name}</div>
                <div className="text-xs text-ink-3 truncate">{s.content || s.body}</div>
                <div className="text-[10px] text-ink-3 font-mono">
                  {formatDateTime(new Date(s.created_at), lang)} · {s.view_count} {t('statussocial.views')}
                </div>
              </div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              {String(s.user_id) === currentUser.id && (
                <>
                  <button type="button" onClick={() => { setEditingStatus(s); setEditStatusText(String(s.content || s.body || '')); setEditStatusCaption(String(s.caption || '')); }} aria-label={t('statussocial.editStatus')} className="icon-btn">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => archiveStatus(s.id)} aria-label={t('statussocial.archive')} className="icon-btn">
                    <Archive className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => removeStatus(s.id)} aria-label={t('common.delete')} className="icon-btn">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
              {String(s.user_id) !== currentUser.id && (
                <button type="button" onClick={() => (mutedUsers.includes(String(s.user_id)) ? unmuteUser(String(s.user_id)) : muteUser(String(s.user_id)))} aria-label={t('statussocial.mute')} className="icon-btn">
                  <BellOff className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">{t('statussocial.mutedList')}</h3>
          <button type="button" className="btn btn-secondary text-xs" onClick={loadMuted}>{t('common.retry')}</button>
        </div>
        {mutedLoading && <div className="text-xs text-ink-3">{t('common.loading')}</div>}
        {!mutedLoading && mutedUsers.length === 0 && <div className="text-xs text-ink-3">{t('statussocial.noMuted')}</div>}
        <div className="flex flex-wrap gap-2">
          {mutedUsers.map((id) => (
            <button key={id} type="button" onClick={() => unmuteUser(id)} className="px-2 py-1 rounded-lg border text-xs">
              {id} · {t('statussocial.unmute')}
            </button>
          ))}
        </div>
      </div>

      <div className="card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">{t('statussocial.archive')}</h3>
          <button type="button" className="btn btn-secondary text-xs" onClick={loadArchive}>{t('common.retry')}</button>
        </div>
        <input value={archiveQuery} onChange={(e) => setArchiveQuery(e.target.value)} placeholder={t('statussocial.searchArchive')} className="input text-xs" />
        {archiveLoading && <div className="text-xs text-ink-3">{t('common.loading')}</div>}
        <div className="space-y-1">
          {archivedStatuses.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-xs surface-2 rounded-lg p-2">
              <span className="truncate">{s.content || s.body}</span>
              <button type="button" onClick={() => unarchiveStatus(s.id)} className="icon-btn"><RotateCcw className="w-4 h-4" /></button>
            </div>
          ))}
          {!archiveLoading && archivedStatuses.length === 0 && <div className="text-xs text-ink-3">{t('statussocial.noArchive')}</div>}
        </div>
      </div>

      {editingStatus && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setEditingStatus(null)}>
          <div className="surface rounded-2xl p-4 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-base font-bold">{t('statussocial.editStatus')}</h2>
            <textarea value={editStatusText} onChange={(e) => setEditStatusText(e.target.value)} className="input text-sm" rows={3} />
            <input value={editStatusCaption} onChange={(e) => setEditStatusCaption(e.target.value)} placeholder={t('statussocial.caption')} className="input text-xs" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditingStatus(null)} className="btn btn-secondary flex-1">{t('common.cancel')}</button>
              <button type="button" onClick={saveStatusEdit} className="btn btn-primary flex-1">{t('common.save')}</button>
            </div>
          </div>
        </div>
      )}

      {imageEditorOpen && imageDataUrl && (
        <StatusImageEditor imageDataUrl={imageDataUrl} onExport={publishImageStatus} onClose={() => { setImageEditorOpen(false); setImageDataUrl(''); }} />
      )}

      {composingStatus && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setComposingStatus(false)}>
          <div className="surface rounded-2xl p-4 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">{t('statussocial.newStatus')}</h2>
              <button type="button" onClick={() => setComposingStatus(false)} aria-label={t('common.close')}><X className="w-4 h-4" /></button>
            </div>
            <textarea
              value={statusText}
              onChange={(e) => setStatusText(e.target.value)}
              placeholder={t('statussocial.statusText')}
              className="input text-sm"
              rows={3}
              style={{ fontWeight: statusBold ? 'bold' : 'normal', fontStyle: statusItalic ? 'italic' : 'normal', color: statusTextColor, fontFamily: statusFontFamily === 'serif' ? 'serif' : statusFontFamily === 'mono' ? 'monospace' : 'sans-serif' }}
            />
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" onClick={() => setStatusBold((b) => !b)} className={`px-2 py-1 rounded border ${statusBold ? 'accent-bg text-white' : 'border-line'}`}>B</button>
              <button type="button" onClick={() => setStatusItalic((b) => !b)} className={`px-2 py-1 rounded border ${statusItalic ? 'accent-bg text-white' : 'border-line'}`}>I</button>
              <input type="color" value={statusTextColor} onChange={(e) => setStatusTextColor(e.target.value)} className="w-8 h-8" />
              <select value={statusFontFamily} onChange={(e) => setStatusFontFamily(e.target.value)} className="input w-auto text-xs">
                <option value="sans">Sans</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1">
              {['😀','🔥','❤️','👏','🎉','😮','😢','✨'].map((em) => (
                <button key={em} type="button" onClick={() => setStatusText((prev) => `${prev}${em}`)} className="px-2 py-1 rounded bg-[var(--surface-2)]">{em}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={statusMusicSong} onChange={(e) => setStatusMusicSong(e.target.value)} placeholder={t('statussocial.songName')} className="input text-xs" />
              <input value={statusMusicArtist} onChange={(e) => setStatusMusicArtist(e.target.value)} placeholder={t('statussocial.artistName')} className="input text-xs" />
            </div>
            <button type="button" onClick={addToQueue} className="btn btn-secondary text-xs w-full">{t('statussocial.addToSequence')}</button>
            <label className="btn btn-secondary text-xs w-full flex items-center justify-center cursor-pointer">
              {t('statussocial.addImage')}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageFile(e.target.files?.[0] || null)} />
            </label>
            {imageUploadError && <p className="text-xs text-red-500">{imageUploadError}</p>}
            {statusQueue.length > 0 && (
              <div className="surface-2 rounded-lg p-2 text-xs space-y-1">
                <div className="font-semibold">{t('statussocial.sequence')}: {statusQueue.length + (statusText.trim() ? 1 : 0)}</div>
                {statusQueue.map((q, idx) => (
                  <div key={idx}>{idx + 2}. {String(q.text)}</div>
                ))}
              </div>
            )}
            <div className="rounded-xl p-4 min-h-[80px] flex items-center justify-center text-center" style={{ backgroundColor: statusColor }}>
              <span style={{ color: statusTextColor, fontWeight: statusBold ? 'bold' : 'normal', fontStyle: statusItalic ? 'italic' : 'normal', fontFamily: statusFontFamily === 'serif' ? 'serif' : statusFontFamily === 'mono' ? 'monospace' : 'sans-serif' }}>
                {statusText || t('statussocial.preview')}
              </span>
            </div>
            <input
              value={statusLocation}
              onChange={(e) => setStatusLocation(e.target.value)}
              placeholder={t('statussocial.locationTag')}
              className="input text-xs"
            />
            <input
              value={statusCaption}
              onChange={(e) => setStatusCaption(e.target.value)}
              placeholder={t('statussocial.caption')}
              className="input text-xs"
            />
            <div className="flex flex-wrap gap-2">
              {STATUS_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setStatusColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full border-2 ${statusColor === c ? 'border-[var(--accent-color)] scale-110' : 'border-white'}`}
                  aria-label={t('Status background {color}', { color: c })}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span>{t('statussocial.fontSize')}</span>
              {(['sm', 'md', 'lg'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFontSize(s)}
                  className={`px-2 py-1 rounded-lg border ${statusFontSize === s ? 'accent-bg text-white' : 'border-line'}`}
                >
                  {s === 'sm' ? t('Small') : s === 'md' ? t('Medium') : t('Large')}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span>{t('statussocial.duration')}</span>
              {[
                { v: 5 / 3600, label: '5s' },
                { v: 15 / 3600, label: '15s' },
                { v: 30 / 3600, label: '30s' },
                { v: 6, label: '6h' },
                { v: 24, label: '24h' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setStatusDuration(opt.v)}
                  className={`px-2 py-1 rounded-lg border ${statusDuration === opt.v ? 'accent-bg text-white' : 'border-line'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>{t('statussocial.audience')}</span>
              <select value={statusAudience} onChange={(e) => setStatusAudience(e.target.value)} className="input w-auto text-xs">
                <option value="all_contacts">{t('statussocial.audienceContacts')}</option>
                <option value="contacts_except">{t('statussocial.audienceExcept')}</option>
                <option value="only_share_with">{t('statussocial.audienceOnly')}</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={statusAllowDownload} onChange={(e) => setStatusAllowDownload(e.target.checked)} />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={statusViewNotify} onChange={(e) => setStatusViewNotify(e.target.checked)} /> {t('Notify on view')}</label>
              {t('statussocial.allowDownload')}
            </label>
            <button type="button" onClick={publishStatus} className="btn btn-primary w-full" disabled={!statusText.trim()}>
              {t('statussocial.publish')}
            </button>
          </div>
        </div>
      )}

      {selectedStatus && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setSelectedStatus(null)}>
          <div className="surface rounded-2xl p-4 w-full max-w-md space-y-3 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">{selectedStatus.author_name}</h2>
              <button type="button" onClick={() => setSelectedStatus(null)} aria-label={t('common.close')}><X className="w-4 h-4" /></button>
            </div>
            <div className="rounded-xl p-4 min-h-[120px] flex items-center justify-center text-center" style={{ backgroundColor: selectedStatus.background_color || selectedStatus.bg_color || '#1e3a8a' }}>
              <span className={selectedStatus.font_size === 'sm' ? 'text-sm' : selectedStatus.font_size === 'lg' ? 'text-xl' : 'text-base'} style={{ color: selectedStatus.text_color || '#fff', fontWeight: selectedStatus.bold ? 'bold' : 'normal', fontStyle: selectedStatus.italic ? 'italic' : 'normal', fontFamily: selectedStatus.font_family === 'serif' ? 'serif' : selectedStatus.font_family === 'mono' ? 'monospace' : 'sans-serif' }}>
                {selectedStatus.content || selectedStatus.body}
              </span>
            </div>
            {(selectedStatus.music_title || selectedStatus.music_artist) && (
              <div className="text-xs text-ink-2 flex items-center gap-1">
                <span>🎵</span>
                <span>{selectedStatus.music_title}{selectedStatus.music_artist ? ` - ${selectedStatus.music_artist}` : ''}</span>
              </div>
            )}
            {selectedStatus.location_tag && <div className="text-xs text-ink-3">{selectedStatus.location_tag}</div>}
            {selectedStatus.caption && <div className="text-xs text-ink-2">{selectedStatus.caption}</div>}
            {(() => {
              const mine = statuses.filter((s) => String(s.user_id) === currentUser.id);
              const idx = mine.findIndex((s) => s.id === selectedStatus.id);
              if (idx < 0 || mine.length < 2) return null;
              const pct = ((idx + 1) / mine.length) * 100;
              return (
                <div className="space-y-1">
                  <div className="h-1 rounded bg-[var(--surface-2)] overflow-hidden">
                    <div className="h-full bg-[var(--accent-color)]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] text-ink-3">
                    <button type="button" disabled={idx === 0} onClick={() => setSelectedStatus(mine[idx - 1])} className="disabled:opacity-40">{t('statussocial.prev')}</button>
                    <span>{idx + 1}/{mine.length}</span>
                    <button type="button" disabled={idx === mine.length - 1} onClick={() => setSelectedStatus(mine[idx + 1])} className="disabled:opacity-40">{t('statussocial.next')}</button>
                  </div>
                </div>
              );
            })()}
            <div className="text-xs text-ink-3 font-mono">
              {formatDateTime(new Date(selectedStatus.created_at), lang)} · {t('statussocial.expires')} {formatDateTime(new Date(selectedStatus.expires_at), lang)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['🔥', '❤️', '👏', '🎉', '😮', '😢'].map((em) => (
                <button
                  key={em}
                  type="button"
                  disabled={statusReactionBusy}
                  onClick={() => reactToStatus(selectedStatus, em)}
                  className={`px-2 py-1 rounded bg-[var(--surface-2)] ${selectedStatus.my_reaction === em ? 'ring-2 ring-[var(--accent-color)]' : ''}`}
                >
                  {em}
                </button>
              ))}
            </div>
            {String(selectedStatus.user_id) === currentUser.id && (
              <div className="space-y-2">
                <button type="button" className="btn btn-soft text-xs w-full" onClick={() => loadStatusViewers(selectedStatus.id)}>
                  <Eye className="w-4 h-4" /> {t('statussocial.viewers')}
                </button>
                {statusViewersLoading && <div className="text-xs text-ink-3">{t('common.loading')}</div>}
                {statusViewersError && <div className="text-xs text-red-500">{statusViewersError}</div>}
                {!statusViewersLoading && statusViewers.length > 0 && (
                  <div className="space-y-1">
                    {statusViewers.map((v, i) => (
                      <div key={i} className="text-xs text-ink-2">
                        {String(v.display_name || v.viewer_id)} · {v.viewed_at ? formatDateTime(new Date(String(v.viewed_at)), lang) : ''}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={statusReplyText}
                  onChange={(e) => setStatusReplyText(e.target.value)}
                  placeholder={t('statussocial.replyText')}
                  className="input text-xs flex-1"
                />
                <select value={statusReplyConversation} onChange={(e) => setStatusReplyConversation(e.target.value)} className="input text-xs w-auto">
                  <option value="">{t('statussocial.chooseConversation')}</option>
                  {conversations.map((c) => (
                    <option key={String(c.id)} value={String(c.id)}>{String(c.title || c.id)}</option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn btn-soft text-xs w-full" onClick={replyToStatus} disabled={!statusReplyText.trim() || !statusReplyConversation}>
                <Send className="w-4 h-4" /> {t('statussocial.reply')}
              </button>
            </div>
            <div className="flex gap-2 flex-wrap">
              <select onChange={(e) => { if (e.target.value) shareStatus(selectedStatus, e.target.value); e.target.value = ''; }} className="input text-xs flex-1">
                <option value="">{t('statussocial.shareTo')}</option>
                {conversations.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>{String(c.title || c.id)}</option>
                ))}
              </select>
              <select onChange={(e) => { if (e.target.value) reportStatus(selectedStatus, e.target.value); e.target.value = ''; }} className="input text-xs flex-1">
                <option value="">{t('statussocial.report')}</option>
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button type="button" className="btn btn-soft text-xs" onClick={() => saveStatusCheck(selectedStatus)}>
                {t('statussocial.saveMedia')}
              </button>
              {String(selectedStatus.user_id) === currentUser.id && (
                <button type="button" className="btn btn-soft text-xs text-red-500" onClick={() => removeStatus(selectedStatus.id)}>
                  <Trash2 className="w-4 h-4" /> {t('common.delete')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderFeedTab = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="font-display text-base font-bold">{t('statussocial.feedTitle')}</h2>
        <div className="flex gap-2 flex-wrap">
          <select value={feedSort} onChange={(e) => { setFeedSort(e.target.value as 'recent' | 'top'); setTimeout(() => loadFeed(0), 0); }} className="input text-xs w-auto">
            <option value="recent">{t('statussocial.recent')}</option>
            <option value="top">{t('statussocial.top')}</option>
          </select>
          <input value={feedSearch} onChange={(e) => setFeedSearch(e.target.value)} placeholder={t('statussocial.searchFeed')} className="input text-xs w-32" />
          <button type="button" className="btn btn-soft text-xs" onClick={() => loadFeed(0)}>{t('common.search')}</button>
          <button type="button" className="btn btn-soft text-xs" onClick={async () => {
            try {
              const data = await apiFetch<{ posts: any[] }>('/api/social/trending');
              setPosts(Array.isArray(data.posts) ? data.posts : []);
            } catch { /* ignore */ }
          }}>{t('statussocial.trending')}</button>
        </div>
      </div>

      {trendingTags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {trendingTags.map((tag) => (
            <button key={tag.tag} type="button" onClick={() => { setFeedHashtag(tag.tag); loadFeed(0); }} className="chip text-xs">
              #{tag.tag} ({tag.count})
            </button>
          ))}
          {feedHashtag && (
            <button type="button" className="chip text-xs" onClick={() => { setFeedHashtag(''); loadFeed(0); }}>
              {t('common.clear')}
            </button>
          )}
        </div>
      )}

      <form onSubmit={createPost} className="p-4 rounded-2xl border border-line surface-2 space-y-3">
        <textarea
          rows={3}
          value={newPostBody}
          onChange={(e) => setNewPostBody(e.target.value)}
          placeholder={t('statussocial.newPost')}
          className="input text-sm"
          required
        />
        <div className="flex flex-wrap items-center gap-2">
          <select value={newPostPrivacy} onChange={(e) => setNewPostPrivacy(e.target.value as 'public' | 'contacts' | 'custom')} className="input text-xs w-auto">
            <option value="public">{t('statussocial.public')}</option>
            <option value="contacts">{t('statussocial.contactsOnly')}</option>
            <option value="custom">{t('statussocial.custom')}</option>
          </select>
          <select value={newPostKind} onChange={(e) => setNewPostKind(e.target.value as 'text' | 'image' | 'video')} className="input text-xs w-auto">
            <option value="text">{t('statussocial.text')}</option>
            <option value="image">{t('statussocial.image')}</option>
            <option value="video">{t('statussocial.video')}</option>
          </select>
          <input value={newPostMedia} onChange={(e) => setNewPostMedia(e.target.value)} placeholder={t('statussocial.mediaUrl')} className="input text-xs flex-1 min-w-[120px]" />
          <button type="submit" className="btn btn-primary text-xs">
            <Send className="w-3.5 h-3.5" /> {t('statussocial.post')}
          </button>
        </div>
      </form>

      {feedLoading && posts.length === 0 && <div className="text-sm text-ink-3">{t('common.loading')}</div>}
      {feedError && (
        <div className="text-sm text-red-500">
          {feedError}{' '}
          <button type="button" className="underline" onClick={() => loadFeed(0)}>{t('common.retry')}</button>
        </div>
      )}

      {posts.length === 0 && !feedLoading && (
        <div className="card p-6 text-center text-sm text-ink-3">{t('statussocial.noPosts')}</div>
      )}

      <div className="space-y-4">
        {posts.map((post) => (
          <article key={post.id} className="card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-sm break-words">{post.author_name}</div>
                <div className="text-xs text-ink-3 font-mono break-words">
                  {post.author_username ? `@${post.author_username} · ` : ''}{post.privacy} · {formatDateTime(new Date(post.created_at), lang)}
                </div>
              </div>
              {post.author_id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => (post.is_following_author ? unfollowUser(post.author_id) : followUser(post.author_id))}
                  className={`btn text-xs shrink-0 ${post.is_following_author ? 'btn-secondary' : 'btn-primary'}`}
                >
                  {post.is_following_author ? t('statussocial.following') : t('statussocial.follow')}
                </button>
              )}
            </div>

            {editingPostId === post.id ? (
              <div className="space-y-2">
                <textarea value={editingPostBody} onChange={(e) => setEditingPostBody(e.target.value)} className="input text-sm" rows={3} />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-primary text-xs" onClick={() => savePostEdit(post)}>{t('common.save')}</button>
                  <button type="button" className="btn btn-soft text-xs" onClick={() => { setEditingPostId(null); setEditingPostBody(''); }}>{t('common.cancel')}</button>
                </div>
              </div>
            ) : (
              <p className="text-sm leading-relaxed break-words">{post.body}</p>
            )}

            {post.media_url && (
              <img src={post.media_url} alt={t('statussocial.attachment')} referrerPolicy="no-referrer" className="w-full max-h-72 object-cover rounded-xl border border-line" />
            )}

            {post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2 text-xs font-mono accent-text">
                {post.hashtags.map((tag) => (
                  <button key={tag} type="button" onClick={() => { setFeedHashtag(tag); loadFeed(0); }} className="hover:underline">
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-4 pt-2 border-t border-line text-xs flex-wrap">
              <button type="button" onClick={() => likePost(post)} className={`inline-flex items-center gap-1.5 font-medium ${post.liked_by_me ? 'text-red-600' : 'text-ink-2'}`}>
                <Heart className="w-4 h-4" /> <span className="font-mono tabular-nums">{post.likes_count}</span>
              </button>
              <span className="inline-flex items-center gap-1.5 text-ink-3">
                <MessageCircle className="w-4 h-4" /> <span className="font-mono tabular-nums">{post.comments_count}</span>
              </span>
              <button type="button" onClick={() => bookmarkPost(post)} className="inline-flex items-center gap-1.5 text-ink-2">
                <Bookmark className="w-4 h-4" /> {t('statussocial.bookmark')}
              </button>
              {post.author_id === currentUser.id && (
                <>
                  <button type="button" className="text-ink-2" onClick={() => { setEditingPostId(post.id); setEditingPostBody(post.body); }}>
                    {t('common.edit')}
                  </button>
                  <button type="button" className="text-red-500" onClick={() => removePost(post)}>
                    {t('common.delete')}
                  </button>
                </>
              )}
              <select onChange={(e) => { if (e.target.value) reportPost(post, e.target.value); e.target.value = ''; }} className="input text-xs w-auto">
                <option value="">{t('statussocial.report')}</option>
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select onChange={(e) => { if (e.target.value) sharePost(post, e.target.value); e.target.value = ''; }} className="input text-xs w-auto">
                <option value="">{t('statussocial.shareTo')}</option>
                {conversations.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>{String(c.title || c.id)}</option>
                ))}
              </select>
            </div>

            {post.comments.length > 0 && (
              <div className="space-y-2 pl-3 border-l border-line">
                {post.comments.map((c) => (
                  <div key={c.id} className="text-xs">
                    <span className="font-semibold">{c.author_name}: </span>
                    <span className="text-ink-2 break-words">{c.body}</span>
                    {c.author_name === currentUser.display_name && (
                      <button
                        type="button"
                        className="ml-2 text-red-500"
                        onClick={async () => {
                          await apiFetch(`/api/social/comments/${c.id}`, { method: 'DELETE' });
                          await loadFeed(feedPage);
                        }}
                      >
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={(e) => { e.preventDefault(); submitComment(post); }} className="flex items-center gap-2">
              <input
                value={commentInputs[post.id] || ''}
                onChange={(e) => setCommentInputs((p) => ({ ...p, [post.id]: e.target.value }))}
                placeholder={t('statussocial.writeComment')}
                className="input min-w-0 flex-1 text-sm"
              />
              <select value={replyParent[post.id] || ''} onChange={(e) => setReplyParent((p) => ({ ...p, [post.id]: e.target.value || null }))} className="input text-xs w-auto">
                <option value="">{t('statussocial.replyTop')}</option>
                {post.comments.map((c) => (
                  <option key={c.id} value={c.id}>{c.author_name}</option>
                ))}
              </select>
              <button type="submit" className="btn btn-soft text-xs shrink-0">{t('statussocial.reply')}</button>
            </form>
          </article>
        ))}
      </div>

      {feedHasMore && (
        <button type="button" className="btn btn-soft w-full" onClick={() => loadFeed(feedPage + 1)} disabled={feedLoading}>
          {feedLoading ? t('common.loading') : t('statussocial.loadMore')}
        </button>
      )}

      {bookmarks.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-sm">{t('statussocial.bookmarks')}</h3>
          {bookmarksLoading && <div className="text-xs text-ink-3">{t('common.loading')}</div>}
          {bookmarksError && <div className="text-xs text-red-500">{bookmarksError}</div>}
          {bookmarks.map((b) => (
            <div key={b.id} className="card p-3 text-sm">
              <div className="font-semibold text-xs">{b.author_name}</div>
              <div className="text-xs text-ink-2 break-words">{b.body}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderSocialTab = () => (
    <div className="space-y-4">
      <h2 className="font-display text-base font-bold">{t('statussocial.socialTitle')}</h2>

      {socialLoading && <div className="text-sm text-ink-3">{t('common.loading')}</div>}
      {socialError && (
        <div className="text-sm text-red-500">
          {socialError}{' '}
          <button type="button" className="underline" onClick={loadSocial}>{t('common.retry')}</button>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.followRequests')}</h3>
        {followRequests.length === 0 && <div className="text-xs text-ink-3">{t('statussocial.noRequests')}</div>}
        {followRequests.map((r) => (
          <div key={String(r.follower_id)} className="card p-3 flex items-center justify-between gap-2">
            <div className="text-sm">{String(r.display_name || r.follower_id)}</div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary text-xs" onClick={() => decideFollowRequest(String(r.follower_id), 'approve')}>{t('statussocial.approve')}</button>
              <button type="button" className="btn btn-soft text-xs" onClick={() => decideFollowRequest(String(r.follower_id), 'reject')}>{t('statussocial.reject')}</button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.followers')} ({followers.length})</h3>
        {followers.map((f) => (
          <div key={String(f.follower_id)} className="card p-3 flex items-center justify-between gap-2">
            <div className="text-sm">{String(f.display_name || f.follower_id)}</div>
            <button type="button" className="btn btn-soft text-xs" onClick={() => unfollowUser(String(f.follower_id))}>{t('statussocial.unfollow')}</button>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.following')} ({following.length})</h3>
        {following.map((f) => (
          <div key={String(f.following_id)} className="card p-3 flex items-center justify-between gap-2">
            <div className="text-sm">{String(f.display_name || f.following_id)}</div>
            <button type="button" className="btn btn-soft text-xs" onClick={() => unfollowUser(String(f.following_id))}>{t('statussocial.unfollow')}</button>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.suggestions')}</h3>
        {(suggestions.users || []).map((u) => (
          <div key={String(u.id)} className="card p-3 flex items-center justify-between gap-2">
            <div className="text-sm">{String(u.display_name || u.id)}</div>
            <button type="button" className="btn btn-primary text-xs" onClick={() => followUser(String(u.id))}>
              <UserPlus className="w-3.5 h-3.5" /> {t('statussocial.follow')}
            </button>
          </div>
        ))}
        {(suggestions.communities || []).map((c) => (
          <div key={String(c.id)} className="card p-3 text-sm">
            {t('statussocial.community')}: {String(c.name || c.id)}
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.birthdays')}</h3>
        {birthdays.names.length === 0 ? (
          <div className="text-xs text-ink-3">{t('statussocial.noBirthdays')}</div>
        ) : (
          <div className="card p-3 text-sm">
            {birthdays.reminder || birthdays.names.join(', ')}
            <button type="button" className="btn btn-soft text-xs mt-2" onClick={notifyBirthdays}>{t('statussocial.notify')}</button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.socialSettings')}</h3>
        <div className="card p-3 space-y-2 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span>{t('statussocial.followApproval')}</span>
            <input type="checkbox" checked={Boolean(socialSettings.follow_approval)} onChange={(e) => saveSocialSettings({ follow_approval: e.target.checked })} />
          </label>
          <label className="flex items-center gap-2">
            <span>{t('statussocial.activityVisibility')}</span>
            <select value={String(socialSettings.activityVisibility || 'everyone')} onChange={(e) => saveSocialSettings({ activityVisibility: e.target.value })} className="input text-xs w-auto">
              <option value="everyone">{t('statussocial.everyone')}</option>
              <option value="contacts">{t('statussocial.contactsOnly')}</option>
              <option value="only_me">{t('statussocial.onlyMe')}</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );

  const renderActivityTab = () => (
    <div className="space-y-4">
      <h2 className="font-display text-base font-bold">{t('statussocial.activityTitle')}</h2>

      <div className="flex items-center gap-2 flex-wrap">
        {['today', 'week', 'month'].map((p) => (
          <button key={p} type="button" onClick={() => setActivityPeriod(p)} className={`chip ${activityPeriod === p ? 'chip-active' : ''}`}>
            {p}
          </button>
        ))}
      </div>

      {activityLoading && <div className="text-sm text-ink-3">{t('common.loading')}</div>}
      {activityError && (
        <div className="text-sm text-red-500">
          {activityError}{' '}
          <button type="button" className="underline" onClick={loadActivity}>{t('common.retry')}</button>
        </div>
      )}

      {activitySummary && (
        <div className="card p-4 space-y-1 text-sm">
          <pre className="text-xs whitespace-pre-wrap break-words">{JSON.stringify(activitySummary, null, 2)}</pre>
        </div>
      )}

      {activityEvents.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-sm">{t('statussocial.recentActivity')}</h3>
          {activityEvents.slice(0, 20).map((ev, i) => (
            <div key={i} className="card p-3 text-xs text-ink-2">
              {JSON.stringify(ev)}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.dashboard')}</h3>
        {dashboardLoading && <div className="text-xs text-ink-3">{t('common.loading')}</div>}
        {dashboardError && <div className="text-xs text-red-500">{dashboardError}</div>}
        {dashboard && (
          <div className="card p-4">
            <pre className="text-xs whitespace-pre-wrap break-words">{JSON.stringify(dashboard, null, 2)}</pre>
          </div>
        )}
        {!dashboardLoading && !dashboard && (
          <button type="button" className="btn btn-soft text-xs" onClick={loadDashboard}>{t('common.retry')}</button>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-sm">{t('statussocial.linkedAccounts')}</h3>
        {linkedAccounts.length === 0 ? (
          <div className="text-xs text-ink-3">{t('statussocial.noLinkedAccounts')}</div>
        ) : (
          linkedAccounts.map((a) => (
            <div key={String(a.id)} className="card p-3 text-xs text-ink-2">
              {String(a.provider)} · {String(a.handle || '')}
            </div>
          ))
        )}
      </div>
    </div>
  );

  useEffect(() => {
    apiFetch<{ notifications: Array<Record<string, unknown>> }>('/api/social/notifications').then((r) => setSocialNotifications(r.notifications || [])).catch(() => {});
    apiFetch<{ groups: Array<{ id: string; title: string }> }>('/api/groups/suggested').then((r) => setSuggestedGroups(r.groups || [])).catch(() => {});
  }, []);

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{t('statussocial.title')}</h1>
            <p className="text-sm text-ink-3">{t('statussocial.subtitle')}</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl surface-2 max-w-full overflow-x-auto scrollbar-none self-start sm:self-auto">
            {[
              { id: 'status', label: t('statussocial.tabStatus') },
              { id: 'feed', label: t('statussocial.tabFeed') },
              { id: 'social', label: t('statussocial.tabSocial') },
              { id: 'activity', label: t('statussocial.tabActivity') },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`chip ${tab === item.id ? 'chip-active' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'status' && renderStatusTab()}
        <div className="card p-3 space-y-2">
          <h3 className="text-sm font-bold">{t('Suggested groups')}</h3>
          <div className="flex gap-2 overflow-x-auto">
            {suggestedGroups.map((g) => (
              <div key={g.id} className="card p-2 text-xs shrink-0">
                {g.title}
                <button type="button" onClick={async () => { await apiFetch(`/api/groups/${g.id}/join`, { method: 'POST' }); }} className="btn btn-primary text-xs ml-2">{t('Join')}</button>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">{t('Social notifications')}</h3>
            <button type="button" className="btn btn-secondary text-xs" onClick={async () => { await apiFetch('/api/social/notifications/read', { method: 'POST' }); setSocialNotifications([]); }}>{t('Mark all read')}</button>
          </div>
          {socialNotifications.map((n, i) => <div key={i} className="text-xs">{String(n.type ?? 'update')}</div>)}
          {socialNotifications.length === 0 && <p className="text-xs text-ink-3">{t('No notifications')}</p>}
        </div>
        {tab === 'feed' && renderFeedTab()}
        {tab === 'social' && renderSocialTab()}
        {tab === 'activity' && renderActivityTab()}
      </div>
    </div>
  );
};
