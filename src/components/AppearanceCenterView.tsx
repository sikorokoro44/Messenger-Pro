import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, formatDateTime } from '../i18n';

interface AppearanceSettings {
  theme: string;
  accent: string;
  font_size: string;
  font_style: string;
  density: string;
  wallpaper: string;
}

interface AppearanceResponse {
  appearance?: AppearanceSettings;
  wallpapers?: string[];
}

interface WallpapersResponse {
  wallpapers?: string[];
  current?: string;
}

interface Conversation {
  id: string;
  title?: string;
  type?: string;
}

interface AccessibilityPrefs {
  screen_reader?: boolean;
  talkback?: boolean;
  high_contrast?: boolean;
  reduced_motion?: boolean;
  keyboard_navigation?: boolean;
  large_targets?: boolean;
}

interface AccessibilityResponse {
  prefs?: AccessibilityPrefs;
  direction?: string;
}

interface NotificationItem {
  id: string;
  title?: string;
  body?: string;
  category?: string;
  is_read?: boolean;
  created_at?: string;
}

interface NotificationsResponse {
  notifications?: NotificationItem[];
}

interface HistoryResponse {
  notifications?: NotificationItem[];
  has_more?: boolean;
}

interface NotificationPrefsResponse {
  prefs?: {
    sound?: boolean;
    vibration?: boolean;
    preview?: string;
    quiet?: { enabled?: boolean; start?: string; end?: string; dnd?: boolean };
    kind?: Record<string, boolean>;
  };
  kinds?: string[];
  quiet_now?: boolean;
}

interface PushStatusResponse {
  subscribed?: boolean;
  count?: number;
}

type Tab = 'appearance' | 'accessibility' | 'notifications';

const THEME_OPTIONS = ['light', 'dark', 'system'] as const;
const FONT_SIZE_OPTIONS = ['sm', 'md', 'lg', 'xl'] as const;
const FONT_STYLE_OPTIONS = ['sans', 'serif', 'rounded', 'mono'] as const;
const DENSITY_OPTIONS = ['compact', 'comfortable', 'spacious'] as const;
const WALLPAPER_OPTIONS = ['default', 'plain', 'dots', 'waves', 'mountains', 'city', 'green', 'sunset'] as const;
const ACCENT_OPTIONS: Array<{ hex: string; key: string }> = [
  { hex: '#2563eb', key: 'blue' },
  { hex: '#16a34a', key: 'green' },
  { hex: '#7c3aed', key: 'purple' },
  { hex: '#ea580c', key: 'orange' },
  { hex: '#dc2626', key: 'red' },
  { hex: '#0d9488', key: 'teal' },
  { hex: '#db2777', key: 'pink' },
  { hex: '#475569', key: 'slate' },
];
const PREVIEW_OPTIONS = ['full', 'sender', 'hidden'] as const;

