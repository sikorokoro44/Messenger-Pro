import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT } from '../i18n';
import { formatPrice } from '../lib/business';

interface BusinessProfile {
  name: string;
  category: string;
  description: string;
  address: string;
  hours: string;
}

interface ProfileResponse {
  profile?: BusinessProfile;
  categories?: string[];
}

interface AutoReply {
  text: string;
  enabled: boolean;
}

interface AutoRepliesResponse {
  greeting?: AutoReply;
  away?: AutoReply;
}

interface CatalogueItem {
  id?: string;
  name?: string;
  price_cents?: number;
  currency?: string;
  available?: number | boolean;
  line?: string;
}

interface CatalogueResponse {
  items?: CatalogueItem[];
  limit?: number;
}

interface BusinessStats {
  total?: number;
  today?: number;
  customers?: number;
}

interface StatsResponse {
  stats?: BusinessStats;
  profile?: BusinessProfile;
}

interface Sticker {
  id?: string;
  pack_id?: string;
  emoji?: string;
  tags?: string;
  file_path?: string;
  favourite?: number;
  uses?: number;
  last_used_at?: string;
}

interface StickerPack {
  id: string;
  name: string;
  cover_emoji?: string;
  is_public?: number;
  stickers?: number;
  mine?: boolean;
}

interface Conversation {
  id: string;
  type?: string;
  title?: string;
}

type Tab = 'business' | 'stickers';
type ReplyKind = 'greeting' | 'away';

const FALLBACK_CATEGORIES = ['retail', 'food', 'services', 'beauty', 'transport', 'health', 'education', 'other'];

