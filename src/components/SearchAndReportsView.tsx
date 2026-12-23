import React, { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { apiFetch } from '../lib/api';
import { Search, FileText, BarChart3, Trash2, X } from 'lucide-react';

type Tab = 'search' | 'drafts' | 'reports';

interface SearchResult {
  messages?: any[];
  contacts?: any[];
  groups?: any[];
  communities?: any[];
  users?: any[];
  statuses?: any[];
  files?: any[];
  tasks?: any[];
  recent?: string[];
  has_more?: boolean;
  page?: number;
}

export const SearchAndReportsView: React.FC<{ currentUser: any }> = ({ currentUser }) => {
  const t = useT();
  const [tab, setTab] = useState<Tab>('search');

  // Search state
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('all');
  const [page, setPage] = useState(1);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [results, setResults] = useState<SearchResult | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [filters, setFilters] = useState({ from: '', to: '', senderId: '', conversationId: '', fileType: '' });

  // Drafts
  const [drafts, setDrafts] = useState<any[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftsError, setDraftsError] = useState('');

  // Reports
  const [schedules, setSchedules] = useState<any[]>([]);
  const [schedLoading, setSchedLoading] = useState(false);
  const [schedError, setSchedError] = useState('');
  const [activity, setActivity] = useState<any>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [productivity, setProductivity] = useState<any>(null);
  const [prodLoading, setProdLoading] = useState(false);
  const [prodError, setProdError] = useState('');
  const [range, setRange] = useState('today');

  const loadRecent = async () => {
    try {
      const data = await apiFetch<{ recent: string[] }>('/api/search/recent');
      setRecent(Array.isArray(data.recent) ? data.recent : []);
    } catch {
      setRecent([]);
    }
  };

  const loadSuggestions = async (value: string) => {
    if (!value.trim()) { setSuggestions([]); return; }
    try {
      const data = await apiFetch<{ suggestions: string[] }>(`/api/search/suggestions?q=${encodeURIComponent(value)}`);
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch {
      setSuggestions([]);
    }
  };

  const doSearch = async (nextPage = 1) => {
    if (!q.trim()) return;
    setSearching(true);
    setSearchError('');
    try {
      const params = new URLSearchParams();
      params.set('q', q.trim());
      params.set('scope', scope);
      params.set('page', String(nextPage));
      params.set('pageSize', '20');
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (filters.senderId) params.set('senderId', filters.senderId);
      if (filters.conversationId) params.set('conversationId', filters.conversationId);
      const data = await apiFetch<SearchResult>(`/api/search?${params.toString()}`);
      if (nextPage === 1) setResults(data);
      else setResults((prev) => ({ ...prev, ...data, messages: [...(prev?.messages || []), ...(data.messages || [])], contacts: [...(prev?.contacts || []), ...(data.contacts || [])] }));
      setPage(nextPage);
      // save recent
      await apiFetch('/api/search/recent', { method: 'POST', body: JSON.stringify({ q: q.trim() }) });
      loadRecent();
    } catch (e) {
      setSearchError((e as Error).message || t('common.error'));
    } finally {
      setSearching(false);
    }
  };

  const clearRecent = async () => {
    try { await apiFetch('/api/search/recent', { method: 'DELETE' }); setRecent([]); } catch { /* ignore */ }
  };

  const loadDrafts = async () => {
    setDraftsLoading(true);
    setDraftsError('');
    try {
      const data = await apiFetch<{ drafts: any[] }>('/api/drafts');
      setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
    } catch (e) {
      setDraftsError((e as Error).message || t('common.error'));
    } finally {
      setDraftsLoading(false);
    }
  };

  const deleteDraft = async (conversationId: string) => {
    if (!window.confirm(t('searchreports.confirmDelete'))) return;
    try {
      await apiFetch(`/api/drafts/${encodeURIComponent(conversationId)}`, { method: 'DELETE' });
      await loadDrafts();
    } catch { /* ignore */ }
  };

  const loadSchedules = async () => {
    setSchedLoading(true);
    setSchedError('');
    try {
      const data = await apiFetch<{ schedules: any[] }>('/api/export/schedules');
      setSchedules(Array.isArray(data.schedules) ? data.schedules : []);
    } catch (e) {
      setSchedError((e as Error).message || t('common.error'));
    } finally {
      setSchedLoading(false);
    }
  };

  const createSchedule = async () => {
    try {
      await apiFetch('/api/export/schedules', { method: 'POST', body: JSON.stringify({ frequency: 'weekly', format: 'json', enabled: true }) });
      await loadSchedules();
    } catch { /* ignore */ }
  };

  const toggleSchedule = async (s: any) => {
    try {
      await apiFetch(`/api/export/schedules/${encodeURIComponent(s.id)}`, { method: 'PATCH', body: JSON.stringify({ enabled: !s.enabled }) });
      await loadSchedules();
    } catch { /* ignore */ }
  };

  const deleteSchedule = async (id: string) => {
    if (!window.confirm(t('searchreports.confirmDelete'))) return;
    try { await apiFetch(`/api/export/schedules/${encodeURIComponent(id)}`, { method: 'DELETE' }); await loadSchedules(); } catch { /* ignore */ }
  };

  const loadActivity = async () => {
    setActivityLoading(true);
    setActivityError('');
    try {
      const data = await apiFetch<any>(`/api/reports/activity?range=${encodeURIComponent(range)}`);
      setActivity(data);
    } catch (e) {
      setActivityError((e as Error).message || t('common.error'));
    } finally {
      setActivityLoading(false);
    }
  };

  const loadProductivity = async () => {
    setProdLoading(true);
    setProdError('');
    try {
      const data = await apiFetch<any>('/api/dashboard/productivity');
      setProductivity(data);
    } catch (e) {
      setProdError((e as Error).message || t('common.error'));
    } finally {
      setProdLoading(false);
    }
  };

  useEffect(() => {
    loadRecent();
  }, []);

  useEffect(() => {
    if (tab === 'drafts') loadDrafts();
    if (tab === 'reports') { loadSchedules(); loadActivity(); loadProductivity(); }
  }, [tab]);

  useEffect(() => {
    if (tab === 'reports') loadActivity();
  }, [range]);

  const renderResultList = (items: any[], kind: string) => {
    if (!items || items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="text-xs font-semibold text-ink-3 uppercase">{kind}</p>
        {items.map((item, idx) => (
          <div key={idx} className="rounded-lg border border-line p-2 text-xs">
            <div className="font-medium">{item.title || item.display_name || item.name || item.body?.slice(0, 60) || item.id}</div>
            {item.body && <div className="text-ink-3 truncate">{String(item.body).slice(0, 80)}</div>}
            {item.created_at && <div className="text-[10px] text-ink-3">{item.created_at}</div>}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(['search', 'drafts', 'reports'] as Tab[]).map((tb) => (
          <button
            key={tb}
            type="button"
            onClick={() => setTab(tb)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${tab === tb ? 'accent-bg text-white' : 'bg-[var(--surface-2)]'}`}
          >
            {tb === 'search' ? t('searchreports.search') : tb === 'drafts' ? t('searchreports.drafts') : t('searchreports.reports')}
          </button>
        ))}
      </div>

      {tab === 'search' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); loadSuggestions(e.target.value); }}
              placeholder={t('searchreports.searchPlaceholder')}
              className="input text-sm flex-1"
            />
            <button type="button" onClick={() => doSearch(1)} disabled={searching} className="btn btn-primary text-xs">
              {searching ? t('common.loading') : t('searchreports.search')}
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {suggestions.map((s, i) => (
                <button key={i} type="button" onClick={() => { setQ(s); }} className="text-xs px-2 py-1 rounded bg-[var(--surface-2)]">{s}</button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 text-xs">
            <select value={scope} onChange={(e) => setScope(e.target.value)} className="input w-auto text-xs">
              {['all', 'messages', 'contacts', 'groups', 'communities', 'users', 'statuses', 'files', 'links', 'tasks'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="input w-auto text-xs" />
            <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="input w-auto text-xs" />
          </div>

          {recent.length > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-ink-3">{t('searchreports.recent')}</p>
                <button type="button" onClick={clearRecent} className="text-xs text-red-500">{t('searchreports.clearHistory')}</button>
              </div>
              <div className="flex flex-wrap gap-1">
                {recent.map((r, i) => (
                  <button key={i} type="button" onClick={() => { setQ(r); doSearch(1); }} className="text-xs px-2 py-1 rounded bg-[var(--surface-2)]">{r}</button>
                ))}
              </div>
            </div>
          )}

          {searchError && <p className="text-xs text-red-500">{searchError}</p>}

          {results && (
            <div className="space-y-3">
              {renderResultList(results.messages || [], 'messages')}
              {renderResultList(results.contacts || [], 'contacts')}
              {renderResultList(results.groups || [], 'groups')}
              {renderResultList(results.communities || [], 'communities')}
              {renderResultList(results.users || [], 'users')}
              {renderResultList(results.statuses || [], 'statuses')}
              {renderResultList(results.files || [], 'files')}
              {renderResultList(results.tasks || [], 'tasks')}
              {results.has_more && (
                <button type="button" onClick={() => doSearch(page + 1)} className="btn btn-secondary text-xs w-full">
                  {t('searchreports.loadMore')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'drafts' && (
        <div className="space-y-3">
          {draftsLoading && <p className="text-sm text-ink-2">{t('common.loading')}</p>}
          {draftsError && <p className="text-xs text-red-500">{draftsError}</p>}
          {!draftsLoading && drafts.length === 0 && <p className="text-sm text-ink-3">{t('searchreports.noDrafts')}</p>}
          {drafts.map((d, i) => (
            <div key={i} className="rounded-xl border border-line p-3 space-y-1">
              <div className="text-xs font-medium">{d.conversation_id}</div>
              <div className="text-xs text-ink-2 truncate">{d.body}</div>
              <button type="button" onClick={() => deleteDraft(d.conversation_id)} className="text-xs text-red-500 flex items-center gap-1">
                <Trash2 className="w-3 h-3" /> {t('common.delete')}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          {/* Export schedules */}
          <section className="card p-4 space-y-2">
            <h2 className="font-display text-base font-bold">{t('searchreports.exportSchedules')}</h2>
            {schedLoading && <p className="text-sm text-ink-2">{t('common.loading')}</p>}
            {schedError && <p className="text-xs text-red-500">{schedError}</p>}
            <button type="button" onClick={createSchedule} className="btn btn-secondary text-xs">{t('searchreports.addSchedule')}</button>
            {schedules.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-line p-2 text-xs">
                <span>{s.frequency} · {s.format} · {s.enabled ? t('common.on') : t('common.off')}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => toggleSchedule(s)} className="text-xs">{s.enabled ? t('common.off') : t('common.on')}</button>
                  <button type="button" onClick={() => deleteSchedule(s.id)} className="text-red-500"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </section>

          {/* Activity report */}
          <section className="card p-4 space-y-2">
            <h2 className="font-display text-base font-bold">{t('searchreports.activityReport')}</h2>
            <select value={range} onChange={(e) => setRange(e.target.value)} className="input text-xs w-auto">
              <option value="today">today</option>
              <option value="week">week</option>
              <option value="month">month</option>
            </select>
            {activityLoading && <p className="text-sm text-ink-2">{t('common.loading')}</p>}
            {activityError && <p className="text-xs text-red-500">{activityError}</p>}
            {activity?.counters && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(activity.counters).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-[var(--surface-2)] p-2">
                    <div className="text-ink-3">{k}</div>
                    <div className="font-semibold">{String(v)}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Productivity */}
          <section className="card p-4 space-y-2">
            <h2 className="font-display text-base font-bold">{t('searchreports.productivity')}</h2>
            {prodLoading && <p className="text-sm text-ink-2">{t('common.loading')}</p>}
            {prodError && <p className="text-xs text-red-500">{prodError}</p>}
            {productivity?.dashboard && (
              <pre className="text-[10px] whitespace-pre-wrap">{JSON.stringify(productivity.dashboard, null, 2)}</pre>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
