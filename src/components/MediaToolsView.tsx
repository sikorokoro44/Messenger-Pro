import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useT } from '../i18n';

interface SummaryData {
  file_count: number;
  attachments_bytes: number;
  message_count: number;
}

interface CacheReport {
  total: number;
  by_kind: Record<string, number>;
  over_limit?: boolean;
  text?: string;
}

interface UsageData {
  cache: CacheReport;
  pressure?: string;
  advice?: string;
}

interface StorageSettings {
  auto_download: string;
  background_data: boolean;
  low_data_mode: boolean;
  photo_compression: boolean;
}

interface StorageSettingsResponse {
  settings: StorageSettings;
  cache?: CacheReport;
  advice?: string;
}

interface LimitsData {
  max_bytes: number;
  blocked_extensions: string[];
  kinds: string[];
}

interface TypesData {
  image?: string[];
  video?: string[];
  audio?: string[];
  document?: string[];
  archive?: string[];
  limits_mb?: Record<string, number>;
  image_limit?: number;
}

interface FileCheckResult {
  ok: boolean;
  kind: string;
  limitMb: number;
  reason: string | null;
  label?: string;
  size_text?: string;
  preview?: boolean;
}

interface JobRecord {
  id: string;
  direction?: string;
  filename: string;
  kind?: string;
  bytes_total?: number;
  bytes_done?: number;
  status: string;
  created_at?: string;
  updated_at?: string;
  progress?: { percent?: number; text?: string; complete?: boolean };
  resume?: { offset?: number; restart?: boolean };
}

interface VideoOptions {
  qualities?: string[];
  speeds?: number[];
  caption_formats?: string[];
  estimate?: { quality?: string; bitrateKbps?: number; estimatedMb?: number };
  trim_tips?: string;
}

interface AudioOptions {
  bitrates?: number[];
  forward_limit?: number;
  compression?: string;
}

interface ImageEditResult {
  ok: boolean;
  error?: string | null;
}

interface TrimResult {
  ok: boolean;
  start?: number;
  end?: number;
  reason?: string | null;
}

type LoadKey = 'usage' | 'settings' | 'limits' | 'jobs' | 'media';
const LOAD_KEYS: LoadKey[] = ['usage', 'settings', 'limits', 'jobs', 'media'];
const AUTO_OPTIONS = ['always', 'wifi', 'never'];
const ROTATION_OPTIONS = [0, 90, 180, 270];
const TYPE_GROUPS = ['image', 'video', 'audio', 'document', 'archive'] as const;
const KIND_TKEYS: Record<string, string> = {
  image: 'media.kind.image',
  photo: 'media.kind.photo',
  video: 'media.kind.video',
  audio: 'media.kind.audio',
  document: 'media.kind.document',
  archive: 'media.kind.archive',
  other: 'media.kind.other',
  file: 'media.kind.file',
};
const ADVICE_TKEYS: Record<string, string> = {
  'Turn off background data to save battery': 'media.settings.advice.background',
  'Set downloads to Wi-Fi only to save battery': 'media.settings.advice.wifi',
  'Turn on low data mode to save battery': 'media.settings.advice.lowData',
  'Battery settings already save power': 'media.settings.advice.good',
};

const initialLoading = (): Record<LoadKey, boolean> => {
  const out = {} as Record<LoadKey, boolean>;
  for (const key of LOAD_KEYS) out[key] = true;
  return out;
};

const initialErrors = (): Record<LoadKey, string> => {
  const out = {} as Record<LoadKey, string>;
  for (const key of LOAD_KEYS) out[key] = '';
  return out;
};

