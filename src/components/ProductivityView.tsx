import React, { useEffect, useState } from 'react';
import { useT, useLanguage, formatDateTime } from '../i18n';
import { Bookmark, Calendar, CheckSquare, Clock, Download, FileText, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { generateCalendarIcs } from '../lib/crypto';
import type { CalendarEventRecord, MessageRecord, NoteRecord, TaskRecord } from '../lib/types';

export const ProductivityView: React.FC = () => {
  const t = useT();
  const lang = useLanguage().lang;
  const [tab, setTab] = useState<'tasks' | 'saved' | 'notes' | 'calendar' | 'scheduled'>('tasks');
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [events, setEvents] = useState<CalendarEventRecord[]>([]);
  const [starred, setStarred] = useState<MessageRecord[]>([]);
  const [scheduled, setScheduled] = useState<MessageRecord[]>([]);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');

  const loadAll = async () => {
    const [t, n, e, st, sc] = await Promise.all([
      apiFetch<{ tasks: TaskRecord[] }>('/api/tasks'),
      apiFetch<{ notes: NoteRecord[] }>('/api/notes'),
      apiFetch<{ events: CalendarEventRecord[] }>('/api/events'),
      apiFetch<{ messages: MessageRecord[] }>('/api/messages/starred'),
      apiFetch<{ messages: MessageRecord[] }>('/api/messages/scheduled'),
    ]);
    setTasks(t.tasks);
    setNotes(n.notes);
    setEvents(e.events);
    setStarred(st.messages);
    setScheduled(sc.messages);
  };

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <div className="flex-1 overflow-y-auto app-bg p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">{t("Productivity Hub")}</h1>
            <p className="text-sm text-ink-3">
              {t('Tasks & deadlines, personal notes, saved messages, calendar events, and scheduled dispatches.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl surface-2">
            {[
              { id: 'tasks', label: t("Tasks"), icon: CheckSquare },
              { id: 'saved', label: t("Saved"), icon: Bookmark },
              { id: 'notes', label: t("Notes"), icon: FileText },
              { id: 'calendar', label: t("Calendar"), icon: Calendar },
              { id: 'scheduled', label: t("Scheduled"), icon: Clock },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`chip ${tab === item.id ? 'chip-active' : ''}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'tasks' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                await apiFetch('/api/tasks', {
                  method: 'POST',
                  body: JSON.stringify({ title: newTaskTitle.trim(), due_at: newTaskDue || null }),
                });
                setNewTaskTitle('');
                setNewTaskDue('');
                loadAll();
              }}
              className="flex flex-col sm:flex-row gap-2 p-4 rounded-2xl border border-line surface-2"
            >
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={t("New task or follow-up reminder...")}
                className="input min-w-0 flex-1 text-sm"
                required
              />
              <input
                type="datetime-local"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                className="input w-auto text-xs"
              />
              <button type="submit" className="btn btn-primary text-xs">
                <Plus className="w-4 h-4" /> {t('Add Task')}
              </button>
            </form>

            <div className="card overflow-hidden divide-y divide-line">
              {tasks.length === 0 && (
                <div className="p-8 text-center text-sm text-ink-3">{t("No tasks yet. Add a task above to get started.")}</div>
              )}
              {tasks.map((task) => (
                <div key={task.id} className="p-4 flex items-center justify-between gap-4">
                  <label className="flex items-start gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={async (e) => {
                        await apiFetch(`/api/tasks/${task.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ completed: e.target.checked }),
                        });
                        loadAll();
                      }}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <div className={`text-sm font-medium break-words ${task.completed ? 'line-through text-ink-3' : ''}`}>{task.title}</div>
                      {task.due_at && (
                        <div className="text-xs font-mono text-ink-3 mt-0.5">{t('Due:')} {formatDateTime(new Date(task.due_at), lang)}</div>
                      )}
                    </div>
                  </label>
                  <button
                    type="button"
                    aria-label={t('Delete task {title}', { title: task.title })}
                    onClick={async () => {
                      await apiFetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="icon-btn hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'saved' && (
          <div className="space-y-3">
            {starred.length === 0 ? (
              <div className="card p-8 text-center text-sm text-ink-3">
                {t('Star or pin messages inside any chat to collect them here.')}
              </div>
            ) : (
              starred.map((m) => (
                <div key={m.id} className="card p-4 space-y-1">
                  <div className="text-xs font-semibold accent-text">{m.sender_name} · {formatDateTime(new Date(m.created_at), lang)}</div>
                  <div className="text-sm break-words">{m.body}</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'notes' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newNoteTitle.trim()) return;
                await apiFetch('/api/notes', {
                  method: 'POST',
                  body: JSON.stringify({ title: newNoteTitle.trim(), content: newNoteContent }),
                });
                setNewNoteTitle('');
                setNewNoteContent('');
                loadAll();
              }}
              className="p-4 rounded-2xl border border-line surface-2 space-y-3"
            >
              <input
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                placeholder={t("Note title...")}
                className="input text-sm"
                required
              />
              <textarea
                rows={3}
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                placeholder={t("Write private notes...")}
                className="input text-sm"
              />
              <button type="submit" className="btn btn-primary text-xs">
                {t('Save Note')}
              </button>
            </form>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notes.map((note) => (
                <div key={note.id} className="card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm break-words min-w-0">{note.title}</h3>
                    <button
                      type="button"
                      aria-label={t('Delete note {title}', { title: note.title })}
                      onClick={async () => {
                        await apiFetch(`/api/notes/${note.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="icon-btn hover:text-[var(--danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-ink-2 whitespace-pre-line break-words">{note.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'calendar' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newEventTitle.trim() || !newEventDate) return;
                await apiFetch('/api/events', {
                  method: 'POST',
                  body: JSON.stringify({ title: newEventTitle.trim(), starts_at: new Date(newEventDate).toISOString() }),
                });
                setNewEventTitle('');
                setNewEventDate('');
                loadAll();
              }}
              className="flex flex-col sm:flex-row gap-2 p-4 rounded-2xl border border-line surface-2"
            >
              <input
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
                placeholder={t("Schedule meeting or event...")}
                className="input min-w-0 flex-1 text-sm"
                required
              />
              <input
                type="datetime-local"
                value={newEventDate}
                onChange={(e) => setNewEventDate(e.target.value)}
                className="input w-auto text-xs"
                required
              />
              <button type="submit" className="btn btn-primary text-xs">
                {t('Create Event')}
              </button>
            </form>
            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm break-words">{ev.title}</div>
                    <div className="text-xs font-mono text-ink-3 mt-0.5 break-words">
                      {formatDateTime(new Date(ev.starts_at), lang)} · {ev.meeting_link}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const ics = generateCalendarIcs(ev);
                      const blob = new Blob([ics], { type: 'text/calendar' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${ev.title.replace(/\s+/g, '_')}.ics`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="btn btn-secondary text-xs shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 accent-text" />
                    <span>{t("Export .ics")}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'scheduled' && (
          <div className="space-y-3">
            {scheduled.length === 0 ? (
              <div className="card p-8 text-center text-sm text-ink-3">
                {t('No scheduled messages pending. Use the clock icon in any chat composer to schedule a message.')}
              </div>
            ) : (
              scheduled.map((m) => (
                <div key={m.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm break-words">{m.body}</div>
                    <div className="text-xs font-mono text-ink-3 mt-1">
                      {t('Scheduled for:')} {m.scheduled_for ? formatDateTime(new Date(m.scheduled_for), lang) : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/messages/scheduled/${m.id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="btn btn-danger text-xs shrink-0"
                  >
                    {t('Cancel Send')}
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
