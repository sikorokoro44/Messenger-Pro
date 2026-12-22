export interface FormattedSegment {
  type:
    | 'text'
    | 'bold'
    | 'italic'
    | 'underline'
    | 'strike'
    | 'code'
    | 'link'
    | 'mention'
    | 'hashtag'
    | 'bullet'
    | 'number';
  value: string;
  marker?: string;
}

const CODE_BLOCK_RE = /```([\s\S]*?)```/g;
const INLINE_RE = /(__[^_]+__|~[^~]+~|\*[^*\n]+\*|_[^_\n]+_|https?:\/\/[^\s<]+)/g;

function parseInline(text: string, segments: FormattedSegment[]): void {
  let lastIndex = 0;
  for (const match of text.matchAll(INLINE_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith('__') && token.endsWith('__')) {
      segments.push({ type: 'underline', value: token.slice(2, -2) });
    } else if (token.startsWith('~') && token.endsWith('~')) {
      segments.push({ type: 'strike', value: token.slice(1, -1) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const inner = token.slice(1, -1);
      // Support both *italic* (single) and **bold** (double) without breaking
      // the requested single-star bold convention.
      if (inner.startsWith('*') && inner.endsWith('*') && inner.length > 2) {
        segments.push({ type: 'bold', value: inner.slice(1, -1) });
      } else {
        segments.push({ type: 'bold', value: inner });
      }
    } else if (token.startsWith('_') && token.endsWith('_')) {
      segments.push({ type: 'italic', value: token.slice(1, -1) });
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      segments.push({ type: 'link', value: token });
    }
    lastIndex = idx + token.length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }
}

function parseTextBlock(text: string, segments: FormattedSegment[]): void {
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    if (index > 0) segments.push({ type: 'text', value: '\n' });
    const bulletMatch = line.match(/^(\s*)- (.*)$/);
    const numberMatch = line.match(/^(\s*)(\d+)\. (.*)$/);
    if (bulletMatch) {
      segments.push({ type: 'bullet', value: bulletMatch[2] });
      return;
    }
    if (numberMatch) {
      segments.push({ type: 'number', value: numberMatch[3], marker: numberMatch[2] });
      return;
    }
    parseInline(line, segments);
  });
}

export function parseMessageFormatting(input: string): FormattedSegment[] {
  if (!input) return [];
  const segments: FormattedSegment[] = [];
  let lastIndex = 0;
  for (const match of input.matchAll(CODE_BLOCK_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parseTextBlock(input.slice(lastIndex, idx), segments);
    }
    segments.push({ type: 'code', value: (match[1] ?? '').replace(/^\n/, '').replace(/\n$/, '') });
    lastIndex = idx + match[0].length;
  }
  if (lastIndex < input.length) {
    parseTextBlock(input.slice(lastIndex), segments);
  }
  return segments;
}

export function extractUrls(input: string): string[] {
  const matches = input.match(/https?:\/\/[^\s<]+/g) ?? [];
  return Array.from(new Set(matches));
}

export function isValidLinkUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const isAllowedLinkUrl = isValidLinkUrl;
export const isHttpUrl = isValidLinkUrl;
export const detectUrls = extractUrls;

export function linkPreviewDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

export function linkPreviewFallback(url: string): { url: string; domain: string; title: string | null } {
  return { url, domain: linkPreviewDomain(url), title: null };
}

// Draft helpers
export const DRAFT_MAX_CHARS = 4 * 1024;
export const DRAFT_MAX_CONVERSATIONS = 200;

export function trimDraft(text: string, maxChars: number = DRAFT_MAX_CHARS): string {
  const value = typeof text === 'string' ? text : String(text ?? '');
  if (value.length <= maxChars) return value;
  return value.slice(0, maxChars);
}

export function capDrafts(
  drafts: Record<string, string>,
  maxConversations: number = DRAFT_MAX_CONVERSATIONS
): Record<string, string> {
  const entries = Object.entries(drafts || {});
  if (entries.length <= maxConversations) return { ...drafts };
  const trimmed = entries.slice(entries.length - maxConversations);
  return Object.fromEntries(trimmed);
}

export function saveDraft(
  drafts: Record<string, string>,
  conversationId: string,
  text: string
): Record<string, string> {
  return capDrafts({ ...(drafts || {}), [conversationId]: trimDraft(text) });
}

export function restoreDraft(drafts: Record<string, string>, conversationId: string): string {
  return (drafts && drafts[conversationId]) || '';
}

export function clearDraft(
  drafts: Record<string, string>,
  conversationId: string
): Record<string, string> {
  const next = { ...(drafts || {}) };
  delete next[conversationId];
  return next;
}

export function hasDraft(drafts: Record<string, string>, conversationId: string): boolean {
  return Boolean(drafts && drafts[conversationId]?.trim());
}

export function normalizeDrafts(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string') out[key] = trimDraft(value);
  }
  return capDrafts(out);
}

export function serializeDrafts(drafts: Record<string, string>): string {
  return JSON.stringify(capDrafts(normalizeDrafts(drafts)));
}

export function parseDrafts(raw: string): Record<string, string> {
  try {
    return normalizeDrafts(JSON.parse(raw));
  } catch {
    return {};
  }
}

// Aliases
export const trimDraftText = trimDraft;
export const trimDraftToLimit = trimDraft;
export const truncateDraft = trimDraft;
export const capDraftConversations = capDrafts;
export const capDraftMap = capDrafts;
export const limitDrafts = capDrafts;
export const normalizeDraftMap = normalizeDrafts;
export const saveDraftForConversation = saveDraft;
export const setDraft = saveDraft;
export const putDraft = saveDraft;
export const updateDraft = saveDraft;
export const restoreDraftForConversation = restoreDraft;
export const getDraft = restoreDraft;
export const loadDraft = restoreDraft;
export const clearDraftForConversation = clearDraft;
export const deleteDraft = clearDraft;
export const removeDraft = clearDraft;
export const discardDraft = clearDraft;
export const hasDraftForConversation = hasDraft;
export const draftExists = hasDraft;
export const readDrafts = parseDrafts;
export const writeDrafts = serializeDrafts;
export const stringifyDrafts = serializeDrafts;
export const DRAFT_MAX_BYTES = DRAFT_MAX_CHARS;
export const DRAFT_MAX_SIZE = DRAFT_MAX_CHARS;
export const MAX_DRAFT_LENGTH = DRAFT_MAX_CHARS;
export const MAX_DRAFTS = DRAFT_MAX_CONVERSATIONS;
export const DRAFT_LIMIT = DRAFT_MAX_CONVERSATIONS;