export const MediaToolsView: React.FC = () => {
  const t = useT();

  const [loading, setLoading] = useState<Record<LoadKey, boolean>>(initialLoading);
  const [errors, setErrors] = useState<Record<LoadKey, string>>(initialErrors);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [storageSettings, setStorageSettings] = useState<StorageSettings | null>(null);
  const [storageForm, setStorageForm] = useState<StorageSettings>({
    auto_download: 'wifi',
    background_data: false,
    low_data_mode: false,
    photo_compression: true,
  });
  const [autoDownload, setAutoDownload] = useState<Record<string, Record<string, boolean>>>({});
  const [autoDownloadBusy, setAutoDownloadBusy] = useState(false);
  const [storageAdvice, setStorageAdvice] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState(false);

  const [limits, setLimits] = useState<LimitsData | null>(null);
  const [typesData, setTypesData] = useState<TypesData | null>(null);

  const [jobs, setJobs] = useState<JobRecord[]>([]);

  const [videoOptions, setVideoOptions] = useState<VideoOptions | null>(null);
  const [audioOptions, setAudioOptions] = useState<AudioOptions | null>(null);

  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [fileCheck, setFileCheck] = useState<FileCheckResult | null>(null);

  const [imageRotate, setImageRotate] = useState('0');
  const [imageAnnotate, setImageAnnotate] = useState('');
  const [imageResult, setImageResult] = useState<ImageEditResult | null>(null);

  const [trimFile, setTrimFile] = useState<File | null>(null);
  const [trimDuration, setTrimDuration] = useState('');
  const [trimStart, setTrimStart] = useState('0');
  const [trimEnd, setTrimEnd] = useState('');
  const [trimResult, setTrimResult] = useState<TrimResult | null>(null);

  const formatSize = (bytes: unknown): string => {
    const value = Math.max(0, Number(bytes) || 0);
    const mb = value / (1024 * 1024);
    if (mb >= 1024) return t('media.unit.gb', { value: (mb / 1024).toFixed(2) });
    return t('media.unit.mb', { value: mb >= 10 ? String(Math.round(mb)) : mb.toFixed(1) });
  };

  const kindLabel = (kind: string): string => {
    const key = KIND_TKEYS[String(kind || '').toLowerCase()];
    return key ? t(key) : String(kind || '');
  };

  const statusLabel = (status: string): string =>
    ['queued', 'running', 'paused', 'done', 'failed', 'cancelled'].includes(status)
      ? t(`media.jobs.status.${status}`)
      : status;

  const directionLabel = (direction?: string): string => {
    const value = String(direction || '').toLowerCase();
    if (value === 'download') return t('media.jobs.direction.download');
    return t('media.jobs.direction.upload');
  };

  const autoLabel = (value: string): string => {
    if (value === 'always') return t('media.settings.auto.always');
    if (value === 'never') return t('media.settings.auto.never');
    return t('media.settings.auto.wifi');
  };

  const adviceLabel = (advice?: string): string =>
    t(ADVICE_TKEYS[String(advice || '')] || 'media.settings.advice.good');

  const checkResultLabel = (result: FileCheckResult): string => {
    if (result.ok) return t('media.check.ok');
    const raw = String(result.reason || '').toLowerCase();
    if (raw.includes('under') || raw.includes('larger')) return t('media.check.tooBig');
    if (raw.includes('not allowed') || raw.includes('extension')) return t('media.check.unsupported');
    if (raw.includes('empty')) return t('media.check.empty');
    if (raw.includes('no name')) return t('media.check.noName');
    return t('media.check.notOk');
  };

  const trimResultLabel = (result: TrimResult): string => {
    if (result.ok) {
      return t('media.video.trimOk', { start: Number(result.start) || 0, end: Number(result.end) || 0 });
    }
    const raw = String(result.reason || '').toLowerCase();
    if (raw.includes('length is not known')) return t('media.video.trimNoLength');
    if (raw.includes('end must come')) return t('media.video.trimOrder');
    if (raw.includes('past the video')) return t('media.video.trimPast');
    if (raw.includes('one second')) return t('media.video.trimMin');
    return t('media.video.trimError');
  };

  const setGroupLoading = (key: LoadKey, value: boolean): void => {
    setLoading((current) => ({ ...current, [key]: value }));
  };

  const setGroupError = (key: LoadKey, value: string): void => {
    setErrors((current) => ({ ...current, [key]: value }));
  };

  const loadGroup = async (key: LoadKey, work: () => Promise<void>): Promise<void> => {
    setGroupLoading(key, true);
    setGroupError(key, '');
    try {
      await work();
    } catch {
      setGroupError(key, t('media.loadError'));
    } finally {
      setGroupLoading(key, false);
    }
  };

  const loadUsage = (): Promise<void> =>
    loadGroup('usage', async () => {
      const [summaryData, usageData] = await Promise.all([
        apiFetch<SummaryData>('/api/storage/summary'),
        apiFetch<UsageData>('/api/storage/usage'),
      ]);
      setSummary(summaryData);
      setUsage(usageData);
      if (usageData.advice) setStorageAdvice(usageData.advice);
    });

  const loadSettings = (): Promise<void> =>
    loadGroup('settings', async () => {
      const data = await apiFetch<StorageSettingsResponse>('/api/storage/settings');
      setStorageSettings(data.settings);
      setStorageForm(data.settings);
      if (data.advice) setStorageAdvice(data.advice);
    });

  const loadAutoDownload = async (): Promise<void> => {
    try {
      const data = await apiFetch<{ settings: Record<string, Record<string, boolean>> }>('/api/media/auto-download');
      setAutoDownload(data.settings || {});
    } catch {
      // ignore
    }
  };

  const saveAutoDownload = async (): Promise<void> => {
    setAutoDownloadBusy(true);
    try {
      await apiFetch('/api/media/auto-download', { method: 'PUT', body: JSON.stringify({ settings: autoDownload }) });
      setNotice(t('media.autoDownload.saved'));
    } catch (e) {
      setActionError((e as Error).message || t('common.error'));
    } finally {
      setAutoDownloadBusy(false);
    }
  };

  const loadLimits = (): Promise<void> =>
    loadGroup('limits', async () => {
      const [limitsData, types] = await Promise.all([
        apiFetch<LimitsData>('/api/media/limits'),
        apiFetch<TypesData>('/api/media/types'),
      ]);
      setLimits(limitsData);
      setTypesData(types);
    });

  const loadJobs = (): Promise<void> =>
    loadGroup('jobs', async () => {
      const data = await apiFetch<{ jobs: JobRecord[] }>('/api/media/jobs');
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
    });

  const loadMediaTools = (): Promise<void> =>
    loadGroup('media', async () => {
      const [video, audio] = await Promise.all([
        apiFetch<VideoOptions>('/api/media/video/options'),
        apiFetch<AudioOptions>('/api/media/audio/options'),
      ]);
      setVideoOptions(video);
      setAudioOptions(audio);
    });

  useEffect(() => {
    void loadUsage();
    void loadSettings();
    void loadAutoDownload();
    void loadLimits();
    void loadJobs();
    void loadMediaTools();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('media.error'));
    } finally {
      setBusy('');
    }
  };

  const saveStorageSettings = async (): Promise<void> => {
    await runAction('storage-save', async () => {
      const data = await apiFetch<StorageSettingsResponse>('/api/storage/settings', {
        method: 'PUT',
        body: JSON.stringify(storageForm),
      });
      if (data.settings) {
        setStorageSettings(data.settings);
        setStorageForm(data.settings);
      }
      if (data.advice) setStorageAdvice(data.advice);
      setNotice(t('media.settings.saved'));
    });
  };

  const clearCache = async (): Promise<void> => {
    setConfirmClear(false);
    await runAction('clear-cache', async () => {
      const result = await apiFetch<{ freed_bytes?: number }>('/api/storage/cache', { method: 'DELETE' });
      await Promise.all([loadUsage(), loadSettings()]);
      setNotice(t('media.cache.freed', { size: formatSize(result.freed_bytes) }));
    });
  };

  const runFileCheck = async (): Promise<void> => {
    if (!pickedFile) {
      setActionError(t('media.check.chooseFirst'));
      return;
    }
    await runAction('file-check', async () => {
      const result = await apiFetch<FileCheckResult>('/api/media/check', {
        method: 'POST',
        body: JSON.stringify({ filename: pickedFile.name, size: pickedFile.size, mime: pickedFile.type }),
      });
      setFileCheck(result);
    });
  };

  const runJobAction = async (jobId: string, action: 'resume' | 'cancel'): Promise<void> => {
    await runAction(`job-${jobId}-${action}`, async () => {
      await apiFetch(`/api/media/jobs/${encodeURIComponent(jobId)}/action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await loadJobs();
      setNotice(t('media.jobs.updated'));
    });
  };

  const runImageEdit = async (): Promise<void> => {
    setBusy('image-edit');
    setActionError('');
    setImageResult(null);
    try {
      const result = await apiFetch<{ ok?: boolean; error?: string | null }>('/api/media/image/edit', {
        method: 'POST',
        body: JSON.stringify({ rotate: Number(imageRotate), annotate: imageAnnotate.trim() || undefined }),
      });
      setImageResult({ ok: result.ok !== false, error: result.error || null });
    } catch {
      setImageResult({ ok: false, error: 'invalid' });
    } finally {
      setBusy('');
    }
  };

  const pickTrimFile = (file: File | null): void => {
    setTrimFile(file);
    setTrimResult(null);
    if (!file) {
      setTrimDuration('');
      return;
    }
    try {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        const seconds = Number(video.duration);
        if (Number.isFinite(seconds) && seconds > 0) {
          setTrimDuration(String(Math.round(seconds * 10) / 10));
        }
        URL.revokeObjectURL(url);
      };
      video.onerror = () => URL.revokeObjectURL(url);
      video.src = url;
    } catch {
      // The user can still type the duration.
    }
  };

  const runVideoTrim = async (): Promise<void> => {
    setBusy('video-trim');
    setActionError('');
    setTrimResult(null);
    try {
      const result = await apiFetch<{ ok?: boolean; start?: number; end?: number; reason?: string | null }>('/api/media/video/trim', {
        method: 'POST',
        body: JSON.stringify({
          start: Number(trimStart) || 0,
          end: Number(trimEnd) || 0,
          duration: Number(trimDuration) || 0,
        }),
      });
      setTrimResult({ ok: Boolean(result.ok), start: result.start, end: result.end, reason: result.reason || null });
    } catch {
      setTrimResult({ ok: false, reason: 'invalid' });
    } finally {
      setBusy('');
    }
  };

  const renderState = (key: LoadKey, loader: () => Promise<void>, empty?: boolean) => {
    if (loading[key]) {
      return <p role="status" className="text-sm text-ink-2">{t('media.loading')}</p>;
    }
    if (errors[key]) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{errors[key]}</p>
          <button type="button" onClick={() => void loader()} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('media.retry')}
          </button>
        </div>
      );
    }
    if (empty) {
      return <p className="text-sm text-ink-3">{t('media.empty')}</p>;
    }
    return null;
  };

  const cache = usage?.cache;
  const byKind = cache?.by_kind || { photo: 0, video: 0, audio: 0, file: 0 };
  const cacheTotal = Number(cache?.total) || 0;
  const breakdownRows = [
    { key: 'photo', bytes: Number(byKind.photo) || 0 },
    { key: 'video', bytes: Number(byKind.video) || 0 },
    { key: 'audio', bytes: Number(byKind.audio) || 0 },
    { key: 'file', bytes: Number(byKind.file) || 0 },
  ];
  const maxKindBytes = Math.max(1, ...breakdownRows.map((row) => row.bytes));

  return (
    <div className="w-full space-y-4" data-testid="media-tools-view">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold">{t('media.title')}</h1>
        <p className="text-sm text-ink-2">{t('media.subtitle')}</p>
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

      {/* Storage overview */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.overview.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.overview.desc')}</p>
        </div>
        {renderState('usage', loadUsage, !loading.usage && !errors.usage && !summary && !usage)}
        {!loading.usage && !errors.usage && summary && usage && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-ink-3">{t('media.overview.total')}</div>
              <div className="text-2xl font-bold">{formatSize(cacheTotal)}</div>
              <div className="text-xs text-ink-2">
                {t('media.overview.savedFiles', {
                  count: Number(summary.file_count) || 0,
                  size: formatSize(summary.attachments_bytes),
                })}
              </div>
            </div>
            <div className="space-y-2">
              {breakdownRows.map((row) => (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-ink-2">{t(`media.overview.kind.${row.key}`)}</span>
                    <span className="font-medium">{formatSize(row.bytes)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${Math.max(0, Math.min(100, Math.round((row.bytes / maxKindBytes) * 100)))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            {usage.pressure && (
              <p className="text-xs text-ink-2">
                {t('media.overview.pressure')}: {t(`media.overview.pressure.${usage.pressure}`)}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Storage settings */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.settings.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.settings.desc')}</p>
        </div>
        {renderState('settings', loadSettings, !loading.settings && !errors.settings && !storageSettings)}
        {!loading.settings && !errors.settings && storageSettings && (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('media.settings.autoDownload')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={storageForm.auto_download}
                onChange={(e) => setStorageForm({ ...storageForm, auto_download: e.target.value })}
              >
                {AUTO_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {autoLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span>
                <span className="block text-sm font-medium">{t('media.settings.photoCompression')}</span>
                <span className="block text-xs text-ink-3">{t('media.settings.photoCompressionNote')}</span>
              </span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={storageForm.photo_compression}
                onChange={(e) => setStorageForm({ ...storageForm, photo_compression: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('media.settings.lowDataMode')}</span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={storageForm.low_data_mode}
                onChange={(e) => setStorageForm({ ...storageForm, low_data_mode: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('media.settings.backgroundData')}</span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={storageForm.background_data}
                onChange={(e) => setStorageForm({ ...storageForm, background_data: e.target.checked })}
              />
            </label>
            <button
              type="button"
              onClick={() => void saveStorageSettings()}
              disabled={busy === 'storage-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'storage-save' ? t('media.saving') : t('media.save')}
            </button>
            {(storageAdvice || storageSettings) && (
              <p className="text-xs text-ink-2">{adviceLabel(storageAdvice)}</p>
            )}
          </div>
        )}
      </section>

      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.autoDownload.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.autoDownload.desc')}</p>
        </div>
        <div className="space-y-3">
          {['photo', 'audio', 'video', 'document'].map((kind) => (
            <div key={kind} className="rounded-xl border border-line p-3 space-y-2">
              <div className="text-sm font-medium">{t(`media.autoDownload.kind.${kind}`)}</div>
              <div className="flex flex-wrap gap-2">
                {['wifi', 'mobile', 'roaming', 'never'].map((net) => (
                  <label key={net} className="flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(autoDownload?.[kind]?.[net])}
                      onChange={(e) => setAutoDownload((prev) => ({
                        ...prev,
                        [kind]: { ...(prev?.[kind] || {}), [net]: e.target.checked },
                      }))}
                    />
                    {t(`media.autoDownload.net.${net}`)}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => void saveAutoDownload()}
            disabled={autoDownloadBusy}
            className="btn btn-primary min-h-[48px] w-full text-sm"
          >
            {autoDownloadBusy ? t('media.saving') : t('media.save')}
          </button>
        </div>
      </section>

      {/* Cache */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.cache.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.cache.desc')}</p>
        </div>
        {renderState('usage', loadUsage)}
        {!loading.usage && !errors.usage && cache && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-ink-3">{t('media.cache.size')}</div>
              <div className="text-xl font-bold">{formatSize(cache.total)}</div>
              {cacheTotal <= 0 && <div className="text-xs text-ink-3">{t('media.cache.empty')}</div>}
            </div>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={busy === 'clear-cache' || cacheTotal <= 0}
              className="btn btn-secondary min-h-[48px] w-full text-sm"
            >
              {busy === 'clear-cache' ? t('media.saving') : t('media.cache.clear')}
            </button>
          </div>
        )}
      </section>

      {/* Limits and types */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.limits.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.limits.desc')}</p>
        </div>
        {renderState('limits', loadLimits, !loading.limits && !errors.limits && !limits && !typesData)}
        {!loading.limits && !errors.limits && limits && typesData && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-ink-3">{t('media.limits.maxSize')}</div>
              <div className="text-xl font-bold">{formatSize(limits.max_bytes)}</div>
            </div>
            {limits.blocked_extensions?.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs text-ink-3">{t('media.limits.blocked')}</div>
                <div className="flex flex-wrap gap-1">
                  {limits.blocked_extensions.map((ext) => (
                    <span key={ext} className="text-xs px-2 py-1 rounded-full border border-red-200 text-red-700 dark:text-red-300">
                      {ext}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <div className="text-xs text-ink-3">{t('media.limits.supported')}</div>
              {TYPE_GROUPS.map((group) => {
                const list = (typesData[group] || []) as string[];
                return (
                  <div key={group} className="space-y-1">
                    <div className="text-xs font-medium">{t(`media.types.${group}`)}</div>
                    {list.length === 0 ? (
                      <div className="text-xs text-ink-3">{t('media.types.empty')}</div>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {list.map((ext) => (
                          <span key={`${group}-${ext}`} className="text-xs px-2 py-1 rounded-full border border-line">
                            {ext}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Check a file */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.check.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.check.desc')}</p>
        </div>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{t('media.check.choose')}</span>
          <input
            type="file"
            className="block w-full text-sm min-h-[48px]"
            onChange={(e) => {
              const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
              setPickedFile(file);
              setFileCheck(null);
            }}
          />
        </label>
        {pickedFile && (
          <p className="text-xs text-ink-2 break-all">
            {pickedFile.name} · {formatSize(pickedFile.size)}
          </p>
        )}
        <button
          type="button"
          onClick={() => void runFileCheck()}
          disabled={busy === 'file-check'}
          className="btn btn-primary min-h-[48px] w-full text-sm"
        >
          {busy === 'file-check' ? t('media.check.working') : t('media.check.button')}
        </button>
        {fileCheck && (
          <div
            role="status"
            className={`p-3 rounded-xl border text-sm ${
              fileCheck.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="font-semibold">{checkResultLabel(fileCheck)}</div>
            <div className="text-xs mt-1">{t('media.check.kind', { kind: kindLabel(fileCheck.kind) })}</div>
            <div className="text-xs">{t('media.check.limit', { size: formatSize(Number(fileCheck.limitMb) * 1024 * 1024) })}</div>
          </div>
        )}
      </section>

      {/* Transfer queue */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.jobs.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.jobs.desc')}</p>
        </div>
        {renderState('jobs', loadJobs, !loading.jobs && !errors.jobs && jobs.length === 0)}
        {!loading.jobs && !errors.jobs && jobs.length > 0 && (
          <ul className="space-y-2">
            {jobs.map((job) => {
              const percent = Math.max(0, Math.min(100, Number(job.progress?.percent) || 0));
              const total = Number(job.bytes_total) || 0;
              const status = String(job.status || 'queued');
              const canRetry = status === 'failed';
              const canResume = status === 'paused';
              const canCancel = status === 'queued' || status === 'running' || status === 'paused';
              return (
                <li key={job.id} className="rounded-xl border border-line p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold break-all">{job.filename}</div>
                      <div className="text-xs text-ink-2">
                        {directionLabel(job.direction)} · {kindLabel(job.kind || 'file')}
                      </div>
                    </div>
                    <span className="text-xs shrink-0 px-2 py-1 rounded-full border border-line">{statusLabel(status)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface)] overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${percent}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-ink-2">
                    <span>{total <= 0 ? t('media.jobs.waiting') : t('media.jobs.percent', { percent })}</span>
                    <span>{formatSize(job.bytes_total)}</span>
                  </div>
                  {(canRetry || canResume || canCancel) && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      {(canRetry || canResume) && (
                        <button
                          type="button"
                          onClick={() => void runJobAction(job.id, 'resume')}
                          disabled={busy === `job-${job.id}-resume`}
                          className="btn btn-primary min-h-[44px] flex-1 text-xs"
                        >
                          {busy === `job-${job.id}-resume`
                            ? t('media.saving')
                            : canRetry
                              ? t('media.jobs.retry')
                              : t('media.jobs.resume')}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => void runJobAction(job.id, 'cancel')}
                          disabled={busy === `job-${job.id}-cancel`}
                          className="btn btn-secondary min-h-[44px] flex-1 text-xs"
                        >
                          {busy === `job-${job.id}-cancel` ? t('media.saving') : t('media.jobs.cancel')}
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Media tools */}
      <section className="card p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold">{t('media.tools.title')}</h2>
          <p className="text-xs text-ink-2">{t('media.tools.desc')}</p>
        </div>
        {renderState('media', loadMediaTools, !loading.media && !errors.media && !videoOptions && !audioOptions)}
        {!loading.media && !errors.media && videoOptions && (
          <div className="space-y-2 rounded-xl border border-line p-3">
            <h3 className="text-sm font-semibold">{t('media.video.optionsTitle')}</h3>
            <div className="space-y-1">
              <div className="text-xs text-ink-3">{t('media.video.qualities')}</div>
              <div className="flex flex-wrap gap-1">
                {(videoOptions.qualities || []).map((quality) => (
                  <span key={quality} className="text-xs px-2 py-1 rounded-full border border-line">{quality}</span>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-ink-3">{t('media.video.captions')}</div>
              <div className="flex flex-wrap gap-1">
                {(videoOptions.caption_formats || []).map((format) => (
                  <span key={format} className="text-xs px-2 py-1 rounded-full border border-line">{format}</span>
                ))}
              </div>
            </div>
            <p className="text-xs text-ink-2">{t('media.video.trimTip')}</p>
          </div>
        )}

        {renderAudioOptions(audioOptions, t)}

        {/* Image edit plan */}
        <div className="space-y-3 rounded-xl border border-line p-3">
          <h3 className="text-sm font-semibold">{t('media.image.title')}</h3>
          <p className="text-xs text-ink-2">{t('media.image.desc')}</p>
          <label className="block space-y-1">
            <span className="text-xs font-medium">{t('media.image.rotate')}</span>
            <select
              className="input min-h-[48px] w-full text-base"
              value={imageRotate}
              onChange={(e) => setImageRotate(e.target.value)}
            >
              {ROTATION_OPTIONS.map((deg) => (
                <option key={deg} value={deg}>{t('media.image.degrees', { degrees: deg })}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium">{t('media.image.annotate')}</span>
            <input
              className="input min-h-[48px] w-full text-base"
              value={imageAnnotate}
              maxLength={160}
              onChange={(e) => setImageAnnotate(e.target.value)}
              placeholder={t('media.image.annotatePlaceholder')}
            />
          </label>
          <button
            type="button"
            onClick={() => void runImageEdit()}
            disabled={busy === 'image-edit'}
            className="btn btn-primary min-h-[48px] w-full text-sm"
          >
            {busy === 'image-edit' ? t('media.image.working') : t('media.image.button')}
          </button>
          {imageResult && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-sm ${
                imageResult.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              }`}
            >
              {imageResult.ok ? t('media.image.ok') : t('media.image.invalid')}
              {imageResult.ok && <div className="text-xs mt-1">{t('media.image.metadataNote')}</div>}
            </div>
          )}
        </div>

        {/* Video trim plan */}
        <div className="space-y-3 rounded-xl border border-line p-3">
          <h3 className="text-sm font-semibold">{t('media.video.trimTitle')}</h3>
          <p className="text-xs text-ink-2">{t('media.video.trimDesc')}</p>
          <label className="block space-y-1">
            <span className="text-xs font-medium">{t('media.video.choose')}</span>
            <input
              type="file"
              accept="video/*"
              className="block w-full text-sm min-h-[48px]"
              onChange={(e) => pickTrimFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
            />
          </label>
          {trimFile && <p className="text-xs text-ink-2 break-all">{trimFile.name}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('media.video.duration')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="decimal"
                value={trimDuration}
                onChange={(e) => setTrimDuration(e.target.value)}
                placeholder={t('media.video.secondsPlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('media.video.start')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="decimal"
                value={trimStart}
                onChange={(e) => setTrimStart(e.target.value)}
                placeholder={t('media.video.secondsPlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('media.video.end')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                inputMode="decimal"
                value={trimEnd}
                onChange={(e) => setTrimEnd(e.target.value)}
                placeholder={t('media.video.secondsPlaceholder')}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void runVideoTrim()}
            disabled={busy === 'video-trim'}
            className="btn btn-primary min-h-[48px] w-full text-sm"
          >
            {busy === 'video-trim' ? t('media.video.working') : t('media.video.trimButton')}
          </button>
          {trimResult && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-sm ${
                trimResult.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
              }`}
            >
              {trimResultLabel(trimResult)}
            </div>
          )}
        </div>
      </section>

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('media.cache.confirmTitle')}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('media.cache.confirmTitle')}</h2>
            <p className="text-sm text-ink-2">{t('media.cache.confirmBody')}</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void clearCache()}
                className="btn btn-primary min-h-[52px] w-full text-sm"
              >
                {t('media.cache.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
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

function renderAudioOptions(audioOptions: AudioOptions | null, t: (key: string, vars?: Record<string, string | number>) => string) {
  if (!audioOptions) return null;
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <h3 className="text-sm font-semibold">{t('media.audio.optionsTitle')}</h3>
      <div className="space-y-1">
        <div className="text-xs text-ink-3">{t('media.audio.bitrates')}</div>
        <div className="flex flex-wrap gap-1">
          {(audioOptions.bitrates || []).map((rate) => (
            <span key={rate} className="text-xs px-2 py-1 rounded-full border border-line">{t('media.audio.kbps', { rate })}</span>
          ))}
        </div>
      </div>
      <div className="text-xs text-ink-2">
        {t('media.audio.forwardLimit', { count: Number(audioOptions.forward_limit) || 0 })}
      </div>
      <p className="text-xs text-ink-2">{t('media.audio.compression')}</p>
    </div>
  );
}

export default MediaToolsView;
