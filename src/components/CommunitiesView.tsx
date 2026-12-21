import React, { useEffect, useState } from 'react';
import { Hash, Lock, Plus, Shield, Users, X } from 'lucide-react';
import { useT, useLanguage } from '../i18n';
import { apiFetch } from '../lib/api';
import type { CommunityMemberRecord, CommunityRecord } from '../lib/types';

interface CommunitiesViewProps {
  onOpenChannel: (channelId: string) => Promise<void>;
}

export const CommunitiesView: React.FC<CommunitiesViewProps> = ({ onOpenChannel }) => {
  const t = useT();
  const [communities, setCommunities] = useState<CommunityRecord[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [search, setSearch] = useState('');

  const [addingChannelTo, setAddingChannelTo] = useState<string | null>(null);
  const [channelTitle, setChannelTitle] = useState('');
  const [channelDesc, setChannelDesc] = useState('');
  const [membersModal, setMembersModal] = useState<{ communityName: string; members: CommunityMemberRecord[] } | null>(null);

  const loadCommunities = async () => {
    const res = await apiFetch<{ communities: CommunityRecord[] }>('/api/communities');
    setCommunities(res.communities);
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const createCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await apiFetch('/api/communities', {
      method: 'POST',
      body: JSON.stringify({ name: name.trim(), description, rules, is_public: isPublic }),
    });
    setName('');
    setDescription('');
    setRules('');
    setShowCreate(false);
    await loadCommunities();
  };

  const createChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingChannelTo || !channelTitle.trim()) return;
    await apiFetch(`/api/communities/${addingChannelTo}/channels`, {
      method: 'POST',
      body: JSON.stringify({ title: channelTitle.trim(), description: channelDesc.trim() }),
    });
    setAddingChannelTo(null);
    setChannelTitle('');
    setChannelDesc('');
    await loadCommunities();
  };

  const openMembers = async (comm: CommunityRecord) => {
    const res = await apiFetch<{ members: CommunityMemberRecord[] }>(`/api/communities/${comm.id}/members`);
    setMembersModal({ communityName: comm.name, members: res.members });
  };

  const filtered = communities.filter(
    (c) => !search.trim() || c.name.toLowerCase().includes(search.toLowerCase()) || c.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{t('Communities & Channels')}</h1>
            <p className="text-sm text-ink-3">
              {t('Multi-channel guilds with announcement feeds, discussion rooms, member directories, and role-based moderation.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="btn btn-primary text-xs w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Create Community')}</span>
          </button>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Discover public communities...')}
          className="input text-sm"
        />

        {showCreate && (
          <form onSubmit={createCommunity} className="p-4 sm:p-5 rounded-2xl border border-line surface-2 space-y-3">
            <h2 className="font-display text-base font-semibold">{t('New Community')}</h2>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('Community name')}
              className="input text-sm"
              required
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('Community mission or topic')}
              className="input text-sm"
            />
            <textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              placeholder={t('Community rules...')}
              rows={2}
              className="input text-sm"
            />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              <span>{t('Public community (discoverable by all users)')}</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="btn btn-secondary text-xs">
                {t('Cancel')}
              </button>
              <button type="submit" className="btn btn-primary text-xs">
                {t('Create Community')}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-6">
          {filtered.map((comm) => (
            <article key={comm.id} className="card overflow-hidden">
              {comm.banner_url && (
                <div className="h-40 w-full overflow-hidden surface-2">
                  <img src={comm.banner_url} alt={comm.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-xl font-bold break-words">{comm.name}</h2>
                      {!comm.is_public && <Lock className="w-4 h-4 text-ink-3" />}
                    </div>
                    <p className="text-sm text-ink-2 mt-1">{comm.description}</p>
                    <div className="text-xs text-ink-3 font-mono mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <button type="button" onClick={() => openMembers(comm)} className="inline-flex items-center gap-1 hover:underline">
                        <Users className="w-3.5 h-3.5" /> {comm.member_count} {t('members')}
                      </button>
                      <span>{comm.is_public ? t('Public') : t('Private')}</span>
                      <span>{comm.channels.length} {t('channels')}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    {(comm.my_role === 'owner' || comm.my_role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => setAddingChannelTo(addingChannelTo === comm.id ? null : comm.id)}
                        className="btn btn-secondary text-xs"
                      >
                        <Plus className="w-3.5 h-3.5 accent-text" />
                        <span>{t('Add Channel')}</span>
                      </button>
                    )}
                    {!comm.is_member && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/communities/${comm.id}/join`, { method: 'POST' });
                          await loadCommunities();
                        }}
                        className="btn btn-primary text-xs"
                      >
                        {t('Join Community')}
                      </button>
                    )}
                  </div>
                </div>

                {addingChannelTo === comm.id && (
                  <form onSubmit={createChannel} className="p-4 rounded-xl surface-2 border border-line flex flex-col sm:flex-row gap-2">
                    <input
                      value={channelTitle}
                      onChange={(e) => setChannelTitle(e.target.value)}
                      placeholder={t('Channel title (e.g. Releases)')}
                      className="input min-w-0 flex-1 text-xs"
                      required
                    />
                    <input
                      value={channelDesc}
                      onChange={(e) => setChannelDesc(e.target.value)}
                      placeholder={t('Topic description')}
                      className="input min-w-0 flex-1 text-xs"
                    />
                    <button type="submit" className="btn btn-primary text-xs">
                      {t('Create Channel')}
                    </button>
                  </form>
                )}

                {comm.rules && (
                  <div className="p-3 rounded-xl surface-2 border border-line text-xs text-ink-2 whitespace-pre-line">
                    <div className="font-semibold text-ink mb-1 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 accent-text" /> {t('Community Rules')}
                    </div>
                    {comm.rules}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-ink-3">{t('Channels')}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {comm.channels.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onOpenChannel(ch.id)}
                        className="p-3 rounded-xl border border-line surface hover:border-[var(--accent-color)] text-left flex items-center gap-2.5 transition-colors"
                      >
                        <Hash className="w-4 h-4 accent-text shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{ch.title}</div>
                          <div className="text-xs text-ink-3 truncate">{ch.description}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {membersModal && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet sheet-lg space-y-4">
            <div className="sheet-handle" />
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold break-words">{membersModal.communityName} · {t('Members')}</h2>
              <button type="button" onClick={() => setMembersModal(null)}                 aria-label={t('Close members list')} className="icon-btn icon-btn-bordered">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-line">
              {membersModal.members.map((m) => (
                <div key={m.user_id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold">{m.display_name}</div>
                    <div className="font-mono text-ink-3 break-words">@{m.username || 'member'} · {m.presence_status}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded surface-2 font-mono uppercase shrink-0">{m.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

