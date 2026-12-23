import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  Bell,
  CheckSquare,
  Database,
  Download,
  Fingerprint,
  Globe,
  HardDrive,
  HelpCircle,
  Image,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  MessageSquare,
  Palette,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Trash2,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { setDeviceLanguage, setStoredUserLanguage, normalizeLang, useT, useLanguage, formatTime, formatDateTime, formatDate } from '../i18n';
import { calculateSecurityScore } from '../lib/crypto';
import { createBrowserPasskey, isWebAuthnSupported } from '../lib/webauthnClient';
import { copyToClipboard, prepareProfilePhoto } from '../lib/profilePhoto';
import {
  detectConnectionType,
  formatSavedData,
  isWifiConnection,
  readSessionSavedBytes,
  shouldSuggestDataSaver,
} from '../lib/dataSaver';
import { PatternPad } from './PatternPad';
import { WhatsAppImportView } from './WhatsAppImportView';
import { ChatBackupView } from './ChatBackupView';
import { ToolsView } from './ToolsView';
import { SecurityCenterView } from './SecurityCenterView';
import { MediaToolsView } from './MediaToolsView';
import { ChatToolsView } from './ChatToolsView';
import { BusinessToolsView } from './BusinessToolsView';
import { AppearanceCenterView } from './AppearanceCenterView';
import { GroupAdminView } from './GroupAdminView';
import { ProductivityCenterView } from './ProductivityCenterView';
import { StatusSocialCenterView } from './StatusSocialCenterView';
import { AdvancedSettingsView } from './AdvancedSettingsView';
import { PlatformView } from './PlatformView';
import { SearchAndReportsView } from './SearchAndReportsView';
import { AiCenterView } from './AiCenterView';
import type { BackupRecord, DeviceApprovalRequest, PresenceStatus, PrivacyScope, SessionInfo, UserProfile, UserSettings } from '../lib/types';

interface SettingsViewProps {
  currentUser: UserProfile;
  settings: UserSettings;
  onUserUpdated: (user: UserProfile) => void;
  onSettingsUpdated: (settings: UserSettings) => void;
  onLogout: () => void;
  onLogoutAll: () => void;
  onOpenChat?: (conversationId: string) => void;
  initialTab?: string;
}

