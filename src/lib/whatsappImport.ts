// WhatsApp chat import helper.
// Parses a WhatsApp export (.txt) on the device. Nothing is uploaded.

export interface WhatsAppMessage {
  timestamp: string;
  date: string;
  time: string;
  sender: string;
  body: string;
  system: boolean;
  media: boolean;
  mediaName: string | null;
  placeholder: string;
  raw: string;
}

export interface WhatsAppParseResult {
  messages: WhatsAppMessage[];
  skipped: number;
  skippedLines: number;
  badLines: number;
  participants: string[];
  participantCount: number;
  chatName: string;
  startDate: string | null;
  endDate: string | null;
  dateRange: { start: string | null; end: string | null };
  messageCount: number;
}

export interface WhatsAppPreview {
  chatName: string;
  messageCount: number;
  startDate: string | null;
  endDate: string | null;
  participantCount: number;
  participants: string[];
  skipped: number;
  badLines: number;
}

const SYSTEM_KEYWORDS = [
  'messages and calls are end-to-end encrypted',
  'messages and calls are end to end encrypted',
  'created group',
  'added you',
  'changed the subject',
  'changed this group',
  'left',
  'removed',
  'security code changed',
  'tap to learn more',
  'missed voice call',
  'missed video call',
];

function isSystemContent(content: string): boolean {
  const lower = content.toLowerCase();
  return SYSTEM_KEYWORDS.some((k) => lower.includes(k));
}

function detectMedia(body: string): { media: boolean; mediaName: string | null } {
  const m = body.match(/([^\s]+\.(?:jpg|jpeg|png|gif|webp|mp4|mov|avi|mp3|ogg|wav|pdf|doc|docx|zip))\s*\(file attached\)/i);
  if (m) return { media: true, mediaName: m[1] };
  if (/\(file attached\)/i.test(body)) return { media: true, mediaName: null };
  if (/<media omitted>/i.test(body)) return { media: true, mediaName: null };
  if (/\bmedia omitted\b/i.test(body)) return { media: true, mediaName: null };
  return { media: false, mediaName: null };
}

function mediaPlaceholder(media: boolean, mediaName: string | null): string {
  if (!media) return '';
  if (mediaName) return `[Media: ${mediaName}]`;
  return '[Media omitted]';
}

