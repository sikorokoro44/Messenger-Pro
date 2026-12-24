import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart2,
  Contact2,
  Bookmark,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Forward,
  History,
  Image as ImageIcon,
  Lock,
  Megaphone,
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
  Bell,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Share2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { isGalleryMedia } from '../lib/media';
import { filterMessages } from '../lib/groupExtras';
import { isHighlightedMessage } from '../lib/chatTools';
import { useT, useLanguage, t, getDeviceLanguage, formatDate, formatTime, formatDateTime, formatTemplate } from '../i18n';
import { decryptE2eeMessage, isSuspiciousUrl } from '../lib/crypto';
import { parseMessageFormatting, extractUrls, isValidLinkUrl, trimDraft, capDrafts } from '../lib/messageFormat';
import { deleteNeedsConfirmation } from '../lib/messageEdit';
import { buildMessageSharePayload } from '../lib/messageShare';
import {
  E2EE_ALGORITHM,
  bytesToBase64,
  computeE2eeSafetyNumber,
  decryptAttachmentBytes,
  decryptE2eeV1,
  describePeerKeyChange,
  detectPeerKeyChange,
  encryptAttachmentBytes,
  encryptE2eeV1,
  ensureLocalKeyBundle,
  isE2eeBody,
  isSafetyNumberVerified,
  markSafetyNumberVerified,
  peerSnapshotKey,
  publicDeviceRecord,
  snapshotPeerDevices,
  type E2eeAttachmentDescriptor,
  type E2eeDevicePublic,
  type E2eeKeyBundle,
  type E2eePayload,
  type PeerKeySnapshot,
} from '../lib/e2ee';
import { copyToClipboard } from '../lib/profilePhoto';
import { cleanTextForSpeech, pickVoiceForLanguage, getAvailableVoices } from '../lib/readAloud';
import { analyzeScamRisk } from '../lib/scamShield';
import { lockChat, unlockChat, isChatLocked, getLockedChatIds, hideLockedChatPreview, canOpenLockedChat } from '../lib/chatLock';
import { getBroadcastLists, createBroadcastList, renameBroadcastList, deleteBroadcastList, getBroadcastContacts, sendBroadcast, retryFailedBroadcast } from '../lib/broadcastList';
import { buildContactCardBody, parseContactCard, buildContactMessage, isContactMessage, saveContactToPhone } from '../lib/contactCard';
import { Camera } from 'lucide-react';
import { compressImageFile, formatSavedBytes } from '../lib/imageCompression';
import { addSessionSavedBytes, imageQualityForDataSaver, readSessionSavedBytes } from '../lib/dataSaver';
import { messageCacheKey, readCachedJson, writeCachedJson } from '../lib/offlineCache';
import { isBrowserOnline, normalizeOfflineQueuedMessage, getClientId, sortOfflineQueue, markOfflineMessageAttempt, markOfflineMessageFailed, retryOfflineMessage, OFFLINE_QUEUE_LIMIT, enqueueOfflineMessage, removeOfflineMessage } from '../lib/offlineQueue';
import { buildWaveform, formatVoiceDuration, isSpeechRecognitionSupported, shouldShowTranscriptionButton, isVoiceMessage, shouldWarnVoiceSize, voiceSizeLabel } from '../lib/voiceMessage';
import type { OfflineQueuedMessage } from '../lib/offlineQueue';
import { ImageEditorModal } from './ImageEditorModal';
import { WhatsAppImportView } from './WhatsAppImportView';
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
  focusMessageId?: string | null;
  focusNonce?: number;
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
  if (sameDay(d, now)) return t('Today');
  if (sameDay(d, yesterday)) return t('Yesterday');
  return formatDate(d, getDeviceLanguage(), { weekday: 'short', day: 'numeric', month: 'short' });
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