type SettingsTab = 'account' | 'privacy' | 'tools' | 'securitycenter' | 'mediatools' | 'chattools' | 'businesstools' | 'appearancecenter' | 'groupadmin' | 'productivitycenter' | 'statussocialcenter' | 'advancedsettings' | 'platform' | 'searchreports' | 'aicenter' | 'notifications' | 'security' | 'encryption' | 'devices' | 'backup' | 'chatbackup' | 'storage' | 'appearance' | 'language' | 'accessibility' | 'help' | 'whatsapp';

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  settings,
  onUserUpdated,
  onSettingsUpdated,
  onLogout,
  onLogoutAll,
  onOpenChat,
  initialTab,
}) => {
  const t = useT();
  const [tab, setTab] = useState<SettingsTab>((initialTab as SettingsTab) ?? 'account');
  const [displayName, setDisplayName] = useState(currentUser.display_name);
  const [usernameInput, setUsernameInput] = useState(currentUser.username || '');
  const [bio, setBio] = useState(currentUser.bio);
  const [statusText, setStatusText] = useState(currentUser.status_text);
  const [presence, setPresence] = useState<PresenceStatus>(currentUser.presence_status);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(currentUser.avatar_url);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [approvals, setApprovals] = useState<DeviceApprovalRequest[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [storage, setStorage] = useState<{ file_count: number; attachments_bytes: number; message_count: number } | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [pinInput, setPinInput] = useState('');
  const [appLockMode, setAppLockMode] = useState<'pin' | 'pattern'>((currentUser.app_lock_mode as 'pin' | 'pattern') || 'pin');
  const [appLockSecret, setAppLockSecret] = useState('');
  const [appLockCurrentSecret, setAppLockCurrentSecret] = useState('');
  const [passkeys, setPasskeys] = useState<Array<{ id: string; credential_id: string; device_label: string; created_at: string; last_used_at: string | null }>>([]);
  const [passkeyLabel, setPasskeyLabel] = useState(t('Device Fingerprint / Passkey'));
  const [scamShieldEnabled, setScamShieldEnabled] = useState(() => {
    try { return localStorage.getItem('mp_scam_shield_enabled') !== 'false'; } catch { return true; }
  });
  const [reportedNumbers, setReportedNumbers] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('mp_reported_numbers') || '[]'); } catch { return []; }
  });
  const [readAloudLang, setReadAloudLang] = useState<'ss' | 'en'>(() => {
    try { return (localStorage.getItem('mp_read_aloud_lang') as 'ss' | 'en') || 'ss'; } catch { return 'ss'; }
  });
  const [readAloudSpeed, setReadAloudSpeed] = useState<number>(() => {
    try { return Number(localStorage.getItem('mp_read_aloud_speed') || '1'); } catch { return 1; }
  });

  useEffect(() => {
    try { localStorage.setItem('mp_scam_shield_enabled', String(scamShieldEnabled)); } catch { /* ignore */ }
  }, [scamShieldEnabled]);
  useEffect(() => {
    try { localStorage.setItem('mp_reported_numbers', JSON.stringify(reportedNumbers)); } catch { /* ignore */ }
  }, [reportedNumbers]);
  useEffect(() => {
    try { localStorage.setItem('mp_read_aloud_lang', readAloudLang); } catch { /* ignore */ }
  }, [readAloudLang]);
  useEffect(() => {
    try { localStorage.setItem('mp_read_aloud_speed', String(readAloudSpeed)); } catch { /* ignore */ }
  }, [readAloudSpeed]);
  const [pushStatus, setPushStatus] = useState<{ subscribed: boolean; count: number }>({ subscribed: false, count: 0 });
  const [browserPushPermission, setBrowserPushPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [versionInfo, setVersionInfo] = useState<{
    currentVersion: string;
    releaseDate: string;
    channel: string;
    updateAvailable: boolean;
    changelog: Array<{ version: string; date: string; notes: string[] }>;
  } | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dataSaverEnabled, setDataSaverEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(`mp_data_saver_${currentUser.id}`) === '1';
    } catch {
      return false;
    }
  });
  const [sessionSavedBytes, setSessionSavedBytes] = useState<number>(() =>
    readSessionSavedBytes(`mp_data_saved_${currentUser.id}`),
  );
  const connectionType = detectConnectionType();
  const lang = useLanguage().lang;

  useEffect(() => {
    const refreshSaved = () => setSessionSavedBytes(readSessionSavedBytes(`mp_data_saved_${currentUser.id}`));
    refreshSaved();
    window.addEventListener('focus', refreshSaved);
    return () => window.removeEventListener('focus', refreshSaved);
  }, [currentUser.id]);

  const loadSecurityAndData = async () => {
    const [sesRes, aprvRes, bkpRes, stRes, waRes, pshRes] = await Promise.all([
      apiFetch<{ sessions: SessionInfo[] }>('/api/auth/sessions'),
      apiFetch<{ approvals: DeviceApprovalRequest[] }>('/api/auth/device-approvals'),
      apiFetch<{ backups: BackupRecord[] }>('/api/backups'),
      apiFetch<{ file_count: number; attachments_bytes: number; message_count: number }>('/api/storage/summary'),
      apiFetch<{ credentials: typeof passkeys }>('/api/auth/webauthn/credentials'),
      apiFetch<{ subscribed: boolean; count: number }>('/api/notifications/push-status'),
    ]);
    setSessions(sesRes.sessions);
    setApprovals(aprvRes.approvals);
    setBackups(bkpRes.backups);
    setStorage(stRes);
    setPasskeys(waRes.credentials);
    setPushStatus(pshRes);
  };

  useEffect(() => {
    loadSecurityAndData();
  }, []);

  // A new trusted-device request is pushed over the WebSocket. App.tsx relays
  // it as a DOM event so the Devices tab refreshes without a manual reload.
  useEffect(() => {
    const handler = () => {
      loadSecurityAndData();
    };
    window.addEventListener('mp:device-approval', handler);
    return () => window.removeEventListener('mp:device-approval', handler);
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'POST',
        body: JSON.stringify({
          display_name: displayName,
          username: usernameInput.trim() || undefined,
          bio,
          status_text: statusText,
          presence_status: presence,
          avatar_url: avatarUrl || '',
        }),
      });
      onUserUpdated(res.user);
      setUsernameInput(res.user.username || '');
      setAvatarUrl(res.user.avatar_url);
      setFeedback(t('Profile and presence updated.'));
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const chooseProfilePhoto = async (file: File | undefined) => {
    if (!file) return;
    setAvatarBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const prepared = await prepareProfilePhoto(file);
      const res = await apiFetch<{ attachment: { id: string } }>('/api/attachments/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: prepared.filename,
          mimeType: prepared.mimeType,
          base64Data: prepared.base64Data,
        }),
      });
      setAvatarUrl(`/api/avatars/${res.attachment.id}`);
      setFeedback(t('Photo ready. Tap Save Profile to show it on your account.'));
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setAvatarBusy(false);
    }
  };

  const copyOwnPhone = async () => {
    setErrorMsg(null);
    const ok = await copyToClipboard(currentUser.phone_e164);
    setFeedback(ok ? t('Phone number copied.') : t('Could not copy the phone number. Select it and copy it manually.'));
  };

  const patchSettings = async (patch: Record<string, unknown>) => {
    setErrorMsg(null);
    const res = await apiFetch<{ settings: UserSettings }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    onSettingsUpdated(res.settings);
    setFeedback(t('Settings saved.'));
  };

  let hasVerifiedSafetyNumber = false;
  try {
    const prefix = `mp_e2ee_verified_v1_${currentUser.id}_`;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(prefix) && window.localStorage.getItem(key)) {
        hasVerifiedSafetyNumber = true;
        break;
      }
    }
  } catch {
    hasVerifiedSafetyNumber = false;
  }

  const securityEval = calculateSecurityScore({
    totpEnabled: currentUser.totp_enabled,
    appLockEnabled: currentUser.app_lock_enabled || currentUser.pin_enabled || passkeys.length > 0,
    trustedDevicesCount: sessions.length || 1,
    privacyStrictness: settings.privacy.last_seen,
    e2eeVerified: hasVerifiedSafetyNumber,
  });

  const navItems: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'account', label: t('settings.account'), icon: User },
    { id: 'privacy', label: t('settings.privacy'), icon: Shield },
    { id: 'securitycenter', label: t('settings.securityCenter'), icon: ShieldCheck },
    { id: 'tools', label: t('settings.tools'), icon: Wrench },
    { id: 'mediatools', label: t('settings.mediaTools'), icon: Image },
    { id: 'chattools', label: t('settings.chatTools'), icon: MessageSquare },
    { id: 'businesstools', label: t('settings.businessTools'), icon: Store },
    { id: 'appearancecenter', label: t('settings.appearanceCenter'), icon: SlidersHorizontal },
    { id: 'groupadmin', label: t('settings.groupAdmin'), icon: Users },
    { id: 'productivitycenter', label: t('settings.productivityCenter'), icon: CheckSquare },
    { id: 'statussocialcenter', label: t('settings.statusSocialCenter'), icon: Globe },
    { id: 'advancedsettings', label: t('settings.advancedSettings'), icon: SlidersHorizontal },
    { id: 'platform', label: t('settings.platform'), icon: Globe },
    { id: 'searchreports', label: t('settings.searchReports'), icon: Search },
    { id: 'aicenter', label: t('settings.aiCenter'), icon: Sparkles },
    { id: 'notifications', label: t('settings.notifications'), icon: Bell },
    { id: 'security', label: t('settings.security'), icon: Lock },
    { id: 'encryption', label: t('settings.encryption'), icon: KeyRound },
    { id: 'devices', label: t('settings.devices'), icon: Laptop },
    { id: 'backup', label: t('settings.backup'), icon: Database },
    { id: 'chatbackup', label: t('Back up chats'), icon: Download },
    { id: 'storage', label: t('settings.storage'), icon: HardDrive },
    { id: 'appearance', label: t('settings.appearance'), icon: Palette },
    { id: 'language', label: t('settings.language'), icon: Globe },
    { id: 'accessibility', label: t('settings.accessibility'), icon: Accessibility },
    { id: 'help', label: t('settings.help'), icon: HelpCircle },
    { id: 'whatsapp', label: t('Move from WhatsApp'), icon: Download },
  ];

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden app-bg">
      <aside className="hidden md:flex md:w-64 md:border-r border-line bg-[var(--surface)] p-3 md:overflow-y-auto shrink-0 md:flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFeedback(null);
                setTab(item.id);
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'btn btn-primary'
                  : 'text-ink-2 hover:bg-[var(--surface-2)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl space-y-6">
          <div className="md:hidden">
            <label htmlFor="settings-section-mobile" className="field-label">
              Settings section
            </label>
            <select
              id="settings-section-mobile"
              aria-label={t("Settings section")}
              value={tab}
              onChange={(e) => {
                setFeedback(null);
                setTab(e.target.value as SettingsTab);
              }}
              className="input"
            >
              {navItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
              {feedback}
            </div>
          )}
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {tab === 'account' && (
            <form onSubmit={saveProfile} className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t("Account & Profile")}</h1>
              <div className="rounded-2xl border border-line bg-[var(--surface-2)] p-3 flex items-center gap-3">
                <div className="avatar avatar-xl shrink-0 overflow-hidden" aria-hidden="true">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (displayName || 'U').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-xs text-ink-3">{t("Profile photo")}</div>
                  <div className="flex flex-wrap gap-2">
                    <label
                      htmlFor="profile-photo-input"
                      className={`btn btn-secondary text-xs cursor-pointer ${avatarBusy ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      {avatarBusy ? t("Preparing\u2026") : t('Choose photo')}
                    </label>
                    <input
                      id="profile-photo-input"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void chooseProfilePhoto(file);
                      }}
                    />
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarUrl(null);
                          setFeedback(t('Photo removed. Tap Save Profile to apply it.'));
                        }}
                        className="btn btn-secondary text-xs"
                      >
                        {t('Remove photo')}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-3">{t("The photo is cropped to a square and compressed for mobile use.")}</p>
                </div>
              </div>
              <div className="rounded-xl border border-line p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-ink-3">{t("Your phone number")}</div>
                  <div className="font-mono text-sm break-all">{currentUser.phone_e164}</div>
                </div>
                <button type="button" onClick={copyOwnPhone} className="btn btn-secondary text-xs" aria-label={t("Copy your phone number")}>
                  {t('Copy number')}
                </button>
              </div>
              <div className="text-xs font-mono text-ink-3 break-all">
                Role: {currentUser.role} · ID: {currentUser.id}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="set-name" className="field-label">{t("Display Name")}</label>
                  <input
                    id="set-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="input text-sm"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="set-username" className="field-label">
                    {t('Optional public handle (not used to sign in)')}
                  </label>
                  <input
                    id="set-username"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder={t("e.g. elena_vance")}
                    className="input font-mono text-sm"
                  />
                  <p className="text-[11px] text-ink-3 mt-1">
                    {t('Sign-in uses your phone number plus a passkey or trusted device. This handle is only a display/profile convenience.')}
                  </p>
                </div>
              </div>
              <div>
                <label htmlFor="set-presence" className="field-label">{t("Presence Status")}</label>
                <select
                  id="set-presence"
                  value={presence}
                  onChange={(e) => setPresence(e.target.value as PresenceStatus)}
                  className="input text-sm"
                >
                  <option value="available">{t("Available")}</option>
                  <option value="busy">{t("Busy")}</option>
                  <option value="dnd">{t("Do Not Disturb")}</option>
                  <option value="away">{t("Away")}</option>
                  <option value="invisible">{t("Invisible")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="set-status" className="field-label">{t("Status Message")}</label>
                <input
                  id="set-status"
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                  className="input text-sm"
                />
              </div>
              <div>
                <label htmlFor="set-bio" className="field-label">{t("About")}</label>
                <textarea
                  id="set-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={t("Tell people a little about yourself")}
                  maxLength={240}
                  className="input text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <button type="submit" className="btn btn-primary text-xs">
                  Save Profile
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const data = await apiFetch<Record<string, unknown>>('/api/auth/export');
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `messenger_pro_account_${currentUser.id}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="btn btn-secondary text-xs"
                >
                  <Download className="w-4 h-4" /> {t('Export Account Data')}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="btn btn-danger text-xs"
                >
                  <LogOut className="w-4 h-4" /> {t('Log Out')}
                </button>
              </div>

              <div className="pt-4 border-t border-line space-y-2">
                <div className="text-xs font-semibold text-red-600">{t("Account Deletion Request")}</div>
                {!confirmDeleteAccount ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(true)}
                    className="btn btn-danger text-xs"
                  >
                    {t('Schedule Account Deletion (30-Day Grace)')}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>{t("Confirm scheduling permanent deletion in 30 days?")}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccount(false)}
                        className="btn btn-secondary text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<{ scheduled: boolean; graceDays: number }>('/api/auth/account/delete', {
                            method: 'POST',
                          });
                          setConfirmDeleteAccount(false);
                          setFeedback(t('Account deletion scheduled ({days}-day restoration window active).', { days: res.graceDays }));
                        }}
                        className="btn btn-danger-solid text-xs"
                      >
                        {t('Confirm Deletion Request')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </form>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t("Privacy Controls")}</h1>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setTab('securitycenter');
                }}
                className="w-full text-left p-4 rounded-xl border border-line bg-[var(--surface-2)] flex items-center justify-between gap-3 min-h-[56px]"
              >
                <span>
                  <span className="block text-sm font-semibold">{t('settings.securityCenter')}</span>
                  <span className="block text-xs text-ink-3">{t('settings.securityCenterDesc')}</span>
                </span>
                <ShieldCheck className="w-5 h-5 accent-text shrink-0" />
              </button>
              {(['last_seen', 'online_status', 'profile_photo', 'bio', 'group_invites', 'phone_visibility', 'discoverable_by_phone'] as const).map((field) => (
                <div key={field} className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                  <div>
                    <span className="text-sm font-medium capitalize">{field.replace(/_/g, ' ')}</span>
                    {field === 'discoverable_by_phone' && (
                      <p className="text-xs text-ink-3">{t("Controls who can find your account by searching your phone number.")}</p>
                    )}
                  </div>
                  <select
                    aria-label={field}
                    value={settings.privacy[field] || 'everyone'}
                    onChange={(e) => patchSettings({ privacy: { [field]: e.target.value as PrivacyScope } })}
                    className="input w-auto text-xs"
                  >
                    <option value="everyone">{t("Everyone")}</option>
                    <option value="contacts">{t("Contacts Only")}</option>
                    <option value="nobody">{t("Nobody")}</option>
                  </select>
                </div>
              ))}
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <div>
                  <span className="text-sm font-medium block">{t("Allow Contact Hash Matching")}</span>
                  <span className="text-xs text-ink-3">{t("Let friends who already have your phone number find you via SHA-256 contact discovery.")}</span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.privacy.discoverable_by_contacts_match !== false}
                  onChange={(e) => patchSettings({ privacy: { discoverable_by_contacts_match: e.target.checked } })}
                />
              </label>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <span className="text-sm font-medium">{t("Send Read Receipts")}</span>
                <input
                  type="checkbox"
                  checked={settings.privacy.read_receipts}
                  onChange={(e) => patchSettings({ privacy: { read_receipts: e.target.checked } })}
                />
              </label>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <span className="text-sm font-medium">{t("Show Typing Indicators")}</span>
                <input
                  type="checkbox"
                  checked={settings.privacy.typing_indicators}
                  onChange={(e) => patchSettings({ privacy: { typing_indicators: e.target.checked } })}
                />
              </label>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-bold">{t("Notifications & Web Push")}</h1>
              <button type="button" onClick={async () => { const d = await apiFetch<{ messages: any[] }>('/api/messages/important'); alert(d.messages?.length || 0); }} className="btn btn-soft text-xs">{t('Important messages')}</button>
              <div className="space-y-3">
                {(
                  [
                    { key: 'sound', label: t("Message & Call Sound Alerts") },
                    { key: 'vibration', label: t("Haptic / Vibration Alerts") },
                    { key: 'preview_text', label: t("Show Message Preview in Notifications") },
                    { key: 'quiet_hours', label: t("Quiet Hours (Mute Popups)") },
                  ] as const
                ).map((item) => (
                  <label key={item.key} className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                    <span className="text-sm font-medium">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.notifications[item.key])}
                      onChange={(e) => patchSettings({ notifications: { [item.key]: e.target.checked } })}
                    />
                  </label>
                ))}
              </div>

              <div className="p-5 rounded-2xl border border-line surface-2 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <Bell className="w-4 h-4 accent-text" />
                      Service Worker &amp; Browser Push Alerts
                    </div>
                    <p className="text-ink-3 mt-0.5 font-mono">
                      Browser Permission: {browserPushPermission} · Registered Push Endpoints: {pushStatus.count}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        if (!('Notification' in window)) {
                          setErrorMsg(t('Browser Notification API is unavailable in this environment.'));
                          return;
                        }
                        const perm = await Notification.requestPermission();
                        setBrowserPushPermission(perm);
                        if ('serviceWorker' in navigator) {
                          await navigator.serviceWorker.register('/sw.js');
                        }
                        await apiFetch('/api/notifications/push-subscribe', {
                          method: 'POST',
                          body: JSON.stringify({
                            endpoint: `${window.location.origin}/push-sw/${currentUser.id}`,
                            userAgent: navigator.userAgent,
                          }),
                        });
                        await loadSecurityAndData();
                        setFeedback(t('Web Push registration updated (browser permission: {perm}).', { perm }));
                      } catch (err) {
                        setErrorMsg((err as Error).message);
                      }
                    }}
                    className="btn btn-primary text-xs"
                  >
                    {t('Enable Browser Push')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await apiFetch<{ dispatched: boolean; notification: { title: string; body: string } }>(
                        '/api/notifications/test-push',
                        { method: 'POST' }
                      );
                      if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification(res.notification.title, { body: res.notification.body });
                      }
                      setFeedback(t('Test push notification dispatched via WebSocket & stored in Notification Center.'));
                    }}
                    className="btn btn-secondary text-xs"
                  >
                    {t('Send Test Push')}
                  </button>
                  {pushStatus.subscribed && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/notifications/push-subscribe', { method: 'DELETE' });
                        await loadSecurityAndData();
                        setFeedback(t('Push subscription removed.'));
                      }}
                      className="btn btn-danger text-xs"
                    >
                      {t('Unsubscribe')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold">{t("Security & Two-Factor Authentication")}</h1>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setTab('securitycenter');
                }}
                className="w-full text-left p-4 rounded-xl border border-line bg-[var(--surface-2)] flex items-center justify-between gap-3 min-h-[56px]"
              >
                <span>
                  <span className="block text-sm font-semibold">{t('settings.securityCenter')}</span>
                  <span className="block text-xs text-ink-3">{t('settings.securityCenterDesc')}</span>
                </span>
                <ShieldCheck className="w-5 h-5 accent-text shrink-0" />
              </button>
              <div className="p-5 rounded-2xl border border-line surface-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 accent-text" /> {t('Account Security Posture')}
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums">
                    {securityEval.score}/100 ({securityEval.tier})
                  </span>
                </div>
                {securityEval.recommendations.length > 0 && (
                  <ul className="text-xs text-ink-2 list-disc pl-5 space-y-1">
                    {securityEval.recommendations.map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Scam shield */}
              <div className="card p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <Shield className="w-4 h-4 accent-text" /> {t('Scam shield')}
                    </div>
                    <p className="text-xs text-ink-3 mt-0.5">{t('Checks run on the phone.')}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={scamShieldEnabled}
                      onChange={(e) => setScamShieldEnabled(e.target.checked)}
                    />
                    {t('On')}
                  </label>
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-semibold">{t('Reported numbers')}</div>
                  {reportedNumbers.length === 0 ? (
                    <p className="text-xs text-ink-3">{t('No reported numbers.')}</p>
                  ) : (
                    <ul className="text-xs space-y-1">
                      {reportedNumbers.map((n) => (
                        <li key={n} className="flex items-center justify-between gap-2">
                          <span className="font-mono">{n}</span>
                          <button
                            type="button"
                            onClick={() => setReportedNumbers((prev) => prev.filter((x) => x !== n))}
                            className="text-xs text-red-600"
                          >
                            {t('Remove')}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* TOTP 2FA */}
              <div className="card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <KeyRound className="w-4 h-4 accent-text" /> {t('Authenticator App (TOTP 2FA)')}
                    </div>
                    <p className="text-xs text-ink-3 mt-0.5">
                      Status: {currentUser.totp_enabled ? t("Enabled") : t('Not configured')}
                    </p>
                  </div>
                  {currentUser.totp_enabled ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<{ recoveryCodes: string[] }>('/api/auth/totp/recovery-codes/regenerate', {
                            method: 'POST',
                          });
                          setRecoveryCodes(res.recoveryCodes);
                          setFeedback(t('New single-use recovery codes generated. Previous codes are invalidated.'));
                        }}
                        className="btn btn-secondary text-xs"
                      >
                        {t('Regenerate Recovery Codes')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch('/api/auth/totp/disable', { method: 'POST' });
                          onUserUpdated({ ...currentUser, totp_enabled: false });
                          setFeedback(t('TOTP 2FA disabled.'));
                        }}
                        className="btn btn-danger text-xs"
                      >
                        {t('Disable 2FA')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await apiFetch<{ secret: string }>('/api/auth/totp/setup', { method: 'POST' });
                        setTotpSecret(res.secret);
                      }}
                      className="btn btn-primary text-xs"
                    >
                      {t('Setup TOTP')}
                    </button>
                  )}
                </div>

                {totpSecret && !currentUser.totp_enabled && (
                  <div className="p-4 rounded-xl surface-2 border border-line space-y-3 text-xs">
                    <div>
                      {t('Secret Key:')} <strong className="font-mono select-all">{totpSecret}</strong>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder={t("Enter 6-digit authenticator code")}
                        className="input min-w-0 flex-1 font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<{ enabled: boolean; recoveryCodes: string[] }>('/api/auth/totp/verify', {
                            method: 'POST',
                            body: JSON.stringify({ code: totpCode }),
                          });
                          setRecoveryCodes(res.recoveryCodes);
                          onUserUpdated({ ...currentUser, totp_enabled: true });
                          setTotpSecret(null);
                          setFeedback(t('TOTP 2FA enabled. Save your recovery codes.'));
                        }}
                        className="btn btn-primary text-xs"
                      >
                        Verify
                      </button>
                    </div>
                  </div>
                )}

                {recoveryCodes.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs space-y-1">
                    <div className="font-semibold">{t("One-Time Recovery Codes:")}</div>
                    <div className="font-mono break-all">{recoveryCodes.join('  ·  ')}</div>
                  </div>
                )}
              </div>

              {/* WebAuthn Biometric / Fingerprint Passkey */}
              <div className="card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <Fingerprint className="w-4 h-4 accent-text" />
                      {t('Biometric / Fingerprint Passkey (WebAuthn FIDO2)')}
                    </div>
                    <p className="text-xs text-ink-3 mt-0.5">
                      Use Touch ID, Windows Hello, or Android Fingerprint to unlock App Lock ({passkeys.length} enrolled).
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={passkeyLabel}
                    onChange={(e) => setPasskeyLabel(e.target.value)}
                    placeholder={t("Device label (e.g. Pixel Fingerprint)")}
                    className="input min-w-0 flex-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        if (!isWebAuthnSupported()) {
                          setErrorMsg(t('WebAuthn FIDO2 is unavailable in this browser.'));
                          return;
                        }
                        const opts = await apiFetch<{
                          challenge: string;
                          challengeToken: string;
                          rp: { id?: string; name: string };
                          rpId?: string;
                          user: { id: string; name: string; displayName: string };
                          excludeCredentials: string[];
                        }>('/api/auth/webauthn/register-options', { method: 'POST' });

                        const created = await createBrowserPasskey({
                          challenge: opts.challenge,
                          rpName: opts.rp.name,
                          rpId: opts.rp.id || opts.rpId,
                          userId: opts.user.id,
                          userName: opts.user.name,
                          displayName: opts.user.displayName,
                          excludeCredentials: opts.excludeCredentials,
                        });
                        await apiFetch('/api/auth/webauthn/register-verify', {
                          method: 'POST',
                          body: JSON.stringify({
                            challengeToken: opts.challengeToken,
                            credentialId: created.credentialId,
                            attestationObjectB64u: created.attestationObjectB64u,
                            clientDataJsonB64u: created.clientDataJsonB64u,
                            deviceLabel: passkeyLabel.trim() || t('Biometric Passkey'),
                          }),
                        });
                        await loadSecurityAndData();
                        setFeedback(t('Biometric / Fingerprint passkey enrolled.'));
                      } catch (err) {
                        setErrorMsg((err as Error).message);
                      }
                    }}
                    className="btn btn-primary text-xs break-words"
                  >
                    {t('Enroll Fingerprint / Passkey')}
                  </button>
                </div>
                {passkeys.length > 0 && (
                  <div className="divide-y divide-line border border-line rounded-xl">
                    {passkeys.map((pk) => (
                      <div key={pk.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold">{pk.device_label}</div>
                          <div className="font-mono text-ink-3">
                            Added {formatDate(new Date(pk.created_at), lang, { day: 'numeric', month: 'short', year: 'numeric' })}
                            {pk.last_used_at ? ` · Last used ${formatDate(new Date(pk.last_used_at), lang, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/auth/webauthn/${pk.id}`, { method: 'DELETE' });
                            await loadSecurityAndData();
                            setFeedback(t('Biometric passkey removed.'));
                          }}
                          className="btn btn-danger text-xs"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* App Lock PIN or Pattern (optional, default OFF) */}
              <div className="card p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-sm">
                    App Lock ({currentUser.app_lock_enabled || currentUser.pin_enabled ? t("Enabled") : t("Off")})
                  </div>
                  <span className="text-[11px] text-ink-3">{t("Optional \u00b7 default off")}</span>
                </div>
                <p className="text-xs text-ink-3">
                  App Lock gates the local interface. It does not replace your passkey or trusted-device sign-in. Choose a 4–6 digit PIN or a
                  4–9 dot pattern; only a salted scrypt hash is stored.
                </p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={appLockMode}
                    onChange={(e) => setAppLockMode(e.target.value as 'pin' | 'pattern')}
                    className="input w-auto text-xs"
                  >
                    <option value="pin">{t("PIN")}</option>
                    <option value="pattern">{t("Pattern")}</option>
                  </select>
                  {currentUser.app_lock_enabled || currentUser.pin_enabled ? (
                    <input
                      type="password"
                      value={appLockCurrentSecret}
                      onChange={(e) => setAppLockCurrentSecret(e.target.value)}
                      placeholder={t("Current PIN/pattern")}
                      className="flex-1 min-w-[160px] input w-auto font-mono text-sm"
                    />
                  ) : null}
                </div>
                {appLockMode === 'pin' ? (
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder={t("New 4\u20136 digit PIN")}
                    className="input font-mono text-sm"
                  />
                ) : (
                  <PatternPad value={appLockSecret} onChange={setAppLockSecret} label={t("New pattern (tap 4–9 unique dots)")} />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg(null);
                      try {
                        const body: Record<string, unknown> = {
                          enabled: true,
                          mode: appLockMode,
                          secret: appLockMode === 'pin' ? pinInput : appLockSecret,
                        };
                        if (currentUser.app_lock_enabled || currentUser.pin_enabled) {
                          body.currentSecret = appLockCurrentSecret;
                        }
                        const res = await apiFetch<{ enabled: boolean; mode: 'pin' | 'pattern' }>('/api/auth/app-lock/set', {
                          method: 'POST',
                          body: JSON.stringify(body),
                        });
                        onUserUpdated({
                          ...currentUser,
                          app_lock_enabled: res.enabled,
                          app_lock_mode: res.mode,
                          pin_enabled: res.enabled,
                        });
                        setPinInput('');
                        setAppLockSecret('');
                        setAppLockCurrentSecret('');
                        setFeedback(t('App Lock saved.'));
                      } catch (err) {
                        setErrorMsg((err as Error).message);
                      }
                    }}
                    className="btn btn-primary text-xs"
                  >
                    {currentUser.app_lock_enabled || currentUser.pin_enabled ? t('Update App Lock') : t('Enable App Lock')}
                  </button>
                  {(currentUser.app_lock_enabled || currentUser.pin_enabled) && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        try {
                          await apiFetch('/api/auth/app-lock/set', {
                            method: 'POST',
                            body: JSON.stringify({ enabled: false, currentSecret: appLockCurrentSecret }),
                          });
                          onUserUpdated({ ...currentUser, app_lock_enabled: false, app_lock_mode: null, pin_enabled: false });
                          setAppLockCurrentSecret('');
                          setFeedback(t('App Lock disabled.'));
                        } catch (err) {
                          setErrorMsg((err as Error).message);
                        }
                      }}
                      className="btn btn-secondary text-xs"
                    >
                      Disable
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'devices' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold">{t("Active Devices & Sessions")}</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={loadSecurityAndData}
                    className="px-3 py-2 text-xs border border-line rounded-xl font-medium inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                  <button
                    type="button"
                    onClick={onLogoutAll}
                    className="btn btn-danger text-xs"
                  >
                    {t('Log Out Everywhere')}
                  </button>
                </div>
              </div>

              {approvals.length > 0 && (
                <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                    Pending Trusted Device Approvals ({approvals.length})
                  </div>
                  {approvals.map((a) => (
                    <div key={a.id} className="p-3 rounded-xl surface border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold">
                          {a.device_name} ({a.device_os}) · <span className="uppercase font-mono accent-text">{a.purpose}</span>
                        </div>
                        <div className="text-ink-3 font-mono">
                          IP: {a.ip_addr} · Expires {formatTime(new Date(a.expires_at))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/auth/device-approvals/${a.id}/respond`, {
                              method: 'POST',
                              body: JSON.stringify({ decision: 'approved' }),
                            });
                            setFeedback(t('Device request approved.'));
                            await loadSecurityAndData();
                          }}
                          className="btn btn-primary text-xs"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/auth/device-approvals/${a.id}/respond`, {
                              method: 'POST',
                              body: JSON.stringify({ decision: 'rejected' }),
                            });
                            setFeedback(t('Device request rejected.'));
                            await loadSecurityAndData();
                          }}
                          className="btn btn-danger text-xs"
                        >
                          {t('Reject')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card overflow-hidden divide-y divide-line">
                {sessions.map((s) => (
                  <div key={s.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {s.device_name} {s.is_current && t('(Current Device)')}
                      </div>
                      <div className="text-xs font-mono text-ink-3 break-words">
                        {s.device_os} · {s.ip_addr} · Created {formatDateTime(new Date(s.created_at), lang)}
                      </div>
                    </div>
                    {!s.is_current && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/auth/sessions/${s.id}`, { method: 'DELETE' });
                          loadSecurityAndData();
                        }}
                        className="btn btn-danger text-xs"
                      >
                        {t('Revoke')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold">{t("Encrypted Backup & Restore")}</h1>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/backups', { method: 'POST', body: JSON.stringify({ label: `Snapshot ${formatDate(new Date(), lang, { day: 'numeric', month: 'short', year: 'numeric' })}` }) });
                    await loadSecurityAndData();
                    setFeedback(t('Encrypted snapshot created.'));
                  }}
                  className="btn btn-primary text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> {t('Create Backup Now')}
                </button>
              </div>
              <div className="space-y-3">
                {backups.map((b) => (
                  <div key={b.id} className="card p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{b.label}</div>
                      <div className="text-xs font-mono text-ink-3 truncate">
                        SHA-256: {b.encrypted_hash.slice(0, 18)}... · {b.item_count} records · {b.size_bytes} bytes
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/backups/${b.id}/restore`, { method: 'POST' });
                          setFeedback(t('Backup integrity verified and restored.'));
                        }}
                        className="px-3 py-1.5 text-xs btn btn-primary rounded-lg"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/backups/${b.id}`, { method: 'DELETE' });
                          loadSecurityAndData();
                        }}
                        aria-label={t('Delete backup {label}', { label: b.label })}
                        className="icon-btn hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'chatbackup' && (
            <ChatBackupView currentUser={currentUser} />
          )}

          {tab === 'storage' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t('settings.storage')}</h1>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="card p-4">
                  <div className="text-xs text-ink-3">{t("Uploaded Attachments")}</div>
                  <div className="text-2xl font-bold font-mono tabular-nums mt-1">{storage?.file_count ?? 0}</div>
                </div>
                <div className="card p-4">
                  <div className="text-xs text-ink-3">{t("Storage Footprint")}</div>
                  <div className="text-2xl font-bold font-mono tabular-nums mt-1">
                    {((storage?.attachments_bytes ?? 0) / 1024).toFixed(1)} KB
                  </div>
                </div>
                <div className="card p-4">
                  <div className="text-xs text-ink-3">{t("Messages Sent")}</div>
                  <div className="text-2xl font-bold font-mono tabular-nums mt-1">{storage?.message_count ?? 0}</div>
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t('settings.lowDataMode')}</span>
                <input
                  type="checkbox"
                  checked={settings.low_data_mode}
                  onChange={(e) => patchSettings({ low_data_mode: e.target.checked })}
                />
              </label>
              <div className="p-4 rounded-xl border border-line space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">{t('settings.dataSaver')}</div>
                    <div className="text-xs text-ink-3">
                      {shouldSuggestDataSaver(connectionType)
                        ? t('settings.dataSaverDesc')
                        : t('settings.dataSaverDesc')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={dataSaverEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setDataSaverEnabled(next);
                      try {
                        window.localStorage.setItem(`mp_data_saver_${currentUser.id}`, next ? '1' : '0');
                      } catch {
                        // ignore
                      }
                    }}
                    aria-label={t("Data saver mode")}
                  />
                </div>
                <div className="text-xs text-ink-3">
                  {t('settings.dataSaved', { bytes: formatSavedData(sessionSavedBytes) })}
                </div>
                <div className="text-xs text-ink-3">
                  Connection: {isWifiConnection(connectionType) ? t('Wi-Fi') : t('Mobile/unknown')}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-line space-y-2">
                <div className="text-sm font-medium">{t('Status duration')}</div>
                <select
                  defaultValue={(() => { try { return window.localStorage.getItem('mp_status_duration_hours') || '24'; } catch { return '24'; } })()}
                  onChange={(e) => {
                    try { window.localStorage.setItem('mp_status_duration_hours', e.target.value); } catch { /* ignore */ }
                  }}
                  className="input w-auto text-xs"
                  aria-label={t('Status duration')}
                >
                  <option value="6">6h</option>
                  <option value="12">12h</option>
                  <option value="24">24h</option>
                </select>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t('settings.autoDownload')}</span>
                <select
                  aria-label={t("Automatic media download")}
                  value={settings.auto_download}
                  onChange={(e) => patchSettings({ auto_download: e.target.value })}
                  className="input text-xs sm:w-auto sm:max-w-[240px]"
                >
                  <option value="always">{t("Always (Wi-Fi &amp; Mobile Data)")}</option>
                  <option value="wifi">{t("Wi-Fi Only")}</option>
                  <option value="never">{t("Manual Tap Only")}</option>
                </select>
              </div>
              <div className="p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">{t("Clear Local &amp; Cached Data")}</div>
                  <div className="text-xs text-ink-3">{t("Purges local draft caches, expired notification buffers, and search cache.")}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch<{ clearedNotifications?: number; clearedExpiredStatuses?: number }>('/api/storage/clear-cache', { method: 'POST' });
                    try {
                      Object.keys(localStorage)
                        .filter((k) => k.startsWith('mp_draft_'))
                        .forEach((k) => localStorage.removeItem(k));
                    } catch {
                      // ignore storage quota errors
                    }
                    await loadSecurityAndData();
                    setFeedback(t('Cleared {count} cached entries.', { count: (res.clearedNotifications || 0) + (res.clearedExpiredStatuses || 0) }));
                  }}
                  className="btn btn-secondary text-xs self-start sm:self-auto"
                >
                  {t('Clear Cache')}
                </button>
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t("Appearance & Theme")}</h1>
              <div className="grid grid-cols-3 gap-3">
                {(['light', 'dark', 'system'] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => patchSettings({ theme: th })}
                    className={`p-4 rounded-2xl border text-sm font-semibold capitalize ${
                      settings.theme === th ? 'border-[var(--accent-color)] bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] accent-text' : 'border-line'
                    }`}
                  >
                    {th} Theme
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t("Accent Color")}</span>
                <div className="flex items-center gap-2">
                  {['#2563eb', '#059669', '#7c3aed', '#d97706', '#e11d48'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={t('Accent color {hex}', { hex })}
                      onClick={() => patchSettings({ accent_color: hex })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        settings.accent_color === hex ? 'border-[var(--ink)] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t("Chat Wallpaper")}</span>
                <select
                  aria-label={t("Chat wallpaper")}
                  value={settings.chat_wallpaper || 'default'}
                  onChange={(e) => patchSettings({ chat_wallpaper: e.target.value })}
                  className="input w-auto text-xs"
                >
                  <option value="default">{t("Clean Neutral")}</option>
                  <option value="ocean">{t("Ocean Mist")}</option>
                  <option value="sage">{t("Emerald Sage")}</option>
                  <option value="warm">{t("Warm Paper")}</option>
                  <option value="midnight">{t("Deep Midnight")}</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t("Font Size")}</span>
                <select
                  aria-label={t("Font size")}
                  value={settings.font_size}
                  onChange={(e) => patchSettings({ font_size: e.target.value })}
                  className="input w-auto text-xs"
                >
                  <option value="sm">{t("Small")}</option>
                  <option value="md">{t("Default")}</option>
                  <option value="lg">{t("Large")}</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t("Display Density")}</span>
                <select
                  aria-label={t("Display density")}
                  value={settings.density}
                  onChange={(e) => patchSettings({ density: e.target.value })}
                  className="input w-auto text-xs"
                >
                  <option value="comfortable">{t("Comfortable")}</option>
                  <option value="compact">{t("Compact")}</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'language' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t('lang.title')}</h1>
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line">
                <span className="text-sm font-medium">{t("Interface Language")}</span>
                <select
                  aria-label={t("Interface language")}
                  value={settings.language}
                  onChange={(e) => {
                    const lang = e.target.value;
                    patchSettings({ language: lang });
                    const normalized = normalizeLang(lang);
                    setDeviceLanguage(normalized);
                    setStoredUserLanguage(currentUser.id, normalized);
                  }}
                  className="input w-auto text-xs"
                >
                  <option value="en">{t("English")}</option>
                  <option value="ss">{t("siSwati")}</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <span className="text-sm font-medium">{t("Right-to-Left (RTL) Layout")}</span>
                <input
                  type="checkbox"
                  checked={settings.rtl_enabled}
                  onChange={(e) => patchSettings({ rtl_enabled: e.target.checked })}
                />
              </label>
            </div>
          )}

          {tab === 'accessibility' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold">{t("Accessibility")}</h1>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <span className="text-sm font-medium">{t("High Contrast Mode")}</span>
                <input
                  type="checkbox"
                  checked={settings.high_contrast}
                  onChange={(e) => patchSettings({ high_contrast: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-line cursor-pointer">
                <span className="text-sm font-medium">{t("Reduced Motion")}</span>
                <input
                  type="checkbox"
                  checked={settings.reduced_motion}
                  onChange={(e) => patchSettings({ reduced_motion: e.target.checked })}
                />
              </label>

              <div className="card p-4 sm:p-5 space-y-3">
                <div className="font-semibold text-sm">{t('Read aloud language')}</div>
                <select
                  value={readAloudLang}
                  onChange={(e) => setReadAloudLang(e.target.value as 'ss' | 'en')}
                  className="input text-sm"
                >
                  <option value="ss">{t('siSwati')}</option>
                  <option value="en">{t('English')}</option>
                </select>
                <div className="space-y-1">
                  <span className="text-xs text-ink-3">{t('Speed')}</span>
                  <input
                    type="range"
                    min="0.5"
                    max="2"
                    step="0.1"
                    value={readAloudSpeed}
                    onChange={(e) => setReadAloudSpeed(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'encryption' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold">{t("Encryption")}</h1>
                <p className="text-sm text-ink-2 mt-1">
                  {t('Plain-language explanation of what Messenger Pro protects and what it does not.')}
                </p>
              </div>
              <div className="card p-4 sm:p-5 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-semibold">
                  <Lock className="w-4 h-4 text-emerald-600" /> {t('End-to-end encryption for 1:1 chats')}
                </div>
                <p className="text-ink-2">
                  {t('New messages in a 1:1 chat are locked on your device with X25519 key exchange and XChaCha20-Poly1305 authenticated encryption (libsodium). The server stores ciphertext only. When the other person has also opened Messenger Pro on a device with encryption keys, the chat shows "Encrypted" and text, photos and files are encrypted before they leave your device.')}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="card p-4 sm:p-5 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" /> What is protected
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-ink-2 text-xs">
                    <li>{t("Text of new 1:1 messages after both people have keys.")}</li>
                    <li>{t("Photos, voice notes and files in those chats: bytes are encrypted before upload, and the key travels inside the encrypted message.")}</li>
                    <li>{t("The message content and media are not readable by the server, database, storage bucket, or notification previews. Previews show \"Encrypted message\".")}</li>
                    <li>{t("Private keys are generated on your device and are never sent to the server. Only public keys are published.")}</li>
                    <li>{t("A safety number lets both people compare and confirm the same keys. A key-change warning appears in the chat when the other side's key changes.")}</li>
                  </ul>
                </div>
                <div className="card p-4 sm:p-5 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
                    <Shield className="w-4 h-4" /> What is not protected
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-ink-2 text-xs">
                    <li>{t("Metadata: who talks to whom, message times, message sizes, device and account identifiers, and online status.")}</li>
                    <li>{t("Contacts, profile details, phone numbers, groups, channels, polls, calls and older messages.")}</li>
                    <li>{t("Messages sent before both people had keys, and old legacy envelopes, stay readable and are labelled \"Not encrypted\".")}</li>
                    <li>{t("Your own device: private keys are kept in this browser/WebView storage, not a hardware keystore. Anyone who can use or copy this device profile may read your chats.")}</li>
                    <li>{t("Server-side search, AI tools, forwarding, editing and polls do not work on encrypted messages. The app blocks these actions instead of sending plaintext.")}</li>
                    <li>{t("No forward secrecy, no cross-device key backup, and no encrypted backup. A new device gets new keys and cannot decrypt old encrypted messages.")}</li>
                  </ul>
                </div>
              </div>
              <div className="card p-4 sm:p-5 space-y-2 text-xs text-ink-2">
                <div className="font-semibold text-sm">{t("How to check a chat")}</div>
                <p>{t("Open a 1:1 chat and tap the lock badge or the lock button next to the message box. Compare the 60-digit safety number with the other person on their device, then tap \"Confirm verified\". If their key changes later, a warning appears at the top of the chat until you compare the new number.")}</p>
                <p>{t("Group chats and channels are not end-to-end encrypted yet and are labelled \"Not encrypted\".")}</p>
              </div>
            </div>
          )}

          {tab === 'help' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold">{t("Help, Support & Release Info")}</h1>
                <button
                  type="button"
                  onClick={async () => {
                    const info = await apiFetch<NonNullable<typeof versionInfo>>('/api/app/version');
                    setVersionInfo(info);
                    setFeedback(
                      info.updateAvailable
                        ? `Update available on ${info.channel} channel.`
                        : `Messenger Pro v${info.currentVersion} is up to date (${info.channel}).`
                    );
                  }}
                  className="btn btn-primary text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> {t('Check for Updates')}
                </button>
              </div>
              <div className="card p-4 sm:p-5 space-y-2 text-sm">
                <div className="font-semibold">Messenger Pro v{versionInfo?.currentVersion || '1.0.0'}</div>
                <p className="text-ink-2">
                  Internet-only messaging with SMS-verified registration, WebAuthn passkeys, single-use trusted-device approvals, optional PIN/pattern App Lock, privacy-hashed contact discovery, WebSocket synchronization, and 1,000 tracked platform capabilities (MP-0001–MP-1000). SMS is used only when creating a new account; sign-in still requires a passkey or trusted device.
                </p>
                <p className="text-xs font-mono text-ink-3">
                  Support &amp; Security Incident Desk: Inspect live diagnostics and the 1,000-Feature Registry in the Admin &amp; Governance tab.
                </p>
              </div>
              {versionInfo && (
                <div className="card p-4 sm:p-5 space-y-3 text-xs">
                  <div className="font-semibold text-sm">
                    Version History (Channel: {versionInfo.channel} · Up to Date: {!versionInfo.updateAvailable ? t("Yes") : t('Update Available')})
                  </div>
                  {versionInfo.changelog.map((rel) => (
                    <div key={rel.version} className="space-y-1 border-t border-line pt-2">
                      <div className="font-mono font-semibold accent-text">v{rel.version} · {rel.date}</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-ink-2">
                        {rel.notes.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'securitycenter' && (
            <SecurityCenterView />
          )}

          {tab === 'tools' && (
            <ToolsView currentUserId={currentUser.id} />
          )}

          {tab === 'mediatools' && (
            <MediaToolsView />
          )}

          {tab === 'chattools' && (
            <ChatToolsView onOpenChat={(conversationId) => onOpenChat?.(conversationId)} />
          )}

          {tab === 'businesstools' && (
            <BusinessToolsView />
          )}

          {tab === 'appearancecenter' && (
            <AppearanceCenterView />
          )}

          {tab === 'groupadmin' && (
            <GroupAdminView />
          )}

          {tab === 'productivitycenter' && (
            <ProductivityCenterView currentUser={currentUser} />
          )}

          {tab === 'statussocialcenter' && (
            <StatusSocialCenterView currentUser={currentUser} />
          )}

          {tab === 'advancedsettings' && (
            <AdvancedSettingsView currentUser={currentUser} onLogoutAll={onLogoutAll} />
          )}

          {tab === 'platform' && (
            <PlatformView currentUser={currentUser} />
          )}

          {tab === 'searchreports' && (
            <SearchAndReportsView currentUser={currentUser} />
          )}

          {tab === 'aicenter' && (
            <AiCenterView currentUser={currentUser} />
          )}

          {tab === 'whatsapp' && (
            <WhatsAppImportView currentUser={currentUser} />
          )}
        </div>
      </div>
    </div>
  );
};
