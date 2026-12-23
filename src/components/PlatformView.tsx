import React, { useEffect, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import {
  Activity,
  Database,
  Globe,
  HardDrive,
  RefreshCw,
  Server,
  Shield,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AdminDashboard } from './AdminDashboard';
import type { UserProfile } from '../lib/types';

interface PlatformViewProps {
  currentUser: UserProfile;
}

export const PlatformView: React.FC<PlatformViewProps> = ({ currentUser }) => {
  const t = useT();
  const lang = useLanguage().lang;
  const isAdmin = currentUser.role === 'admin' || currentUser.role === 'moderator';

  const [tab, setTab] = useState<'sync' | 'diagnostics' | 'admin' | 'platform'>('sync');

  // Sync state
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [syncMsg, setSyncMsg] = useState('');
  const [mediaSync, setMediaSync] = useState<{ changed: Array<{ id: string; created_at: string; size_bytes: number }>; cursor: string } | null>(null);
  const [contactsVersion, setContactsVersion] = useState<Record<string, unknown> | null>(null);
  const [extrasSettings, setExtrasSettings] = useState<Record<string, unknown> | null>(null);
  const [drafts, setDrafts] = useState<Array<{ conversation_id: string }>>([]);
  const [backups, setBackups] = useState<Array<{ id: string; label: string; created_at: string; item_count: number }>>([]);
  const [storage, setStorage] = useState<{ file_count: number; attachments_bytes: number; message_count: number } | null>(null);
  const [syncState, setSyncState] = useState<Record<string, { last_sync_at: string; queue_count: number }> | null>(null);
  const [syncConflicts, setSyncConflicts] = useState<Array<{ id: string; kind: string }>>([]);
  const [syncDeviceId, setSyncDeviceId] = useState('web');

  // Diagnostics state
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState('');
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [securityHealth, setSecurityHealth] = useState<Record<string, unknown> | null>(null);
  const [configCheck, setConfigCheck] = useState<Record<string, unknown> | null>(null);
  const [versionInfo, setVersionInfo] = useState<Record<string, unknown> | null>(null);
  const [callDiag, setCallDiag] = useState<Record<string, unknown> | null>(null);
  const [realtimeState, setRealtimeState] = useState<Record<string, unknown> | null>(null);
  const [apiTimings, setApiTimings] = useState<Array<{ route: string; method: string; ms: number }>>([]);
  const [crashMsg, setCrashMsg] = useState('');

  // Platform state
  const [platformLoading, setPlatformLoading] = useState(false);
  const [platformError, setPlatformError] = useState('');
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [registry, setRegistry] = useState<{ total: number; counts: Record<string, number> } | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<Record<string, unknown> | null>(null);
  const [turnStatus, setTurnStatus] = useState<Record<string, unknown> | null>(null);
  const [quarantine, setQuarantine] = useState<Array<{ sha256: string; reason: string; created_at: string }>>([]);
  const [releases, setReleases] = useState<Array<{ version: string; code: number }>>([]);
  const [registrySummary, setRegistrySummary] = useState<Record<string, unknown> | null>(null);
  const [platformConfig, setPlatformConfig] = useState<Record<string, unknown> | null>(null);

  const loadSync = async () => {
    setSyncLoading(true);
    setSyncError('');
    try {
      const [ms, cv, es, dr, bk, st] = await Promise.all([
        apiFetch<{ changed: Array<{ id: string; created_at: string; size_bytes: number }>; cursor: string }>('/api/media/sync', { method: 'POST', body: JSON.stringify({ since: '' }) }).catch(() => null),
        apiFetch<Record<string, unknown>>('/api/contacts/version').catch(() => null),
        apiFetch<{ settings: Record<string, unknown> }>('/api/extras/settings').catch(() => null),
        apiFetch<{ drafts: Array<{ conversation_id: string }> }>('/api/drafts').catch(() => ({ drafts: [] })),
        apiFetch<{ backups: Array<{ id: string; label: string; created_at: string; item_count: number }> }>('/api/backups').catch(() => ({ backups: [] })),
        apiFetch<{ file_count: number; attachments_bytes: number; message_count: number }>('/api/storage/summary').catch(() => null),
      ]);
      if (ms) setMediaSync(ms);
      if (cv) setContactsVersion(cv);
      if (es) setExtrasSettings(es.settings || null);
      setDrafts(Array.isArray(dr.drafts) ? dr.drafts : []);
      setBackups(Array.isArray(bk.backups) ? bk.backups : []);
      if (st) setStorage(st);
      const ss = await apiFetch<{ state: Record<string, { last_sync_at: string; queue_count: number }> }>(`/api/sync/state?deviceId=${syncDeviceId}`).catch(() => null);
      if (ss) setSyncState(ss.state || null);
      const sc = await apiFetch<{ conflicts: Array<{ id: string; kind: string }> }>('/api/sync/conflicts').catch(() => null);
      if (sc) setSyncConflicts(Array.isArray(sc.conflicts) ? sc.conflicts : []);
    } catch (err) {
      setSyncError((err as Error).message);
    } finally {
      setSyncLoading(false);
    }
  };

  const loadDiagnostics = async () => {
    setDiagLoading(true);
    setDiagError('');
    try {
      const [h, sh, cc, vi, cd] = await Promise.all([
        apiFetch<Record<string, unknown>>('/api/diagnostics/health').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/security/health').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/security/config-check').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/app/version').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/calls/diagnostics?rtt=50&loss=1').catch(() => null),
      ]);
      if (h) setHealth(h);
      if (sh) setSecurityHealth(sh);
      if (cc) setConfigCheck(cc);
      if (vi) setVersionInfo(vi);
      if (cd) setCallDiag(cd);
      const rt = await apiFetch<Record<string, unknown>>('/api/diagnostics/realtime').catch(() => null);
      if (rt) setRealtimeState(rt);
      const at = await apiFetch<{ timings: Array<{ route: string; method: string; ms: number }> }>('/api/diagnostics/api-timings').catch(() => null);
      if (at) setApiTimings(Array.isArray(at.timings) ? at.timings : []);
    } catch (err) {
      setDiagError((err as Error).message);
    } finally {
      setDiagLoading(false);
    }
  };

  const loadPlatform = async () => {
    if (!isAdmin) return;
    setPlatformLoading(true);
    setPlatformError('');
    try {
      const [al, reg, ss, ts, q] = await Promise.all([
        apiFetch<{ logs: Array<Record<string, unknown>> }>('/api/auth/audit-logs').catch(() => ({ logs: [] })),
        apiFetch<{ total: number; counts: Record<string, number> }>('/api/registry').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/admin/supabase-status').catch(() => null),
        apiFetch<Record<string, unknown>>('/api/admin/turn-status').catch(() => null),
        apiFetch<{ entries: Array<{ sha256: string; reason: string; created_at: string }> }>('/api/admin/quarantine').catch(() => ({ entries: [] })),
      ]);
      setAuditLogs(Array.isArray(al.logs) ? al.logs : []);
      if (reg) setRegistry(reg);
      if (ss) setSupabaseStatus(ss);
      if (ts) setTurnStatus(ts);
      setQuarantine(Array.isArray(q.entries) ? q.entries : []);
      const rel = await apiFetch<{ releases: Array<{ version: string; code: number }> }>('/api/app/releases').catch(() => null);
      if (rel) setReleases(Array.isArray(rel.releases) ? rel.releases : []);
      const rs = await apiFetch<Record<string, unknown>>('/api/registry/summary').catch(() => null);
      if (rs) setRegistrySummary(rs);
      const pc = await apiFetch<Record<string, unknown>>('/api/admin/platform-config').catch(() => null);
      if (pc) setPlatformConfig(pc);
    } catch (err) {
      setPlatformError((err as Error).message);
    } finally {
      setPlatformLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'sync') void loadSync();
    if (tab === 'diagnostics') void loadDiagnostics();
    if (tab === 'platform' && isAdmin) void loadPlatform();
  }, [tab, isAdmin]);

  const tabs = [
    { id: 'sync', label: t('platform.tabSync'), icon: RefreshCw },
    { id: 'diagnostics', label: t('platform.tabDiagnostics'), icon: Activity },
    ...(isAdmin ? [{ id: 'admin', label: t('platform.tabAdmin'), icon: Shield }] : []),
    ...(isAdmin ? [{ id: 'platform', label: t('platform.tabPlatform'), icon: Server }] : []),
  ] as Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }>;

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">{t('platform.title')}</h1>
          <p className="text-sm text-ink-3">{t('platform.subtitle')}</p>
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

        {tab === 'sync' && (
          <div className="space-y-4">
            {syncLoading && <p className="text-sm text-ink-2">{t('Loading...')}</p>}
            {syncError && <p className="text-sm text-red-500">{syncError}</p>}
            {syncMsg && <p className="text-sm text-green-600">{syncMsg}</p>}

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.syncStatus')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.chatSync')}</div>
                  <div className="font-semibold">{storage ? storage.message_count : '-'}</div>
                </div>
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.contactSync')}</div>
                  <div className="font-semibold">{contactsVersion ? String(contactsVersion.version ?? '-') : '-'}</div>
                </div>
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.settingsSync')}</div>
                  <div className="font-semibold">{extrasSettings ? 'OK' : '-'}</div>
                </div>
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.draftSync')}</div>
                  <div className="font-semibold">{drafts.length}</div>
                </div>
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.mediaSync')}</div>
                  <div className="font-semibold">{mediaSync ? mediaSync.changed.length : '-'}</div>
                </div>
                <div className="surface-2 rounded-lg p-3">
                  <div className="text-ink-3">{t('platform.conflicts')}</div>
                  <div className="font-semibold">0</div>
                </div>
              </div>
              <button type="button" onClick={loadSync} className="btn btn-secondary text-xs flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                {t('platform.retry')}
              </button>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.syncState')}</h2>
              {syncState && Object.entries(syncState).map(([kind, v]) => (
                <div key={kind} className="text-xs">{kind}: {String((v as any).last_sync_at)} (queue {(v as any).queue_count})</div>
              ))}
              <div className="flex gap-2">
                <button type="button" onClick={async () => { await apiFetch('/api/sync/state', { method: 'POST', body: JSON.stringify({ deviceId: syncDeviceId, kinds: {} }) }); await loadSync(); }} className="btn btn-primary text-xs">{t('platform.syncNow')}</button>
                <button type="button" onClick={async () => { await apiFetch('/api/sync/retry', { method: 'POST', body: JSON.stringify({ deviceId: syncDeviceId }) }); await loadSync(); }} className="btn btn-secondary text-xs">{t('platform.retry')}</button>
              </div>
            </div>

            {syncConflicts.length > 0 && (
              <div className="card p-4 space-y-2">
                <h2 className="font-display text-lg font-bold">{t('platform.conflicts')}</h2>
                {syncConflicts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <span>{c.kind}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={async () => { await apiFetch(`/api/sync/conflicts/${c.id}/resolve`, { method: 'POST', body: JSON.stringify({ choice: 'mine' }) }); await loadSync(); }} className="btn btn-secondary text-xs">{t('platform.keepMine')}</button>
                      <button type="button" onClick={async () => { await apiFetch(`/api/sync/conflicts/${c.id}/resolve`, { method: 'POST', body: JSON.stringify({ choice: 'theirs' }) }); await loadSync(); }} className="btn btn-secondary text-xs">{t('platform.keepTheirs')}</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.offlineQueue')}</h2>
              <p className="text-sm text-ink-2">{t('platform.noQueue')}</p>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.dbBackupAdmin')}</h2>
              <div className="space-y-2">
                {backups.map((b) => (
                  <div key={b.id} className="surface-2 rounded-lg p-3 text-sm">
                    {b.label} · {b.item_count} items · {formatDateTime(new Date(b.created_at), lang)}
                  </div>
                ))}
                {backups.length === 0 && <p className="text-sm text-ink-2">{t('No backups yet.')}</p>}
              </div>
            </div>
          </div>
        )}

        {tab === 'diagnostics' && (
          <div className="space-y-4">
            {diagLoading && <p className="text-sm text-ink-2">{t('Loading...')}</p>}
            {diagError && <p className="text-sm text-red-500">{diagError}</p>}

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.appDiagnostics')}</h2>
              {health && (
                <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(health, null, 2)}</pre>
              )}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.realtime')}</h2>
              <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(realtimeState, null, 2)}</pre>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.apiTimings')}</h2>
              <div className="space-y-1 max-h-48 overflow-auto">
                {apiTimings.map((t2, i) => (
                  <div key={i} className="text-xs">{t2.method} {t2.route} {t2.ms}ms</div>
                ))}
              </div>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.crashReport')}</h2>
              <textarea value={crashMsg} onChange={(e) => setCrashMsg(e.target.value)} className="input text-xs" />
              <button type="button" onClick={async () => { await apiFetch('/api/diagnostics/crash', { method: 'POST', body: JSON.stringify({ message: crashMsg }) }); setCrashMsg(''); }} className="btn btn-secondary text-xs">{t('platform.sendCrash')}</button>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.dbHealth')}</h2>
              {securityHealth && (
                <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(securityHealth, null, 2)}</pre>
              )}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.networkCheck')}</h2>
              {configCheck && (
                <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(configCheck, null, 2)}</pre>
              )}
              {callDiag && (
                <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(callDiag, null, 2)}</pre>
              )}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.updateCheck')}</h2>
              {versionInfo && (
                <div className="text-sm text-ink-2">
                  {t('platform.currentVersion')}: {String(versionInfo.currentVersion ?? '-')}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'admin' && isAdmin && (
          <AdminDashboard currentUser={currentUser} />
        )}

        {tab === 'platform' && isAdmin && (
          <div className="space-y-4">
            {platformLoading && <p className="text-sm text-ink-2">{t('Loading...')}</p>}
            {platformError && <p className="text-sm text-red-500">{platformError}</p>}

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.platformConfig')}</h2>
              {supabaseStatus && <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(supabaseStatus, null, 2)}</pre>}
              {turnStatus && <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(turnStatus, null, 2)}</pre>}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.serviceAvailability')}</h2>
              {health && <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(health, null, 2)}</pre>}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.releases')}</h2>
              <div className="space-y-1">
                {releases.map((r) => (
                  <div key={r.version} className="text-xs">{r.version} ({r.code})</div>
                ))}
              </div>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.registrySummary')}</h2>
              <table className="text-xs w-full">
                <tbody>
                  {Object.entries((registrySummary?.counts as Record<string, { done: number; total: number }> ) || {}).map(([area, v]) => (
                    <tr key={area}><td>{area}</td><td>{v.done}/{v.total}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.platformConfig')}</h2>
              <pre className="text-xs overflow-auto max-h-48 surface-2 p-2 rounded">{JSON.stringify(platformConfig, null, 2)}</pre>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.featureRegistry')}</h2>
              {registry && (
                <div className="text-sm text-ink-2">
                  {t('platform.featureTracking')}: {registry.total} · {JSON.stringify(registry.counts)}
                </div>
              )}
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.auditLog')}</h2>
              <div className="space-y-2 max-h-64 overflow-auto">
                {auditLogs.map((log, idx) => (
                  <div key={idx} className="surface-2 rounded-lg p-2 text-xs">
                    {String(log.event_type)} · {String(log.ip_addr)} · {String(log.created_at)}
                  </div>
                ))}
                {auditLogs.length === 0 && <p className="text-sm text-ink-2">{t('No audit logs.')}</p>}
              </div>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.quarantine')}</h2>
              <div className="space-y-2 max-h-48 overflow-auto">
                {quarantine.map((q) => (
                  <div key={q.sha256} className="surface-2 rounded-lg p-2 text-xs font-mono">
                    {q.sha256} · {q.reason}
                  </div>
                ))}
                {quarantine.length === 0 && <p className="text-sm text-ink-2">{t('No quarantined hashes.')}</p>}
              </div>
            </div>

            <div className="card p-4 space-y-2">
              <h2 className="font-display text-lg font-bold">{t('platform.analyticsSummary')}</h2>
              <p className="text-sm text-ink-2">{t('platform.reliabilityDashboard')}</p>
            </div>
          </div>
        )}

        {!isAdmin && (
          <p className="text-sm text-ink-3">{t('platform.noAdmin')}</p>
        )}
      </div>
    </div>
  );
};
