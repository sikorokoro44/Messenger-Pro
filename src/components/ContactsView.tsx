import React, { useMemo, useRef, useState } from 'react';
import { Ban, CheckCircle2, FileUp, Lock, MessageSquare, Phone, Pin, QrCode, Search, ShieldCheck, Smartphone, Star, Trash2, UserPlus, Users, Video, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, t, getDeviceLanguage, formatDate, formatTemplate } from '../i18n';
import { computeSafetyNumber } from '../lib/crypto';
import { extractNormalizedPhonesFromText, formatPhoneDisplay, hashContactPhoneClient } from '../lib/phone';
import type { ContactRecord, MatchedContactUser, UserProfile, UserSettings } from '../lib/types';

interface ContactsViewProps {
  currentUser: UserProfile;
  contacts: ContactRecord[];
  settings?: UserSettings;
  onSettingsUpdated?: (settings: UserSettings) => void;
  onRefreshContacts: () => Promise<void>;
  onOpenDirectChat: (peerUserId: string) => Promise<void>;
  onStartCall: (peerId: string, peerName: string, callType: 'voice' | 'video') => void;
}

function contactLastSeenLabel(iso?: string | null, lang: string = getDeviceLanguage()): string {
  const L = lang as any;
  if (!iso) return t('Offline', L);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return t('Offline', L);
  const diffMins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  if (diffMins < 1) return t('Last seen just now', L);
  if (diffMins < 60) return formatTemplate(t('Last seen {mins} min ago', L), { mins: diffMins });
  if (diffMins < 24 * 60) return formatTemplate(t('Last seen {hrs} h ago', L), { hrs: Math.floor(diffMins / 60) });
  return formatTemplate(t('Last seen {date}', L), { date: formatDate(d, L, { day: 'numeric', month: 'short' }) });
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  currentUser,
  contacts,
  settings,
  onSettingsUpdated,
  onRefreshContacts,
  onOpenDirectChat,
  onStartCall,
}) => {
  const t = useT();
  const lang = useLanguage().lang;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'online' | 'favorites' | 'blocked'>('all');
  const [sortBy, setSortBy] = useState<'favorites' | 'alpha' | 'recent'>('favorites');
  const [selectedContact, setSelectedContact] = useState<ContactRecord | null>(null);
  const [addQuery, setAddQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [discoverResults, setDiscoverResults] = useState<Array<{ id: string; display_name: string; username: string | null; phone_e164?: string }>>([]);
  const [importPreview, setImportPreview] = useState<Array<{ name: string; phone: string }>>([]);
  const [importMsg, setImportMsg] = useState('');

  // Contact discovery permission & privacy-preserving matching
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [localPermissionGranted, setLocalPermissionGranted] = useState(Boolean(settings?.contacts_permission_granted));
  const contactsPermissionGranted = settings ? settings.contacts_permission_granted : localPermissionGranted;
  const [showDiscoveryPanel, setShowDiscoveryPanel] = useState(Boolean(settings?.contacts_permission_granted));
  const [localNumbersInput, setLocalNumbersInput] = useState('');
  const [matchingBusy, setMatchingBusy] = useState(false);
  const [matchedUsers, setMatchedUsers] = useState<MatchedContactUser[]>([]);
  const [matchedCountInfo, setMatchedCountInfo] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const persistContactsPermission = async (granted: boolean) => {
    setLocalPermissionGranted(granted);
    try {
      const res = await apiFetch<{ settings: UserSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ contacts_permission_granted: granted }),
      });
      onSettingsUpdated?.(res.settings);
    } catch {
      // Keep local state if settings update fails transiently
    }
  };

  const filtered = useMemo(() => {
    const list = contacts.filter((c) => {
      if (filter === 'blocked' && !c.is_blocked) return false;
      if (filter !== 'blocked' && c.is_blocked) return false;
      if (filter === 'online' && c.presence_status === 'offline') return false;
      if (filter === 'favorites' && !c.is_favorite) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          (c.local_alias || c.display_name).toLowerCase().includes(q) ||
          (c.username || '').toLowerCase().includes(q) ||
          c.phone_e164.includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') return (a.local_alias || a.display_name).localeCompare(b.local_alias || b.display_name);
      if (sortBy === 'recent') return b.last_login_at.localeCompare(a.last_login_at);
      if (a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
      return (a.local_alias || a.display_name).localeCompare(b.local_alias || b.display_name);
    });
  }, [contacts, filter, search, sortBy]);

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addQuery.trim()) return;
    setFeedback(null);
    try {
      await apiFetch('/api/contacts', {
        method: 'POST',
        body: JSON.stringify({ query: addQuery.trim() }),
      });
      setAddQuery('');
      setDiscoverResults([]);
      setFeedback(t('Contact added to your directory. Tap the message icon to start a chat.'));
      await onRefreshContacts();
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleDiscover = async (q: string) => {
    setAddQuery(q);
    const trimmed = q.trim();
    // A phone number is added directly with the {t('Add Contact')} button. Name and
    // username searches use the discover endpoint.
    if (trimmed.length < 2 || /^[+]?[\d][\d\s().-]*$/.test(trimmed)) {
      setDiscoverResults([]);
      return;
    }
    try {
      const res = await apiFetch<{ users: Array<{ id: string; display_name: string; username: string | null; phone_e164?: string }> }>(
        `/api/users/discover?q=${encodeURIComponent(trimmed)}`
      );
      setDiscoverResults(res.users);
    } catch {
      setDiscoverResults([]);
    }
  };

  const runHashMatching = async (normalizedPhones: string[]) => {
    if (normalizedPhones.length === 0) {
      setFeedback(t('No valid international or local phone numbers were found to check.'));
      return;
    }
    setMatchingBusy(true);
    setFeedback(null);
    try {
      const hashes = await Promise.all(normalizedPhones.map((p) => hashContactPhoneClient(p)));
      const res = await apiFetch<{ matches: MatchedContactUser[] }>('/api/contacts/match-hashes', {
        method: 'POST',
        body: JSON.stringify({ hashes }),
      });
      setMatchedUsers(res.matches);
      setMatchedCountInfo(
        `Checked ${normalizedPhones.length} locally hashed contact number(s); found ${res.matches.length} discoverable Messenger Pro user(s).`
      );
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setMatchingBusy(false);
    }
  };

  const handleDeviceContactPicker = async () => {
    const navContacts = (navigator as Navigator & {
      contacts?: { select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ tel?: string[] }>> };
    }).contacts;
    if (!navContacts?.select) {
      setFeedback(t('Browser Contact Picker API is unavailable on this desktop browser. Use local vCard (.vcf/.csv) import or enter numbers below.'));
      return;
    }
    try {
      const picked = await navContacts.select(['name', 'tel'], { multiple: true });
      const rawNumbers = picked.flatMap((entry) => entry.tel || []).join('\n');
      const normalized = extractNormalizedPhonesFromText(rawNumbers, currentUser.country_code || '+1');
      await runHashMatching(normalized);
    } catch {
      setFeedback(t('Contact selection cancelled.'));
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const normalized = extractNormalizedPhonesFromText(text, currentUser.country_code || '+1');
    await runHashMatching(normalized);
    e.target.value = '';
  };

  const updateContact = async (contactUserId: string, patch: Partial<ContactRecord>) => {
    await apiFetch(`/api/contacts/${contactUserId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await onRefreshContacts();
    if (selectedContact?.contact_user_id === contactUserId) {
      setSelectedContact((prev) => (prev ? { ...prev, ...patch } : null));
    }
  };

  const contactInitials = (name: string) => {
    const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const parsed: Array<{ name: string; phone: string }> = [];
    if (file.name.endsWith('.csv')) {
      text.split(/\r?\n/).forEach((line) => {
        const [name, phone] = line.split(',');
        if (phone) parsed.push({ name: (name || '').trim(), phone: phone.trim() });
      });
    } else {
      const matches = text.matchAll(/FN:(.*)\r?\nTEL[^:]*:(.*)/g);
      for (const m of matches) parsed.push({ name: m[1].trim(), phone: m[2].trim() });
    }
    setImportPreview(parsed);
  };

  const confirmImport = async () => {
    try {
      const res = await apiFetch<{ created: number; total: number }>('/api/import/whatsapp', { method: 'POST', body: JSON.stringify({ contacts: importPreview }) });
      setImportMsg(`Imported ${res.created} of ${res.total}`);
      setImportPreview([]);
      await onRefreshContacts();
    } catch (e) {
      setImportMsg((e as Error).message);
    }
  };

  return (
    <div className="flex-1 flex h-full min-h-0 overflow-hidden bg-[var(--bg)] relative">
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto thin-scroll">
        <div className="w-full max-w-3xl mx-auto px-4 pt-5 pb-8 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight">{t("Contacts")}</h1>
              <p className="text-[13px] text-ink-3 mt-0.5 tabular-nums">{contacts.length} saved contact{contacts.length === 1 ? '' : 's'}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (contactsPermissionGranted) {
                  setShowDiscoveryPanel((s) => !s);
                } else {
                  setShowPermissionModal(true);
                }
              }}
              className="btn btn-secondary min-h-[42px] rounded-full px-4 text-[13px] shrink-0"
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">{t("Find friends from phone contacts")}</span>
              <span className="sm:hidden">{t("Find friends")}</span>
            </button>
          </div>

          <div className="card p-4 space-y-2">
            <h2 className="font-display text-sm font-semibold">{t('Import contacts')}</h2>
            <input type="file" accept=".csv,.vcf" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImportFile(f); }} />
            {importPreview.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-ink-3">{importPreview.length} {t('preview')}</p>
                <button type="button" onClick={confirmImport} className="btn btn-primary text-xs">{t('Confirm import')}</button>
              </div>
            )}
            {importMsg && <p className="text-xs text-green-600">{importMsg}</p>}
          </div>

          {showDiscoveryPanel && contactsPermissionGranted && (
            <div className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    {t('Privacy-Preserving Contact Matching')}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {t('Phone numbers are converted to SHA-256 hashes locally in your browser before matching. Unmatched numbers are discarded and never stored.')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await persistContactsPermission(false);
                      setShowDiscoveryPanel(false);
                      setMatchedUsers([]);
                      setFeedback(t('Contact access permission revoked.'));
                    }}
                    className="text-xs text-red-600 hover:underline font-medium"
                  >
                    {t('Revoke Permission')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDiscoveryPanel(false)}
                    aria-label={t("Close contact discovery")}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={matchingBusy}
                  onClick={handleDeviceContactPicker}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2"
                >
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span>{t("Select Device Contacts")}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".vcf,.csv,.txt"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={matchingBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2"
                >
                  <FileUp className="w-4 h-4 text-blue-600" />
                  <span>{t("Import Local .vcf / .csv File")}</span>
                </button>
              </div>

              <div className="space-y-2">
                <label htmlFor="local-contact-numbers" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('Or check specific contact phone numbers locally (one per line or comma-separated):')}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    id="local-contact-numbers"
                    rows={2}
                    value={localNumbersInput}
                    onChange={(e) => setLocalNumbersInput(e.target.value)}
                    placeholder="+14155550102, +447700900103"
                    className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={matchingBusy || !localNumbersInput.trim()}
                    onClick={() => {
                      const normalized = extractNormalizedPhonesFromText(localNumbersInput, currentUser.country_code || '+1');
                      runHashMatching(normalized);
                    }}
                    className="min-h-[40px] px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl break-words"
                  >
                    {matchingBusy ? t('Hashing & Matching...') : t('Match Numbers Privately')}
                  </button>
                </div>
              </div>

              {matchedCountInfo && <p className="text-xs font-mono text-slate-600 dark:text-slate-400">{matchedCountInfo}</p>}

              {matchedUsers.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                  {matchedUsers.map((m) => (
                    <div key={m.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center font-semibold">
                          {m.avatar_url ? (
                            <img src={m.avatar_url} alt={m.display_name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            (m.display_name || 'U').slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold flex items-center gap-1">
                            <span className="truncate">{m.display_name}</span>
                            {m.verified && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                          <div className="font-mono text-slate-500 truncate">@{m.username || 'user'}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!m.already_contact && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/contacts', { method: 'POST', body: JSON.stringify({ contactUserId: m.id }) });
                              setMatchedUsers((prev) => prev.map((x) => (x.id === m.id ? { ...x, already_contact: true } : x)));
                              await onRefreshContacts();
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                          >
                            Add Contact
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!m.already_contact) {
                              await apiFetch('/api/contacts', { method: 'POST', body: JSON.stringify({ contactUserId: m.id }) });
                              await onRefreshContacts();
                            }
                            await onOpenDirectChat(m.id);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                        >
                          Message
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Add / Discover Contact */}
          <form onSubmit={handleAddContact} className="card p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl accent-bg text-white flex items-center justify-center shrink-0">
                <UserPlus className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-display font-bold text-sm">{t("Add a contact")}</h2>
                <p className="text-xs text-ink-3">{t("Enter a phone number or @username.")}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={addQuery}
                onChange={(e) => handleDiscover(e.target.value)}
                placeholder={t("Phone number or @username")}
                aria-label={t("Add contact by phone number or username")}
                className="input flex-1"
              />
              <button type="submit" className="btn btn-primary sm:w-auto w-full">
                <UserPlus className="w-4 h-4" />
                <span>{t('common.new')}</span>
              </button>
            </div>
            {feedback && (
              <p role="status" className="text-xs text-ink-2 bg-[var(--surface-2)] rounded-xl px-3 py-2">{feedback}</p>
            )}
            {discoverResults.length > 0 && (
              <div className="divide-y divide-[var(--line)] border border-line rounded-2xl overflow-hidden">
                {discoverResults.map((u) => (
                  <div key={u.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="avatar avatar-sm">{contactInitials(u.display_name)}</span>
                      <div className="min-w-0">
                        <span className="font-semibold text-sm block truncate">{u.display_name}</span>
                        {u.username && <span className="text-ink-3">@{u.username}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch('/api/contacts', { method: 'POST', body: JSON.stringify({ contactUserId: u.id }) });
                          setDiscoverResults([]);
                          setAddQuery('');
                          await onRefreshContacts();
                        }}
                        className="btn btn-secondary min-h-[36px] px-3 text-xs rounded-full"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch('/api/contacts', { method: 'POST', body: JSON.stringify({ contactUserId: u.id }) });
                          setDiscoverResults([]);
                          setAddQuery('');
                          await onRefreshContacts();
                          await onOpenDirectChat(u.id);
                        }}
                        className="btn btn-primary min-h-[36px] px-3 text-xs rounded-full"
                      >
                        Message
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Filter & Sort Toolbar */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {(['all', 'online', 'favorites', 'blocked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`chip capitalize ${filter === f ? 'chip-active' : ''}`}
                >
                  {f === 'favorites' ? t("Favorites") : f}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('common.search')}
                  aria-label={t('common.search')}
                  className="input min-h-[42px] pl-10 rounded-full surface-2 border-transparent text-sm"
                />
              </div>
              <select
                aria-label={t("Sort contacts")}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'favorites' | 'alpha' | 'recent')}
                className="input min-h-[42px] w-auto max-w-[40%] rounded-full surface-2 border-transparent text-xs font-medium pr-2"
              >
                <option value="favorites">{t("Favorites first")}</option>
                <option value="alpha">{t("A to Z")}</option>
                <option value="recent">{t("Recently active")}</option>
              </select>
            </div>
          </div>

          {/* Contact Rows */}
          <div className="card overflow-hidden divide-y divide-[var(--line)]">
            {filtered.length === 0 ? (
              <div className="text-center px-6 py-12">
                <div className="w-16 h-16 rounded-2xl surface-2 accent-text flex items-center justify-center mx-auto mb-4">
                  <Users className="w-7 h-7" />
                </div>
                <h3 className="font-display text-base font-bold">
                  {search.trim() ? t('empty.noResults') : filter !== 'all' ? t('empty.noResults') : contacts.length === 0 ? t('empty.noContacts') : t('empty.noResults')}
                </h3>
                <p className="text-sm text-ink-3 mt-1 max-w-[250px] mx-auto">
                  {search.trim()
                    ? t('Try another name or phone number.')
                    : filter !== 'all'
                      ? t('Pick another filter above.')
                      : t('Add someone by phone number above. Then send them a message.')}
                </p>
              </div>
            ) : (
              filtered.map((c) => {
                const online = c.presence_status !== 'offline' && c.presence_status !== 'invisible';
                return (
                  <div key={c.contact_user_id} className="p-3 flex items-center justify-between gap-2 hover:bg-[var(--surface-2)] transition-colors">
                    <button
                      type="button"
                      onClick={() => setSelectedContact(c)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1 rounded-xl"
                    >
                      <span className="avatar avatar-md relative">
                        {c.avatar_url ? (
                          <img src={c.avatar_url} alt={c.display_name} referrerPolicy="no-referrer" />
                        ) : (
                          contactInitials(c.local_alias || c.display_name)
                        )}
                        <span className={`absolute -bottom-0.5 -right-0.5 status-dot ${online ? 'status-dot-online' : ''}`} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="font-semibold text-[15px] truncate">{c.local_alias || c.display_name}</span>
                          {c.verified && <CheckCircle2 className="w-4 h-4 accent-text shrink-0" aria-label={t("Verified")} />}
                          {c.is_favorite && <Star className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-500" aria-label={t("Favorite")} />}
                        </span>
                        <span className="block text-xs text-ink-3 truncate mt-0.5">
                          {online ? t("Online") : contactLastSeenLabel(c.last_seen_at, lang)} · {formatPhoneDisplay(c.phone_e164)}
                        </span>
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartCall(c.contact_user_id, c.display_name, 'voice')}
                        aria-label={t('Call {name}', { name: c.display_name })}
                        className="icon-btn"
                      >
                        <Phone className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDirectChat(c.contact_user_id)}
                        aria-label={t('Message {name}', { name: c.display_name })}
                        className="icon-btn accent-text bg-[color-mix(in_srgb,var(--accent-color)_11%,transparent)]"
                      >
                        <MessageSquare className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Contact Profile Drawer */}
      {selectedContact && (
        <>
          <button
            type="button"
            aria-label={t("Close contact profile")}
            onClick={() => setSelectedContact(null)}
            className="sm:hidden fixed inset-0 z-40 bg-black/40"
          />
          <aside className="fixed inset-0 z-50 sm:static sm:z-auto w-full sm:w-[360px] border-l border-line overflow-y-auto thin-scroll surface px-5 pt-4 pb-8 sm:p-5 space-y-5 shrink-0 animate-rise">
            <div className="flex items-center justify-between sm:hidden">
              <button type="button" onClick={() => setSelectedContact(null)} className="btn btn-ghost -ml-2">
                <X className="w-4 h-4" /> Back
              </button>
              <span className="text-xs font-semibold text-ink-3">{t("Contact")}</span>
            </div>

            <div className="flex flex-col items-center text-center space-y-2 pt-2">
              <span className="avatar avatar-xl">
                {selectedContact.avatar_url ? (
                  <img src={selectedContact.avatar_url} alt={selectedContact.display_name} referrerPolicy="no-referrer" />
                ) : (
                  contactInitials(selectedContact.local_alias || selectedContact.display_name)
                )}
              </span>
              <div className="font-display text-xl font-bold">{selectedContact.local_alias || selectedContact.display_name}</div>
              <div className="text-xs text-ink-3">
                {selectedContact.username ? `@${selectedContact.username} · ` : ''}{formatPhoneDisplay(selectedContact.phone_e164)}
              </div>
              <div className="text-xs text-ink-3">
                {selectedContact.presence_status !== 'offline' && selectedContact.presence_status !== 'invisible'
                  ? t("Online")
                  : contactLastSeenLabel(selectedContact.last_seen_at, lang)}
              </div>
              {(selectedContact.bio || selectedContact.status_text) && (
                <p className="text-sm text-ink-2">{selectedContact.bio || selectedContact.status_text}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onOpenDirectChat(selectedContact.contact_user_id)}
                className="btn btn-primary flex-col min-h-[64px] rounded-2xl text-xs gap-1"
              >
                <MessageSquare className="w-5 h-5" /> Message
              </button>
              <button
                type="button"
                onClick={() => onStartCall(selectedContact.contact_user_id, selectedContact.display_name, 'voice')}
                className="btn btn-secondary flex-col min-h-[64px] rounded-2xl text-xs gap-1"
              >
                <Phone className="w-5 h-5" /> Call
              </button>
              <button
                type="button"
                onClick={() => onStartCall(selectedContact.contact_user_id, selectedContact.display_name, 'video')}
                className="btn btn-secondary flex-col min-h-[64px] rounded-2xl text-xs gap-1"
              >
                <Video className="w-5 h-5" /> Video
              </button>
            </div>

            <div className="p-3.5 rounded-2xl surface-2 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <QrCode className="w-3.5 h-3.5 accent-text" />
                <span>{t("Safety number")}</span>
              </div>
              <p className="font-mono text-[11px] leading-relaxed tabular-nums text-ink-2 break-all">
                {computeSafetyNumber(currentUser.public_key, selectedContact.public_key)}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="contact-alias" className="field-label">{t("Local alias")}</label>
                <input
                  id="contact-alias"
                  value={selectedContact.local_alias || ''}
                  onChange={(e) => setSelectedContact({ ...selectedContact, local_alias: e.target.value })}
                  onBlur={() => updateContact(selectedContact.contact_user_id, { local_alias: selectedContact.local_alias })}
                  placeholder={t("Other name for this contact")}
                  className="input min-h-[42px] text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-notes" className="field-label">{t("Private notes")}</label>
                <textarea
                  id="contact-notes"
                  rows={3}
                  value={selectedContact.notes}
                  onChange={(e) => setSelectedContact({ ...selectedContact, notes: e.target.value })}
                  onBlur={() => updateContact(selectedContact.contact_user_id, { notes: selectedContact.notes })}
                  placeholder={t("Only you can see these notes")}
                  className="input text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={() => updateContact(selectedContact.contact_user_id, { is_favorite: !selectedContact.is_favorite })}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{selectedContact.is_favorite ? t('Remove from favorites') : t('Add to favorites')}</span>
                <Star className={`w-4 h-4 ${selectedContact.is_favorite ? 'text-amber-500 fill-amber-500' : 'text-ink-3'}`} />
              </button>
              <button
                type="button"
                onClick={() => updateContact(selectedContact.contact_user_id, { is_pinned: !selectedContact.is_pinned })}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{selectedContact.is_pinned ? t('Unpin contact') : t('Pin contact')}</span>
                <Pin className="w-4 h-4 accent-text" />
              </button>
              <button
                type="button"
                onClick={() => updateContact(selectedContact.contact_user_id, { is_blocked: !selectedContact.is_blocked })}
                className="w-full min-h-[46px] px-4 rounded-2xl text-sm flex items-center justify-between text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/15 transition-colors"
              >
                <span>{selectedContact.is_blocked ? t('Unblock contact') : t('Block contact')}</span>
                <Ban className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/contacts/${selectedContact.contact_user_id}`, { method: 'DELETE' });
                  setSelectedContact(null);
                  await onRefreshContacts();
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl text-sm flex items-center justify-between text-ink-2 hover:bg-[var(--surface-2)] transition-colors"
              >
                <span>{t("Remove contact")}</span>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Contact Discovery Permission Modal */}
      {showPermissionModal && (
        <div role="dialog" aria-modal="true" aria-label={t("Contact access permission")} className="sheet-overlay" onClick={() => setShowPermissionModal(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 accent-text" />
                Contact access permission
              </h2>
              <button type="button" onClick={() => setShowPermissionModal(false)} aria-label={t("Close permission prompt")} className="icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-ink-2 space-y-2 leading-relaxed">
              <p>
                {t('Messenger Pro requests your permission before reading phone numbers from your device contacts or local contact files.')}
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li>{t("Your raw phone numbers are hashed locally with SHA-256 before leaving your device.")}</li>
                <li>{t("Your entire address book is never uploaded, shared, or stored on Messenger Pro servers.")}</li>
                <li>{t("Only users who enabled contact discoverability in Privacy Controls are shown.")}</li>
              </ul>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPermissionModal(false)}
                className="btn btn-secondary"
              >
                {t('Not now')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await persistContactsPermission(true);
                  setShowPermissionModal(false);
                  setShowDiscoveryPanel(true);
                }}
                className="btn btn-primary"
              >
                {t('Allow contact matching')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
