// Pure helpers for the Messenger Pro extra features (1001-1027) that go
// beyond the frozen 1,000 item list. These focus on low data, trust and
// everyday money and safety needs in southern Africa.

export const DATA_MODES = ['auto', 'text_only', 'low'] as const;
export type DataMode = (typeof DATA_MODES)[number];

export function normalizeDataMode(value: unknown, fallback: DataMode = 'auto'): DataMode {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'text' || raw === 'text_only' || raw === 'text-only') return 'text_only';
  if (raw === 'low' || raw === 'data_saver' || raw === 'saver') return 'low';
  if (raw === 'auto' || raw === 'normal') return 'auto';
  return fallback;
}

export function shouldLoadImage(mode: unknown, onWifi: boolean): boolean {
  const value = normalizeDataMode(mode);
  if (value === 'auto') return true;
  if (value === 'text_only') return false;
  return onWifi;
}

export const DAY_BUDGET_CHOICES_MB = [50, 100, 250, 500, 0];

export function normalizeBudgetMb(value: unknown): number {
  const mb = Math.round(Number(value) || 0);
  return DAY_BUDGET_CHOICES_MB.includes(mb) ? mb : 0;
}

export function budgetState(usedMb: unknown, budgetMb: unknown): { used: number; budget: number; left: number; over: boolean; warning: string | null } {
  const used = Math.max(0, Math.round(Number(usedMb) || 0));
  const budget = normalizeBudgetMb(budgetMb);
  if (budget === 0) return { used, budget, left: -1, over: false, warning: null };
  const left = Math.max(0, budget - used);
  const over = used >= budget;
  const warning = over ? 'You have used your data for today' : left <= Math.round(budget * 0.2) ? 'Your data for today is almost finished' : null;
  return { used, budget, left, over, warning };
}

export function formatMb(mb: unknown): string {
  const value = Math.max(0, Number(mb) || 0);
  if (value >= 1024) return `${(value / 1024).toFixed(1)} GB`;
  return `${Math.round(value)} MB`;
}

// Calls
export const CALL_MODES = ['video', 'audio', 'audio_low'] as const;

export function chooseCallMode(connection: { network?: string | null; kbps?: number | null; dataMode?: string | null }): string {
  const network = String(connection.network ?? '').toLowerCase();
  const kbps = Number(connection.kbps ?? 0);
  if (normalizeDataMode(connection.dataMode) !== 'auto') return 'audio_low';
  if (network === '2g' || (kbps > 0 && kbps < 120)) return 'audio_low';
  if (network === '3g' || (kbps > 0 && kbps < 600)) return 'audio';
  return 'video';
}

export function shouldUseSmsFallback(online: boolean, lastFailureAt: unknown, now: Date = new Date(), waitSeconds = 60): boolean {
  if (online) return false;
  const failed = Date.parse(String(lastFailureAt ?? ''));
  if (!Number.isFinite(failed)) return true;
  return now.getTime() - failed >= waitSeconds * 1000;
}

// Offline queue summary
export interface QueueItem {
  status?: string | null;
}

export function queueSummary(items: readonly QueueItem[]): { waiting: number; sending: number; failed: number; text: string } {
  let waiting = 0;
  let sending = 0;
  let failed = 0;
  for (const item of items) {
    const status = String(item.status ?? 'queued');
    if (status === 'failed') failed += 1;
    else if (status === 'sending') sending += 1;
    else waiting += 1;
  }
  const parts: string[] = [];
  if (waiting) parts.push(`${waiting} waiting`);
  if (sending) parts.push(`${sending} sending`);
  if (failed) parts.push(`${failed} failed`);
  return { waiting, sending, failed, text: parts.length ? parts.join(', ') : 'Nothing is waiting' };
}

// Storage and photos
export function cleanupPlan(cacheMb: unknown, mediaMb: unknown): { totalMb: number; steps: string[] } {
  const cache = Math.max(0, Number(cacheMb) || 0);
  const media = Math.max(0, Number(mediaMb) || 0);
  const steps: string[] = [];
  if (cache > 50) steps.push('Clear the cache to free space');
  if (media > 500) steps.push('Delete media you no longer need');
  steps.push('Photos are compressed before upload');
  return { totalMb: cache + media, steps };
}

export const COMPRESSION_LEVELS = ['small', 'balanced', 'sharp'] as const;

export function compressionQuality(level: unknown): number {
  const raw = String(level ?? '').trim().toLowerCase();
  if (raw === 'small' || raw === 'low') return 50;
  if (raw === 'sharp' || raw === 'high') return 90;
  return 70;
}

// Sharing and devices
export function appShareText(baseUrl: unknown): string {
  const base = String(baseUrl ?? '').trim() || 'https://messenger-pro-web.onrender.com';
  return `Chat with me on Messenger Pro. It uses little data and keeps your chats private. ${base}`;
}

export const MAX_DEVICES = 3;

export function canAddDevice(count: unknown): { allowed: boolean; max: number; reason: string | null } {
  const used = Math.max(0, Math.round(Number(count) || 0));
  if (used >= MAX_DEVICES) return { allowed: false, max: MAX_DEVICES, reason: `You can sign in on up to ${MAX_DEVICES} phones. Remove one first.` };
  return { allowed: true, max: MAX_DEVICES, reason: null };
}

export function simChanged(stored: unknown, current: unknown): boolean {
  const a = String(stored ?? '').trim();
  const b = String(current ?? '').trim();
  if (!a || !b) return false;
  return a !== b;
}

