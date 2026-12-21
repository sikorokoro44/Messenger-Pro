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
              Honest tracking of all 1,000 catalogue targets (MP-0001–MP-1000), platform health
                className="btn btn-soft text-xs" 
              >
                Copy Output
              </button>
            </div>
            <div className="text-sm whitespace-pre-wrap leading-relaxed break-words">{output}</div>
          </div>
        )}

        {imageUrl && (
          <div className="card p-4 sm:p-5 space-y-2">
            <div className="text-xs text-ink-3">{t("Generated Image")}</div>
            <img src={imageUrl} alt={t("AI generated")} className="max-w-full rounded-xl border border-line" />
          </div>
        )}

        {searchSources.length > 0 && (
          <div className="card p-4 sm:p-5 space-y-2 text-xs">
            <div className="font-semibold">{t("Sources")}</div>
            {searchSources.map((src) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" className="block accent-text hover:underline break-all">
                {src}
              </a>
            ))}
          </div>
        )}

        {extractedTasks.length > 0 && (
          <div className="card p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-sm font-bold">{t("Extracted Action Items")}</h2>
            {extractedTasks.map((t, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl surface-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold break-words">{t.title}</div>
                  <div className="text-ink-3 break-words">{t.dueHint}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/tasks', { method: 'POST', body: JSON.stringify({ title: t.title }) });
                  }}
                  className="btn btn-primary text-xs shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Save Task
                </button>
              </div>
            ))}
          </div>
        )}

        {moderation && (
          <div className="card p-4 sm:p-5 space-y-1 text-xs">
            <div className="font-semibold text-sm">
              Moderation Result: {moderation.flagged ? `Flagged (${moderation.category})` : t("Clean")}
            </div>
            <p className="text-ink-2 break-words">{moderation.rationale}</p>
          </div>
        )}
      </div>
    </div>
  );
};
