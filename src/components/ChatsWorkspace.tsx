import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart2,
  Bookmark,
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  Edit3,
  EyeOff,
  FileText,
  Forward,
  History,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Star,
  Trash2,
  UserPlus,
  Users,
  Video,
  VolumeX,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { computeSafetyNumber, decryptE2eeMessage, encryptE2eeMessage, isSuspiciousUrl, parseMessageFormatting } from '../lib/crypto';
import { ImageEditorModal } from './ImageEditorModal';
import type { ContactRecord, ConversationSummary, MessageRecord, UserProfile } from '../lib/types';

interface ChatsWorkspaceProps {
  currentUser: UserProfile;
  conversations: ConversationSummary[];
  contacts: ContactRecord[];
  activeConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onRefreshConversations: () => Promise<void>;
  onStartCall: (peerId: string, peerName: string, callType: 'voice' | 'video', conversationId: string) => void;
  typingMap: Record<string, string>;
  onSendTyping: (conversationId: string, active: boolean) => void;
  wsLastEventTs: number;
  chatWallpaper?: string;
  onOpenDirectChat?: (peerId: string) => Promise<void>;
  onOpenContacts?: () => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '🎉', '👀', '✅'];

const WALLPAPER_CLASSES: Record<string, string> = {
  default: 'wallpaper',
  ocean: 'wallpaper-ocean',
  sage: 'wallpaper-sage',
  warm: 'wallpaper-warm',
  midnight: 'wallpaper-midnight',
};

function initialsOf(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatPhoneShort(raw?: string | null): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const digits = s.replace(/[^\d+]/g, '');
  if (digits.startsWith('+268') && digits.length === 12) {
    return `+268 ${digits.slice(4, 8)} ${digits.slice(8)}`;
  }
  return s;
}

function listTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  if (now.getTime() - d.getTime() < 6 * 24 * 60 * 60 * 1000) {
    return d.toLocaleDateString([], { weekday: 'short' });
  }
  return d.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: d.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
}

