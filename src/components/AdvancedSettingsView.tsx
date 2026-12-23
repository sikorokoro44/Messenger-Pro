import React, { useEffect, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import {
  Activity,
  Bot,
  Database,
  Download,
  HardDrive,
  KeyRound,
  Lock,
  Shield,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ChatBackupView } from './ChatBackupView';
import { AiAssistantView } from './AiAssistantView';
import { AdminDashboard } from './AdminDashboard';
import type { UserProfile } from '../lib/types';

interface AdvancedSettingsViewProps {
  currentUser: UserProfile;
  onLogoutAll?: () => void;
}

interface ExtrasSettings {
  data_mode: string;
  budget_mb: number;
  night_start: number;
  night_end: number;
}

interface SessionInfo {
  id: string;
  device_name: string;
  device_os: string;
  ip_addr: string;
  created_at: string;
  is_current?: boolean;
}

export const AdvancedSettingsView: React.FC<AdvancedSettingsViewProps> = ({ currentUser, onLogoutAll }) => {
  const t = useT();
  const lang = useLanguage().lang;
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'moderator';

  const [tab, setTab] = useState<'data' | 'backup' | 'ai' | 'admin' | 'account'>('data');

  // Data tab state
  const [settings, setSettings] = useState<ExtrasSettings | null>(null);
  const [modes, setModes] = useState<string[]>([]);
  const [budgets, setBudgets] = useState<number[]>([]);
  const [dataMode, setDataMode] = useState('normal');
  const [budgetMb, setBudgetMb] = useState(50);
  const [nightStart, setNightStart] = useState(22);
  const [nightEnd, setNightEnd] = useState(6);
  const [usage, setUsage] = useState<{ used_mb: number; text: string } | null>(null);
  const [storage, setStorage] = useState<{ file_count: number; attachments_bytes: number; message_count: number } | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [dataMsg, setDataMsg] = useState('');

  // Account tab state
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [accountMsg, setAccountMsg] = useState('');
  const [phoneInput, setPhoneInput] = useState(currentUser.phone_e164 || '');
  const [consent, setConsent] = useState<{ terms: boolean; privacy: boolean } | null>(null);
  const [linkedAccounts, setLinkedAccounts] = useState<Array<{ id: string; provider: string; provider_email?: string }>>([]);
  const [backupRuns, setBackupRuns] = useState<Array<{ id: string; label: string; created_at: string; item_count: number }>>([]);
  const [exportData, setExportData] = useState<Record<string, unknown> | null>(null);

  const loadData = async () => {
    setDataLoading(true);
    setDataError('');
    try {
      const [s, u, st] = await Promise.all([
        apiFetch<{ settings: ExtrasSettings; modes: string[]; budgets: number[] }>('/api/extras/settings'),
        apiFetch<{ used_mb: number; text: string }>('/api/extras/data-usage'),
        apiFetch<{ file_count: number; attachments_bytes: number; message_count: number }>('/api/storage/summary'),
      ]);
      setSettings(s.settings);
      setModes(s.modes || []);
      setBudgets(s.budgets || []);
      setDataMode(s.settings?.data_mode || 'normal');
      setBudgetMb(s.settings?.budget_mb || 50);
      setNightStart(s.settings?.night_start ?? 22);
      setNightEnd(s.settings?.night_end ?? 6);
      setUsage(u);
      setStorage(st);
    } catch (err) {
      setDataError((err as Error).message);
    } finally {
      setDataLoading(false);
    }
  };

  const loadAccount = async () => {
    setAccountLoading(true);
    setAccountError('');
    try {
      const summary = await apiFetch<{ sessions: SessionInfo[]; summary: { role?: string } }>('/api/account/summary');
      setSessions(Array.isArray(summary.sessions) ? summary.sessions : []);
      const c = await apiFetch<{ consent: { terms: boolean; privacy: boolean } }>('/api/account/consent').catch(() => null);
      if (c) setConsent(c.consent);
      const links = await apiFetch<{ links: Array<{ id: string; provider: string; provider_email?: string }> }>('/api/accounts/links').catch(() => ({ links: [] }));
      setLinkedAccounts(Array.isArray(links.links) ? links.links : []);
      const runs = await apiFetch<{ backups: Array<{ id: string; label: string; created_at: string; item_count: number }> }>('/api/backups').catch(() => ({ backups: [] }));
      setBackupRuns(Array.isArray(runs.backups) ? runs.backups : []);
    } catch (err) {
      setAccountError((err as Error).message);
    } finally {
      setAccountLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'data') void loadData();
    if (tab === 'account') void loadAccount();
  }, [tab]);

  const saveDataSettings = async () => {
    setDataMsg('');
    try {
      await apiFetch('/api/extras/settings', {
        method: 'PUT',
        body: JSON.stringify({ data_mode: dataMode, budget_mb: budgetMb, night_start: nightStart, night_end: nightEnd }),
      });
      setDataMsg(t('advanced.saveSettings'));
      await loadData();
    } catch (err) {
      setDataError((err as Error).message);
    }
  };

  const clearCache = async () => {
    setDataMsg('');
    try {
      const res = await apiFetch<{ clearedNotifications: number; clearedExpiredStatuses: number }>('/api/storage/clear-cache', { method: 'POST' });
      setDataMsg(`${t('advanced.clearedNotifications')}: ${res.clearedNotifications}; ${t('advanced.clearedStatuses')}: ${res.clearedExpiredStatuses}`);
      await loadData();
    } catch (err) {
      setDataError((err as Error).message);
    }
  };

  const signOutOthers = async () => {
    if (!window.confirm(t('advanced.confirmSignOut'))) return;
    try {
      for (const s of sessions) {
        if (!s.is_current) {
          await apiFetch(`/api/auth/sessions/${s.id}`, { method: 'DELETE' });
        }
      }
      setAccountMsg(t('advanced.signOutOthers'));
      await loadAccount();
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const requestDeleteAccount = async () => {
    if (!window.confirm(t('advanced.confirmDelete'))) return;
    try {
      await apiFetch('/api/account/delete-request', { method: 'POST' });
      setAccountMsg(t('advanced.deleteAccount'));
      await loadAccount();
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const cancelDeleteAccount = async () => {
    try {
      await apiFetch('/api/account/delete-request', { method: 'DELETE' });
      setAccountMsg(t('advanced.restoreAccount'));
      await loadAccount();
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const changePhone = async () => {
    try {
      await apiFetch('/api/account/phone-change', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput }),
      });
      setAccountMsg(t('advanced.changePhone'));
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const downloadData = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/privacy/export');
      setExportData(data);
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const createBackup = async () => {
    try {
      await apiFetch('/api/backups', { method: 'POST', body: JSON.stringify({ label: 'Manual Encrypted Backup' }) });
      setAccountMsg(t('advanced.backupNow'));
      await loadAccount();
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const restoreBackup = async (id: string) => {
    try {
      await apiFetch(`/api/backups/${id}/restore`, { method: 'POST' });
      setAccountMsg(t('advanced.restore'));
    } catch (err) {
      setAccountError((err as Error).message);
    }
  };

  const tabs = [
    { id: 'data', label: t('advanced.tabData'), icon: HardDrive },
    { id: 'backup', label: t('advanced.tabBackup'), icon: Database },
    { id: 'ai', label: t('advanced.tabAi'), icon: Bot },
    ...(isAdmin ? [{ id: 'admin', label: t('advanced.tabAdmin'), icon: Shield }] : []),
    { id: 'account', label: t('advanced.tabAccount'), icon: User },
  ] as Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }>;

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">{t('advanced.title')}</h1>
          <p className="text-sm text-ink-3">{t('advanced.subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl surface-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition ${tab === item.id ? 'bg-[var(--surface)] text-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'data' && (
          <div className="space-y-4">
            {dataLoading && <p className="text-sm text-ink-2">{t('Loading...')}</p>}
            {dataError && <p className="text-sm text-red-500">{dataError}</p>}
            {dataMsg && <p className="text-sm text-green-600">{dataMsg}</p>}

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.dataMode')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="block text-ink-3 mb-1">{t('advanced.dataMode')}</span>
                  <select className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={dataMode} onChange={(e) => setDataMode(e.target.value)}>
                    {(modes.length ? modes : ['normal', 'data_saver', 'wifi_only']).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="block text-ink-3 mb-1">{t('advanced.budget')}</span>
                  <select className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={budgetMb} onChange={(e) => setBudgetMb(Number(e.target.value))}>
                    {(budgets.length ? budgets : [25, 50, 100]).map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="block text-ink-3 mb-1">{t('advanced.nightStart')}</span>
                  <input type="number" min={0} max={23} className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={nightStart} onChange={(e) => setNightStart(Number(e.target.value))} />
                </label>
                <label className="text-sm">
                  <span className="block text-ink-3 mb-1">{t('advanced.nightEnd')}</span>
                  <input type="number" min={0} max={23} className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]" value={nightEnd} onChange={(e) => setNightEnd(Number(e.target.value))} />
                </label>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={saveDataSettings} className="btn btn-primary text-sm">{t('advanced.saveSettings')}</button>
                <button type="button" onClick={clearCache} className="btn btn-secondary text-sm">{t('advanced.clearCache')}</button>
              </div>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('advanced.dataUsage')}</h2>
              {usage && <p className="text-sm text-ink-2">{usage.text} MB</p>}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('advanced.storageSummary')}</h2>
              {storage && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div className="surface-2 rounded-lg p-3">
                    <div className="text-ink-3">{t('advanced.files')}</div>
                    <div className="font-semibold">{storage.file_count}</div>
                  </div>
                  <div className="surface-2 rounded-lg p-3">
                    <div className="text-ink-3">{t('advanced.attachmentsBytes')}</div>
                    <div className="font-semibold">{storage.attachments_bytes}</div>
                  </div>
                  <div className="surface-2 rounded-lg p-3">
                    <div className="text-ink-3">{t('advanced.messages')}</div>
                    <div className="font-semibold">{storage.message_count}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'backup' && (
          <div className="space-y-4">
            <ChatBackupView currentUser={currentUser} />
            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.backupStatus')}</h2>
              <button type="button" onClick={createBackup} className="btn btn-primary text-sm">{t('advanced.backupNow')}</button>
              <div className="space-y-2">
                {backupRuns.map((b) => (
                  <div key={b.id} className="surface-2 rounded-lg p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{b.label}</div>
                      <div className="text-xs text-ink-3">{formatDateTime(new Date(b.created_at), lang)} · {b.item_count} items</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => restoreBackup(b.id)} className="btn btn-secondary text-xs">{t('advanced.restore')}</button>
                    </div>
                  </div>
                ))}
                {backupRuns.length === 0 && <p className="text-sm text-ink-2">{t('No backups yet.')}</p>}
              </div>
              <button type="button" onClick={downloadData} className="btn btn-secondary text-sm flex items-center gap-2">
                <Download className="w-4 h-4" />
                {t('advanced.downloadData')}
              </button>
              {exportData && (
                <pre className="text-xs overflow-auto max-h-40 surface-2 p-2 rounded">{JSON.stringify(exportData, null, 2)}</pre>
              )}
            </div>
          </div>
        )}

        {tab === 'ai' && (
          <AiAssistantView />
        )}

        {tab === 'admin' && isAdmin && (
          <AdminDashboard currentUser={currentUser} />
        )}

        {tab === 'account' && (
          <div className="space-y-4">
            {accountLoading && <p className="text-sm text-ink-2">{t('Loading...')}</p>}
            {accountError && <p className="text-sm text-red-500">{accountError}</p>}
            {accountMsg && <p className="text-sm text-green-600">{accountMsg}</p>}

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.twoStep')}</h2>
              <p className="text-sm text-ink-2">{currentUser.totp_enabled ? t('Enabled') : t('Disabled')}</p>
            </div>

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.sessions')}</h2>
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div key={s.id} className="surface-2 rounded-lg p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">{s.device_name} {s.is_current ? t('(Current Device)') : ''}</div>
                      <div className="text-xs text-ink-3">{s.device_os} · {s.ip_addr} · {formatDateTime(new Date(s.created_at), lang)}</div>
                    </div>
                    {!s.is_current && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/auth/sessions/${s.id}`, { method: 'DELETE' });
                          await loadAccount();
                        }}
                        className="btn btn-danger text-xs"
                      >
                        {t('Revoke')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={signOutOthers} className="btn btn-secondary text-sm">{t('advanced.signOutOthers')}</button>
            </div>

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.changePhone')}</h2>
              <input
                className="w-full px-3 py-2 rounded-lg border border-line bg-[var(--surface)]"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+1234567890"
              />
              <button type="button" onClick={changePhone} className="btn btn-primary text-sm">{t('advanced.changePhone')}</button>
            </div>

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.linkedAccounts')}</h2>
              {linkedAccounts.length === 0 && <p className="text-sm text-ink-2">{t('No linked accounts.')}</p>}
              {linkedAccounts.map((l) => (
                <div key={l.id} className="surface-2 rounded-lg p-3 text-sm">
                  {l.provider} {l.provider_email ? `· ${l.provider_email}` : ''}
                </div>
              ))}
            </div>

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold">{t('advanced.consentTerms')} / {t('advanced.consentPrivacy')}</h2>
              <p className="text-sm text-ink-2">
                {t('advanced.consentTerms')}: {consent?.terms ? '✓' : '✗'} · {t('advanced.consentPrivacy')}: {consent?.privacy ? '✓' : '✗'}
              </p>
            </div>

            <div className="card p-4 space-y-3">
              <h2 className="font-display text-lg font-bold text-red-600">{t('advanced.deleteAccount')}</h2>
              <div className="flex gap-2">
                <button type="button" onClick={requestDeleteAccount} className="btn btn-danger text-sm">{t('advanced.deactivateAccount')}</button>
                <button type="button" onClick={cancelDeleteAccount} className="btn btn-secondary text-sm">{t('advanced.restoreAccount')}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
