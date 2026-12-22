// Pure helpers for Messenger Pro business tools.

export const CATALOGUE_LIMIT = 100;
export const BUSINESS_CATEGORIES = ['retail', 'food', 'services', 'beauty', 'transport', 'health', 'education', 'other'];

export interface BusinessProfile {
  name: string;
  category: string;
  description: string;
  address: string;
  hours: string;
}

export function businessName(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function normalizeCategory(value: unknown): string {
  const raw = String(value ?? '').trim().toLowerCase();
  return BUSINESS_CATEGORIES.includes(raw) ? raw : 'other';
}

export function normalizeBusiness(value: unknown): BusinessProfile {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    name: businessName(record.name),
    category: normalizeCategory(record.category),
    description: String(record.description ?? '').replace(/\s+/g, ' ').trim().slice(0, 500),
    address: String(record.address ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
    hours: String(record.hours ?? '').replace(/\s+/g, ' ').trim().slice(0, 120),
  };
}

export function businessError(value: unknown): string | null {
  const profile = normalizeBusiness(value);
  if (!profile.name) return 'Add the business name';
  if (profile.description.length > 0 && profile.description.length < 10) return 'The description is too short';
  return null;
}

export function formatPrice(cents: unknown, currency = 'SZL'): string {
  const amount = Math.max(0, Math.round(Number(cents) || 0));
  const code = String(currency ?? 'SZL').trim().toUpperCase().slice(0, 3) || 'SZL';
  return `${code} ${(amount / 100).toFixed(2)}`;
}

export function parsePrice(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.round(value * 100));
  const raw = String(value ?? '').replace(/[^0-9.,]/g, '').replace(',', '.');
  if (!raw) return null;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

export interface CatalogueItem {
  id?: string;
  name?: string;
  price_cents?: number;
  currency?: string;
  image_path?: string;
  available?: number;
  [key: string]: unknown;
}

export function catalogueError(value: unknown, existing = 0): string | null {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const name = String(record.name ?? '').trim();
  if (!name) return 'Add the item name';
  if (existing >= CATALOGUE_LIMIT) return `You can list ${CATALOGUE_LIMIT} items`;
  if (parsePrice(record.price ?? record.price_cents) === null) return 'Add a price';
  return null;
}

export function normalizeCatalogueItem(value: unknown): { name: string; price_cents: number; currency: string; image_path: string } {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    name: String(record.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
    price_cents: parsePrice(record.price ?? record.price_cents) ?? 0,
    currency: String(record.currency ?? 'SZL').toUpperCase().slice(0, 3),
    image_path: String(record.image_path ?? '').trim().slice(0, 300),
  };
}

export function availableItems(rows: readonly CatalogueItem[] | null | undefined): CatalogueItem[] {
  return (rows || []).filter((row) => row.available === undefined || Number(row.available) === 1);
}

export function catalogueLine(item: CatalogueItem): string {
  return `${String(item.name ?? 'Item')} - ${formatPrice(item.price_cents, item.currency)}`;
}

export function awayText(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
}

export function autoReplyFor(kind: unknown, input: { away?: unknown; greeting?: unknown; enabled?: unknown } | null | undefined): string | null {
  const mode = String(kind ?? '').trim().toLowerCase();
  const settings = input ?? {};
  if (settings.enabled === false || settings.enabled === 0) return null;
  if (mode === 'away') return awayText(settings.away) || null;
  if (mode === 'greeting') return awayText(settings.greeting) || null;
  return null;
}

export function businessSearch(rows: readonly BusinessProfile[] | null | undefined, query: unknown): BusinessProfile[] {
  const words = String(query ?? '').trim().toLowerCase();
  if (!words) return (rows || []).slice();
  return (rows || []).filter((row) => `${row.name} ${row.category} ${row.description} ${row.address} ${row.hours}`.toLowerCase().includes(words));
}

export function businessStats(messages: Array<Record<string, unknown>> | null | undefined): { total: number; today: number; customers: number } {
  const list = messages || [];
  const today = new Date().toISOString().slice(0, 10);
  const people: string[] = [];
  for (const row of list) {
    const id = String(row.sender_id ?? '');
    if (id && !people.includes(id)) people.push(id);
  }
  return {
    total: list.length,
    today: list.filter((row) => String(row.created_at ?? '').slice(0, 10) === today).length,
    customers: people.length,
  };
}
