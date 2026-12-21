import React, { useEffect, useMemo, useState } from 'react';
import { useT } from '../i18n';
import { Activity, AlertTriangle, CheckCircle2, ClipboardList, Download, Megaphone, Search, Shield, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRegistryCsv } from '../lib/crypto';
import type { FeatureRegistryEntry, UserProfile } from '../lib/types';

interface AdminDashboardProps {
  currentUser: UserProfile;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ currentUser }) => {
  const t = useT();
  const [tab, setTab] = useState<'registry' | 'users' | 'moderation' | 'diagnostics'>('registry');
  const [registryData, setRegistryData] = useState<{
    total: number;
    counts: Record<string, number>;
    phases: Array<{ phase: number; name: string; range: string; count: number }>;
    features: FeatureRegistryEntry[];
  } | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [featureSearch, setFeatureSearch] = useState('');
  const [selectedFeature, setSelectedFeature] = useState<FeatureRegistryEntry | null>(null);

  const [health, setHealth] = useState<{
    status: string;
    database: string;
    userCount: number;
    websocketConnections: number;
    integrations: Record<string, boolean>;
    timestamp: string;
  } | null>(null);

  const [adminOverview, setAdminOverview] = useState<{
    users: Array<{ id: string; phone_e164: string; username: string | null; display_name: string; role: string; suspended: number; created_at: string }>;
    reports: Array<{ id: string; reporter_name: string; target_type: string; target_id: string; reason: string; status: string; created_at: string }>;
    stats: { totalUsers: number; totalMessages: number; totalCommunities: number; openReports: number };
  } | null>(null);
  const [supabaseLive, setSupabaseLive] = useState<{
    configured: boolean;
    serviceRoleConfigured: boolean;
    projectHost?: string;
    reachable: boolean;
    authHealthy: boolean;
    authAdminReady: boolean;
    profilesTableReady: boolean;
    rlsStatus?: { enforcedForAnon: boolean; anonProfilesStatus: number | null };
    latencyMs: number | null;
    error?: string;
  } | null>(null);
  const [turnLive, setTurnLive] = useState<{
    configured: boolean;
    reachable: boolean;
    turnResponding: boolean;
    authenticated: boolean;
    latencyMs: number | null;
    endpointsTested: number;
    error?: string;
  } | null>(null);
  const [quarantineList, setQuarantineList] = useState<Array<{ sha256: string; reason: string; created_at: string }>>([]);
  const [newQuarantineHash, setNewQuarantineHash] = useState('');
  const [newQuarantineReason, setNewQuarantineReason] = useState('');
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [reg, diag] = await Promise.all([
      apiFetch<NonNullable<typeof registryData>>('/api/registry'),
      apiFetch<NonNullable<typeof health>>('/api/diagnostics/health'),
    ]);
    setRegistryData(reg);
    setHealth(diag);

    if (currentUser.role === 'admin' || currentUser.role === 'moderator') {
      try {
        const [adm, qRes] = await Promise.all([
          apiFetch<NonNullable<typeof adminOverview>>('/api/admin/overview'),
          apiFetch<{ entries: Array<{ sha256: string; reason: string; created_at: string }> }>('/api/admin/quarantine'),
        ]);
        setAdminOverview(adm);
        setQuarantineList(qRes.entries || []);
      } catch {
        // Non-admin role
      }
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser.role]);

  const filteredFeatures = useMemo(() => {
    if (!registryData) return [];
    return registryData.features.filter((f) => {
      if (phaseFilter > 0 && f.phase !== phaseFilter) return false;
      if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
      if (featureSearch.trim()) {
        const q = featureSearch.toLowerCase();
        return f.id.toLowerCase().includes(q) || f.title.toLowerCase().includes(q) || f.phaseName.toLowerCase().includes(q);
      }
      return true;
    });
  }, [registryData, phaseFilter, statusFilter, featureSearch]);

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{t("Governance, Diagnostics & Feature Registry")}</h1>
            <p className="text-sm text-ink-3">
              {t('Honest tracking of all 1,000 catalogue targets (MP-0001–MP-1000), platform health, and moderation controls.')}
            </p>
          </div>
          <div className="flex flex-wrap max-w-full gap-1 p-1 rounded-xl surface-2 sm:shrink-0">
            {[
              { id: 'registry', label: t("Registry (1,000)"), icon: ClipboardList },
              { id: 'diagnostics', label: t("Health"), icon: Activity },
              { id: 'users', label: t("Users"), icon: Users },
              { id: 'moderation', label: t("Moderation"), icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`chip ${tab === item.id ? 'chip-active' : ''}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {registryData && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="card p-4">
              <div className="text-xs text-ink-3">{t("Total Catalogue IDs")}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{registryData.total}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs text-emerald-600 font-medium">{t("Verified")}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{registryData.counts.VERIFIED || 0}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs accent-text font-medium">{t("In Progress")}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{registryData.counts.IN_PROGRESS || 0}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs accent-text font-medium">{t("Implemented")}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{registryData.counts.IMPLEMENTED || 0}</div>
            </div>
            <div className="card p-4 col-span-2 sm:col-span-1">
              <div className="text-xs text-[var(--warn)] font-medium">{t("Blocked (External Credentials/SDK)")}</div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">{registryData.counts.BLOCKED || 0}</div>
            </div>
          </div>
        )}

        {tab === 'registry' && registryData && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={featureSearch}
                  onChange={(e) => setFeatureSearch(e.target.value)}
                  placeholder={t("Search by ID (MP-0001) or feature name...")}
                  className="input pl-10 text-sm"
                />
              </div>
              <select
                aria-label={t("Filter by phase")}
                value={phaseFilter}
                onChange={(e) => setPhaseFilter(Number(e.target.value))}
                className="input w-auto text-xs"
              >
                <option value={0}>{t("All 10 Phases (1,000 items)")}</option>
                {registryData.phases.map((p) => (
                                      <option key={p.phase} value={p.phase}>
                    {t('Phase')} {p.phase}: {p.name} ({p.range})
                  </option>
                ))}
              </select>
              <select
                aria-label={t("Filter by status")}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input w-auto text-xs"
              >
                <option value="ALL">{t("All Statuses")}</option>
                <option value="VERIFIED">{t("VERIFIED")}</option>
                <option value="IN_PROGRESS">{t("IN_PROGRESS")}</option>
                <option value="IMPLEMENTED">{t("IMPLEMENTED")}</option>
                <option value="BLOCKED">{t("BLOCKED")}</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const csv = formatRegistryCsv(filteredFeatures);
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `messenger_pro_registry_${filteredFeatures.length}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="btn btn-secondary text-xs"
              >
                <Download className="w-3.5 h-3.5 accent-text" />
                <span>{t("Export CSV")}</span>
              </button>
            </div>

            {selectedFeature && (
              <div className="p-4 rounded-2xl border border-[color-mix(in_srgb,var(--accent-color)_22%,transparent)] bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] space-y-2 text-xs break-words">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold accent-text">{selectedFeature.id} · {selectedFeature.title}</span>
                  <button type="button" onClick={() => setSelectedFeature(null)} className="btn btn-ghost text-xs">{t("Close")}</button>
                </div>
                <p>{selectedFeature.description}</p>
                <div className="font-mono text-ink-2 break-all">
                  Files: {selectedFeature.files.join(', ')} | Evidence: {selectedFeature.evidence}
                </div>
              </div>
            )}

            <div className="card overflow-hidden">
              <div className="max-h-[460px] overflow-y-auto divide-y divide-line">
                {filteredFeatures.length === 0 && (
                  <div className="p-8 text-center text-sm text-ink-3">{t("No features match these filters.")}</div>
                )}
                {filteredFeatures.slice(0, 200).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFeature(f)}
                    className="w-full px-3 sm:px-4 py-3 text-left flex items-center justify-between gap-2 sm:gap-4 hover:bg-[var(--surface-2)] text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="font-mono font-semibold accent-text shrink-0 text-[11px] sm:text-xs">{f.id}</span>
                      <span className="font-medium truncate">{f.title}</span>
                      <span className="text-ink-3 hidden sm:inline truncate">· Phase {f.phase}</span>
                    </div>
                    <span
                      className={`font-mono font-semibold shrink-0 inline-flex items-center gap-1 text-[10px] sm:text-xs ${
                        f.status === 'VERIFIED'
                          ? 'text-emerald-600'
                          : f.status === 'BLOCKED'
                            ? 'text-[var(--warn)]'
                            : 'accent-text'
                      }`}
                    >
                      {f.status === 'VERIFIED' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                      {f.status}
                    </span>
                  </button>
                ))}
              </div>
              {filteredFeatures.length > 200 && (
                <div className="p-3 text-center text-xs text-ink-3 surface-2 border-t border-line">
                  {t('Showing first 200 of {count} matching items. Filter by phase or search ID to inspect specific entries.', { count: filteredFeatures.length })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'diagnostics' && health && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="card p-4 sm:p-5 space-y-2">
                <div className="text-xs text-ink-3">{t("Runtime Engine")}</div>
                <div className="text-sm font-semibold">{t("SQLite WAL Persistence + Express + WebSockets")}</div>
                <div className="text-xs font-mono text-ink-3">
                  {t('Users')}: {health.userCount} · {t('Active WS Connections')}: {health.websocketConnections}
                </div>
              </div>
              <div className="card p-4 sm:p-5 space-y-2">
                <div className="text-xs text-ink-3">{t("External Provider Status (Honest Telemetry)")}</div>
                <div className="space-y-1.5 text-xs font-mono break-words">
                  <div>{t('SMS_REGISTRATION')}: {health.integrations.smsRegistrationConfigured ? t('Configured (Real Provider)') : t('Fail-Closed (Provider Not Configured)')}</div>
                  <div>{t('MESSAGING_TRANSPORT')}: {health.integrations.internetOnlyMessaging ? t('Internet-Only (No Telecom Dependency)') : t('Unknown')}</div>
                  <div>{t('GEMINI_API_KEY')}: {health.integrations.geminiAi ? t('Configured') : t('Not Configured')}</div>
                  <div>{t('WEBRTC_ICE_MODE')}: {health.integrations.webrtcTurnRelay ? t('STUN + TURN Relay Enabled') : t('STUN Direct (TURN Optional)')}</div>
                  <div>{t('SUPABASE_CLOUD')}: {health.integrations.supabaseCloud ? t('Configured') : t('SQL Migrations Ready')}</div>
                  <div>{t('MALWARE_SCANNER')}: {health.integrations.clamavDaemon ? t('ClamAV + Built-in Signatures') : t('Built-in Magic/XSS + Quarantine Hash Index')}</div>
                  <div>{t('ANDROID_SDK_TOOLCHAIN')}: {health.integrations.androidToolchain ? t('Available') : t('Source + CI Workflow Ready')}</div>
                </div>
                {(currentUser.role === 'admin' || currentUser.role === 'moderator') && (
                  <div className="pt-2 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<NonNullable<typeof supabaseLive>>('/api/admin/supabase-status');
                          setSupabaseLive(res);
                        }}
                        className="btn btn-primary text-xs"
                      >
                        {t('Verify Live Supabase Connection')}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<NonNullable<typeof turnLive>>('/api/admin/turn-status');
                          setTurnLive(res);
                        }}
                        className="btn btn-primary text-xs"
                      >
                        {t('Verify Live TURN Relay')}
                      </button>
                    </div>
                    {supabaseLive && (
                      <div className="text-xs font-mono text-ink-2 break-words">
                        Supabase Probe ({supabaseLive.projectHost || 'not configured'}): {supabaseLive.authHealthy ? 'HEALTHY' : 'UNAVAILABLE'} · Auth Admin: {String(supabaseLive.authAdminReady)} · Profiles: {String(supabaseLive.profilesTableReady)} · Anon RLS Enforced: {String(Boolean(supabaseLive.rlsStatus?.enforcedForAnon))}
                        {supabaseLive.latencyMs !== null ? ` · ${supabaseLive.latencyMs}ms` : ''}
                        {supabaseLive.error ? ` · ${supabaseLive.error}` : ''}
                      </div>
                    )}
                    {turnLive && (
                      <div className="text-xs font-mono text-ink-2 break-words">
                        TURN Relay Probe: {turnLive.authenticated ? 'AUTHENTICATED' : turnLive.turnResponding ? 'RESPONDING' : turnLive.reachable ? 'REACHABLE' : 'UNREACHABLE'} · Configured: {String(turnLive.configured)} · Endpoints: {turnLive.endpointsTested}
                        {turnLive.latencyMs !== null ? ` · ${turnLive.latencyMs}ms` : ''}
                        {turnLive.error ? ` · ${turnLive.error}` : ''}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            {!adminOverview ? (
              <div className="card p-6 text-sm text-ink-3">
                {t('Sign in with an administrator account (e.g. Elena Vance +14155550101) to manage platform users.')}
              </div>
            ) : (
              <div className="card overflow-hidden divide-y divide-line">
                {adminOverview.users.map((u) => (
                  <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm">{u.display_name || t('Unnamed')} ({u.role})</div>
                      <div className="font-mono text-ink-3 break-words">
                        {u.phone_e164} · @{u.username || t('none')} · {u.suspended ? t('SUSPENDED') : t('ACTIVE')}
                      </div>
                    </div>
                    {u.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/users/${u.id}/suspend`, {
                            method: 'PATCH',
                            body: JSON.stringify({ suspended: !u.suspended }),
                          });
                          loadData();
                        }}
                        className={`btn text-xs shrink-0 ${u.suspended ? 'btn-primary' : 'btn-danger'}`}
                      >
                        {u.suspended ? t("Reinstate") : t("Suspend")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'moderation' && (
          <div className="space-y-6">
            {adminMsg && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">{adminMsg}</div>}
            {!adminOverview ? (
              <div className="card p-6 text-sm text-ink-3">
                {t('Administrator or moderator role required for moderation actions.')}
              </div>
            ) : (
              <>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch('/api/admin/announcements', {
                      method: 'POST',
                      body: JSON.stringify({ title: announcementTitle, body: announcementBody }),
                    });
                    setAnnouncementTitle('');
                    setAnnouncementBody('');
                    setAdminMsg(t('Platform announcement published.'));
                  }}
                  className="p-4 sm:p-5 rounded-2xl border border-line surface-2 space-y-3"
                >
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <Megaphone className="w-4 h-4 accent-text" /> {t('Publish Platform Announcement')}
                  </h2>
                  <input
                    value={announcementTitle}
                    onChange={(e) => setAnnouncementTitle(e.target.value)}
                    placeholder={t("Announcement headline")}
                    className="input text-sm"
                    required
                  />
                  <textarea
                    rows={2}
                    value={announcementBody}
                    onChange={(e) => setAnnouncementBody(e.target.value)}
                    placeholder={t("Announcement details...")}
                    className="input text-sm"
                    required
                  />
                  <button type="submit" className="btn btn-primary text-xs self-start">
                    {t('Broadcast Announcement')}
                  </button>
                </form>

                <div className="space-y-2">
                  <h2 className="font-display text-base font-bold">{t('Abuse Reports Queue ({count})', { count: adminOverview.reports.length })}</h2>
                  {adminOverview.reports.length === 0 ? (
                    <div className="card p-6 text-sm text-ink-3">
                      {t('No open abuse reports.')}
                    </div>
                  ) : (
                    adminOverview.reports.map((r) => (
                      <div key={r.id} className="p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold">{r.target_type}: {r.target_id} ({r.status})</div>
                          <div className="text-ink-3 break-words">{r.reason} · {t('Reported by')} {r.reporter_name}</div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/reports/${r.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'resolved' }),
                            });
                            loadData();
                          }}
                          className="btn btn-primary text-xs shrink-0"
                        >
                          {t('Resolve')}
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Malware Quarantine SHA-256 Registry */}
                <div className="card p-4 sm:p-5 space-y-3">
                  <h2 className="font-display text-base font-bold">{t('Malware & Attachment Hash Quarantine ({count})', { count: quarantineList.length })}</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiFetch('/api/admin/quarantine', {
                        method: 'POST',
                        body: JSON.stringify({ sha256: newQuarantineHash, reason: newQuarantineReason }),
                      });
                      setNewQuarantineHash('');
                      setNewQuarantineReason('');
                      setAdminMsg(t('SHA-256 hash added to quarantine blocklist.'));
                      loadData();
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      value={newQuarantineHash}
                      onChange={(e) => setNewQuarantineHash(e.target.value)}
                      placeholder={t("64-hex SHA-256 digest to block")}
                      className="input min-w-0 flex-1 font-mono text-xs"
                      required
                    />
                    <input
                      value={newQuarantineReason}
                      onChange={(e) => setNewQuarantineReason(e.target.value)}
                      placeholder={t("Threat reason")}
                      className="input text-xs sm:w-56"
                      required
                    />
                    <button type="submit" className="btn btn-danger-solid text-xs">
                      {t('Quarantine Hash')}
                    </button>
                  </form>
                  {quarantineList.length > 0 && (
                    <div className="divide-y divide-line border border-line rounded-xl">
                      {quarantineList.map((q) => (
                        <div key={q.sha256} className="p-3 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="font-mono truncate">{q.sha256}</div>
                            <div className="text-ink-3 break-words">{q.reason}</div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/quarantine/${q.sha256}`, { method: 'DELETE' });
                              loadData();
                            }}
                            className="btn btn-secondary text-xs shrink-0"
                          >
                            {t('Remove')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