// Recovery and safety
export function validateRecoveryContact(contactUserId: unknown, ownerId: unknown): string | null {
  const id = String(contactUserId ?? '').trim();
  if (!id) return 'Choose a person you trust';
  if (id === String(ownerId ?? '').trim()) return 'Choose another person';
  return null;
}

export const EMERGENCY_LIMIT = 5;

export function emergencyTargets(ids: readonly unknown[]): { ok: boolean; targets: string[]; error: string | null } {
  const unique = Array.from(new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean)));
  if (unique.length === 0) return { ok: false, targets: [], error: 'Choose at least one person' };
  if (unique.length > EMERGENCY_LIMIT) return { ok: false, targets: unique.slice(0, EMERGENCY_LIMIT), error: `Choose up to ${EMERGENCY_LIMIT} people` };
  return { ok: true, targets: unique, error: null };
}

export const SAFETY_CHECK_MINUTES = [15, 30, 60, 180];

export function normalizeSafetyMinutes(value: unknown): number {
  const minutes = Math.round(Number(value) || 0);
  return SAFETY_CHECK_MINUTES.includes(minutes) ? minutes : 30;
}

export function safetyCheckDue(dueAt: unknown, now: Date = new Date()): boolean {
  const due = Date.parse(String(dueAt ?? ''));
  if (!Number.isFinite(due)) return false;
  return due <= now.getTime();
}

// Money and trading
export const CURRENCIES = ['SZL', 'ZAR', 'USD'];

export function normalizeCurrency(value: unknown, fallback = 'SZL'): string {
  const raw = String(value ?? '').trim().toUpperCase();
  return CURRENCIES.includes(raw) ? raw : fallback;
}

export function formatMoney(cents: unknown, currency: unknown = 'SZL'): string {
  const amount = Math.max(0, Number(cents) || 0) / 100;
  return `${normalizeCurrency(currency)} ${amount.toFixed(2)}`;
}

export function parseMoneyToCents(value: unknown): number {
  const raw = String(value ?? '').replace(/[^0-9.]/g, '');
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 100);
}

export function listingError(title: unknown, priceCents: unknown): string | null {
  const name = String(title ?? '').trim();
  if (name.length < 3) return 'Give the item a name';
  if (name.length > 80) return 'Keep the name under 80 letters';
  if (Math.round(Number(priceCents) || 0) <= 0) return 'Add a price';
  return null;
}

export function priceListTotal(items: readonly { qty?: unknown; price_cents?: unknown }[]): number {
  return items.reduce((sum, item) => {
    const qty = Math.max(1, Math.round(Number(item.qty) || 1));
    const price = Math.max(0, Math.round(Number(item.price_cents) || 0));
    return sum + qty * price;
  }, 0);
}

export function collectionTally(contributions: readonly { amount_cents?: unknown }[], targetCents: unknown): { total: number; target: number; left: number; done: boolean; text: string } {
  const total = contributions.reduce((sum, row) => sum + Math.max(0, Math.round(Number(row.amount_cents) || 0)), 0);
  const target = Math.max(0, Math.round(Number(targetCents) || 0));
  const left = Math.max(0, target - total);
  return { total, target, left, done: target > 0 && total >= target, text: `${formatMoney(total)} of ${formatMoney(target)}` };
}

export function nextMeeting(dayOfMonth: unknown, now: Date = new Date()): string {
  const day = Math.min(28, Math.max(1, Math.round(Number(dayOfMonth) || 1)));
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day, 12, 0, 0));
  if (date.getTime() < now.getTime()) date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 10);
}

// Language and habits
export const SISWATI_QUICK_REPLIES = ['Sawubona', 'Ngiyabonga', 'Ngicela ungiphindzele', 'Ngingakusita nini?', 'Sengiyafika', 'Ngiyacolisa'];

export const STATUS_TEMPLATES = ['Busy', 'At work', 'Driving', 'In a meeting', 'At church', 'Sleeping'];

export const DATA_TIPS = [
  'Turn on low data mode before you open photos',
  'Use text only when your data is low',
  'Download on wifi when you can',
  'A voice call uses less data than a video call',
  'Send photos with the small setting',
];

export function nightSaverActive(windowStart: unknown, windowEnd: unknown, now: Date = new Date()): boolean {
  const start = Math.round(Number(windowStart) || 22);
  const end = Math.round(Number(windowEnd) || 6);
  const hour = now.getHours();
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export function callBackReply(senderName: unknown): string {
  const name = String(senderName ?? '').trim();
  return name ? `I cannot call now, ${name}. Please send a message.` : 'I cannot call now. Please send a message.';
}

export function missedCallNudge(callerName: unknown): string {
  const name = String(callerName ?? '').trim();
  return name ? `${name} tried to call you` : 'Someone tried to call you';
}

export function scamReportSummary(input: { link?: unknown; sender?: unknown; note?: unknown }): { flagged: boolean; text: string } {
  const link = String(input.link ?? '').trim();
  const note = String(input.note ?? '').trim();
  const short = /bit\.ly|tinyurl|t\.co|is\.gd/i.test(link);
  const risky = short || /prize|winner|airtime|congratulations|urgent/i.test(note);
  return {
    flagged: risky,
    text: risky ? 'This message looks like a scam. Do not send money or codes.' : 'Report saved for review.',
  };
}

export function panicPlanSteps(): string[] {
  return ['End all other sessions', 'Turn off app lock and clear the PIN', 'Ask for the account to be frozen'];
}
