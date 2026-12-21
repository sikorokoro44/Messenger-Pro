export type ConnectionType = 'wifi' | 'cellular' | 'ethernet' | 'unknown';
export type ImageQuality = 'low' | 'standard' | 'high';

export interface DataSaverDecisionInput {
  dataSaverEnabled: boolean;
  connectionType: ConnectionType;
  isWifi: boolean;
  autoDownloadOnWifi: boolean;
}

export function detectConnectionType(): ConnectionType {
  const connection = (navigator as any)?.connection;
  if (!connection) return 'unknown';
  if (connection.type === 'wifi' || connection.type === 'ethernet') return connection.type;
  if (connection.type === 'cellular') return 'cellular';
  if (typeof connection.effectiveType === 'string') {
    // Effective types are only hints; treat 4g as likely wifi-like for decisions.
    return connection.effectiveType === '4g' ? 'wifi' : 'cellular';
  }
  return 'unknown';
}

export function isWifiConnection(connectionType: ConnectionType): boolean {
  return connectionType === 'wifi' || connectionType === 'ethernet';
}

export function shouldAutoDownloadMedia(input: DataSaverDecisionInput): boolean {
  if (input.dataSaverEnabled) return false;
  if (!input.isWifi && !input.autoDownloadOnWifi) return false;
  if (input.connectionType === 'cellular') return false;
  return true;
}

export function shouldSuggestDataSaver(connectionType: ConnectionType): boolean {
  return !isWifiConnection(connectionType);
}

export function imageQualityForDataSaver(enabled: boolean, baseQuality = 0.8): number {
  if (!enabled) return baseQuality;
  return Math.min(baseQuality, 0.55);
}

export function thumbnailLongEdgeForDataSaver(enabled: boolean): number {
  return enabled ? 320 : 640;
}

export function defaultDataSaverEnabled(connectionType: ConnectionType): boolean {
  // Off by default everywhere; mobile data only suggests it.
  return false;
}

export function formatSavedData(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function addSessionSavedBytes(storageKey: string, bytes: number): number {
  if (!Number.isFinite(bytes) || bytes <= 0) return readSessionSavedBytes(storageKey);
  const current = readSessionSavedBytes(storageKey);
  const next = current + bytes;
  try {
    sessionStorage.setItem(storageKey, String(next));
  } catch {
    // Ignore storage failures; the value is only informational.
  }
  return next;
}

export function readSessionSavedBytes(storageKey: string): number {
  try {
    const raw = sessionStorage.getItem(storageKey);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}