export const BusinessToolsView: React.FC = () => {
  const t = useT();

  const [tab, setTab] = useState<Tab>('business');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Business profile
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [profileForm, setProfileForm] = useState<BusinessProfile>({
    name: '',
    category: 'other',
    description: '',
    address: '',
    hours: '',
  });
  const [categories, setCategories] = useState<string[]>(FALLBACK_CATEGORIES);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  // Auto replies
  const [autoReplies, setAutoReplies] = useState<{ greeting: AutoReply; away: AutoReply }>({
    greeting: { text: '', enabled: false },
    away: { text: '', enabled: false },
  });
  const [repliesLoading, setRepliesLoading] = useState(true);
  const [repliesError, setRepliesError] = useState('');
  const [replyKind, setReplyKind] = useState<ReplyKind>('greeting');
  const [replyText, setReplyText] = useState('');

  // Catalogue
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>([]);
  const [catalogueLimit, setCatalogueLimit] = useState(0);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState('');
  const [catName, setCatName] = useState('');
  const [catPrice, setCatPrice] = useState('');
  const [catCurrency, setCatCurrency] = useState('');
  const [deleteItem, setDeleteItem] = useState<CatalogueItem | null>(null);

  // Stats
  const [stats, setStats] = useState<BusinessStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  // Stickers
  const [packs, setPacks] = useState<StickerPack[]>([]);
  const [packsLoading, setPacksLoading] = useState(true);
  const [packsError, setPacksError] = useState('');
  const [selectedPack, setSelectedPack] = useState<StickerPack | null>(null);
  const [allStickers, setAllStickers] = useState<Sticker[]>([]);
  const [packLoading, setPackLoading] = useState(false);
  const [packError, setPackError] = useState('');

  const [recentStickers, setRecentStickers] = useState<Sticker[]>([]);
  const [favouriteStickers, setFavouriteStickers] = useState<Sticker[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState('');

  const [stickerQuery, setStickerQuery] = useState('');
  const [stickerResults, setStickerResults] = useState<Sticker[]>([]);
  const [stickerSearchLoading, setStickerSearchLoading] = useState(false);
  const [stickerSearchError, setStickerSearchError] = useState('');
  const [stickerSearched, setStickerSearched] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState('');
  const [sendChatId, setSendChatId] = useState('');

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('businesstools.error'));
    } finally {
      setBusy('');
    }
  };

  const renderState = (
    isLoading: boolean,
    error: string,
    retry: () => void,
    emptyText?: string,
  ) => {
    if (isLoading) {
      return <p role="status" className="text-sm text-ink-2">{t('businesstools.loading')}</p>;
    }
    if (error) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <button type="button" onClick={retry} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('common.retry')}
          </button>
        </div>
      );
    }
    if (emptyText) return <p className="text-sm text-ink-3">{emptyText}</p>;
    return null;
  };

  const categoryLabel = (category: string): string =>
    t(`business.category.${category}`);

  const chatName = (id?: string | null): string => {
    const conv = conversations.find((item) => item.id === id);
    const name = String(conv?.title || '').trim();
    return name || t('businesstools.chat.unnamed');
  };

  // ---------- Loaders ----------
  const loadProfile = async (): Promise<void> => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const data = await apiFetch<ProfileResponse>('/api/business/profile');
      const next = data.profile || { name: '', category: 'other', description: '', address: '', hours: '' };
      setProfile(next);
      setProfileForm(next);
      if (Array.isArray(data.categories) && data.categories.length > 0) setCategories(data.categories);
    } catch {
      setProfileError(t('businesstools.loadError'));
    } finally {
      setProfileLoading(false);
    }
  };

  const loadReplies = async (): Promise<void> => {
    setRepliesLoading(true);
    setRepliesError('');
    try {
      const data = await apiFetch<AutoRepliesResponse>('/api/business/auto-replies');
      setAutoReplies({
        greeting: data.greeting || { text: '', enabled: false },
        away: data.away || { text: '', enabled: false },
      });
    } catch {
      setRepliesError(t('businesstools.loadError'));
    } finally {
      setRepliesLoading(false);
    }
  };

  const loadCatalogue = async (): Promise<void> => {
    setCatalogueLoading(true);
    setCatalogueError('');
    try {
      const data = await apiFetch<CatalogueResponse>('/api/business/catalogue');
      setCatalogue(Array.isArray(data.items) ? data.items : []);
      setCatalogueLimit(Number(data.limit) || 0);
    } catch {
      setCatalogueError(t('businesstools.loadError'));
    } finally {
      setCatalogueLoading(false);
    }
  };

  const loadStats = async (): Promise<void> => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const data = await apiFetch<StatsResponse>('/api/business/stats');
      setStats(data.stats || null);
    } catch {
      setStatsError(t('businesstools.loadError'));
    } finally {
      setStatsLoading(false);
    }
  };

  const loadPacks = async (): Promise<void> => {
    setPacksLoading(true);
    setPacksError('');
    try {
      const data = await apiFetch<{ packs?: StickerPack[] }>('/api/stickers/packs');
      setPacks(Array.isArray(data.packs) ? data.packs : []);
    } catch {
      setPacksError(t('businesstools.loadError'));
    } finally {
      setPacksLoading(false);
    }
  };

  const loadRecent = async (): Promise<void> => {
    setRecentLoading(true);
    setRecentError('');
    try {
      const data = await apiFetch<{ recent?: Sticker[]; favourites?: Sticker[] }>('/api/stickers/recent');
      setRecentStickers(Array.isArray(data.recent) ? data.recent : []);
      setFavouriteStickers(Array.isArray(data.favourites) ? data.favourites : []);
    } catch {
      setRecentError(t('businesstools.loadError'));
    } finally {
      setRecentLoading(false);
    }
  };

  const loadConversations = async (): Promise<void> => {
    setConvLoading(true);
    setConvError('');
    try {
      const data = await apiFetch<{ conversations?: Conversation[] }>('/api/conversations');
      const list = Array.isArray(data.conversations) ? data.conversations : [];
      setConversations(list);
      setSendChatId((current) => current || list[0]?.id || '');
    } catch {
      setConvError(t('businesstools.loadError'));
    } finally {
      setConvLoading(false);
    }
  };

  const loadPackStickers = async (pack: StickerPack): Promise<void> => {
    setPackLoading(true);
    setPackError('');
    try {
      const data = await apiFetch<{ stickers?: Sticker[] }>('/api/stickers/search');
      setAllStickers(Array.isArray(data.stickers) ? data.stickers : []);
    } catch {
      setPackError(t('businesstools.loadError'));
    } finally {
      setPackLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
    void loadReplies();
    void loadCatalogue();
    void loadStats();
    void loadPacks();
    void loadRecent();
    void loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshCurrentTab = async (): Promise<void> => {
    setNotice('');
    setActionError('');
    if (tab === 'business') {
      await Promise.all([loadProfile(), loadReplies(), loadCatalogue(), loadStats()]);
    } else {
      await Promise.all([
        loadPacks(),
        loadRecent(),
        loadConversations(),
        selectedPack ? loadPackStickers(selectedPack) : Promise.resolve(),
        stickerSearched ? runStickerSearch(stickerQuery) : Promise.resolve(),
      ]);
    }
  };

  // ---------- Business actions ----------
  const saveProfile = async (): Promise<void> => {
    if (!profileForm.name.trim()) {
      setActionError(t('business.profile.needName'));
      return;
    }
    if (profileForm.description.trim() && profileForm.description.trim().length < 10) {
      setActionError(t('business.profile.shortDescription'));
      return;
    }
    await runAction('profile-save', async () => {
      const data = await apiFetch<{ profile?: BusinessProfile }>('/api/business/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      if (data.profile) {
        setProfile(data.profile);
        setProfileForm(data.profile);
      }
      setNotice(t('business.profile.saved'));
    });
  };

  const saveReply = async (): Promise<void> => {
    const text = replyText.trim();
    if (!text) {
      setActionError(t('business.replies.needText'));
      return;
    }
    await runAction('reply-save', async () => {
      await apiFetch('/api/business/auto-replies', {
        method: 'PUT',
        body: JSON.stringify({ [replyKind]: { text, enabled: true } }),
      });
      setReplyText('');
      await loadReplies();
      setNotice(t('business.replies.saved'));
    });
  };

  const toggleReply = async (kind: ReplyKind, enabled: boolean): Promise<void> => {
    const current = autoReplies[kind];
    if (!current.text) return;
    await runAction(`reply-toggle-${kind}`, async () => {
      await apiFetch('/api/business/auto-replies', {
        method: 'PUT',
        body: JSON.stringify({ [kind]: { text: current.text, enabled } }),
      });
      await loadReplies();
      setNotice(t(enabled ? 'business.replies.turnedOn' : 'business.replies.turnedOff'));
    });
  };

  const addCatalogueItem = async (): Promise<void> => {
    if (!catName.trim()) {
      setActionError(t('business.catalogue.needName'));
      return;
    }
    if (!catPrice.trim()) {
      setActionError(t('business.catalogue.needPrice'));
      return;
    }
    await runAction('catalogue-add', async () => {
      await apiFetch('/api/business/catalogue', {
        method: 'POST',
        body: JSON.stringify({
          name: catName.trim(),
          price: catPrice.trim(),
          currency: catCurrency.trim() || undefined,
        }),
      });
      setCatName('');
      setCatPrice('');
      setCatCurrency('');
      await loadCatalogue();
      setNotice(t('business.catalogue.added'));
    });
  };

  const toggleCatalogueItem = async (item: CatalogueItem): Promise<void> => {
    const available = item.available === undefined || Boolean(Number(item.available) === 1 || item.available === true);
    await runAction(`catalogue-toggle-${item.id || ''}`, async () => {
      await apiFetch(`/api/business/catalogue/${encodeURIComponent(String(item.id || ''))}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: !available }),
      });
      await loadCatalogue();
      setNotice(t(available ? 'business.catalogue.hidden' : 'business.catalogue.shown'));
    });
  };

  const removeCatalogueItem = async (id: string): Promise<void> => {
    setDeleteItem(null);
    await runAction('catalogue-delete', async () => {
      await apiFetch(`/api/business/catalogue/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadCatalogue();
      setNotice(t('business.catalogue.deleted'));
    });
  };

  // ---------- Sticker actions ----------
  const openPack = async (pack: StickerPack): Promise<void> => {
    if (selectedPack?.id === pack.id) {
      setSelectedPack(null);
      setAllStickers([]);
      setPackError('');
      return;
    }
    setSelectedPack(pack);
    await loadPackStickers(pack);
  };

  const runStickerSearch = async (text?: string): Promise<void> => {
    const q = (text ?? stickerQuery).trim();
    if (!q) {
      setActionError(t('stickers.search.needQuery'));
      return;
    }
    setStickerQuery(q);
    setNotice('');
    setActionError('');
    setStickerSearchLoading(true);
    setStickerSearchError('');
    setStickerSearched(true);
    try {
      const data = await apiFetch<{ stickers?: Sticker[] }>(`/api/stickers/search?q=${encodeURIComponent(q)}`);
      setStickerResults(Array.isArray(data.stickers) ? data.stickers : []);
    } catch {
      setStickerSearchError(t('businesstools.loadError'));
    } finally {
      setStickerSearchLoading(false);
    }
  };

  const setFavourite = async (stickerId: string, favourite: boolean): Promise<void> => {
    await runAction(`${favourite ? 'fav' : 'unfav'}-${stickerId}`, async () => {
      await apiFetch(`/api/stickers/${encodeURIComponent(stickerId)}/favourite`, {
        method: favourite ? 'POST' : 'DELETE',
      });
      await loadRecent();
      setNotice(t(favourite ? 'stickers.favourited' : 'stickers.unfavourited'));
    });
  };

  const sendSticker = async (stickerId: string): Promise<void> => {
    if (!sendChatId) {
      setActionError(t('stickers.send.chooseChat'));
      return;
    }
    await runAction(`send-${stickerId}`, async () => {
      await apiFetch(`/api/stickers/${encodeURIComponent(stickerId)}/send`, {
        method: 'POST',
        body: JSON.stringify({ conversation_id: sendChatId }),
      });
      await loadRecent();
      setNotice(t('stickers.send.sent'));
    });
  };

  const stickerImage = (sticker: Sticker): string => {
    const raw = String(sticker.file_path || '').trim();
    if (!raw || !/^(https?:\/\/|\/)/i.test(raw)) return '';
    if (/\.gif($|[?#])/i.test(raw)) return '';
    return raw;
  };

  const renderStickerCard = (sticker: Sticker, keyPrefix: string) => {
    const stickerId = String(sticker.id || '');
    const image = stickerImage(sticker);
    const emoji = String(sticker.emoji || '').trim();
    const tags = String(sticker.tags || '').trim();
    return (
      <li key={`${keyPrefix}-${stickerId || emoji || tags}`} className="rounded-xl border border-line p-2 space-y-2">
        <div className="h-20 flex items-center justify-center overflow-hidden rounded-lg surface-2">
          {image ? (
            <img
              src={image}
              alt={emoji || tags || t('stickers.imageAlt')}
              loading="lazy"
              decoding="async"
              className="w-16 h-16 object-contain"
            />
          ) : (
            <span className="text-3xl" aria-hidden="true">{emoji || '🙂'}</span>
          )}
        </div>
        {tags && <div className="text-[11px] text-ink-3 line-clamp-2 break-words text-center">{tags}</div>}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => stickerId && void setFavourite(stickerId, true)}
            disabled={!stickerId || busy === `fav-${stickerId}`}
            className="btn btn-secondary min-h-[44px] w-full text-xs"
          >
            {busy === `fav-${stickerId}` ? t('businesstools.saving') : t('stickers.favourite')}
          </button>
          <button
            type="button"
            onClick={() => stickerId && void setFavourite(stickerId, false)}
            disabled={!stickerId || busy === `unfav-${stickerId}`}
            className="btn btn-secondary min-h-[44px] w-full text-xs"
          >
            {busy === `unfav-${stickerId}` ? t('businesstools.saving') : t('stickers.unfavourite')}
          </button>
          <button
            type="button"
            onClick={() => stickerId && void sendSticker(stickerId)}
            disabled={!stickerId || busy === `send-${stickerId}`}
            className="btn btn-primary min-h-[44px] w-full text-xs"
          >
            {busy === `send-${stickerId}` ? t('businesstools.saving') : t('stickers.send.button')}
          </button>
        </div>
      </li>
    );
  };

  const renderStickerGrid = (list: Sticker[], keyPrefix: string, emptyText: string) => {
    if (list.length === 0) return <p className="text-sm text-ink-3">{emptyText}</p>;
    return <ul className="grid grid-cols-2 gap-2">{list.map((sticker) => renderStickerCard(sticker, keyPrefix))}</ul>;
  };

  const renderChatPicker = () => {
    if (convLoading) return <p role="status" className="text-sm text-ink-2">{t('businesstools.loading')}</p>;
    if (convError) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{convError}</p>
          <button type="button" onClick={() => void loadConversations()} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('common.retry')}
          </button>
        </div>
      );
    }
    if (conversations.length === 0) return <p className="text-sm text-ink-3">{t('businesstools.noChats')}</p>;
    return (
      <select
        className="input min-h-[48px] w-full text-base"
        value={sendChatId}
        onChange={(e) => setSendChatId(e.target.value)}
        aria-label={t('businesstools.chatPicker')}
      >
        {conversations.map((conv) => (
          <option key={conv.id} value={conv.id}>{chatName(conv.id)}</option>
        ))}
      </select>
    );
  };

  const packStickers = selectedPack ? allStickers.filter((sticker) => sticker.pack_id === selectedPack.id) : [];
  const replyKinds: ReplyKind[] = ['greeting', 'away'];

  return (
    <div className="w-full space-y-4" data-testid="business-tools-view">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl font-bold">{t('businesstools.title')}</h1>
          <p className="text-sm text-ink-2">{t('businesstools.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshCurrentTab()}
          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
        >
          {t('businesstools.refresh')}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('business')}
          className={`min-h-[48px] flex-1 rounded-xl px-3 text-sm font-semibold ${tab === 'business' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('businesstools.tab.business')}
        </button>
        <button
          type="button"
          onClick={() => setTab('stickers')}
          className={`min-h-[48px] flex-1 rounded-xl px-3 text-sm font-semibold ${tab === 'stickers' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('businesstools.tab.stickers')}
        </button>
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

      {tab === 'business' && (
        <>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
            {t('business.note')}
          </div>

          {/* Business profile */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('business.profile.title')}</h2>
              <p className="text-xs text-ink-2">{t('business.profile.desc')}</p>
            </div>
            {renderState(profileLoading, profileError, () => void loadProfile(), !profileLoading && !profileError && !profile ? t('business.profile.empty') : undefined)}
            {!profileLoading && !profileError && profile && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.profile.name')}</span>
                  <input
                    className="input min-h-[48px] w-full text-base"
                    value={profileForm.name}
                    maxLength={80}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    placeholder={t('business.profile.namePlaceholder')}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.profile.category')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={profileForm.category}
                    onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}
                  >
                    {(categories.length > 0 ? categories : FALLBACK_CATEGORIES).map((category) => (
                      <option key={category} value={category}>{categoryLabel(category)}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.profile.description')}</span>
                  <textarea
                    className="input min-h-[96px] w-full text-base"
                    value={profileForm.description}
                    maxLength={500}
                    onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                    placeholder={t('business.profile.descriptionPlaceholder')}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.profile.address')}</span>
                  <input
                    className="input min-h-[48px] w-full text-base"
                    value={profileForm.address}
                    maxLength={200}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    placeholder={t('business.profile.addressPlaceholder')}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.profile.hours')}</span>
                  <input
                    className="input min-h-[48px] w-full text-base"
                    value={profileForm.hours}
                    maxLength={120}
                    onChange={(e) => setProfileForm({ ...profileForm, hours: e.target.value })}
                    placeholder={t('business.profile.hoursPlaceholder')}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void saveProfile()}
                  disabled={busy === 'profile-save'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'profile-save' ? t('businesstools.saving') : t('business.profile.save')}
                </button>
              </div>
            )}
          </section>

          {/* Greeting and auto replies */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('business.replies.title')}</h2>
              <p className="text-xs text-ink-2">{t('business.replies.desc')}</p>
            </div>
            {renderState(
              repliesLoading,
              repliesError,
              () => void loadReplies(),
              !repliesLoading && !repliesError && !autoReplies.greeting.text && !autoReplies.away.text
                ? t('business.replies.empty')
                : undefined,
            )}
            {!repliesLoading && !repliesError && (autoReplies.greeting.text || autoReplies.away.text) && (
              <ul className="space-y-2">
                {replyKinds.map((kind) => {
                  const reply = autoReplies[kind];
                  if (!reply.text) return null;
                  return (
                    <li key={kind} className="rounded-xl border border-line p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold">{t(`business.replies.kind.${kind}`)}</span>
                        <span className="text-[11px] text-ink-3 shrink-0">
                          {reply.enabled ? t('business.replies.on') : t('business.replies.off')}
                        </span>
                      </div>
                      <p className="text-sm break-words">{reply.text}</p>
                      <button
                        type="button"
                        onClick={() => void toggleReply(kind, !reply.enabled)}
                        disabled={busy === `reply-toggle-${kind}`}
                        className="btn btn-secondary min-h-[44px] w-full text-xs"
                      >
                        {busy === `reply-toggle-${kind}`
                          ? t('businesstools.saving')
                          : reply.enabled
                            ? t('business.replies.turnOff')
                            : t('business.replies.turnOn')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!repliesLoading && !repliesError && (
              <div className="space-y-2 pt-2 border-t border-line">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.replies.kindLabel')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={replyKind}
                    onChange={(e) => setReplyKind(e.target.value as ReplyKind)}
                  >
                    <option value="greeting">{t('business.replies.kind.greeting')}</option>
                    <option value="away">{t('business.replies.kind.away')}</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.replies.textLabel')}</span>
                  <textarea
                    className="input min-h-[80px] w-full text-base"
                    value={replyText}
                    maxLength={300}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={t('business.replies.textPlaceholder')}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void saveReply()}
                  disabled={busy === 'reply-save'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'reply-save' ? t('businesstools.saving') : t('business.replies.save')}
                </button>
              </div>
            )}
          </section>

          {/* Catalogue */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('business.catalogue.title')}</h2>
              <p className="text-xs text-ink-2">{t('business.catalogue.desc')}</p>
            </div>
            {renderState(
              catalogueLoading,
              catalogueError,
              () => void loadCatalogue(),
              !catalogueLoading && !catalogueError && catalogue.length === 0 ? t('business.catalogue.empty') : undefined,
            )}
            {!catalogueLoading && !catalogueError && catalogue.length > 0 && (
              <ul className="space-y-2">
                {catalogue.map((item) => {
                  const available = item.available === undefined || Boolean(Number(item.available) === 1 || item.available === true);
                  const itemId = String(item.id || '');
                  return (
                    <li key={itemId} className="rounded-xl border border-line p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold break-words">{item.name || t('business.catalogue.unnamed')}</div>
                          <div className="text-xs text-ink-2">{t('business.catalogue.price', { price: formatPrice(item.price_cents, item.currency) })}</div>
                        </div>
                        {!available && (
                          <span className="text-[11px] shrink-0 px-2 py-1 rounded-full border border-line text-ink-3">
                            {t('business.catalogue.unavailable')}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleCatalogueItem(item)}
                          disabled={busy === `catalogue-toggle-${itemId}`}
                          className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                        >
                          {busy === `catalogue-toggle-${itemId}`
                            ? t('businesstools.saving')
                            : available
                              ? t('business.catalogue.hide')
                              : t('business.catalogue.show')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteItem(item)}
                          className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                        >
                          {t('business.catalogue.delete')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!catalogueLoading && !catalogueError && (
              <div className="space-y-2 pt-2 border-t border-line">
                <h3 className="text-sm font-semibold">{t('business.catalogue.addTitle')}</h3>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('business.catalogue.name')}</span>
                  <input
                    className="input min-h-[48px] w-full text-base"
                    value={catName}
                    maxLength={80}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder={t('business.catalogue.namePlaceholder')}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('business.catalogue.itemPrice')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      inputMode="decimal"
                      value={catPrice}
                      onChange={(e) => setCatPrice(e.target.value)}
                      placeholder={t('business.catalogue.pricePlaceholder')}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">{t('business.catalogue.currency')}</span>
                    <input
                      className="input min-h-[48px] w-full text-base"
                      value={catCurrency}
                      maxLength={3}
                      onChange={(e) => setCatCurrency(e.target.value.toUpperCase())}
                      placeholder={t('business.catalogue.currencyPlaceholder')}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void addCatalogueItem()}
                  disabled={busy === 'catalogue-add'}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === 'catalogue-add' ? t('businesstools.saving') : t('business.catalogue.add')}
                </button>
                {catalogueLimit > 0 && (
                  <p className="text-xs text-ink-3">{t('business.catalogue.limit', { count: catalogue.length, limit: catalogueLimit })}</p>
                )}
              </div>
            )}
          </section>

          {/* Stats */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('business.stats.title')}</h2>
              <p className="text-xs text-ink-2">{t('business.stats.desc')}</p>
            </div>
            {renderState(statsLoading, statsError, () => void loadStats(), !statsLoading && !statsError && !stats ? t('business.stats.empty') : undefined)}
            {!statsLoading && !statsError && stats && (
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-line p-3 text-center">
                  <div className="text-2xl font-bold">{Number(stats.total) || 0}</div>
                  <div className="text-[11px] text-ink-2">{t('business.stats.messages')}</div>
                </div>
                <div className="rounded-xl border border-line p-3 text-center">
                  <div className="text-2xl font-bold">{Number(stats.today) || 0}</div>
                  <div className="text-[11px] text-ink-2">{t('business.stats.today')}</div>
                </div>
                <div className="rounded-xl border border-line p-3 text-center">
                  <div className="text-2xl font-bold">{Number(stats.customers) || 0}</div>
                  <div className="text-[11px] text-ink-2">{t('business.stats.customers')}</div>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {tab === 'stickers' && (
        <>
          {/* Send chat picker */}
          <section className="card p-4 sm:p-5 space-y-2">
            <h2 className="font-display text-lg font-bold">{t('stickers.send.title')}</h2>
            <p className="text-xs text-ink-2">{t('stickers.send.desc')}</p>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('stickers.send.chat')}</span>
              {renderChatPicker()}
            </label>
          </section>

          {/* Packs */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('stickers.packs.title')}</h2>
              <p className="text-xs text-ink-2">{t('stickers.packs.desc')}</p>
            </div>
            {renderState(packsLoading, packsError, () => void loadPacks(), !packsLoading && !packsError && packs.length === 0 ? t('stickers.packs.empty') : undefined)}
            {!packsLoading && !packsError && packs.length > 0 && (
              <ul className="space-y-2">
                {packs.map((pack) => {
                  const active = selectedPack?.id === pack.id;
                  return (
                    <li key={pack.id} className="rounded-xl border border-line p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-2xl" aria-hidden="true">{pack.cover_emoji || '🙂'}</span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold break-words">{pack.name || t('stickers.packs.unnamed')}</div>
                          <div className="text-xs text-ink-2">{t('stickers.packs.count', { count: Number(pack.stickers) || 0 })}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void openPack(pack)}
                        className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
                      >
                        {active ? t('stickers.packs.close') : t('stickers.packs.open')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {selectedPack && (
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold break-words">
                    {t('stickers.pack.title', { name: selectedPack.name || t('stickers.packs.unnamed') })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedPack(null)}
                    className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
                  >
                    {t('stickers.packs.close')}
                  </button>
                </div>
                {renderState(packLoading, packError, () => void loadPackStickers(selectedPack), !packLoading && !packError && packStickers.length === 0 ? t('stickers.pack.empty') : undefined)}
                {!packLoading && !packError && packStickers.length > 0 && renderStickerGrid(packStickers, 'pack', t('stickers.pack.empty'))}
              </div>
            )}
          </section>

          {/* Recent stickers */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('stickers.recent.title')}</h2>
              <p className="text-xs text-ink-2">{t('stickers.recent.desc')}</p>
            </div>
            {renderState(recentLoading, recentError, () => void loadRecent(), !recentLoading && !recentError && recentStickers.length === 0 ? t('stickers.recent.empty') : undefined)}
            {!recentLoading && !recentError && recentStickers.length > 0 && renderStickerGrid(recentStickers, 'recent', t('stickers.recent.empty'))}
            {!recentLoading && !recentError && favouriteStickers.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-line">
                <h3 className="text-sm font-semibold">{t('stickers.favourites.title')}</h3>
                {renderStickerGrid(favouriteStickers, 'fav', t('stickers.recent.empty'))}
              </div>
            )}
          </section>

          {/* Sticker search */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('stickers.search.title')}</h2>
              <p className="text-xs text-ink-2">{t('stickers.search.desc')}</p>
            </div>
            <form
              className="flex flex-col sm:flex-row gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void runStickerSearch();
              }}
            >
              <input
                type="search"
                className="input min-h-[48px] flex-1 text-base"
                value={stickerQuery}
                onChange={(e) => setStickerQuery(e.target.value)}
                placeholder={t('stickers.search.placeholder')}
                aria-label={t('stickers.search.placeholder')}
              />
              <button type="submit" disabled={stickerSearchLoading} className="btn btn-primary min-h-[48px] px-4 text-sm">
                {stickerSearchLoading ? t('stickers.search.working') : t('common.search')}
              </button>
            </form>
            {renderState(
              stickerSearchLoading,
              stickerSearchError,
              () => void runStickerSearch(),
              stickerSearched && !stickerSearchLoading && !stickerSearchError && stickerResults.length === 0
                ? t('stickers.search.empty')
                : undefined,
            )}
            {!stickerSearchLoading && !stickerSearchError && !stickerSearched && (
              <p className="text-xs text-ink-3">{t('stickers.search.prompt')}</p>
            )}
            {!stickerSearchLoading && !stickerSearchError && stickerSearched && stickerResults.length > 0 && (
              renderStickerGrid(stickerResults, 'search', t('stickers.search.empty'))
            )}
          </section>
        </>
      )}

      {deleteItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('business.catalogue.confirmTitle')}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('business.catalogue.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('business.catalogue.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => deleteItem.id && void removeCatalogueItem(String(deleteItem.id))}
                className="btn btn-primary min-h-[52px] w-full text-sm"
              >
                {t('business.catalogue.confirmDelete')}
              </button>
              <button
                type="button"
                onClick={() => setDeleteItem(null)}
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

export default BusinessToolsView;