export const ChatsWorkspace: React.FC<ChatsWorkspaceProps> = ({
  currentUser,
  conversations,
  contacts,
  activeConversationId,
  onSelectConversation,
  onRefreshConversations,
  onStartCall,
  typingMap,
  onSendTyping,
  wsLastEventTs,
  chatWallpaper = 'default',
  onOpenDirectChat,
  onOpenContacts,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups' | 'today' | 'muted' | 'archived'>('all');
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [startingChat, setStartingChat] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [hasMoreMsgs, setHasMoreMsgs] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [msgSearch, setMsgSearch] = useState('');
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<MessageRecord | null>(null);
  const [editingMsg, setEditingMsg] = useState<MessageRecord | null>(null);
  const [historyMsg, setHistoryMsg] = useState<MessageRecord | null>(null);
  const [forwardMsg, setForwardMsg] = useState<MessageRecord | null>(null);
  const [forwardTargets, setForwardTargets] = useState<string[]>([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [galleryTab, setGalleryTab] = useState<'media' | 'docs' | 'links' | 'pinned'>('media');
  const [showPollModal, setShowPollModal] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [viewOnceUpload, setViewOnceUpload] = useState(false);
  const [pendingImageEditFile, setPendingImageEditFile] = useState<File | null>(null);
  const [viewOnceReveal, setViewOnceReveal] = useState<{ filename: string; download_url: string; mime_type: string } | null>(null);
  const [e2eeEnvelopeMode, setE2eeEnvelopeMode] = useState(false);
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [showAiStrip, setShowAiStrip] = useState(false);
  const [aiSmartReplies, setAiSmartReplies] = useState<string[]>([]);
  const [aiThreadSummary, setAiThreadSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    id: string;
    filename: string;
    mime_type: string;
    size_bytes: number;
    download_url: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const offlineQueueKey = `mp_offline_queue_${currentUser.id}`;
  const [offlineQueue, setOfflineQueue] = useState<Array<{ conversationId: string; body: string; replyToId?: string | null }>>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(offlineQueueKey) : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((item) => item && typeof item.conversationId === 'string' && typeof item.body === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<Array<{ id: string; display_name: string; username: string | null; role: string }>>([]);
  const [selectedNewMembers, setSelectedNewMembers] = useState<string[]>([]);
  const [addingMembers, setAddingMembers] = useState(false);
  const [linkConfirmUrl, setLinkConfirmUrl] = useState<string | null>(null);
  const [activeEmojiMsgId, setActiveEmojiMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const flushOfflineQueueRef = useRef<() => Promise<void>>(async () => {});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const draftText = activeConversationId ? drafts[activeConversationId] ?? '' : '';
  const setDraftText = (val: string) => {
    if (!activeConversationId) return;
    setDrafts((prev) => ({ ...prev, [activeConversationId]: val }));
  };

  const fetchMessages = async (convId: string) => {
    setLoadingMsgs(true);
    try {
      const res = await apiFetch<{ messages: MessageRecord[]; hasMore?: boolean }>(`/api/conversations/${convId}/messages?limit=40`);
      setMessages(res.messages);
      setHasMoreMsgs(Boolean(res.hasMore));
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setLoadingMsgs(false);
    }
  };

  const loadOlderMessages = async () => {
    if (!activeConversationId || messages.length === 0 || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const oldest = messages[0].created_at;
      const res = await apiFetch<{ messages: MessageRecord[]; hasMore?: boolean }>(
        `/api/conversations/${activeConversationId}/messages?limit=40&before=${encodeURIComponent(oldest)}`
      );
      setMessages((prev) => [...res.messages, ...prev]);
      setHasMoreMsgs(Boolean(res.hasMore));
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      setHasMoreMsgs(false);
      return;
    }
    setAiSmartReplies([]);
    setAiThreadSummary(null);
    fetchMessages(activeConversationId);
  }, [activeConversationId, wsLastEventTs]);

  useEffect(() => {
    if (!activeConv?.peer_public_key) return;
    let cancelled = false;
    const decodeAll = async () => {
      const next: Record<string, string> = {};
      for (const m of messages) {
        if (m.body.startsWith('[E2EE:AES-GCM:v1]')) {
          try {
            next[m.id] = await decryptE2eeMessage(m.body, currentUser.public_key, activeConv.peer_public_key!);
          } catch {
            next[m.id] = '[Encrypted envelope — unable to verify key]';
          }
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...next }));
      }
    };
    decodeAll();
    return () => {
      cancelled = true;
    };
  }, [messages, activeConv?.peer_public_key, currentUser.public_key]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  // Persist queued messages and flush them when the connection returns.
  useEffect(() => {
    try {
      window.localStorage.setItem(offlineQueueKey, JSON.stringify(offlineQueue));
    } catch {
      // Storage can be full or blocked; the in-memory queue still works.
    }
  }, [offlineQueue, offlineQueueKey]);

  const flushOfflineQueue = async () => {
    if (typeof navigator === 'undefined' || !navigator.onLine || offlineQueue.length === 0) return;
    const items = [...offlineQueue];
    setOfflineQueue([]);
    let failedCount = 0;
    for (const item of items) {
      try {
        await apiFetch(`/api/conversations/${item.conversationId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body: item.body, reply_to_id: item.replyToId || null }),
        });
      } catch {
        failedCount += 1;
        setOfflineQueue((q) => [...q, item]);
      }
    }
    if (failedCount === 0) {
      setErrorBanner(null);
    } else {
      setErrorBanner(`${failedCount} queued message(s) could not be sent yet. Tap "Send queued" to try again.`);
    }
    if (activeConversationId) fetchMessages(activeConversationId);
    await onRefreshConversations();
  };
  flushOfflineQueueRef.current = flushOfflineQueue;

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineQueueRef.current();
    };
    window.addEventListener('online', onOnline);
    if (typeof navigator !== 'undefined' && navigator.onLine) void flushOfflineQueueRef.current();
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [activeConversationId]);

  const handleDraftChange = (val: string) => {
    setDraftText(val);
    if (!activeConversationId) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (val.length > 0) {
      onSendTyping(activeConversationId, true);
      typingTimeoutRef.current = window.setTimeout(() => {
        onSendTyping(activeConversationId, false);
      }, 2500);
    } else {
      onSendTyping(activeConversationId, false);
    }
  };

  const filteredConversations = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    return conversations.filter((c) => {
      if (filter === 'archived' && !c.archived) return false;
      if (filter !== 'archived' && c.archived) return false;
      if (filter === 'unread' && c.unread_count === 0) return false;
      if (filter === 'groups' && c.type === 'direct') return false;
      if (filter === 'muted' && !c.muted) return false;
      if (filter === 'today' && !(c.last_message_at || '').startsWith(todayStr)) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return c.title.toLowerCase().includes(q) || (c.last_message_body || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [conversations, filter, searchTerm]);

  const displayedMessages = useMemo(() => {
    if (!msgSearch.trim()) return messages;
    const q = msgSearch.toLowerCase();
    return messages.filter((m) => m.body.toLowerCase().includes(q) || m.sender_name.toLowerCase().includes(q));
  }, [messages, msgSearch]);

  const startDirectChat = async (peerId: string) => {
    if (!onOpenDirectChat || startingChat) return;
    setStartingChat(peerId);
    setErrorBanner(null);
    try {
      await onOpenDirectChat(peerId);
      setShowNewChat(false);
      setNewChatSearch('');
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setStartingChat(null);
    }
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConversationId) return;
    if (editingMsg) {
      if (!draftText.trim()) return;
      try {
        await apiFetch(`/api/messages/${editingMsg.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ body: draftText.trim() }),
        });
        setEditingMsg(null);
        setDraftText('');
        await fetchMessages(activeConversationId);
        await onRefreshConversations();
      } catch (err) {
        setErrorBanner((err as Error).message);
      }
      return;
    }

    if (!draftText.trim() && !pendingAttachment) return;

    if (!navigator.onLine) {
      setOfflineQueue((q) => [
        ...q,
        { conversationId: activeConversationId, body: draftText.trim(), replyToId: replyTo?.id || null },
      ]);
      setDraftText('');
      setReplyTo(null);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      onSendTyping(activeConversationId, false);
      setErrorBanner('Offline: message queued. It will send automatically when you are back online.');
      return;
    }

    const msgType = pendingAttachment
      ? pendingAttachment.mime_type.startsWith('image/')
        ? 'image'
        : pendingAttachment.mime_type.startsWith('video/')
          ? 'video'
          : pendingAttachment.mime_type.startsWith('audio/')
            ? 'audio'
            : 'file'
      : 'text';

    try {
      let bodyToSend = draftText.trim();
      if (e2eeEnvelopeMode && activeConv?.peer_public_key && bodyToSend) {
        bodyToSend = await encryptE2eeMessage(bodyToSend, currentUser.public_key, activeConv.peer_public_key);
      }

      await apiFetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: bodyToSend,
          msg_type: msgType,
          reply_to_id: replyTo?.id || null,
          attachment_id: pendingAttachment?.id || null,
          scheduled_for: showSchedulePicker && scheduledFor ? new Date(scheduledFor).toISOString() : null,
          view_once: viewOnceUpload,
        }),
      });
      setDraftText('');
      setReplyTo(null);
      setPendingAttachment(null);
      setShowSchedulePicker(false);
      setScheduledFor('');
      setViewOnceUpload(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      onSendTyping(activeConversationId, false);
      await fetchMessages(activeConversationId);
      await onRefreshConversations();
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const handleFileUpload = async (file: File, forceViewOnce?: boolean) => {
    if (file.size > 10 * 1024 * 1024) {
      setErrorBanner('File is too large. Maximum size is 10 MB.');
      return;
    }
    setUploading(true);
    setErrorBanner(null);
    const useViewOnce = forceViewOnce ?? viewOnceUpload;
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{
        attachment: { id: string; filename: string; mime_type: string; size_bytes: number; download_url: string };
      }>('/api/attachments/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64Data,
          viewOnce: useViewOnce,
        }),
      });
      setViewOnceUpload(useViewOnce);
      setPendingAttachment(res.attachment);
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleSelectedFile = (file: File) => {
    if (file.type.startsWith('image/') && file.type !== 'image/gif') {
      setPendingImageEditFile(file);
      return;
    }
    handleFileUpload(file);
  };

  const runInChatAi = async (action: 'replies' | 'summary') => {
    const contextLines = messages.slice(-12).map((m) => `${m.sender_name}: ${decryptedMap[m.id] || m.body}`);
    if (contextLines.length === 0) return;
    setAiLoading(true);
    setErrorBanner(null);
    try {
      if (action === 'replies') {
        const res = await apiFetch<{ replies: string[] }>('/api/ai/smart-replies', {
          method: 'POST',
          body: JSON.stringify({ messages: contextLines }),
        });
        setAiSmartReplies(res.replies);
      } else {
        const res = await apiFetch<{ text: string }>('/api/ai/task', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'summarize',
            input: contextLines.join('\n'),
          }),
        });
        setAiThreadSummary(res.text);
      }
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setAiLoading(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([blob], `voice_${Date.now()}.webm`, { type: 'audio/webm' });
        await handleFileUpload(file);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecordingSec(0);
      setRecording(true);
    } catch {
      setErrorBanner('Microphone unavailable in this browser environment.');
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim()) return;
    try {
      const res = await apiFetch<{ conversationId: string }>('/api/conversations/group', {
        method: 'POST',
        body: JSON.stringify({ title: groupTitle.trim(), description: groupDesc.trim(), memberIds: selectedGroupMembers }),
      });
      setShowGroupModal(false);
      setGroupTitle('');
      setGroupDesc('');
      setSelectedGroupMembers([]);
      await onRefreshConversations();
      onSelectConversation(res.conversationId);
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const openThreadOptions = async () => {
    setShowSafetyModal(true);
    setSelectedNewMembers([]);
    if (activeConv?.type === 'group') {
      try {
        const res = await apiFetch<{ members: typeof groupMembers }>(`/api/conversations/${activeConv.id}/members`);
        setGroupMembers(res.members);
      } catch {
        setGroupMembers([]);
      }
    }
  };

  const addGroupMembers = async () => {
    if (!activeConv || selectedNewMembers.length === 0) return;
    setAddingMembers(true);
    setErrorBanner(null);
    try {
      await apiFetch(`/api/conversations/${activeConv.id}/members`, {
        method: 'POST',
        body: JSON.stringify({ memberIds: selectedNewMembers }),
      });
      setSelectedNewMembers([]);
      const res = await apiFetch<{ members: typeof groupMembers }>(`/api/conversations/${activeConv.id}/members`);
      setGroupMembers(res.members);
      await onRefreshConversations();
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setAddingMembers(false);
    }
  };

  const createPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId || !pollQuestion.trim()) return;
    const opts = pollOptions.filter((o) => o.trim()).map((label, idx) => ({ id: `opt_${idx}`, label: label.trim(), votes: [] }));
    if (opts.length < 2) {
      setErrorBanner('Provide at least two poll options.');
      return;
    }
    try {
      await apiFetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: pollQuestion.trim(),
          msg_type: 'poll',
          metadata: { poll: { question: pollQuestion.trim(), closed: false, options: opts } },
        }),
      });
      setShowPollModal(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      await fetchMessages(activeConversationId);
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const renderMessageBody = (text: string) => {
    const segments = parseMessageFormatting(text);
    return segments.map((seg, i) => {
      if (seg.type === 'bold') return <strong key={i}>{seg.value}</strong>;
      if (seg.type === 'italic') return <em key={i}>{seg.value}</em>;
      if (seg.type === 'underline') return <span key={i} className="underline">{seg.value}</span>;
      if (seg.type === 'strike') return <span key={i} className="line-through">{seg.value}</span>;
      if (seg.type === 'code')
        return (
          <code key={i} className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-xs">
            {seg.value}
          </code>
        );
      if (seg.type === 'link') {
        const risk = isSuspiciousUrl(seg.value);
        return (
          <button
            key={i}
            type="button"
            onClick={() => setLinkConfirmUrl(seg.value)}
            className={`underline font-medium inline-flex items-center gap-1 ${risk.suspicious ? 'text-amber-300' : ''}`}
          >
            {seg.value}
          </button>
        );
      }
      if (seg.type === 'mention' || seg.type === 'hashtag') {
        return (
          <span key={i} className="font-semibold underline decoration-dotted">
            {seg.value}
          </span>
        );
      }
      return <span key={i}>{seg.value}</span>;
    });
  };

  const peerOnline = Boolean(
    activeConv && activeConv.type === 'direct' && activeConv.peer_presence && activeConv.peer_presence !== 'offline' && activeConv.peer_presence !== 'invisible'
  );

  const safetyNumber = useMemo(() => {
    if (!activeConv?.peer_public_key) return null;
    return computeSafetyNumber(currentUser.public_key, activeConv.peer_public_key);
  }, [activeConv, currentUser.public_key]);

  return (
    <div className="flex-1 flex h-full min-h-0 overflow-hidden bg-[var(--bg)]">
      {/* Conversations List Pane */}
      <section
        aria-label="Conversation List"
        className={`${
          activeConversationId ? 'hidden md:flex' : 'flex'
        } w-full md:w-[340px] lg:w-[384px] flex-col border-r border-line surface min-h-0`}
      >
        <div className="px-4 pt-4 pb-2 space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight">Messages</h1>
              <p className="text-xs text-ink-3 mt-0.5">
                {conversations.reduce((s, c) => s + c.unread_count, 0) > 0
                  ? `${conversations.reduce((s, c) => s + c.unread_count, 0)} unread message(s)`
                  : 'Stay close to your people'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewChat(true)}
              aria-label="Start a new chat"
              className="btn btn-primary min-h-[42px] px-4 rounded-full text-[13px] shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New chat</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search conversations"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search chats"
              className="input min-h-[44px] pl-10 pr-9 rounded-full surface-2 border-transparent text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ink-3"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none -mx-1 px-1">
            {(['all', 'unread', 'groups', 'today', 'muted', 'archived'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`chip capitalize ${filter === tab ? 'chip-active' : ''}`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll px-2 pb-3">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center text-center px-6 py-8 animate-fade">
              <div className="w-16 h-16 rounded-2xl surface-2 accent-text flex items-center justify-center mb-3">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="font-display text-base font-bold">
                {searchTerm.trim() ? 'No chats found' : filter !== 'all' ? `No ${filter} chats` : 'No chats yet'}
              </h3>
              <p className="text-sm text-ink-3 mt-1 max-w-[240px]">
                {searchTerm.trim()
                  ? 'Try another name or word from a message.'
                  : filter !== 'all'
                    ? 'Pick another filter above to see your chats.'
                    : 'Start a private chat with someone you know, or create a group for your people.'}
              </p>
              {filter === 'all' && !searchTerm.trim() && (
                <div className="flex flex-col gap-2 mt-4 w-full max-w-[220px]">
                  <button type="button" onClick={() => setShowNewChat(true)} className="btn btn-primary w-full">
                    <Plus className="w-4 h-4" /> New chat
                  </button>
                  {onOpenContacts && (
                    <button type="button" onClick={onOpenContacts} className="btn btn-secondary w-full">
                      <Users className="w-4 h-4" /> Open contacts
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              const timeStr = listTime(conv.last_message_at);
              const typingName = typingMap[conv.id];
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className={`w-full min-h-[72px] px-2.5 py-2.5 rounded-2xl text-left flex items-center gap-3 transition-colors ${
                    isSelected
                      ? 'bg-[color-mix(in_srgb,var(--accent-color)_10%,transparent)]'
                      : 'hover:bg-[var(--surface-2)] active:bg-[var(--surface-2)]'
                  }`}
                >
                  <div className={`avatar avatar-md ${conv.type === 'group' && !conv.avatar_url ? 'avatar-group' : ''}`}>
                    {conv.avatar_url ? (
                      <img src={conv.avatar_url} alt={conv.title} referrerPolicy="no-referrer" />
                    ) : conv.type === 'group' ? (
                      <Users className="w-5 h-5" />
                    ) : (
                      initialsOf(conv.title)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-semibold text-[15px] truncate ${conv.unread_count > 0 ? 'text-ink' : 'text-ink'}`}>{conv.title}</span>
                      <span className={`text-[11px] tabular-nums shrink-0 ${conv.unread_count > 0 ? 'accent-text font-semibold' : 'text-ink-3'}`}>{timeStr}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className={`text-[13px] truncate ${typingName ? 'accent-text font-medium' : conv.unread_count > 0 ? 'text-ink-2' : 'text-ink-3'}`}>
                        {typingName ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="typing-dots"><span /><span /><span /></span>
                            {typingName} is typing
                          </span>
                        ) : (
                          conv.last_message_body || (conv.last_message_type ? `[${conv.last_message_type}]` : 'No messages yet')
                        )}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {conv.pinned && <Pin className="w-3.5 h-3.5 text-ink-3" />}
                        {conv.muted && <VolumeX className="w-3.5 h-3.5 text-ink-3" />}
                        {conv.unread_count > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full accent-bg text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                            {conv.unread_count > 99 ? '99+' : conv.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Active Conversation Workspace */}
      <section
        aria-label="Active Conversation"
        className={`${activeConversationId ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0 min-h-0`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) handleSelectedFile(file);
        }}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center wallpaper">
            <div className="w-20 h-20 rounded-[1.75rem] surface border border-line accent-text flex items-center justify-center mb-5 shadow-sm">
              <MessageSquare className="w-9 h-9" />
            </div>
            <h2 className="font-display text-xl font-bold">Your messages, in one place</h2>
            <p className="text-sm text-ink-2 max-w-xs mt-2 leading-relaxed">
              Pick a chat on the left to read it here. Or start a new chat with a contact.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
              <button type="button" onClick={() => setShowNewChat(true)} className="btn btn-primary">
                <Plus className="w-4 h-4" /> New chat
              </button>
              {onOpenContacts && (
                <button type="button" onClick={onOpenContacts} className="btn btn-secondary">
                  <Users className="w-4 h-4" /> Contacts
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            <header className="px-2 sm:px-4 py-2 border-b border-line surface flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  aria-label="Back to conversations"
                  className="md:hidden icon-btn"
                >
                  <CornerUpLeft className="w-5 h-5" />
                </button>
                <div className={`avatar avatar-md relative ${activeConv.type === 'group' && !activeConv.avatar_url ? 'avatar-group' : ''}`}>
                  {activeConv.avatar_url ? (
                    <img src={activeConv.avatar_url} alt={activeConv.title} referrerPolicy="no-referrer" />
                  ) : activeConv.type === 'group' ? (
                    <Users className="w-5 h-5" />
                  ) : (
                    initialsOf(activeConv.title)
                  )}
                  {activeConv.type === 'direct' && (
                    <span className={`absolute -bottom-0.5 -right-0.5 status-dot ${peerOnline ? 'status-dot-online' : ''}`} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display font-bold text-[15px] sm:text-base truncate leading-tight">{activeConv.title}</h2>
                    {activeConv.disappearing_ttl > 0 && (
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0 bg-amber-500/10 px-1.5 py-0.5 rounded-full">24h</span>
                    )}
                  </div>
                  <p className="text-[12px] text-ink-3 truncate leading-tight mt-0.5">
                    {typingMap[activeConv.id] ? (
                      <span className="accent-text font-medium inline-flex items-center gap-1.5">
                        <span className="typing-dots"><span /><span /><span /></span>
                        typing…
                      </span>
                    ) : activeConv.type === 'direct' ? (
                      peerOnline ? 'Online' : 'Offline'
                    ) : (
                      `${activeConv.member_count || 1} members`
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {activeConv.peer_user_id && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activeConv.peer_user_id!, activeConv.title, 'voice', activeConv.id)}
                      aria-label="Start voice call"
                      className="icon-btn"
                    >
                      <Phone className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activeConv.peer_user_id!, activeConv.title, 'video', activeConv.id)}
                      aria-label="Start video call"
                      className="icon-btn"
                    >
                      <Video className="w-[18px] h-[18px]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowMsgSearch((s) => !s)}
                  aria-label="Search in conversation"
                  className="hidden sm:inline-flex icon-btn"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => void openThreadOptions()}
                  aria-label="Chat options"
                  className="icon-btn"
                >
                  <MoreVertical className="w-[18px] h-[18px]" />
                </button>
              </div>
            </header>

            {showMsgSearch && (
              <div className="px-3 py-2 border-b border-line surface-2 flex items-center gap-2 shrink-0">
                <Search className="w-4 h-4 text-ink-3" />
                <input
                  type="search"
                  value={msgSearch}
                  onChange={(e) => setMsgSearch(e.target.value)}
                  placeholder="Search in this chat…"
                  aria-label="Search messages in this conversation"
                  className="flex-1 bg-transparent text-sm focus:outline-none min-h-[36px]"
                />
                <button type="button" onClick={() => { setMsgSearch(''); setShowMsgSearch(false); }} aria-label="Close message search" className="icon-btn min-h-[34px] min-w-[34px]">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {errorBanner && (
              <div role="alert" className="px-3 py-2 surface-2 border-b border-line text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3 shrink-0">
                <span className="min-w-0 break-words">{errorBanner}</span>
                <button type="button" onClick={() => setErrorBanner(null)} aria-label="Dismiss alert" className="p-1.5 shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Message Feed */}
            <div className={`flex-1 min-h-0 overflow-y-auto thin-scroll px-3 py-4 sm:px-6 sm:py-6 space-y-1.5 overscroll-contain ${WALLPAPER_CLASSES[chatWallpaper] || WALLPAPER_CLASSES.default}`}>
              {hasMoreMsgs && (
                <div className="flex justify-center pb-2">
                  <button
                    type="button"
                    disabled={loadingOlder}
                    onClick={loadOlderMessages}
                    className="btn btn-secondary min-h-[36px] text-xs rounded-full px-4"
                  >
                    {loadingOlder ? 'Loading older messages…' : 'Load older messages'}
                  </button>
                </div>
              )}
              {loadingMsgs && messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-sm text-ink-3 gap-2 py-10">
                  <span className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
                  Loading messages…
                </div>
              ) : displayedMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-10 px-4">
                  <div className="w-16 h-16 rounded-2xl surface border border-line accent-text flex items-center justify-center mb-4 shadow-sm">
                    <MessageSquare className="w-7 h-7" />
                  </div>
                  <h3 className="font-display text-base font-bold">Say hello</h3>
                  <p className="text-sm text-ink-3 mt-1 max-w-[250px]">
                    {activeConv.type === 'group' ? 'No messages in this group yet. Start the conversation.' : `Send your first message to ${activeConv.title}.`}
                  </p>
                </div>
              ) : (
                displayedMessages.map((m, idx) => {
                  const isMine = m.sender_id === currentUser.id;
                  const poll = m.metadata?.poll as
                    | { question: string; closed: boolean; options: Array<{ id: string; label: string; votes: string[] }> }
                    | undefined;
                  const displayBody = decryptedMap[m.id] ?? m.body;
                  const showDay = idx === 0 || !sameDay(new Date(displayedMessages[idx - 1].created_at), new Date(m.created_at));

                  return (
                    <React.Fragment key={m.id}>
                      {showDay && <div className="day-sep select-none">{dayLabel(m.created_at)}</div>}
                    <div className={`bubble-row flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div className={`max-w-[86%] sm:max-w-[72%] min-w-0`}>
                        <div className={`flex items-center gap-1.5 mb-0.5 px-1 text-[11px] text-ink-3 ${isMine ? 'justify-end' : 'justify-start'}`}>
                          {!isMine && <span className="font-semibold text-ink-2 truncate max-w-[140px]">{m.sender_name}</span>}
                          {m.forwarded_from_id && <span className="italic">Forwarded</span>}
                          <span className="tabular-nums">
                            {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {m.edited_at && (
                            <button
                              type="button"
                              onClick={() => setHistoryMsg(m)}
                              className="underline hover:text-[var(--accent-color)] inline-flex items-center gap-0.5"
                            >
                              <History className="w-3 h-3" /> edited
                            </button>
                          )}
                          {m.body.startsWith('[E2EE:AES-GCM:v1]') && (
                            <span title="Client-side AES-GCM encrypted" className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <Lock className="w-3 h-3" /> E2EE
                            </span>
                          )}
                          {m.is_pinned && <Pin className="w-3 h-3 accent-text" />}
                          {m.is_starred && <Star className="w-3 h-3 text-amber-500" />}
                        </div>

                        <div className={`${isMine ? 'bubble-out' : 'bubble-in'} px-3.5 py-2.5 text-[15px] leading-relaxed break-words`}>
                          {m.reply_preview && (
                            <div
                              className={`mb-2 px-2.5 py-1.5 rounded-xl text-xs border-l-2 ${
                                isMine ? 'bg-white/15 text-white/85 border-white/60' : 'surface-2 text-ink-2 border-[var(--accent-color)]'
                              }`}
                            >
                              <div className="font-semibold">{m.reply_preview.sender_name}</div>
                              <div className="truncate">{m.reply_preview.body}</div>
                            </div>
                          )}

                          {m.view_once ? (
                            isMine ? (
                              <div className="mb-2 px-3 py-2 rounded-xl border border-white/25 bg-white/10 text-xs font-semibold inline-flex items-center gap-2 text-white">
                                <EyeOff className="w-4 h-4 shrink-0" />
                                <span>
                                  {m.view_once_opened_at
                                    ? 'View-Once Media Opened'
                                    : `View-Once Media Sent (${m.attachment?.filename || 'media'})`}
                                </span>
                              </div>
                            ) : m.attachment ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const res = await apiFetch<{ attachment: { filename: string; download_url: string; mime_type: string } | null }>(
                                      `/api/messages/${m.id}/view-once-open`,
                                      { method: 'POST' }
                                    );
                                    if (res.attachment) setViewOnceReveal(res.attachment);
                                    fetchMessages(activeConv.id);
                                  } catch (err) {
                                    setErrorBanner((err as Error).message);
                                  }
                                }}
                                className="mb-2 px-3 py-2 rounded-xl border border-amber-400/50 bg-amber-500/10 text-xs font-semibold inline-flex items-center gap-2"
                              >
                                <EyeOff className="w-4 h-4" />
                                <span>Tap to View Once ({m.attachment.filename})</span>
                              </button>
                            ) : (
                              <div className="mb-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 inline-flex items-center gap-2">
                                <EyeOff className="w-4 h-4" />
                                <span>View-Once Media Expired</span>
                              </div>
                            )
                          ) : m.attachment ? (
                            <div className="mb-2">
                              {m.attachment.mime_type.startsWith('image/') ? (
                                <img
                                  src={m.attachment.download_url}
                                  alt={m.attachment.filename}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  className="rounded-xl max-h-72 w-auto max-w-full object-cover -mx-1.5 -mt-1.5 mb-1 sm:-mx-0 sm:mt-0"
                                />
                              ) : m.attachment.mime_type.startsWith('audio/') ? (
                                <audio controls preload="metadata" src={m.attachment.download_url} className="max-w-full h-10" />
                              ) : (
                                <a
                                  href={m.attachment.download_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                    isMine ? 'bg-white/12 border-white/20 text-white hover:bg-white/20' : 'surface-2 border-line text-ink hover:bg-[var(--surface-3)]'
                                  }`}
                                >
                                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isMine ? 'bg-white/15' : 'surface border border-line accent-text'}`}>
                                    <FileText className="w-4 h-4" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-xs font-semibold">{m.attachment.filename}</span>
                                    <span className={`block text-[10px] ${isMine ? 'text-white/70' : 'text-ink-3'}`}>Tap to download</span>
                                  </span>
                                  <Download className="w-4 h-4 shrink-0 opacity-70" />
                                </a>
                              )}
                            </div>
                          ) : null}

                          {poll ? (
                            <div className="space-y-2 min-w-[240px]">
                              <div className="font-semibold">{poll.question}</div>
                              {poll.options.map((opt) => {
                                const totalVotes = poll.options.reduce((s, o) => s + o.votes.length, 0);
                                const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                                const voted = opt.votes.includes(currentUser.id);
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={async () => {
                                      await apiFetch(`/api/messages/${m.id}/poll-vote`, {
                                        method: 'POST',
                                        body: JSON.stringify({ optionId: opt.id }),
                                      });
                                      fetchMessages(activeConv.id);
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs border transition-colors ${
                                      voted
                                        ? 'border-white bg-white/20 font-semibold'
                                        : isMine
                                          ? 'border-blue-400/50 hover:bg-blue-700/40'
                                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <div className="flex justify-between gap-2">
                                      <span>{opt.label}</span>
                                      <span className="font-mono tabular-nums">{pct}%</span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="whitespace-pre-wrap break-words">{renderMessageBody(displayBody)}</div>
                          )}

                          {isMine && !m.deleted_for_everyone && (
                            <div className="flex items-center justify-end gap-1 mt-0.5 text-[10px] text-white/75">
                              {m.receipt_status === 'read' ? (
                                <CheckCheck className="w-3.5 h-3.5" aria-label="Read" />
                              ) : m.receipt_status === 'delivered' ? (
                                <CheckCheck className="w-3.5 h-3.5 opacity-70" aria-label="Delivered" />
                              ) : (
                                <Check className="w-3.5 h-3.5 opacity-70" aria-label="Sent" />
                              )}
                              <span className="capitalize">{m.receipt_status}</span>
                            </div>
                          )}
                        </div>

                        {/* Reactions + Message Action Row */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {m.reactions.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/messages/${m.id}/react`, {
                                  method: 'POST',
                                  body: JSON.stringify({ emoji: r.emoji }),
                                });
                                fetchMessages(activeConv.id);
                              }}
                              className="px-2 py-0.5 text-xs rounded-full surface border border-line hover:bg-[var(--surface-2)] shadow-sm"
                            >
                              {r.emoji} <span className="tabular-nums">{r.count}</span>
                            </button>
                          ))}

                          {!m.deleted_for_everyone && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <button
                                type="button"
                                aria-label="React to message"
                                onClick={() => setActiveEmojiMsgId(activeEmojiMsgId === m.id ? null : m.id)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Smile className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Reply to message"
                                onClick={() => setReplyTo(m)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <CornerUpLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Star message"
                                onClick={async () => {
                                  await apiFetch(`/api/messages/${m.id}/star`, {
                                    method: 'POST',
                                    body: JSON.stringify({ is_pinned: m.is_pinned }),
                                  });
                                  fetchMessages(activeConv.id);
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Star className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Pin message"
                                onClick={async () => {
                                  await apiFetch(`/api/messages/${m.id}/star`, {
                                    method: 'POST',
                                    body: JSON.stringify({ is_pinned: !m.is_pinned }),
                                  });
                                  fetchMessages(activeConv.id);
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Forward message"
                                onClick={() => {
                                  setForwardMsg(m);
                                  setForwardTargets([]);
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Forward className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Copy message text"
                                onClick={() => navigator.clipboard?.writeText(displayBody)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {isMine && (
                                <>
                                  <button
                                    type="button"
                                    aria-label="Edit message"
                                    onClick={() => {
                                      setEditingMsg(m);
                                      setDraftText(m.body);
                                    }}
                                    className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Delete message for everyone"
                                    onClick={async () => {
                                      await apiFetch(`/api/messages/${m.id}`, { method: 'DELETE' });
                                      fetchMessages(activeConv.id);
                                    }}
                                    className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {activeEmojiMsgId === m.id && (
                          <div className="mt-1 inline-flex items-center gap-0.5 p-1 rounded-full surface border border-line shadow-md animate-rise">
                            {QUICK_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={async () => {
                                  setActiveEmojiMsgId(null);
                                  await apiFetch(`/api/messages/${m.id}/react`, {
                                    method: 'POST',
                                    body: JSON.stringify({ emoji: em }),
                                  });
                                  fetchMessages(activeConv.id);
                                }}
                                className="w-8 h-8 hover:bg-[var(--surface-2)] rounded-full text-base inline-flex items-center justify-center"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <footer className="px-2.5 pt-2 sm:px-4 sm:pt-3 border-t border-line surface shrink-0 space-y-2 pb-safe">
              {showAiStrip && (
                <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> In-Chat AI Copilot
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => runInChatAi('replies')}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-medium"
                      >
                        {aiLoading ? 'Working...' : 'Smart Replies'}
                      </button>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => runInChatAi('summary')}
                        className="px-2.5 py-1 rounded-lg border border-blue-300 dark:border-blue-700 font-medium"
                      >
                        Summarize Thread
                      </button>
                      <button type="button" onClick={() => setShowAiStrip(false)} aria-label="Close AI copilot">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {aiThreadSummary && <p className="text-slate-700 dark:text-slate-200">{aiThreadSummary}</p>}
                  {aiSmartReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {aiSmartReplies.map((r, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setDraftText(r)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-left"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(replyTo || editingMsg || pendingAttachment || showSchedulePicker) && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl surface-2 text-xs">
                  <div className="truncate">
                    {editingMsg && <span>Editing: {editingMsg.body}</span>}
                    {replyTo && (
                      <span>
                        Replying to <strong>{replyTo.sender_name}</strong>: {replyTo.body}
                      </span>
                    )}
                    {pendingAttachment && (
                      <span>
                        Attached: <strong>{pendingAttachment.filename}</strong> ({Math.round(pendingAttachment.size_bytes / 1024)} KB)
                        {viewOnceUpload ? ' · View Once' : ''}
                      </span>
                    )}
                    {showSchedulePicker && (
                      <div className="flex items-center gap-2 mt-1">
                        <label htmlFor="schedule-dt">Schedule send:</label>
                        <input
                          id="schedule-dt"
                          type="datetime-local"
                          value={scheduledFor}
                          onChange={(e) => setScheduledFor(e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Clear composer attachment or reply"
                    onClick={() => {
                      setReplyTo(null);
                      setEditingMsg(null);
                      setPendingAttachment(null);
                      setShowSchedulePicker(false);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {offlineQueue.length > 0 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
                  <span>{offlineQueue.length} message(s) waiting to send.</span>
                  <button
                    type="button"
                    onClick={() => void flushOfflineQueue()}
                    disabled={typeof navigator !== 'undefined' && !navigator.onLine}
                    className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-semibold disabled:opacity-50"
                  >
                    Send queued
                  </button>
                </div>
              )}

              <form onSubmit={sendMessage} className="flex items-end sm:items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,.pdf,.txt,.docx,.xlsx,.zip"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) handleSelectedFile(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach photo or file"
                  disabled={uploading}
                  className="icon-btn surface-2 shrink-0 mb-0.5 sm:mb-0"
                >
                  {uploading ? <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" /> : <Paperclip className="w-[18px] h-[18px]" />}
                </button>
                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  aria-label={recording ? 'Stop voice recording' : 'Record voice message'}
                  className={`icon-btn shrink-0 mb-0.5 sm:mb-0 ${
                    recording
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'surface-2'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4" /> : <Mic className="w-[18px] h-[18px]" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPollModal(true)}
                  aria-label="Create poll"
                  className="hidden sm:inline-flex icon-btn surface-2 shrink-0"
                >
                  <BarChart2 className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSchedulePicker((s) => !s)}
                  aria-label="Schedule message"
                  className="hidden sm:inline-flex icon-btn surface-2 shrink-0"
                >
                  <Clock className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiStrip((s) => !s)}
                  aria-label="Toggle AI assistant"
                  className={`hidden sm:inline-flex icon-btn shrink-0 ${
                    showAiStrip ? 'accent-bg text-white hover:opacity-90' : 'surface-2'
                  }`}
                >
                  <Sparkles className="w-[18px] h-[18px]" />
                </button>
                {activeConv.peer_public_key && (
                  <button
                    type="button"
                    onClick={() => setE2eeEnvelopeMode((v) => !v)}
                    aria-label="Toggle client-side encryption"
                    title="Encrypt message with Web Crypto AES-GCM before sending"
                    className={`hidden sm:inline-flex icon-btn shrink-0 ${
                      e2eeEnvelopeMode ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'surface-2'
                    }`}
                  >
                    <Lock className="w-[18px] h-[18px]" />
                  </button>
                )}

                <input
                  type="text"
                  aria-label="Message input"
                  value={recording ? `Recording voice message (${recordingSec}s)…` : draftText}
                  disabled={recording}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={e2eeEnvelopeMode ? 'Write an encrypted message…' : 'Message…'}
                  className="flex-1 min-w-0 min-h-[44px] px-4 py-2 rounded-[1.375rem] surface-2 border border-transparent text-[15px] focus:outline-none focus:border-[var(--accent-color)] focus:bg-[var(--surface)] transition-colors"
                />

                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={recording || (!draftText.trim() && !pendingAttachment)}
                  className="btn btn-primary min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-full shrink-0 mb-0.5 sm:mb-0 disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </footer>
          </>
        )}
      </section>

      {/* New Chat Sheet */}
      {showNewChat && (
        <div role="dialog" aria-modal="true" aria-label="New chat" className="sheet-overlay" onClick={() => setShowNewChat(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold">New chat</h2>
              <button type="button" onClick={() => setShowNewChat(false)} aria-label="Close new chat" className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowNewChat(false);
                setShowGroupModal(true);
              }}
              className="w-full flex items-center gap-3 p-3 rounded-2xl surface-2 hover:bg-[var(--surface-3)] transition-colors text-left mb-3"
            >
              <span className="w-10 h-10 rounded-xl accent-bg text-white flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-sm">New group</span>
                <span className="block text-xs text-ink-3">Bring your people together in one chat</span>
              </span>
              <Plus className="w-4 h-4 text-ink-3" />
            </button>

            <div className="relative mb-2">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={newChatSearch}
                onChange={(e) => setNewChatSearch(e.target.value)}
                placeholder="Search your contacts"
                aria-label="Search contacts"
                className="input pl-10 rounded-full surface-2 border-transparent text-sm"
              />
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 px-1 pt-1 pb-1.5">Contacts</div>
            <div className="-mx-1 max-h-[42dvh] overflow-y-auto thin-scroll">
              {contacts.length === 0 ? (
                <div className="text-center px-4 py-6">
                  <div className="w-12 h-12 rounded-2xl surface-2 accent-text flex items-center justify-center mx-auto mb-3">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold">No contacts yet</p>
                  <p className="text-xs text-ink-3 mt-1 mb-4">Add someone by phone number first. Then you can chat here.</p>
                  {onOpenContacts && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewChat(false);
                        onOpenContacts();
                      }}
                      className="btn btn-primary"
                    >
                      <UserPlus className="w-4 h-4" /> Add a contact
                    </button>
                  )}
                </div>
              ) : (
                contacts
                  .filter((c) => {
                    const q = newChatSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (c.local_alias || c.display_name || '').toLowerCase().includes(q) ||
                      (c.username || '').toLowerCase().includes(q) ||
                      c.phone_e164.includes(q)
                    );
                  })
                  .map((c) => (
                    <button
                      key={c.contact_user_id}
                      type="button"
                      disabled={!onOpenDirectChat || startingChat === c.contact_user_id}
                      onClick={() => void startDirectChat(c.contact_user_id)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-[var(--surface-2)] text-left transition-colors disabled:opacity-50"
                    >
                      <span className="avatar avatar-md">
                        {c.avatar_url ? (
                          <img src={c.avatar_url} alt={c.display_name} referrerPolicy="no-referrer" />
                        ) : (
                          initialsOf(c.local_alias || c.display_name || c.phone_e164)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-sm truncate">{c.local_alias || c.display_name}</span>
                        <span className="block text-xs text-ink-3 truncate">
                          {startingChat === c.contact_user_id ? 'Opening chat…' : formatPhoneShort(c.phone_e164)}
                        </span>
                      </span>
                      <MessageSquare className="w-4 h-4 text-ink-3" />
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Group Creation Modal */}
      {showGroupModal && (
        <div role="dialog" aria-modal="true" aria-label="Create group" className="sheet-overlay" onClick={() => setShowGroupModal(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Create group</h2>
              <button type="button" onClick={() => setShowGroupModal(false)} aria-label="Close group dialog" className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createGroup} className="space-y-4">
              <div>
                <label htmlFor="grp-title" className="field-label">Group name</label>
                <input
                  id="grp-title"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Family, Work, Friends…"
                  className="input"
                  required
                />
              </div>
              <div>
                <label htmlFor="grp-desc" className="field-label">Description <span className="font-normal text-ink-3">(optional)</span></label>
                <input
                  id="grp-desc"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="What is this group about?"
                  className="input"
                />
              </div>
              <div>
                <span className="field-label">Add members</span>
                <div className="max-h-48 overflow-y-auto space-y-0.5 surface-2 rounded-2xl p-1.5 thin-scroll">
                  {contacts.length === 0 ? (
                    <p className="text-xs text-ink-3 p-3 text-center">
                      No contacts yet. Add a contact from the Contacts tab first, then create the group.
                    </p>
                  ) : (
                    contacts.map((c) => {
                      const checked = selectedGroupMembers.includes(c.contact_user_id);
                      return (
                        <label
                          key={c.contact_user_id}
                          className={`flex items-center gap-3 p-2 rounded-xl text-sm cursor-pointer transition-colors ${checked ? 'bg-[color-mix(in_srgb,var(--accent-color)_12%,transparent)]' : 'hover:bg-[var(--surface-3)]'}`}
                        >
                          <input
                            type="checkbox"
                            className="w-4 h-4 accent-[var(--accent-color)]"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedGroupMembers((prev) =>
                                e.target.checked ? [...prev, c.contact_user_id] : prev.filter((id) => id !== c.contact_user_id)
                              );
                            }}
                          />
                          <span className="avatar avatar-sm">
                            {c.avatar_url ? <img src={c.avatar_url} alt={c.display_name} referrerPolicy="no-referrer" /> : initialsOf(c.local_alias || c.display_name || c.phone_e164)}
                          </span>
                          <span className="truncate font-medium">{c.local_alias || c.display_name || c.phone_e164}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
              <button type="submit" className="btn btn-primary w-full">
                <Users className="w-4 h-4" />
                Create group{selectedGroupMembers.length > 0 ? ` (${selectedGroupMembers.length})` : ''}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Poll Modal */}
      {showPollModal && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Create Poll</h2>
              <button type="button" onClick={() => setShowPollModal(false)} aria-label="Close poll dialog">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createPoll} className="space-y-3">
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="input"
                required
              />
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  value={opt}
                  onChange={(e) => setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                  placeholder={`Option ${idx + 1}`}
                  className="input"
                />
              ))}
              <button
                type="button"
                onClick={() => setPollOptions((p) => [...p, ''])}
                className="text-xs text-blue-600 font-medium"
              >
                + Add option
              </button>
              <button type="submit" className="btn btn-primary w-full">
                Post Poll
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Safety Number & Thread Controls Modal */}
      {showSafetyModal && activeConv && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Thread Security & Options</h2>
              <button type="button" onClick={() => setShowSafetyModal(false)} aria-label="Close thread options">
                <X className="w-5 h-5" />
              </button>
            </div>
            {safetyNumber && (
              <div className="p-4 rounded-2xl surface-2 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>End-to-End Safety Number</span>
                </div>
                <p className="font-mono text-sm tracking-wider tabular-nums break-all">{safetyNumber}</p>
                <p className="text-xs text-ink-3">Compare this 30-digit fingerprint with {activeConv.title} to verify key integrity.</p>
              </div>
            )}
            {activeConv.type === 'group' && (
              <div className="p-4 rounded-2xl surface-2 space-y-3 text-xs">
                <div className="font-semibold">Group Members</div>
                <div className="space-y-1">
                  {groupMembers.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2">
                      <span>{m.display_name || m.username || m.id}</span>
                      <span className="font-mono text-ink-3">{m.role}</span>
                    </div>
                  ))}
                </div>
                {contacts.filter((c) => !groupMembers.some((m) => m.id === c.contact_user_id)).length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-line">
                    <div className="font-semibold">Add Members from Contacts</div>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {contacts
                        .filter((c) => !groupMembers.some((m) => m.id === c.contact_user_id))
                        .map((c) => (
                          <label key={c.contact_user_id} className="flex items-center gap-2 p-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedNewMembers.includes(c.contact_user_id)}
                              onChange={(e) =>
                                setSelectedNewMembers((prev) =>
                                  e.target.checked ? [...prev, c.contact_user_id] : prev.filter((id) => id !== c.contact_user_id)
                                )
                              }
                            />
                            <span>{c.local_alias || c.display_name || c.phone_e164}</span>
                          </label>
                        ))}
                    </div>
                    <button
                      type="button"
                      disabled={addingMembers || selectedNewMembers.length === 0}
                      onClick={() => void addGroupMembers()}
                      className="btn btn-primary w-full min-h-[42px]"
                    >
                      {addingMembers ? 'Adding...' : `Add ${selectedNewMembers.length || ''} Member${selectedNewMembers.length === 1 ? '' : 's'}`}
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setShowSafetyModal(false);
                  setShowMsgSearch(true);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>Search in Thread</span>
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSafetyModal(false);
                  setShowGalleryModal(true);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>Shared Media, Files & Pinned</span>
                <ImageIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'PATCH', body: JSON.stringify({ pinned: !activeConv.pinned }) });
                  await onRefreshConversations();
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{activeConv.pinned ? 'Unpin Conversation' : 'Pin Conversation'}</span>
                <Pin className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'PATCH', body: JSON.stringify({ muted: !activeConv.muted }) });
                  await onRefreshConversations();
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{activeConv.muted ? 'Unmute Notifications' : 'Mute Notifications'}</span>
                <VolumeX className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'PATCH', body: JSON.stringify({ archived: !activeConv.archived }) });
                  await onRefreshConversations();
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{activeConv.archived ? 'Unarchive Thread' : 'Archive Thread'}</span>
                <Archive className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextTtl = activeConv.disappearing_ttl > 0 ? 0 : 86400;
                  await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'PATCH', body: JSON.stringify({ disappearing_ttl: nextTtl }) });
                  await onRefreshConversations();
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{activeConv.disappearing_ttl > 0 ? 'Disable Disappearing Messages' : 'Enable 24h Disappearing Messages'}</span>
                <Clock className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify({ conversation: activeConv, messages }, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${activeConv.title.replace(/\s+/g, '_')}_export.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>Export Conversation JSON</span>
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Media, Docs, Links & Pinned Gallery */}
      {showGalleryModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Shared Media, Files & Pinned</h2>
              <button type="button" onClick={() => setShowGalleryModal(false)} aria-label="Close shared gallery">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              {(['media', 'docs', 'links', 'pinned'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setGalleryTab(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize ${
                    galleryTab === t ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 text-sm">
              {galleryTab === 'pinned' &&
                messages
                  .filter((m) => m.is_pinned || m.is_starred)
                  .map((m) => (
                    <div key={m.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-semibold">{m.sender_name}</div>
                      <div className="mt-1">{m.body}</div>
                    </div>
                  ))}
              {galleryTab === 'media' &&
                messages
                  .filter((m) => m.attachment && (m.attachment.mime_type.startsWith('image/') || m.attachment.mime_type.startsWith('video/')))
                  .map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2 border border-slate-200 dark:border-slate-800 rounded-xl">
                      <span>{m.attachment!.filename}</span>
                      <a href={m.attachment!.download_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">
                        Open
                      </a>
                    </div>
                  ))}
              {galleryTab === 'docs' &&
                messages
                  .filter((m) => m.attachment && !m.attachment.mime_type.startsWith('image/'))
                  .map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2 border border-slate-200 dark:border-slate-800 rounded-xl">
                      <span>{m.attachment!.filename}</span>
                      <a href={m.attachment!.download_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">
                        Download
                      </a>
                    </div>
                  ))}
              {galleryTab === 'links' &&
                messages
                  .filter((m) => /https?:\/\//.test(m.body))
                  .map((m) => (
                    <div key={m.id} className="p-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs">
                      {m.body}
                    </div>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardMsg && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Forward Message</h2>
              <button type="button" onClick={() => setForwardMsg(null)} aria-label="Close forward dialog">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-300 truncate">
              {decryptedMap[forwardMsg.id] ?? forwardMsg.body}
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
              {conversations.map((c) => (
                <label key={c.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forwardTargets.includes(c.id)}
                    onChange={(e) =>
                      setForwardTargets((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))
                    }
                  />
                  <span className="font-medium truncate">{c.title}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={forwardTargets.length === 0}
              onClick={async () => {
                await apiFetch('/api/messages/forward', {
                  method: 'POST',
                  body: JSON.stringify({ messageIds: [forwardMsg.id], targetConversationIds: forwardTargets }),
                });
                setForwardMsg(null);
                setForwardTargets([]);
                await onRefreshConversations();
                if (activeConv) await fetchMessages(activeConv.id);
              }}
              className="w-full min-h-[42px] bg-blue-600 disabled:opacity-50 text-white rounded-xl font-semibold text-xs"
            >
              Forward to {forwardTargets.length} Conversation{forwardTargets.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}

      {/* Edit History Modal */}
      {historyMsg && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Message Edit History</h2>
              <button type="button" onClick={() => setHistoryMsg(null)} aria-label="Close edit history">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {historyMsg.edit_history.map((h, i) => (
                <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-mono text-slate-500">{new Date(h.edited_at).toLocaleString()}</div>
                  <div>{h.body}</div>
                </div>
              ))}
              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 space-y-1">
                <div className="font-mono text-blue-600">Current</div>
                <div>{historyMsg.body}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View-Once Media Reveal Modal */}
      {viewOnceReveal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-950 text-white border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono text-amber-400">VIEW-ONCE MEDIA · EXPIRES ON CLOSE</div>
              <button type="button" onClick={() => setViewOnceReveal(null)} aria-label="Close view-once media">
                <X className="w-5 h-5" />
              </button>
            </div>
            {viewOnceReveal.mime_type.startsWith('image/') ? (
              <img src={viewOnceReveal.download_url} alt={viewOnceReveal.filename} className="w-full max-h-96 object-contain rounded-xl" />
            ) : (
              <div className="p-4 rounded-xl bg-slate-900 text-xs">{viewOnceReveal.filename}</div>
            )}
          </div>
        </div>
      )}

      {/* Pre-Upload Image Studio */}
      {pendingImageEditFile && (
        <ImageEditorModal
          file={pendingImageEditFile}
          onCancel={() => setPendingImageEditFile(null)}
          onConfirm={(editedFile, useViewOnce) => {
            setPendingImageEditFile(null);
            handleFileUpload(editedFile, useViewOnce);
          }}
        />
      )}

      {/* Link Opening Confirmation */}
      {linkConfirmUrl && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">External Link Confirmation</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 break-all font-mono">{linkConfirmUrl}</p>
            {isSuspiciousUrl(linkConfirmUrl).suspicious && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200">
                Warning: {isSuspiciousUrl(linkConfirmUrl).reason}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkConfirmUrl(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <a
                href={linkConfirmUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setLinkConfirmUrl(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white"
              >
                Open Link
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
