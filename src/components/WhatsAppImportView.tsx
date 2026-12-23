import React, { useEffect, useMemo, useState } from 'react';
import { Upload, FileText, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useT } from '../i18n';
import { parseWhatsAppExport, previewWhatsAppImport, skipDuplicateImports } from '../lib/whatsappImport';
import type { ConversationSummary } from '../lib/types';

interface Props {
  currentUser: { id: string };
  onImported?: () => void;
}

export const WhatsAppImportView: React.FC<Props> = ({ currentUser, onImported }) => {
  const t = useT();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState(0);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ conversations: ConversationSummary[] }>('/api/conversations')
      .then((r) => setConversations(r.conversations || []))
      .catch(() => setConversations([]));
  }, []);

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return previewWhatsAppImport(text);
    } catch {
      return null;
    }
  }, [text]);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return parseWhatsAppExport(text);
    } catch {
      return null;
    }
  }, [text]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError(t('File is too large. Choose a file up to 20 MB.'));
      return;
    }
    setFileName(file.name);
    setError(null);
    setResult(null);
    setParsing(true);
    setParseProgress(0);
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable) setParseProgress(Math.round((ev.loaded / ev.total) * 50));
    };
    reader.onload = () => {
      setParseProgress(50);
      // Defer parsing so the phone stays responsive.
      window.setTimeout(() => {
        try {
          setText(String(reader.result || ''));
        } catch {
          setError(t('Could not read the file.'));
        }
        setParseProgress(100);
        setParsing(false);
      }, 0);
    };
    reader.onerror = () => {
      setError(t('Could not read the file.'));
      setParsing(false);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!parsed || !parsed.messages.length) {
      setError(t('Nothing to import.'));
      return;
    }
    if (!selectedConversationId) {
      setError(t('Choose a chat first.'));
      return;
    }
    setImporting(true);
    setError(null);
    setResult(null);
    try {
      const convId = selectedConversationId;
      let existing: any[] = [];
      try {
        const msgRes = await apiFetch<{ messages: any[] }>(`/api/conversations/${convId}/messages?limit=200`);
        existing = msgRes.messages || [];
      } catch {
        existing = [];
      }
      const toImport = skipDuplicateImports(parsed.messages, existing);
      let count = 0;
      for (const m of toImport) {
        await apiFetch(`/api/conversations/${convId}/messages`, {
          method: 'POST',
          body: JSON.stringify({
            body: m.body || m.placeholder || '',
            msg_type: 'text',
            metadata: { imported: true, source: 'whatsapp', original_timestamp: m.timestamp, system: m.system },
          }),
        });
        count++;
      }
      const storageKey = `mp_wa_imported_${currentUser.id}_${selectedConversationId}`;
      try {
        const prev = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
        const next = Array.from(new Set([...(prev || []), ...toImport.map((m) => `${m.timestamp}|${String(m.body || '').trim()}`)]));
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      setResult(t('Import complete.') + ` ${count} ${t('Imported').toLowerCase()}.`);
      onImported?.();
    } catch (err) {
      setError(t('Import failed. Please try again.'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">{t('Move from WhatsApp')}</h1>
      <p className="text-xs text-ink-3">{t('Import runs on this phone. The file is not uploaded.')}</p>

      <div className="card p-4 space-y-3">
        <div className="text-xs font-semibold">{t('Export chat in WhatsApp, then pick the .txt file here.')}</div>
        <ol className="text-xs text-ink-2 list-decimal pl-5 space-y-1">
          <li>{t('Step 1: In WhatsApp, open the chat, tap menu, Export chat.')}</li>
          <li>{t('Step 2: Pick the .txt file here.')}</li>
          <li>{t('Step 3: Check what was found.')}</li>
          <li>{t('Step 4: Import.')}</li>
        </ol>
      </div>

      <div className="card p-4 space-y-3">
        <label className="btn btn-secondary text-xs cursor-pointer inline-flex items-center gap-2">
          <Upload className="w-4 h-4" /> {t('Choose export file')}
          <input
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>
        {fileName && <div className="text-xs text-ink-3">{fileName}</div>}
        {parsing && <div className="text-xs text-ink-3">{t('Reading file…')} {parseProgress}%</div>}
        <div>
          <label className="field-label">{t('Or paste export text')}</label>
          <textarea
            className="input text-xs font-mono"
            rows={6}
            value={text}
            onChange={(e) => { setText(e.target.value); setFileName(''); setError(null); setResult(null); }}
            placeholder={t('Paste WhatsApp export text here')}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {preview && (
        <div className="card p-4 space-y-2">
          <div className="text-sm font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4" /> {t('Preview')}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-ink-3">{t('Chat name')}:</span> {preview.chatName}</div>
            <div><span className="text-ink-3">{t('Messages found')}:</span> {preview.messageCount}</div>
            <div><span className="text-ink-3">{t('Date range')}:</span> {preview.startDate || '-'} {preview.endDate ? `to ${preview.endDate}` : ''}</div>
            <div><span className="text-ink-3">{t('People')}:</span> {preview.participantCount}</div>
            <div><span className="text-ink-3">{t('Skipped lines')}:</span> {preview.skipped + preview.badLines}</div>
          </div>
          <div className="text-[11px] text-ink-3">{preview.participants.join(', ')}</div>

          <div>
            <label className="field-label">{t('Choose a chat')}</label>
            <select
              className="input text-sm"
              value={selectedConversationId}
              onChange={(e) => setSelectedConversationId(e.target.value)}
            >
              <option value="">{t('Choose a chat')}</option>
              {conversations.map((c) => (
                <option key={c.id} value={c.id}>{c.title || c.type}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleImport}
            disabled={importing}
            className="btn btn-primary text-xs"
          >
            {importing ? t('Importing…') : t('Import')}
          </button>
        </div>
      )}

      {result && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {result}
        </div>
      )}
    </div>
  );
};

export default WhatsAppImportView;
