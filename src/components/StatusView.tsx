import React, { useEffect, useState } from 'react';
import { useT, formatDateTime } from '../i18n';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { StatusUpdateRecord, UserProfile } from '../lib/types';
import { filterActiveStatuses, groupStatusesByUser, orderStatusUpdates, statusExpiresAt } from '../lib/status';

const CALM_COLORS = ['#5b7c99', '#6b8e7f', '#8a7f9b', '#9b7f6b', '#7f8fa6', '#6f9b8a', '#9a8f7f', '#7f7f9b'];

interface StatusViewProps {
  currentUser: UserProfile;
}

export const StatusView: React.FC<StatusViewProps> = ({ currentUser }) => {
  const t = useT();
  const [statuses, setStatuses] = useState<StatusUpdateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [text, setText] = useState('');
  const [color, setColor] = useState(CALM_COLORS[0]);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [duration, setDuration] = useState(24);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ statuses: StatusUpdateRecord[] }>('/api/statuses');
      setStatuses(res.statuses || []);
    } catch {
      setStatuses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const active = filterActiveStatuses(statuses);
  const myStatuses = active.filter((s) => s.user_id === currentUser.id);
  const others = active.filter((s) => s.user_id !== currentUser.id);
  const grouped = groupStatusesByUser(others);
  const contactRows = Object.keys(grouped)
    .map((userId) => {
      const items = orderStatusUpdates(grouped[userId]);
      const latest = items[items.length - 1];
      return { userId, items, latest };
    })
    .sort((a, b) => new Date(b.latest.created_at).getTime() - new Date(a.latest.created_at).getTime());

  const publish = async () => {
    if (!text.trim()) return;
    await apiFetch('/api/statuses', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'text',
        body: text.trim(),
        content: text.trim(),
        background: color,
        bg_color: color,
        font_size: fontSize,
        audience: 'all_contacts',
        duration_hours: duration,
      }),
    });
    setText('');
    setComposing(false);
    await load();
  };

  const removeStatus = async (id: string) => {
    await apiFetch(`/api/statuses/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <h1 className="font-display text-2xl font-bold">{t('Status')}</h1>

        {/* My status */}
        <button
          type="button"
          onClick={() => setComposing(true)}
          className="w-full card p-4 flex items-center gap-3 text-left"
        >
          <div className="avatar avatar-md overflow-hidden">
            {currentUser.avatar_url ? (
              <img src={currentUser.avatar_url} alt={currentUser.display_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              (currentUser.display_name || 'U').slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm">{t('My status')}</div>
            <div className="text-xs text-ink-3">{myStatuses.length ? `${myStatuses.length} update(s)` : t('Tap to add')}</div>
          </div>
          <Plus className="w-5 h-5 ml-auto text-ink-3" />
        </button>

        {myStatuses.length > 0 && (
          <div className="space-y-2">
            {myStatuses.map((s) => (
              <div key={s.id} className="card p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{s.body || s.content}</div>
                  <div className="text-xs text-ink-3">{formatDateTime(new Date(s.created_at), 'en')}</div>
                </div>
                <button type="button" onClick={() => removeStatus(s.id)} aria-label={t('Delete status')}>
                  <Trash2 className="w-4 h-4 text-ink-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Contacts */}
        <div className="space-y-2">
          {loading ? (
            <div className="text-sm text-ink-3">{t('common.loading')}</div>
          ) : contactRows.length === 0 ? (
            <div className="card p-6 text-center text-sm text-ink-3">{t('No contacts yet')}</div>
          ) : (
            contactRows.map((row) => (
              <div key={row.userId} className="card p-3 flex items-center gap-3">
                <div className="avatar avatar-md overflow-hidden ring-2 ring-[var(--accent-color)]">
                  {row.latest.author_avatar ? (
                    <img src={row.latest.author_avatar} alt={row.latest.author_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    (row.latest.author_name || 'U').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{row.latest.author_name}</div>
                  <div className="text-xs text-ink-3">{formatDateTime(new Date(row.latest.created_at), 'en')}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {composing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setComposing(false)}>
          <div className="surface rounded-2xl p-4 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">{t('My status')}</h2>
              <button type="button" onClick={() => setComposing(false)} aria-label={t('common.close')}><X className="w-4 h-4" /></button>
            </div>
            <div
              className="rounded-xl p-4 min-h-[120px] flex items-center justify-center text-center"
              style={{ backgroundColor: color }}
            >
              <span className={fontSize === 'sm' ? 'text-sm' : fontSize === 'lg' ? 'text-xl' : 'text-base'} style={{ color: '#fff' }}>
                {text || t('Tap to add')}
              </span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Tap to add')}
              className="input text-sm"
              rows={3}
            />
            <div className="flex flex-wrap gap-2">
              {CALM_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-[var(--accent-color)] scale-110' : 'border-white'}`}
                  aria-label={t('Status background {color}', { color: c })}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span>{t('Font size')}</span>
              {(['sm', 'md', 'lg'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFontSize(s)}
                  className={`px-2 py-1 rounded-lg border ${fontSize === s ? 'accent-bg text-white' : 'border-line'}`}
                >
                  {s === 'sm' ? t('Small') : s === 'md' ? t('Medium') : t('Large')}
                </button>
              ))}
            </div>
            <button type="button" onClick={publish} className="btn btn-primary w-full" disabled={!text.trim()}>
              {t('Publish')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
