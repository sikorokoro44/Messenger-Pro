import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, formatDateTime } from '../i18n';

interface CheckupData {
  score: number;
  level: string;
  tips: string[];
}

interface MatrixData {
  matrix: Record<string, string>;
  keys: string[];
  audiences: string[];
}

interface PrivacyListMember {
  user_id: string;
  display_name?: string;
  username?: string;
}

interface PrivacyListRecord {
  id: string;
  name: string;
  created_at?: string;
  members: PrivacyListMember[];
}

interface ContactLite {
  contact_user_id: string;
  display_name?: string;
  phone_e164?: string;
}

interface ExceptionRecord {
  id: string;
  kind: string;
  target_id?: string;
  mode: string;
  display_name?: string;
}

interface RetentionData {
  days: number;
  choices: number[];
}

interface ConsentRecord {
  kind: string;
  text?: string;
  granted: boolean;
  updated_at?: string | null;
}

interface SessionRecord {
  id: string;
  device_name?: string;
  device_os?: string;
  created_at?: string;
  current?: boolean;
}

interface BlockedPerson {
  user_id: string;
  name: string;
  phone: string;
}

interface LockSettings {
  enabled: boolean;
  mode?: string;
  timeout_sec: number;
  choices: number[];
  failed_attempts?: number;
}

interface LockActivityRecord {
  id?: string;
  kind: string;
  severity?: string;
  detail?: string;
  created_at?: string;
  text?: string;
}

interface LockActivityData {
  activity: LockActivityRecord[];
  last_active?: string | null;
}

interface SecurityEventRecord {
  kind: string;
  severity?: string;
  detail?: string;
  created_at?: string;
  text?: string;
}

interface DashboardData {
  events: SecurityEventRecord[];
  open_incidents: number;
  tips?: string[];
}

interface HealthData {
  health: { score: number; level: string; open: string[] };
  checks?: Array<{ key: string; ok: boolean; weight?: number }>;
  sessions?: number;
}

interface ConfigCheckData {
  configured: Array<{ name: string; set: boolean }>;
  secrets_in_repo?: boolean;
}

interface IncidentRecord {
  id: string;
  kind?: string;
  body?: string;
  status?: string;
  created_at?: string;
}

interface NotificationRecord {
  id?: string;
  kind: string;
  title?: string;
  severity?: string;
  created_at?: string;
  important?: boolean;
}

interface BackupData {
  version?: number;
  exported_at?: string;
}

type LoadKey =
  | 'checkup'
  | 'matrix'
  | 'lists'
  | 'exceptions'
  | 'retention'
  | 'consents'
  | 'sessions'
  | 'blocks'
  | 'lock'
  | 'security';

const LOAD_KEYS: LoadKey[] = [
  'checkup',
  'matrix',
  'lists',
  'exceptions',
  'retention',
  'consents',
  'sessions',
  'blocks',
  'lock',
  'security',
];

const DEFAULT_AUDIENCES = ['everyone', 'contacts', 'nobody', 'custom'];
const DEFAULT_RETENTION_CHOICES = [0, 30, 90, 365];
const DEFAULT_LOCK_CHOICES = [0, 30, 60, 300, 900];
const PRIVACY_KEYS_KNOWN = [
  'last_seen',
  'online_status',
  'profile_photo',
  'bio',
  'status',
  'read_receipts',
  'typing_indicator',
  'group_invites',
  'contact_discovery',
  'phone_number',
];
const CONSENT_KINDS_KNOWN = ['terms', 'privacy', 'analytics', 'marketing'];
const EVENT_KINDS_KNOWN = [
  'login',
  'login_failed',
  'new_device',
  'device_removed',
  'password_changed',
  'totp_enabled',
  'totp_disabled',
  'lock_failed',
  'lock_changed',
  'privacy_changed',
  'export_requested',
  'delete_requested',
  'report_sent',
];
const CHECKUP_TIP_KEYS: Record<string, string> = {
  'Limit who can see your last seen time': 'security.tip.lastSeen',
  'Limit who can see your profile photo': 'security.tip.profilePhoto',
  'Limit who can see your about text': 'security.tip.about',
  'Turn on the screenshot warning': 'security.tip.screenshot',
  'Set a default timer for disappearing messages': 'security.tip.disappearing',
};

