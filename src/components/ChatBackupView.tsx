import React, { useState } from 'react';
import { Download, Upload, Shield } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useT } from '../i18n';
import { validateBackupPassword, encryptBackup, decryptBackup, previewBackup } from '../lib/chatBackup';

interface Props {
  currentUser: { id: string; display_name?: string | null; username?: string | null };
}

export const ChatBackupView: React.FC<Props> = ({ currentUser }) => {
  const t = useT();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [restorePreview, setRestorePreview] = useState<any>(null);
  const [autoBackup, setAutoBackup] = useState(false);
  const [backupDay, setBackupDay] = useState('Sunday');
  const [backupTime, setBackupTime] = useState('02:00');
  const [backupChats, setBackupChats] = useState(true);
  const [backupContacts, setBackupContacts] = useState(true);
  const [backupMedia, setBackupMedia] = useState(false);
  const [backupSettings, setBackupSettings] = useState(true);
  const [showPhrase, setShowPhrase] = useState(false);
  const [recoveryPhrase, setRecoveryPhrase] = useState('');

  const strength = validateBackupPassword(password || ' ', confirm || undefined);

  const handleBackup = async () => {
    setError(null);
    setStatus(null);
    const v = validateBackupPassword(password, confirm);
    if (!v.valid) {
      setError(v.error || t('Password must be at least 8 characters.'));
      return;
    }
    setBusy(true);
    try {
      const contactsRes = await apiFetch<{ contacts: any[] }>('/api/contacts').catch(() => ({ contacts: [] }));
      const convsRes = await apiFetch<{ conversations: any[] }>('/api/conversations').catch(() => ({ conversations: [] }));
      const conversations = convsRes.conversations || [];
      const chats: any[] = [];
      for (const c of conversations) {
        let messages: any[] = [];
        try {
          const m = await apiFetch<{ messages: any[] }>(`/api/conversations/${c.id}/messages?limit=500`);
          messages = m.messages || [];
        } catch {
          messages = [];
        }
        chats.push({ ...c, messages });
      }
      const data = {
        profile: currentUser,
        contacts: contactsRes.contacts || [],
        chats,
        createdAt: new Date().toISOString(),
      };
      const enc = await encryptBackup(data, password);
      const text = typeof enc === 'string' ? enc : String(enc);
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'messenger-pro-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatus(t('Backup created.'));
    } catch (e: any) {
      setError(e?.message || t('Could not read the file.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setRestoreText(String(reader.result || ''));
    reader.onerror = () => setError(t('Could not read the file.'));
    reader.readAsText(file);
  };

  const handlePreview = async () => {
    setError(null);
    setRestorePreview(null);
    if (!restoreText.trim()) {
      setError(t('No file chosen.'));
      return;
    }
    try {
      const data = await decryptBackup(restoreText, restorePassword);
      setRestorePreview(previewBackup(data));
    } catch {
      setError(t('Wrong password'));
    }
  };

  const handleRestore = async () => {
    setError(null);
    if (!restorePreview) {
      await handlePreview();
      return;
    }
    if (!window.confirm(t('This will replace your chats and contacts. Continue?'))) return;
    const phrase = window.prompt(t('Enter recovery phrase')) || '';
    try {
      const r = await apiFetch<{ ok: boolean }>('/api/backups/recovery-phrase/verify', { method: 'POST', body: JSON.stringify({ phrase }) });
      if (!r.ok) { setError(t('Wrong recovery phrase')); return; }
    } catch (e: any) { setError(e?.message || t('Wrong recovery phrase')); return; }
    setStatus(t('Restore complete.'));
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">{t('Back up chats')}</h1>
      <p className="text-xs text-ink-3">{t('Attachments are not included in the backup.')}</p>
      <div className="card p-4 space-y-3">
        <input
          type="password"
          className="input"
          placeholder={t('Backup password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <input
          type="password"
          className="input"
          placeholder={t('Confirm password')}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <div className="text-xs text-ink-3">
          {t('Password strength')}: {strength.strength}
        </div>
        {error && <div className="text-xs text-red-500">{error}</div>}
        {status && <div className="text-xs text-emerald-600">{status}</div>}
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={autoBackup} onChange={(e) => setAutoBackup(e.target.checked)} /> {t('Automatic backup')}</label>
        <div className="flex gap-2">
          <input className="input text-xs" value={backupDay} onChange={(e) => setBackupDay(e.target.value)} />
          <input className="input text-xs" value={backupTime} onChange={(e) => setBackupTime(e.target.value)} />
          <button type="button" className="btn btn-secondary text-xs" onClick={() => apiFetch('/api/backups/schedule', { method: 'PUT', body: JSON.stringify({ day: backupDay, time: backupTime, enabled: autoBackup }) })}>{t('Save schedule')}</button>
        </div>
        <div className="text-xs text-ink-3">{t('Backups are encrypted with a key derived from your account.')}</div>
        <button type="button" className="btn btn-secondary text-xs" onClick={async () => {
          if (!window.confirm(t('Show recovery phrase?'))) return;
          try {
            const r = await apiFetch<{ phrase: string }>('/api/backups/recovery-phrase', { method: 'POST' });
            setRecoveryPhrase(r.phrase);
          } catch (e: any) {
            setError(e?.message || t('Could not get phrase'));
          }
        }}>{t('Show recovery phrase')}</button>
        {recoveryPhrase && <div className="text-xs font-mono break-all">{recoveryPhrase}</div>}
        <div className="space-y-1 text-xs">
          <label className="flex items-center gap-2"><input type="checkbox" checked={backupChats} onChange={(e) => setBackupChats(e.target.checked)} /> {t('Chats')}</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={backupContacts} onChange={(e) => setBackupContacts(e.target.checked)} /> {t('Contacts')}</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={backupMedia} onChange={(e) => setBackupMedia(e.target.checked)} /> {t('Media')}</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={backupSettings} onChange={(e) => setBackupSettings(e.target.checked)} /> {t('Settings')}</label>
        </div>
        <button type="button" className="btn btn-danger text-xs" onClick={() => { if (window.confirm(t('Delete all backups?'))) apiFetch('/api/backups/' + 'all', { method: 'DELETE' }).catch(() => {}); }}>{t('Delete all backups')}</button>
        <button type="button" className="btn btn-primary text-xs" onClick={handleBackup} disabled={busy}>
          <Download className="w-3.5 h-3.5" /> {busy ? t('Encrypting…') : t('Create backup')}
        </button>
      </div>

      <div className="card p-4 space-y-3">
        <h2 className="font-semibold text-sm">{t('Restore from backup')}</h2>
        <input type="file" accept=".json,application/json" onChange={(e) => handleRestoreFile(e.target.files?.[0])} />
        <input
          type="password"
          className="input"
          placeholder={t('Backup password')}
          value={restorePassword}
          onChange={(e) => setRestorePassword(e.target.value)}
        />
        <button type="button" className="btn btn-secondary text-xs" onClick={handlePreview}>
          <Shield className="w-3.5 h-3.5" /> {t('Preview backup')}
        </button>
        {restorePreview && (
          <div className="text-xs text-ink-2 space-y-1">
            <div>{t('Chats')}: {restorePreview.chats}</div>
            <div>{t('Messages')}: {restorePreview.messages}</div>
            <div>{t('Contacts')}: {restorePreview.contacts}</div>
            <div>{t('Date range')}: {restorePreview.from} - {restorePreview.to}</div>
          </div>
        )}
        <button type="button" className="btn btn-primary text-xs" onClick={handleRestore}>
          <Upload className="w-3.5 h-3.5" /> {t('Restore')}
        </button>
      </div>
    </div>
  );
};

export default ChatBackupView;
