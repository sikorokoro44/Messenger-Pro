import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, formatDateTime } from '../i18n';
import { linksIn } from '../lib/groupExtras';

interface GroupConversation {
  id: string;
  type?: string;
  title?: string;
}

interface GroupProfile {
  title: string;
  description: string;
  photo: string;
  cover: string;
  rules: string;
  memberLimit: number;
  joinApproval: boolean;
  inviteLinkEnabled: boolean;
}

interface Member {
  user_id: string;
  display_name?: string;
  phone?: string;
  role: string;
  joined_at?: string;
}

interface PermissionsResponse {
  role?: string;
  permissions?: string[];
  roles?: Array<{ name: string; permissions: string[] }>;
}

interface PinItem {
  message_id: string;
  body?: string;
  kind?: string;
  pinned_by_name?: string;
  created_at?: string;
}

interface GroupMessage {
  id: string;
  body?: string;
  kind?: string;
  created_at?: string;
  pinned?: boolean;
}

interface Announcement {
  id: string;
  text?: string;
  author_name?: string;
  created_at?: string;
}

interface GalleryItem {
  id?: string;
  body?: string;
  kind?: string;
  created_at?: string;
}

interface Invite {
  id: string;
  code?: string;
  target?: string;
  target_value?: string;
  expires_at?: string;
  revoked?: number | boolean;
  used_count?: number;
  max_uses?: number;
}

interface GroupEvent {
  id: string;
  title?: string;
  description?: string;
  location?: string;
  starts_at?: string;
  ends_at?: string | null;
  reminded?: number | boolean;
  due?: boolean;
  counts?: { going?: number; maybe?: number; not_going?: number };
}

interface CalendarEntry {
  id?: string;
  title?: string;
  starts_at?: string;
  ends_at?: string | null;
  location?: string;
}

interface ActivityItem {
  id?: string;
  actor_name?: string;
  action?: string;
  detail?: string;
  created_at?: string;
}

type Tab = 'members' | 'permissions' | 'profile' | 'extras';
type PermMode = 'default' | 'allow' | 'deny';
type NotifyLevel = 'all' | 'mentions' | 'none';