function lastSeenLabel(iso?: string | null, lang: string = getDeviceLanguage()): string {
  const L = lang as any;
  if (!iso) return t('Offline', L);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return t('Offline', L);
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return t('just now', L);
  if (mins < 60) return formatTemplate(t('{mins}m ago', L), { mins });
  if (sameDay(d, now)) return `${t('today', L)} ${formatTime(d)}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return t('yesterday', L);
  return formatDate(d, L, { day: 'numeric', month: 'short' });
}

function listTime(iso?: string | null, lang: string = getDeviceLanguage()): string {
  const L = lang as any;
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return formatTime(d);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return t('Yesterday', L);
  if (now.getTime() - d.getTime() < 6 * 24 * 60 * 60 * 1000) {
    return formatDate(d, L, { weekday: 'short' });
  }
  return formatDate(d, L, { day: '2-digit', month: '2-digit', year: d.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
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
  focusMessageId = null,
  focusNonce = 0,
}) => {
  const t = useT();
  const lang = useLanguage().lang;
  const [filter, setFilter] = useState<'all' | 'unread' | 'groups' | 'today' | 'muted' | 'archived' | 'spam'>('all');
  const [spamMessages, setSpamMessages] = useState<any[]>([]);
  useEffect(() => {
    if (filter === 'spam') {
      apiFetch<{ messages: any[] }>('/api/spam').then((r) => setSpamMessages(r.messages || [])).catch(() => setSpamMessages([]));
    }
  }, [filter]);
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [startingChat, setStartingChat] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [dismissedScamBannerId, setDismissedScamBannerId] = useState<string | null>(null);
  const [lockedChatIds, setLockedChatIds] = useState<string[]>(() => getLockedChatIds(currentUser?.id || ''));
  const [unlockTargetChatId, setUnlockTargetChatId] = useState<string | null>(null);
  const [unlockChatPin, setUnlockChatPin] = useState('');
  const [unlockChatError, setUnlockChatError] = useState<string | null>(null);
  const [hasMoreMsgs, setHasMoreMsgs] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [msgSearch, setMsgSearch] = useState('');
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [msgSearchResults, setMsgSearchResults] = useState<MessageRecord[]>([]);
  const [msgSearchLoading, setMsgSearchLoading] = useState(false);
  const [msgSearchError, setMsgSearchError] = useState<string | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [readingMessageId, setReadingMessageId] = useState<string | null>(null);
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ message: MessageRecord; scope: 'me' | 'everyone' } | null>(null);
  const [deleteChoiceMsg, setDeleteChoiceMsg] = useState<MessageRecord | null>(null);
  const [chatNotifyOpen, setChatNotifyOpen] = useState(false);
  const [chatMediaFilter, setChatMediaFilter] = useState('all');
  const [chatNotifySettings, setChatNotifySettings] = useState<{ messages: boolean; mentions: boolean; calls: boolean; mute: string }>({ messages: true, mentions: true, calls: true, mute: 'off' });
  const [reportTarget, setReportTarget] = useState<{ targetType: 'user' | 'message' | 'conversation' | 'group'; targetId: string; label: string } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [threadConfirm, setThreadConfirm] = useState<'clear' | 'delete' | null>(null);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const draftsStorageKey = `mp_drafts_${currentUser.id}`;
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(draftsStorageKey) : null;
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [replyTo, setReplyTo] = useState<MessageRecord | null>(null);
  const [editingMsg, setEditingMsg] = useState<MessageRecord | null>(null);
  const [historyMsg, setHistoryMsg] = useState<MessageRecord | null>(null);
  const [forwardMsg, setForwardMsg] = useState<MessageRecord | null>(null);
  const [forwardTargets, setForwardTargets] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [forwardSelectionOpen, setForwardSelectionOpen] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [showBroadcastLists, setShowBroadcastLists] = useState(false);
  const [showNewBroadcastList, setShowNewBroadcastList] = useState(false);
  const [broadcastListName, setBroadcastListName] = useState('');
  const [selectedBroadcastContacts, setSelectedBroadcastContacts] = useState<string[]>([]);
  const [showNewBroadcast, setShowNewBroadcast] = useState(false);
  const [broadcastSelectedListId, setBroadcastSelectedListId] = useState<string | null>(null);
  const [broadcastMessageText, setBroadcastMessageText] = useState('');
  const [broadcastProgress, setBroadcastProgress] = useState<{ sent: number; total: number } | null>(null);
  const [broadcastFailed, setBroadcastFailed] = useState<string[]>([]);
  const [showShareContact, setShowShareContact] = useState(false);
  const [shareContactSearch, setShareContactSearch] = useState('');
  const [shareContactSelected, setShareContactSelected] = useState<ContactRecord | null>(null);
  const [contactSheetMsg, setContactSheetMsg] = useState<MessageRecord | null>(null);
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
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [e2eeBundle, setE2eeBundle] = useState<E2eeKeyBundle | null>(null);
  const [myE2eeDevices, setMyE2eeDevices] = useState<E2eeDevicePublic[]>([]);
  const [peerE2eeDevices, setPeerE2eeDevices] = useState<E2eeDevicePublic[]>([]);
  const [e2eePeerWarning, setE2eePeerWarning] = useState<string | null>(null);
  const [e2eeFingerprint, setE2eeFingerprint] = useState<string | null>(null);
  const [e2eeVerified, setE2eeVerified] = useState(false);
  const [e2eeSetupError, setE2eeSetupError] = useState<string | null>(null);
  const [decryptedPayloads, setDecryptedPayloads] = useState<Record<string, E2eePayload>>({});
  const [decryptErrors, setDecryptErrors] = useState<Record<string, string>>({});
  const [decryptedAttachments, setDecryptedAttachments] = useState<Record<string, { url: string; filename: string; mime_type: string }>>({});
  const [attachmentBusyId, setAttachmentBusyId] = useState<string | null>(null);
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
    original_size_bytes?: number;
    e2ee?: E2eeAttachmentDescriptor;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pendingVoiceFile, setPendingVoiceFile] = useState<File | null>(null);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [micPermission, setMicPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [voicePlaybackSpeed, setVoicePlaybackSpeed] = useState(1);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voiceTranscripts, setVoiceTranscripts] = useState<Record<string, string>>({});
  const [voiceDurations, setVoiceDurations] = useState<Record<string, number>>({});
  const [voiceWaveform, setVoiceWaveform] = useState<number[]>(Array.from({ length: 20 }, () => 4));
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const voiceCancelledRef = useRef(false);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceAnalyserRef = useRef<AnalyserNode | null>(null);
  const voiceAnimFrameRef = useRef<number | null>(null);
  const offlineQueueKey = `mp_offline_queue_${currentUser.id}`;
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedMessage[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(offlineQueueKey) : null;
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed
            .filter((item) => item && typeof item.conversationId === 'string' && typeof item.body === 'string')
            .map((item) => normalizeOfflineQueuedMessage(item))
        : [];
    } catch {
      return [];
    }
  });
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() => !isBrowserOnline());
  const [groupMembers, setGroupMembers] = useState<Array<{ id: string; display_name: string; username: string | null; role: string }>>([]);
  const [selectedNewMembers, setSelectedNewMembers] = useState<string[]>([]);
  const [addingMembers, setAddingMembers] = useState(false);
  const [linkConfirmUrl, setLinkConfirmUrl] = useState<string | null>(null);
  const [linkPreviews, setLinkPreviews] = useState<Record<string, { domain: string; title: string | null }>>({});
  const [activeEmojiMsgId, setActiveEmojiMsgId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const flushOfflineQueueRef = useRef<() => Promise<void>>(async () => {});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const lastUploadedAttachmentRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastFocusNonceRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );
  const e2eeDeviceReady = Boolean(
    e2eeBundle && myE2eeDevices.some((d) => d.device_id === e2eeBundle.device.deviceId)
  );
  const e2eeFullyActive = Boolean(
    activeConv?.type === 'direct' && activeConv.peer_user_id && e2eeDeviceReady && peerE2eeDevices.length > 0
  );

  const draftText = activeConversationId ? drafts[activeConversationId] ?? '' : '';
  const setDraftText = (val: string) => {
    if (!activeConversationId) return;
    setDrafts((prev) => ({ ...prev, [activeConversationId]: val }));
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const next = capDrafts(
          Object.fromEntries(Object.entries(drafts).map(([k, v]) => [k, trimDraft(v)]))
        );
        window.localStorage.setItem(draftsStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [drafts, draftsStorageKey]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== draftsStorageKey || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed && typeof parsed === 'object') setDrafts(parsed as Record<string, string>);
      } catch {
        // ignore malformed storage
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [draftsStorageKey]);

  useEffect(() => {
    apiFetch<{ drafts: Array<{ conversation_id: string; body: string }> }>('/api/drafts').then((res) => {
      const next: Record<string, string> = { ...drafts };
      (res.drafts || []).forEach((d) => { next[d.conversation_id] = d.body; });
      setDrafts(next);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeConversationId) return;
    const timer = window.setTimeout(() => {
      apiFetch(`/api/drafts/${activeConversationId}`, { method: 'PUT', body: JSON.stringify({ body: drafts[activeConversationId] ?? '' }) }).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [drafts, activeConversationId]);

  const showActionNotice = (text: string) => {
    setActionNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setActionNotice(null), 2600);
  };

  const stopSpeaking = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
    setReadingMessageId(null);
    speechUtteranceRef.current = null;
  };

  const speakText = (text: string, messageId?: string | null) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showActionNotice(t('This phone cannot speak this language.'));
      return;
    }
    const voices = window.speechSynthesis.getVoices();
    const ttsVoices = voices.map((v) => ({ lang: v.lang, name: v.name, voiceURI: v.voiceURI, localService: v.localService, default: v.default }));
    const readLang = (localStorage.getItem('mp_read_aloud_lang') as 'ss' | 'en') || 'ss';
    const readSpeed = Number(localStorage.getItem('mp_read_aloud_speed') || '1');
    const hasSiswati = ttsVoices.some((v) => String(v.lang || '').toLowerCase().startsWith('ss'));
    if (readLang === 'ss' && !hasSiswati) {
      showActionNotice(t('siSwati voice is not on this phone. Install it in Android settings.'));
    }
    const voice = pickVoiceForLanguage(readLang, ttsVoices);
    if (!voice) {
      showActionNotice(t('This phone cannot speak this language.'));
      return;
    }
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    const utterance = new SpeechSynthesisUtterance(cleaned);
    const v = voices.find((vv) => vv.voiceURI === voice.voiceURI);
    if (v) utterance.voice = v;
    utterance.lang = voice.lang;
    utterance.rate = readSpeed;
    utterance.onend = () => {
      setIsSpeaking(false);
      setReadingMessageId(null);
      speechUtteranceRef.current = null;
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setReadingMessageId(null);
      speechUtteranceRef.current = null;
    };
    speechUtteranceRef.current = utterance;
    setReadingMessageId(messageId || null);
    setIsSpeaking(true);
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setReadingMessageId(null);
      speechUtteranceRef.current = null;
      showActionNotice(t('This phone cannot speak this language.'));
    }
  };

  const readAloudChat = () => {
    const incoming = messages
      .filter((m) => m.sender_id !== currentUser.id)
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const text = incoming.map((m) => messageText(m)).filter(Boolean).join('. ');
    speakText(text);
  };

  const messageText = (m: MessageRecord): string => {
    const payload = decryptedPayloads[m.id];
    if (payload) return payload.text || (payload.attachment ? payload.attachment.filename : '');
    if (isE2eeBody(m.body)) return '';
    return decryptedMap[m.id] ?? m.body;
  };

  const fetchMessages = async (convId: string, focusId?: string | null) => {
    setLoadingMsgs(true);
    try {
      const focusQuery = focusId ? `&focus=${encodeURIComponent(focusId)}` : '';
      const res = await apiFetch<{ messages: MessageRecord[]; hasMore?: boolean }>(`/api/conversations/${convId}/messages?limit=40${focusQuery}`);
      setMessages(res.messages);
      setHasMoreMsgs(Boolean(res.hasMore));
      writeCachedJson(messageCacheKey(currentUser.id, convId), res.messages);
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setLoadingMsgs(false);
    }
  };

  const jumpToMessage = async (messageId: string) => {
    if (!activeConversationId) return;
    setShowMsgSearch(false);
    setMsgSearch('');
    setMsgSearchResults([]);
    setHighlightedMessageId(messageId);
    await fetchMessages(activeConversationId, messageId);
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
      setHighlightedMessageId(null);
      return;
    }
    setAiSmartReplies([]);
    setAiThreadSummary(null);
    const cachedMessages = readCachedJson<MessageRecord[]>(messageCacheKey(currentUser.id, activeConversationId));
    if (cachedMessages && cachedMessages.length > 0) setMessages(cachedMessages);
    if (focusMessageId && focusNonce && focusNonce !== lastFocusNonceRef.current) {
      lastFocusNonceRef.current = focusNonce;
      setHighlightedMessageId(focusMessageId);
      void fetchMessages(activeConversationId, focusMessageId);
    } else {
      setHighlightedMessageId(null);
      void fetchMessages(activeConversationId);
    }
  }, [activeConversationId, focusMessageId, focusNonce]);

  useEffect(() => {
    if (!activeConversationId || wsLastEventTs === 0 || highlightedMessageId) return;
    void fetchMessages(activeConversationId);
  }, [wsLastEventTs]);

  useEffect(() => {
    setLockedChatIds(getLockedChatIds(currentUser?.id || ''));
  }, [currentUser?.id]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) onSelectConversation(null);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [onSelectConversation]);

  useEffect(() => {
    if (!highlightedMessageId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`msg-${highlightedMessageId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [highlightedMessageId, messages.length]);

  useEffect(() => {
    if (!showMsgSearch || !activeConversationId) {
      setMsgSearchResults([]);
      setMsgSearchError(null);
      setMsgSearchLoading(false);
      return;
    }
    const q = msgSearch.trim();
    if (!q) {
      setMsgSearchResults([]);
      setMsgSearchError(null);
      setMsgSearchLoading(false);
      return;
    }
    let cancelled = false;
    setMsgSearchLoading(true);
    setMsgSearchError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiFetch<{ messages: MessageRecord[] }>(
          `/api/conversations/${activeConversationId}/messages/search?q=${encodeURIComponent(q)}`
        );
        if (!cancelled) setMsgSearchResults(res.messages);
      } catch (err) {
        if (!cancelled) setMsgSearchError((err as Error).message);
      } finally {
        if (!cancelled) setMsgSearchLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [msgSearch, showMsgSearch, activeConversationId]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const bundle = await ensureLocalKeyBundle(window.localStorage, currentUser.id);
        await apiFetch('/api/e2ee/keys', {
          method: 'POST',
          body: JSON.stringify(publicDeviceRecord(currentUser.id, bundle)),
        });
        const mine = await apiFetch<{ devices: E2eeDevicePublic[] }>('/api/e2ee/me/devices');
        if (cancelled) return;
        setE2eeBundle(bundle);
        setMyE2eeDevices(mine.devices);
        setE2eeSetupError(null);
      } catch (err) {
        if (!cancelled) {
          setE2eeSetupError((err as Error).message || t('Encryption keys could not be set up on this device.'));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser.id]);

  useEffect(() => {
    const peerId = activeConv?.type === 'direct' ? activeConv.peer_user_id : null;
    if (!peerId || !e2eeBundle) {
      setPeerE2eeDevices([]);
      setE2eePeerWarning(null);
      setE2eeFingerprint(null);
      setE2eeVerified(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [mineRes, peerRes] = await Promise.all([
          apiFetch<{ devices: E2eeDevicePublic[] }>('/api/e2ee/me/devices'),
          apiFetch<{ devices: E2eeDevicePublic[] }>(`/api/e2ee/users/${encodeURIComponent(peerId)}/devices`),
        ]);
        if (cancelled) return;
        setMyE2eeDevices(mineRes.devices);
        setPeerE2eeDevices(peerRes.devices);

        const snapKey = peerSnapshotKey(currentUser.id, peerId);
        let previous: PeerKeySnapshot | null = null;
        try {
          const raw = window.localStorage.getItem(snapKey);
          previous = raw ? (JSON.parse(raw) as PeerKeySnapshot) : null;
        } catch {
          previous = null;
        }
        const change = detectPeerKeyChange(previous, peerRes.devices);
        if (!previous) {
          try {
            window.localStorage.setItem(snapKey, JSON.stringify(snapshotPeerDevices(peerRes.devices)));
          } catch {
            // Storage can be blocked; keys still work for this session.
          }
          setE2eePeerWarning(null);
        } else if (change.warning) {
          setE2eePeerWarning(describePeerKeyChange(change, activeConv?.title || t('this contact')));
        } else {
          setE2eePeerWarning(null);
        }

        const identityKeys = [
          ...mineRes.devices.map((d) => d.identity_public_key),
          ...peerRes.devices.map((d) => d.identity_public_key),
        ];
        const fingerprint = await computeE2eeSafetyNumber(identityKeys);
        if (cancelled) return;
        setE2eeFingerprint(fingerprint || null);
        setE2eeVerified(isSafetyNumberVerified(window.localStorage, currentUser.id, peerId, fingerprint));
      } catch (err) {
        if (cancelled) return;
        setPeerE2eeDevices([]);
        setE2eeSetupError((err as Error).message || t('Could not load encryption keys.'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeConv?.id, activeConv?.type, activeConv?.peer_user_id, activeConv?.title, currentUser.id, e2eeBundle]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const nextPayloads: Record<string, E2eePayload> = {};
      const nextErrors: Record<string, string> = {};
      const legacy: Record<string, string> = {};
      for (const m of messages) {
        if (isE2eeBody(m.body)) {
          if (!e2eeBundle) {
            nextErrors[m.id] = t('No local encryption key is loaded on this device.');
            continue;
          }
          try {
            nextPayloads[m.id] = await decryptE2eeV1({
              body: m.body,
              bundle: e2eeBundle,
              conversationId: m.conversation_id,
            });
          } catch (err) {
            nextErrors[m.id] = t('Cannot read this message on this phone.');
          }
        } else if (m.body.startsWith('[E2EE:AES-GCM:v1]') && activeConv?.peer_public_key) {
          try {
            legacy[m.id] = await decryptE2eeMessage(m.body, currentUser.public_key, activeConv.peer_public_key);
          } catch {
            legacy[m.id] = t('[Legacy encrypted envelope — unable to verify key]');
          }
        }
      }
      if (cancelled) return;
      setDecryptedPayloads(nextPayloads);
      setDecryptErrors(nextErrors);
      if (Object.keys(legacy).length > 0) setDecryptedMap((prev) => ({ ...prev, ...legacy }));
    })();
    return () => {
      cancelled = true;
    };
  }, [messages, e2eeBundle, activeConv?.peer_public_key, currentUser.public_key]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!recording || recordingPaused) return;
    const t = window.setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording, recordingPaused]);

  // Persist queued messages and flush them when the connection returns.
  useEffect(() => {
    try {
      window.localStorage.setItem(offlineQueueKey, JSON.stringify(offlineQueue));
    } catch {
      // Storage can be full or blocked; the in-memory queue still works.
    }
  }, [offlineQueue, offlineQueueKey]);

  useEffect(() => {
    const update = () => setIsOffline(!isBrowserOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const flushOfflineQueue = async () => {
    if (typeof navigator === 'undefined' || !navigator.onLine || offlineQueue.length === 0) return;
    const items = sortOfflineQueue(offlineQueue);
    setOfflineQueue([]);
    let failedCount = 0;
    for (const item of items) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setOfflineQueue((q) => enqueueOfflineMessage(q, item));
        failedCount += 1;
        continue;
      }
      setOfflineQueue((q) => markOfflineMessageAttempt(q, getClientId(item)));
      try {
        await apiFetch(`/api/conversations/${item.conversationId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body: item.body, reply_to_id: item.replyToId || item.reply_to_id || null, client_id: getClientId(item) }),
        });
        setOfflineQueue((q) => removeOfflineMessage(q, getClientId(item)));
      } catch (err) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setOfflineQueue((q) => enqueueOfflineMessage(q, item));
          failedCount += 1;
          continue;
        }
        failedCount += 1;
        setOfflineQueue((q) => markOfflineMessageFailed(q, getClientId(item), (err as Error).message));
      }
    }
    if (failedCount === 0) {
      setErrorBanner(null);
    } else {
      setErrorBanner(t('{count} queued message(s) could not be sent yet. Tap "Send queued" to try again.', { count: failedCount }));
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
    if (typeof navigator !== 'undefined' && navigator.onLine && wsLastEventTs) {
      void flushOfflineQueueRef.current();
    }
  }, [wsLastEventTs]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      stopSpeaking();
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

  const applyFormat = (kind: string) => {
    const input = composerInputRef.current;
    const value = draftText;
    let start = input?.selectionStart ?? value.length;
    let end = input?.selectionEnd ?? value.length;
    if (start === end) {
      start = 0;
      end = value.length;
    }
    const selected = value.slice(start, end);
    let replacement = selected;
    if (kind === 'bold') replacement = `*${selected || ''}*`;
    else if (kind === 'italic') replacement = `_${selected || ''}_`;
    else if (kind === 'underline') replacement = `__${selected || ''}__`;
    else if (kind === 'strike') replacement = `~${selected || ''}~`;
    else if (kind === 'mono') replacement = '```' + (selected || '') + '```';
    else if (kind === 'bullet') {
      const lines = (selected || '').split('\n');
      replacement = lines.map((line) => (line.trim() ? `- ${line}` : line)).join('\n');
      if (!selected.trim()) replacement = '- ';
    } else if (kind === 'number') {
      const lines = (selected || '').split('\n');
      replacement = lines.map((line, i) => (line.trim() ? `${i + 1}. ${line}` : line)).join('\n');
      if (!selected.trim()) replacement = '1. ';
    }
    const next = value.slice(0, start) + replacement + value.slice(end);
    handleDraftChange(next);
    window.requestAnimationFrame(() => {
      const el = composerInputRef.current;
      if (el) {
        const pos = start + replacement.length;
        el.focus();
        try { el.setSelectionRange(pos, pos); } catch { /* ignore */ }
      }
    });
  };

  useEffect(() => {
    const urls = Array.from(new Set(messages.flatMap((m) => extractUrls(m.body || ''))));
    urls.forEach((url) => {
      if (linkPreviews[url]) return;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      fetch(`/api/links/preview?url=${encodeURIComponent(url)}`, { signal: controller.signal, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setLinkPreviews((prev) => ({ ...prev, [url]: data }));
        })
        .catch(() => {
          let domain = '';
          try { domain = new URL(url).hostname; } catch { domain = url; }
          setLinkPreviews((prev) => ({ ...prev, [url]: { domain, title: null } }));
        })
        .finally(() => window.clearTimeout(timer));
    });
  }, [messages]);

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

  const displayedMessages = useMemo<Array<MessageRecord & { pending_offline?: boolean; offline_status?: string }>>(() => {
    if (!activeConversationId) return messages;
    const queued = sortOfflineQueue(offlineQueue)
      .filter((item) => item.conversationId === activeConversationId)
      .map((item) => ({
        id: getClientId(item),
        conversation_id: item.conversationId,
        sender_id: currentUser.id,
        sender_name: currentUser.display_name || 'You',
        sender_avatar: null,
        body: item.body,
        msg_type: 'text' as const,
        reply_to_id: item.replyToId || item.reply_to_id || null,
        forwarded_from_id: null,
        attachment_id: null,
        attachment: null,
        metadata: {},
        edited_at: null,
        edit_history: [],
        deleted_for_everyone: false,
        scheduled_for: null,
        expires_at: null,
        view_once: false,
        receipt_status: 'sent',
        reactions: [],
        is_pinned: false,
        is_starred: false,
        created_at: item.createdAt,
        pending_offline: true,
        offline_status: item.status || 'queued',
      })) as Array<MessageRecord & { pending_offline?: boolean; offline_status?: string }>;
    if (queued.length === 0) return messages;
    return [...messages, ...queued].sort((a, b) => {
      const aTime = new Date(a.created_at).getTime();
      const bTime = new Date(b.created_at).getTime();
      if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) return aTime - bTime;
      return String(a.id).localeCompare(String(b.id));
    });
  }, [messages, offlineQueue, activeConversationId, currentUser.id]);

  const filteredMessages = useMemo(() => {
    if (chatMediaFilter === 'all' || !activeConv) return displayedMessages;
    return filterMessages(displayedMessages as any, chatMediaFilter) as any;
  }, [displayedMessages, chatMediaFilter, activeConv]);

  // Scam shield: soft warning for the newest incoming message only.
  const newestIncomingMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const newestIncomingIsMine = newestIncomingMsg ? newestIncomingMsg.sender_id === currentUser.id : true;
  const newestIncomingText = newestIncomingMsg
    ? isE2eeBody(newestIncomingMsg.body)
      ? (decryptedPayloads[newestIncomingMsg.id]?.text || '')
      : (decryptedMap[newestIncomingMsg.id] ?? newestIncomingMsg.body)
    : '';
  const scamResult =
    newestIncomingMsg && !newestIncomingIsMine && newestIncomingText
      ? analyzeScamRisk(newestIncomingText)
      : { risk: 'none' as const, riskLevel: 'none' as const, level: 'none' as const, signals: [] as string[], signalKeys: [] as string[], keys: [] as string[], hasRisk: false };
  const showScamBanner =
    !!newestIncomingMsg &&
    !newestIncomingIsMine &&
    scamResult.hasRisk &&
    dismissedScamBannerId !== newestIncomingMsg.id;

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

  const sendMessage = async (e?: React.FormEvent, attachmentOverride?: any) => {
    e?.preventDefault();
    const pa = attachmentOverride || pendingAttachment;
    if (!activeConversationId) return;
    if (editingMsg) {
      if (!draftText.trim()) return;
      if (isE2eeBody(editingMsg.body) || decryptedPayloads[editingMsg.id]) {
        setErrorBanner(t('Encrypted messages cannot be edited. Send a new encrypted message instead.'));
        return;
      }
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

    if (!draftText.trim() && !pa) return;

    if (!navigator.onLine) {
      let queuedBody = draftText.trim();
      if (activeConv?.type === 'direct' && e2eeBundle && (peerE2eeDevices.length > 0 || pendingAttachment?.e2ee)) {
        if (peerE2eeDevices.length === 0) {
          setErrorBanner(t('Offline: the other side has no encryption key yet. Try again when you are online.'));
          return;
        }
        try {
          const recipients = [...myE2eeDevices, ...peerE2eeDevices];
          const encrypted = await encryptE2eeV1({
            payload: { text: draftText.trim(), sent_at: new Date().toISOString() },
            conversationId: activeConversationId,
            sender: e2eeBundle,
            senderUserId: currentUser.id,
            recipients,
          });
          queuedBody = encrypted.body;
        } catch {
          setErrorBanner(t('Offline: could not encrypt this message. Try again when you are online.'));
          return;
        }
      }
      const clientId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `queued-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setOfflineQueue((q) =>
        enqueueOfflineMessage(q, {
          id: clientId,
          clientId,
          client_id: clientId,
          conversationId: activeConversationId,
          body: queuedBody,
          replyToId: replyTo?.id || null,
          reply_to_id: replyTo?.id || null,
          createdAt: new Date().toISOString(),
          status: 'queued',
        })
      );
      setDraftText('');
      setReplyTo(null);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      onSendTyping(activeConversationId, false);
      setErrorBanner(t('Offline: message queued. It will send automatically when you are back online.'));
      return;
    }

    const msgType = pa
      ? pa.mime_type.startsWith('image/')
        ? 'image'
        : pa.mime_type.startsWith('video/')
          ? 'video'
          : pa.mime_type.startsWith('audio/')
            ? 'audio'
            : 'file'
      : 'text';

    try {
      let bodyToSend = draftText.trim();
      let metadata: Record<string, unknown> = {};
      let canEncryptNow = false;
      let recipients: E2eeDevicePublic[] = [...myE2eeDevices, ...peerE2eeDevices];

      if (activeConv?.type === 'direct' && activeConv.peer_user_id && e2eeBundle) {
        try {
          const [mineRes, peerRes] = await Promise.all([
            apiFetch<{ devices: E2eeDevicePublic[] }>('/api/e2ee/me/devices'),
            apiFetch<{ devices: E2eeDevicePublic[] }>(`/api/e2ee/users/${encodeURIComponent(activeConv.peer_user_id)}/devices`),
          ]);
          setMyE2eeDevices(mineRes.devices);
          setPeerE2eeDevices(peerRes.devices);
          canEncryptNow =
            mineRes.devices.some((d) => d.device_id === e2eeBundle.device.deviceId) && peerRes.devices.length > 0;
          if (canEncryptNow) recipients = [...mineRes.devices, ...peerRes.devices];
        } catch {
          canEncryptNow = false;
        }
      }

      if (pa?.e2ee && !canEncryptNow) {
        setErrorBanner(t('This attachment is encrypted, but the other side has no encryption key right now. Ask them to open the app, then send it again.'));
        return;
      }

      if (canEncryptNow && e2eeBundle) {
        const payload: E2eePayload = {
          text: draftText.trim(),
          ...(pa?.e2ee ? { attachment: pa.e2ee } : {}),
          sent_at: new Date().toISOString(),
        };
        const encrypted = await encryptE2eeV1({
          payload,
          conversationId: activeConversationId,
          sender: e2eeBundle,
          senderUserId: currentUser.id,
          recipients,
        });
        bodyToSend = encrypted.body;
        metadata = { e2ee: 'v1', e2ee_alg: E2EE_ALGORITHM };
      }

      await apiFetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: bodyToSend,
          msg_type: msgType,
          reply_to_id: replyTo?.id || null,
          attachment_id: pa?.id || null,
          metadata,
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

  const handleFileUpload = async (file: File, forceViewOnce?: boolean, sendAsFile = false) => {
    if (file.size > 10 * 1024 * 1024) {
      setErrorBanner(t('File is too large. Maximum size is 10 MB.'));
      return;
    }
    setUploading(true);
    setErrorBanner(null);
    const useViewOnce = forceViewOnce ?? viewOnceUpload;
    let uploadFile = file;
    let originalSize = file.size;
    if (!sendAsFile && file.type.startsWith('image/') && file.type !== 'image/gif') {
      const dataSaverEnabled =
        typeof window !== 'undefined' && window.localStorage.getItem(`mp_data_saver_${currentUser.id}`) === '1';
      const compressed = await compressImageFile(file, {
        maxLongEdge: dataSaverEnabled ? 1280 : 1600,
        quality: imageQualityForDataSaver(dataSaverEnabled, 0.8),
      });
      if (compressed) {
        uploadFile = new File([compressed.blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
        originalSize = compressed.originalSize;
        addSessionSavedBytes(`mp_data_saved_${currentUser.id}`, compressed.savedBytes);
      }
    }
    try {
      let encryptNow = false;
      if (activeConv?.type === 'direct' && activeConv.peer_user_id && e2eeBundle) {
        try {
          const [mineRes, peerRes] = await Promise.all([
            apiFetch<{ devices: E2eeDevicePublic[] }>('/api/e2ee/me/devices'),
            apiFetch<{ devices: E2eeDevicePublic[] }>(`/api/e2ee/users/${encodeURIComponent(activeConv.peer_user_id)}/devices`),
          ]);
          setMyE2eeDevices(mineRes.devices);
          setPeerE2eeDevices(peerRes.devices);
          encryptNow =
            mineRes.devices.some((d) => d.device_id === e2eeBundle.device.deviceId) && peerRes.devices.length > 0;
        } catch {
          encryptNow = false;
        }
      }

      if (encryptNow && e2eeBundle) {
        const plainBytes = new Uint8Array(await uploadFile.arrayBuffer());
        const encryptedFile = await encryptAttachmentBytes(plainBytes);
        const res = await apiFetch<{
          attachment: { id: string; filename: string; mime_type: string; size_bytes: number; download_url: string };
        }>('/api/attachments/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: `enc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.enc`,
            mimeType: 'application/octet-stream',
            base64Data: encryptedFile.ciphertextBase64,
            viewOnce: false,
          }),
        });
        const kind: E2eeAttachmentDescriptor['kind'] = file.type.startsWith('image/')
          ? 'image'
          : file.type.startsWith('video/')
            ? 'video'
            : file.type.startsWith('audio/')
              ? 'audio'
              : 'file';
        const descriptor: E2eeAttachmentDescriptor = {
          attachment_id: res.attachment.id,
          key: encryptedFile.keyBase64,
          nonce: encryptedFile.nonceBase64,
          filename: file.name,
          mime_type: file.type || 'application/octet-stream',
          size_bytes: uploadFile.size,
          kind,
        };
        setViewOnceUpload(false);
        const uploadedEnc = {
          ...res.attachment,
          filename: file.name,
          mime_type: file.type || 'application/octet-stream',
          size_bytes: uploadFile.size,
          original_size_bytes: originalSize !== uploadFile.size ? originalSize : undefined,
          e2ee: descriptor,
        };
        setPendingAttachment(uploadedEnc);
        lastUploadedAttachmentRef.current = uploadedEnc;
        return;
      }

      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(t('Failed to read file')));
        reader.readAsDataURL(uploadFile);
      });
      const res = await apiFetch<{
        attachment: { id: string; filename: string; mime_type: string; size_bytes: number; download_url: string };
      }>('/api/attachments/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: uploadFile.name,
          mimeType: uploadFile.type || 'application/octet-stream',
          base64Data,
          viewOnce: useViewOnce,
        }),
      });
      setViewOnceUpload(useViewOnce);
      const uploadedPlain = { ...res.attachment, original_size_bytes: originalSize !== uploadFile.size ? originalSize : undefined };
      setPendingAttachment(uploadedPlain);
      lastUploadedAttachmentRef.current = uploadedPlain;
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const confirmSafetyNumber = () => {
    const peerId = activeConv?.type === 'direct' ? activeConv.peer_user_id : null;
    if (!peerId || !e2eeFingerprint) return;
    markSafetyNumberVerified(window.localStorage, currentUser.id, peerId, e2eeFingerprint);
    try {
      window.localStorage.setItem(
        peerSnapshotKey(currentUser.id, peerId),
        JSON.stringify(snapshotPeerDevices(peerE2eeDevices))
      );
    } catch {
      // Verification is still held in React state for this session.
    }
    setE2eeVerified(true);
    setE2eePeerWarning(null);
  };

  const decryptMessageAttachment = async (m: MessageRecord, payload: E2eePayload) => {
    const descriptor = payload.attachment;
    if (!descriptor || !m.attachment) return;
    setAttachmentBusyId(m.id);
    setErrorBanner(null);
    try {
      const response = await fetch(m.attachment.download_url);
      if (!response.ok) throw new Error(t('Could not download the encrypted attachment.'));
      const cipherBytes = new Uint8Array(await response.arrayBuffer());
      const plainBytes = await decryptAttachmentBytes(
        bytesToBase64(cipherBytes),
        descriptor.key,
        descriptor.nonce
      );
      const blob = new Blob([plainBytes.slice().buffer], { type: descriptor.mime_type });
      const url = URL.createObjectURL(blob);
      setDecryptedAttachments((prev) => ({
        ...prev,
        [m.id]: { url, filename: descriptor.filename, mime_type: descriptor.mime_type },
      }));
    } catch (err) {
      setErrorBanner(t('Cannot open this file on this phone.'));
    } finally {
      setAttachmentBusyId(null);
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
    if (e2eeFullyActive) {
      setErrorBanner(t('AI tools are not available in encrypted 1:1 chats because they would send plaintext to a third-party AI service.'));
      return;
    }
    const contextLines = messages.slice(-12).map((m) => `${m.sender_name}: ${messageText(m)}`);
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

  const requestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      stream.getTracks().forEach((tr) => tr.stop());
      setMicPermission('granted');
      setErrorBanner(null);
      return true;
    } catch {
      setMicPermission('denied');
      setErrorBanner(t('Microphone permission denied'));
      return false;
    }
  };

  const startVoiceRecordingNow = async () => {
    if (micPermission === 'denied') {
      setErrorBanner(t('Microphone permission denied'));
      return;
    }
    if (micPermission === 'unknown') {
      const ok = await requestMicPermission();
      if (!ok) return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      voiceStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      const mr = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
      audioChunksRef.current = [];
      voiceCancelledRef.current = false;
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        voiceStreamRef.current = null;
        if (voiceAnimFrameRef.current) cancelAnimationFrame(voiceAnimFrameRef.current);
        voiceAnalyserRef.current = null;
        if (voiceCancelledRef.current) {
          audioChunksRef.current = [];
          setRecording(false);
          setRecordingPaused(false);
          setRecordingSec(0);
          return;
        }
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const file = new File([blob], `voice_${Date.now()}.webm`, { type: mimeType });
        if (shouldWarnVoiceSize(file.size)) {
          const ok = window.confirm(t('Voice message is {size}. Send anyway?', { size: voiceSizeLabel(file.size) }));
          if (!ok) {
            setRecording(false);
            setRecordingPaused(false);
            setRecordingSec(0);
            return;
          }
        }
        setPendingVoiceFile(file);
        setRecording(false);
        setRecordingPaused(false);
        setRecordingSec(0);
      };
      // waveform analyser
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        voiceAnalyserRef.current = analyser;
        const data = new Uint8Array(analyser.frequencyBinCount);
        const draw = () => {
          if (!voiceAnalyserRef.current) return;
          voiceAnalyserRef.current.getByteFrequencyData(data);
          const bars = buildWaveform(data);
          setVoiceWaveform(bars);
          voiceAnimFrameRef.current = requestAnimationFrame(draw);
        };
        draw();
      } catch {
        // Waveform is optional; recording still works.
      }
      mediaRecorderRef.current = mr;
      mr.start(100);
      setRecording(true);
      setRecordingPaused(false);
      setRecordingSec(0);
    } catch {
      setMicPermission('denied');
      setErrorBanner(t('Microphone unavailable in this browser environment.'));
    }
  };

  const pauseVoiceRecordingNow = () => {
    if (mediaRecorderRef.current && recording && !recordingPaused) {
      try { mediaRecorderRef.current.pause(); } catch { /* ignore */ }
      setRecordingPaused(true);
    }
  };

  const resumeVoiceRecordingNow = () => {
    if (mediaRecorderRef.current && recording && recordingPaused) {
      try { mediaRecorderRef.current.resume(); } catch { /* ignore */ }
      setRecordingPaused(false);
    }
  };

  const stopVoiceRecordingNow = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
    }
  };

  const transcribeVoiceMessage = async (m: MessageRecord) => {
    const url = m.attachment?.download_url;
    if (!url) return;
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = String(reader.result || '');
        try {
          const out = await apiFetch<{ text: string; model?: string }>('/api/ai/transcribe', { method: 'POST', body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' }) });
          setVoiceTranscripts((prev) => ({ ...prev, [m.id]: out.text || t('No transcript') }));
        } catch (err) {
          setVoiceTranscripts((prev) => ({ ...prev, [m.id]: (err as Error).message }));
        }
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      setVoiceTranscripts((prev) => ({ ...prev, [m.id]: (err as Error).message }));
    }
  };

  const cancelVoiceRecordingNow = () => {
    voiceCancelledRef.current = true;
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
    } else {
      setRecording(false);
      setRecordingPaused(false);
      setRecordingSec(0);
    }
  };

  const handleMicPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    void startVoiceRecordingNow();
  };

  const handleMicPointerUp = (e: React.PointerEvent) => {
    e.preventDefault();
    if (recording) {
      // slide up to cancel
      if (e.movementY < -40) cancelVoiceRecordingNow();
      else stopVoiceRecordingNow();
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
    setThreadConfirm(null);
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

  const confirmDeleteMessage = async () => {
    if (!deleteTarget) return;
    const { message, scope } = deleteTarget;
    try {
      await apiFetch(`/api/messages/${message.id}${scope === 'me' ? '?scope=me' : ''}`, { method: 'DELETE' });
      setDeleteTarget(null);
      if (activeConversationId) await fetchMessages(activeConversationId, highlightedMessageId);
      await onRefreshConversations();
      showActionNotice(scope === 'me' ? t('Message deleted for you.') : t('Message deleted for everyone.'));
    } catch (err) {
      setErrorBanner((err as Error).message);
      setDeleteTarget(null);
    }
  };

  const submitReport = async () => {
    if (!reportTarget) return;
    if (reportReason.trim().length < 3) {
      setReportError(t('Tell us what happened (at least 3 characters).'));
      return;
    }
    setReportBusy(true);
    setReportError(null);
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          target_type: reportTarget.targetType,
          target_id: reportTarget.targetId,
          reason: reportReason.trim(),
        }),
      });
      setReportTarget(null);
      setReportReason('');
      showActionNotice(t('Report sent to moderators.'));
    } catch (err) {
      setReportError((err as Error).message);
    } finally {
      setReportBusy(false);
    }
  };

  const toggleBlockPeer = async () => {
    if (!activeConv?.peer_user_id) return;
    try {
      const res = await apiFetch<{ blocked: boolean }>(`/api/users/${activeConv.peer_user_id}/block`, {
        method: 'POST',
        body: JSON.stringify({ blocked: !activeConv.peer_blocked }),
      });
      await onRefreshConversations();
      setShowSafetyModal(false);
      setThreadConfirm(null);
      showActionNotice(res.blocked ? t('User blocked. Messages are paused.') : t('User unblocked.'));
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const clearConversationMessages = async () => {
    if (!activeConv) return;
    try {
      await apiFetch(`/api/conversations/${activeConv.id}/clear`, { method: 'POST' });
      setShowSafetyModal(false);
      setThreadConfirm(null);
      await onRefreshConversations();
      await fetchMessages(activeConv.id);
      showActionNotice(t('All messages cleared from your view.'));
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const deleteConversation = async () => {
    if (!activeConv) return;
    try {
      await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'DELETE' });
      setShowSafetyModal(false);
      setThreadConfirm(null);
      onSelectConversation(null);
      await onRefreshConversations();
      showActionNotice(t('Chat deleted from your list.'));
    } catch (err) {
      setErrorBanner((err as Error).message);
    }
  };

  const createPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId || !pollQuestion.trim()) return;
    if (e2eeFullyActive) {
      setErrorBanner(t('Polls are not encrypted yet. They are not available in a fully encrypted 1:1 chat.'));
      setShowPollModal(false);
      return;
    }
    const opts = pollOptions.filter((o) => o.trim()).map((label, idx) => ({ id: `opt_${idx}`, label: label.trim(), votes: [] }));
    if (opts.length < 2) {
      setErrorBanner(t('Provide at least two poll options.'));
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

  const sendContactCard = async (contact: ContactRecord) => {
    if (!activeConversationId) return;
    const card = {
      name: contact.local_alias || contact.display_name || '',
      phone: contact.phone_e164,
      photo: contact.avatar_url,
      userId: contact.contact_user_id,
    };
    try {
      let bodyToSend = buildContactCardBody(card);
      let metadata: Record<string, unknown> = { contact: true };
      let canEncryptNow = false;
      let recipients: E2eeDevicePublic[] = [...myE2eeDevices, ...peerE2eeDevices];
      if (activeConv?.type === 'direct' && activeConv.peer_user_id && e2eeBundle) {
        try {
          const [mineRes, peerRes] = await Promise.all([
            apiFetch<{ devices: E2eeDevicePublic[] }>('/api/e2ee/me/devices'),
            apiFetch<{ devices: E2eeDevicePublic[] }>(`/api/e2ee/users/${encodeURIComponent(activeConv.peer_user_id)}/devices`),
          ]);
          setMyE2eeDevices(mineRes.devices);
          setPeerE2eeDevices(peerRes.devices);
          canEncryptNow =
            mineRes.devices.some((d) => d.device_id === e2eeBundle.device.deviceId) && peerRes.devices.length > 0;
          if (canEncryptNow) recipients = [...mineRes.devices, ...peerRes.devices];
        } catch {
          canEncryptNow = false;
        }
      }
      if (canEncryptNow && e2eeBundle) {
        const payload: E2eePayload = {
          text: bodyToSend,
          sent_at: new Date().toISOString(),
        };
        const encrypted = await encryptE2eeV1({
          payload,
          conversationId: activeConversationId,
          sender: e2eeBundle,
          senderUserId: currentUser.id,
          recipients,
        });
        bodyToSend = encrypted.body;
        metadata = { e2ee: 'v1', e2ee_alg: E2EE_ALGORITHM, contact: true };
      }
      await apiFetch(`/api/conversations/${activeConversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: bodyToSend,
          msg_type: 'contact',
          metadata,
        }),
      });
      setShowShareContact(false);
      setShareContactSelected(null);
      setShareContactSearch('');
      await fetchMessages(activeConversationId);
      await onRefreshConversations();
      showActionNotice?.(t('Contact shared'));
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
      if (seg.type === 'bullet')
        return (
          <div key={i} className="flex gap-1.5">
            <span aria-hidden="true">•</span>
            <span>{seg.value}</span>
          </div>
        );
      if (seg.type === 'number')
        return (
          <div key={i} className="flex gap-1.5">
            <span className="tabular-nums">{seg.marker || '1'}.</span>
            <span>{seg.value}</span>
          </div>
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


  return (
    <div className="flex-1 flex h-full min-h-0 overflow-hidden bg-[var(--bg)]">
      {/* Conversations List Pane */}
      <section
        aria-label={t("Conversation List")}
        className={`${
          activeConversationId ? 'hidden md:flex' : 'flex'
        } w-full md:w-[340px] lg:w-[384px] flex-col border-r border-line surface min-h-0`}
      >
        <div className="px-4 pt-4 pb-2 space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-[26px] leading-tight font-bold tracking-tight">{t("Messages")}</h1>
              <p className="text-xs text-ink-3 mt-0.5">
                {conversations.reduce((s, c) => s + c.unread_count, 0) > 0
                  ? t('{count} unread message(s)', { count: conversations.reduce((s, c) => s + c.unread_count, 0) })
                  : t('Stay close to your people')
                }
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewChat(true)}
              aria-label={t("Start a new chat")}
              className="btn btn-primary min-h-[42px] px-4 rounded-full text-[13px] shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t("New chat")}</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label={t("Search conversations")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('chats.search')}
              className="input min-h-[44px] pl-10 pr-9 rounded-full surface-2 border-transparent text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label={t("Clear search")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ink-3"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none -mx-1 px-1">
            {(['all', 'unread', 'groups', 'today', 'muted', 'archived', 'spam'] as const).map((tab) => (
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
          {filter === 'spam' ? (
            <div className="space-y-2 p-2">
              {spamMessages.map((m) => (
                <div key={m.id} className="card p-3 text-xs space-y-2">
                  <div>{m.body}</div>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-secondary text-xs" onClick={async () => { await apiFetch(`/api/spam/${m.id}/restore`, { method: 'POST' }); setSpamMessages((p) => p.filter((x) => x.id !== m.id)); }}>{t('Not spam')}</button>
                    <button type="button" className="btn btn-danger text-xs" onClick={async () => { await apiFetch(`/api/spam/${m.id}`, { method: 'DELETE' }); setSpamMessages((p) => p.filter((x) => x.id !== m.id)); }}>{t('Delete')}</button>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center text-center px-6 py-8 animate-fade">
              <div className="w-16 h-16 rounded-2xl surface-2 accent-text flex items-center justify-center mb-3">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="font-display text-base font-bold">
                {searchTerm.trim() ? t('empty.noResults') : filter !== 'all' ? t('empty.noResults') : t('empty.noChats')}
              </h3>
              <p className="text-sm text-ink-3 mt-1 max-w-[240px]">
                {searchTerm.trim()
                  ? t('Try another name or word from a message.')
                  : filter !== 'all'
                    ? t('Pick another filter above to see your chats.')
                    : t('Start a private chat with someone you know, or create a group for your people.')}
              </p>
              {filter === 'all' && !searchTerm.trim() && (
                <div className="flex flex-col gap-2 mt-4 w-full max-w-[220px]">
                  <button type="button" onClick={() => setShowNewChat(true)} className="btn btn-primary w-full">
                    <Plus className="w-4 h-4" /> New chat
                  </button>
                  {onOpenContacts && (
                    <button type="button" onClick={onOpenContacts} className="btn btn-secondary w-full">
                      <Users className="w-4 h-4" /> {t('Open contacts')}
                    </button>
                  )}
                  <button type="button" onClick={async () => {
                    const res = await apiFetch<{ groups: Array<{ id: string; title: string }> }>('/api/groups/public');
                    const g = res.groups?.[0];
                    if (g) { await apiFetch(`/api/groups/${g.id}/join`, { method: 'POST' }); window.location.reload(); }
                  }} className="btn btn-secondary w-full">
                    {t('Join group')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              const timeStr = listTime(conv.last_message_at, lang);
              const typingName = typingMap[conv.id];
              const locked = lockedChatIds.includes(conv.id);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    if (lockedChatIds.includes(conv.id)) {
                      setUnlockTargetChatId(conv.id);
                      setUnlockChatPin('');
                      setUnlockChatError(null);
                      return;
                    }
                    onSelectConversation(conv.id);
                  }}
                  className={`w-full min-h-[72px] px-2.5 py-2.5 rounded-2xl text-left flex items-center gap-3 transition-colors ${
                    isSelected
                      ? 'bg-[color-mix(in_srgb,var(--accent-color)_10%,transparent)]'
                      : 'hover:bg-[var(--surface-2)] active:bg-[var(--surface-2)]'
                  }`}
                >
                  <div className={`avatar avatar-md ${conv.type === 'group' && !conv.avatar_url ? 'avatar-group' : ''}`}>
                    {locked ? (
                      <Lock className="w-5 h-5" />
                    ) : conv.avatar_url ? (
                      <img src={conv.avatar_url} alt={conv.title} referrerPolicy="no-referrer" />
                    ) : conv.type === 'group' ? (
                      <Users className="w-5 h-5" />
                    ) : (
                      initialsOf(conv.title)
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-semibold text-[15px] truncate ${conv.unread_count > 0 ? 'text-ink' : 'text-ink'}`}>{locked ? t('Locked chat') : conv.title}</span>
                      <span className={`text-[11px] tabular-nums shrink-0 ${conv.unread_count > 0 ? 'accent-text font-semibold' : 'text-ink-3'}`}>{timeStr}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className={`text-[13px] truncate ${typingName ? 'accent-text font-medium' : conv.unread_count > 0 ? 'text-ink-2' : 'text-ink-3'}`}>
                        {locked ? (
                          t('Locked chat')
                        ) : typingName ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="typing-dots"><span /><span /><span /></span>
                            {typingName} {t('chats.typing')}
                          </span>
                        ) : drafts[conv.id]?.trim() ? (
                          <span className="italic">{t('Draft:')} {drafts[conv.id]}</span>
                        ) : conv.last_message_encrypted ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3 shrink-0" /> {conv.last_message_body || t('Encrypted message')}
                          </span>
                        ) : (
                          conv.last_message_body || (conv.last_message_type ? `[${conv.last_message_type}]` : t('chats.noMessages'))
                        )}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {conv.pinned && <Pin className="w-3.5 h-3.5 text-ink-3" />}
                        {conv.muted && <VolumeX className="w-3.5 h-3.5 text-ink-3" />}
                        {!locked && conv.unread_count > 0 && (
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
        aria-label={t("Active Conversation")}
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
            <h2 className="font-display text-xl font-bold">{t("Your messages, in one place")}</h2>
            <p className="text-sm text-ink-2 max-w-xs mt-2 leading-relaxed">
              {t('Pick a chat on the left to read it here. Or start a new chat with a contact.')}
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
            <header className="thread-header px-2 sm:px-4 py-2 border-b border-line surface flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  aria-label={t("Back to conversations")}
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
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0 bg-amber-500/10 px-1.5 py-0.5 rounded-full">{t("24h")}</span>
                    )}
                    {activeConv.peer_blocked && (
                      <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 shrink-0 bg-red-500/10 px-1.5 py-0.5 rounded-full">{t("Blocked")}</span>
                    )}
                    {activeConv.type === 'direct' ? (
                      <button
                        type="button"
                        onClick={() => setShowSafetyModal(true)}
                        className={`text-[10px] font-semibold shrink-0 px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 ${
                          e2eeFullyActive
                            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10'
                            : 'text-amber-700 dark:text-amber-300 bg-amber-500/10'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        {e2eeFullyActive ? (e2eeVerified ? t('Encrypted · Verified') : t("Encrypted")) : t('Not encrypted yet')}
                      </button>
                    ) : (
                      <span
                        title={t("Group chats are not end-to-end encrypted yet")}
                        className="text-[10px] font-semibold shrink-0 px-1.5 py-0.5 rounded-full text-ink-3 bg-[var(--surface-2)]"
                      >
                        Not encrypted
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-ink-3 truncate leading-tight mt-0.5">
                    {typingMap[activeConv.id] ? (
                      <span className="accent-text font-medium inline-flex items-center gap-1.5">
                        <span className="typing-dots"><span /><span /><span /></span>
                        {t('typing…')}
                      </span>
                    ) : activeConv.type === 'direct' ? (
                      peerOnline
                        ? t("Online")
                        : activeConv.peer_last_seen_at
                          ? t('Last seen {time}', { time: lastSeenLabel(activeConv.peer_last_seen_at, lang) })
                          : t("Offline")
                    ) : (
                      t('{count} members', { count: activeConv.member_count || 1 })
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {activeConv.type === 'group' && (
                  <button
                    type="button"
                    onClick={() => { if (window.confirm(t('Leave this group?'))) apiFetch(`/api/groups/${activeConv.id}/leave`, { method: 'POST' }).then(() => window.location.reload()); }}
                    className="icon-btn"
                    title={t('Leave group')}
                  >
                    <X className="w-[18px] h-[18px]" />
                  </button>
                )}
                {activeConv.peer_user_id && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(activeConv.peer_user_id!, activeConv.title, 'voice', activeConv.id)}
                      aria-label={t("Start voice call")}
                      className="icon-btn"
                    >
                      <Phone className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(activeConv.peer_user_id!, activeConv.title, 'video', activeConv.id)}
                      aria-label={t("Start video call")}
                      className="icon-btn"
                    >
                      <Video className="w-[18px] h-[18px]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={readAloudChat}
                  aria-label={t("Read aloud")}
                  className="icon-btn"
                  title={t("Read aloud")}
                >
                  <Volume2 className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowMsgSearch((s) => !s)}
                  aria-label={t("Search in conversation")}
                  className="icon-btn"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
                {activeConv && (
                  <button
                    type="button"
                    onClick={() => {
                      const uid = currentUser?.id || '';
                      if (lockedChatIds.includes(activeConv.id)) {
                        unlockChat(uid, activeConv.id);
                        setLockedChatIds(getLockedChatIds(uid));
                      } else {
                        lockChat(uid, activeConv.id);
                        setLockedChatIds(getLockedChatIds(uid));
                      }
                    }}
                    aria-label={lockedChatIds.includes(activeConv.id) ? t('Unlock chat') : t('Lock chat')}
                    className="icon-btn"
                    title={lockedChatIds.includes(activeConv.id) ? t('Unlock chat') : t('Lock chat')}
                  >
                    <Lock className="w-[18px] h-[18px]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  aria-label={t('Import chat from WhatsApp')}
                  className="icon-btn"
                  title={t('Import chat from WhatsApp')}
                >
                  <Download className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => void openThreadOptions()}
                  aria-label={t("Chat options")}
                  className="icon-btn"
                >
                  <MoreVertical className="w-[18px] h-[18px]" />
                </button>
              </div>
            </header>

            {activeConv.type === 'direct' && e2eePeerWarning && (
              <div
                role="alert"
                className="px-3 py-2 border-b border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-100 flex items-start justify-between gap-3 shrink-0"
              >
                <span className="min-w-0 break-words inline-flex items-start gap-1.5">
                  <Flag className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{e2eePeerWarning}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSafetyModal(true)}
                  className="underline font-semibold shrink-0"
                >
                  {t('Check safety number')}
                </button>
              </div>
            )}
            {activeConv.type === 'direct' && e2eeBundle && !e2eeFullyActive && (
              <div className="px-3 py-1.5 border-b border-line surface-2 text-[11px] text-ink-3 shrink-0">
                {e2eeSetupError
                  ? `Encryption setup problem: ${e2eeSetupError}`
                  : `Encryption is not active yet. ${activeConv.title} must open Messenger Pro on a device with encryption keys. Messages you send now are not encrypted.`}
              </div>
            )}


            {showMsgSearch && (
              <div className="border-b border-line shrink-0">
                <div className="px-3 py-2 surface-2 flex items-center gap-2">
                  <Search className="w-4 h-4 text-ink-3" />
                  <input
                    type="search"
                    autoFocus
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    placeholder={t('chats.searchMessages')}
                    aria-label={t("Search messages in this conversation")}
                    className="flex-1 bg-transparent text-sm focus:outline-none min-h-[36px]"
                  />
                  <button type="button" onClick={() => { setMsgSearch(''); setShowMsgSearch(false); }} aria-label={t("Close message search")} className="icon-btn min-h-[34px] min-w-[34px]">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {msgSearch.trim() && (
                  <div className="surface max-h-52 overflow-y-auto thin-scroll px-2 py-2 space-y-1">
                    {msgSearchLoading ? (
                      <p className="text-xs text-ink-3 px-2 py-2">{t("Searching messages\u2026")}</p>
                    ) : msgSearchError ? (
                      <p className="text-xs text-red-600 px-2 py-2">{msgSearchError}</p>
                    ) : msgSearchResults.length === 0 ? (
                      <p className="text-xs text-ink-3 px-2 py-2">{t("No messages found in this chat.")}</p>
                    ) : (
                      msgSearchResults.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => void jumpToMessage(r.id)}
                          className="w-full text-left p-2 rounded-xl hover:bg-[var(--surface-2)] active:bg-[var(--surface-2)]"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-3">
                            <span className="font-semibold text-ink-2 truncate">{r.sender_name}</span>
                            <span className="shrink-0 tabular-nums">{listTime(r.created_at, lang)}</span>
                          </div>
                          <div className="text-xs text-ink-2 truncate">{r.body}</div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {isOffline && (
              <div role="status" className="px-3 py-2 surface-2 border-b border-line text-xs text-amber-800 dark:text-amber-200 shrink-0">
                {t('No internet, showing saved messages.')}
              </div>
            )}
            {errorBanner && (
              <div role="alert" className="px-3 py-2 surface-2 border-b border-line text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3 shrink-0">
                <span className="min-w-0 break-words">{errorBanner}</span>
                <button type="button" onClick={() => setErrorBanner(null)} aria-label={t("Dismiss alert")} className="p-1.5 shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {actionNotice && (
              <div role="status" className="px-3 py-2 border-b border-line text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 shrink-0">
                {actionNotice}
              </div>
            )}

            {showScamBanner && (
              <div
                role="alert"
                className="mx-3 sm:mx-6 mt-2 mb-1 px-3 py-2.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100 text-xs shrink-0 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold">{t('scam.title')}</div>
                  <div className="mt-1">{t('This looks like a scam. Do not send money or your PIN.')}</div>
                  <ul className="mt-1 space-y-0.5 list-disc list-inside">
                    <li>{t('scam.tip1')}</li>
                    <li>{t('scam.tip2')}</li>
                    <li>{t('scam.tip3')}</li>
                  </ul>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          const key = newestIncomingMsg?.sender_id || 'unknown';
                          const list = JSON.parse(localStorage.getItem('mp_reported_numbers') || '[]');
                          if (!list.includes(key)) list.push(key);
                          localStorage.setItem('mp_reported_numbers', JSON.stringify(list));
                        } catch { /* ignore */ }
                        setDismissedScamBannerId(newestIncomingMsg ? newestIncomingMsg.id : null);
                      }}
                      className="px-2 py-1 rounded-lg border border-amber-400 text-xs font-semibold"
                    >
                      {t('Report this number')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedScamBannerId(newestIncomingMsg ? newestIncomingMsg.id : null)}
                      className="px-2 py-1 rounded-lg border border-amber-400 text-xs font-semibold"
                    >
                      {t('I am sure, continue')}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedScamBannerId(newestIncomingMsg ? newestIncomingMsg.id : null)}
                  aria-label={t('Dismiss alert')}
                  className="p-1 shrink-0"
                >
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
                    {loadingOlder ? t('Loading older messages…') : t('Load older messages')}
                  </button>
                </div>
              )}
              {activeConv.type === 'group' && (
                <div className="flex gap-2 flex-wrap px-2 py-1">
                  {['all', 'photos', 'files', 'links', 'voice'].map((f) => (
                    <button key={f} type="button" onClick={() => setChatMediaFilter(f)} className={`chip text-xs ${chatMediaFilter === f ? 'chip-active' : ''}`}>{t(f)}</button>
                  ))}
                </div>
              )}
              {loadingMsgs && messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-sm text-ink-3 gap-2 py-10">
                  <span className="w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
                  {t('Loading messages…')}
                </div>
              ) : displayedMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-10 px-4">
                  <div className="w-16 h-16 rounded-2xl surface border border-line accent-text flex items-center justify-center mb-4 shadow-sm">
                    <MessageSquare className="w-7 h-7" />
                  </div>
                  <h3 className="font-display text-base font-bold">{t("Say hello")}</h3>
                  <p className="text-sm text-ink-3 mt-1 max-w-[250px]">
                    {activeConv.type === 'group' ? t('No messages in this group yet. Start the conversation.') : `Send your first message to ${activeConv.title}.`}
                  </p>
                </div>
              ) : (
                filteredMessages.map((m: any, idx: number) => {
                  const isMine = m.sender_id === currentUser.id;
                  const poll = m.metadata?.poll as
                    | { question: string; closed: boolean; options: Array<{ id: string; label: string; votes: string[] }> }
                    | undefined;
                  const isEncrypted = isE2eeBody(m.body);
                  const decryptedPayload = decryptedPayloads[m.id];
                  const decryptError = decryptErrors[m.id];
                  const decryptedAttachment = decryptedAttachments[m.id];
                  const displayBody = isEncrypted
                    ? decryptedPayload
                      ? decryptedPayload.text
                      : ''
                    : decryptedMap[m.id] ?? m.body;
                  const showDay = idx === 0 || !sameDay(new Date(displayedMessages[idx - 1].created_at), new Date(m.created_at));

                  return (
                    <React.Fragment key={m.id}>
                      {showDay && <div className="day-sep select-none">{dayLabel(m.created_at)}</div>}
                    <div
                      id={`msg-${m.id}`}
                      className={`bubble-row flex flex-col rounded-2xl ${isMine ? 'items-end' : 'items-start'} ${
                        isHighlightedMessage(m.id, highlightedMessageId) ? 'ring-2 ring-[var(--accent-color)] ring-offset-2 ring-offset-transparent bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] px-1 py-1' : ''
                      }`}
                    >
                      {selectMode && (
                        <input
                          type="checkbox"
                          checked={selectedMessageIds.includes(m.id)}
                          onChange={() => setSelectedMessageIds((prev) => prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id])}
                          className="w-5 h-5 mr-2"
                        />
                      )}
                      <div className={`max-w-[86%] sm:max-w-[72%] min-w-0`}>
                        <div className={`flex items-center gap-1.5 mb-0.5 px-1 text-[11px] text-ink-3 ${isMine ? 'justify-end' : 'justify-start'}`}>
                          {!isMine && <span className="font-semibold text-ink-2 truncate max-w-[140px]">{m.sender_name}</span>}
                          {m.forwarded_from_id && <span className="italic">{t("Forwarded")}</span>}
                          <span className="tabular-nums">
                            {formatTime(new Date(m.created_at))}
                          </span>
                          {m.edited_at && (
                            <button
                              type="button"
                              onClick={() => setHistoryMsg(m)}
                              className="underline hover:text-[var(--accent-color)] inline-flex items-center gap-0.5"
                            >
                              <History className="w-3 h-3" /> {t('Edited')}
                            </button>
                          )}
                          {m.pending_offline && (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <Clock className="w-3 h-3" />
                              {m.offline_status === 'not_sent' || m.offline_status === 'not-sent' || m.offline_status === 'failed'
                                ? t('Not sent')
                                                                 : t('Waiting for internet')}
                            </span>
                          )}
                          {m.pending_offline && (m.offline_status === 'not_sent' || m.offline_status === 'not-sent' || m.offline_status === 'failed') && (
                            <>
                              <button type="button" onClick={() => { setOfflineQueue((q) => retryOfflineMessage(q, m.id)); void flushOfflineQueueRef.current(); }} className="underline hover:text-[var(--accent-color)]">
                                {t('Retry')}
                              </button>
                              <button type="button" onClick={() => setOfflineQueue((q) => removeOfflineMessage(q, m.id))} className="underline hover:text-red-500">
                                {t('Delete')}
                              </button>
                            </>
                          )}
                          {isEncrypted ? (
                            <span title={t("End-to-end encrypted on the sender device")} className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <Lock className="w-3 h-3" /> Encrypted
                            </span>
                          ) : activeConv.type === 'direct' ? (
                            <span title={t("This message is not end-to-end encrypted")} className="inline-flex items-center gap-0.5">
                              Not encrypted
                            </span>
                          ) : null}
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

                          {!isEncrypted && (m.view_once ? (
                            isMine ? (
                              <div className="mb-2 px-3 py-2 rounded-xl border border-white/25 bg-white/10 text-xs font-semibold inline-flex items-center gap-2 text-white">
                                <EyeOff className="w-4 h-4 shrink-0" />
                                <span>
                                  {m.view_once_opened_at
                                    ? t('View-Once Media Opened')
                                    : t('View-Once Media Sent ({name})', { name: m.attachment?.filename || 'media' })}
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
                                <span>{t('Tap to View Once ({filename})', { filename: m.attachment.filename })}</span>
                              </button>
                            ) : (
                              <div className="mb-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 inline-flex items-center gap-2">
                                <EyeOff className="w-4 h-4" />
                                <span>{t("View-Once Media Expired")}</span>
                              </div>
                            )
                          ) : m.attachment ? (
                            <div className="mb-2">
                              {m.attachment.mime_type.startsWith('image/') ? (
                                <a
                                  href={m.attachment.download_url}
                                  download={m.attachment.filename}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={t('Save image')}
                                >
                                  <img
                                    src={m.attachment.download_url}
                                    alt={m.attachment.filename}
                                    referrerPolicy="no-referrer"
                                    loading="lazy"
                                    className="rounded-xl max-h-72 w-auto max-w-full object-cover -mx-1.5 -mt-1.5 mb-1 sm:-mx-0 sm:mt-0"
                                  />
                                </a>
                              ) : m.attachment.mime_type.startsWith('video/') ? (
                                <div className="mb-1 relative">
                                  <video
                                    src={m.attachment.download_url}
                                    poster={(m.attachment as { poster_url?: string }).poster_url}
                                    controls
                                    playsInline
                                    preload="metadata"
                                    className="rounded-xl max-h-72 w-auto max-w-full bg-black"
                                  />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      const video = e.currentTarget.previousElementSibling as HTMLVideoElement | null;
                                      if (!video) return;
                                      if (document.fullscreenElement) void document.exitFullscreen();
                                      else void video.requestFullscreen?.();
                                    }}
                                    className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/60 text-white text-xs"
                                  >
                                    {t('Full screen')}
                                  </button>
                                </div>
                              ) : m.attachment.mime_type.startsWith('audio/') && isVoiceMessage(m) ? (
                                <div className="mb-2 rounded-2xl border border-line bg-[var(--surface-2)] p-2">
                                  <audio
                                    ref={(el) => { audioRefs.current[m.id] = el; }}
                                    src={m.attachment.download_url}
                                    preload="metadata"
                                    onEnded={() => setPlayingVoiceId((id) => (id === m.id ? null : id))}
                                    onLoadedMetadata={(e) => {
                                      const el = e.currentTarget;
                                      el.playbackRate = voicePlaybackSpeed;
                                      setVoiceDurations((prev) => ({ ...prev, [m.id]: el.duration || 0 }));
                                    }}
                                    onTimeUpdate={(e) => {
                                      // keep duration fresh
                                      const el = e.currentTarget;
                                      if (el.duration && !voiceDurations[m.id]) setVoiceDurations((prev) => ({ ...prev, [m.id]: el.duration }));
                                    }}
                                    className="hidden"
                                  />
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const el = audioRefs.current[m.id];
                                        if (!el) return;
                                        Object.values(audioRefs.current).forEach((a) => {
                                          if (a && a !== el) a.pause();
                                        });
                                        if (el.paused) {
                                          el.playbackRate = voicePlaybackSpeed;
                                          el.play().catch(() => {});
                                          setPlayingVoiceId(m.id);
                                        } else {
                                          el.pause();
                                          setPlayingVoiceId((id) => (id === m.id ? null : id));
                                        }
                                      }}
                                      aria-label={playingVoiceId === m.id ? t('Pause voice message') : t('Play voice message')}
                                      className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center"
                                    >
                                      {playingVoiceId === m.id ? '❚❚' : '▶'}
                                    </button>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-end gap-0.5 h-8">
                                        {Array.from({ length: 24 }, (_, i) => (
                                          <span key={i} className="w-1 rounded bg-[var(--accent)]/70" style={{ height: `${8 + ((m.id.charCodeAt(i % m.id.length) || 0) % 24)}px` }} />
                                        ))}
                                      </div>
                                      <div className="text-[10px] text-ink-3 mt-1">{formatVoiceDuration(voiceDurations[m.id] || 0)}</div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = voicePlaybackSpeed === 1 ? 1.5 : voicePlaybackSpeed === 1.5 ? 2 : 1;
                                        setVoicePlaybackSpeed(next);
                                        const el = audioRefs.current[m.id];
                                        if (el) el.playbackRate = next;
                                      }}
                                      className="text-[10px] px-2 py-1 rounded border border-line"
                                    >
                                      {voicePlaybackSpeed}x
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void transcribeVoiceMessage(m)}
                                      className="text-[10px] px-2 py-1 rounded border border-line"
                                    >
                                      {t('Transcribe')}
                                    </button>
                                    {shouldShowTranscriptionButton(isSpeechRecognitionSupported(window)) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                                          if (!SR) return;
                                          const rec = new SR();
                                          rec.lang = 'en-US';
                                          rec.onresult = async (ev: any) => {
                                            const text = Array.from(ev.results).map((r: any) => r[0].transcript).join(' ');
                                            try {
                                              const res = await apiFetch<{ text: string }>('/api/ai/transcribe', { method: 'POST', body: JSON.stringify({ text }) });
                                              setVoiceTranscripts((prev) => ({ ...prev, [m.id]: res.text || text }));
                                            } catch {
                                              setVoiceTranscripts((prev) => ({ ...prev, [m.id]: text }));
                                            }
                                          };
                                          rec.start();
                                        }}
                                        className="text-[10px] px-2 py-1 rounded border border-line"
                                      >
                                        {t('Text')}
                                      </button>
                                    )}
                                  </div>
                                  {voiceTranscripts[m.id] && (
                                    <p className="mt-2 text-xs text-ink">{voiceTranscripts[m.id]}</p>
                                  )}
                                </div>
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
                                    <span className={`block text-[10px] ${isMine ? 'text-white/70' : 'text-ink-3'}`}>{t("Tap to download")}</span>
                                  </span>
                                  <Download className="w-4 h-4 shrink-0 opacity-70" />
                                </a>
                              )}
                            </div>
                          ) : null)}

                          {isEncrypted ? (
                            decryptedPayload ? (
                              <div className="space-y-2">
                                {decryptedPayload.text ? (
                                  <div className="whitespace-pre-wrap break-words">{renderMessageBody(decryptedPayload.text)}</div>
                                ) : null}
                                {decryptedPayload.attachment && m.attachment ? (
                                  decryptedAttachment ? (
                                    decryptedAttachment.mime_type.startsWith('image/') ? (
                                      <a href={decryptedAttachment.url} target="_blank" rel="noreferrer" className="block">
                                        <img src={decryptedAttachment.url} alt={decryptedAttachment.filename} className="rounded-xl max-h-72 w-auto max-w-full object-cover" />
                                      </a>
                                    ) : decryptedAttachment.mime_type.startsWith('audio/') ? (
                                      <audio controls preload="metadata" src={decryptedAttachment.url} className="max-w-full h-10" />
                                    ) : (
                                      <a
                                        href={decryptedAttachment.url}
                                        download={decryptedAttachment.filename}
                                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                          isMine ? 'bg-white/12 border-white/20 text-white hover:bg-white/20' : 'surface-2 border-line text-ink hover:bg-[var(--surface-3)]'
                                        }`}
                                      >
                                        <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isMine ? 'bg-white/15' : 'surface border border-line accent-text'}`}>
                                          <FileText className="w-4 h-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                          <span className="block truncate text-xs font-semibold">{decryptedAttachment.filename}</span>
                                          <span className={`block text-[10px] ${isMine ? 'text-white/70' : 'text-ink-3'}`}>{t("Decrypted on this device \u00b7 tap to open")}</span>
                                        </span>
                                        <Download className="w-4 h-4 shrink-0 opacity-70" />
                                      </a>
                                    )
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => void decryptMessageAttachment(m, decryptedPayload)}
                                      disabled={attachmentBusyId === m.id}
                                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors text-left ${
                                        isMine ? 'bg-white/12 border-white/20 text-white hover:bg-white/20' : 'surface-2 border-line text-ink hover:bg-[var(--surface-3)]'
                                      }`}
                                    >
                                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isMine ? 'bg-white/15' : 'surface border border-line accent-text'}`}>
                                        <Lock className="w-4 h-4" />
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate text-xs font-semibold">
                                          {attachmentBusyId === m.id
                                            ? t('Decrypting attachment…')
                                            : decryptedPayload.attachment.kind === 'image'
                                              ? t('Tap to decrypt photo')
                                              : `Tap to decrypt file: ${decryptedPayload.attachment.filename}`}
                                        </span>
                                        <span className={`block text-[10px] ${isMine ? 'text-white/70' : 'text-ink-3'}`}>
                                          {decryptedPayload.attachment.filename} · {Math.max(1, Math.round(decryptedPayload.attachment.size_bytes / 1024))} KB · encrypted before upload
                                        </span>
                                      </span>
                                      <Download className="w-4 h-4 shrink-0 opacity-70" />
                                    </button>
                                  )
                                ) : null}
                              </div>
                            ) : decryptError ? (
                              <div
                                role="alert"
                                className={`text-xs px-3 py-2 rounded-xl border ${
                                  isMine
                                    ? 'border-white/30 bg-white/10 text-white'
                                    : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                                }`}
                              >
                                Could not decrypt this message: {decryptError}
                              </div>
                            ) : (
                              <div className={`text-xs italic ${isMine ? 'text-white/80' : 'text-ink-3'}`}>{t("Decrypting encrypted message\u2026")}</div>
                            )
                          ) : m.msg_type === 'contact' ? (
                            <button
                              type="button"
                              onClick={() => setContactSheetMsg(m)}
                              className="text-left w-full"
                            >
                              {(() => {
                                const card = parseContactCard(isEncrypted ? (decryptedPayload?.text ?? '') : displayBody);
                                return (
                                  <div className="flex items-center gap-3 min-w-[220px]">
                                    {card?.photo ? (
                                      <img src={card.photo} alt={card.name} className="w-10 h-10 rounded-full object-cover" />
                                    ) : (
                                      <div className="w-10 h-10 rounded-full surface-2 flex items-center justify-center">
                                        <Contact2 className="w-5 h-5" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="font-semibold truncate">{card?.name || t('Contact card')}</div>
                                      <div className="text-xs text-ink-3 truncate">{card?.phone}</div>
                                    </div>
                                  </div>
                                );
                              })()}
                            </button>
                          ) : poll ? (
                            <div className="space-y-2 min-w-[240px]">
                              <div className="font-semibold">{poll.question}</div>
                              {isMine && !poll.closed && (
                                <button type="button" onClick={async () => { await apiFetch(`/api/polls/${m.id}/close`, { method: 'POST' }); fetchMessages(activeConv.id); }} className="btn btn-soft text-xs">{t('Close poll')}</button>
                              )}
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
                            <>
                              <div className="whitespace-pre-wrap break-words">{renderMessageBody(displayBody)}</div>
                              {m.metadata?.imported && (
                                <div className="mt-1 text-[10px] opacity-70 inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" /> {t('Imported')}
                                </div>
                              )}
                            </>
                          )}

                          {extractUrls(displayBody || '').length > 0 && (
                            <button
                              type="button"
                              onClick={() => setLinkConfirmUrl(extractUrls(displayBody || '')[0])}
                              className={`mt-1 block w-full text-left rounded-lg border p-2 transition-colors ${
                                isMine ? 'bg-white/10 border-white/20 text-white hover:bg-white/15' : 'surface-2 border-line text-ink hover:bg-[var(--surface-3)]'
                              }`}
                            >
                              <div className="text-xs font-semibold truncate">
                                {linkPreviews[extractUrls(displayBody || '')[0]]?.domain ||
                                  (() => { try { return new URL(extractUrls(displayBody || '')[0]).hostname; } catch { return extractUrls(displayBody || '')[0]; } })()}
                              </div>
                              {linkPreviews[extractUrls(displayBody || '')[0]]?.title && (
                                <div className="text-xs opacity-80 truncate">
                                  {linkPreviews[extractUrls(displayBody || '')[0]]?.title}
                                </div>
                              )}
                            </button>
                          )}

                          {isMine && !m.deleted_for_everyone && (
                            <div className="flex items-center justify-end gap-1 mt-0.5 text-[10px] text-white/75">
                              {m.receipt_status === 'read' ? (
                                <CheckCheck className="w-3.5 h-3.5" aria-label={t("Read")} />
                              ) : m.receipt_status === 'delivered' ? (
                                <CheckCheck className="w-3.5 h-3.5 opacity-70" aria-label={t("Delivered")} />
                              ) : (
                                <Check className="w-3.5 h-3.5 opacity-70" aria-label={t("Sent")} />
                              )}
                              <span className="capitalize">{m.receipt_status}</span>
                            </div>
                          )}
                        </div>

                        {/* Reactions + Message Action Row */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {m.reactions.map((r: any) => (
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
                                aria-label={t("React to message")}
                                onClick={() => setActiveEmojiMsgId(activeEmojiMsgId === m.id ? null : m.id)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Smile className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Reply to message")}
                                onClick={() => setReplyTo(m)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <CornerUpLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Describe photo')}
                                onClick={() => apiFetch('/api/ai/vision', { method: 'POST', body: JSON.stringify({ text: m.body }) }).then((r: any) => showActionNotice(r.description || t('Done'))).catch((e: any) => showActionNotice(e?.message || t('Could not describe image')))}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Summarise attachment')}
                                onClick={() => apiFetch('/api/ai/task', { method: 'POST', body: JSON.stringify({ mode: 'summarize', input: m.body || m.file_name || '' }) }).then(() => showActionNotice(t('Summarised'))).catch(() => {})}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Make reminder')}
                                onClick={() => apiFetch('/api/reminders', { method: 'POST', body: JSON.stringify({ text: m.body, dueAt: new Date(Date.now() + 3600000).toISOString() }) }).then(() => showActionNotice(t('Reminder created'))).catch(() => {})}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Mark spam')}
                                onClick={() => apiFetch(`/api/messages/${m.id}/spam`, { method: 'POST' }).then(() => showActionNotice(t('Marked as spam'))).catch(() => {})}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={m.is_starred ? t('Unstar message') : t('Star message')}
                                onClick={async () => {
                                  try {
                                    await apiFetch(`/api/messages/${m.id}/star`, {
                                      method: 'POST',
                                      body: JSON.stringify({ starred: !m.is_starred }),
                                    });
                                    await fetchMessages(activeConv.id, highlightedMessageId);
                                    showActionNotice(m.is_starred ? t('Star removed.') : t('Message starred.'));
                                  } catch (err) {
                                    setErrorBanner((err as Error).message);
                                  }
                                }}
                                className={`w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] ${
                                  m.is_starred ? 'text-amber-500' : 'text-ink-3'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${m.is_starred ? 'fill-current' : ''}`} />
                              </button>
                              {isMine && (
                                <select
                                  aria-label={t('Remind me later')}
                                  onChange={async (e) => {
                                    const v = e.target.value;
                                    if (!v) return;
                                    const now = Date.now();
                                    const when = v === '1h' ? new Date(now + 3600000).toISOString()
                                      : v === '3h' ? new Date(now + 10800000).toISOString()
                                      : new Date(now + 86400000).toISOString();
                                    await apiFetch('/api/reminders', { method: 'POST', body: JSON.stringify({ target_type: 'message', target_id: m.id, remind_at: when, note: m.body }) });
                                    showActionNotice(t('Reminder set.'));
                                    e.target.value = '';
                                  }}
                                  className="text-[10px] input w-auto"
                                >
                                  <option value="">{t('Remind me later')}</option>
                                  <option value="1h">{t('1 hour')}</option>
                                  <option value="3h">{t('3 hours')}</option>
                                  <option value="tomorrow">{t('Tomorrow')}</option>
                                </select>
                              )}
                              <button
                                type="button"
                                aria-label={m.is_pinned ? t('Unpin message') : t('Pin message')}
                                onClick={async () => {
                                  try {
                                    await apiFetch(`/api/messages/${m.id}/star`, {
                                      method: 'POST',
                                      body: JSON.stringify({ is_pinned: !m.is_pinned }),
                                    });
                                    await fetchMessages(activeConv.id, highlightedMessageId);
                                    showActionNotice(m.is_pinned ? t('Message unpinned.') : t('Message pinned.'));
                                  } catch (err) {
                                    setErrorBanner((err as Error).message);
                                  }
                                }}
                                className={`w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] ${
                                  m.is_pinned ? 'accent-text' : 'text-ink-3'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Forward message")}
                                onClick={() => {
                                  if (isEncrypted) {
                                    showActionNotice(t('Encrypted messages cannot be forwarded.'));
                                    return;
                                  }
                                  setForwardMsg(m);
                                  setForwardTargets([]);
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Forward className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Copy message text")}
                                onClick={async () => {
                                  const ok = await copyToClipboard(displayBody);
                                  showActionNotice(ok ? t('Message copied.') : t('Could not copy this message.'));
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Share message")}
                                onClick={async () => {
                                  const payload = buildMessageSharePayload({ body: displayBody, sender_name: m.sender_name });
                                  if (!payload.canShare) {
                                    showActionNotice(t('Nothing to share.'));
                                    return;
                                  }
                                  try {
                                    if (typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function') {
                                      await (navigator as any).share({ title: payload.title, text: payload.text });
                                    } else {
                                      const ok = await copyToClipboard(payload.text);
                                      showActionNotice(ok ? t('Message copied.') : t('Could not copy this message.'));
                                    }
                                  } catch {
                                    // User cancelled the share sheet.
                                  }
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Read aloud")}
                                title={t("Read aloud")}
                                onClick={() => {
                                  if (isE2eeBody(m.body) && !decryptedPayloads[m.id]) {
                                    showActionNotice(t('Cannot read this message on this phone.'));
                                    return;
                                  }
                                  speakText(messageText(m), m.id);
                                }}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={t("Delete message")}
                                title={t("Delete")}
                                onClick={() => setDeleteChoiceMsg(m)}
                                className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              {!isMine && (
                                <button
                                  type="button"
                                  aria-label={t("Report message")}
                                  title={t("Report message")}
                                  onClick={() => {
                                    setReportReason('');
                                    setReportError(null);
                                    setReportTarget({ targetType: 'message', targetId: m.id, label: `message from ${m.sender_name}` });
                                  }}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                                >
                                  <Flag className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isMine && (
                                <>
                                  {!isEncrypted && (
                                    <button
                                      type="button"
                                      aria-label={t("Edit message")}
                                      onClick={() => {
                                        setEditingMsg(m);
                                        setDraftText(m.body);
                                      }}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-full hover:bg-[var(--surface-2)] text-ink-3"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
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

            {showImportModal && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl p-4">
                  <div className="flex justify-end mb-2">
                    <button type="button" onClick={() => setShowImportModal(false)} className="text-sm">{t('Close')}</button>
                  </div>
                  <WhatsAppImportView currentUser={currentUser} onImported={() => { setShowImportModal(false); void onRefreshConversations(); }} />
                </div>
              </div>
            )}

            {/* Composer */}
            <footer className="px-2.5 pt-2 sm:px-4 sm:pt-3 border-t border-line surface shrink-0 space-y-2 pb-safe">
              {showAiStrip && (
                <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> {t('In-Chat AI Copilot')}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => runInChatAi('replies')}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-medium"
                      >
                        {aiLoading ? 'Working...' : t('Smart Replies')}
                      </button>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => runInChatAi('summary')}
                        className="px-2.5 py-1 rounded-lg border border-blue-300 dark:border-blue-700 font-medium"
                      >
                        Summarize Thread
                      </button>
                      <button type="button" onClick={() => setShowAiStrip(false)} aria-label={t("Close AI copilot")}>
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
                    {editingMsg && <span>Editing: {messageText(editingMsg)}</span>}
                    {replyTo && (
                      <span>
                        {t('Replying to')} <strong>{replyTo.sender_name}</strong>: {messageText(replyTo)}
                      </span>
                    )}
                    {pendingAttachment && (
                      <span>
                        {pendingAttachment.e2ee ? t('Encrypted attachment: ') : t('Attached: ')}
                        <strong>{pendingAttachment.filename}</strong> ({Math.round(pendingAttachment.size_bytes / 1024)} KB)
                        {pendingAttachment.original_size_bytes && pendingAttachment.original_size_bytes > pendingAttachment.size_bytes
                          ? ` · saved ${Math.round((pendingAttachment.original_size_bytes - pendingAttachment.size_bytes) / 1024)} KB`
                          : ''}
                        {viewOnceUpload ? t(' · View Once') : ''}
                      </span>
                    )}
                    {showSchedulePicker && (
                      <div className="flex items-center gap-2 mt-1">
                        <label htmlFor="schedule-dt">{t("Schedule send:")}</label>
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
                    aria-label={t("Clear composer attachment or reply")}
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

              {!isBrowserOnline() && offlineQueue.length > 0 && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
                  <span>{t('Offline. {count} messages waiting', { count: offlineQueue.length })}</span>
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

              {isSpeaking && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl surface-2 border border-line">
                  <span className="text-sm font-medium">{t('Reading aloud…')}</span>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="btn btn-secondary text-xs"
                    aria-label={t('Stop')}
                  >
                    {t('Stop')}
                  </button>
                </div>
              )}

              {micPermission === 'denied' && (
                <div className="mb-2 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
                  <span>{t('Microphone permission denied')}</span>
                  <button type="button" onClick={requestMicPermission} className="px-2 py-1 rounded bg-amber-100 dark:bg-amber-900/40">{t('Allow microphone')}</button>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1 pb-1">
                <button type="button" onClick={() => applyFormat('bold')} aria-label={t('Bold')} className="icon-btn surface-2" disabled={recording}><Bold className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('italic')} aria-label={t('Italic')} className="icon-btn surface-2" disabled={recording}><Italic className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('underline')} aria-label={t('Underline')} className="icon-btn surface-2" disabled={recording}><Underline className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('strike')} aria-label={t('Strikethrough')} className="icon-btn surface-2" disabled={recording}><Strikethrough className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('mono')} aria-label={t('Monospace')} className="icon-btn surface-2" disabled={recording}><Code className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('bullet')} aria-label={t('Bulleted list')} className="icon-btn surface-2" disabled={recording}><List className="w-4 h-4" /></button>
                <button type="button" onClick={() => applyFormat('number')} aria-label={t('Numbered list')} className="icon-btn surface-2" disabled={recording}><ListOrdered className="w-4 h-4" /></button>
                <button type="button" onClick={() => { setSelectMode((v) => !v); setSelectedMessageIds([]); }} className="ml-auto text-xs px-2 py-1 rounded surface-2">{selectMode ? t('Cancel') : t('Select')}</button>
                {selectMode && selectedMessageIds.length > 0 && (
                  <button type="button" onClick={() => setForwardSelectionOpen(true)} className="text-xs px-2 py-1 rounded accent-bg text-white">{t('Forward')} ({selectedMessageIds.length})</button>
                )}
                {draftText && !recording && (
                  <button type="button" onClick={() => handleDraftChange('')} aria-label={t('Discard draft')} className="ml-auto text-xs px-2 py-1 rounded surface-2">
                    {t('Discard draft')}
                  </button>
                )}
              </div>
              {pendingVoiceFile && (
                <div className="flex items-center gap-2 p-2 rounded-xl surface-2 border border-line">
                  <audio src={URL.createObjectURL(pendingVoiceFile)} controls className="flex-1 h-8" />
                  <div className="flex gap-1">
                    {[1, 1.5, 2].map((s) => (
                      <button key={s} type="button" onClick={() => setVoicePlaybackSpeed(s)} className={`text-[10px] px-1.5 py-0.5 rounded ${voicePlaybackSpeed === s ? 'accent-bg text-white' : 'surface-2'}`}>{s}x</button>
                    ))}
                  </div>
                  <button type="button" onClick={async () => {
                    setUploading(true);
                    try {
                      await handleFileUpload(pendingVoiceFile);
                      const uploaded = lastUploadedAttachmentRef.current;
                      if (uploaded) await sendMessage(undefined, uploaded);
                    } catch (err) { setErrorBanner((err as Error).message); }
                    finally { setUploading(false); setPendingVoiceFile(null); }
                  }} className="btn btn-primary text-xs">{t('Send')}</button>
                  <button type="button" onClick={() => setPendingVoiceFile(null)} className="btn btn-secondary text-xs">{t('Cancel')}</button>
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
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*,video/*"
                  capture="environment"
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
                  aria-label={t("Attach photo or file")}
                  disabled={uploading}
                  className="icon-btn surface-2 shrink-0 mb-0.5 sm:mb-0"
                >
                  {uploading ? <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" /> : <Paperclip className="w-[18px] h-[18px]" />}
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  aria-label={t("Take a photo or video")}
                  disabled={uploading}
                  className="icon-btn surface-2 shrink-0 mb-0.5 sm:mb-0"
                >
                  <Camera className="w-[18px] h-[18px]" />
                </button>
                {recording && (
                  <div className="flex items-center gap-2 px-2 py-1 rounded-full bg-red-600 text-white text-xs">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    <span>{formatVoiceDuration(recordingSec)}</span>
                    <div className="flex gap-1">
                      {voiceWaveform.map((h, i) => (
                        <span key={i} className="w-1 bg-white/80 rounded" style={{ height: `${h}px` }} />
                      ))}
                    </div>
                    {recordingPaused ? (
                      <button type="button" onClick={resumeVoiceRecordingNow} aria-label={t('Resume recording')} className="px-2 py-0.5 rounded bg-white/20">{t('Resume')}</button>
                    ) : (
                      <button type="button" onClick={pauseVoiceRecordingNow} aria-label={t('Pause recording')} className="px-2 py-0.5 rounded bg-white/20">{t('Pause')}</button>
                    )}
                    <button type="button" onClick={cancelVoiceRecordingNow} aria-label={t('Cancel recording')} className="px-2 py-0.5 rounded bg-white/20">{t('Cancel')}</button>
                    <button type="button" onClick={stopVoiceRecordingNow} aria-label={t('Stop voice recording')} className="px-2 py-0.5 rounded bg-white/20">{t('Send')}</button>
                  </div>
                )}
                <button
                  type="button"
                  onPointerDown={handleMicPointerDown}
                  onPointerUp={handleMicPointerUp}
                  aria-label={recording ? t('Stop voice recording') : t('Record voice message')}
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
                  aria-label={t("Create poll")}
                  className="hidden sm:inline-flex icon-btn surface-2 shrink-0"
                >
                  <BarChart2 className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => { setShareContactSearch(''); setShareContactSelected(null); setShowShareContact(true); }}
                  aria-label={t("Share contact")}
                  className="hidden sm:inline-flex icon-btn surface-2 shrink-0"
                >
                  <Contact2 className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSchedulePicker((s) => !s)}
                  aria-label={t("Schedule message")}
                  className="hidden sm:inline-flex icon-btn surface-2 shrink-0"
                >
                  <Clock className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiStrip((s) => !s)}
                  aria-label={t("Toggle AI assistant")}
                  className={`hidden sm:inline-flex icon-btn shrink-0 ${
                    showAiStrip ? 'accent-bg text-white hover:opacity-90' : 'surface-2'
                  }`}
                >
                  <Sparkles className="w-[18px] h-[18px]" />
                </button>
                {activeConv.type === 'direct' && (
                  <button
                    type="button"
                    onClick={() => setShowSafetyModal(true)}
                    aria-label={t("Encryption status and safety number")}
                    title={e2eeFullyActive ? t('Encrypted on this device. Open safety number.') : t('Encryption is not active yet. Open safety number.')}
                    className={`hidden sm:inline-flex icon-btn shrink-0 ${
                      e2eeFullyActive ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'surface-2'
                    }`}
                  >
                    <Lock className="w-[18px] h-[18px]" />
                  </button>
                )}

                {activeConv?.type === 'group' && (
                  <div className="flex gap-2 px-2 pb-1">
                    <button type="button" onClick={() => setDraftText(`${draftText} @admin `)} className="btn btn-secondary text-xs">@admin</button>
                    <button type="button" onClick={() => setDraftText(`${draftText} @moderator `)} className="btn btn-secondary text-xs">@moderator</button>
                  </div>
                )}
                <input
                  ref={composerInputRef}
                  type="text"
                  aria-label={t("Message input")}
                  value={recording ? `Recording voice message (${recordingSec}s)…` : draftText}
                  disabled={recording}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={e2eeFullyActive ? t('chats.typeMessage') : t('chats.typeMessage')}
                  className="flex-1 min-w-0 min-h-[44px] px-4 py-2 rounded-[1.375rem] surface-2 border border-transparent text-[15px] focus:outline-none focus:border-[var(--accent-color)] focus:bg-[var(--surface)] transition-colors"
                />

                <button
                  type="submit"
                  aria-label={t("Send message")}
                  disabled={recording || (!draftText.trim() && !pendingAttachment)}
                  className="btn btn-primary min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-full shrink-0 mb-0.5 sm:mb-0 disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('chats.send')}</span>
                </button>
              </form>
            </footer>
          </>
        )}
      </section>

      {/* New Chat Sheet */}
      {showNewChat && (
        <div role="dialog" aria-modal="true" aria-label={t("New chat")} className="sheet-overlay" onClick={() => setShowNewChat(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-bold">{t("New chat")}</h2>
              <button type="button" onClick={() => setShowNewChat(false)} aria-label={t("Close new chat")} className="icon-btn">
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
                <span className="block font-semibold text-sm">{t("New group")}</span>
                <span className="block text-xs text-ink-3">{t("Bring your people together in one chat")}</span>
              </span>
              <Plus className="w-4 h-4 text-ink-3" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNewChat(false);
                setShowBroadcastLists(true);
              }}
              className="w-full flex items-center gap-3 p-3 rounded-2xl surface-2 hover:bg-[var(--surface-3)] transition-colors text-left mb-3"
            >
              <span className="w-10 h-10 rounded-xl accent-bg text-white flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-sm">{t("New broadcast")}</span>
                <span className="block text-xs text-ink-3">{t("Send one message to many contacts")}</span>
              </span>
              <Plus className="w-4 h-4 text-ink-3" />
            </button>

            <div className="relative mb-2">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={newChatSearch}
                onChange={(e) => setNewChatSearch(e.target.value)}
                placeholder={t("Search your contacts")}
                aria-label={t("Search contacts")}
                className="input pl-10 rounded-full surface-2 border-transparent text-sm"
              />
            </div>

            <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 px-1 pt-1 pb-1.5">{t("Contacts")}</div>
            <div className="-mx-1 max-h-[42dvh] overflow-y-auto thin-scroll">
              {contacts.length === 0 ? (
                <div className="text-center px-4 py-6">
                  <div className="w-12 h-12 rounded-2xl surface-2 accent-text flex items-center justify-center mx-auto mb-3">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold">{t("No contacts yet")}</p>
                  <p className="text-xs text-ink-3 mt-1 mb-4">{t("Add someone by phone number first. Then you can chat here.")}</p>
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
                          {startingChat === c.contact_user_id ? t('Opening chat…') : formatPhoneShort(c.phone_e164)}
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
        <div role="dialog" aria-modal="true" aria-label={t("Create group")} className="sheet-overlay" onClick={() => setShowGroupModal(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("Create group")}</h2>
              <button type="button" onClick={() => setShowGroupModal(false)} aria-label={t("Close group dialog")} className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createGroup} className="space-y-4">
              <div>
                <label htmlFor="grp-title" className="field-label">{t("Group name")}</label>
                <input
                  id="grp-title"
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder={t("Family, Work, Friends\u2026")}
                  className="input"
                  required
                />
              </div>
              <div>
                <label htmlFor="grp-desc" className="field-label">{t("Description")} <span className="font-normal text-ink-3">{t("(optional)")}</span></label>
                <input
                  id="grp-desc"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder={t("What is this group about?")}
                  className="input"
                />
              </div>
              <div>
                <span className="field-label">{t("Add members")}</span>
                <div className="max-h-48 overflow-y-auto space-y-0.5 surface-2 rounded-2xl p-1.5 thin-scroll">
                  {contacts.length === 0 ? (
                    <p className="text-xs text-ink-3 p-3 text-center">
                      {t('No contacts yet. Add a contact from the Contacts tab first, then create the group.')}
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
              <h2 className="font-display text-lg font-bold">{t("Create Poll")}</h2>
              <button type="button" onClick={() => setShowPollModal(false)} aria-label={t("Close poll dialog")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createPoll} className="space-y-3">
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder={t("Ask a question...")}
                className="input"
                required
              />
              {pollOptions.map((opt, idx) => (
                <input
                  key={idx}
                  value={opt}
                  onChange={(e) => setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                  placeholder={t('Option {n}', { n: idx + 1 })}
                  className="input"
                />
              ))}
              <button
                type="button"
                onClick={() => setPollOptions((p) => [...p, ''])}
                className="text-xs text-blue-600 font-medium"
              >
                {t('+ Add option')}
              </button>
              <button type="submit" className="btn btn-primary w-full">
                {t('Post Poll')}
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
              <h2 className="font-display text-lg font-bold">{t("Thread Security & Options")}</h2>
              <button type="button" onClick={() => { setShowSafetyModal(false); setThreadConfirm(null); }} aria-label={t("Close thread options")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {activeConv.type === 'direct' && (
              <div className="p-4 rounded-2xl surface-2 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>{e2eeFullyActive ? t('End-to-End Encryption') : t('Encryption Not Active Yet')}</span>
                  {e2eeVerified && e2eeFullyActive && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                </div>
                {e2eePeerWarning && (
                  <div role="alert" className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-100">
                    {e2eePeerWarning}
                  </div>
                )}
                {e2eeFingerprint && (
                  <>
                    <h3 className="text-sm font-semibold">{t('Security code')}</h3>
                    <p className="font-mono text-sm tracking-wider tabular-nums break-all">{e2eeFingerprint}</p>
                    <p className="text-xs text-ink-3">
                      Compare this 60-digit safety number with {activeConv.title} on their device. Both people must see the same number. Confirm only after it matches.
                    </p>
                    <p className="text-xs text-ink-3">{t('If both phones show the same code, your messages are protected between you and that person.')}</p>
                    <p className="text-xs text-ink-3">{t('A new phone or a cleared app cannot read old encrypted messages, because the key stays on this device.')}</p>
                    <p className="text-xs text-ink-3">{t('Server search cannot find words inside encrypted messages.')}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyToClipboard(e2eeFingerprint);
                          showActionNotice(ok ? t('Safety number copied.') : t('Could not copy the safety number.'));
                        }}
                        className="px-3 py-1.5 rounded-lg surface border border-line text-xs font-semibold"
                      >
                        {t('Copy safety number')}
                      </button>
                      {e2eeVerified ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" /> {t('Safety number confirmed')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={confirmSafetyNumber}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          Confirm verified
                        </button>
                      )}
                    </div>
                  </>
                )}
                <p className="text-xs text-ink-3">
                  {e2eeFullyActive
                    ? t('New text messages, photos and files in this 1:1 chat are encrypted on your device before they are sent. The server stores ciphertext only.')
                    : t('Encryption starts automatically after both people have opened Messenger Pro on a device and published public keys. Messages sent before that are labelled "Not encrypted".')}
                </p>
              </div>
            )}
            {activeConv.type === 'group' && (
              <div className="p-4 rounded-2xl surface-2 space-y-3 text-xs">
                <div className="font-semibold">{t("Group Members")}</div>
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
                    <div className="font-semibold">{t("Add Members from Contacts")}</div>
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
                      {addingMembers ? t('Adding...') : t('Add {count} Member(s)', { count: selectedNewMembers.length || '' })}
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
                <span>{t("Search in Thread")}</span>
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
                <span>{t("Shared Media, Files & Pinned")}</span>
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
                <span>{activeConv.pinned ? t('Unpin Conversation') : t('Pin Conversation')}</span>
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
                <span>{activeConv.muted ? t('Unmute Notifications') : t('Mute Notifications')}</span>
                <VolumeX className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const current = Boolean((activeConv as any).chat_priority === 'high' || (activeConv as any).priority === 'high');
                  await apiFetch(`/api/conversations/${activeConv.id}`, { method: 'PATCH', body: JSON.stringify({ chat_priority: current ? 'normal' : 'high' }) });
                  await onRefreshConversations();
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{t('High priority chat')}</span>
                <Star className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => { setShowSafetyModal(false); setChatNotifyOpen(true); }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{t('Notifications')}</span>
                <Bell className="w-4 h-4" />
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
                <span>{activeConv.archived ? t('Unarchive Thread') : t('Archive Thread')}</span>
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
                <span>{activeConv.disappearing_ttl > 0 ? t('Disable Disappearing Messages') : t('Enable 24h Disappearing Messages')}</span>
                <Clock className="w-4 h-4" />
              </button>
              {activeConv.type === 'direct' && activeConv.peer_user_id && (
                <button
                  type="button"
                  onClick={() => void toggleBlockPeer()}
                  className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
                >
                  <span>{activeConv.peer_blocked ? t('Unblock User') : t('Block User')}</span>
                  {activeConv.peer_blocked ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const isDirect = activeConv.type === 'direct' && activeConv.peer_user_id;
                  setReportReason('');
                  setReportError(null);
                  setReportTarget({
                    targetType: isDirect ? 'user' : 'group',
                    targetId: isDirect ? activeConv.peer_user_id! : activeConv.id,
                    label: activeConv.title,
                  });
                  setShowSafetyModal(false);
                }}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>Report {activeConv.type === 'direct' ? t("User") : t("Group")}</span>
                <Flag className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setThreadConfirm(threadConfirm === 'clear' ? null : 'clear')}
                className="w-full min-h-[46px] px-4 rounded-2xl surface-2 text-sm font-medium flex items-center justify-between hover:bg-[var(--surface-3)] transition-colors"
              >
                <span>{t("Clear Messages")}</span>
                <Trash2 className="w-4 h-4" />
              </button>
              {threadConfirm === 'clear' && (
                <div className="p-3 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 space-y-2 text-xs">
                  <p className="text-amber-900 dark:text-amber-100">{t("Clear all messages in this chat from your view? Other people keep their copy.")}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setThreadConfirm(null)} className="btn btn-secondary min-h-[40px] text-xs">{t("Cancel")}</button>
                    <button type="button" onClick={() => void clearConversationMessages()} className="btn btn-primary min-h-[40px] text-xs">{t("Clear messages")}</button>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => setThreadConfirm(threadConfirm === 'delete' ? null : 'delete')}
                className="w-full min-h-[46px] px-4 rounded-2xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-300 text-sm font-medium flex items-center justify-between hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                <span>{t("Delete Chat")}</span>
                <Trash2 className="w-4 h-4" />
              </button>
              {threadConfirm === 'delete' && (
                <div className="p-3 rounded-2xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 space-y-2 text-xs">
                  <p className="text-red-800 dark:text-red-200">{t("Delete this chat from your list? Your copy of the messages is removed. This cannot be undone.")}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setThreadConfirm(null)} className="btn btn-secondary min-h-[40px] text-xs">{t("Cancel")}</button>
                    <button type="button" onClick={() => void deleteConversation()} className="btn btn-danger min-h-[40px] text-xs">{t("Delete chat")}</button>
                  </div>
                </div>
              )}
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
                <span>{t("Export Conversation JSON")}</span>
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Media, Docs, Links & Pinned Gallery */}
      {showGalleryModal && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet sheet-lg space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("Shared Media, Files & Pinned")}</h2>
              <button type="button" onClick={() => setShowGalleryModal(false)} aria-label={t("Close shared gallery")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-1 border-b border-line pb-2 overflow-x-auto scrollbar-none">
              {(['media', 'docs', 'links', 'pinned'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setGalleryTab(t)}
                  className={`chip capitalize ${galleryTab === t ? 'chip-active' : ''}`}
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
                  .filter((m) => m.attachment && isGalleryMedia(m.attachment.mime_type))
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
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("Forward Message")}</h2>
              <button type="button" onClick={() => setForwardMsg(null)} aria-label={t("Close forward dialog")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl surface-2 text-xs text-ink-2 truncate">
              {messageText(forwardMsg)}
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5 surface-2 rounded-2xl p-1.5 thin-scroll">
              {conversations.map((c) => (
                <label key={c.id} className="flex items-center gap-2 p-2 rounded-xl hover:bg-[var(--surface-3)] text-sm cursor-pointer">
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
              className="btn btn-primary w-full"
            >
              Forward to {forwardTargets.length} Conversation{forwardTargets.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}

      {/* Forward Selected Messages Modal */}
      {forwardSelectionOpen && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("Forward Messages")}</h2>
              <button type="button" onClick={() => setForwardSelectionOpen(false)} aria-label={t("Close forward dialog")}><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5 surface-2 rounded-2xl p-1.5 thin-scroll">
              {conversations.map((c) => (
                <label key={c.id} className="flex items-center gap-2 p-2 rounded-xl hover:bg-[var(--surface-3)] text-sm cursor-pointer">
                  <input type="checkbox" checked={forwardTargets.includes(c.id)} onChange={(e) => setForwardTargets((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))} />
                  <span className="font-medium truncate">{c.title}</span>
                </label>
              ))}
            </div>
            <button type="button" disabled={forwardTargets.length === 0} onClick={async () => {
              await apiFetch('/api/messages/forward', { method: 'POST', body: JSON.stringify({ messageIds: selectedMessageIds, targetConversationIds: forwardTargets }) });
              setForwardSelectionOpen(false);
              setForwardTargets([]);
              setSelectMode(false);
              setSelectedMessageIds([]);
              await onRefreshConversations();
              if (activeConv) await fetchMessages(activeConv.id);
            }} className="btn btn-primary w-full">
              Forward to {forwardTargets.length} Conversation{forwardTargets.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}

      {/* Delete Message Choice Sheet */}
      {deleteChoiceMsg && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setDeleteChoiceMsg(null)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">{t('Delete message')}</h2>
            <p className="text-sm text-ink-2">{t('Choose who loses this message.')}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => { setDeleteTarget({ message: deleteChoiceMsg, scope: 'me' }); setDeleteChoiceMsg(null); }} className="btn btn-secondary min-h-[42px] w-full text-xs">{t('Delete message for me')}</button>
              {deleteChoiceMsg.sender_id === currentUser.id && (
                <button type="button" onClick={() => { setDeleteTarget({ message: deleteChoiceMsg, scope: 'everyone' }); setDeleteChoiceMsg(null); }} className="btn btn-danger min-h-[42px] w-full text-xs">{t('Delete message for everyone')}</button>
              )}
              <button type="button" onClick={() => setDeleteChoiceMsg(null)} className="btn btn-secondary min-h-[42px] w-full text-xs">{t('Cancel')}</button>
            </div>
          </div>
        </div>
      )}

      {chatNotifyOpen && activeConv && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setChatNotifyOpen(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">{t('Notifications')}</h2>
            <button type="button" onClick={async () => { const d = await apiFetch<{ settings: any }>(`/api/conversations/${activeConv.id}/notifications`); setChatNotifySettings({ messages: d.settings?.messages !== false, mentions: d.settings?.mentions !== false, calls: d.settings?.calls !== false, mute: 'off' }); }} className="btn btn-soft text-xs">{t('Load')}</button>
            <label className="flex items-center justify-between"><span>{t('Messages')}</span><input type="checkbox" checked={chatNotifySettings.messages} onChange={(e) => setChatNotifySettings({ ...chatNotifySettings, messages: e.target.checked })} /></label>
            <label className="flex items-center justify-between"><span>{t('Mentions')}</span><input type="checkbox" checked={chatNotifySettings.mentions} onChange={(e) => setChatNotifySettings({ ...chatNotifySettings, mentions: e.target.checked })} /></label>
            <label className="flex items-center justify-between"><span>{t('Calls')}</span><input type="checkbox" checked={chatNotifySettings.calls} onChange={(e) => setChatNotifySettings({ ...chatNotifySettings, calls: e.target.checked })} /></label>
            <select value={chatNotifySettings.mute} onChange={(e) => setChatNotifySettings({ ...chatNotifySettings, mute: e.target.value })} className="input text-xs">
              <option value="off">{t('Off')}</option>
              <option value="1h">{t('1 hour')}</option>
              <option value="8h">{t('8 hours')}</option>
              <option value="1w">{t('1 week')}</option>
              <option value="always">{t('Always')}</option>
            </select>
            <button type="button" onClick={async () => { await apiFetch(`/api/conversations/${activeConv.id}/notifications`, { method: 'PUT', body: JSON.stringify(chatNotifySettings) }); setChatNotifyOpen(false); }} className="btn btn-primary text-xs">{t('Save')}</button>
          </div>
        </div>
      )}

      {/* Delete Message Confirmation Modal */}
      {deleteTarget && deleteNeedsConfirmation(deleteTarget.scope) && (
        <div role="dialog" aria-modal="true" aria-label={t("Confirm delete")} className="sheet-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-lg font-bold">
              {deleteTarget.scope === 'me' ? t('Delete message for you?') : t('Delete message for everyone?')}
            </h2>
            <p className="text-sm text-ink-2">
              {deleteTarget.scope === 'me'
                ? t('This message is hidden only for you. Other people still see it.')
                : t('This message is replaced with a deleted notice for everyone in this chat.')}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn btn-secondary min-h-[42px] text-xs">{t("Cancel")}</button>
              <button type="button" onClick={() => void confirmDeleteMessage()} className="btn btn-danger min-h-[42px] text-xs">
                {deleteTarget.scope === 'me' ? t('Delete for me') : t('Delete for everyone')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div role="dialog" aria-modal="true" aria-label={t("Report")} className="sheet-overlay" onClick={() => setReportTarget(null)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold truncate">{t('Report {label}', { label: reportTarget.label })}</h2>
              <button type="button" onClick={() => setReportTarget(null)} aria-label={t("Close report dialog")} className="icon-btn shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-ink-3">{t("Your report is stored privately for the moderation team.")}</p>
            <label htmlFor="report-reason" className="field-label">{t("What happened?")}</label>
            <textarea
              id="report-reason"
              rows={4}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={t("Describe the problem (at least 3 characters)\u2026")}
              maxLength={500}
              className="input text-sm"
            />
            {reportError && <div role="alert" className="text-xs text-red-600 dark:text-red-300">{reportError}</div>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} className="btn btn-secondary min-h-[42px] text-xs">{t("Cancel")}</button>
              <button type="button" disabled={reportBusy} onClick={() => void submitReport()} className="btn btn-primary min-h-[42px] text-xs">
                {reportBusy ? t("Sending\u2026") : t('Send report')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit History Modal */}
      {historyMsg && (
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t("Message Edit History")}</h2>
              <button type="button" onClick={() => setHistoryMsg(null)} aria-label={t("Close edit history")}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {historyMsg.edit_history.map((h, i) => (
                <div key={i} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-mono text-slate-500">{formatDateTime(new Date(h.edited_at), getDeviceLanguage())}</div>
                  <div>{h.body}</div>
                </div>
              ))}
              <div className="p-3 rounded-xl border border-line surface-2 space-y-1">
                <div className="font-mono text-blue-600">{t("Current")}</div>
                <div>{historyMsg.body}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View-Once Media Reveal Modal */}
      {viewOnceReveal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="sheet sheet-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono text-amber-400">{t("VIEW-ONCE MEDIA \u00b7 EXPIRES ON CLOSE")}</div>
              <button type="button" onClick={() => setViewOnceReveal(null)} aria-label={t("Close view-once media")}>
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
        <div role="dialog" aria-modal="true" className="sheet-overlay">
          <div className="sheet space-y-4">
            <h2 className="font-display text-lg font-bold">{t("External Link Confirmation")}</h2>
            <p className="text-xs text-ink-2 break-all">{t('Domain')}: {(() => { try { return new URL(linkConfirmUrl || '').hostname; } catch { return linkConfirmUrl; } })()}</p>
            <p className="text-xs text-ink-2 break-all font-mono">{linkConfirmUrl}</p>
            {isSuspiciousUrl(linkConfirmUrl).suspicious && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200">
                Warning: {isSuspiciousUrl(linkConfirmUrl).reason}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkConfirmUrl(null)} className="btn btn-secondary">
                Cancel
              </button>
              <a
                href={linkConfirmUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setLinkConfirmUrl(null)}
                className="btn btn-primary"
              >
                {t('Open Link')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Chat Unlock Screen */}
      {unlockTargetChatId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm p-6 rounded-3xl surface border border-line shadow-lg space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              <h2 className="font-display text-lg font-bold">{t('Locked chat')}</h2>
            </div>
            {(currentUser?.app_lock_enabled || currentUser?.pin_enabled) ? (
              <>
                {unlockChatError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{unlockChatError}</p>}
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={unlockChatPin}
                  onChange={(e) => setUnlockChatPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  aria-label={t('App Lock PIN')}
                  className="input text-center font-mono text-xl tracking-[0.4em] min-h-[52px]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setUnlockTargetChatId(null)} className="btn btn-secondary">
                    {t('Cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={async () => {
                      setUnlockChatError(null);
                      try {
                        await apiFetch('/api/auth/app-lock/verify', {
                          method: 'POST',
                          body: JSON.stringify({ secret: unlockChatPin }),
                        });
                        const cid = unlockTargetChatId;
                        setUnlockTargetChatId(null);
                        setUnlockChatPin('');
                        if (cid) onSelectConversation(cid);
                      } catch {
                        setUnlockChatError(t('Wrong PIN'));
                      }
                    }}
                  >
                    {t('Unlock')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-ink-2">{t('Turn on app lock to open locked chats.')}</p>
                <div className="flex justify-end">
                  <button type="button" onClick={() => setUnlockTargetChatId(null)} className="btn btn-secondary">
                    {t('Cancel')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Broadcast Lists Management */}
      {showBroadcastLists && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setShowBroadcastLists(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t('Broadcast lists')}</h2>
              <button type="button" onClick={() => setShowBroadcastLists(false)} aria-label={t('Close')} className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => { setBroadcastListName(''); setSelectedBroadcastContacts([]); setShowNewBroadcastList(true); }}
              className="btn btn-primary w-full"
            >
              <Plus className="w-4 h-4" /> {t('New broadcast list')}
            </button>
            <button
              type="button"
              onClick={() => { setBroadcastSelectedListId(null); setBroadcastMessageText(''); setBroadcastProgress(null); setBroadcastFailed([]); setShowNewBroadcast(true); }}
              className="btn btn-secondary w-full"
            >
              <Megaphone className="w-4 h-4" /> {t('New broadcast')}
            </button>
            <div className="space-y-2 max-h-60 overflow-y-auto thin-scroll">
              {getBroadcastLists(currentUser?.id || '', undefined).length === 0 ? (
                <p className="text-xs text-ink-3 text-center py-4">{t('No broadcast lists yet')}</p>
              ) : (
                getBroadcastLists(currentUser?.id || '', undefined).map((l) => (
                  <div key={l.id} className="flex items-center gap-2 p-2 rounded-xl surface-2">
                    <span className="flex-1 font-semibold text-sm truncate">{l.name} ({l.contactIds.length})</span>
                    <button
                      type="button"
                      onClick={() => { const n = window.prompt(t('Rename broadcast list'), l.name); if (n) renameBroadcastList(currentUser?.id || '', l.id, n); setShowBroadcastLists(true); }}
                      className="icon-btn"
                      aria-label={t('Rename broadcast list')}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { deleteBroadcastList(currentUser?.id || '', l.id); setShowBroadcastLists(true); }}
                      className="icon-btn"
                      aria-label={t('Delete broadcast list')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Broadcast List */}
      {showNewBroadcastList && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setShowNewBroadcastList(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t('New broadcast list')}</h2>
              <button type="button" onClick={() => setShowNewBroadcastList(false)} className="icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="field-label">{t('Broadcast list name')}</label>
              <input className="input" value={broadcastListName} onChange={(e) => setBroadcastListName(e.target.value)} placeholder={t('Broadcast list name')} />
            </div>
            <div>
              <span className="field-label">{t('Pick contacts')}</span>
              <div className="max-h-48 overflow-y-auto space-y-0.5 surface-2 rounded-2xl p-1.5 thin-scroll">
                {contacts.length === 0 ? (
                  <p className="text-xs text-ink-3 p-3 text-center">{t('No contacts yet')}</p>
                ) : (
                  contacts.map((c) => {
                    const checked = selectedBroadcastContacts.includes(c.contact_user_id);
                    return (
                      <label key={c.contact_user_id} className={`flex items-center gap-3 p-2 rounded-xl text-sm cursor-pointer ${checked ? 'bg-[color-mix(in_srgb,var(--accent-color)_12%,transparent)]' : 'hover:bg-[var(--surface-3)]'}`}>
                        <input type="checkbox" className="w-4 h-4" checked={checked} onChange={(e) => setSelectedBroadcastContacts((prev) => e.target.checked ? [...prev, c.contact_user_id] : prev.filter((id) => id !== c.contact_user_id))} />
                        <span className="truncate font-medium">{c.local_alias || c.display_name || c.phone_e164}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary w-full"
              disabled={!broadcastListName.trim() || selectedBroadcastContacts.length === 0}
              onClick={() => {
                createBroadcastList(currentUser?.id || '', broadcastListName, selectedBroadcastContacts);
                setShowNewBroadcastList(false);
                setShowBroadcastLists(true);
              }}
            >
              {t('Create broadcast list')}
            </button>
          </div>
        </div>
      )}

      {/* New Broadcast */}
      {showNewBroadcast && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setShowNewBroadcast(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t('New broadcast')}</h2>
              <button type="button" onClick={() => setShowNewBroadcast(false)} className="icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="field-label">{t('Broadcast lists')}</label>
              <select className="input" value={broadcastSelectedListId || ''} onChange={(e) => setBroadcastSelectedListId(e.target.value || null)}>
                <option value="">{t('Pick contacts')}</option>
                {getBroadcastLists(currentUser?.id || '', undefined).map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.contactIds.length})</option>
                ))}
              </select>
            </div>
            {broadcastSelectedListId && (
              <div className="text-xs text-ink-3">{getBroadcastContacts(getBroadcastLists(currentUser?.id || '', undefined).find((l) => l.id === broadcastSelectedListId) || null).length}</div>
            )}
            <div>
              <label className="field-label">{t('Message')}</label>
              <textarea className="input" rows={3} value={broadcastMessageText} onChange={(e) => setBroadcastMessageText(e.target.value)} placeholder={t('Type a message')} />
            </div>
            {broadcastProgress && (
              <p className="text-sm font-semibold">{t('Sent {sent} of {total}', { sent: broadcastProgress.sent, total: broadcastProgress.total })}</p>
            )}
            {broadcastFailed.length > 0 && (
              <p className="text-xs text-red-600">{t('Broadcast failed for some contacts')}</p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowNewBroadcast(false)} className="btn btn-secondary flex-1">{t('Cancel')}</button>
              <button
                type="button"
                className="btn btn-primary flex-1"
                disabled={!broadcastSelectedListId || !broadcastMessageText.trim() || (broadcastProgress !== null && broadcastProgress.sent < broadcastProgress.total && broadcastFailed.length === 0)}
                onClick={async () => {
                  const list = getBroadcastLists(currentUser?.id || '', undefined).find((l) => l.id === broadcastSelectedListId);
                  if (!list) return;
                  const ids = getBroadcastContacts(list);
                  const targets = broadcastFailed.length > 0 ? broadcastFailed : ids;
                  setBroadcastProgress({ sent: 0, total: targets.length });
                  setBroadcastFailed([]);
                  const sendOne = async (contactId: string) => {
                    const res = await apiFetch<{ conversationId: string }>('/api/conversations/direct', { method: 'POST', body: JSON.stringify({ peerUserId: contactId }) });
                    await apiFetch(`/api/conversations/${res.conversationId}/messages`, { method: 'POST', body: JSON.stringify({ body: broadcastMessageText.trim(), msg_type: 'text' }) });
                  };
                  const r = await sendBroadcast(targets, sendOne, {
                    pauseMs: 300,
                    onProgress: (sent, total) => setBroadcastProgress({ sent, total }),
                  });
                  setBroadcastProgress({ sent: r.sent, total: r.total });
                  setBroadcastFailed(r.failed);
                  if (r.failed.length === 0) {
                    showActionNotice?.(t('Broadcast sent'));
                  }
                }}
              >
                {broadcastFailed.length > 0 ? t('Retry failed') : t('Send broadcast')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact card sheet */}
      {contactSheetMsg && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setContactSheetMsg(null)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const card = parseContactCard(contactSheetMsg.body);
              return (
                <>
                  <div className="flex items-center gap-3">
                    {card?.photo ? (
                      <img src={card.photo} alt={card.name} className="w-12 h-12 rounded-full object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-full surface-2 flex items-center justify-center">
                        <Contact2 className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{card?.name}</div>
                      <div className="text-xs text-ink-3 truncate">{card?.phone}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary w-full"
                    onClick={async () => {
                      const ok = await saveContactToPhone(card, {
                        hasPermission: false,
                      });
                      if (!ok) {
                        showActionNotice?.(t('Allow contacts access to save'));
                      } else {
                        showActionNotice?.(t('Contact saved to phone'));
                      }
                      setContactSheetMsg(null);
                    }}
                  >
                    {t('Save to phone')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary w-full"
                    onClick={() => {
                      // start a chat by opening contacts flow is not available here; just close
                      setContactSheetMsg(null);
                      showActionNotice?.(t('Send message'));
                    }}
                  >
                    {t('Send message')}
                  </button>
                  <button type="button" onClick={() => setContactSheetMsg(null)} className="btn btn-secondary w-full">{t('Close')}</button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Share contact modal */}
      {showShareContact && (
        <div role="dialog" aria-modal="true" className="sheet-overlay" onClick={() => setShowShareContact(false)}>
          <div className="sheet space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{t('Share contact')}</h2>
              <button type="button" onClick={() => setShowShareContact(false)} className="icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <input
              className="input"
              value={shareContactSearch}
              onChange={(e) => setShareContactSearch(e.target.value)}
              placeholder={t('Search contacts')}
            />
            <div className="max-h-60 overflow-y-auto space-y-1 thin-scroll">
              {contacts
                .filter((c) => {
                  const q = shareContactSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (c.local_alias || c.display_name || c.phone_e164 || '').toLowerCase().includes(q);
                })
                .map((c) => (
                  <button
                    key={c.contact_user_id}
                    type="button"
                    onClick={() => setShareContactSelected(c)}
                    className={`w-full text-left p-2 rounded-xl surface-2 ${shareContactSelected?.contact_user_id === c.contact_user_id ? 'ring-2 ring-[var(--accent-color)]' : ''}`}
                  >
                    <div className="font-semibold text-sm truncate">{c.local_alias || c.display_name}</div>
                    <div className="text-xs text-ink-3 truncate">{c.phone_e164}</div>
                  </button>
                ))}
              {contacts.length === 0 && (
                <p className="text-xs text-ink-3 text-center py-4">{t('No contacts to share')}</p>
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary w-full"
              disabled={!shareContactSelected}
              onClick={() => { if (shareContactSelected) sendContactCard(shareContactSelected); }}
            >
              {t('Share contact')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
