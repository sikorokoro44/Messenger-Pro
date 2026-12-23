import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  CheckSquare,
  Circle,
  Fingerprint,
  Globe,
  Hash,
  LayoutGrid,
  Lock,
  Megaphone,
  MessageSquare,
  Mic,
  Phone,
  Search,
  Settings,
  ShieldAlert,
  User,
  Users,
  Wallet,
  Bluetooth,
  X,
} from 'lucide-react';
import { apiFetch, createWebSocketClient, setAccessToken, tryRefreshSession } from './lib/api';
import { conversationCacheKey, readCachedJson, writeCachedJson } from './lib/offlineCache';
import { isChatLocked } from './lib/chatLock';
import { isWebAuthnSupported, signBrowserPasskeyAssertion } from './lib/webauthnClient';
import { AuthFlow } from './components/AuthFlow';
import { LanguageProvider, getDeviceLanguage, normalizeLang, setDeviceLanguage, t as coreT } from './i18n';
import { PatternPad } from './components/PatternPad';
import { ChatsWorkspace } from './components/ChatsWorkspace';
import type { ActiveCallState } from './components/CallsWorkspace';
const ContactsView = lazy(() => import('./components/ContactsView').then((m) => ({ default: m.ContactsView })));
const CommunitiesView = lazy(() => import('./components/CommunitiesView').then((m) => ({ default: m.CommunitiesView })));
const SocialAndStatusView = lazy(() => import('./components/SocialAndStatusView').then((m) => ({ default: m.SocialAndStatusView })));
const StatusView = lazy(() => import('./components/StatusView').then((m) => ({ default: m.StatusView })));
const ProductivityView = lazy(() => import('./components/ProductivityView').then((m) => ({ default: m.ProductivityView })));
const AiAssistantView = lazy(() => import('./components/AiAssistantView').then((m) => ({ default: m.AiAssistantView })));
const AiCenterView = lazy(() => import('./components/AiCenterView').then((m) => ({ default: m.AiCenterView })));
const MoneyView = lazy(() => import('./components/MoneyView').then((m) => ({ default: m.MoneyView })));
const OfflineChatView = lazy(() => import('./components/BtChatView').then((m) => ({ default: m.BtChatView })));
const VoiceRoomView = lazy(() => import('./components/VoiceRoomView').then((m) => ({ default: m.VoiceRoomView })));
const SettingsView = lazy(() => import('./components/SettingsView').then((m) => ({ default: m.SettingsView })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const CallsWorkspace = lazy(() => import('./components/CallsWorkspace').then((m) => ({ default: m.CallsWorkspace })));
void CallsWorkspace;
import type {
  CallSignalPayload,
  ContactRecord,
  ConversationSummary,
  NotificationRecord,
  PlatformAnnouncement,
  UserProfile,
  UserSettings,
} from './lib/types';

type NavDestination =
  | 'chats'
  | 'contacts'
  | 'calls'
  | 'communities'
  | 'status'
  | 'social'
  | 'productivity'
  | 'ai'
  | 'settings'
  | 'admin'
  | 'money'
  | 'offline'
  | 'rooms';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [deviceLang, setDeviceLang] = useState(getDeviceLanguage());
  const appLanguage = normalizeLang(currentUser && settings ? settings.language : deviceLang);
  const t = (key: string) => coreT(key, appLanguage);
  const [activeNav, setActiveNav] = useState<NavDestination>('chats');

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [typingMap, setTypingMap] = useState<Record<string, string>>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [wsLastEventTs, setWsLastEventTs] = useState(0);

  const [showNotifs, setShowNotifs] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalResults, setGlobalResults] = useState<{
    messages: Array<{ id: string; conversation_id: string; body: string; sender_name: string; conversation_title?: string | null; created_at?: string }>;
    contacts: Array<{ id: string; display_name: string; phone_e164: string; avatar_url?: string | null }>;
    communities: Array<{ id: string; name: string; description: string }>;
    tasks: Array<{ id: string; title: string; completed: number }>;
  } | null>(null);

  const [appLocked, setAppLocked] = useState(false);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockPattern, setUnlockPattern] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [ariaAnnouncement, setAriaAnnouncement] = useState('');

  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCallSignal, setIncomingCallSignal] = useState<CallSignalPayload | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomParticipants, setRoomParticipants] = useState<Array<{ userId: string; displayName: string; handRaised: boolean }>>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>([]);
  const [showMobileMore, setShowMobileMore] = useState(false);

  const [incomingCall, setIncomingCall] = useState<{
    callId: string;
    callerId: string;
    callerName: string;
    callType: 'voice' | 'video';
  } | null>(null);

  const wsRef = useRef<ReturnType<typeof createWebSocketClient> | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [convRes, cntRes, ntfRes, annRes] = await Promise.all([
        apiFetch<{ conversations: ConversationSummary[] }>('/api/conversations'),
        apiFetch<{ contacts: ContactRecord[] }>('/api/contacts'),
        apiFetch<{ notifications: NotificationRecord[] }>('/api/notifications'),
        apiFetch<{ announcements: PlatformAnnouncement[] }>('/api/announcements'),
      ]);
      setConversations(convRes.conversations);
      if (currentUser?.id) writeCachedJson(conversationCacheKey(currentUser.id), convRes.conversations);
      setContacts(cntRes.contacts);
      setNotifications(ntfRes.notifications);
      setAnnouncements(annRes.announcements || []);
      setActiveConversationId((prev) =>
        prev && convRes.conversations.some((c) => c.id === prev) ? prev : convRes.conversations[0]?.id || null
      );
    } catch {
      // Handled by apiFetch
    }
  }, []);

  // Boot: restore session from HttpOnly refresh cookie or handle ?autostart=1
  useEffect(() => {
    const boot = async () => {
      const restored = await tryRefreshSession();
      if (restored) {
        setCurrentUser(restored.user);
        setSettings(restored.settings);
        if (restored.user.app_lock_enabled || restored.user.pin_enabled) setAppLocked(true);
        setBooting(false);
        return;
      }
      setBooting(false);
    };
    boot();
  }, []);

  // Restore cached chat list immediately, then refreshData replaces it.
  useEffect(() => {
    if (!currentUser?.id) return;
    const cached = readCachedJson<ConversationSummary[]>(conversationCacheKey(currentUser.id));
    if (cached && cached.length > 0) setConversations(cached);
  }, [currentUser?.id]);

  // Register PWA Service Worker
  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Apply theme, accent color, RTL, high contrast, reduced motion, font size.
  // Before sign-in, follow the phone's light/dark setting.
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      if (!settings) {
        let stored: string | null = null;
        try {
          stored = window.localStorage.getItem('mp_theme');
        } catch {
          stored = null;
        }
        const isDark = stored === 'dark' || (stored !== 'light' && Boolean(media?.matches));
        root.classList.toggle('dark', isDark);
        root.classList.remove('high-contrast', 'reduced-motion');
        root.dir = 'ltr';
        root.style.removeProperty('--accent-color');
        return;
      }
      const systemDark = Boolean(media?.matches);
      const isDark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
      root.classList.toggle('dark', isDark);
      root.classList.toggle('high-contrast', settings.high_contrast);
      root.classList.toggle('reduced-motion', settings.reduced_motion);
      root.dir = settings.rtl_enabled ? 'rtl' : 'ltr';
      root.style.fontSize = settings.font_size === 'sm' ? '14px' : settings.font_size === 'lg' ? '17px' : '16px';
      root.style.setProperty('--accent-color', settings.accent_color || '#2563eb');
      try {
        window.localStorage.setItem('mp_theme', settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : isDark ? 'dark' : 'light');
      } catch {
        // Theme persistence is optional.
      }
    };
    applyTheme();
    media?.addEventListener?.('change', applyTheme);
    return () => media?.removeEventListener?.('change', applyTheme);
  }, [settings]);

  // Connect WebSocket when authenticated
  useEffect(() => {
    if (!currentUser) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    refreshData();

    const client = createWebSocketClient(
      (event, payload) => {
        if (
          event === 'message:new' ||
          event === 'message:edited' ||
          event === 'message:deleted' ||
          event === 'message:reacted' ||
          event === 'conversation:read' ||
          event === 'conversation:updated' ||
          event === 'auth:ack'
        ) {
          setWsLastEventTs(Date.now());
          if (event === 'message:new') {
            setAriaAnnouncement('New message received');
            const locked = Boolean(currentUser?.id && payload.conversationId && isChatLocked(currentUser.id, String(payload.conversationId)));
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && document.hidden && !settings?.notifications.quiet_hours) {
              new Notification('Messenger Pro', {
                body: locked ? 'New message' : (settings?.notifications.preview_text ? String(payload.body || 'New encrypted message') : 'New encrypted message received'),
              });
            }
          }
          refreshData();
        } else if (event === 'notification:new') {
          setAriaAnnouncement(String(payload.title || 'New notification'));
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && !settings?.notifications.quiet_hours) {
            new Notification(String(payload.title || 'Messenger Pro'), { body: String(payload.body || '') });
          }
          refreshData();
        } else if (event === 'typing:start') {
          const cid = String(payload.conversationId || '');
          const name = String(payload.displayName || 'Someone');
          setTypingMap((prev) => ({ ...prev, [cid]: name }));
        } else if (event === 'typing:stop') {
          const cid = String(payload.conversationId || '');
          setTypingMap((prev) => {
            const copy = { ...prev };
            delete copy[cid];
            return copy;
          });
        } else if (event === 'presence:update') {
          refreshData();
        } else if (event === 'call:incoming') {
          setIncomingCall({
            callId: String(payload.callId),
            callerId: String(payload.callerId),
            callerName: String(payload.callerName),
            callType: (payload.callType as 'voice' | 'video') || 'voice',
          });
        } else if (event === 'call:signal' || event === 'call:video-offer' || event === 'call:video-answer' || event === 'call:video-ice') {
          const signalPayload = payload as unknown as CallSignalPayload;
          setIncomingCallSignal(signalPayload);
          if (signalPayload.signalType === 'offer' || signalPayload.signalType === 'answer') {
            setActiveCall((prev) => (prev && prev.status === 'ringing' ? { ...prev, status: 'connected' } : prev));
          }
        } else if (event === 'call:room-state') {
          setActiveRoomId(String(payload.roomId || '') || null);
          setRoomParticipants(
            Array.isArray(payload.participants)
              ? (payload.participants as Array<{ userId: string; displayName: string; handRaised: boolean }>)
              : []
          );
        } else if (event === 'call:status') {
          const st = String(payload.status || '');
          const cid = String(payload.callId || '');
          if (st === 'ended' || st === 'rejected') {
            setActiveCall((prev) => (prev && prev.callId === cid ? null : prev));
            setIncomingCall((prev) => (prev && prev.callId === cid ? null : prev));
          } else if (st === 'connected') {
            setActiveCall((prev) => (prev && prev.callId === cid ? { ...prev, status: 'connected' } : prev));
          }
        } else if (event === 'device:approval_request') {
          refreshData();
          window.dispatchEvent(new CustomEvent('mp:device-approval'));
        }
      },
      setWsConnected
    );
    wsRef.current = client;
    return () => {
      client.close();
    };
  }, [currentUser?.id, refreshData]);

  // Handle ?call=<roomId> deep links when authenticated and WS connected
  useEffect(() => {
    if (!currentUser || !wsConnected) return;
    const params = new URLSearchParams(window.location.search);
    const callRoom = params.get('call');
    if (callRoom && callRoom.trim()) {
      const roomId = callRoom.trim();
      setActiveRoomId(roomId);
      setActiveNav('calls');
      wsRef.current?.send('call:room-join', { roomId });
      params.delete('call');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [currentUser?.id, wsConnected]);

  const handleStartCall = async (peerId: string, peerName: string, callType: 'voice' | 'video', conversationId: string | null = null) => {
    const res = await apiFetch<{ callId: string }>('/api/calls', {
      method: 'POST',
      body: JSON.stringify({ peerId, conversationId, callType }),
    });
    setIncomingCallSignal(null);
    setActiveCall({ callId: res.callId, peerId, peerName, callType, status: 'connected', isInitiator: true });
    setActiveNav('calls');
  };

  const handleEndCall = async (durationSec: number) => {
    if (!activeCall) return;
    await apiFetch(`/api/calls/${activeCall.callId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'ended', duration_sec: durationSec }),
    });
    setActiveCall(null);
    setIncomingCallSignal(null);
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAccessToken(null);
    setCurrentUser(null);
    setSettings(null);
    setConversations([]);
  };

  const handleLogoutAll = async () => {
    await apiFetch('/api/auth/logout-all', { method: 'POST' }).catch(() => {});
    setAccessToken(null);
    setCurrentUser(null);
    setSettings(null);
    setConversations([]);
  };

  if (booting) {
    return (
      <div className="min-h-[100dvh] app-bg flex flex-col items-center justify-center px-6 text-center">
        <div className="w-16 h-16 rounded-[1.4rem] accent-bg text-white flex items-center justify-center shadow-lg mb-4">
          <MessageSquare className="w-8 h-8" />
        </div>
        <div className="font-display text-xl font-bold">Messenger Pro</div>
        <p className="text-sm text-ink-3 mt-1.5 flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
          Loading your chats…
        </p>
      </div>
    );
  }

  if (!currentUser || !settings) {
    return (
      <AuthFlow
        onAuthenticated={(user, userSettings) => {
          setCurrentUser(user);
          setSettings(userSettings);
          setActiveNav('chats');
        }}
      />
    );
  }

  if (appLocked) {
    const appLockMode = currentUser.app_lock_mode || 'pin';
    const submitUnlock = async () => {
      setUnlockError(null);
      try {
        await apiFetch('/api/auth/app-lock/verify', {
          method: 'POST',
          body: JSON.stringify(appLockMode === 'pattern' ? { secret: unlockPattern } : { secret: unlockPin }),
        });
        setAppLocked(false);
        setUnlockPin('');
        setUnlockPattern('');
      } catch (err) {
        setUnlockError((err as Error).message);
      }
    };
    return (
      <div className="min-h-[100dvh] app-bg flex items-center justify-center p-4">
        <div className="w-full max-w-sm p-7 rounded-3xl surface border border-line shadow-lg space-y-5 text-center animate-rise">
          <div className="w-14 h-14 rounded-2xl accent-bg text-white flex items-center justify-center mx-auto shadow-md">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold">{t('Welcome back')}</h1>
            <p className="text-sm text-ink-2 mt-1">
              {appLockMode === 'pattern' ? 'Draw your pattern to open your chats.' : 'Enter your PIN to open your chats.'}
            </p>
          </div>
          {unlockError && <p role="alert" className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 rounded-xl px-3 py-2">{unlockError}</p>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await submitUnlock();
            }}
            className="space-y-3"
          >
            {appLockMode === 'pattern' ? (
              <PatternPad value={unlockPattern} onChange={setUnlockPattern} label="Tap 4–9 dots in order" />
            ) : (
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={unlockPin}
                onChange={(e) => setUnlockPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                aria-label={t('App Lock PIN')}
                className="input text-center font-mono text-xl tracking-[0.4em] min-h-[52px]"
                required
              />
            )}
            <button type="submit" className="btn btn-primary w-full">
              {appLockMode === 'pattern' ? 'Unlock with Pattern' : 'Unlock with PIN'}
            </button>
          </form>
          {isWebAuthnSupported() && (
            <button
              type="button"
              onClick={async () => {
                setUnlockError(null);
                try {
                  const opts = await apiFetch<{ challenge: string; challengeToken: string; rpId?: string; allowCredentials: string[] }>(
                    '/api/auth/webauthn/auth-options',
                    { method: 'POST' }
                  );
                  const assertion = await signBrowserPasskeyAssertion({
                    challenge: opts.challenge,
                    rpId: opts.rpId,
                    allowCredentials: opts.allowCredentials,
                  });
                  await apiFetch('/api/auth/webauthn/auth-verify', {
                    method: 'POST',
                    body: JSON.stringify({ challengeToken: opts.challengeToken, ...assertion }),
                  });
                  setAppLocked(false);
                } catch (err) {
                  setUnlockError((err as Error).message);
                }
              }}
              className="btn btn-secondary w-full"
            >
              <Fingerprint className="w-4 h-4 accent-text" />
              <span>{t('Use fingerprint or face')}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.is_read).length;
  const unreadMsgs = conversations.reduce((s, c) => s + c.unread_count, 0);

  const navItems: Array<{ id: NavDestination; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'chats', label: t('Chats'), icon: MessageSquare, badge: unreadMsgs },
    { id: 'status', label: t('Status'), icon: Circle, badge: 0 },
    { id: 'contacts', label: t('Contacts'), icon: Users },
    { id: 'calls', label: t('Calls'), icon: Phone },
    { id: 'communities', label: t('Groups'), icon: Hash },
    { id: 'social', label: t('Social'), icon: Globe },
    { id: 'productivity', label: t('Tasks'), icon: CheckSquare },
    { id: 'ai', label: t('AI'), icon: Bot },
    { id: 'money', label: t('Money'), icon: Wallet },
    { id: 'offline', label: t('Offline'), icon: Bluetooth },
    { id: 'rooms', label: t('Rooms'), icon: Mic },
    { id: 'settings', label: t('Settings'), icon: Settings },
    { id: 'admin', label: t('Registry'), icon: ShieldAlert },
  ];

  const openConversation = (id: string | null) => {
    setActiveConversationId(id);
    setFocusMessageId(null);
    setFocusNonce(0);
  };

  const mobileThreadOpen = activeNav === 'chats' && Boolean(activeConversationId);

  const openDirectChat = async (peerId: string) => {
    const res = await apiFetch<{ conversationId: string }>('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ peerUserId: peerId }),
    });
    await refreshData();
    setActiveConversationId(res.conversationId);
    setActiveNav('chats');
  };

  return (
    <LanguageProvider language={appLanguage} onLanguageChange={setDeviceLang}>
    <div className="h-[100dvh] app-bg flex flex-col overflow-hidden">
      <a href="#main-workspace" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3 accent-bg text-white rounded-lg">
        Skip to workspace
      </a>
      <div role="status" aria-live="polite" className="sr-only">
        {ariaAnnouncement}
      </div>
      {/* Top Workspace Bar */}
      <header className={`${mobileThreadOpen ? 'hidden md:flex' : 'flex'} h-14 px-3 sm:px-4 border-b border-line surface items-center justify-between gap-3 shrink-0`}>
        <button
          type="button"
          onClick={() => setActiveNav('chats')}
          className="flex items-center gap-2.5 min-w-0 text-left"
          aria-label={t('Messenger Pro home')}
        >
          <div className="w-8 h-8 rounded-xl accent-bg text-white flex items-center justify-center shadow-sm shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-[15px] tracking-tight whitespace-nowrap">Messenger Pro</span>
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${wsConnected ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' : 'text-amber-700 dark:text-amber-300 bg-amber-500/10'}`}
            title={wsConnected ? t('Connected in real time') : t('Reconnecting')}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {wsConnected ? 'Online' : 'Reconnecting'}
          </span>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            aria-label={t('Search messages and people')}
            className="hidden md:inline-flex items-center gap-2 h-9 px-3.5 rounded-full surface-2 text-ink-3 text-xs hover:text-ink transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search messages & people</span>
            <kbd className="ml-3 text-[10px] font-mono px-1.5 py-0.5 rounded border border-line">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            aria-label={t('Search messages and people')}
            className="icon-btn md:hidden"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setShowNotifs((s) => !s)}
            aria-label={t('Notifications')}
            className="icon-btn relative"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifs > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifs > 9 ? '9+' : unreadNotifs}
              </span>
            )}
          </button>

          {(currentUser.app_lock_enabled || currentUser.pin_enabled) && (
            <button
              type="button"
              onClick={() => setAppLocked(true)}
              aria-label={t('Lock app')}
              className="icon-btn hidden sm:inline-flex"
            >
              <Lock className="w-[18px] h-[18px]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveNav('settings')}
            aria-label={t('Account settings')}
            className="flex items-center gap-2 p-0.5 sm:pl-1 sm:pr-2 sm:py-1 rounded-full hover:bg-[var(--surface-2)] transition-colors"
          >
            <div className="avatar avatar-sm">
              {currentUser.avatar_url ? (
                <img src={currentUser.avatar_url} alt={currentUser.display_name} referrerPolicy="no-referrer" />
              ) : currentUser.display_name && !currentUser.display_name.startsWith('+') ? (
                currentUser.display_name.slice(0, 2).toUpperCase()
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
            <span className="hidden lg:inline text-xs font-semibold truncate max-w-[120px]">{currentUser.display_name}</span>
          </button>
        </div>
      </header>

      {/* Incoming Call Banner */}
      {incomingCall && (
        <div className="px-4 py-2.5 bg-blue-600 text-white flex items-center justify-between gap-4 text-xs shrink-0">
          <div>
            Incoming {incomingCall.callType} call from <strong>{incomingCall.callerName}</strong>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/api/calls/${incomingCall.callId}`, { method: 'PATCH', body: JSON.stringify({ status: 'connected' }) });
                setIncomingCallSignal(null);
                setActiveCall({
                  callId: incomingCall.callId,
                  peerId: incomingCall.callerId,
                  peerName: incomingCall.callerName,
                  callType: incomingCall.callType,
                  status: 'connected',
                  isInitiator: false,
                });
                setIncomingCall(null);
                setActiveNav('calls');
              }}
              className="px-3 py-1 bg-white text-blue-600 font-semibold rounded-md"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/api/calls/${incomingCall.callId}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) });
                setIncomingCall(null);
              }}
              className="px-3 py-1 bg-blue-800 text-white rounded-md"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Platform Announcement Banner */}
      {!mobileThreadOpen && (() => {
        const latest = announcements.find((a) => !dismissedAnnouncementIds.includes(a.id));
        if (!latest) return null;
        return (
          <div className="px-4 py-2 bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-between gap-3 text-xs shrink-0 border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-semibold shrink-0">{latest.title}:</span>
              <span className="text-slate-300 truncate">{latest.body}</span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAnnouncementIds((prev) => [...prev, latest.id])}
              aria-label={t('Dismiss announcement')}
              className="p-1 text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Main Content + Desktop Rail */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <nav
          aria-label={t('Primary Workspace Navigation')}
          className="hidden md:flex w-[76px] flex-col items-center py-3 gap-1 border-r border-line surface overflow-y-auto shrink-0 scrollbar-none"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`w-16 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors relative ${
                  active
                    ? 'bg-[color-mix(in_srgb,var(--accent-color)_11%,transparent)] accent-text'
                    : 'text-ink-3 hover:bg-[var(--surface-2)] hover:text-ink'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="truncate max-w-full px-1">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <main id="main-workspace" className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
          <Suspense fallback={<div className="flex-1 grid place-items-center text-sm text-muted">Loading section…</div>}>
          {activeNav === 'status' && (
            <StatusView currentUser={currentUser} />
          )}
          {activeNav === 'chats' && (
            <ChatsWorkspace
              currentUser={currentUser}
              conversations={conversations}
              contacts={contacts}
              activeConversationId={activeConversationId}
              onSelectConversation={openConversation}
              focusMessageId={focusMessageId}
              focusNonce={focusNonce}
              onRefreshConversations={refreshData}
              onStartCall={handleStartCall}
              typingMap={typingMap}
              onSendTyping={(cid, active) => wsRef.current?.send(active ? 'typing:start' : 'typing:stop', { conversationId: cid })}
              wsLastEventTs={wsLastEventTs}
              chatWallpaper={settings.chat_wallpaper}
              onOpenDirectChat={openDirectChat}
              onOpenContacts={() => setActiveNav('contacts')}
            />
          )}
          {activeNav === 'contacts' && (
            <ContactsView
              currentUser={currentUser}
              contacts={contacts}
              settings={settings}
              onSettingsUpdated={setSettings}
              onRefreshContacts={refreshData}
              onOpenDirectChat={openDirectChat}
              onStartCall={(peerId, peerName, type) => handleStartCall(peerId, peerName, type)}
            />
          )}
          {activeNav === 'calls' && (
            <CallsWorkspace
              currentUser={currentUser}
              contacts={contacts}
              activeCall={activeCall}
              incomingSignal={incomingCallSignal}
              roomParticipants={roomParticipants}
              activeRoomId={activeRoomId}
              onStartCall={(peerId, peerName, type) => handleStartCall(peerId, peerName, type)}
              onEndCall={handleEndCall}
              onSendSignal={(payload) => wsRef.current?.send('call:signal', payload)}
              onJoinRoom={(roomId) => {
                setActiveRoomId(roomId);
                wsRef.current?.send('call:room-join', { roomId });
              }}
              onLeaveRoom={(roomId) => {
                wsRef.current?.send('call:room-leave', { roomId });
                setActiveRoomId(null);
                setRoomParticipants([]);
              }}
              onToggleHand={(roomId, raised) => wsRef.current?.send('call:hand-raise', { roomId, raised })}
            />
          )}
          {activeNav === 'communities' && (
            <CommunitiesView
              onOpenChannel={async (channelId) => {
                await refreshData();
                openConversation(channelId);
                setActiveNav('chats');
              }}
            />
          )}
          {activeNav === 'social' && <SocialAndStatusView currentUser={currentUser} />}
          {activeNav === 'productivity' && <ProductivityView />}
          {activeNav === 'ai' && <AiCenterView currentUser={currentUser} />}
          {activeNav === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              settings={settings}
              onUserUpdated={(user) => {
                setCurrentUser(user);
                void refreshData();
              }}
              onSettingsUpdated={setSettings}
              onLogout={handleLogout}
              onLogoutAll={handleLogoutAll}
              onOpenChat={(conversationId) => {
                openConversation(conversationId);
                setActiveNav('chats');
              }}
            />
          )}
          {activeNav === 'admin' && <AdminDashboard currentUser={currentUser} />}
          {activeNav === 'money' && <MoneyView />}
          {activeNav === 'offline' && <OfflineChatView />}
          {activeNav === 'rooms' && <VoiceRoomView currentUser={currentUser as any} />}
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label={t('Mobile Navigation')}
        className={`${mobileThreadOpen ? 'hidden' : 'md:hidden'} surface border-t border-line grid grid-cols-6 items-center shrink-0 pb-safe`}
      >
        {[
          { id: 'chats', label: t('Chats'), icon: MessageSquare, badge: unreadMsgs },
          { id: 'contacts', label: t('People'), icon: Users },
          { id: 'calls', label: t('Calls'), icon: Phone },
          { id: 'communities', label: t('Groups'), icon: Hash },
          { id: 'money', label: t('Money'), icon: Wallet },
          { id: 'offline', label: t('Offline'), icon: Bluetooth },
    { id: 'rooms', label: t('Rooms'), icon: Mic },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveNav(tab.id as NavDestination);
                setShowMobileMore(false);
              }}
              className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                active ? 'accent-text' : 'text-ink-3'
              }`}
            >
              <span className={`flex items-center justify-center w-11 h-7 rounded-full transition-colors ${active ? 'bg-[color-mix(in_srgb,var(--accent-color)_12%,transparent)]' : ''}`}>
                <Icon className="w-[19px] h-[19px]" />
              </span>
              <span>{tab.label}</span>
              {'badge' in tab && tab.badge ? (
                <span className="absolute top-1.5 left-1/2 ml-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setShowMobileMore((prev) => !prev)}
          aria-expanded={showMobileMore}
          aria-label={t('More sections')}
          className={`min-h-[56px] flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
            ['social', 'productivity', 'ai', 'settings', 'admin'].includes(activeNav) || showMobileMore
              ? 'accent-text'
              : 'text-ink-3'
          }`}
        >
          <span className={`flex items-center justify-center w-11 h-7 rounded-full ${['social', 'productivity', 'ai', 'settings', 'admin'].includes(activeNav) ? 'bg-[color-mix(in_srgb,var(--accent-color)_12%,transparent)]' : ''}`}>
            <LayoutGrid className="w-[19px] h-[19px]" />
          </span>
          <span>{t('More')}</span>
        </button>
      </nav>

      {/* Mobile "More" Sheet */}
      {showMobileMore && (
        <div className="sheet-overlay md:hidden" role="dialog" aria-modal="true" aria-label={t('More sections')} onClick={() => setShowMobileMore(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold">{t('More')}</h2>
              <button
                type="button"
                onClick={() => setShowMobileMore(false)}
                aria-label={t('Close more menu')}
                className="icon-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'social', label: t('Social'), icon: Globe },
                { id: 'productivity', label: t('Tasks'), icon: CheckSquare },
                { id: 'ai', label: t('AI'), icon: Bot },
                { id: 'money', label: t('Money'), icon: Wallet },
    { id: 'offline', label: t('Offline'), icon: Bluetooth },
    { id: 'rooms', label: t('Rooms'), icon: Mic },
    { id: 'settings', label: t('Settings'), icon: Settings },
                ...(currentUser?.role === 'admin' ? [{ id: 'admin', label: t('Registry'), icon: ShieldAlert }] : []),
              ].map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id as NavDestination);
                      setShowMobileMore(false);
                    }}
                    className={`min-h-[76px] p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'accent-text border-[var(--accent-color)] bg-[color-mix(in_srgb,var(--accent-color)_10%,transparent)]'
                        : 'border-line text-ink hover:bg-[var(--surface-2)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Notification Center */}
      {showNotifs && (
        <>
          <button
            type="button"
            aria-label={t('Close notifications')}
            onClick={() => setShowNotifs(false)}
            className="fixed inset-0 z-40 bg-black/30"
          />
          <aside
            aria-label={t('Notifications')}
            className="fixed right-2 left-2 sm:left-auto top-16 z-50 sm:w-96 max-h-[75dvh] surface border border-line rounded-3xl shadow-xl flex flex-col overflow-hidden animate-rise"
          >
            <div className="p-4 border-b border-line flex items-center justify-between">
              <h2 className="font-display font-bold text-base">{t('Notifications')}</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/notifications/read-all', { method: 'POST' });
                    refreshData();
                  }}
                  className="text-xs accent-text font-semibold px-2 py-1 rounded-lg hover:bg-[var(--surface-2)]"
                >
                  Mark all read
                </button>
                <button type="button" onClick={() => setShowNotifs(false)} aria-label={t('Close notifications')} className="icon-btn">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)] thin-scroll">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-ink-3">
                  <Bell className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 text-sm space-y-1 ${!n.is_read ? 'bg-[color-mix(in_srgb,var(--accent-color)_6%,transparent)]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{n.title}</span>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' });
                            refreshData();
                          }}
                          className="text-xs accent-text font-semibold"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-ink-2">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </aside>
        </>
      )}

      {/* Global Search Sheet */}
      {showSearch && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Search" onClick={() => setShowSearch(false)}>
          <div className="sheet sheet-lg" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center gap-2.5 pb-3 border-b border-line">
              <Search className="w-4 h-4 text-ink-3 shrink-0" />
              <input
                autoFocus
                value={globalQuery}
                onChange={async (e) => {
                  const q = e.target.value;
                  setGlobalQuery(q);
                  if (q.trim().length >= 2) {
                    const res = await apiFetch<NonNullable<typeof globalResults>>(`/api/search?q=${encodeURIComponent(q)}`);
                    if (currentUser?.id) {
                      const lockedIds = (globalThis.localStorage ? JSON.parse(globalThis.localStorage.getItem(`mp_locked_chats:${currentUser.id}`) || '[]') : []) as string[];
                      const lockedSet = new Set(lockedIds.map(String));
                      res.messages = (res.messages || []).filter((m) => !lockedSet.has(String(m.conversation_id)));
                    }
                    setGlobalResults(res);
                  } else {
                    setGlobalResults(null);
                  }
                }}
                placeholder={t('Search messages, contacts, communities, tasks…')}
                aria-label={t('Search query')}
                className="flex-1 bg-transparent text-[15px] focus:outline-none min-h-[40px]"
              />
              <button type="button" onClick={() => setShowSearch(false)} aria-label={t('Close search')} className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[60dvh] overflow-y-auto py-3 space-y-4 text-sm thin-scroll">
              {!globalResults ? (
                <div className="text-center text-ink-3 py-10 text-sm">
                  <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  Type at least 2 characters to search.
                </div>
              ) : (
                <>
                  {globalResults.messages.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 px-2">{t('Messages')}</div>
                      {globalResults.messages.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setActiveConversationId(m.conversation_id);
                            setFocusMessageId(m.id);
                            setFocusNonce((n) => n + 1);
                            setActiveNav('chats');
                            setShowSearch(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-2)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">{m.sender_name}</span>
                            <span className="text-[11px] text-ink-3 shrink-0">{m.conversation_title || 'Chat'}</span>
                          </div>
                          <div className="text-ink-2 text-xs truncate">{m.body}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  {globalResults.contacts.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 px-2">{t('Contacts')}</div>
                      {globalResults.contacts.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setActiveNav('contacts');
                            setShowSearch(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-2)] flex items-center gap-3"
                        >
                          <span className="avatar avatar-sm overflow-hidden">
                            {c.avatar_url ? (
                              <img src={c.avatar_url} alt={c.display_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            ) : (
                              (c.display_name || 'U').slice(0, 2).toUpperCase()
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="font-semibold block truncate">{c.display_name}</span>
                            <span className="text-xs text-ink-3 font-mono">{c.phone_e164}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {globalResults.tasks.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 px-2">{t('Tasks')}</div>
                      {globalResults.tasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setActiveNav('productivity');
                            setShowSearch(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-2)]"
                        >
                          {t.title}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
    </LanguageProvider>
  );
}