const GROUP_PERMISSIONS = [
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
const ROLE_OPTIONS = ['admin', 'moderator', 'member'] as const;
const ATTENDANCE_OPTIONS = ['going', 'maybe', 'not_going'] as const;
const NOTIFY_LEVELS: NotifyLevel[] = ['all', 'mentions', 'none'];
const QUALITY_OPTIONS = ['low', 'medium', 'high'] as const;

export const GroupAdminView: React.FC = () => {
  const t = useT();
  const { lang } = useLanguage();

  const [tab, setTab] = useState<Tab>('members');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Groups + shared group data
  const [groups, setGroups] = useState<GroupConversation[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [groupsError, setGroupsError] = useState('');
  const [groupId, setGroupId] = useState('');

  const [profile, setProfile] = useState<GroupProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileForm, setProfileForm] = useState({
    title: '',
    description: '',
    photo: '',
    cover: '',
    rules: '',
  });
  const [settingsForm, setSettingsForm] = useState({
    memberLimit: '1024',
    joinApproval: false,
    inviteLinkEnabled: true,
  });

  // Members
  const [members, setMembers] = useState<Member[]>([]);
  const [membersTotal, setMembersTotal] = useState(0);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [removeMemberTarget, setRemoveMemberTarget] = useState<Member | null>(null);

  // Permissions
  const [permissions, setPermissions] = useState<PermissionsResponse | null>(null);
  const [permLoading, setPermLoading] = useState(false);
  const [permError, setPermError] = useState('');
  const [permUserId, setPermUserId] = useState('');
  const [permModes, setPermModes] = useState<Record<string, PermMode>>({});
  const [permResult, setPermResult] = useState<string[] | null>(null);

  // Profile/activity
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');

  // Extras
  const [pins, setPins] = useState<PinItem[]>([]);
  const [recentMessages, setRecentMessages] = useState<GroupMessage[]>([]);
  const [pinsLoading, setPinsLoading] = useState(false);
  const [pinsError, setPinsError] = useState('');
  const [pinMessageId, setPinMessageId] = useState('');
  const [unpinTarget, setUnpinTarget] = useState<PinItem | null>(null);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annLoading, setAnnLoading] = useState(false);
  const [annError, setAnnError] = useState('');
  const [annText, setAnnText] = useState('');

  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [groupSearchResults, setGroupSearchResults] = useState<GroupMessage[]>([]);
  const [groupSearchLoading, setGroupSearchLoading] = useState(false);
  const [groupSearchError, setGroupSearchError] = useState('');
  const [groupSearchDone, setGroupSearchDone] = useState(false);

  const [gallery, setGallery] = useState<{ photos?: GalleryItem[]; videos?: GalleryItem[]; files?: GalleryItem[] }>({});
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState('');
  const [videoForm, setVideoForm] = useState({ url: '', caption: '', quality: 'medium' });

  const [unread, setUnread] = useState(0);
  const [unreadLoading, setUnreadLoading] = useState(false);
  const [unreadError, setUnreadError] = useState('');

  const [notifyLevel, setNotifyLevel] = useState<NotifyLevel>('all');
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyError, setNotifyError] = useState('');
  const [notifyForm, setNotifyForm] = useState<NotifyLevel>('all');

  const [invites, setInvites] = useState<Invite[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [invitesError, setInvitesError] = useState('');
  const [inviteHours, setInviteHours] = useState('72');
  const [revokeTarget, setRevokeTarget] = useState<Invite | null>(null);

  const [events, setEvents] = useState<GroupEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [eventForm, setEventForm] = useState({ title: '', date: '', time: '', location: '', minutes: '30' });
  const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState('');

  const [transferTarget, setTransferTarget] = useState<Member | null>(null);
  const [pendingTransfer, setPendingTransfer] = useState<{ id: string; toName: string } | null>(null);
  const [transferCode, setTransferCode] = useState('');

  const formatWhen = (value?: string | null): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return formatDateTime(date, lang);
  };

  const roleKey = (role?: string): string => {
    const raw = String(role || 'member').trim().toLowerCase();
    if (['owner', 'admin', 'moderator', 'member'].includes(raw)) return raw;
    return 'member';
  };

  const roleLabel = (role?: string): string => t(`groupadmin.role.${roleKey(role)}`);

  const permissionLabel = (key: string): string => t(`groupadmin.perm.${key}`);

  const activityText = (item: ActivityItem): string => {
    const actor = String(item.actor_name || '').trim() || t('groupadmin.activity.someone');
    const action = String(item.action || '').trim();
    if (action === 'role_changed') {
      const detail = String(item.detail || '').trim().toLowerCase();
      const roleDetail = ['owner', 'admin', 'moderator', 'member'].includes(detail)
        ? roleLabel(detail)
        : detail === 'permissions'
          ? t('groupadmin.role.permissions')
          : detail;
      return roleDetail
        ? t('groupadmin.activity.role_changed_detail', { actor, detail: roleDetail })
        : t('groupadmin.activity.role_changed', { actor });
    }
    const known = [
      'group_created',
      'profile_updated',
      'settings_updated',
      'member_invited',
      'invite_revoked',
      'member_joined',
      'member_left',
      'member_removed',
      'owner_transferred',
    ];
    if (known.includes(action)) return t(`groupadmin.activity.${action}`, { actor });
    return t('groupadmin.activity.unknown', { actor });
  };

  const renderState = (
    isLoading: boolean,
    error: string,
    retry: () => void,
    emptyText?: string,
  ) => {
    if (isLoading) {
      return <p role="status" className="text-sm text-ink-2">{t('groupadmin.loading')}</p>;
    }
    if (error) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <button type="button" onClick={retry} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('common.retry')}
          </button>
        </div>
      );
    }
    if (emptyText) return <p className="text-sm text-ink-3">{emptyText}</p>;
    return null;
  };

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('groupadmin.error'));
    } finally {
      setBusy('');
    }
  };

  // ---------- Loaders ----------
  const loadGroups = async (): Promise<void> => {
    setGroupsLoading(true);
    setGroupsError('');
    try {
      const data = await apiFetch<{ conversations?: GroupConversation[] }>('/api/conversations');
      const list = (Array.isArray(data.conversations) ? data.conversations : []).filter((conv) => conv.type === 'group');
      setGroups(list);
      setGroupId((current) => current || list[0]?.id || '');
    } catch {
      setGroupsError(t('groupadmin.loadError'));
    } finally {
      setGroupsLoading(false);
    }
  };

  const loadProfile = async (id: string): Promise<void> => {
    if (!id) return;
    setProfileLoading(true);
    setProfileError('');
    try {
      const data = await apiFetch<{ profile?: GroupProfile }>(`/api/groups/${encodeURIComponent(id)}/profile`);
      const next = data.profile;
      if (next) {
        setProfile(next);
        setProfileForm({
          title: next.title || '',
          description: next.description || '',
          photo: next.photo || '',
          cover: next.cover || '',
          rules: next.rules || '',
        });
        setSettingsForm({
          memberLimit: String(next.memberLimit ?? 1024),
          joinApproval: Boolean(next.joinApproval),
          inviteLinkEnabled: next.inviteLinkEnabled !== false,
        });
      }
    } catch {
      setProfileError(t('groupadmin.loadError'));
    } finally {
      setProfileLoading(false);
    }
  };

  const loadMembers = async (id: string, query: string): Promise<void> => {
    if (!id) return;
    setMembersLoading(true);
    setMembersError('');
    try {
      const q = query.trim();
      const data = await apiFetch<{ members?: Member[]; total?: number }>(
        `/api/groups/${encodeURIComponent(id)}/members${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      );
      setMembers(Array.isArray(data.members) ? data.members : []);
      setMembersTotal(Number(data.total) || 0);
    } catch {
      setMembersError(t('groupadmin.loadError'));
    } finally {
      setMembersLoading(false);
    }
  };

  const loadPermissions = async (id: string): Promise<void> => {
    if (!id) return;
    setPermLoading(true);
    setPermError('');
    try {
      const data = await apiFetch<PermissionsResponse>(`/api/groups/${encodeURIComponent(id)}/permissions`);
      setPermissions(data);
    } catch {
      setPermError(t('groupadmin.loadError'));
    } finally {
      setPermLoading(false);
    }
  };

  const loadActivity = async (id: string): Promise<void> => {
    if (!id) return;
    setActivityLoading(true);
    setActivityError('');
    try {
      const data = await apiFetch<{ activity?: ActivityItem[] }>(`/api/groups/${encodeURIComponent(id)}/activity`);
      setActivity(Array.isArray(data.activity) ? data.activity : []);
    } catch {
      setActivityError(t('groupadmin.loadError'));
    } finally {
      setActivityLoading(false);
    }
  };

  const loadPins = async (id: string): Promise<void> => {
    if (!id) return;
    setPinsLoading(true);
    setPinsError('');
    try {
      const [pinData, messageData] = await Promise.all([
        apiFetch<{ pins?: PinItem[] }>(`/api/groups/${encodeURIComponent(id)}/pins`),
        apiFetch<{ messages?: GroupMessage[] }>(`/api/groups/${encodeURIComponent(id)}/messages`),
      ]);
      const pinList = Array.isArray(pinData.pins) ? pinData.pins : [];
      setPins(pinList);
      const messageList = Array.isArray(messageData.messages) ? messageData.messages : [];
      setRecentMessages(messageList.filter((msg) => !msg.pinned));
      setPinMessageId((current) => messageList.some((msg) => !msg.pinned && msg.id === current) ? current : (messageList.find((msg) => !msg.pinned)?.id || ''));
    } catch {
      setPinsError(t('groupadmin.loadError'));
    } finally {
      setPinsLoading(false);
    }
  };

  const loadAnnouncements = async (id: string): Promise<void> => {
    if (!id) return;
    setAnnLoading(true);
    setAnnError('');
    try {
      const data = await apiFetch<{ announcements?: Announcement[] }>(`/api/groups/${encodeURIComponent(id)}/announcements`);
      setAnnouncements(Array.isArray(data.announcements) ? data.announcements : []);
    } catch {
      setAnnError(t('groupadmin.loadError'));
    } finally {
      setAnnLoading(false);
    }
  };

  const loadGallery = async (id: string): Promise<void> => {
    if (!id) return;
    setGalleryLoading(true);
    setGalleryError('');
    try {
      const data = await apiFetch<{ gallery?: { photos?: GalleryItem[]; videos?: GalleryItem[]; files?: GalleryItem[] } }>(
        `/api/groups/${encodeURIComponent(id)}/gallery`,
      );
      setGallery(data.gallery || {});
    } catch {
      setGalleryError(t('groupadmin.loadError'));
    } finally {
      setGalleryLoading(false);
    }
  };

  const loadUnread = async (id: string): Promise<void> => {
    if (!id) return;
    setUnreadLoading(true);
    setUnreadError('');
    try {
      const data = await apiFetch<{ unread?: number }>(`/api/groups/${encodeURIComponent(id)}/unread`);
      setUnread(Number(data.unread) || 0);
    } catch {
      setUnreadError(t('groupadmin.loadError'));
    } finally {
      setUnreadLoading(false);
    }
  };

  const loadNotify = async (id: string): Promise<void> => {
    if (!id) return;
    setNotifyLoading(true);
    setNotifyError('');
    try {
      const data = await apiFetch<{ level?: NotifyLevel }>(`/api/groups/${encodeURIComponent(id)}/notifications`);
      const level: NotifyLevel = data.level === 'mentions' || data.level === 'none' ? data.level : 'all';
      setNotifyLevel(level);
      setNotifyForm(level);
    } catch {
      setNotifyError(t('groupadmin.loadError'));
    } finally {
      setNotifyLoading(false);
    }
  };

  const loadInvites = async (id: string): Promise<void> => {
    if (!id) return;
    setInvitesLoading(true);
    setInvitesError('');
    try {
      const data = await apiFetch<{ invites?: Invite[] }>(`/api/groups/${encodeURIComponent(id)}/invites`);
      setInvites(Array.isArray(data.invites) ? data.invites : []);
    } catch {
      setInvitesError(t('groupadmin.loadError'));
    } finally {
      setInvitesLoading(false);
    }
  };

  const loadEvents = async (id: string): Promise<void> => {
    if (!id) return;
    setEventsLoading(true);
    setEventsError('');
    try {
      const data = await apiFetch<{ events?: GroupEvent[] }>(`/api/groups/${encodeURIComponent(id)}/events`);
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch {
      setEventsError(t('groupadmin.loadError'));
    } finally {
      setEventsLoading(false);
    }
  };

  const loadCalendar = async (id: string): Promise<void> => {
    if (!id) return;
    setCalendarLoading(true);
    setCalendarError('');
    try {
      const data = await apiFetch<{ calendar?: CalendarEntry[] }>(`/api/groups/${encodeURIComponent(id)}/calendar`);
      setCalendar(Array.isArray(data.calendar) ? data.calendar : []);
    } catch {
      setCalendarError(t('groupadmin.loadError'));
    } finally {
      setCalendarLoading(false);
    }
  };

  const runGroupSearch = async (id: string, text?: string): Promise<void> => {
    if (!id) return;
    const q = (text ?? groupSearchQuery).trim();
    if (!q) {
      setActionError(t('groupadmin.extras.search.needQuery'));
      return;
    }
    setGroupSearchQuery(q);
    setNotice('');
    setActionError('');
    setGroupSearchLoading(true);
    setGroupSearchError('');
    setGroupSearchDone(true);
    try {
      const data = await apiFetch<{ results?: GroupMessage[] }>(
        `/api/groups/${encodeURIComponent(id)}/search?q=${encodeURIComponent(q)}`,
      );
      setGroupSearchResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setGroupSearchError(t('groupadmin.loadError'));
    } finally {
      setGroupSearchLoading(false);
    }
  };

  const loadExtras = (id: string): void => {
    void loadPins(id);
    void loadAnnouncements(id);
    void loadGallery(id);
    void loadUnread(id);
    void loadNotify(id);
    void loadInvites(id);
    void loadEvents(id);
    void loadCalendar(id);
  };

  useEffect(() => {
    void loadGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!groupId) return;
    void loadProfile(groupId);
    void loadMembers(groupId, '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  useEffect(() => {
    if (!groupId) return;
    if (tab === 'permissions') void loadPermissions(groupId);
    else if (tab === 'profile') void loadActivity(groupId);
    else if (tab === 'extras') loadExtras(groupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, tab]);

  const refreshCurrentTab = async (): Promise<void> => {
    setNotice('');
    setActionError('');
    if (!groupId) {
      await loadGroups();
      return;
    }
    if (tab === 'members') await Promise.all([loadProfile(groupId), loadMembers(groupId, memberQuery)]);
    else if (tab === 'permissions') await Promise.all([loadPermissions(groupId), loadMembers(groupId, '')]);
    else if (tab === 'profile') await Promise.all([loadProfile(groupId), loadActivity(groupId)]);
    else loadExtras(groupId);
  };

  const selectGroup = (nextId: string): void => {
    setGroupId(nextId);
    setNotice('');
    setActionError('');
    setProfile(null);
    setProfileError('');
    setMembers([]);
    setMembersTotal(0);
    setMembersError('');
    setMemberQuery('');
    setUnread(0);
    setNotifyLevel('all');
    setNotifyForm('all');
    setInviteHours('72');
    setPermissions(null);
    setPermUserId('');
    setPermModes({});
    setPermResult(null);
    setActivity([]);
    setPins([]);
    setRecentMessages([]);
    setPinMessageId('');
    setAnnouncements([]);
    setAnnText('');
    setGroupSearchQuery('');
    setGroupSearchResults([]);
    setGroupSearchDone(false);
    setGallery({});
    setVideoForm({ url: '', caption: '', quality: 'medium' });
    setInvites([]);
    setEvents([]);
    setCalendar([]);
    setEventForm({ title: '', date: '', time: '', location: '', minutes: '30' });
    setTransferTarget(null);
    setPendingTransfer(null);
    setTransferCode('');
    setRemoveMemberTarget(null);
    setUnpinTarget(null);
    setRevokeTarget(null);
  };

  // ---------- Member actions ----------
  const removeMember = async (member: Member): Promise<void> => {
    if (!groupId) return;
    setRemoveMemberTarget(null);
    await runAction(`remove-${member.user_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(member.user_id)}/remove`, {
        method: 'POST',
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.removed'));
    });
  };

  const changeRole = async (member: Member, role: string): Promise<void> => {
    if (!groupId) return;
    await runAction(`role-${member.user_id}-${role}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(member.user_id)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.roleChanged'));
    });
  };

  const assignAdmin = async (member: Member): Promise<void> => {
    if (!groupId) return;
    await runAction(`admin-${member.user_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/admins`, {
        method: 'POST',
        body: JSON.stringify({ userId: member.user_id }),
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.roleChanged'));
    });
  };

  const demoteAdmin = async (member: Member): Promise<void> => {
    if (!groupId) return;
    await runAction(`demote-admin-${member.user_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/admins/${encodeURIComponent(member.user_id)}`, {
        method: 'DELETE',
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.roleChanged'));
    });
  };

  const assignModerator = async (member: Member): Promise<void> => {
    if (!groupId) return;
    await runAction(`mod-${member.user_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/moderators`, {
        method: 'POST',
        body: JSON.stringify({ userId: member.user_id }),
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.roleChanged'));
    });
  };

  const demoteModerator = async (member: Member): Promise<void> => {
    if (!groupId) return;
    await runAction(`demote-mod-${member.user_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/moderators/${encodeURIComponent(member.user_id)}`, {
        method: 'DELETE',
      });
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.members.roleChanged'));
    });
  };

  // ---------- Permission actions ----------
  const saveMemberPermissions = async (): Promise<void> => {
    if (!groupId || !permUserId) {
      setActionError(t('groupadmin.permissions.chooseMember'));
      return;
    }
    const allow = GROUP_PERMISSIONS.filter((key) => permModes[key] === 'allow');
    const deny = GROUP_PERMISSIONS.filter((key) => permModes[key] === 'deny');
    await runAction('perm-save', async () => {
      const data = await apiFetch<{ permissions?: string[] }>(
        `/api/groups/${encodeURIComponent(groupId)}/permissions/${encodeURIComponent(permUserId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ allow, deny }),
        },
      );
      setPermResult(Array.isArray(data.permissions) ? data.permissions : []);
      setNotice(t('groupadmin.permissions.saved'));
    });
  };

  const uploadGroupImage = async (field: 'photo' | 'cover', file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = await apiFetch<{ attachment: { download_url: string } }>('/api/attachments/upload', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, mimeType: file.type || 'image/jpeg', base64Data: String(reader.result || '') }),
        });
        if (data.attachment?.download_url) {
          setProfileForm((prev) => ({ ...prev, [field]: data.attachment.download_url }));
        }
      } catch (err) {
        setActionError((err as Error).message);
      }
    };
    reader.readAsDataURL(file);
  };

  // ---------- Profile/settings actions ----------
  const saveProfile = async (): Promise<void> => {
    if (!groupId) return;
    if (!profileForm.title.trim()) {
      setActionError(t('groupadmin.profile.needName'));
      return;
    }
    await runAction('profile-save', async () => {
      const data = await apiFetch<{ profile?: GroupProfile }>(`/api/groups/${encodeURIComponent(groupId)}/profile`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: profileForm.title.trim(),
          description: profileForm.description.trim(),
          photo: profileForm.photo.trim(),
          cover: profileForm.cover.trim(),
          rules: profileForm.rules.trim(),
        }),
      });
      if (data.profile) {
        const next = data.profile;
        setProfile(next);
        setProfileForm({
          title: next.title || '',
          description: next.description || '',
          photo: next.photo || '',
          cover: next.cover || '',
          rules: next.rules || '',
        });
      }
      setNotice(t('groupadmin.profile.saved'));
    });
  };

  const saveSettings = async (): Promise<void> => {
    if (!groupId) return;
    await runAction('settings-save', async () => {
      const data = await apiFetch<{ settings?: { memberLimit?: number; joinApproval?: boolean; inviteLinkEnabled?: boolean } }>(
        `/api/groups/${encodeURIComponent(groupId)}/settings`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            memberLimit: Number(settingsForm.memberLimit) || profile?.memberLimit || 1024,
            joinApproval: settingsForm.joinApproval,
            inviteLinkEnabled: settingsForm.inviteLinkEnabled,
          }),
        },
      );
      const next = data.settings;
      if (next) {
        setSettingsForm({
          memberLimit: String(next.memberLimit ?? settingsForm.memberLimit),
          joinApproval: Boolean(next.joinApproval),
          inviteLinkEnabled: next.inviteLinkEnabled !== false,
        });
        setProfile((current) => current ? {
          ...current,
          memberLimit: Number(next.memberLimit ?? current.memberLimit),
          joinApproval: Boolean(next.joinApproval),
          inviteLinkEnabled: next.inviteLinkEnabled !== false,
        } : current);
      }
      setNotice(t('groupadmin.settings.saved'));
    });
  };

  // ---------- Extras actions ----------
  const pinMessage = async (): Promise<void> => {
    if (!groupId) return;
    if (!pinMessageId) {
      setActionError(t('groupadmin.extras.pins.chooseMessage'));
      return;
    }
    await runAction('pin-add', async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/pins`, {
        method: 'POST',
        body: JSON.stringify({ messageId: pinMessageId }),
      });
      await loadPins(groupId);
      setNotice(t('groupadmin.extras.pins.pinned'));
    });
  };

  const unpinMessage = async (pin: PinItem): Promise<void> => {
    if (!groupId) return;
    setUnpinTarget(null);
    await runAction(`pin-remove-${pin.message_id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/pins/${encodeURIComponent(pin.message_id)}`, {
        method: 'DELETE',
      });
      await loadPins(groupId);
      setNotice(t('groupadmin.extras.pins.unpinned'));
    });
  };

  const postAnnouncement = async (): Promise<void> => {
    if (!groupId) return;
    if (!annText.trim()) {
      setActionError(t('groupadmin.extras.announcements.needText'));
      return;
    }
    await runAction('ann-post', async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ text: annText.trim() }),
      });
      setAnnText('');
      await loadAnnouncements(groupId);
      setNotice(t('groupadmin.extras.announcements.posted'));
    });
  };

  const shareVideo = async (): Promise<void> => {
    if (!groupId) return;
    if (!videoForm.url.trim()) {
      setActionError(t('groupadmin.extras.gallery.needVideoUrl'));
      return;
    }
    await runAction('video-share', async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/videos`, {
        method: 'POST',
        body: JSON.stringify({
          url: videoForm.url.trim(),
          caption: videoForm.caption.trim(),
          quality: videoForm.quality,
        }),
      });
      setVideoForm({ url: '', caption: '', quality: 'medium' });
      await loadGallery(groupId);
      setNotice(t('groupadmin.extras.gallery.videoShared'));
    });
  };

  const saveNotify = async (): Promise<void> => {
    if (!groupId) return;
    await runAction('notify-save', async () => {
      const data = await apiFetch<{ level?: NotifyLevel }>(`/api/groups/${encodeURIComponent(groupId)}/notifications`, {
        method: 'PATCH',
        body: JSON.stringify({ level: notifyForm }),
      });
      const level: NotifyLevel = data.level === 'mentions' || data.level === 'none' ? data.level : 'all';
      setNotifyLevel(level);
      setNotifyForm(level);
      setNotice(t('groupadmin.extras.notify.saved'));
    });
  };

  const createLinkInvite = async (): Promise<void> => {
    if (!groupId) return;
    const hours = Math.max(1, Math.min(24 * 30, Number(inviteHours) || 72));
    await runAction('invite-create', async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/invites`, {
        method: 'POST',
        body: JSON.stringify({ link: true, hours }),
      });
      await loadInvites(groupId);
      setNotice(t('groupadmin.extras.invites.created'));
    });
  };

  const revokeInvite = async (invite: Invite): Promise<void> => {
    if (!groupId) return;
    setRevokeTarget(null);
    await runAction(`invite-revoke-${invite.id}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/invites/${encodeURIComponent(invite.id)}/revoke`, {
        method: 'POST',
      });
      await loadInvites(groupId);
      setNotice(t('groupadmin.extras.invites.revokedDone'));
    });
  };

  const createEvent = async (): Promise<void> => {
    if (!groupId) return;
    if (!eventForm.title.trim()) {
      setActionError(t('groupadmin.extras.events.needTitle'));
      return;
    }
    if (!eventForm.date || !eventForm.time) {
      setActionError(t('groupadmin.extras.events.needTime'));
      return;
    }
    const when = new Date(`${eventForm.date}T${eventForm.time}`);
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      setActionError(t('groupadmin.extras.events.future'));
      return;
    }
    await runAction('event-create', async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/events`, {
        method: 'POST',
        body: JSON.stringify({
          title: eventForm.title.trim(),
          location: eventForm.location.trim(),
          startsAt: when.toISOString(),
          minutesBefore: Number(eventForm.minutes) || 30,
        }),
      });
      setEventForm({ title: '', date: '', time: '', location: '', minutes: '30' });
      await Promise.all([loadEvents(groupId), loadCalendar(groupId)]);
      setNotice(t('groupadmin.extras.events.created'));
    });
  };

  const answerEvent = async (eventId: string, state: string): Promise<void> => {
    if (!groupId) return;
    await runAction(`attendance-${eventId}-${state}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/events/${encodeURIComponent(eventId)}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ state }),
      });
      await loadEvents(groupId);
      setNotice(t('groupadmin.extras.events.answered'));
    });
  };

  const remindEvent = async (eventId: string): Promise<void> => {
    if (!groupId) return;
    await runAction(`remind-${eventId}`, async () => {
      await apiFetch(`/api/groups/${encodeURIComponent(groupId)}/events/${encodeURIComponent(eventId)}/remind`, {
        method: 'POST',
      });
      await Promise.all([loadEvents(groupId), loadCalendar(groupId)]);
      setNotice(t('groupadmin.extras.events.reminded'));
    });
  };

  const startTransfer = async (member: Member): Promise<void> => {
    if (!groupId) return;
    const toName = String(member.display_name || '').trim() || t('groupadmin.members.unnamed');
    setTransferTarget(null);
    await runAction('transfer-start', async () => {
      const data = await apiFetch<{ transfer?: { id?: string; to?: string } }>(
        `/api/groups/${encodeURIComponent(groupId)}/transfer`,
        {
          method: 'POST',
          body: JSON.stringify({ userId: member.user_id }),
        },
      );
      const transferId = String(data.transfer?.id || '');
      if (!transferId) throw new Error('missing transfer');
      setPendingTransfer({ id: transferId, toName });
      setTransferCode('');
    });
  };

  const verifyTransfer = async (): Promise<void> => {
    if (!groupId || !pendingTransfer) return;
    if (!transferCode.trim()) {
      setActionError(t('groupadmin.extras.transfer.needCode'));
      return;
    }
    await runAction('transfer-verify', async () => {
      await apiFetch(
        `/api/groups/${encodeURIComponent(groupId)}/transfer/${encodeURIComponent(pendingTransfer.id)}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({ code: transferCode.trim() }),
        },
      );
      setPendingTransfer(null);
      setTransferCode('');
      await Promise.all([loadMembers(groupId, memberQuery), loadProfile(groupId)]);
      setNotice(t('groupadmin.extras.transfer.done'));
    });
  };

  const selectedGroup = groups.find((group) => group.id === groupId);
  const selectedGroupName = String(selectedGroup?.title || '').trim() || t('groupadmin.group.unnamed');
  const descriptionLinks = linksIn(profileForm.description);
  const transferCandidates = members.filter((member) => roleKey(member.role) !== 'owner');
  const selectedPermMember = members.find((member) => member.user_id === permUserId);

  return (
    <div className="w-full space-y-4" data-testid="group-admin-view">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl font-bold">{t('groupadmin.title')}</h1>
          <p className="text-sm text-ink-2">{t('groupadmin.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshCurrentTab()}
          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
        >
          {t('groupadmin.refresh')}
        </button>
      </div>

      {notice && (
        <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {actionError && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {actionError}
        </div>
      )}

      {/* Group picker */}
      <section className="card p-4 sm:p-5 space-y-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium">{t('groupadmin.groupPicker')}</span>
          {renderState(groupsLoading, groupsError, () => void loadGroups())}
          {!groupsLoading && !groupsError && groups.length === 0 && (
            <p className="text-sm text-ink-3">{t('groupadmin.noGroups')}</p>
          )}
          {!groupsLoading && !groupsError && groups.length > 0 && (
            <select
              className="input min-h-[48px] w-full text-base"
              value={groupId}
              onChange={(e) => selectGroup(e.target.value)}
              aria-label={t('groupadmin.groupPicker')}
            >
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {String(group.title || '').trim() || t('groupadmin.group.unnamed')}
                </option>
              ))}
            </select>
          )}
        </label>
      </section>

      {groupId && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['members', 'permissions', 'profile', 'extras'] as Tab[]).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setTab(name)}
                className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold ${tab === name ? 'btn btn-primary' : 'btn btn-secondary'}`}
              >
                {t(`groupadmin.tab.${name}`)}
              </button>
            ))}
          </div>

          {/* MEMBERS TAB */}
          {tab === 'members' && (
            <>
              <section className="card p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold">{t('groupadmin.members.title')}</h2>
                    <p className="text-xs text-ink-2">{t('groupadmin.members.desc')}</p>
                  </div>
                  {profile && (
                    <span className="text-[11px] shrink-0 px-2 py-1 rounded-full border border-line text-ink-2">
                      {t('groupadmin.members.limit', {
                        count: membersTotal || members.length,
                        limit: Number(profile.memberLimit) || 0,
                      })}
                    </span>
                  )}
                </div>
                {profileError && (
                  <div role="alert" className="text-xs text-amber-700 dark:text-amber-300">
                    {t('groupadmin.members.limitError')}
                    <button type="button" onClick={() => void loadProfile(groupId)} className="underline ml-1 min-h-[44px]">
                      {t('common.retry')}
                    </button>
                  </div>
                )}
                <form
                  className="flex flex-col sm:flex-row gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadMembers(groupId, memberQuery);
                  }}
                >
                  <input
                    type="search"
                    className="input min-h-[48px] flex-1 text-base"
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder={t('groupadmin.members.searchPlaceholder')}
                    aria-label={t('groupadmin.members.searchPlaceholder')}
                  />
                  <button type="submit" disabled={membersLoading} className="btn btn-primary min-h-[48px] px-4 text-sm">
                    {membersLoading ? t('groupadmin.loading') : t('common.search')}
                  </button>
                </form>
                {renderState(membersLoading, membersError, () => void loadMembers(groupId, memberQuery), !membersLoading && !membersError && members.length === 0 ? t('groupadmin.members.empty') : undefined)}
                {!membersLoading && !membersError && members.length > 0 && (
                  <ul className="space-y-2">
                    {members.map((member) => {
                      const role = roleKey(member.role);
                      const name = String(member.display_name || '').trim() || t('groupadmin.members.unnamed');
                      const joined = formatWhen(member.joined_at);
                      return (
                        <li key={member.user_id} className="rounded-xl border border-line p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold break-words">{name}</div>
                              {joined && <div className="text-[11px] text-ink-3">{t('groupadmin.members.joined', { time: joined })}</div>}
                            </div>
                            <span className="text-[11px] shrink-0 px-2 py-1 rounded-full border border-line">{roleLabel(role)}</span>
                          </div>
                          {role !== 'owner' && (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                {role === 'member' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void assignAdmin(member)}
                                      disabled={busy === `admin-${member.user_id}`}
                                      className="btn btn-secondary min-h-[44px] text-xs"
                                    >
                                      {t('groupadmin.members.makeAdmin')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void assignModerator(member)}
                                      disabled={busy === `mod-${member.user_id}`}
                                      className="btn btn-secondary min-h-[44px] text-xs"
                                    >
                                      {t('groupadmin.members.makeModerator')}
                                    </button>
                                  </>
                                )}
                                {role === 'admin' && (
                                  <button
                                    type="button"
                                    onClick={() => void demoteAdmin(member)}
                                    disabled={busy === `demote-admin-${member.user_id}`}
                                    className="btn btn-secondary min-h-[44px] col-span-2 text-xs"
                                  >
                                    {t('groupadmin.members.demoteAdmin')}
                                  </button>
                                )}
                                {role === 'moderator' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void assignAdmin(member)}
                                      disabled={busy === `admin-${member.user_id}`}
                                      className="btn btn-secondary min-h-[44px] text-xs"
                                    >
                                      {t('groupadmin.members.makeAdmin')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void demoteModerator(member)}
                                      disabled={busy === `demote-mod-${member.user_id}`}
                                      className="btn btn-secondary min-h-[44px] text-xs"
                                    >
                                      {t('groupadmin.members.demoteModerator')}
                                    </button>
                                  </>
                                )}
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <label className="flex-1 space-y-1">
                                  <span className="text-[11px] text-ink-3">{t('groupadmin.members.changeRole')}</span>
                                  <select
                                    className="input min-h-[44px] w-full text-sm"
                                    value={role}
                                    onChange={(e) => {
                                      if (e.target.value) void changeRole(member, e.target.value);
                                    }}
                                    aria-label={t('groupadmin.members.changeRole')}
                                  >
                                    {ROLE_OPTIONS.map((option) => (
                                      <option key={option} value={option}>{roleLabel(option)}</option>
                                    ))}
                                  </select>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setRemoveMemberTarget(member)}
                                  className="btn btn-secondary min-h-[44px] px-3 text-xs sm:self-end"
                                >
                                  {t('groupadmin.members.remove')}
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* PERMISSIONS TAB */}
          {tab === 'permissions' && (
            <>
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.permissions.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.permissions.desc')}</p>
                </div>
                {renderState(permLoading, permError, () => void loadPermissions(groupId))}
                {!permLoading && !permError && permissions && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-line p-3 space-y-1">
                      <div className="text-xs text-ink-3">{t('groupadmin.permissions.yourRole')}</div>
                      <div className="text-sm font-semibold">{roleLabel(permissions.role)}</div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {(permissions.permissions || []).map((key) => (
                          <span key={key} className="text-[11px] px-2 py-1 rounded-full border border-line">
                            {permissionLabel(key)}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold">{t('groupadmin.permissions.rolesTitle')}</h3>
                      {(permissions.roles || []).map((role) => (
                        <div key={role.name} className="rounded-xl border border-line p-3 space-y-1">
                          <div className="text-xs font-semibold">{roleLabel(role.name)}</div>
                          <div className="flex flex-wrap gap-1">
                            {(role.permissions || []).map((key) => (
                              <span key={key} className="text-[11px] px-2 py-1 rounded-full border border-line">
                                {permissionLabel(key)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-ink-3">{t('groupadmin.permissions.note')}</p>
                  </div>
                )}
              </section>

              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.permissions.memberTitle')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.permissions.memberDesc')}</p>
                </div>
                {renderState(membersLoading, membersError, () => void loadMembers(groupId, ''))}
                {!membersLoading && !membersError && members.length === 0 && (
                  <p className="text-sm text-ink-3">{t('groupadmin.members.empty')}</p>
                )}
                {!membersLoading && !membersError && members.length > 0 && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.permissions.chooseMember')}</span>
                      <select
                        className="input min-h-[48px] w-full text-base"
                        value={permUserId}
                        onChange={(e) => {
                          setPermUserId(e.target.value);
                          setPermModes({});
                          setPermResult(null);
                        }}
                      >
                        <option value="">{t('groupadmin.permissions.chooseMemberPlaceholder')}</option>
                        {members.filter((member) => roleKey(member.role) !== 'owner').map((member) => (
                          <option key={member.user_id} value={member.user_id}>
                            {String(member.display_name || '').trim() || t('groupadmin.members.unnamed')}
                          </option>
                        ))}
                      </select>
                    </label>
                    {permUserId && selectedPermMember && (
                      <>
                        <p className="text-xs text-ink-2">
                          {t('groupadmin.permissions.changingFor', {
                            name: String(selectedPermMember.display_name || '').trim() || t('groupadmin.members.unnamed'),
                          })}
                        </p>
                        <div className="space-y-2">
                          {GROUP_PERMISSIONS.map((key) => (
                            <label key={key} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                              <span className="text-xs font-medium break-words">{permissionLabel(key)}</span>
                              <select
                                className="input min-h-[44px] w-32 shrink-0 text-xs"
                                value={permModes[key] || 'default'}
                                onChange={(e) => setPermModes({ ...permModes, [key]: e.target.value as PermMode })}
                                aria-label={permissionLabel(key)}
                              >
                                <option value="default">{t('groupadmin.permissions.mode.default')}</option>
                                <option value="allow">{t('groupadmin.permissions.mode.allow')}</option>
                                <option value="deny">{t('groupadmin.permissions.mode.deny')}</option>
                              </select>
                            </label>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => void saveMemberPermissions()}
                          disabled={busy === 'perm-save'}
                          className="btn btn-primary min-h-[48px] w-full text-sm"
                        >
                          {busy === 'perm-save' ? t('groupadmin.saving') : t('groupadmin.permissions.save')}
                        </button>
                        {permResult && (
                          <div role="status" className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 space-y-1">
                            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                              {t('groupadmin.permissions.resultTitle')}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {permResult.map((key) => (
                                <span key={key} className="text-[11px] px-2 py-1 rounded-full border border-emerald-300 dark:border-emerald-800">
                                  {permissionLabel(key)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {/* PROFILE + SETTINGS TAB */}
          {tab === 'profile' && (
            <>
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.profile.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.profile.desc')}</p>
                </div>
                {renderState(profileLoading, profileError, () => void loadProfile(groupId), !profileLoading && !profileError && !profile ? t('groupadmin.profile.empty') : undefined)}
                {!profileLoading && !profileError && profile && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.profile.name')}</span>
                      <input
                        className="input min-h-[48px] w-full text-base"
                        value={profileForm.title}
                        maxLength={80}
                        onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })}
                        placeholder={t('groupadmin.profile.namePlaceholder')}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.profile.description')}</span>
                      <textarea
                        className="input min-h-[96px] w-full text-base"
                        value={profileForm.description}
                        maxLength={500}
                        onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                        placeholder={t('groupadmin.profile.descriptionPlaceholder')}
                      />
                    </label>
                    {descriptionLinks.length > 0 && (
                      <div className="rounded-xl border border-line p-3 space-y-1">
                        <div className="text-xs font-semibold">{t('groupadmin.profile.links')}</div>
                        {descriptionLinks.map((link) => (
                          <a
                            key={link}
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-xs accent-text underline break-all"
                          >
                            {link}
                          </a>
                        ))}
                      </div>
                    )}
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.profile.photo')}</span>
                      <input
                        className="input min-h-[48px] w-full text-base"
                        value={profileForm.photo}
                        maxLength={600}
                        onChange={(e) => setProfileForm({ ...profileForm, photo: e.target.value })}
                        placeholder={t('groupadmin.profile.photoPlaceholder')}
                      />
                      <input type="file" accept="image/*" className="hidden" id="group-photo-upload" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadGroupImage('photo', f); }} />
                      <label htmlFor="group-photo-upload" className="btn btn-soft text-xs cursor-pointer">{t('groupadmin.profile.uploadPhoto')}</label>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.profile.cover')}</span>
                      <input
                        className="input min-h-[48px] w-full text-base"
                        value={profileForm.cover}
                        maxLength={600}
                        onChange={(e) => setProfileForm({ ...profileForm, cover: e.target.value })}
                        placeholder={t('groupadmin.profile.coverPlaceholder')}
                      />
                      <input type="file" accept="image/*" className="hidden" id="group-cover-upload" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadGroupImage('cover', f); }} />
                      <label htmlFor="group-cover-upload" className="btn btn-soft text-xs cursor-pointer">{t('groupadmin.profile.uploadCover')}</label>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.profile.rules')}</span>
                      <textarea
                        className="input min-h-[96px] w-full text-base"
                        value={profileForm.rules}
                        maxLength={1000}
                        onChange={(e) => setProfileForm({ ...profileForm, rules: e.target.value })}
                        placeholder={t('groupadmin.profile.rulesPlaceholder')}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveProfile()}
                      disabled={busy === 'profile-save'}
                      className="btn btn-primary min-h-[48px] w-full text-sm"
                    >
                      {busy === 'profile-save' ? t('groupadmin.saving') : t('groupadmin.profile.save')}
                    </button>
                  </div>
                )}
              </section>

              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.settings.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.settings.desc')}</p>
                </div>
                {renderState(profileLoading, profileError, () => void loadProfile(groupId), !profileLoading && !profileError && !profile ? t('groupadmin.settings.empty') : undefined)}
                {!profileLoading && !profileError && profile && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.settings.memberLimit')}</span>
                      <input
                        className="input min-h-[48px] w-full text-base"
                        inputMode="numeric"
                        value={settingsForm.memberLimit}
                        onChange={(e) => setSettingsForm({ ...settingsForm, memberLimit: e.target.value })}
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
                      <span className="text-sm font-medium">{t('groupadmin.settings.joinApproval')}</span>
                      <input
                        type="checkbox"
                        className="w-5 h-5 shrink-0"
                        checked={settingsForm.joinApproval}
                        onChange={(e) => setSettingsForm({ ...settingsForm, joinApproval: e.target.checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
                      <span className="text-sm font-medium">{t('groupadmin.settings.inviteLinks')}</span>
                      <input
                        type="checkbox"
                        className="w-5 h-5 shrink-0"
                        checked={settingsForm.inviteLinkEnabled}
                        onChange={(e) => setSettingsForm({ ...settingsForm, inviteLinkEnabled: e.target.checked })}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveSettings()}
                      disabled={busy === 'settings-save'}
                      className="btn btn-primary min-h-[48px] w-full text-sm"
                    >
                      {busy === 'settings-save' ? t('groupadmin.saving') : t('groupadmin.settings.save')}
                    </button>
                    <p className="text-xs text-ink-3">{t('groupadmin.settings.note')}</p>
                  </div>
                )}
              </section>

              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.activity.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.activity.desc')}</p>
                </div>
                {renderState(activityLoading, activityError, () => void loadActivity(groupId), !activityLoading && !activityError && activity.length === 0 ? t('groupadmin.activity.empty') : undefined)}
                {!activityLoading && !activityError && activity.length > 0 && (
                  <ul className="space-y-2">
                    {activity.map((item) => {
                      const when = formatWhen(item.created_at);
                      return (
                        <li key={item.id || `${item.action || ''}-${item.created_at || ''}`} className="rounded-xl border border-line p-3 space-y-1">
                          <div className="text-sm break-words">{activityText(item)}</div>
                          {when && <div className="text-[11px] text-ink-3">{when}</div>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* EXTRAS TAB */}
          {tab === 'extras' && (
            <>
              {/* Pinned messages */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.pins.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.pins.desc')}</p>
                </div>
                {renderState(pinsLoading, pinsError, () => void loadPins(groupId), !pinsLoading && !pinsError && pins.length === 0 ? t('groupadmin.extras.pins.empty') : undefined)}
                {!pinsLoading && !pinsError && pins.length > 0 && (
                  <ul className="space-y-2">
                    {pins.map((pin) => (
                      <li key={pin.message_id} className="rounded-xl border border-line p-3 space-y-2">
                        <div className="text-sm break-words">{pin.body || t('groupadmin.extras.pins.noText')}</div>
                        <div className="text-[11px] text-ink-3">
                          {pin.pinned_by_name ? t('groupadmin.extras.pins.pinnedBy', { name: pin.pinned_by_name }) : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => setUnpinTarget(pin)}
                          className="btn btn-secondary min-h-[44px] w-full text-xs"
                        >
                          {t('groupadmin.extras.pins.unpin')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!pinsLoading && !pinsError && recentMessages.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-line">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.extras.pins.pickMessage')}</span>
                      <select
                        className="input min-h-[48px] w-full text-base"
                        value={pinMessageId}
                        onChange={(e) => setPinMessageId(e.target.value)}
                      >
                        {recentMessages.map((msg) => (
                          <option key={msg.id} value={msg.id}>
                            {(msg.body || t('groupadmin.extras.pins.noText')).slice(0, 60)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void pinMessage()}
                      disabled={busy === 'pin-add'}
                      className="btn btn-primary min-h-[48px] w-full text-sm"
                    >
                      {busy === 'pin-add' ? t('groupadmin.saving') : t('groupadmin.extras.pins.pin')}
                    </button>
                  </div>
                )}
              </section>

              {/* Announcements */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.announcements.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.announcements.desc')}</p>
                </div>
                {renderState(annLoading, annError, () => void loadAnnouncements(groupId), !annLoading && !annError && announcements.length === 0 ? t('groupadmin.extras.announcements.empty') : undefined)}
                {!annLoading && !annError && announcements.length > 0 && (
                  <ul className="space-y-2">
                    {announcements.map((item) => (
                      <li key={item.id} className="rounded-xl border border-line p-3 space-y-1">
                        <div className="text-sm break-words">{item.text}</div>
                        <div className="text-[11px] text-ink-3">
                          {item.author_name || ''}{item.author_name && item.created_at ? ' · ' : ''}{formatWhen(item.created_at)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="space-y-2 pt-2 border-t border-line">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.announcements.text')}</span>
                    <textarea
                      className="input min-h-[80px] w-full text-base"
                      value={annText}
                      maxLength={2000}
                      onChange={(e) => setAnnText(e.target.value)}
                      placeholder={t('groupadmin.extras.announcements.placeholder')}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void postAnnouncement()}
                    disabled={busy === 'ann-post'}
                    className="btn btn-primary min-h-[48px] w-full text-sm"
                  >
                    {busy === 'ann-post' ? t('groupadmin.saving') : t('groupadmin.extras.announcements.post')}
                  </button>
                </div>
              </section>

              {/* Group search */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.search.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.search.desc')}</p>
                </div>
                <form
                  className="flex flex-col sm:flex-row gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runGroupSearch(groupId);
                  }}
                >
                  <input
                    type="search"
                    className="input min-h-[48px] flex-1 text-base"
                    value={groupSearchQuery}
                    onChange={(e) => setGroupSearchQuery(e.target.value)}
                    placeholder={t('groupadmin.extras.search.placeholder')}
                    aria-label={t('groupadmin.extras.search.placeholder')}
                  />
                  <button type="submit" disabled={groupSearchLoading} className="btn btn-primary min-h-[48px] px-4 text-sm">
                    {groupSearchLoading ? t('groupadmin.loading') : t('common.search')}
                  </button>
                </form>
                {renderState(groupSearchLoading, groupSearchError, () => void runGroupSearch(groupId))}
                {!groupSearchLoading && !groupSearchError && !groupSearchDone && (
                  <p className="text-xs text-ink-3">{t('groupadmin.extras.search.prompt')}</p>
                )}
                {!groupSearchLoading && !groupSearchError && groupSearchDone && groupSearchResults.length === 0 && (
                  <p className="text-sm text-ink-3">{t('groupadmin.extras.search.empty')}</p>
                )}
                {!groupSearchLoading && !groupSearchError && groupSearchResults.length > 0 && (
                  <ul className="space-y-2">
                    {groupSearchResults.map((item) => (
                      <li key={item.id} className="rounded-xl border border-line p-3 space-y-1">
                        <div className="text-sm break-words">{item.body || t('groupadmin.extras.search.noText')}</div>
                        <div className="text-[11px] text-ink-3">{formatWhen(item.created_at)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Media gallery + share video */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.gallery.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.gallery.desc')}</p>
                </div>
                {renderState(galleryLoading, galleryError, () => void loadGallery(groupId))}
                {!galleryLoading && !galleryError && (
                  <div className="space-y-2">
                    {[
                      { key: 'photos', items: gallery.photos || [] },
                      { key: 'videos', items: gallery.videos || [] },
                      { key: 'files', items: gallery.files || [] },
                    ].map((bucket) => (
                      <div key={bucket.key} className="rounded-xl border border-line p-3 space-y-1">
                        <div className="text-xs font-semibold">
                          {t(`groupadmin.extras.gallery.${bucket.key}`)} ({bucket.items.length})
                        </div>
                        {bucket.items.length === 0 ? (
                          <div className="text-[11px] text-ink-3">{t('groupadmin.extras.gallery.bucketEmpty')}</div>
                        ) : (
                          <ul className="space-y-1">
                            {bucket.items.slice(0, 12).map((item, index) => (
                              <li key={item.id || `${bucket.key}-${index}`} className="text-xs text-ink-2 break-words">
                                {String(item.body || '').trim() || t('groupadmin.extras.gallery.noText')}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <div className="space-y-2 pt-2 border-t border-line">
                  <h3 className="text-sm font-semibold">{t('groupadmin.extras.gallery.shareTitle')}</h3>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.gallery.videoUrl')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      value={videoForm.url}
                      onChange={(e) => setVideoForm({ ...videoForm, url: e.target.value })}
                      placeholder={t('groupadmin.extras.gallery.videoUrlPlaceholder')}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.gallery.caption')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      value={videoForm.caption}
                      maxLength={300}
                      onChange={(e) => setVideoForm({ ...videoForm, caption: e.target.value })}
                      placeholder={t('groupadmin.extras.gallery.captionPlaceholder')}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.gallery.quality')}</span>
                    <select
                      className="input min-h-[48px] w-full text-base"
                      value={videoForm.quality}
                      onChange={(e) => setVideoForm({ ...videoForm, quality: e.target.value })}
                    >
                      {QUALITY_OPTIONS.map((quality) => (
                        <option key={quality} value={quality}>
                          {t(`groupadmin.quality.${quality}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => void shareVideo()}
                    disabled={busy === 'video-share'}
                    className="btn btn-primary min-h-[48px] w-full text-sm"
                  >
                    {busy === 'video-share' ? t('groupadmin.saving') : t('groupadmin.extras.gallery.share')}
                  </button>
                </div>
              </section>

              {/* Unread + notifications */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.notify.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.notify.desc')}</p>
                </div>
                <div className="rounded-xl border border-line p-3">
                  <div className="text-xs text-ink-3">{t('groupadmin.extras.unread.label')}</div>
                  {renderState(unreadLoading, unreadError, () => void loadUnread(groupId))}
                  {!unreadLoading && !unreadError && (
                    <div className="text-xl font-bold">{t('groupadmin.extras.unread.count', { count: unread })}</div>
                  )}
                </div>
                {renderState(notifyLoading, notifyError, () => void loadNotify(groupId))}
                {!notifyLoading && !notifyError && (
                  <div className="space-y-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.extras.notify.level')}</span>
                      <select
                        className="input min-h-[48px] w-full text-base"
                        value={notifyForm}
                        onChange={(e) => setNotifyForm(e.target.value as NotifyLevel)}
                      >
                        {NOTIFY_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {t(`groupadmin.extras.notify.${level}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void saveNotify()}
                      disabled={busy === 'notify-save'}
                      className="btn btn-primary min-h-[48px] w-full text-sm"
                    >
                      {busy === 'notify-save' ? t('groupadmin.saving') : t('groupadmin.extras.notify.save')}
                    </button>
                  </div>
                )}
              </section>

              {/* Invitation links */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.invites.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.invites.desc')}</p>
                </div>
                {renderState(invitesLoading, invitesError, () => void loadInvites(groupId), !invitesLoading && !invitesError && invites.length === 0 ? t('groupadmin.extras.invites.empty') : undefined)}
                {!invitesLoading && !invitesError && invites.length > 0 && (
                  <ul className="space-y-2">
                    {invites.map((invite) => {
                      const revoked = Boolean(Number(invite.revoked) === 1 || invite.revoked === true);
                      const expires = formatWhen(invite.expires_at);
                      return (
                        <li key={invite.id} className="rounded-xl border border-line p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold break-all">{invite.code || t('groupadmin.extras.invites.noCode')}</div>
                              <div className="text-[11px] text-ink-3">
                                {t(`groupadmin.extras.invites.target.${invite.target || 'link'}`)}
                                {expires ? ` · ${expires}` : ''}
                              </div>
                            </div>
                            <span className="text-[11px] shrink-0 px-2 py-1 rounded-full border border-line">
                              {revoked ? t('groupadmin.extras.invites.revoked') : t('groupadmin.extras.invites.active')}
                            </span>
                          </div>
                          {!revoked && (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(invite)}
                              className="btn btn-secondary min-h-[44px] w-full text-xs"
                            >
                              {t('groupadmin.extras.invites.revoke')}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="space-y-2 pt-2 border-t border-line">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.invites.hours')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      inputMode="numeric"
                      value={inviteHours}
                      onChange={(e) => setInviteHours(e.target.value)}
                      placeholder={t('groupadmin.extras.invites.hoursPlaceholder')}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void createLinkInvite()}
                    disabled={busy === 'invite-create'}
                    className="btn btn-primary min-h-[48px] w-full text-sm"
                  >
                    {busy === 'invite-create' ? t('groupadmin.saving') : t('groupadmin.extras.invites.createLink')}
                  </button>
                </div>
              </section>

              {/* Events + calendar */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.events.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.events.desc')}</p>
                </div>
                {renderState(eventsLoading, eventsError, () => void loadEvents(groupId), !eventsLoading && !eventsError && events.length === 0 ? t('groupadmin.extras.events.empty') : undefined)}
                {!eventsLoading && !eventsError && events.length > 0 && (
                  <ul className="space-y-2">
                    {events.map((event) => {
                      const starts = formatWhen(event.starts_at);
                      const counts = event.counts || {};
                      return (
                        <li key={event.id} className="rounded-xl border border-line p-3 space-y-2">
                          <div className="text-sm font-semibold break-words">{event.title || t('groupadmin.extras.events.untitled')}</div>
                          {(starts || event.location) && (
                            <div className="text-xs text-ink-2 break-words">
                              {starts}{starts && event.location ? ' · ' : ''}{event.location || ''}
                            </div>
                          )}
                          <div className="text-[11px] text-ink-3">
                            {t('groupadmin.extras.events.counts', {
                              going: Number(counts.going) || 0,
                              maybe: Number(counts.maybe) || 0,
                              no: Number(counts.not_going) || 0,
                            })}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {ATTENDANCE_OPTIONS.map((state) => (
                              <button
                                key={state}
                                type="button"
                                onClick={() => void answerEvent(event.id, state)}
                                disabled={busy === `attendance-${event.id}-${state}`}
                                className="btn btn-secondary min-h-[44px] px-1 text-[11px]"
                              >
                                {t(`groupadmin.attendance.${state}`)}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => void remindEvent(event.id)}
                            disabled={busy === `remind-${event.id}`}
                            className="btn btn-secondary min-h-[44px] w-full text-xs"
                          >
                            {busy === `remind-${event.id}` ? t('groupadmin.saving') : t('groupadmin.extras.events.remind')}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="space-y-2 pt-2 border-t border-line">
                  <h3 className="text-sm font-semibold">{t('groupadmin.extras.events.createTitle')}</h3>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.events.eventTitle')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      value={eventForm.title}
                      maxLength={120}
                      onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                      placeholder={t('groupadmin.extras.events.titlePlaceholder')}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.extras.events.date')}</span>
                      <input
                        type="date"
                        className="input min-h-[48px] w-full text-base"
                        value={eventForm.date}
                        onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.extras.events.time')}</span>
                      <input
                        type="time"
                        className="input min-h-[48px] w-full text-base"
                        value={eventForm.time}
                        onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.events.location')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      value={eventForm.location}
                      maxLength={200}
                      onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                      placeholder={t('groupadmin.extras.events.locationPlaceholder')}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('groupadmin.extras.events.remindBefore')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      inputMode="numeric"
                      value={eventForm.minutes}
                      onChange={(e) => setEventForm({ ...eventForm, minutes: e.target.value })}
                      placeholder="30"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void createEvent()}
                    disabled={busy === 'event-create'}
                    className="btn btn-primary min-h-[48px] w-full text-sm"
                  >
                    {busy === 'event-create' ? t('groupadmin.saving') : t('groupadmin.extras.events.create')}
                  </button>
                </div>
              </section>

              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.calendar.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.calendar.desc')}</p>
                </div>
                {renderState(calendarLoading, calendarError, () => void loadCalendar(groupId), !calendarLoading && !calendarError && calendar.length === 0 ? t('groupadmin.extras.calendar.empty') : undefined)}
                {!calendarLoading && !calendarError && calendar.length > 0 && (
                  <ul className="space-y-2">
                    {calendar.map((entry, index) => {
                      const starts = formatWhen(entry.starts_at);
                      return (
                        <li key={entry.id || `${entry.title || ''}-${index}`} className="rounded-xl border border-line p-3 space-y-1">
                          <div className="text-sm font-semibold break-words">{entry.title || t('groupadmin.extras.events.untitled')}</div>
                          {starts && <div className="text-xs text-ink-2">{starts}</div>}
                          {entry.location && <div className="text-[11px] text-ink-3 break-words">{entry.location}</div>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Ownership transfer */}
              <section className="card p-4 sm:p-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.transfer.title')}</h2>
                  <p className="text-xs text-ink-2">{t('groupadmin.extras.transfer.desc')}</p>
                </div>
                {renderState(membersLoading, membersError, () => void loadMembers(groupId, ''))}
                {!membersLoading && !membersError && transferCandidates.length === 0 && (
                  <p className="text-sm text-ink-3">{t('groupadmin.extras.transfer.noCandidates')}</p>
                )}
                {!membersLoading && !membersError && transferCandidates.length > 0 && (
                  <div className="space-y-2">
                    {transferCandidates.map((member) => (
                      <div key={member.user_id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium break-words">
                            {String(member.display_name || '').trim() || t('groupadmin.members.unnamed')}
                          </div>
                          <div className="text-[11px] text-ink-3">{roleLabel(member.role)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTransferTarget(member)}
                          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
                        >
                          {t('groupadmin.extras.transfer.choose')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {pendingTransfer && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
                    <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      {t('groupadmin.extras.transfer.verifyTitle', { name: pendingTransfer.toName })}
                    </div>
                    <p className="text-xs text-ink-2">{t('groupadmin.extras.transfer.verifyNote')}</p>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">{t('groupadmin.extras.transfer.code')}</span>
                      <input
                        className="input min-h-[48px] w-full text-base"
                        inputMode="numeric"
                        value={transferCode}
                        maxLength={12}
                        onChange={(e) => setTransferCode(e.target.value)}
                        placeholder={t('groupadmin.extras.transfer.codePlaceholder')}
                      />
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => void verifyTransfer()}
                        disabled={busy === 'transfer-verify'}
                        className="btn btn-primary min-h-[48px] flex-1 text-sm"
                      >
                        {busy === 'transfer-verify' ? t('groupadmin.saving') : t('groupadmin.extras.transfer.verify')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingTransfer(null);
                          setTransferCode('');
                        }}
                        className="btn btn-secondary min-h-[48px] flex-1 text-sm"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      {/* Remove member confirm */}
      {removeMemberTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('groupadmin.members.removeConfirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('groupadmin.members.removeConfirmTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('groupadmin.members.removeConfirmBody', {
                name: String(removeMemberTarget.display_name || '').trim() || t('groupadmin.members.unnamed'),
              })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void removeMember(removeMemberTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('groupadmin.members.removeConfirm')}
              </button>
              <button type="button" onClick={() => setRemoveMemberTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unpin confirm */}
      {unpinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('groupadmin.extras.pins.unpinConfirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.pins.unpinConfirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('groupadmin.extras.pins.unpinConfirmBody')}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => void unpinMessage(unpinTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('groupadmin.extras.pins.unpinConfirm')}
              </button>
              <button type="button" onClick={() => setUnpinTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke invite confirm */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('groupadmin.extras.invites.revokeConfirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.invites.revokeConfirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('groupadmin.extras.invites.revokeConfirmBody')}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => void revokeInvite(revokeTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('groupadmin.extras.invites.revokeConfirm')}
              </button>
              <button type="button" onClick={() => setRevokeTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer confirm */}
      {transferTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('groupadmin.extras.transfer.confirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('groupadmin.extras.transfer.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('groupadmin.extras.transfer.confirmBody', {
                group: selectedGroupName,
                name: String(transferTarget.display_name || '').trim() || t('groupadmin.members.unnamed'),
              })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void startTransfer(transferTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('groupadmin.extras.transfer.confirm')}
              </button>
              <button type="button" onClick={() => setTransferTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupAdminView;
