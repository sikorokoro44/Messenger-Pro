import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT, useLanguage, formatDateTime } from '../i18n';

interface ChatToolsViewProps {
  onOpenChat: (conversationId: string) => void;
}

interface Conversation {
  id: string;
  type?: string;
  title?: string;
  peer_user_id?: string | null;
}

interface OrganizedChat {
  id: string;
  type?: string;
  title?: string;
  pinned?: boolean;
  labels?: string[];
}

interface MuteRow {
  target_id: string;
}

interface SearchPerson {
  id?: string;
  display_name?: string;
  username?: string;
}

interface SearchGroup {
  id?: string;
  name?: string;
  description?: string;
}

interface SearchCommunity {
  id?: string;
  name?: string;
  description?: string;
}

interface SearchMessage {
  id?: string;
  conversation_id?: string;
  body?: string;
  created_at?: string;
  sender_name?: string;
  conversation_title?: string;
  msg_type?: string;
}

interface SearchResponse {
  messages?: SearchMessage[];
  contacts?: SearchPerson[];
  users?: SearchPerson[];
  groups?: SearchGroup[];
  communities?: SearchCommunity[];
  recent?: string[];
}

interface ThreadItem {
  root: {
    id?: string;
    body?: string;
    created_at?: string;
  };
  replies?: number;
  last_reply_at?: string | null;
}

interface ScheduledMessage {
  id: string;
  conversation_id?: string;
  body?: string;
  scheduled_for?: string;
  state?: string;
}

type Tab = 'find' | 'scheduled';

