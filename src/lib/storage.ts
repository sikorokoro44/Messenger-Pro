// Pure helpers for Messenger Pro storage and data use: download rules, cache
// sizes, storage management and battery guidance.

export const DOWNLOAD_RULES = ['always', 'wifi', 'never'] as const;
export type DownloadRule = (typeof DOWNLOAD_RULES)[number];

export function normalizeDownloadRule(value: unknown): DownloadRule {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'always' || raw === 'mobile' || raw === 'mobile_data' || raw === 'on') return 'always';
  if (raw === 'never' || raw === 'off' || raw === 'manual') return 'never';
  return 'wifi';
}

export function canAutoDownload(value: unknown, network: unknown, isPhoto = false): boolean {
  const rule = normalizeDownloadRule(value);
  const net = String(network ?? '').trim().toLowerCase();
  if (rule === 'never') return false;
  if (rule === 'always') return true;
  return net === 'wifi';
}

export function wifiOnlyDownloads(value: unknown): boolean {
  return normalizeDownloadRule(value) === 'wifi';
}

export interface StorageSettings {
  auto_download: DownloadRule;
  background_data: boolean;
  low_data_mode: boolean;
  photo_compression: boolean;
}

export function mergeStorageSettings(value: unknown): StorageSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (key: string, fallback = false): boolean => {
    const raw = record[key];
    if (raw === undefined || raw === null) return fallback;
    return raw === true || raw === 1 || raw === 'true';
  };
  return {
    auto_download: normalizeDownloadRule(record.auto_download),
    background_data: flag('background_data'),
    low_data_mode: flag('low_data_mode'),
    photo_compression: flag('photo_compression', true),
  };
}

export function formatBytes(value: unknown): string {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export interface CacheEntry {
  kind?: string;
  size_bytes?: number;
  [key: string]: unknown;
}

export function cacheReport(rows: readonly CacheEntry[] | null | undefined, limitBytes = 40 * 1024 * 1024): {
  total: number;
  by_kind: Record<string, number>;
  over_limit: boolean;
  text: string;
} {
  const byKind: Record<string, number> = { photo: 0, video: 0, audio: 0, file: 0 };
  let total = 0;
  for (const row of rows || []) {
    const kind = String(row.kind ?? 'file').toLowerCase();
    const size = Math.max(0, Number(row.size_bytes) || 0);
    byKind[kind] = (byKind[kind] ?? 0) + size;
    total += size;
  }
  return {
    total,
    by_kind: byKind,
    over_limit: total > limitBytes,
    text: `${formatBytes(total)} cached${total > limitBytes ? ', above the limit' : ''}`,
  };
}

export function freedBytes(rows: readonly CacheEntry[] | null | undefined): number {
  return (rows || []).reduce((sum, row) => sum + Math.max(0, Number(row.size_bytes) || 0), 0);
}

export function batteryAdvice(input: { low_data_mode?: boolean; background_data?: boolean; auto_download?: unknown } | null | undefined): string {
  const settings = input ?? {};
  if (settings.background_data) return 'Turn off background data to save battery';
  if (normalizeDownloadRule(settings.auto_download) === 'always') return 'Set downloads to Wi-Fi only to save battery';
  if (!settings.low_data_mode) return 'Turn on low data mode to save battery';
  return 'Battery settings already save power';
}

export function storagePressure(value: unknown): 'ok' | 'high' | 'full' {
  const used = Math.max(0, Number((value as { used_bytes?: number } | null)?.used_bytes) || 0);
  const limit = Math.max(1, Number((value as { limit_bytes?: number } | null)?.limit_bytes) || 40 * 1024 * 1024);
  const ratio = used / limit;
  if (ratio >= 1) return 'full';
  if (ratio >= 0.8) return 'high';
  return 'ok';
}