function parseDateParts(a: number, b: number, year: number, dayFirst: boolean): { year: number; month: number; day: number } | null {
  let day = a;
  let month = b;
  if (dayFirst) {
    day = a;
    month = b;
  } else {
    month = a;
    day = b;
  }
  // If one side is clearly out of range, swap.
  if (month > 12 && day <= 12) {
    const tmp = day;
    day = month;
    month = tmp;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const fullYear = year < 100 ? 2000 + year : year;
  return { year: fullYear, month, day };
}

function toIso(y: number, m: number, d: number, hh: number, mm: number, ss: number, ampm: string | undefined): string {
  let hour = hh;
  if (ampm) {
    const u = ampm.toUpperCase();
    if (u === 'PM' && hour < 12) hour += 12;
    if (u === 'AM' && hour === 12) hour = 0;
  }
  const dt = new Date(y, m - 1, d, hour, mm, ss || 0);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString();
}

const ANDROID_RE = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?\s*-\s*(.*)$/;
const IOS_RE = /^\[(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?\]\s*(.*)$/;

function matchHeader(line: string): { parts: RegExpMatchArray; ios: boolean } | null {
  let m = line.match(IOS_RE);
  if (m) return { parts: m, ios: true };
  m = line.match(ANDROID_RE);
  if (m) return { parts: m, ios: false };
  return null;
}

function decideDayFirst(text: string): boolean {
  let dayFirst = false;
  let monthFirst = false;
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const h = matchHeader(line);
    if (!h) continue;
    const a = Number(h.parts[1]);
    const b = Number(h.parts[2]);
    if (a > 12 && b <= 12) dayFirst = true;
    if (b > 12 && a <= 12) monthFirst = true;
  }
  if (dayFirst && !monthFirst) return true;
  if (monthFirst && !dayFirst) return false;
  // Default to month-first (Android US) when ambiguous.
  return false;
}

export function parseWhatsAppExport(text: string): WhatsAppParseResult & WhatsAppMessage[] {
  const dayFirst = decideDayFirst(text);
  const lines = String(text ?? '').split(/\r?\n/);
  const messages: WhatsAppMessage[] = [];
  let skipped = 0;
  let badLines = 0;
  let current: WhatsAppMessage | null = null;

  const finalize = () => {
    if (current) {
      const { media, mediaName } = detectMedia(current.body);
      current.media = media;
      current.mediaName = mediaName;
      current.placeholder = mediaPlaceholder(media, mediaName);
      current.system = current.system || isSystemContent(current.body) || isSystemContent(current.sender);
      messages.push(current);
      current = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '');
    if (line.trim() === '') {
      if (current) current.body += '\n';
      continue;
    }
    const h = matchHeader(line);
    if (h) {
      finalize();
      const p = h.parts;
      const a = Number(p[1]);
      const b = Number(p[2]);
      const year = Number(p[3]);
      const hh = Number(p[4]);
      const mm = Number(p[5]);
      const ss = p[6] ? Number(p[6]) : 0;
      const ampm = p[7];
      const rest = (p[8] ?? '').trim();
      const dp = parseDateParts(a, b, year, dayFirst);
      if (!dp) {
        badLines++;
        skipped++;
        continue;
      }
      const iso = toIso(dp.year, dp.month, dp.day, hh, mm, ss, ampm);
      const dateStr = `${dp.year}-${String(dp.month).padStart(2, '0')}-${String(dp.day).padStart(2, '0')}`;
      const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}${ss ? ':' + String(ss).padStart(2, '0') : ''}${ampm ? ' ' + ampm.toUpperCase() : ''}`;

      // Split sender: body. System lines have no sender colon.
      let sender = '';
      let body = rest;
      let system = false;
      const colonIdx = rest.indexOf(':');
      // A colon is a sender separator only if it appears early and the left side is short.
      if (colonIdx > 0 && colonIdx <= 40) {
        const left = rest.slice(0, colonIdx).trim();
        const right = rest.slice(colonIdx + 1).trimStart();
        // Avoid treating "http://" or time-like prefixes as sender.
        if (!/^https?:\/\//i.test(left) && !/^\d/.test(left)) {
          sender = left;
          body = right;
        }
      }
      if (sender === '' || isSystemContent(rest)) {
        system = isSystemContent(rest) || sender === '';
        if (sender === '') {
          sender = 'System';
          body = rest;
        }
      }
      const { media, mediaName } = detectMedia(body);
      current = {
        timestamp: iso,
        date: dateStr,
        time: timeStr,
        sender,
        body,
        system,
        media,
        mediaName,
        placeholder: mediaPlaceholder(media, mediaName),
        raw: line,
      };
    } else {
      if (current) {
        current.body = current.body ? current.body + '\n' + line.trim() : line.trim();
      } else {
        badLines++;
        skipped++;
      }
    }
  }
  finalize();

  // Recompute media placeholders after body final (wrapped lines may add media).
  for (const m of messages) {
    const d = detectMedia(m.body);
    m.media = d.media;
    m.mediaName = d.mediaName;
    m.placeholder = mediaPlaceholder(d.media, d.mediaName);
    if (m.system === false && isSystemContent(m.body)) m.system = true;
  }

  const participants = Array.from(new Set(messages.filter((m) => !m.system && m.sender && m.sender !== 'System').map((m) => m.sender)));
  const timestamps = messages.map((m) => m.timestamp).filter(Boolean).sort();
  const result: any = messages;
  Object.assign(result, {
    messages,
    skipped,
    skippedLines: skipped,
    badLines,
    participants,
    participantCount: participants.length,
    chatName: participants[0] || 'WhatsApp import',
    startDate: timestamps[0] || null,
    endDate: timestamps[timestamps.length - 1] || null,
    dateRange: { start: timestamps[0] || null, end: timestamps[timestamps.length - 1] || null },
    messageCount: messages.length,
  });
  return result as WhatsAppParseResult & WhatsAppMessage[];
}

export const parseWhatsApp = parseWhatsAppExport;
export const parseWhatsAppChat = parseWhatsAppExport;
export const parseWhatsAppMessages = parseWhatsAppExport;
export const parseWaExport = parseWhatsAppExport;
export const parseWaChat = parseWhatsAppExport;
export const parseWhatsAppText = parseWhatsAppExport;

export function previewWhatsAppImport(text: string): WhatsAppPreview {
  const r = parseWhatsAppExport(text);
  return {
    chatName: r.chatName,
    messageCount: r.messageCount,
    startDate: r.startDate,
    endDate: r.endDate,
    participantCount: r.participantCount,
    participants: r.participants,
    skipped: r.skipped,
    badLines: r.badLines,
  };
}
export const previewWhatsApp = previewWhatsAppImport;
export const buildWhatsAppPreview = previewWhatsAppImport;
export const whatsappPreview = previewWhatsAppImport;

export function isDuplicateWhatsAppMessage(a: any, b: any): boolean {
  const ta = a?.timestamp ?? a?.date ?? a?.time ?? '';
  const tb = b?.timestamp ?? b?.date ?? b?.time ?? '';
  const ba = a?.body ?? a?.text ?? a?.message ?? '';
  const bb = b?.body ?? b?.text ?? b?.message ?? '';
  const ca = a?.contact ?? a?.contactName ?? a?.chatName ?? '';
  const cb = b?.contact ?? b?.contactName ?? b?.chatName ?? '';
  return String(ta) === String(tb) && String(ba).trim() === String(bb).trim() && String(ca) === String(cb);
}

export const isDuplicateImport = isDuplicateWhatsAppMessage;
export const isDuplicateWhatsAppImport = isDuplicateWhatsAppMessage;
export const isDuplicate = isDuplicateWhatsAppMessage;

export function deduplicateWhatsAppMessages(messages: any[]): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const m of messages || []) {
    const key = `${m?.timestamp ?? ''}|${String(m?.body ?? '').trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}
export const dedupWhatsAppMessages = deduplicateWhatsAppMessages;
export const uniqueWhatsAppMessages = deduplicateWhatsAppMessages;

export function skipDuplicateImports(messages: any[], existing: any[] = []): any[] {
  const existingKeys = new Set((existing || []).map((m) => `${m?.timestamp ?? ''}|${String(m?.body ?? '').trim()}`));
  return (messages || []).filter((m) => {
    const key = `${m?.timestamp ?? ''}|${String(m?.body ?? '').trim()}`;
    if (existingKeys.has(key)) return false;
    existingKeys.add(key);
    return true;
  });
}
export const skipDuplicates = skipDuplicateImports;
export const filterDuplicateImports = skipDuplicateImports;

export function getWhatsAppImportKey(message: any, contact?: any): string {
  return `${contact ?? ''}|${message?.timestamp ?? ''}|${String(message?.body ?? '').trim()}`;
}

export const whatsappImport = {
  parseWhatsAppExport,
  previewWhatsAppImport,
  isDuplicateWhatsAppMessage,
  deduplicateWhatsAppMessages,
  skipDuplicateImports,
};

export default parseWhatsAppExport;