export const ChatToolsView: React.FC<ChatToolsViewProps> = ({ onOpenChat }) => {
  const t = useT();
  const { lang } = useLanguage();

  const [tab, setTab] = useState<Tab>('find');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState('');

  const [organized, setOrganized] = useState<OrganizedChat[]>([]);
  const [orgLoading, setOrgLoading] = useState(true);
  const [orgError, setOrgError] = useState('');
  const [pinChatId, setPinChatId] = useState('');

  const [labels, setLabels] = useState<string[]>([]);
  const [labelsLoading, setLabelsLoading] = useState(true);
  const [labelsError, setLabelsError] = useState('');
  const [labelChatId, setLabelChatId] = useState('');
  const [labelText, setLabelText] = useState('');

  const [mutes, setMutes] = useState<MuteRow[]>([]);
  const [mutesLoading, setMutesLoading] = useState(true);
  const [mutesError, setMutesError] = useState('');
  const [muteChatId, setMuteChatId] = useState('');

  const [query, setQuery] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searched, setSearched] = useState(false);

  const [recent, setRecent] = useState<string[]>([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState('');

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(true);
  const [suggestError, setSuggestError] = useState('');

  const [threadChatId, setThreadChatId] = useState('');
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(false);
  const [threadsError, setThreadsError] = useState('');

  const [scheduled, setScheduled] = useState<ScheduledMessage[]>([]);
  const [schedLoading, setSchedLoading] = useState(true);
  const [schedError, setSchedError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ScheduledMessage | null>(null);
  const [schedChatId, setSchedChatId] = useState('');
  const [schedText, setSchedText] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('');

  const chatMap = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const conv of conversations) map.set(conv.id, conv);
    return map;
  }, [conversations]);

  const chatName = (id?: string | null, fallback?: string): string => {
    const conv = id ? chatMap.get(id) : undefined;
    const name = String(conv?.title || fallback || '').trim();
    return name || t('chattoools.chat.unnamed');
  };

  const formatWhen = (value?: string | null): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return formatDateTime(date, lang);
  };

  const muteName = (targetId: string): string => {
    const index = targetId.indexOf(':');
    const rawId = index >= 0 ? targetId.slice(index + 1) : targetId;
    if (chatMap.has(rawId)) return chatName(rawId);
    const type = index >= 0 ? targetId.slice(0, index) : '';
    return type === 'contact' ? t('chattoools.mutes.unknownContact') : t('chattoools.mutes.unknownGroup');
  };

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('chattoools.error'));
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
      return <p role="status" className="text-sm text-ink-2">{t('chattoools.loading')}</p>;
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
    if (emptyText) {
      return <p className="text-sm text-ink-3">{emptyText}</p>;
    }
    return null;
  };

  const loadConversations = async (): Promise<void> => {
    setConvLoading(true);
    setConvError('');
    try {
      const data = await apiFetch<{ conversations?: Conversation[] }>('/api/conversations');
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
    } catch {
      setConvError(t('chattoools.loadError'));
    } finally {
      setConvLoading(false);
    }
  };

  const loadOrganized = async (): Promise<void> => {
    setOrgLoading(true);
    setOrgError('');
    try {
      const data = await apiFetch<{ chats?: OrganizedChat[] }>('/api/chats/organized');
      const list = Array.isArray(data.chats) ? data.chats : [];
      setOrganized(list);
      setPinChatId(list.find((chat) => !chat.pinned)?.id || '');
    } catch {
      setOrgError(t('chattoools.loadError'));
    } finally {
      setOrgLoading(false);
    }
  };

  const loadLabels = async (): Promise<void> => {
    setLabelsLoading(true);
    setLabelsError('');
    try {
      const data = await apiFetch<{ labels?: string[] }>('/api/chats/labels');
      setLabels(Array.isArray(data.labels) ? data.labels : []);
    } catch {
      setLabelsError(t('chattoools.loadError'));
    } finally {
      setLabelsLoading(false);
    }
  };

  const loadMutes = async (): Promise<void> => {
    setMutesLoading(true);
    setMutesError('');
    try {
      const data = await apiFetch<{ mutes?: MuteRow[] }>('/api/notifications/mutes');
      setMutes(Array.isArray(data.mutes) ? data.mutes : []);
    } catch {
      setMutesError(t('chattoools.loadError'));
    } finally {
      setMutesLoading(false);
    }
  };

  const loadRecent = async (): Promise<void> => {
    setRecentLoading(true);
    setRecentError('');
    try {
      const data = await apiFetch<{ recent?: string[] }>('/api/search/recent');
      setRecent(Array.isArray(data.recent) ? data.recent : []);
    } catch {
      setRecentError(t('chattoools.loadError'));
    } finally {
      setRecentLoading(false);
    }
  };

  const loadSuggestions = async (): Promise<void> => {
    setSuggestLoading(true);
    setSuggestError('');
    try {
      const data = await apiFetch<{ suggestions?: string[] }>('/api/search/suggestions');
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
    } catch {
      setSuggestError(t('chattoools.loadError'));
    } finally {
      setSuggestLoading(false);
    }
  };

  const loadScheduled = async (): Promise<void> => {
    setSchedLoading(true);
    setSchedError('');
    try {
      const data = await apiFetch<{ messages?: ScheduledMessage[] }>('/api/messages/scheduled');
      setScheduled(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      setSchedError(t('chattoools.loadError'));
    } finally {
      setSchedLoading(false);
    }
  };

  const loadThreads = async (chatId: string): Promise<void> => {
    if (!chatId) {
      setThreads([]);
      setThreadsLoading(false);
      setThreadsError('');
      return;
    }
    setThreadsLoading(true);
    setThreadsError('');
    try {
      const data = await apiFetch<{ threads?: ThreadItem[] }>(
        `/api/conversations/${encodeURIComponent(chatId)}/threads`,
      );
      setThreads(Array.isArray(data.threads) ? data.threads : []);
    } catch {
      setThreadsError(t('chattoools.loadError'));
    } finally {
      setThreadsLoading(false);
    }
  };

  useEffect(() => {
    void loadConversations();
    void loadOrganized();
    void loadLabels();
    void loadMutes();
    void loadRecent();
    void loadSuggestions();
    void loadScheduled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (conversations.length === 0) return;
    const first = conversations[0].id;
    if (!labelChatId) setLabelChatId(first);
    if (!muteChatId) setMuteChatId(first);
    if (!schedChatId) setSchedChatId(first);
  }, [conversations, labelChatId, muteChatId, schedChatId]);

  useEffect(() => {
    if (threadChatId || conversations.length === 0) return;
    const first = conversations[0].id;
    setThreadChatId(first);
    void loadThreads(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, threadChatId]);

  const refreshCurrentTab = async (): Promise<void> => {
    setNotice('');
    setActionError('');
    if (tab === 'find') {
      await Promise.all([
        loadConversations(),
        loadOrganized(),
        loadLabels(),
        loadMutes(),
        loadRecent(),
        loadSuggestions(),
        threadChatId ? loadThreads(threadChatId) : Promise.resolve(),
      ]);
    } else {
      await Promise.all([loadConversations(), loadScheduled()]);
    }
  };

  const runSearch = async (text?: string): Promise<void> => {
    const q = (text ?? query).trim();
    if (!q) {
      setActionError(t('chattoools.search.needQuery'));
      return;
    }
    setQuery(q);
    setNotice('');
    setActionError('');
    setSearchLoading(true);
    setSearchError('');
    setSearched(true);
    try {
      const data = await apiFetch<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
      setSearchResult(data);
      if (Array.isArray(data.recent)) setRecent(data.recent);
    } catch {
      setSearchError(t('chattoools.loadError'));
    } finally {
      setSearchLoading(false);
    }
  };

  const clearRecent = async (): Promise<void> => {
    await runAction('recent-clear', async () => {
      const data = await apiFetch<{ recent?: string[] }>('/api/search/recent', { method: 'DELETE' });
      setRecent(Array.isArray(data.recent) ? data.recent : []);
      setNotice(t('chattoools.search.recentCleared'));
    });
  };

  const setPinned = async (chatId: string, pin: boolean): Promise<void> => {
    await runAction(`pin-${chatId}-${pin}`, async () => {
      await apiFetch(`/api/chats/${encodeURIComponent(chatId)}/${pin ? 'pin' : 'unpin'}`, { method: 'POST' });
      await loadOrganized();
      setNotice(t(pin ? 'chattoools.pins.pinned' : 'chattoools.pins.unpinned'));
    });
  };

  const addLabel = async (): Promise<void> => {
    const label = labelText.trim();
    if (!labelChatId) {
      setActionError(t('chattoools.labels.chooseChat'));
      return;
    }
    if (!label) {
      setActionError(t('chattoools.labels.needLabel'));
      return;
    }
    await runAction('label-add', async () => {
      await apiFetch(`/api/conversations/${encodeURIComponent(labelChatId)}/labels`, {
        method: 'POST',
        body: JSON.stringify({ add: [label] }),
      });
      setLabelText('');
      await Promise.all([loadLabels(), loadOrganized()]);
      setNotice(t('chattoools.labels.added'));
    });
  };

  const muteSelectedChat = async (): Promise<void> => {
    const conv = chatMap.get(muteChatId);
    if (!conv) {
      setActionError(t('chattoools.mutes.chooseChat'));
      return;
    }
    await runAction('mute', async () => {
      const data = await apiFetch<{ mutes?: MuteRow[] }>('/api/notifications/mutes', {
        method: 'POST',
        body: JSON.stringify({
          targetType: conv.type === 'direct' ? 'contact' : 'group',
          targetId: conv.id,
        }),
      });
      setMutes(Array.isArray(data.mutes) ? data.mutes : []);
      setNotice(t('chattoools.mutes.muted'));
    });
  };

  const unmute = async (targetId: string): Promise<void> => {
    await runAction(`unmute-${targetId}`, async () => {
      const data = await apiFetch<{ mutes?: MuteRow[] }>(
        `/api/notifications/mutes/${encodeURIComponent(targetId)}`,
        { method: 'DELETE' },
      );
      setMutes(Array.isArray(data.mutes) ? data.mutes : []);
      setNotice(t('chattoools.mutes.unmuted'));
    });
  };

  const setThreadFollow = async (messageId: string, follow: boolean): Promise<void> => {
    await runAction(`${follow ? 'follow' : 'unfollow'}-${messageId}`, async () => {
      const options: RequestInit = { method: follow ? 'POST' : 'DELETE' };
      if (follow) options.body = JSON.stringify({ muted: false });
      await apiFetch(`/api/messages/${encodeURIComponent(messageId)}/thread/follow`, options);
      setNotice(t(follow ? 'chattoools.threads.followed' : 'chattoools.threads.unfollowed'));
    });
  };

  const createScheduled = async (): Promise<void> => {
    const text = schedText.trim();
    if (!schedChatId) {
      setActionError(t('chattoools.scheduled.chooseChat'));
      return;
    }
    if (!text) {
      setActionError(t('chattoools.scheduled.needText'));
      return;
    }
    if (!schedDate || !schedTime) {
      setActionError(t('chattoools.scheduled.needTime'));
      return;
    }
    const when = new Date(`${schedDate}T${schedTime}`);
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      setActionError(t('chattoools.scheduled.future'));
      return;
    }
    await runAction('sched-create', async () => {
      await apiFetch(`/api/conversations/${encodeURIComponent(schedChatId)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: text, scheduled_for: when.toISOString() }),
      });
      setSchedText('');
      setSchedDate('');
      setSchedTime('');
      await loadScheduled();
      setNotice(t('chattoools.scheduled.created'));
    });
  };

  const deleteScheduled = async (id: string): Promise<void> => {
    setDeleteTarget(null);
    await runAction('sched-delete', async () => {
      await apiFetch(`/api/messages/scheduled/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadScheduled();
      setNotice(t('chattoools.scheduled.deleted'));
    });
  };

  const renderPicker = (value: string, onChange: (next: string) => void) => {
    if (convLoading) return <p role="status" className="text-sm text-ink-2">{t('chattoools.loading')}</p>;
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
    if (conversations.length === 0) return <p className="text-sm text-ink-3">{t('chattoools.noChats')}</p>;
    return (
      <select
        className="input min-h-[48px] w-full text-base"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('chattoools.chatPicker')}
      >
        {conversations.map((conv) => (
          <option key={conv.id} value={conv.id}>{chatName(conv.id)}</option>
        ))}
      </select>
    );
  };

  const pinnedChats = organized.filter((chat) => chat.pinned);
  const unpinnedChats = organized.filter((chat) => !chat.pinned);
  const people: SearchPerson[] = [];
  const seenPeople = new Set<string>();
  for (const person of [...(searchResult?.contacts || []), ...(searchResult?.users || [])]) {
    const key = person.id || `${person.display_name || ''}-${person.username || ''}`;
    if (seenPeople.has(key)) continue;
    seenPeople.add(key);
    people.push(person);
  }
  const chatHits: Array<{ key: string; name: string; description?: string; conversationId?: string }> = [
    ...(searchResult?.groups || []).map((group) => ({
      key: `group-${group.id || group.name || ''}`,
      name: group.name || chatName(group.id),
      description: group.description,
      conversationId: group.id,
    })),
    ...(searchResult?.communities || []).map((community) => ({
      key: `community-${community.id || community.name || ''}`,
      name: community.name || t('chattoools.search.community'),
      description: community.description,
    })),
  ];
  const messageHits = searchResult?.messages || [];
  const noSearchHits = searched && !searchLoading && !searchError && people.length === 0 && chatHits.length === 0 && messageHits.length === 0;

  return (
    <div className="w-full space-y-4" data-testid="chat-tools-view">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl font-bold">{t('chattoools.title')}</h1>
          <p className="text-sm text-ink-2">{t('chattoools.subtitle')}</p>
        </div>
        <div className="card p-3 text-xs text-ink-3">{t('Battery optimization: disable battery saver for this app on Android.')} <button type="button" onClick={() => window.open('app-settings:', '_blank')} className="btn btn-secondary text-xs ml-2">{t('Open app settings')}</button></div>
        <button
          type="button"
          onClick={() => void refreshCurrentTab()}
          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
        >
          {t('chattoools.refresh')}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('find')}
          className={`min-h-[48px] flex-1 rounded-xl px-3 text-sm font-semibold ${tab === 'find' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('chattoools.tab.find')}
        </button>
        <button
          type="button"
          onClick={() => setTab('scheduled')}
          className={`min-h-[48px] flex-1 rounded-xl px-3 text-sm font-semibold ${tab === 'scheduled' ? 'btn btn-primary' : 'btn btn-secondary'}`}
        >
          {t('chattoools.tab.scheduled')}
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

      {tab === 'find' && (
        <>
          {/* Global search */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.search.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.search.desc')}</p>
            </div>
            <form
              className="flex flex-col sm:flex-row gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch();
              }}
            >
              <input
                type="search"
                className="input min-h-[48px] flex-1 text-base"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('chattoools.search.placeholder')}
                aria-label={t('chattoools.search.placeholder')}
              />
              <button type="submit" disabled={searchLoading} className="btn btn-primary min-h-[48px] px-4 text-sm">
                {searchLoading ? t('chattoools.search.working') : t('common.search')}
              </button>
            </form>

            {searchLoading && <p role="status" className="text-sm text-ink-2">{t('chattoools.loading')}</p>}
            {searchError && (
              <div role="alert" className="space-y-2">
                <p className="text-sm text-red-700 dark:text-red-300">{searchError}</p>
                <button type="button" onClick={() => void runSearch()} className="btn btn-secondary min-h-[44px] w-full text-xs">
                  {t('common.retry')}
                </button>
              </div>
            )}
            {!searchLoading && !searchError && !searched && (
              <p className="text-xs text-ink-3">{t('chattoools.search.prompt')}</p>
            )}
            {noSearchHits && <p className="text-sm text-ink-3">{t('chattoools.search.empty')}</p>}

            {!searchLoading && !searchError && searched && !noSearchHits && searchResult && (
              <div className="space-y-4">
                {people.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-ink-3 uppercase tracking-wide">{t('chattoools.search.people')}</h3>
                    <ul className="space-y-2">
                      {people.map((person) => (
                        <li key={person.id || person.display_name} className="rounded-xl border border-line p-3">
                          <div className="text-sm font-semibold break-words">{person.display_name || t('chattoools.search.unnamedPerson')}</div>
                          {person.username && <div className="text-xs text-ink-2 break-words">@{person.username}</div>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {chatHits.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-ink-3 uppercase tracking-wide">{t('chattoools.search.chats')}</h3>
                    <ul className="space-y-2">
                      {chatHits.map((chat) => (
                        <li key={chat.key}>
                          {chat.conversationId ? (
                            <button
                              type="button"
                              onClick={() => onOpenChat(chat.conversationId as string)}
                              className="w-full text-left rounded-xl border border-line p-3 min-h-[52px]"
                            >
                              <div className="text-sm font-semibold break-words">{chat.name}</div>
                              {chat.description && <div className="text-xs text-ink-2 break-words">{chat.description}</div>}
                            </button>
                          ) : (
                            <div className="rounded-xl border border-line p-3">
                              <div className="text-sm font-semibold break-words">{chat.name}</div>
                              {chat.description && <div className="text-xs text-ink-2 break-words">{chat.description}</div>}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {messageHits.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-ink-3 uppercase tracking-wide">{t('chattoools.search.messages')}</h3>
                    <ul className="space-y-2">
                      {messageHits.map((msg) => {
                        const convId = String(msg.conversation_id || '');
                        const when = formatWhen(msg.created_at);
                        return (
                          <li key={msg.id || `${convId}-${msg.created_at || ''}-${msg.body || ''}`}>
                            <button
                              type="button"
                              disabled={!convId}
                              onClick={() => convId && onOpenChat(convId)}
                              className="w-full text-left rounded-xl border border-line p-3 min-h-[52px] space-y-1"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-semibold break-words">
                                  {chatName(convId, msg.conversation_title)}
                                </span>
                                {when && <span className="text-[11px] text-ink-3 shrink-0">{when}</span>}
                              </div>
                              <div className="text-xs text-ink-2 break-words">{msg.sender_name || t('chattoools.search.unknownSender')}</div>
                              <div className="text-sm break-words">{msg.body || t('chattoools.search.noMessageText')}</div>
                              <div className="text-xs accent-text font-medium">{t('chattoools.search.openChat')}</div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Recent searches and suggestions */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.search.recentTitle')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.search.recentDesc')}</p>
            </div>
            {renderState(recentLoading, recentError, () => void loadRecent(), recent.length === 0 ? t('chattoools.search.noRecent') : undefined)}
            {!recentLoading && !recentError && recent.length > 0 && (
              <>
                <div className="flex flex-wrap gap-2">
                  {recent.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => void runSearch(item)}
                      className="min-h-[44px] px-3 py-2 rounded-full border border-line text-xs"
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void clearRecent()}
                  disabled={busy === 'recent-clear'}
                  className="btn btn-secondary min-h-[44px] w-full text-xs"
                >
                  {busy === 'recent-clear' ? t('chattoools.saving') : t('chattoools.search.clearRecent')}
                </button>
              </>
            )}

            <div className="pt-2 space-y-2 border-t border-line">
              <h3 className="text-sm font-semibold">{t('chattoools.search.suggestionsTitle')}</h3>
              {renderState(suggestLoading, suggestError, () => void loadSuggestions(), !suggestLoading && !suggestError && suggestions.length === 0 ? t('chattoools.search.noSuggestions') : undefined)}
              {!suggestLoading && !suggestError && suggestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => void runSearch(item)}
                      className="min-h-[44px] px-3 py-2 rounded-full border border-line text-xs"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Pinned chats */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.pins.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.pins.desc')}</p>
            </div>
            {renderState(orgLoading, orgError, () => void loadOrganized(), pinnedChats.length === 0 ? t('chattoools.pins.empty') : undefined)}
            {!orgLoading && !orgError && pinnedChats.length > 0 && (
              <ul className="space-y-2">
                {pinnedChats.map((chat) => (
                  <li key={chat.id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                    <span className="text-sm font-medium break-words min-w-0">{chatName(chat.id, chat.title)}</span>
                    <button
                      type="button"
                      onClick={() => void setPinned(chat.id, false)}
                      disabled={busy === `pin-${chat.id}-false`}
                      className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
                    >
                      {busy === `pin-${chat.id}-false` ? t('chattoools.saving') : t('chattoools.pins.unpin')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!orgLoading && !orgError && unpinnedChats.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-line">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('chattoools.pins.pinLabel')}</span>
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={pinChatId}
                    onChange={(e) => setPinChatId(e.target.value)}
                  >
                    {unpinnedChats.map((chat) => (
                      <option key={chat.id} value={chat.id}>{chatName(chat.id, chat.title)}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => pinChatId && void setPinned(pinChatId, true)}
                  disabled={!pinChatId || busy === `pin-${pinChatId}-true`}
                  className="btn btn-primary min-h-[48px] w-full text-sm"
                >
                  {busy === `pin-${pinChatId}-true` ? t('chattoools.saving') : t('chattoools.pins.pin')}
                </button>
              </div>
            )}
            {!orgLoading && !orgError && pinnedChats.length > 0 && unpinnedChats.length === 0 && (
              <p className="text-xs text-ink-3">{t('chattoools.pins.allPinned')}</p>
            )}
          </section>

          {/* Labels */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.labels.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.labels.desc')}</p>
            </div>
            {renderState(labelsLoading, labelsError, () => void loadLabels(), labels.length === 0 ? t('chattoools.labels.empty') : undefined)}
            {!labelsLoading && !labelsError && labels.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {labels.map((label) => (
                  <span key={label} className="px-3 py-2 rounded-full border border-line text-xs break-words">
                    {label}
                  </span>
                ))}
              </div>
            )}
            <div className="space-y-2 pt-2 border-t border-line">
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('chattoools.labels.chat')}</span>
                {renderPicker(labelChatId, setLabelChatId)}
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('chattoools.labels.label')}</span>
                <input
                  className="input min-h-[48px] w-full text-base"
                  value={labelText}
                  maxLength={40}
                  onChange={(e) => setLabelText(e.target.value)}
                  placeholder={t('chattoools.labels.placeholder')}
                />
              </label>
              <button
                type="button"
                onClick={() => void addLabel()}
                disabled={busy === 'label-add'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'label-add' ? t('chattoools.saving') : t('chattoools.labels.add')}
              </button>
            </div>
          </section>

          {/* Muted chats */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.mutes.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.mutes.desc')}</p>
            </div>
            {renderState(mutesLoading, mutesError, () => void loadMutes(), mutes.length === 0 ? t('chattoools.mutes.empty') : undefined)}
            {!mutesLoading && !mutesError && mutes.length > 0 && (
              <ul className="space-y-2">
                {mutes.map((row) => (
                  <li key={row.target_id} className="flex items-center justify-between gap-2 rounded-xl border border-line p-3">
                    <span className="text-sm font-medium break-words min-w-0">{muteName(row.target_id)}</span>
                    <button
                      type="button"
                      onClick={() => void unmute(row.target_id)}
                      disabled={busy === `unmute-${row.target_id}`}
                      className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
                    >
                      {busy === `unmute-${row.target_id}` ? t('chattoools.saving') : t('chattoools.mutes.unmute')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-2 pt-2 border-t border-line">
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('chattoools.mutes.chat')}</span>
                {renderPicker(muteChatId, setMuteChatId)}
              </label>
              <button
                type="button"
                onClick={() => void muteSelectedChat()}
                disabled={busy === 'mute'}
                className="btn btn-primary min-h-[48px] w-full text-sm"
              >
                {busy === 'mute' ? t('chattoools.saving') : t('chattoools.mutes.mute')}
              </button>
            </div>
          </section>

          {/* Threads */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.threads.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.threads.desc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('chattoools.threads.chat')}</span>
              {renderPicker(threadChatId, (next) => {
                setThreadChatId(next);
                void loadThreads(next);
              })}
            </label>
            {renderState(threadsLoading, threadsError, () => void loadThreads(threadChatId), !threadsLoading && !threadsError && threads.length === 0 ? t('chattoools.threads.empty') : undefined)}
            {!threadsLoading && !threadsError && threads.length > 0 && (
              <ul className="space-y-2">
                {threads.map((thread) => {
                  const rootId = String(thread.root?.id || '');
                  const body = String(thread.root?.body || '').trim();
                  const when = formatWhen(thread.last_reply_at);
                  return (
                    <li key={rootId} className="rounded-xl border border-line p-3 space-y-2">
                      <div className="text-sm font-medium break-words">
                        {body || t('chattoools.threads.noText')}
                      </div>
                      <div className="text-xs text-ink-2">
                        {t('chattoools.threads.replies', { count: Number(thread.replies) || 0 })}
                        {when ? ` · ${when}` : ''}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => rootId && void setThreadFollow(rootId, true)}
                          disabled={!rootId || busy === `follow-${rootId}`}
                          className="btn btn-primary min-h-[44px] flex-1 text-xs"
                        >
                          {busy === `follow-${rootId}` ? t('chattoools.saving') : t('chattoools.threads.follow')}
                        </button>
                        <button
                          type="button"
                          onClick={() => rootId && void setThreadFollow(rootId, false)}
                          disabled={!rootId || busy === `unfollow-${rootId}`}
                          className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                        >
                          {busy === `unfollow-${rootId}` ? t('chattoools.saving') : t('chattoools.threads.unfollow')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === 'scheduled' && (
        <>
          {/* Scheduled list */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.scheduled.title')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.scheduled.desc')}</p>
            </div>
            {renderState(schedLoading, schedError, () => void loadScheduled(), !schedLoading && !schedError && scheduled.length === 0 ? t('chattoools.scheduled.empty') : undefined)}
            {!schedLoading && !schedError && scheduled.length > 0 && (
              <ul className="space-y-2">
                {scheduled.map((msg) => {
                  const when = formatWhen(msg.scheduled_for);
                  return (
                    <li key={msg.id} className="rounded-xl border border-line p-3 space-y-2">
                      <div className="text-sm break-words">{msg.body || t('chattoools.scheduled.noText')}</div>
                      <div className="text-xs text-ink-2 break-words">{chatName(msg.conversation_id)}</div>
                      {when && <div className="text-xs text-ink-3">{when}</div>}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(msg)}
                        className="btn btn-secondary min-h-[44px] w-full text-xs"
                      >
                        {t('chattoools.scheduled.delete')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Create scheduled message */}
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('chattoools.scheduled.createTitle')}</h2>
              <p className="text-xs text-ink-2">{t('chattoools.scheduled.createDesc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('chattoools.scheduled.chat')}</span>
              {renderPicker(schedChatId, setSchedChatId)}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('chattoools.scheduled.message')}</span>
              <textarea
                className="input min-h-[96px] w-full text-base"
                value={schedText}
                maxLength={4000}
                onChange={(e) => setSchedText(e.target.value)}
                placeholder={t('chattoools.scheduled.messagePlaceholder')}
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('chattoools.scheduled.date')}</span>
                <input
                  type="date"
                  className="input min-h-[48px] w-full text-base"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('chattoools.scheduled.time')}</span>
                <input
                  type="time"
                  className="input min-h-[48px] w-full text-base"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void createScheduled()}
              disabled={busy === 'sched-create'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'sched-create' ? t('chattoools.saving') : t('chattoools.scheduled.create')}
            </button>
          </section>
        </>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('chattoools.scheduled.confirmTitle')}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('chattoools.scheduled.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('chattoools.scheduled.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void deleteScheduled(deleteTarget.id)}
                className="btn btn-primary min-h-[52px] w-full text-sm"
              >
                {t('chattoools.scheduled.confirmDelete')}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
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

export default ChatToolsView;