const initialLoading = (): Record<LoadKey, boolean> => {
  const out = {} as Record<LoadKey, boolean>;
  for (const key of LOAD_KEYS) out[key] = true;
  return out;
};

const initialErrors = (): Record<LoadKey, string> => {
  const out = {} as Record<LoadKey, string>;
  for (const key of LOAD_KEYS) out[key] = '';
  return out;
};

export const SecurityCenterView: React.FC = () => {
  const t = useT();
  const { lang } = useLanguage();

  const [loading, setLoading] = useState<Record<LoadKey, boolean>>(initialLoading);
  const [errors, setErrors] = useState<Record<LoadKey, string>>(initialErrors);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [checkup, setCheckup] = useState<CheckupData | null>(null);
  const [matrix, setMatrix] = useState<Record<string, string>>({});
  const [matrixKeys, setMatrixKeys] = useState<string[]>([]);
  const [audiences, setAudiences] = useState<string[]>(DEFAULT_AUDIENCES);

  const [lists, setLists] = useState<PrivacyListRecord[]>([]);
  const [contacts, setContacts] = useState<ContactLite[]>([]);
  const [listName, setListName] = useState('');
  const [memberChoice, setMemberChoice] = useState<Record<string, string>>({});

  const [exceptions, setExceptions] = useState<ExceptionRecord[]>([]);
  const [retentionDays, setRetentionDays] = useState(0);
  const [retentionChoices, setRetentionChoices] = useState<number[]>(DEFAULT_RETENTION_CHOICES);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [blocks, setBlocks] = useState<BlockedPerson[]>([]);

  const [lockSettings, setLockSettings] = useState<LockSettings | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockTimeout, setLockTimeout] = useState(60);
  const [lockActivity, setLockActivity] = useState<LockActivityRecord[]>([]);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [configCheck, setConfigCheck] = useState<ConfigCheckData | null>(null);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [backup, setBackup] = useState<BackupData | null>(null);

  const [exportText, setExportText] = useState('');
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const formatWhen = (value?: string | null): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return formatDateTime(date, lang);
  };

  const privacyLabel = (key: string): string =>
    PRIVACY_KEYS_KNOWN.includes(key) ? t(`security.privacyKey.${key}`) : key;

  const audienceLabel = (value: string): string =>
    DEFAULT_AUDIENCES.includes(value) ? t(`security.audience.${value}`) : value;

  const consentLabel = (consent: ConsentRecord): string =>
    CONSENT_KINDS_KNOWN.includes(consent.kind) ? t(`security.consent.${consent.kind}`) : consent.text || consent.kind;

  const eventLabel = (kind: string): string =>
    EVENT_KINDS_KNOWN.includes(kind) ? t(`security.event.${kind}`) : t('security.event.other');

  const levelLabel = (level: string): string =>
    ['high', 'medium', 'low'].includes(level) ? t(`security.level.${level}`) : t('security.level.low');

  const retentionLabel = (days: number): string =>
    days === 0 ? t('security.retention.off') : t('security.retention.days', { days });

  const timeoutLabel = (seconds: number): string => {
    if (seconds === 0) return t('security.lock.immediately');
    if (seconds < 60) return t('security.lock.seconds', { seconds });
    return t('security.lock.minutes', { minutes: Math.round(seconds / 60) });
  };

  const tipLabel = (tip: string): string => t(CHECKUP_TIP_KEYS[tip] || 'security.tip.generic');

  const setGroupLoading = (key: LoadKey, value: boolean): void => {
    setLoading((current) => ({ ...current, [key]: value }));
  };

  const setGroupError = (key: LoadKey, value: string): void => {
    setErrors((current) => ({ ...current, [key]: value }));
  };

  const loadGroup = async (key: LoadKey, work: () => Promise<void>): Promise<void> => {
    setGroupLoading(key, true);
    setGroupError(key, '');
    try {
      await work();
    } catch {
      setGroupError(key, t('security.loadError'));
    } finally {
      setGroupLoading(key, false);
    }
  };

  const loadCheckup = (): Promise<void> =>
    loadGroup('checkup', async () => {
      const [base, result] = await Promise.all([
        apiFetch<{ settings?: Record<string, unknown> }>('/api/privacy'),
        apiFetch<{ checkup: CheckupData }>('/api/privacy/checkup'),
      ]);
      void base;
      setCheckup(result.checkup || { score: 0, level: 'low', tips: [] });
    });

  const loadMatrix = (): Promise<void> =>
    loadGroup('matrix', async () => {
      const data = await apiFetch<MatrixData>('/api/privacy/matrix');
      setMatrix(data.matrix && typeof data.matrix === 'object' ? data.matrix : {});
      setMatrixKeys(Array.isArray(data.keys) ? data.keys : Object.keys(data.matrix || {}));
      setAudiences(Array.isArray(data.audiences) && data.audiences.length ? data.audiences : DEFAULT_AUDIENCES);
    });

  const loadLists = (): Promise<void> =>
    loadGroup('lists', async () => {
      const [listData, contactData] = await Promise.all([
        apiFetch<{ lists: PrivacyListRecord[] }>('/api/privacy/lists'),
        apiFetch<{ contacts: ContactLite[] }>('/api/contacts').catch(() => ({ contacts: [] as ContactLite[] })),
      ]);
      setLists(Array.isArray(listData.lists) ? listData.lists : []);
      setContacts(Array.isArray(contactData.contacts) ? contactData.contacts : []);
    });

  const loadExceptions = (): Promise<void> =>
    loadGroup('exceptions', async () => {
      const data = await apiFetch<{ exceptions: ExceptionRecord[] }>('/api/privacy/exceptions');
      setExceptions(Array.isArray(data.exceptions) ? data.exceptions : []);
    });

  const loadRetention = (): Promise<void> =>
    loadGroup('retention', async () => {
      const data = await apiFetch<RetentionData>('/api/privacy/retention');
      setRetentionDays(Number(data.days) || 0);
      setRetentionChoices(Array.isArray(data.choices) && data.choices.length ? data.choices.map(Number) : DEFAULT_RETENTION_CHOICES);
    });

  const loadConsents = (): Promise<void> =>
    loadGroup('consents', async () => {
      const data = await apiFetch<{ consents: ConsentRecord[] }>('/api/privacy/consents');
      setConsents(Array.isArray(data.consents) ? data.consents : []);
    });

  const loadSessions = (): Promise<void> =>
    loadGroup('sessions', async () => {
      const data = await apiFetch<{ sessions: SessionRecord[] }>('/api/privacy/sessions');
      setSessions(Array.isArray(data.sessions) ? data.sessions : []);
    });

  const loadBlocks = (): Promise<void> =>
    loadGroup('blocks', async () => {
      const data = await apiFetch<{ blocked: BlockedPerson[] }>('/api/privacy/blocks');
      setBlocks(Array.isArray(data.blocked) ? data.blocked : []);
    });

  const loadLock = (): Promise<void> =>
    loadGroup('lock', async () => {
      const [settings, activity] = await Promise.all([
        apiFetch<LockSettings>('/api/security/lock/settings'),
        apiFetch<LockActivityData>('/api/security/lock/activity'),
      ]);
      setLockSettings(settings);
      setLockEnabled(Boolean(settings.enabled));
      setLockTimeout(Number(settings.timeout_sec) || 0);
      setLockActivity(Array.isArray(activity.activity) ? activity.activity : []);
    });

  const loadSecurity = (): Promise<void> =>
    loadGroup('security', async () => {
      const [dash, healthData, eventsData, configData, incidentsData, notificationsData, backupData] = await Promise.all([
        apiFetch<DashboardData>('/api/security/dashboard'),
        apiFetch<HealthData>('/api/security/health'),
        apiFetch<{ events: SecurityEventRecord[] }>('/api/security/events?limit=20'),
        apiFetch<ConfigCheckData>('/api/security/config-check'),
        apiFetch<{ incidents: IncidentRecord[] }>('/api/security/incidents'),
        apiFetch<{ notifications: NotificationRecord[] }>('/api/security/notifications'),
        apiFetch<BackupData>('/api/security/settings/backup'),
      ]);
      setDashboard(dash);
      setHealth(healthData);
      setSecurityEvents(Array.isArray(eventsData.events) ? eventsData.events : []);
      setConfigCheck(configData);
      setIncidents(Array.isArray(incidentsData.incidents) ? incidentsData.incidents : []);
      setNotifications(Array.isArray(notificationsData.notifications) ? notificationsData.notifications : []);
      setBackup(backupData);
    });

  useEffect(() => {
    void loadCheckup();
    void loadMatrix();
    void loadLists();
    void loadExceptions();
    void loadRetention();
    void loadConsents();
    void loadSessions();
    void loadBlocks();
    void loadLock();
    void loadSecurity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('security.error'));
    } finally {
      setBusy('');
    }
  };

  const saveMatrixValue = async (key: string, audience: string): Promise<void> => {
    await runAction(`matrix-${key}`, async () => {
      const data = await apiFetch<{ matrix?: Record<string, string> }>(`/api/privacy/matrix/${encodeURIComponent(key)}`, {
        method: 'PUT',
        body: JSON.stringify({ audience }),
      });
      setMatrix((current) => (data.matrix && typeof data.matrix === 'object' ? data.matrix : { ...current, [key]: audience }));
      setNotice(t('security.matrix.saved'));
    });
  };

  const saveLockSettings = async (): Promise<void> => {
    await runAction('lock-save', async () => {
      await apiFetch('/api/security/lock/settings', {
        method: 'PUT',
        body: JSON.stringify({ enabled: lockEnabled, timeout_sec: Number(lockTimeout) || 0 }),
      });
      await loadLock();
      setNotice(t('security.saved'));
    });
  };

  const signOutOtherDevices = async (): Promise<void> => {
    setConfirmSignOut(false);
    await runAction('signout-others', async () => {
      const result = await apiFetch<{ signed_out?: number }>('/api/privacy/sessions/sign-out-others', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      await loadSessions();
      setNotice(t('security.lock.signedOut', { count: Number(result.signed_out) || 0 }));
    });
  };

  const toggleConsent = async (consent: ConsentRecord, granted: boolean): Promise<void> => {
    await runAction(`consent-${consent.kind}`, async () => {
      await apiFetch(`/api/privacy/consents/${encodeURIComponent(consent.kind)}`, {
        method: 'PUT',
        body: JSON.stringify({ granted }),
      });
      setConsents((current) => current.map((item) => (item.kind === consent.kind ? { ...item, granted } : item)));
      setNotice(t('security.saved'));
    });
  };

  const saveRetention = async (): Promise<void> => {
    await runAction('retention-save', async () => {
      const result = await apiFetch<{ days?: number }>('/api/privacy/retention', {
        method: 'PUT',
        body: JSON.stringify({ days: Number(retentionDays) || 0 }),
      });
      setRetentionDays(Number(result.days) || Number(retentionDays) || 0);
      setNotice(t('security.retention.saved'));
    });
  };

  const unblockPerson = async (userId: string): Promise<void> => {
    await runAction(`unblock-${userId}`, async () => {
      await apiFetch(`/api/privacy/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' });
      setBlocks((current) => current.filter((person) => person.user_id !== userId));
      setNotice(t('security.blocks.unblocked'));
    });
  };

  const removeException = async (id: string): Promise<void> => {
    await runAction(`exception-${id}`, async () => {
      await apiFetch(`/api/privacy/exceptions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setExceptions((current) => current.filter((item) => item.id !== id));
      setNotice(t('security.exceptions.removed'));
    });
  };

  const createList = async (): Promise<void> => {
    if (!listName.trim()) {
      setActionError(t('security.required'));
      return;
    }
    await runAction('list-create', async () => {
      await apiFetch('/api/privacy/lists', {
        method: 'POST',
        body: JSON.stringify({ name: listName.trim() }),
      });
      setListName('');
      await loadLists();
      setNotice(t('security.lists.created'));
    });
  };

  const addListMember = async (list: PrivacyListRecord): Promise<void> => {
    const picked = String(memberChoice[list.id] ?? '').trim();
    if (!picked) {
      setActionError(t('security.lists.choosePerson'));
      return;
    }
    await runAction(`list-member-${list.id}`, async () => {
      const existing = Array.isArray(list.members) ? list.members.map((member) => member.user_id) : [];
      const userIds = Array.from(new Set([...existing, picked]));
      await apiFetch(`/api/privacy/lists/${encodeURIComponent(list.id)}/members`, {
        method: 'PUT',
        body: JSON.stringify({ user_ids: userIds }),
      });
      setMemberChoice((current) => ({ ...current, [list.id]: '' }));
      await loadLists();
      setNotice(t('security.lists.memberAdded'));
    });
  };

  const exportMyData = async (): Promise<void> => {
    setBusy('export');
    setNotice(t('security.export.working'));
    setActionError('');
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/privacy/export');
      const text = JSON.stringify(data, null, 2);
      setExportText(text);
      try {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'messenger-pro-export.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        // The export text is still shown below if download is blocked.
      }
      setNotice(t('security.export.done'));
    } catch {
      setActionError(t('security.export.error'));
    } finally {
      setBusy('');
    }
  };

  const renderState = (key: LoadKey, loader: () => Promise<void>, empty?: boolean) => {
    if (loading[key]) {
      return <p role="status" className="text-sm text-ink-2">{t('security.loading')}</p>;
    }
    if (errors[key]) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{errors[key]}</p>
          <button type="button" onClick={() => void loader()} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('security.retry')}
          </button>
        </div>
      );
    }
    if (empty) {
      return <p className="text-sm text-ink-3">{t('security.empty')}</p>;
    }
    return null;
  };

  const recentEvents = (dashboard?.events || securityEvents || []).slice(0, 5);
  const configuredCount = (configCheck?.configured || []).filter((item) => item.set).length;
  const configuredTotal = (configCheck?.configured || []).length;

  return (
    <div className="w-full space-y-4" data-testid="security-center-view">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold">{t('security.title')}</h1>
        <p className="text-sm text-ink-2">{t('security.subtitle')}</p>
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

      {/* Privacy checkup */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.checkup.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.checkup.desc')}</p>
        </div>
        {renderState('checkup', loadCheckup, !loading.checkup && !errors.checkup && !checkup)}
        {!loading.checkup && !errors.checkup && checkup && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
              <span className="text-sm font-medium">{t('security.checkup.score', { score: checkup.score })}</span>
              <span className="text-sm font-bold accent-text">{levelLabel(checkup.level)}</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: `${Math.max(0, Math.min(100, Number(checkup.score) || 0))}%` }} />
            </div>
            {checkup.tips.length === 0 ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-300">{t('security.checkup.good')}</p>
            ) : (
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">{t('security.checkup.tips')}</h3>
                <ul className="list-disc pl-5 space-y-1 text-sm text-ink-2">
                  {checkup.tips.map((tip, index) => (
                    <li key={`${tip}-${index}`}>{tipLabel(tip)}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Privacy matrix */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.matrix.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.matrix.desc')}</p>
        </div>
        {renderState('matrix', loadMatrix, !loading.matrix && !errors.matrix && matrixKeys.length === 0)}
        {!loading.matrix && !errors.matrix && matrixKeys.length > 0 && (
          <div className="space-y-2">
            {matrixKeys.map((key) => (
              <div key={key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-line p-3">
                <span className="text-sm font-medium">{privacyLabel(key)}</span>
                <select
                  className="input min-h-[44px] w-full sm:w-auto text-sm"
                  aria-label={privacyLabel(key)}
                  value={matrix[key] || 'contacts'}
                  disabled={busy === `matrix-${key}`}
                  onChange={(e) => void saveMatrixValue(key, e.target.value)}
                >
                  {audiences.map((audience) => (
                    <option key={audience} value={audience}>
                      {audienceLabel(audience)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lock and screen protection */}
      <section className="card p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.lock.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.lock.desc')}</p>
        </div>
        {renderState('lock', loadLock, !loading.lock && !errors.lock && !lockSettings)}
        {!loading.lock && !errors.lock && lockSettings && (
          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('security.lock.enabled')}</span>
              <input
                type="checkbox"
                className="w-5 h-5"
                checked={lockEnabled}
                onChange={(e) => setLockEnabled(e.target.checked)}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('security.lock.timeout')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={lockTimeout}
                onChange={(e) => setLockTimeout(Number(e.target.value))}
              >
                {(Array.isArray(lockSettings.choices) && lockSettings.choices.length ? lockSettings.choices : DEFAULT_LOCK_CHOICES).map((choice) => (
                  <option key={choice} value={choice}>
                    {timeoutLabel(Number(choice))}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void saveLockSettings()}
              disabled={busy === 'lock-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'lock-save' ? t('security.saving') : t('security.save')}
            </button>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{t('security.lock.activity')}</h3>
              {lockActivity.length === 0 ? (
                <p className="text-sm text-ink-3">{t('security.lock.noActivity')}</p>
              ) : (
                <ul className="space-y-1">
                  {lockActivity.slice(0, 10).map((item, index) => (
                    <li key={`${item.id || item.kind}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2 text-xs">
                      <span className="text-ink-2">{eventLabel(item.kind)}</span>
                      <span className="text-ink-3 shrink-0">{formatWhen(item.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {renderState('sessions', loadSessions, !loading.sessions && !errors.sessions && sessions.length === 0)}
        {!loading.sessions && !errors.sessions && sessions.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t('security.lock.sessions')}</h3>
            <ul className="space-y-1">
              {sessions.map((session) => (
                <li key={session.id} className="rounded-lg border border-line p-2 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-2 break-words">{session.device_name || session.device_os || session.id}</span>
                    {session.current && <span className="accent-text font-semibold shrink-0">{t('security.lock.currentDevice')}</span>}
                  </div>
                  <div className="text-ink-3">{formatWhen(session.created_at)}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button
          type="button"
          onClick={() => setConfirmSignOut(true)}
          disabled={busy === 'signout-others'}
          className="btn btn-secondary min-h-[48px] w-full text-sm border-red-200 text-red-700 dark:text-red-300"
        >
          {busy === 'signout-others' ? t('security.saving') : t('security.lock.signOutOthers')}
        </button>
      </section>

      {/* Consents */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.consents.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.consents.desc')}</p>
        </div>
        {renderState('consents', loadConsents, !loading.consents && !errors.consents && consents.length === 0)}
        {!loading.consents && !errors.consents && consents.length > 0 && (
          <div className="space-y-2">
            {consents.map((consent) => (
              <label key={consent.kind} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
                <span className="text-sm font-medium">{consentLabel(consent)}</span>
                <input
                  type="checkbox"
                  className="w-5 h-5 shrink-0"
                  checked={consent.granted}
                  disabled={busy === `consent-${consent.kind}`}
                  onChange={(e) => void toggleConsent(consent, e.target.checked)}
                />
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Retention */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.retention.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.retention.desc')}</p>
        </div>
        {renderState('retention', loadRetention, !loading.retention && !errors.retention && !retentionChoices.length)}
        {!loading.retention && !errors.retention && retentionChoices.length > 0 && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('security.retention.title')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
              >
                {retentionChoices.map((days) => (
                  <option key={days} value={days}>
                    {retentionLabel(Number(days))}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void saveRetention()}
              disabled={busy === 'retention-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'retention-save' ? t('security.saving') : t('security.save')}
            </button>
          </div>
        )}
      </section>

      {/* Blocked people */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.blocks.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.blocks.desc')}</p>
        </div>
        {renderState('blocks', loadBlocks, !loading.blocks && !errors.blocks && blocks.length === 0)}
        {!loading.blocks && !errors.blocks && blocks.length > 0 && (
          <ul className="space-y-2">
            {blocks.map((person) => (
              <li key={person.user_id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium break-words">{person.name}</div>
                  {person.phone && <div className="text-xs text-ink-3">{person.phone}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => void unblockPerson(person.user_id)}
                  disabled={busy === `unblock-${person.user_id}`}
                  className="btn btn-secondary min-h-[44px] text-xs shrink-0"
                >
                  {busy === `unblock-${person.user_id}` ? t('security.saving') : t('security.blocks.unblock')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy exceptions */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.exceptions.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.exceptions.desc')}</p>
        </div>
        {renderState('exceptions', loadExceptions, !loading.exceptions && !errors.exceptions && exceptions.length === 0)}
        {!loading.exceptions && !errors.exceptions && exceptions.length > 0 && (
          <ul className="space-y-2">
            {exceptions.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium break-words">{item.display_name || item.target_id || ''}</div>
                  <div className="text-xs text-ink-2">{privacyLabel(item.kind)}</div>
                  <div className="text-xs text-ink-3">{item.mode === 'block' ? t('security.exceptions.block') : t('security.exceptions.allow')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void removeException(item.id)}
                  disabled={busy === `exception-${item.id}`}
                  className="btn btn-secondary min-h-[44px] text-xs shrink-0"
                >
                  {busy === `exception-${item.id}` ? t('security.saving') : t('security.exceptions.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy lists */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.lists.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.lists.desc')}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="input min-h-[48px] flex-1 text-base"
            placeholder={t('security.lists.name')}
            value={listName}
            onChange={(e) => setListName(e.target.value)}
            aria-label={t('security.lists.name')}
          />
          <button
            type="button"
            onClick={() => void createList()}
            disabled={busy === 'list-create'}
            className="btn btn-primary min-h-[48px] text-sm"
          >
            {busy === 'list-create' ? t('security.saving') : t('security.lists.create')}
          </button>
        </div>
        {renderState('lists', loadLists, !loading.lists && !errors.lists && lists.length === 0)}
        {!loading.lists && !errors.lists && lists.length > 0 && (
          <div className="space-y-3">
            {contacts.length === 0 && <p className="text-xs text-ink-3">{t('security.lists.noContacts')}</p>}
            {lists.map((list) => {
              const memberIds = new Set((list.members || []).map((member) => member.user_id));
              const availableContacts = contacts.filter((contact) => !memberIds.has(contact.contact_user_id));
              return (
                <div key={list.id} className="rounded-xl border border-line p-3 space-y-2">
                  <div className="text-sm font-semibold break-words">{list.name}</div>
                  <div className="text-xs text-ink-2">{t('security.lists.members')}:</div>
                  {(list.members || []).length === 0 ? (
                    <p className="text-xs text-ink-3">{t('security.lists.noMembers')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {(list.members || []).map((member) => (
                        <span key={member.user_id} className="text-xs px-2 py-1 rounded-full border border-line">
                          {member.display_name || member.username || member.user_id}
                        </span>
                      ))}
                    </div>
                  )}
                  {availableContacts.length > 0 && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        className="input min-h-[44px] flex-1 text-sm"
                        value={memberChoice[list.id] || ''}
                        onChange={(e) => setMemberChoice((current) => ({ ...current, [list.id]: e.target.value }))}
                        aria-label={t('security.lists.choosePerson')}
                      >
                        <option value="">{t('security.lists.choosePerson')}</option>
                        {availableContacts.map((contact) => (
                          <option key={contact.contact_user_id} value={contact.contact_user_id}>
                            {contact.display_name || contact.phone_e164 || contact.contact_user_id}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void addListMember(list)}
                        disabled={busy === `list-member-${list.id}`}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {busy === `list-member-${list.id}` ? t('security.saving') : t('security.lists.addMember')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Export data */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.export.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.export.desc')}</p>
        </div>
        <p className="text-xs text-ink-3">{t('security.export.note')}</p>
        <button
          type="button"
          onClick={() => void exportMyData()}
          disabled={busy === 'export'}
          className="btn btn-primary min-h-[48px] w-full text-sm"
        >
          {busy === 'export' ? t('security.export.working') : t('security.export.button')}
        </button>
        {exportText && (
          <div className="space-y-1">
            <div className="text-xs font-semibold">{t('security.export.result')}</div>
            <pre className="text-xs bg-[var(--surface)] border border-line rounded-xl p-3 max-h-48 overflow-auto whitespace-pre-wrap break-all">
              {exportText}
            </pre>
          </div>
        )}
      </section>

      {/* Security dashboard */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('security.dashboard.title')}</h2>
          <p className="text-xs text-ink-2">{t('security.dashboard.desc')}</p>
        </div>
        {renderState('security', loadSecurity, !loading.security && !errors.security && !dashboard)}
        {!loading.security && !errors.security && dashboard && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-xl border border-line p-3">
                <div className="text-xs text-ink-3">{t('security.dashboard.health')}</div>
                <div className="text-sm font-semibold">
                  {health ? t('security.dashboard.healthScore', { score: health.health.score }) : t('security.loading')}
                </div>
                {health && <div className="text-xs accent-text font-semibold">{levelLabel(health.health.level)}</div>}
              </div>
              <div className="rounded-xl border border-line p-3">
                <div className="text-xs text-ink-3">{t('security.dashboard.openIncidents')}</div>
                <div className="text-2xl font-bold">{Number(dashboard.open_incidents) || 0}</div>
                <div className="text-xs text-ink-3">{t('security.dashboard.recent')}: {incidents.length}</div>
              </div>
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-semibold">{t('security.dashboard.recent')}</h3>
              {recentEvents.length === 0 ? (
                <p className="text-sm text-ink-3">{t('security.dashboard.noEvents')}</p>
              ) : (
                <ul className="space-y-1">
                  {recentEvents.map((event, index) => (
                    <li key={`${event.kind}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2 text-xs">
                      <span className="text-ink-2">{eventLabel(event.kind)}</span>
                      <span className="text-ink-3 shrink-0">{formatWhen(event.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {configCheck && (
              <p className="text-xs text-ink-2">
                {t('security.dashboard.config', { set: configuredCount, total: configuredTotal })}
              </p>
            )}
            {backup && backup.exported_at && (
              <p className="text-xs text-ink-2">
                {t('security.dashboard.backup', { time: formatWhen(backup.exported_at) })}
              </p>
            )}

            <div className="space-y-1">
              <h3 className="text-sm font-semibold">{t('security.dashboard.notifications')}</h3>
              {notifications.length === 0 ? (
                <p className="text-sm text-ink-3">{t('security.dashboard.noNotifications')}</p>
              ) : (
                <ul className="space-y-1">
                  {notifications.slice(0, 5).map((notification, index) => (
                    <li key={`${notification.id || notification.kind}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2 text-xs">
                      <span className="text-ink-2">{eventLabel(notification.kind)}</span>
                      <span className="text-ink-3 shrink-0">{formatWhen(notification.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {confirmSignOut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('security.lock.confirmTitle')}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('security.lock.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('security.lock.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void signOutOtherDevices()}
                className="btn btn-primary min-h-[52px] w-full text-sm"
              >
                {t('security.lock.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmSignOut(false)}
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

export default SecurityCenterView;
