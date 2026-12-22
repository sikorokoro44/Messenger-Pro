import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, formatDateTime } from '../i18n';
import { copyToClipboard } from '../lib/profilePhoto';
import { formatMoney, parseMoneyToCents, scamReportSummary } from '../lib/extras';

interface MarketplaceListing {
  id: string;
  seller_id: string;
  title: string;
  description?: string;
  price_cents?: number;
  currency?: string;
  price_text?: string;
  photo_url?: string | null;
  status?: string;
  created_at?: string;
}

interface PriceListItem {
  name: string;
  qty: number;
  price_cents: number;
}

interface PriceListRecord {
  id: string;
  title: string;
  currency: string;
  items: PriceListItem[];
  total: string;
}

interface CollectionRecord {
  id: string;
  title: string;
  currency: string;
  tally: { total: number; target: number; left: number; done: boolean; text: string };
  next_meeting: string;
}

interface SafetyCheckRecord {
  id: string;
  minutes: number;
  due_at: string;
  status: string;
  due?: boolean;
}

interface QuickRepliesResponse {
  replies: string[];
  status_templates: string[];
  data_tips?: string[];
}

interface CallReplyResponse {
  text: string;
  nudge: string;
}

interface ToolsViewProps {
  currentUserId?: string;
}

const SAFETY_MINUTES = [15, 30, 60, 180] as const;
const PANIC_STEP_KEYS = ['tools.panic.step1', 'tools.panic.step2', 'tools.panic.step3'];

