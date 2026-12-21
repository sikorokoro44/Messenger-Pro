import React, { useState } from 'react';
import { useT } from '../i18n';
import { Bot, CheckCircle2, Globe, Image as ImageIcon, Languages, ListTodo, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';

type AiMode = 'chat' | 'draft' | 'rewrite' | 'grammar' | 'translate' | 'summarize' | 'accessibility';

export const AiAssistantView: React.FC = () => {
  const t = useT();
  const [mode, setMode] = useState<AiMode>('chat');
  const [input, setInput] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [tone, setTone] = useState('concise and professional');
  const [output, setOutput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [searchSources, setSearchSources] = useState<string[]>([]);
  const [extractedTasks, setExtractedTasks] = useState<Array<{ title: string; dueHint: string }>>([]);
  const [moderation, setModeration] = useState<{ flagged: boolean; category: string; confidence: number; rationale: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runImage = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    setImageUrl('');
    try {
      const res = await apiFetch<{ imageDataUrl: string; model: string }>('/api/ai/image', {
        method: 'POST',
        body: JSON.stringify({ prompt: input.trim() }),
      });
      setImageUrl(res.imageDataUrl);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const runSearch = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    setOutput('');
    setSearchSources([]);
    try {
      const res = await apiFetch<{ text: string; model: string; sources: string[] }>('/api/ai/search', {
        method: 'POST',
        body: JSON.stringify({ query: input.trim() }),
      });
      setOutput(res.text);
      setSearchSources(res.sources || []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const runTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    setOutput('');
    setExtractedTasks([]);
    setModeration(null);
    try {
      const res = await apiFetch<{ text: string; model: string }>('/api/ai/task', {
        method: 'POST',
        body: JSON.stringify({ mode, input: input.trim(), targetLanguage, tone }),
      });
      setOutput(res.text);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const runExtractTasks = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ tasks: Array<{ title: string; dueHint: string }> }>('/api/ai/extract-tasks', {
        method: 'POST',
        body: JSON.stringify({ messages: input.split('\n').filter(Boolean) }),
      });
      setExtractedTasks(res.tasks);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const runModerationCheck = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ flagged: boolean; category: string; confidence: number; rationale: string }>('/api/ai/moderate', {
        method: 'POST',
        body: JSON.stringify({ text: input.trim() }),
      });
      setModeration(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Bot className="w-6 h-6 accent-text" />
            <span>{t("AI Communication Assistant")}</span>
          </h1>
          <p className="text-sm text-ink-3 mt-1">
            {t('Server-side Gemini integration for drafting, grammar correction, translation, conversation summarization, task extraction, and spam detection.')}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'chat', label: t("Assistant Chat") },
            { id: 'draft', label: t("Draft Message") },
            { id: 'rewrite', label: t("Rewrite Tone") },
            { id: 'grammar', label: t("Fix Grammar") },
            { id: 'translate', label: t("Translate") },
            { id: 'summarize', label: t("Summarize Thread") },
            { id: 'accessibility', label: t("Alt Description") },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id as AiMode)}
              className={`chip ${mode === m.id ? 'chip-active' : 'border border-line'}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <form onSubmit={runTask} className="p-4 sm:p-5 rounded-2xl border border-line surface-2 space-y-4">
          {mode === 'translate' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Languages className="w-4 h-4 accent-text" />
              <label htmlFor="ai-lang" className="font-medium">{t("Target Language:")}</label>
              <select
                id="ai-lang"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="input w-auto text-xs"
              >
                <option>{t("Spanish")}</option>
                <option>{t("French")}</option>
                <option>{t("German")}</option>
                <option>{t("Japanese")}</option>
                <option>{t("Arabic")}</option>
                <option>{t("Hindi")}</option>
              </select>
            </div>
          )}

          {(mode === 'draft' || mode === 'rewrite') && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Sparkles className="w-4 h-4 accent-text" />
              <label htmlFor="ai-tone" className="font-medium">{t("Tone:")}</label>
              <input
                id="ai-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="input min-w-0 flex-1 text-xs"
              />
            </div>
          )}

          <textarea
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("Paste a conversation transcript, message draft, or prompt...")}
            className="input text-sm"
            required
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary text-xs disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? t('Processing...') : t('Run AI Task')}</span>
            </button>
            <button
              type="button"
              onClick={runExtractTasks}
              disabled={loading}
              className="btn btn-secondary text-xs disabled:opacity-50"
            >
              <ListTodo className="w-3.5 h-3.5 accent-text" />
              <span>{t("Extract Tasks")}</span>
            </button>
            <button
              type="button"
              onClick={runModerationCheck}
              disabled={loading}
              className="btn btn-secondary text-xs disabled:opacity-50"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--warn)]" />
              <span>{t("Spam / Moderation Scan")}</span>
            </button>
            <button
              type="button"
              onClick={runImage}
              disabled={loading}
              className="btn btn-secondary text-xs disabled:opacity-50"
            >
              <ImageIcon className="w-3.5 h-3.5 accent-text" />
              <span>{t("Generate Image")}</span>
            </button>
            <button
              type="button"
              onClick={runSearch}
              disabled={loading}
              className="btn btn-secondary text-xs disabled:opacity-50"
            >
              <Globe className="w-3.5 h-3.5 accent-text" />
              <span>{t("Web Search")}</span>
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 break-words">
            {error}
          </div>
        )}

        {output && (
          <div className="card p-4 sm:p-5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-ink-3">
              <span>{t("AI Result")}</span>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(output)}
                className="btn btn-soft text-xs"
              >
                {t('Copy Output')}
              </button>
            </div>
            <div className="text-sm whitespace-pre-wrap leading-relaxed break-words">{output}</div>
          </div>
        )}

        {imageUrl && (
          <div className="card p-4 sm:p-5 space-y-2">
            <div className="text-xs text-ink-3">{t("Generated Image")}</div>
            <img src={imageUrl} alt={t("AI generated")} className="max-w-full rounded-xl border border-line" />
          </div>
        )}

        {searchSources.length > 0 && (
          <div className="card p-4 sm:p-5 space-y-2 text-xs">
            <div className="font-semibold">{t("Sources")}</div>
            {searchSources.map((src) => (
              <a key={src} href={src} target="_blank" rel="noreferrer" className="block accent-text hover:underline break-all">
                {src}
              </a>
            ))}
          </div>
        )}

        {extractedTasks.length > 0 && (
          <div className="card p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-sm font-bold">{t("Extracted Action Items")}</h2>
            {extractedTasks.map((task, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl surface-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold break-words">{task.title}</div>
                  <div className="text-ink-3 break-words">{task.dueHint}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/tasks', { method: 'POST', body: JSON.stringify({ title: task.title }) });
                  }}
                  className="btn btn-primary text-xs shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('Save Task')}
                </button>
              </div>
            ))}
          </div>
        )}

        {moderation && (
          <div className="card p-4 sm:p-5 space-y-1 text-xs">
            <div className="font-semibold text-sm">
              {t('Moderation Result:')} {moderation.flagged ? `${t('Flagged')} (${moderation.category})` : t('Clean')}
            </div>
            <p className="text-ink-2 break-words">{moderation.rationale}</p>
          </div>
        )}
      </div>
    </div>
  );
};
