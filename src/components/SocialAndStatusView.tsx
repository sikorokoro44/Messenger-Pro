import React, { useEffect, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import { Eye, Heart, MessageCircle, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { SocialPostRecord, StatusUpdateRecord, UserProfile } from '../lib/types';

interface SocialAndStatusViewProps {
  currentUser: UserProfile;
}

const BG_SWATCHES = ['#1e3a8a', '#0f172a', '#065f46', '#7c2d12', '#4c1d95'];

export const SocialAndStatusView: React.FC<SocialAndStatusViewProps> = ({ currentUser }) => {
  const t = useT();
  const lang = useLanguage().lang;
  const [tab, setTab] = useState<'feed' | 'status'>('feed');
  const [statuses, setStatuses] = useState<StatusUpdateRecord[]>([]);
  const [posts, setPosts] = useState<SocialPostRecord[]>([]);
  const [activeStatus, setActiveStatus] = useState<StatusUpdateRecord | null>(null);
  const [newStatusText, setNewStatusText] = useState('');
  const [newStatusColor, setNewStatusColor] = useState(BG_SWATCHES[0]);
  const [newStatusLocation, setNewStatusLocation] = useState('');
  const [newPostBody, setNewPostBody] = useState('');
  const [newPostPrivacy, setNewPostPrivacy] = useState<'public' | 'contacts'>('public');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [hashtagFilter, setHashtagFilter] = useState('');

  const loadAll = async () => {
    const [stRes, postRes] = await Promise.all([
      apiFetch<{ statuses: StatusUpdateRecord[] }>('/api/statuses'),
      apiFetch<{ posts: SocialPostRecord[] }>('/api/social/posts'),
    ]);
    setStatuses(stRes.statuses);
    setPosts(postRes.posts);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStatusText.trim()) return;
    await apiFetch('/api/statuses', {
      method: 'POST',
      body: JSON.stringify({
        content: newStatusText.trim(),
        bg_color: newStatusColor,
        location_tag: newStatusLocation.trim() || null,
      }),
    });
    setNewStatusText('');
    setNewStatusLocation('');
    await loadAll();
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostBody.trim()) return;
    await apiFetch('/api/social/posts', {
      method: 'POST',
      body: JSON.stringify({ body: newPostBody.trim(), privacy: newPostPrivacy }),
    });
    setNewPostBody('');
    await loadAll();
  };

  const filteredPosts = posts.filter(
    (p) => !hashtagFilter || p.hashtags.includes(hashtagFilter.toLowerCase()) || p.body.toLowerCase().includes(hashtagFilter.toLowerCase())
  );

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{t("Status & Social Feed")}</h1>
            <p className="text-sm text-ink-3">
              24-hour status stories, community updates, hashtags, reactions, and threaded comments.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl surface-2 max-w-full overflow-x-auto scrollbar-none self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('feed')}
              className={`chip ${tab === 'feed' ? 'chip-active' : ''}`}
            >
              Social Feed
            </button>
            <button
              type="button"
              onClick={() => setTab('status')}
              className={`chip ${tab === 'status' ? 'chip-active' : ''}`}
            >
              24h Statuses ({statuses.length})
            </button>
          </div>
        </div>

        {/* Status Stories Strip */}
        <div className="flex items-center gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-none">
          {statuses.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={async () => {
                setActiveStatus(st);
                await apiFetch(`/api/statuses/${st.id}/view`, { method: 'POST', body: JSON.stringify({}) });
                loadAll();
              }}
              style={{ backgroundColor: st.bg_color }}
              className="w-36 h-44 rounded-2xl p-3 text-left text-white flex flex-col justify-between shrink-0 border border-black/10"
            >
              <div className="text-[11px] font-medium truncate opacity-90">{st.author_name}</div>
              <div className="text-xs font-semibold line-clamp-4">{st.content}</div>
              <div className="text-[10px] font-mono opacity-80 flex items-center gap-1">
                <Eye className="w-3 h-3" /> {st.view_count}
              </div>
            </button>
          ))}
        </div>

        {tab === 'status' ? (
          <div className="space-y-6">
            <form onSubmit={createStatus} className="p-4 sm:p-5 rounded-2xl border border-line surface-2 space-y-4">
              <h2 className="font-display text-base font-bold">{t("Publish 24-Hour Status")}</h2>
              <textarea
                rows={3}
                value={newStatusText}
                onChange={(e) => setNewStatusText(e.target.value)}
                placeholder={t("Share a quick 24-hour update with contacts...")}
                className="input text-sm"
                required
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {BG_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewStatusColor(c)}
                      aria-label={t('Status background {color}', { color: c })}
                      style={{ backgroundColor: c }}
                      className={`w-7 h-7 rounded-full border-2 ${newStatusColor === c ? 'border-[var(--accent-color)] scale-110' : 'border-white'}`}
                    />
                  ))}
                  <input
                    value={newStatusLocation}
                    onChange={(e) => setNewStatusLocation(e.target.value)}
                    placeholder={t("Location tag (optional)")}
                    className="input text-xs flex-1 min-w-[140px] sm:ml-2"
                  />
                </div>
                <button type="submit" className="btn btn-primary text-xs inline-flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Publish Status
                </button>
              </div>
            </form>

            {activeStatus && (
              <div className="p-4 sm:p-6 rounded-2xl text-white space-y-3" style={{ backgroundColor: activeStatus.bg_color }}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{activeStatus.author_name}</span>
                  <div className="flex items-center gap-2 text-xs">
                    {activeStatus.location_tag && <span>{activeStatus.location_tag}</span>}
                    {activeStatus.user_id === currentUser.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/statuses/${activeStatus.id}`, { method: 'DELETE' });
                          setActiveStatus(null);
                          loadAll();
                        }}
                        aria-label={t("Delete status")}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-lg font-display font-semibold break-words">{activeStatus.content}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-90 font-mono">
                  <span>
                    {activeStatus.view_count} views · Expires {formatDateTime(new Date(activeStatus.expires_at), lang)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {['🔥', '❤️', '👏', '🎉'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/statuses/${activeStatus.id}/view`, {
                            method: 'POST',
                            body: JSON.stringify({ reaction: em }),
                          });
                          loadAll();
                        }}
                        className="px-2 py-1 rounded bg-white/15 hover:bg-white/25"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <form onSubmit={createPost} className="p-4 sm:p-5 rounded-2xl border border-line surface-2 space-y-3">
              <textarea
                rows={3}
                value={newPostBody}
                onChange={(e) => setNewPostBody(e.target.value)}
                placeholder={t("Share an update to your social feed (supports #hashtags)...")}
                className="input text-sm"
                required
              />
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <select
                    aria-label={t("Post audience privacy")}
                    value={newPostPrivacy}
                    onChange={(e) => setNewPostPrivacy(e.target.value as 'public' | 'contacts')}
                    className="input w-auto text-xs"
                  >
                    <option value="public">{t("Public Feed")}</option>
                    <option value="contacts">{t("Contacts Only")}</option>
                  </select>
                  <span className="hidden sm:inline text-ink-3">{t("Hashtags auto-indexed")}</span>
                </div>
                <button type="submit" className="btn btn-primary text-xs inline-flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Post Update
                </button>
              </div>
            </form>

            {hashtagFilter && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-line surface-2 text-xs">
                <span>
                  Filtering by <strong className="font-mono">{hashtagFilter}</strong>
                </span>
                <button type="button" onClick={() => setHashtagFilter('')} className="btn btn-soft text-xs shrink-0">
                  Clear Filter
                </button>
              </div>
            )}

            <div className="space-y-4">
              {filteredPosts.length === 0 && (
                <div className="card p-8 text-center text-sm text-ink-3">
                  {t('No posts yet. Share an update above to start the feed.')}
                </div>
              )}
              {filteredPosts.map((post) => (
                <article key={post.id} className="card p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="avatar avatar-md overflow-hidden shrink-0">
                        {post.author_avatar && (
                          <img src={post.author_avatar} alt={post.author_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm break-words">{post.author_name}</div>
                        <div className="text-xs text-ink-3 font-mono break-words">
                          {post.author_username ? `@${post.author_username} · ` : ''}
                          {post.privacy === 'contacts' ? 'Contacts · ' : ''}
                          {formatDateTime(new Date(post.created_at), lang)}
                        </div>
                      </div>
                    </div>
                    {post.author_id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/social/follow/${post.author_id}`, { method: 'POST' });
                          loadAll();
                        }}
                        className={`btn text-xs shrink-0 ${post.is_following_author ? 'btn-secondary' : 'btn-primary'}`}
                      >
                        {post.is_following_author ? t("Following") : t("Follow")}
                        {typeof post.author_followers_count === 'number' ? ` (${post.author_followers_count})` : ''}
                      </button>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed break-words">{post.body}</p>

                  {post.media_url && (
                    <img
                      src={post.media_url}
                      alt={t("Post attachment")}
                      referrerPolicy="no-referrer"
                      className="w-full max-w-full max-h-72 object-cover rounded-xl border border-line"
                    />
                  )}

                  {post.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-3 text-xs font-mono accent-text">
                      {post.hashtags.map((tag) => (
                        <button key={tag} type="button" onClick={() => setHashtagFilter(tag)} className="hover:underline">
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-4 pt-3 border-t border-line text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/social/posts/${post.id}/like`, { method: 'POST' });
                        loadAll();
                      }}
                      className={`inline-flex items-center gap-1.5 font-medium ${post.liked_by_me ? 'text-red-600' : 'text-ink-2'}`}
                    >
                      <Heart className="w-4 h-4" />
                      <span className="font-mono tabular-nums">{post.likes_count}</span>
                    </button>
                    <span className="inline-flex items-center gap-1.5 text-ink-3">
                      <MessageCircle className="w-4 h-4" />
                      <span className="font-mono tabular-nums">{post.comments_count}</span>
                    </span>
                  </div>

                  {post.comments.length > 0 && (
                    <div className="space-y-2 pl-3 border-l border-line">
                      {post.comments.map((c) => (
                        <div key={c.id} className="text-xs">
                          <span className="font-semibold">{c.author_name}: </span>
                          <span className="text-ink-2 break-words">{c.body}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const txt = commentInputs[post.id] || '';
                      if (!txt.trim()) return;
                      await apiFetch(`/api/social/posts/${post.id}/comment`, {
                        method: 'POST',
                        body: JSON.stringify({ body: txt.trim() }),
                      });
                      setCommentInputs((p) => ({ ...p, [post.id]: '' }));
                      loadAll();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={commentInputs[post.id] || ''}
                      onChange={(e) => setCommentInputs((p) => ({ ...p, [post.id]: e.target.value }))}
                      placeholder={t("Write a comment...")}
                      className="input min-w-0 flex-1 text-sm"
                    />
                    <button type="submit" className="btn btn-soft text-xs shrink-0">
                      Reply
                    </button>
                  </form>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
