import React, { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { apiFetch } from '../lib/api';
import { Bot, Copy, Sparkles } from 'lucide-react';

interface Answer { title: string; text: string; }

export const AiCenterView: React.FC<{ currentUser: any }> = () => {
  const t = useT();
  const [input, setInput] = useState('');
  const [tone, setTone] = useState('professional');
  const [targetLanguage, setTargetLanguage] = useState('siSwati');
  const [conversationId, setConversationId] = useState('');
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [extractedTasks, setExtractedTasks] = useState<Array<{ title: string; dueHint: string }>>([]);
  const [moderation, setModeration] = useState<any>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [searchSources, setSearchSources] = useState<string[]>([]);
  const [settings, setSettings] = useState({ tone: 'professional', language: 'en', smartReplies: true, consent: false });
  const [settingsError, setSettingsError] = useState('');

  const pushAnswer = (title: string, text: string) => {
    setAnswers((prev) => [{ title, text }, ...prev].slice(0, 8));
  };

  const run = async (title: string, fn: () => Promise<string>) => {
    setLoading(true);
    setError('');
    try {
      const text = await fn();
      pushAnswer(title, text);
    } catch (e) {
      setError((e as Error).message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const loadSettings = async () => {
    setSettingsError('');
    try {
      const data = await apiFetch<{ settings: any }>('/api/ai/settings');
      setSettings(data.settings || settings);
      setTone(data.settings?.tone || tone);
    } catch (e) {
      setSettingsError((e as Error).message || t('common.error'));
    }
  };

  useEffect(() => { loadSettings(); }, []);

  const saveSettings = async () => {
    try {
      const data = await apiFetch<{ settings: any }>('/api/ai/settings', {
        method: 'POST',
        body: JSON.stringify({ tone, language: settings.language, smartReplies: settings.smartReplies, consent: settings.consent }),
      });
      setSettings(data.settings || settings);
    } catch (e) {
      setSettingsError((e as Error).message || t('common.error'));
    }
  };

  const copy = (text: string) => {
    try { navigator.clipboard.writeText(text); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-4">
      <div className="card p-4 space-y-2">
        <h2 className="font-display text-base font-bold flex items-center gap-2"><Sparkles className="w-4 h-4" /> {t('aicenter.title')}</h2>
        <p className="text-xs text-ink-2">{t('aicenter.privacy')}</p>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('aicenter.input')} className="input text-sm" rows={3} />
        <div className="flex flex-wrap gap-2">
          <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="tone" className="input text-xs w-32" />
          <select value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} className="input text-xs w-32">
            <option value="English">English</option>
            <option value="siSwati">siSwati</option>
            <option value="Spanish">Spanish</option>
          </select>
          <input value={conversationId} onChange={(e) => setConversationId(e.target.value)} placeholder="conversation id" className="input text-xs w-40" />
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
        {loading && <p className="text-xs text-ink-2">{t('common.loading')}</p>}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[
          { label: t('aicenter.chat'), action: () => run(t('aicenter.chat'), async () => (await apiFetch<{ text: string }>('/api/ai/task', { method: 'POST', body: JSON.stringify({ mode: 'chat', input: input.trim(), tone }) })).text) },
          { label: t('aicenter.draft'), action: () => run(t('aicenter.draft'), async () => (await apiFetch<{ text: string }>('/api/ai/draft', { method: 'POST', body: JSON.stringify({ context: input.trim(), goal: input.trim(), tone }) })).text) },
          { label: t('aicenter.rewrite'), action: () => run(t('aicenter.rewrite'), async () => (await apiFetch<{ text: string }>('/api/ai/rewrite', { method: 'POST', body: JSON.stringify({ text: input.trim(), tone }) })).text) },
          { label: t('aicenter.grammar'), action: () => run(t('aicenter.grammar'), async () => (await apiFetch<{ text: string }>('/api/ai/grammar', { method: 'POST', body: JSON.stringify({ text: input.trim() }) })).text) },
          { label: t('aicenter.translate'), action: () => run(t('aicenter.translate'), async () => (await apiFetch<{ text: string }>('/api/ai/translate', { method: 'POST', body: JSON.stringify({ text: input.trim(), targetLanguage }) })).text) },
          { label: t('aicenter.summarizeText'), action: () => run(t('aicenter.summarizeText'), async () => (await apiFetch<{ text: string }>('/api/ai/summarize', { method: 'POST', body: JSON.stringify({ text: input.trim() }) })).text) },
          { label: t('aicenter.summarizeChat'), action: () => run(t('aicenter.summarizeChat'), async () => (await apiFetch<{ text: string }>('/api/ai/summarize', { method: 'POST', body: JSON.stringify({ conversationId: conversationId.trim() }) })).text) },
          { label: t('aicenter.detectLanguage'), action: () => run(t('aicenter.detectLanguage'), async () => (await apiFetch<{ text: string }>('/api/ai/detect-language', { method: 'POST', body: JSON.stringify({ text: input.trim() }) })).text) },
          { label: t('aicenter.transcribe'), action: () => run(t('aicenter.transcribe'), async () => (await apiFetch<{ text: string }>('/api/ai/transcribe', { method: 'POST', body: JSON.stringify({ text: input.trim() }) })).text) },
          { label: t('aicenter.accessibility'), action: () => run(t('aicenter.accessibility'), async () => (await apiFetch<{ text: string }>('/api/ai/task', { method: 'POST', body: JSON.stringify({ mode: 'accessibility', input: input.trim() }) })).text) },
          { label: t('aicenter.image'), action: async () => {
            setLoading(true); setError('');
            try {
              const res = await apiFetch<{ imageDataUrl: string }>('/api/ai/image', { method: 'POST', body: JSON.stringify({ prompt: input.trim() }) });
              setImageUrl(res.imageDataUrl);
            } catch (e) { setError((e as Error).message); }
            finally { setLoading(false); }
          } },
          { label: t('aicenter.searchHelp'), action: () => run(t('aicenter.searchHelp'), async () => (await apiFetch<{ text: string }>('/api/ai/search', { method: 'POST', body: JSON.stringify({ query: input.trim() }) })).text) },
          { label: t('aicenter.smartReplies'), action: async () => {
            setLoading(true); setError('');
            try {
              const res = await apiFetch<{ replies: string[] }>('/api/ai/smart-replies', { method: 'POST', body: JSON.stringify({ messages: [input.trim()] }) });
              setSmartReplies(res.replies || []);
            } catch (e) { setError((e as Error).message); }
            finally { setLoading(false); }
          } },
          { label: t('aicenter.extractTasks'), action: async () => {
            setLoading(true); setError('');
            try {
              const res = await apiFetch<{ tasks: Array<{ title: string; dueHint: string }> }>('/api/ai/extract-tasks', { method: 'POST', body: JSON.stringify({ messages: [input.trim()] }) });
              setExtractedTasks(res.tasks || []);
            } catch (e) { setError((e as Error).message); }
            finally { setLoading(false); }
          } },
          { label: t('aicenter.moderate'), action: async () => {
            setLoading(true); setError('');
            try {
              const res = await apiFetch<any>('/api/ai/moderate', { method: 'POST', body: JSON.stringify({ text: input.trim() }) });
              setModeration(res);
            } catch (e) { setError((e as Error).message); }
            finally { setLoading(false); }
          } },
        ].map((btn, i) => (
          <button key={i} type="button" onClick={() => void btn.action()} disabled={loading || !input.trim() && btn.label !== t('aicenter.summarizeChat')} className="btn btn-secondary text-xs min-h-[44px]">
            {btn.label}
          </button>
        ))}
      </div>

      {smartReplies.length > 0 && (
        <div className="card p-3 space-y-1">
          <p className="text-xs font-semibold">{t('aicenter.smartReplies')}</p>
          {smartReplies.map((r, i) => <div key={i} className="text-xs">{r}</div>)}
        </div>
      )}
      {extractedTasks.length > 0 && (
        <div className="card p-3 space-y-1">
          <p className="text-xs font-semibold">{t('aicenter.extractTasks')}</p>
          {extractedTasks.map((task, i) => <div key={i} className="text-xs">{task.title} {task.dueHint ? `(${task.dueHint})` : ''}</div>)}
        </div>
      )}
      {moderation && (
        <div className="card p-3 space-y-1 text-xs">
          <p>{moderation.flagged ? 'Flagged' : 'OK'} · {moderation.category} · {moderation.confidence}</p>
          <p>{moderation.rationale}</p>
        </div>
      )}
      {imageUrl && <img src={imageUrl} alt="ai" className="w-full rounded-xl" />}
      {searchSources.length > 0 && (
        <div className="text-xs text-ink-3">{searchSources.join(', ')}</div>
      )}

      {answers.length > 0 && (
        <div className="space-y-2">
          {answers.map((a, i) => (
            <div key={i} className="card p-3 space-y-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">{a.title}</p>
                <button type="button" onClick={() => copy(a.text)} className="text-xs flex items-center gap-1"><Copy className="w-3 h-3" /> copy</button>
              </div>
              <p className="text-xs whitespace-pre-wrap">{a.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* Settings card */}
      <div className="card p-4 space-y-2">
        <h3 className="font-display text-sm font-bold">{t('aicenter.settings')}</h3>
        {settingsError && <p className="text-xs text-red-500">{settingsError}</p>}
        <label className="block space-y-1">
          <span className="text-xs">Tone</span>
          <input value={tone} onChange={(e) => setTone(e.target.value)} className="input text-xs" />
        </label>
        <label className="block space-y-1">
          <span className="text-xs">Language</span>
          <select value={settings.language} onChange={(e) => setSettings({ ...settings, language: e.target.value })} className="input text-xs">
            <option value="en">English</option>
            <option value="ss">siSwati</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={settings.smartReplies} onChange={(e) => setSettings({ ...settings, smartReplies: e.target.checked })} />
          Smart replies
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={settings.consent} onChange={(e) => setSettings({ ...settings, consent: e.target.checked })} />
          Consent
        </label>
        <button type="button" onClick={() => void saveSettings()} className="btn btn-primary text-xs w-full">Save</button>
        <p className="text-[10px] text-ink-3">{t('aicenter.provider')}: {settings ? 'configured' : 'missing'}</p>
      </div>

      {/* Accessibility help */}
      <button type="button" onClick={() => void run(t('aicenter.accessibility'), async () => (await apiFetch<{ text: string }>('/api/ai/task', { method: 'POST', body: JSON.stringify({ mode: 'accessibility', input: 'Settings screen with AI tools' }) })).text)} className="btn btn-secondary text-xs w-full">
        {t('aicenter.accessibilityHelp')}
      </button>
    </div>
  );
};
