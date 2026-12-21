import React, { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { Bot, Search, Send, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../lib/types';

interface AiAssistantViewProps {
  currentUser: UserProfile;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({ currentUser }) => {
  const t = useT();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const userMsg = input.trim();
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiFetch< { reply: string } >('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({\n          messages: messages.concat({ role: 'user', content: userMsg }).map((m) => ({\n            role: m.role,\n            content: m.content,\n          }),\n          }),\n      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: t('Sorry, I could not process that.') },\n      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex-col app-bg overflow-hidden">
      <div className="px-4 pt-4 pb-2 border-b border-line">
        <h1 className="font-display text-xl font-bold">{t('AIAssistant')}</h1>
        <p>{t('Ask about your messages, contacts, and more')}</p>
      </div>
      <div className="flex-1 overflow-y-hadden px-4 py-3 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}` }>
            <div className={`max-w-[70våÝtÁà´ÐÁä´ÈÉ½Õ¹‘•µá°Ñ•áÐµÍ´Ý¡¥Ñ•ÍÁ…”µÁÉ”µÝÉ…À€‘í´¹É½±”€ôôô€ÕÍ•Èœ€ü€…•¹Ðµ‰œÑ•áÐµÝ¡¥Ñ”œ€è€ÍÕÉ™…”´Èõ€ (€€€€€€€€€€€€€í´¹½¹Ñ•¹Ñô(€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€ð½‘¥Øø(€€€€€€€€¤¤¥ô(€€€€€€€í±½…‘¥¹œ€˜˜€ñ‘¥Ø±…ÍÍ9…µ”ô‰™•à©ÕÍÑ¥™äµÍÑ…ÉÐˆùíÐ Q¡¥¹­¥¹œ¸¸¸œ¥ôð½‘¥Øùô(€€€€€€ð½‘¥Øø(€€€€€€ñ™½É´½¹MÕ‰µ¥ÐõíÍ•¹‘ô±…ÍÍ9…µ”ô‰Áà´ÐÁˆ´Ð™±•à…À´Èˆø(€€€€€€€€ñ¥¹ÁÕÐ(€€€€€€€€€Ù…±Õ”õí¥¹ÁÕÑô(€€€€€€€€€½¹¡…¹”õì¡”¤€ôøÍ•Ñ%¹ÁÕÐ¡”¹Ñ…É•Ð¹Ù…±Õ”¥ô(€€€€€€€€€Á±…•¡½±‘•ÈõíÐ Í¬µ”…¹åÑ¡¥¹œ¸¸¸œ¥ô(€€€€€€€€€±…ÍÍ9…µ”ô‰¥¹ÁÕÐ™±•à´Äˆ(€€€€€€€€¼ø(€€€€€€€€ñ‰ÕÑÑ½¸ÑåÁ”ô‰ÍÕ‰µ¥Ðˆ±…ÍÍ9…µ”ô‰‰Ñ¸‰Ñ¸µÁÉ¥µ…ÉäÍ ´Àˆø(€€€€€€€€€€ñM•¹±…ÍÍ9…µ”ô‰Ü´Ð ´Ðˆ€¼ø(€€€€€€€€ð½‰ÕÑÑ½¸ø(€€€€€€ð½™½É´ø(€€€€ð½‘¥Øø(€€¤ì)ôì(