export const AppearanceCenterView: React.FC = () => {
  const t = useT();
  const { lang } = useLanguage();

  const [tab, setTab] = useState<Tab>('appearance');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Appearance
  const [appearanceLoading, setAppearanceLoading] = useState(true);
  const [appearanceError, setAppearanceError] = useState('');
  const [appForm, setAppForm] = useState<AppearanceSettings>({
    theme: 'light',
    accent: '#2563eb',
    font_size: 'md',
    font_style: 'sans',
    density: 'comfortable',
    wallpaper: 'default',
  });
  const [loadedAppearance, setLoadedAppearance] = useState(false);
  const [wallpapers, setWallpapers] = useState<string[]>([...WALLPAPER_OPTIONS]);
  const [wallpapersLoading, setWallpapersLoading] = useState(true);
  const [wallpapersError, setWallpapersError] = useState('');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState('');
  const [convChatId, setConvChatId] = useState('');
  const [convWallpaper, setConvWallpaper] = useState('');

  // Accessibility
  const [accessLoading, setAccessLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [accessLoaded, setAccessLoaded] = useState(false);
  const [accessForm, setAccessForm] = useState({
    screen_reader: false,
    talkback: false,
    high_contrast: false,
    reduced_motion: false,
    keyboard_navigation: false,
    large_targets: false,
    rtl: false,
  });

  // Notifications
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(true);
  const [notifsError, setNotifsError] = useState('');

  const [history, setHistory] = useState<NotificationItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const [unread, setUnread] = useState(0);
  const [unreadLoading, setUnreadLoading] = useState(true);
  const [unreadError, setUnreadError] = useState('');

  const [prefsLoading, setPrefsLoading] = useState(true);
  const [prefsError, setPrefsError] = useState('');
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [prefsForm, setPrefsForm] = useState({
    sound: true,
    vibration: true,
    preview: 'full',
    quietEnabled: false,
    quietStart: '22:00',
    quietEnd: '07:00',
    dnd: false,
  });
  const [kindPrefs, setKindPrefs] = useState<Record<string, boolean>>({});
  const [kindList, setKindList] = useState<string[]>([]);

  const [pushLoading, setPushLoading] = useState(true);
  const [pushError, setPushError] = useState('');
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushCount, setPushCount] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<NotificationItem | null>(null);

  const formatWhen = (value?: string | null): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return formatDateTime(date, lang);
  };

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('appcenter.error'));
    } finally {
      setBusy('');
    }
  };

  const renderState = (
    isLoading: boolean,
    error: string,
    retry: () => void,
    emptyText?: string,
  ) => {
    if (isLoading) {
      return <p role="status" className="text-sm text-ink-2">{t('appcenter.loading')}</p>;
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

  // ---------- Loaders ----------
  const loadAppearance = async (): Promise<void> => {
    setAppearanceLoading(true);
    setAppearanceError('');
    try {
      const data = await apiFetch<AppearanceResponse>('/api/appearance');
      const next = data.appearance;
      if (next) {
        const theme = (THEME_OPTIONS as readonly string[]).includes(next.theme) ? next.theme : 'system';
        setAppForm({
          theme,
          accent: next.accent || '#2563eb',
          font_size: next.font_size || 'md',
          font_style: next.font_style || 'sans',
          density: next.density || 'comfortable',
          wallpaper: next.wallpaper || 'default',
        });
      }
      if (Array.isArray(data.wallpapers) && data.wallpapers.length > 0) setWallpapers(data.wallpapers);
      setLoadedAppearance(true);
    } catch {
      setAppearanceError(t('appcenter.loadError'));
    } finally {
      setAppearanceLoading(false);
    }
  };

  const loadWallpapers = async (): Promise<void> => {
    setWallpapersLoading(true);
    setWallpapersError('');
    try {
      const data = await apiFetch<WallpapersResponse>('/api/appearance/wallpapers');
      if (Array.isArray(data.wallpapers) && data.wallpapers.length > 0) setWallpapers(data.wallpapers);
    } catch {
      setWallpapersError(t('appcenter.loadError'));
    } finally {
      setWallpapersLoading(false);
    }
  };

  const loadConversations = async (): Promise<void> => {
    setConvLoading(true);
    setConvError('');
    try {
      const data = await apiFetch<{ conversations?: Conversation[] }>('/api/conversations');
      const list = Array.isArray(data.conversations) ? data.conversations : [];
      setConversations(list);
      setConvChatId((current) => current || list[0]?.id || '');
    } catch {
      setConvError(t('appcenter.loadError'));
    } finally {
      setConvLoading(false);
    }
  };

  const loadAccessibility = async (): Promise<void> => {
    setAccessLoading(true);
    setAccessError('');
    try {
      const data = await apiFetch<AccessibilityResponse>('/api/accessibility');
      const prefs = data.prefs || {};
      setAccessForm({
        screen_reader: Boolean(prefs.screen_reader),
        talkback: Boolean(prefs.talkback),
        high_contrast: Boolean(prefs.high_contrast),
        reduced_motion: Boolean(prefs.reduced_motion),
        keyboard_navigation: Boolean(prefs.keyboard_navigation),
        large_targets: Boolean(prefs.large_targets),
        rtl: data.direction === 'rtl',
      });
      setAccessLoaded(true);
    } catch {
      setAccessError(t('appcenter.loadError'));
    } finally {
      setAccessLoading(false);
    }
  };

  const loadNotifications = async (): Promise<void> => {
    setNotifsLoading(true);
    setNotifsError('');
    try {
      const data = await apiFetch<NotificationsResponse>('/api/notifications');
      setNotifs(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      setNotifsError(t('appcenter.loadError'));
    } finally {
      setNotifsLoading(false);
    }
  };

  const loadHistory = async (): Promise<void> => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await apiFetch<HistoryResponse>('/api/notifications/history');
      setHistory(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      setHistoryError(t('appcenter.loadError'));
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadUnread = async (): Promise<void> => {
    setUnreadLoading(true);
    setUnreadError('');
    try {
      const data = await apiFetch<{ unread?: number }>('/api/notifications/unread');
      setUnread(Number(data.unread) || 0);
    } catch {
      setUnreadError(t('appcenter.loadError'));
    } finally {
      setUnreadLoading(false);
    }
  };

  const loadPrefs = async (): Promise<void> => {
    setPrefsLoading(true);
    setPrefsError('');
    try {
      const data = await apiFetch<NotificationPrefsResponse>('/api/notifications/prefs');
      const prefs = data.prefs || {};
      setPrefsForm({
        sound: prefs.sound !== false,
        vibration: prefs.vibration !== false,
        preview: prefs.preview || 'full',
        quietEnabled: Boolean(prefs.quiet?.enabled),
        quietStart: prefs.quiet?.start || '22:00',
        quietEnd: prefs.quiet?.end || '07:00',
        dnd: Boolean(prefs.quiet?.dnd),
      });
      setKindPrefs(prefs.kind || {});
      setKindList(Array.isArray(data.kinds) ? data.kinds : []);
      setPrefsLoaded(true);
    } catch {
      setPrefsError(t('appcenter.loadError'));
    } finally {
      setPrefsLoading(false);
    }
  };

  const loadPush = async (): Promise<void> => {
    setPushLoading(true);
    setPushError('');
    try {
      const data = await apiFetch<PushStatusResponse>('/api/notifications/push-status');
      setPushSubscribed(Boolean(data.subscribed));
      setPushCount(Number(data.count) || 0);
    } catch {
      setPushError(t('appcenter.loadError'));
    } finally {
      setPushLoading(false);
    }
  };

  useEffect(() => {
    void loadAppearance();
    void loadWallpapers();
    void loadConversations();
    void loadAccessibility();
    void loadNotifications();
    void loadHistory();
    void loadUnread();
    void loadPrefs();
    void loadPush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshCurrentTab = async (): Promise<void> => {
    setNotice('');
    setActionError('');
    if (tab === 'appearance') {
      await Promise.all([loadAppearance(), loadWallpapers(), loadConversations()]);
    } else if (tab === 'accessibility') {
      await loadAccessibility();
    } else {
      await Promise.all([loadNotifications(), loadHistory(), loadUnread(), loadPrefs(), loadPush()]);
    }
  };

  // ---------- Actions ----------
  const saveAppearance = async (): Promise<void> => {
    await runAction('appearance-save', async () => {
      const data = await apiFetch<AppearanceResponse>('/api/appearance', {
        method: 'PUT',
        body: JSON.stringify({
          theme: appForm.theme,
          accent: appForm.accent,
          font_size: appForm.font_size,
          font_style: appForm.font_style,
          density: appForm.density,
          wallpaper: appForm.wallpaper,
        }),
      });
      if (data.appearance) {
        const next = data.appearance;
        setAppForm({
          theme: (THEME_OPTIONS as readonly string[]).includes(next.theme) ? next.theme : appForm.theme,
          accent: next.accent || appForm.accent,
          font_size: next.font_size || appForm.font_size,
          font_style: next.font_style || appForm.font_style,
          density: next.density || appForm.density,
          wallpaper: next.wallpaper || appForm.wallpaper,
        });
      }
      setNotice(t('appcenter.appearance.saved'));
    });
  };

  const saveConversationWallpaper = async (): Promise<void> => {
    if (!convChatId) {
      setActionError(t('appcenter.appearance.chooseChat'));
      return;
    }
    await runAction('conv-wallpaper', async () => {
      await apiFetch(`/api/conversations/${encodeURIComponent(convChatId)}/wallpaper`, {
        method: 'PATCH',
        body: JSON.stringify({ wallpaper: convWallpaper }),
      });
      setNotice(t('appcenter.appearance.wallpaperSaved'));
    });
  };

  const saveAccessibility = async (): Promise<void> => {
    await runAction('access-save', async () => {
      const data = await apiFetch<AccessibilityResponse>('/api/accessibility', {
        method: 'PUT',
        body: JSON.stringify({
          screen_reader: accessForm.screen_reader,
          talkback: accessForm.talkback,
          high_contrast: accessForm.high_contrast,
          reduced_motion: accessForm.reduced_motion,
          keyboard_navigation: accessForm.keyboard_navigation,
          large_targets: accessForm.large_targets,
          direction: accessForm.rtl ? 'rtl' : '',
        }),
      });
      if (data.prefs) {
        setAccessForm({
          screen_reader: Boolean(data.prefs.screen_reader),
          talkback: Boolean(data.prefs.talkback),
          high_contrast: Boolean(data.prefs.high_contrast),
          reduced_motion: Boolean(data.prefs.reduced_motion),
          keyboard_navigation: Boolean(data.prefs.keyboard_navigation),
          large_targets: Boolean(data.prefs.large_targets),
          rtl: data.direction === 'rtl',
        });
      }
      setNotice(t('appcenter.access.saved'));
    });
  };

  const markOneRead = async (id: string): Promise<void> => {
    await runAction(`read-${id}`, async () => {
      await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
      await Promise.all([loadNotifications(), loadHistory(), loadUnread()]);
    });
  };

  const markAllRead = async (): Promise<void> => {
    await runAction('read-all', async () => {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
      await Promise.all([loadNotifications(), loadHistory(), loadUnread()]);
      setNotice(t('appcenter.notif.allRead'));
    });
  };

  const deleteNotification = async (id: string): Promise<void> => {
    setDeleteTarget(null);
    await runAction('notif-delete', async () => {
      await apiFetch(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await Promise.all([loadNotifications(), loadHistory(), loadUnread()]);
      setNotice(t('appcenter.notif.deleted'));
    });
  };

  const savePrefs = async (): Promise<void> => {
    await runAction('prefs-save', async () => {
      const data = await apiFetch<NotificationPrefsResponse>('/api/notifications/prefs', {
        method: 'PUT',
        body: JSON.stringify({
          sound: prefsForm.sound,
          vibration: prefsForm.vibration,
          preview: prefsForm.preview,
          kind: kindPrefs,
          quiet: {
            quietEnabled: prefsForm.quietEnabled,
            quiet_start: prefsForm.quietStart,
            quiet_end: prefsForm.quietEnd,
            dnd: prefsForm.dnd,
          },
        }),
      });
      const prefs = data.prefs || {};
      setPrefsForm({
        sound: prefs.sound !== false,
        vibration: prefs.vibration !== false,
        preview: prefs.preview || prefsForm.preview,
        quietEnabled: Boolean(prefs.quiet?.enabled),
        quietStart: prefs.quiet?.start || prefsForm.quietStart,
        quietEnd: prefs.quiet?.end || prefsForm.quietEnd,
        dnd: Boolean(prefs.quiet?.dnd),
      });
      if (prefs.kind) setKindPrefs(prefs.kind);
      setNotice(t('appcenter.notif.prefs.saved'));
    });
  };

  const wallpaperLabel = (name: string): string => {
    if ((WALLPAPER_OPTIONS as readonly string[]).includes(name)) {
      return t(`appcenter.appearance.wallpaper.${name}`);
    }
    return t('appcenter.appearance.wallpaper.default');
  };

  const chatName = (id?: string | null): string => {
    const conv = conversations.find((item) => item.id === id);
    const name = String(conv?.title || '').trim();
    return name || t('appcenter.chat.unnamed');
  };

  const toggleRow = (
    label: string,
    description: string,
    checked: boolean,
    onChange: (next: boolean) => void,
  ) => (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-ink-3">{description}</span>
      </span>
      <input
        type="checkbox"
        className="w-5 h-5 shrink-0"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );

  return (
    <div className="w-full space-y-4" data-testid="appearance-center-view">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl font-bold">{t('appcenter.title')}</h1>
          <p className="text-sm text-ink-2">{t('appcenter.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshCurrentTab()}
          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
        >
          {t('appcenter.refresh')}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab('appearance')}
          className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold ${tab === 'appearance' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('appcenter.tab.appearance')}
        </button>
        <button
          type="button"
          onClick={() => setTab('accessibility')}
          className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold ${tab === 'accessibility' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('appcenter.tab.accessibility')}
        </button>
        <button
          type="button"
          onClick={() => setTab('notifications')}
          className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold ${tab === 'notifications' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('appcenter.tab.notifications')}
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

      {tab === 'appearance' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('appcenter.appearance.title')}</h2>
              <p className="text-xs text-ink-2">{t('appcenter.appearance.desc')}</p>
            </div>
            {renderState(appearanceLoading, appearanceError, () => void loadAppearance(), !appearanceLoading && !appearanceError && !loadedAppearance ? t('appcenter.appearance.empty') : undefined)}
            {!appearanceLoading && !appearanceError && loadedAppearance && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-medium">{t('appcenter.appearance.theme')}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {THEME_OPTIONS.map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        onClick={() => setAppForm({ ...appForm, theme })}
                        className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold border ${appForm.theme === theme ? 'btn btn-primary' : 'btn btn-secondary'}`}
                      >
                        {t(`appcenter.appearance.theme.${theme}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium">{t('appcenter.appearance.accent')}</div>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_OPTIONS.map((accent) => (
                      <button
                        key={accent.key}
                        type="button"
                        aria-label={t(`appcenter.appearance.accent.${accent.key}`)}
                        title={t(`appcenter.appearance.accent.${accent.key}`)}
                        onClick={() => setAppForm({ ...appForm, accent: accent.hex })}
                        className={`w-11 h-11 rounded-full border-2 ${appForm.accent.toLowerCase() === accent.hex ? 'border-transparent ring-2 ring-[var(--accent-color)] ring-offset-2 ring-offset-[var(--surface)]' : 'border-line'}`}
                        style={{ backgroundColor: accent.hex }}
                      />
                    ))}
                  </div>
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                    <span className="text-xs font-medium">{t('appcenter.appearance.customAccent')}</span>
                    <input
                      type="color"
                      className="h-11 w-16 rounded-lg border border-line bg-transparent"
                      value={appForm.accent}
                      onChange={(e) => setAppForm({ ...appForm, accent: e.target.value })}
                      aria-label={t('appcenter.appearance.customAccent')}
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium">{t('appcenter.appearance.wallpaper')}</div>
                  {renderState(wallpapersLoading, wallpapersError, () => void loadWallpapers())}
                  {!wallpapersLoading && !wallpapersError && (
                    <div className="grid grid-cols-2 gap-2">
                      {wallpapers.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setAppForm({ ...appForm, wallpaper: name })}
                          className={`min-h-[48px] rounded-xl px-3 text-xs font-semibold border ${appForm.wallpaper === name ? 'btn btn-primary' : 'btn btn-secondary'}`}
                        >
                          {wallpaperLabel(name)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.appearance.fontSize')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={appForm.font_size}
                    onChange={(e) => setAppForm({ ...appForm, font_size: e.target.value })}
                  >
                    {FONT_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>{t(`appcenter.appearance.fontSize.${size}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.appearance.fontStyle')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={appForm.font_style}
                    onChange={(e) => setAppForm({ ...appForm, font_style: e.target.value })}
                  >
                    {FONT_STYLE_OPTIONS.map((style) => (
                      <option key={style} value={style}>{t(`appcenter.appearance.fontStyle.${style}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.appearance.density')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={appForm.density}
                    onChange={(e) => setAppForm({ ...appForm, density: e.target.value })}
                  >
                    {DENSITY_OPTIONS.map((density) => (
                      <option key={density} value={density}>{t(`appcenter.appearance.density.${density}`)}</option>
                    ))}
                  </select>
                </label>

                <div className="space-y-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('Base colour')}</span>
                    <input type="color" value={appForm.accent} onChange={(e) => setAppForm({ ...appForm, accent: e.target.value })} className="w-full h-10" />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('Accent colour')}</span>
                    <input type="color" value={appForm.accent} onChange={(e) => setAppForm({ ...appForm, accent: e.target.value })} className="w-full h-10" />
                  </label>
                  <div className="h-12 rounded-xl" style={{ background: appForm.accent }} />
                </div>
                <button
                  type="button"
                  onClick={() => void saveAppearance()}
                  disabled={busy === 'appearance-save'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'appearance-save' ? t('appcenter.saving') : t('appcenter.appearance.save')}
                </button>
              </div>
            )}
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('appcenter.appearance.chatWallpaperTitle')}</h2>
              <p className="text-xs text-ink-2">{t('appcenter.appearance.chatWallpaperDesc')}</p>
            </div>
            {renderState(convLoading, convError, () => void loadConversations())}
            {!convLoading && !convError && conversations.length === 0 && (
              <p className="text-sm text-ink-3">{t('appcenter.noChats')}</p>
            )}
            {!convLoading && !convError && conversations.length > 0 && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.appearance.chat')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={convChatId}
                    onChange={(e) => setConvChatId(e.target.value)}
                    aria-label={t('appcenter.chatPicker')}
                  >
                    {conversations.map((conv) => (
                      <option key={conv.id} value={conv.id}>{chatName(conv.id)}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.appearance.chatWallpaper')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={convWallpaper}
                    onChange={(e) => setConvWallpaper(e.target.value)}
                  >
                    <option value="">{t('appcenter.appearance.useGlobalWallpaper')}</option>
                    {wallpapers.map((name) => (
                      <option key={name} value={name}>{wallpaperLabel(name)}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => void saveConversationWallpaper()}
                  disabled={busy === 'conv-wallpaper'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'conv-wallpaper' ? t('appcenter.saving') : t('appcenter.appearance.saveWallpaper')}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {tab === 'accessibility' && (
        <section className="card p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold">{t('appcenter.access.title')}</h2>
            <p className="text-xs text-ink-2">{t('appcenter.access.desc')}</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
            {t('appcenter.access.talkbackNote')}
          </div>
          {renderState(accessLoading, accessError, () => void loadAccessibility(), !accessLoading && !accessError && !accessLoaded ? t('appcenter.access.empty') : undefined)}
          {!accessLoading && !accessError && accessLoaded && (
            <div className="space-y-2">
              {toggleRow(
                t('appcenter.access.screenReader'),
                t('appcenter.access.screenReaderDesc'),
                accessForm.screen_reader,
                (next) => setAccessForm({ ...accessForm, screen_reader: next }),
              )}
              {toggleRow(
                t('appcenter.access.talkback'),
                t('appcenter.access.talkbackDesc'),
                accessForm.talkback,
                (next) => setAccessForm({ ...accessForm, talkback: next }),
              )}
              {toggleRow(
                t('appcenter.access.highContrast'),
                t('appcenter.access.highContrastDesc'),
                accessForm.high_contrast,
                (next) => setAccessForm({ ...accessForm, high_contrast: next }),
              )}
              {toggleRow(
                t('appcenter.access.reducedMotion'),
                t('appcenter.access.reducedMotionDesc'),
                accessForm.reduced_motion,
                (next) => setAccessForm({ ...accessForm, reduced_motion: next }),
              )}
              {toggleRow(
                t('appcenter.access.keyboardNavigation'),
                t('appcenter.access.keyboardNavigationDesc'),
                accessForm.keyboard_navigation,
                (next) => setAccessForm({ ...accessForm, keyboard_navigation: next }),
              )}
              {toggleRow(
                t('appcenter.access.largeTargets'),
                t('appcenter.access.largeTargetsDesc'),
                accessForm.large_targets,
                (next) => setAccessForm({ ...accessForm, large_targets: next }),
              )}
              {toggleRow(
                t('appcenter.access.rtl'),
                t('appcenter.access.rtlDesc'),
                accessForm.rtl,
                (next) => setAccessForm({ ...accessForm, rtl: next }),
              )}
              <button
                type="button"
                onClick={() => void saveAccessibility()}
                disabled={busy === 'access-save'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'access-save' ? t('appcenter.saving') : t('appcenter.access.save')}
              </button>
            </div>
          )}
        </section>
      )}

      {tab === 'notifications' && (
        <>
          {/* Push status */}
          <section className="card p-4 sm:p-5 space-y-2">
            <h2 className="font-display text-lg font-bold">{t('appcenter.notif.pushTitle')}</h2>
            {renderState(pushLoading, pushError, () => void loadPush())}
            {!pushLoading && !pushError && (
              <p className={`text-sm ${pushSubscribed ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink-2'}`}>
                {pushSubscribed
                  ? t('appcenter.notif.pushOn', { count: pushCount })
                  : t('appcenter.notif.pushOff')}
              </p>
            )}
          </section>

          {/* Notification list */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold">{t('appcenter.notif.listTitle')}</h2>
                <p className="text-xs text-ink-2">{t('appcenter.notif.listDesc')}</p>
              </div>
              <div className="shrink-0 text-right">
                {unreadLoading ? (
                  <span className="text-xs text-ink-3">{t('appcenter.loading')}</span>
                ) : unreadError ? (
                  <button type="button" onClick={() => void loadUnread()} className="text-xs underline accent-text min-h-[44px]">
                    {t('common.retry')}
                  </button>
                ) : (
                  <span className="inline-flex items-center min-h-[32px] px-3 rounded-full accent-bg text-white text-xs font-semibold">
                    {t('appcenter.notif.unreadCount', { count: unread })}
                  </span>
                )}
              </div>
            </div>
            {renderState(notifsLoading, notifsError, () => void loadNotifications(), !notifsLoading && !notifsError && notifs.length === 0 ? t('appcenter.notif.empty') : undefined)}
            {!notifsLoading && !notifsError && notifs.length > 0 && (
              <ul className="space-y-2">
                {notifs.map((item) => {
                  const when = formatWhen(item.created_at);
                  const unreadItem = !item.is_read;
                  return (
                    <li
                      key={item.id}
                      className={`rounded-xl border p-3 space-y-2 ${unreadItem ? 'border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20' : 'border-line'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold break-words">{item.title || t('appcenter.notif.untitled')}</div>
                          {item.body && <div className="text-xs text-ink-2 break-words mt-0.5">{item.body}</div>}
                        </div>
                        {unreadItem && (
                          <span className="text-[11px] shrink-0 px-2 py-1 rounded-full accent-bg text-white font-semibold">
                            {t('appcenter.notif.new')}
                          </span>
                        )}
                      </div>
                      {when && <div className="text-[11px] text-ink-3">{when}</div>}
                      <div className="flex flex-col sm:flex-row gap-2">
                        {unreadItem && (
                          <button
                            type="button"
                            onClick={() => void markOneRead(item.id)}
                            disabled={busy === `read-${item.id}`}
                            className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                          >
                            {busy === `read-${item.id}` ? t('appcenter.saving') : t('appcenter.notif.markRead')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                        >
                          {t('appcenter.notif.delete')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={busy === 'read-all' || (!unreadLoading && !unreadError && unread === 0)}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'read-all' ? t('appcenter.saving') : t('appcenter.notif.markAllRead')}
            </button>
          </section>

          {/* History */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('appcenter.notif.historyTitle')}</h2>
              <p className="text-xs text-ink-2">{t('appcenter.notif.historyDesc')}</p>
            </div>
            {renderState(historyLoading, historyError, () => void loadHistory(), !historyLoading && !historyError && history.length === 0 ? t('appcenter.notif.historyEmpty') : undefined)}
            {!historyLoading && !historyError && history.length > 0 && (
              <ul className="space-y-2">
                {history.map((item) => {
                  const when = formatWhen(item.created_at);
                  return (
                    <li key={item.id} className="rounded-xl border border-line p-3 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium break-words">{item.title || t('appcenter.notif.untitled')}</span>
                        <span className="text-[11px] text-ink-3 shrink-0">
                          {item.is_read ? t('appcenter.notif.read') : t('appcenter.notif.unread')}
                        </span>
                      </div>
                      {item.body && <div className="text-xs text-ink-2 break-words">{item.body}</div>}
                      {when && <div className="text-[11px] text-ink-3">{when}</div>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Preferences */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('appcenter.notif.prefsTitle')}</h2>
              <p className="text-xs text-ink-2">{t('appcenter.notif.prefsDesc')}</p>
            </div>
            {renderState(prefsLoading, prefsError, () => void loadPrefs(), !prefsLoading && !prefsError && !prefsLoaded ? t('appcenter.notif.prefsEmpty') : undefined)}
            {!prefsLoading && !prefsError && prefsLoaded && (
              <div className="space-y-3">
                {toggleRow(
                  t('appcenter.notif.sound'),
                  t('appcenter.notif.soundDesc'),
                  prefsForm.sound,
                  (next) => setPrefsForm({ ...prefsForm, sound: next }),
                )}
                {toggleRow(
                  t('appcenter.notif.vibration'),
                  t('appcenter.notif.vibrationDesc'),
                  prefsForm.vibration,
                  (next) => setPrefsForm({ ...prefsForm, vibration: next }),
                )}
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('appcenter.notif.preview')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={prefsForm.preview}
                    onChange={(e) => setPrefsForm({ ...prefsForm, preview: e.target.value })}
                  >
                    {PREVIEW_OPTIONS.map((mode) => (
                      <option key={mode} value={mode}>{t(`appcenter.notif.preview.${mode}`)}</option>
                    ))}
                  </select>
                </label>
                {toggleRow(
                  t('appcenter.notif.quietEnabled'),
                  t('appcenter.notif.quietEnabledDesc'),
                  prefsForm.quietEnabled,
                  (next) => setPrefsForm({ ...prefsForm, quietEnabled: next }),
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('appcenter.notif.quietStart')}</span>
                    <input
                      type="time"
                      className="input min-h-[48px] w-full text-base"
                      value={prefsForm.quietStart}
                      onChange={(e) => setPrefsForm({ ...prefsForm, quietStart: e.target.value })}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('appcenter.notif.quietEnd')}</span>
                    <input
                      type="time"
                      className="input min-h-[48px] w-full text-base"
                      value={prefsForm.quietEnd}
                      onChange={(e) => setPrefsForm({ ...prefsForm, quietEnd: e.target.value })}
                    />
                  </label>
                </div>
                {toggleRow(
                  t('appcenter.notif.dnd'),
                  t('appcenter.notif.dndDesc'),
                  prefsForm.dnd,
                  (next) => setPrefsForm({ ...prefsForm, dnd: next }),
                )}
                <div className="space-y-1">
                  <p className="text-xs font-medium">{t('appcenter.notif.kindsTitle')}</p>
                  {kindList.map((kind) => (
                    <div key={kind} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                      <span className="text-xs">{kind.replace(/_/g, ' ')}</span>
                      <input
                        type="checkbox"
                        checked={kindPrefs[kind] !== false}
                        onChange={(e) => setKindPrefs({ ...kindPrefs, [kind]: e.target.checked })}
                        className="w-5 h-5"
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void savePrefs()}
                  disabled={busy === 'prefs-save'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'prefs-save' ? t('appcenter.saving') : t('appcenter.notif.savePrefs')}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('appcenter.notif.confirmTitle')}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('appcenter.notif.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('appcenter.notif.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void deleteNotification(deleteTarget.id)}
                className="btn btn-primary min-h-[52px] w-full text-sm"
              >
                {t('appcenter.notif.confirmDelete')}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn btn-secondary min-h-[48px] w-full text-sm"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppearanceCenterView;