export const ToolsView: React.FC<ToolsViewProps> = ({ currentUserId }) => {
  const t = useT();
  const { lang } = useLanguage();

  const [initialLoading, setInitialLoading] = useState(true);
  const [initialError, setInitialError] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [marketForm, setMarketForm] = useState({ title: '', description: '', price: '', photo_url: '' });

  const [priceLists, setPriceLists] = useState<PriceListRecord[]>([]);
  const [priceTitle, setPriceTitle] = useState('');
  const [priceItem, setPriceItem] = useState({ name: '', qty: '1', price: '' });
  const [priceDraftItems, setPriceDraftItems] = useState<Array<{ name: string; qty: number; price: string }>>([]);

  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [collectionForm, setCollectionForm] = useState({ title: '', target: '', meeting_day: '1' });
  const [contributionAmounts, setContributionAmounts] = useState<Record<string, string>>({});

  const [safetyChecks, setSafetyChecks] = useState<SafetyCheckRecord[]>([]);

  const [scamLink, setScamLink] = useState('');
  const [scamNote, setScamNote] = useState('');
  const [scamResult, setScamResult] = useState<{ flagged: boolean } | null>(null);

  const [panicOpen, setPanicOpen] = useState(false);
  const [panicSteps, setPanicSteps] = useState<string[]>([]);

  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [statusTemplates, setStatusTemplates] = useState<string[]>([]);
  const [copied, setCopied] = useState('');

  const [replyName, setReplyName] = useState('');
  const [replyResult, setReplyResult] = useState<CallReplyResponse | null>(null);

  const scamPreview = useMemo(
    () => scamReportSummary({ link: scamLink, note: scamNote }),
    [scamLink, scamNote],
  );

  const priceDraftTotal = useMemo(
    () => priceDraftItems.reduce((sum, item) => sum + Math.max(1, Math.round(Number(item.qty) || 1)) * parseMoneyToCents(item.price), 0),
    [priceDraftItems],
  );

  const formatDue = (value: string): string => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return formatDateTime(date, lang);
  };

  const reloadMarketplace = async (): Promise<void> => {
    const data = await apiFetch<{ listings: MarketplaceListing[] }>('/api/extras/marketplace');
    setListings(Array.isArray(data.listings) ? data.listings : []);
  };

  const reloadPriceLists = async (): Promise<void> => {
    const data = await apiFetch<{ lists: PriceListRecord[] }>('/api/extras/price-lists');
    setPriceLists(Array.isArray(data.lists) ? data.lists : []);
  };

  const reloadCollections = async (): Promise<void> => {
    const data = await apiFetch<{ collections: CollectionRecord[] }>('/api/extras/collections');
    setCollections(Array.isArray(data.collections) ? data.collections : []);
  };

  const reloadSafetyChecks = async (): Promise<void> => {
    const data = await apiFetch<{ checks: SafetyCheckRecord[] }>('/api/extras/safety-check');
    setSafetyChecks(Array.isArray(data.checks) ? data.checks : []);
  };

  const reloadQuickReplies = async (): Promise<void> => {
    const data = await apiFetch<QuickRepliesResponse>('/api/extras/quick-replies');
    setQuickReplies(Array.isArray(data.replies) ? data.replies : []);
    setStatusTemplates(Array.isArray(data.status_templates) ? data.status_templates : []);
  };

  const loadAll = async (): Promise<void> => {
    setInitialLoading(true);
    setInitialError(null);
    try {
      await Promise.all([
        reloadMarketplace(),
        reloadPriceLists(),
        reloadCollections(),
        reloadSafetyChecks(),
        reloadQuickReplies(),
      ]);
    } catch {
      setInitialError(t('tools.loadError'));
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('tools.error'));
    } finally {
      setBusy('');
    }
  };

  const createListing = async (): Promise<void> => {
    if (!marketForm.title.trim() || !marketForm.price.trim()) {
      setActionError(t('tools.required'));
      return;
    }
    await runAction('market-create', async () => {
      await apiFetch('/api/extras/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          title: marketForm.title.trim(),
          description: marketForm.description.trim(),
          price: marketForm.price.trim(),
          photo_url: marketForm.photo_url.trim(),
        }),
      });
      setMarketForm({ title: '', description: '', price: '', photo_url: '' });
      await reloadMarketplace();
      setNotice(t('tools.marketplace.created'));
    });
  };

  const closeListing = async (id: string): Promise<void> => {
    await runAction(`market-close-${id}`, async () => {
      await apiFetch(`/api/extras/marketplace/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await reloadMarketplace();
      setNotice(t('tools.marketplace.closed'));
    });
  };

  const addPriceItem = (): void => {
    if (!priceItem.name.trim() || !priceItem.price.trim()) {
      setActionError(t('tools.required'));
      return;
    }
    setActionError('');
    setPriceDraftItems((current) => [
      ...current,
      {
        name: priceItem.name.trim(),
        qty: Math.max(1, Math.round(Number(priceItem.qty) || 1)),
        price: priceItem.price.trim(),
      },
    ]);
    setPriceItem({ name: '', qty: '1', price: '' });
  };

  const savePriceList = async (): Promise<void> => {
    if (!priceTitle.trim()) {
      setActionError(t('tools.required'));
      return;
    }
    await runAction('price-save', async () => {
      await apiFetch('/api/extras/price-lists', {
        method: 'POST',
        body: JSON.stringify({
          title: priceTitle.trim(),
          currency: 'SZL',
          items: priceDraftItems.map((item) => ({ name: item.name, qty: item.qty, price: item.price })),
        }),
      });
      setPriceTitle('');
      setPriceDraftItems([]);
      await reloadPriceLists();
      setNotice(t('tools.pricelists.created'));
    });
  };

  const createCollection = async (): Promise<void> => {
    if (!collectionForm.title.trim() || !collectionForm.target.trim()) {
      setActionError(t('tools.required'));
      return;
    }
    await runAction('collection-create', async () => {
      await apiFetch('/api/extras/collections', {
        method: 'POST',
        body: JSON.stringify({
          title: collectionForm.title.trim(),
          target: collectionForm.target.trim(),
          meeting_day: Math.min(28, Math.max(1, Math.round(Number(collectionForm.meeting_day) || 1))),
        }),
      });
      setCollectionForm({ title: '', target: '', meeting_day: '1' });
      await reloadCollections();
      setNotice(t('tools.collections.created'));
    });
  };

  const addContribution = async (collectionId: string): Promise<void> => {
    const amount = String(contributionAmounts[collectionId] ?? '').trim();
    if (!amount) {
      setActionError(t('tools.required'));
      return;
    }
    await runAction(`contribution-${collectionId}`, async () => {
      await apiFetch(`/api/extras/collections/${encodeURIComponent(collectionId)}/contributions`, {
        method: 'POST',
        body: JSON.stringify({ amount }),
      });
      setContributionAmounts((current) => ({ ...current, [collectionId]: '' }));
      await reloadCollections();
      setNotice(t('tools.collections.added'));
    });
  };

  const startSafetyCheck = async (minutes: number): Promise<void> => {
    await runAction(`safety-${minutes}`, async () => {
      await apiFetch('/api/extras/safety-check', {
        method: 'POST',
        body: JSON.stringify({ minutes }),
      });
      await reloadSafetyChecks();
      setNotice(t('tools.safety.started'));
    });
  };

  const markSafetyDone = async (id: string): Promise<void> => {
    await runAction(`safety-done-${id}`, async () => {
      await apiFetch(`/api/extras/safety-check/${encodeURIComponent(id)}/done`, { method: 'POST', body: JSON.stringify({}) });
      await reloadSafetyChecks();
      setNotice(t('tools.safety.doneMsg'));
    });
  };

  const saveScamReport = async (): Promise<void> => {
    if (!scamLink.trim() && !scamNote.trim()) {
      setActionError(t('tools.required'));
      return;
    }
    await runAction('scam-save', async () => {
      const result = await apiFetch<{ flagged: boolean }>('/api/extras/scam-report', {
        method: 'POST',
        body: JSON.stringify({ link: scamLink.trim(), note: scamNote.trim() }),
      });
      setScamResult({ flagged: Boolean(result.flagged) });
    });
  };

  const startPanic = async (): Promise<void> => {
    setPanicOpen(false);
    await runAction('panic', async () => {
      const result = await apiFetch<{ ok: boolean; steps: string[] }>('/api/extras/panic', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setPanicSteps(Array.isArray(result.steps) ? result.steps : []);
      setNotice(t('tools.panic.done'));
    });
  };

  const copyText = async (text: string, marker: string): Promise<void> => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(marker);
      setNotice(t('tools.copied'));
    } else {
      setActionError(t('tools.error'));
    }
  };

  const showCallReply = async (): Promise<void> => {
    if (!replyName.trim()) {
      setActionError(t('tools.callreply.empty'));
      return;
    }
    await runAction('call-reply', async () => {
      const result = await apiFetch<CallReplyResponse>(`/api/extras/call-reply?name=${encodeURIComponent(replyName.trim())}`);
      setReplyResult({ text: result.text || '', nudge: result.nudge || '' });
    });
  };

  return (
    <div className="w-full space-y-4" data-testid="tools-view">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold">{t('tools.title')}</h1>
        <p className="text-sm text-ink-2">{t('tools.subtitle')}</p>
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

      {initialLoading && (
        <div className="card p-4 text-sm text-ink-2" role="status">
          {t('tools.loading')}
        </div>
      )}

      {!initialLoading && initialError && (
        <div className="card p-4 space-y-3" role="alert">
          <p className="text-sm text-red-700 dark:text-red-300">{initialError}</p>
          <button type="button" onClick={() => void loadAll()} className="btn btn-primary min-h-[48px] w-full text-sm">
            {t('tools.retry')}
          </button>
        </div>
      )}

      {!initialLoading && !initialError && (
        <>
          {/* Marketplace */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.marketplace.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.marketplace.desc')}</p>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">{t('tools.marketplace.createTitle')}</h3>
              <input
                className="input min-h-[48px] w-full text-base"
                placeholder={t('tools.marketplace.itemTitle')}
                value={marketForm.title}
                onChange={(e) => setMarketForm({ ...marketForm, title: e.target.value })}
                aria-label={t('tools.marketplace.itemTitle')}
              />
              <textarea
                className="input min-h-[80px] w-full text-base"
                placeholder={t('tools.marketplace.itemDescription')}
                value={marketForm.description}
                onChange={(e) => setMarketForm({ ...marketForm, description: e.target.value })}
                aria-label={t('tools.marketplace.itemDescription')}
              />
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="decimal"
                placeholder={t('tools.marketplace.price')}
                value={marketForm.price}
                onChange={(e) => setMarketForm({ ...marketForm, price: e.target.value })}
                aria-label={t('tools.marketplace.price')}
              />
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="url"
                placeholder={t('tools.marketplace.photo')}
                value={marketForm.photo_url}
                onChange={(e) => setMarketForm({ ...marketForm, photo_url: e.target.value })}
                aria-label={t('tools.marketplace.photo')}
              />
              <button
                type="button"
                onClick={() => void createListing()}
                disabled={busy === 'market-create'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'market-create' ? t('tools.working') : t('tools.marketplace.create')}
              </button>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{t('tools.marketplace.listTitle')}</h3>
              {listings.length === 0 && <p className="text-sm text-ink-3">{t('tools.marketplace.empty')}</p>}
              {listings.map((listing) => (
                <div key={listing.id} className="rounded-xl border border-line p-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm break-words">{listing.title}</div>
                      {listing.description && <p className="text-xs text-ink-2 break-words">{listing.description}</p>}
                      <div className="text-sm font-semibold accent-text">
                        {listing.price_text || formatMoney(listing.price_cents, listing.currency || 'SZL')}
                      </div>
                    </div>
                    {listing.photo_url && (
                      <img src={listing.photo_url} alt={listing.title} className="w-16 h-16 rounded-lg object-cover shrink-0" />
                    )}
                  </div>
                  {currentUserId && listing.seller_id === currentUserId && (
                    <button
                      type="button"
                      onClick={() => void closeListing(listing.id)}
                      disabled={busy === `market-close-${listing.id}`}
                      className="btn btn-secondary min-h-[44px] w-full text-xs"
                    >
                      {busy === `market-close-${listing.id}` ? t('tools.working') : t('tools.marketplace.close')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Price lists */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.pricelists.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.pricelists.desc')}</p>
            </div>
            <div className="space-y-3">
              <input
                className="input min-h-[48px] w-full text-base"
                placeholder={t('tools.pricelists.name')}
                value={priceTitle}
                onChange={(e) => setPriceTitle(e.target.value)}
                aria-label={t('tools.pricelists.name')}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  className="input min-h-[48px] w-full text-base"
                  placeholder={t('tools.pricelists.itemName')}
                  value={priceItem.name}
                  onChange={(e) => setPriceItem({ ...priceItem, name: e.target.value })}
                  aria-label={t('tools.pricelists.itemName')}
                />
                <input
                  className="input min-h-[48px] w-full text-base"
                  inputMode="numeric"
                  placeholder={t('tools.pricelists.qty')}
                  value={priceItem.qty}
                  onChange={(e) => setPriceItem({ ...priceItem, qty: e.target.value })}
                  aria-label={t('tools.pricelists.qty')}
                />
                <input
                  className="input min-h-[48px] w-full text-base"
                  inputMode="decimal"
                  placeholder={t('tools.pricelists.price')}
                  value={priceItem.price}
                  onChange={(e) => setPriceItem({ ...priceItem, price: e.target.value })}
                  aria-label={t('tools.pricelists.price')}
                />
              </div>
              <button type="button" onClick={addPriceItem} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('tools.pricelists.addItem')}
              </button>
              {priceDraftItems.length > 0 && (
                <div className="space-y-2">
                  {priceDraftItems.map((item, index) => (
                    <div key={`${item.name}-${index}`} className="flex items-center justify-between gap-2 rounded-lg border border-line p-2 text-sm">
                      <span className="min-w-0 break-words">
                        {item.name} × {item.qty} · {formatMoney(parseMoneyToCents(item.price), 'SZL')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPriceDraftItems((current) => current.filter((_, i) => i !== index))}
                        className="btn btn-secondary min-h-[40px] text-xs shrink-0"
                      >
                        {t('tools.pricelists.removeItem')}
                      </button>
                    </div>
                  ))}
                  <div className="text-sm font-semibold">
                    {t('tools.pricelists.total')}: {formatMoney(priceDraftTotal, 'SZL')}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => void savePriceList()}
                disabled={busy === 'price-save'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'price-save' ? t('tools.working') : t('tools.pricelists.save')}
              </button>
            </div>
            <div className="space-y-2">
              {priceLists.length === 0 && <p className="text-sm text-ink-3">{t('tools.pricelists.empty')}</p>}
              {priceLists.map((list) => (
                <div key={list.id} className="rounded-xl border border-line p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm break-words">{list.title}</span>
                    <span className="text-sm font-semibold accent-text shrink-0">{list.total}</span>
                  </div>
                  <div className="text-xs text-ink-2">
                    {t('tools.pricelists.items')}: {Array.isArray(list.items) ? list.items.length : 0}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Collections */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.collections.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.collections.desc')}</p>
            </div>
            <div className="space-y-3">
              <input
                className="input min-h-[48px] w-full text-base"
                placeholder={t('tools.collections.name')}
                value={collectionForm.title}
                onChange={(e) => setCollectionForm({ ...collectionForm, title: e.target.value })}
                aria-label={t('tools.collections.name')}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  className="input min-h-[48px] w-full text-base"
                  inputMode="decimal"
                  placeholder={t('tools.collections.target')}
                  value={collectionForm.target}
                  onChange={(e) => setCollectionForm({ ...collectionForm, target: e.target.value })}
                  aria-label={t('tools.collections.target')}
                />
                <input
                  className="input min-h-[48px] w-full text-base"
                  inputMode="numeric"
                  placeholder={t('tools.collections.meetingDay')}
                  value={collectionForm.meeting_day}
                  onChange={(e) => setCollectionForm({ ...collectionForm, meeting_day: e.target.value })}
                  aria-label={t('tools.collections.meetingDay')}
                />
              </div>
              <button
                type="button"
                onClick={() => void createCollection()}
                disabled={busy === 'collection-create'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'collection-create' ? t('tools.working') : t('tools.collections.create')}
              </button>
            </div>
            <div className="space-y-2">
              {collections.length === 0 && <p className="text-sm text-ink-3">{t('tools.collections.empty')}</p>}
              {collections.map((collection) => {
                const percent = collection.tally?.target
                  ? Math.min(100, Math.round((collection.tally.total / collection.tally.target) * 100))
                  : 0;
                return (
                  <div key={collection.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm break-words">{collection.title}</span>
                      {collection.tally?.done && (
                        <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 shrink-0">
                          {t('tools.collections.done')}
                        </span>
                      )}
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="text-xs text-ink-2">
                      {t('tools.collections.progress')}: {collection.tally?.text || formatMoney(collection.tally?.total, 'SZL')}
                    </div>
                    <div className="text-xs text-ink-2">
                      {t('tools.collections.nextMeeting')}: {collection.next_meeting}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        className="input min-h-[48px] flex-1 text-base"
                        inputMode="decimal"
                        placeholder={t('tools.collections.addAmount')}
                        value={contributionAmounts[collection.id] ?? ''}
                        onChange={(e) => setContributionAmounts((current) => ({ ...current, [collection.id]: e.target.value }))}
                        aria-label={t('tools.collections.addAmount')}
                      />
                      <button
                        type="button"
                        onClick={() => void addContribution(collection.id)}
                        disabled={busy === `contribution-${collection.id}`}
                        className="btn btn-primary min-h-[48px] text-sm"
                      >
                        {busy === `contribution-${collection.id}` ? t('tools.working') : t('tools.collections.addContribution')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Safety check */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.safety.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.safety.desc')}</p>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{t('tools.safety.start')}</h3>
              <div className="grid grid-cols-2 gap-2">
                {SAFETY_MINUTES.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => void startSafetyCheck(minutes)}
                    disabled={busy === `safety-${minutes}`}
                    className="btn btn-primary min-h-[48px] text-sm"
                  >
                    {t('tools.safety.minutes', { minutes })}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {safetyChecks.length === 0 && <p className="text-sm text-ink-3">{t('tools.safety.empty')}</p>}
              {safetyChecks.map((check) => (
                <div key={check.id} className="rounded-xl border border-line p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{t('tools.safety.minutes', { minutes: check.minutes })}</span>
                    <span className="text-xs text-ink-2">
                      {check.status === 'safe'
                        ? t('tools.safety.done')
                        : check.due
                          ? t('tools.safety.due')
                          : t('tools.safety.notDue')}
                    </span>
                  </div>
                  <div className="text-xs text-ink-2">
                    {t('tools.safety.whenDue', { time: formatDue(check.due_at) })}
                  </div>
                  {check.status !== 'safe' && (
                    <button
                      type="button"
                      onClick={() => void markSafetyDone(check.id)}
                      disabled={busy === `safety-done-${check.id}`}
                      className="btn btn-secondary min-h-[44px] w-full text-xs"
                    >
                      {busy === `safety-done-${check.id}` ? t('tools.working') : t('tools.safety.markDone')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Scam report */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.scam.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.scam.desc')}</p>
            </div>
            <div className="space-y-3">
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="url"
                placeholder={t('tools.scam.link')}
                value={scamLink}
                onChange={(e) => setScamLink(e.target.value)}
                aria-label={t('tools.scam.link')}
              />
              <textarea
                className="input min-h-[90px] w-full text-base"
                placeholder={t('tools.scam.note')}
                value={scamNote}
                onChange={(e) => setScamNote(e.target.value)}
                aria-label={t('tools.scam.note')}
              />
              {(scamPreview.flagged || scamResult?.flagged) && (
                <div role="alert" className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-200">
                  <span className="font-semibold">{t('tools.scam.flagged')}: </span>
                  {t('tools.scam.warning')}
                </div>
              )}
              {scamResult && !scamResult.flagged && (
                <div role="status" className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200">
                  {t('tools.scam.saved')}
                </div>
              )}
              <button
                type="button"
                onClick={() => void saveScamReport()}
                disabled={busy === 'scam-save'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'scam-save' ? t('tools.working') : t('tools.scam.check')}
              </button>
            </div>
          </section>

          {/* Panic */}
          <section className="card p-4 sm:p-5 space-y-4 border-red-200 dark:border-red-900">
            <div>
              <h2 className="font-display text-lg font-bold text-red-700 dark:text-red-300">{t('tools.panic.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.panic.desc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setPanicOpen(true)}
              disabled={busy === 'panic'}
              className="min-h-[56px] w-full rounded-xl px-4 py-3 text-base font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 disabled:opacity-60"
            >
              {busy === 'panic' ? t('tools.working') : t('tools.panic.button')}
            </button>
            {panicSteps.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">{t('tools.panic.stepsTitle')}</h3>
                <ol className="list-decimal pl-5 space-y-1 text-sm text-ink-2">
                  {panicSteps.map((step, index) => (
                    <li key={`${step}-${index}`}>{t(PANIC_STEP_KEYS[index] || 'tools.panic.step1')}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {/* Quick replies */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.quick.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.quick.desc')}</p>
            </div>
            {quickReplies.length === 0 && <p className="text-sm text-ink-3">{t('tools.quick.empty')}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => void copyText(reply, `reply-${reply}`)}
                  className="btn btn-secondary min-h-[48px] text-sm text-left justify-start"
                >
                  {copied === `reply-${reply}` ? `${t('tools.copied')}: ${reply}` : reply}
                </button>
              ))}
            </div>
          </section>

          {/* Status templates */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.templates.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.templates.desc')}</p>
            </div>
            {statusTemplates.length === 0 && <p className="text-sm text-ink-3">{t('tools.templates.empty')}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {statusTemplates.map((template) => (
                <button
                  key={template}
                  type="button"
                  onClick={() => void copyText(template, `template-${template}`)}
                  className="btn btn-secondary min-h-[48px] text-sm text-left justify-start"
                >
                  {copied === `template-${template}` ? `${t('tools.copied')}: ${template}` : template}
                </button>
              ))}
            </div>
          </section>

          {/* Call back reply and missed call nudge */}
          <section className="card p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t('tools.callreply.title')}</h2>
              <p className="text-xs text-ink-2">{t('tools.callreply.desc')}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                className="input min-h-[48px] flex-1 text-base"
                placeholder={t('tools.callreply.name')}
                value={replyName}
                onChange={(e) => setReplyName(e.target.value)}
                aria-label={t('tools.callreply.name')}
              />
              <button
                type="button"
                onClick={() => void showCallReply()}
                disabled={busy === 'call-reply'}
                className="btn btn-primary min-h-[48px] text-sm"
              >
                {busy === 'call-reply' ? t('tools.working') : t('tools.callreply.show')}
              </button>
            </div>
            {replyResult && (
              <div className="space-y-2">
                <div className="rounded-xl border border-line p-3">
                  <div className="text-xs text-ink-3">{t('tools.callreply.reply')}</div>
                  <div className="text-sm font-medium break-words">{replyResult.text}</div>
                </div>
                <div className="rounded-xl border border-line p-3">
                  <div className="text-xs text-ink-3">{t('tools.callreply.nudge')}</div>
                  <div className="text-sm font-medium break-words">{replyResult.nudge}</div>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {panicOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('tools.panic.confirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('tools.panic.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('tools.panic.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void startPanic()}
                className="min-h-[52px] w-full rounded-xl px-4 py-3 text-sm font-bold text-white bg-red-600 hover:bg-red-700"
              >
                {t('tools.panic.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setPanicOpen(false)}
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

export default ToolsView;
