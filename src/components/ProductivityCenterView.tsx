import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { groupNotifications, sortByPriority } from '../lib/notificationCenter';
import { useT, useLanguage, formatDateTime } from '../i18n';

interface CurrentUser {
  id: string;
}

interface ProductivityCenterViewProps {
  currentUser: CurrentUser;
}

interface TaskRecord {
  id: string;
  title?: string;
  description?: string;
  due_at?: string | null;
  completed?: boolean;
  assigned_to?: string | null;
  assigned_name?: string | null;
  remind_at?: string | null;
  remind_done?: boolean;
  priority?: string;
  created_at?: string;
}

interface ReminderRecord {
  id: string;
  message_id?: string | null;
  remind_at?: string;
  note?: string;
  done?: boolean;
  due?: boolean;
  body?: string;
  text?: string;
}

interface SavedRecord {
  id: string;
  message_id?: string | null;
  body?: string;
  note?: string;
  folder_name?: string;
  msg_type?: string;
  created_at?: string;
}

interface NoteRecord {
  id: string;
  title?: string;
  content?: string;
  updated_at?: string;
}

interface EventRecord {
  id: string;
  title?: string;
  description?: string;
  starts_at?: string;
  ends_at?: string | null;
  reminder_minutes?: number;
  reminded?: boolean;
  notes?: string;
}

interface ChatRecord {
  id: string;
  type?: string;
  title?: string;
  folder?: string;
  muted?: boolean;
  archived?: boolean;
  pinned?: boolean;
  unread_count?: number;
}

interface RuleRecord {
  id: string;
  name?: string;
  trigger_kind?: string;
  keyword?: string;
  action_kind?: string;
  action_value?: string;
  enabled?: boolean;
}

type Tab = 'tasks' | 'reminders' | 'saved' | 'calendar' | 'chats' | 'workflow' | 'notifications';
type TaskFilter = 'open' | 'done' | 'all';

const REMINDER_CHOICES = [0, 5, 10, 15, 30, 60, 1440];
const BULK_ACTIONS = ['archive', 'unarchive', 'mute', 'unmute', 'pin', 'unpin', 'read', 'delete'] as const;
const TRIGGER_KINDS = ['keyword', 'from_contact', 'new_task', 'call_missed'] as const;
const ACTION_KINDS = ['create_task', 'save_message', 'remind', 'label_chat'] as const;

const pad2 = (value: number): string => String(value).padStart(2, '0');

const currentMonth = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
};

const toLocalInput = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};

const toLocalDate = (value?: string | null): string => {
  const full = toLocalInput(value);
  return full ? full.slice(0, 10) : '';
};

const toLocalTime = (value?: string | null): string => {
  const full = toLocalInput(value);
  return full ? full.slice(11, 16) : '';
};

const toIso = (value: string): string | null => {
  if (!value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const dayKey = (date: Date): string =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const monthCells = (month: string): Array<{ key: string; day: number | null; dateKey: string }> => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const monthIndex = match ? Math.max(0, Math.min(11, Number(match[2]) - 1)) : now.getMonth();
  const first = new Date(year, monthIndex, 1);
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cells: Array<{ key: string; day: number | null; dateKey: string }> = [];
  for (let i = 0; i < offset; i += 1) cells.push({ key: `blank-start-${i}`, day: null, dateKey: '' });
  for (let day = 1; day <= days; day += 1) {
    const dateKey = `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    cells.push({ key: dateKey, day, dateKey });
  }
  while (cells.length % 7 !== 0) cells.push({ key: `blank-end-${cells.length}`, day: null, dateKey: '' });
  return cells;
};

export const ProductivityCenterView: React.FC<ProductivityCenterViewProps> = ({ currentUser }) => {
  const t = useT();
  const { lang } = useLanguage();

  const [tab, setTab] = useState<Tab>('tasks');
  const [notifSort, setNotifSort] = useState<'priority' | 'newest'>('priority');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Tasks
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('open');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState('');
  const [taskForm, setTaskForm] = useState({ id: '', title: '', description: '', due: '', assignMe: false, priority: 'normal' });
  const [taskDeleteTarget, setTaskDeleteTarget] = useState<TaskRecord | null>(null);

  // Reminders
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [remindersError, setRemindersError] = useState('');
  const [remForm, setRemForm] = useState({ target: 'message', messageId: '', taskId: '', when: '', note: '' });
  const [reminderDeleteTarget, setReminderDeleteTarget] = useState<ReminderRecord | null>(null);

  // Saved messages and notes
  const [savedItems, setSavedItems] = useState<SavedRecord[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState('');
  const [savedDeleteTarget, setSavedDeleteTarget] = useState<SavedRecord | null>(null);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [noteForm, setNoteForm] = useState({ title: '', content: '' });
  const [noteDeleteTarget, setNoteDeleteTarget] = useState<NoteRecord | null>(null);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState('');
  const [editingNoteContent, setEditingNoteContent] = useState('');

  // Calendar
  const [calMonth, setCalMonth] = useState(currentMonth());
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [upcoming, setUpcoming] = useState<EventRecord[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [eventForm, setEventForm] = useState({
    id: '',
    title: '',
    description: '',
    date: '',
    time: '',
    endDate: '',
    endTime: '',
    reminder: '15',
    meetingLink: '',
    notes: '',
    invite: '',
  });
  const [eventDeleteTarget, setEventDeleteTarget] = useState<EventRecord | null>(null);

  // Chats
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [chatsLoading, setChatsLoading] = useState(false);
  const [chatsError, setChatsError] = useState('');
  const [selectedChats, setSelectedChats] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<string>('archive');
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [folderEditId, setFolderEditId] = useState('');
  const [folderEditValue, setFolderEditValue] = useState('');
  const [chatFolders, setChatFolders] = useState<Array<{ id: string; name: string }>>([]);
  const [chatFolderForm, setChatFolderForm] = useState('');
  const [editingChatFolderId, setEditingChatFolderId] = useState('');
  const [editingChatFolderName, setEditingChatFolderName] = useState('');

  // Workflow rules
  const [rules, setRules] = useState<RuleRecord[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState('');
  const [ruleForm, setRuleForm] = useState({
    name: '',
    trigger: 'keyword',
    keyword: '',
    action: 'create_task',
    actionValue: '',
    enabled: true,
  });
  const [ruleDeleteTarget, setRuleDeleteTarget] = useState<RuleRecord | null>(null);

  const formatWhen = (value?: string | null): string => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return formatDateTime(date, lang);
  };

  const renderState = (
    isLoading: boolean,
    error: string,
    retry: () => void,
    emptyText?: string,
  ) => {
    if (isLoading) {
      return <p role="status" className="text-sm text-ink-2">{t('prodcenter.loading')}</p>;
    }
    if (error) {
      return (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <button type="button" onClick={retry} className="btn btn-secondary min-h-[44px] w-full text-xs">
            {t('common.retry')}
          </button>
        </div>
      );
    }
    if (emptyText) return <p className="text-sm text-ink-3">{emptyText}</p>;
    return null;
  };

  const runAction = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setNotice('');
    setActionError('');
    try {
      await work();
    } catch {
      setActionError(t('prodcenter.error'));
    } finally {
      setBusy('');
    }
  };

  // ---------- Loaders ----------
  const loadTasks = async (): Promise<void> => {
    setTasksLoading(true);
    setTasksError('');
    try {
      const qs = taskPriorityFilter ? `?priority=${encodeURIComponent(taskPriorityFilter)}` : '';
      const data = await apiFetch<{ tasks?: TaskRecord[] }>(`/api/tasks${qs}`);
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
    } catch {
      setTasksError(t('prodcenter.loadError'));
    } finally {
      setTasksLoading(false);
    }
  };

  const loadReminders = async (): Promise<void> => {
    setRemindersLoading(true);
    setRemindersError('');
    try {
      const data = await apiFetch<{ reminders?: ReminderRecord[] }>('/api/reminders');
      setReminders(Array.isArray(data.reminders) ? data.reminders : []);
    } catch {
      setRemindersError(t('prodcenter.loadError'));
    } finally {
      setRemindersLoading(false);
    }
  };

  const loadSaved = async (): Promise<void> => {
    setSavedLoading(true);
    setSavedError('');
    try {
      const data = await apiFetch<{ items?: SavedRecord[] }>('/api/saved');
      setSavedItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setSavedError(t('prodcenter.loadError'));
    } finally {
      setSavedLoading(false);
    }
  };

  const loadNotes = async (): Promise<void> => {
    setNotesLoading(true);
    setNotesError('');
    try {
      const data = await apiFetch<{ notes?: NoteRecord[] }>('/api/notes');
      setNotes(Array.isArray(data.notes) ? data.notes : []);
    } catch {
      setNotesError(t('prodcenter.loadError'));
    } finally {
      setNotesLoading(false);
    }
  };

  const loadEvents = async (month: string): Promise<void> => {
    setEventsLoading(true);
    setEventsError('');
    try {
      const data = await apiFetch<{ events?: EventRecord[]; upcoming?: EventRecord[] }>(
        `/api/events?month=${encodeURIComponent(month)}`,
      );
      setEvents(Array.isArray(data.events) ? data.events : []);
      setUpcoming(Array.isArray(data.upcoming) ? data.upcoming : []);
    } catch {
      setEventsError(t('prodcenter.loadError'));
    } finally {
      setEventsLoading(false);
    }
  };

  const loadChats = async (): Promise<void> => {
    setChatsLoading(true);
    setChatsError('');
    try {
      const data = await apiFetch<{ chats?: ChatRecord[] }>('/api/chats/organized');
      setChats(Array.isArray(data.chats) ? data.chats : []);
      setSelectedChats([]);
    } catch {
      setChatsError(t('prodcenter.loadError'));
    } finally {
      setChatsLoading(false);
    }
  };

  const loadRules = async (): Promise<void> => {
    setRulesLoading(true);
    setRulesError('');
    try {
      const data = await apiFetch<{ rules?: RuleRecord[] }>('/api/automation/rules');
      setRules(Array.isArray(data.rules) ? data.rules : []);
    } catch {
      setRulesError(t('prodcenter.loadError'));
    } finally {
      setRulesLoading(false);
    }
  };

  const loadNotifications = async (): Promise<void> => {
    setNotificationsLoading(true);
    try {
      const data = await apiFetch<{ notifications: any[] }>('/api/notifications');
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
    } catch {
      // ignore
    } finally {
      setNotificationsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'tasks') void loadTasks();
    else if (tab === 'reminders') {
      void loadReminders();
      void loadTasks();
      void loadSaved();
    } else if (tab === 'saved') {
      void loadSaved();
      void loadNotes();
    } else if (tab === 'calendar') void loadEvents(calMonth);
    else if (tab === 'chats') { void loadChats(); void loadChatFolders(); }
    else if (tab === 'workflow') void loadRules();
    else if (tab === 'notifications') void loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, calMonth]);

  const refreshCurrentTab = async (): Promise<void> => {
    setNotice('');
    setActionError('');
    if (tab === 'tasks') await loadTasks();
    else if (tab === 'reminders') await Promise.all([loadReminders(), loadTasks(), loadSaved()]);
    else if (tab === 'saved') await Promise.all([loadSaved(), loadNotes()]);
    else if (tab === 'calendar') await loadEvents(calMonth);
    else if (tab === 'chats') { await loadChats(); await loadChatFolders(); }
    else if (tab === 'workflow') await loadRules();
  };

  // ---------- Task actions ----------
  const saveTask = async (): Promise<void> => {
    if (!taskForm.title.trim()) {
      setActionError(t('prodcenter.tasks.needTitle'));
      return;
    }
    const dueIso = toIso(taskForm.due);
    const editing = tasks.find((task) => task.id === taskForm.id);
    if (taskForm.id) {
      await runAction('task-save', async () => {
        const body: Record<string, unknown> = {
          title: taskForm.title.trim(),
          description: taskForm.description.trim(),
          due_at: dueIso,
          priority: taskForm.priority,
        };
        const wasMine = Boolean(editing && editing.assigned_to === currentUser.id);
        if (taskForm.assignMe !== wasMine) body.assigned_to = taskForm.assignMe ? currentUser.id : ((taskForm as any).assignee || null);
        body.shared_with_chat = Boolean((taskForm as any).sharedWithChat);
        await apiFetch(`/api/tasks/${encodeURIComponent(taskForm.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setTaskForm({ id: '', title: '', description: '', due: '', assignMe: false, priority: 'normal' });
        await loadTasks();
        setNotice(t('prodcenter.tasks.updated'));
      });
      return;
    }
    if (dueIso && new Date(dueIso).getTime() < Date.now()) {
      setActionError(t('prodcenter.tasks.dueFuture'));
      return;
    }
    await runAction('task-save', async () => {
      await apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskForm.title.trim(),
          description: taskForm.description.trim(),
          due_at: dueIso,
          assigned_to: taskForm.assignMe ? currentUser.id : ((taskForm as any).assignee || null),
          shared_with_chat: Boolean((taskForm as any).sharedWithChat),
          priority: taskForm.priority,
        }),
      });
      setTaskForm({ id: '', title: '', description: '', due: '', assignMe: false, priority: 'normal' });
      await loadTasks();
      setNotice(t('prodcenter.tasks.created'));
    });
  };

  const toggleTask = async (task: TaskRecord): Promise<void> => {
    await runAction(`task-toggle-${task.id}`, async () => {
      await apiFetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !task.completed }),
      });
      await loadTasks();
      setNotice(task.completed ? t('prodcenter.tasks.reopened') : t('prodcenter.tasks.completed'));
    });
  };

  const deleteTask = async (task: TaskRecord): Promise<void> => {
    setTaskDeleteTarget(null);
    await runAction(`task-delete-${task.id}`, async () => {
      await apiFetch(`/api/tasks/${encodeURIComponent(task.id)}`, { method: 'DELETE' });
      await loadTasks();
      setNotice(t('prodcenter.tasks.deleted'));
    });
  };

  // ---------- Reminder actions ----------
  const saveReminder = async (): Promise<void> => {
    const whenIso = toIso(remForm.when);
    if (!whenIso) {
      setActionError(t('prodcenter.reminders.needTime'));
      return;
    }
    if (new Date(whenIso).getTime() <= Date.now()) {
      setActionError(t('prodcenter.reminders.future'));
      return;
    }
    if (remForm.target === 'task') {
      if (!remForm.taskId) {
        setActionError(t('prodcenter.reminders.chooseTask'));
        return;
      }
      await runAction('rem-save', async () => {
        await apiFetch(`/api/tasks/${encodeURIComponent(remForm.taskId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ remind_at: whenIso }),
        });
        setRemForm({ target: remForm.target, messageId: '', taskId: '', when: '', note: '' });
        await loadTasks();
        setNotice(t('prodcenter.reminders.taskSaved'));
      });
      return;
    }
    await runAction('rem-save', async () => {
      const body: Record<string, unknown> = { remindAt: whenIso, note: remForm.note.trim() };
      if (remForm.messageId) body.messageId = remForm.messageId;
      await apiFetch('/api/reminders', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setRemForm({ target: 'message', messageId: '', taskId: '', when: '', note: '' });
      await loadReminders();
      setNotice(t('prodcenter.reminders.saved'));
    });
  };

  const cancelReminder = async (reminder: ReminderRecord): Promise<void> => {
    setReminderDeleteTarget(null);
    await runAction(`rem-delete-${reminder.id}`, async () => {
      await apiFetch(`/api/reminders/${encodeURIComponent(reminder.id)}`, { method: 'DELETE' });
      await loadReminders();
      setNotice(t('prodcenter.reminders.cancelled'));
    });
  };

  const clearTaskReminder = async (task: TaskRecord): Promise<void> => {
    await runAction(`task-rem-${task.id}`, async () => {
      await apiFetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ remind_at: '' }),
      });
      await loadTasks();
      setNotice(t('prodcenter.reminders.cancelled'));
    });
  };

  // ---------- Saved/notes actions ----------
  const unsaveMessage = async (item: SavedRecord): Promise<void> => {
    setSavedDeleteTarget(null);
    await runAction(`saved-delete-${item.id}`, async () => {
      await apiFetch(`/api/saved/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      await loadSaved();
      setNotice(t('prodcenter.saved.removed'));
    });
  };

  const createNote = async (): Promise<void> => {
    if (!noteForm.title.trim()) {
      setActionError(t('prodcenter.notes.needTitle'));
      return;
    }
    await runAction('note-save', async () => {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({ title: noteForm.title.trim(), content: noteForm.content }),
      });
      setNoteForm({ title: '', content: '' });
      await loadNotes();
      setNotice(t('prodcenter.notes.created'));
    });
  };

  const deleteNote = async (note: NoteRecord): Promise<void> => {
    setNoteDeleteTarget(null);
    await runAction(`note-delete-${note.id}`, async () => {
      await apiFetch(`/api/notes/${encodeURIComponent(note.id)}`, { method: 'DELETE' });
      await loadNotes();
      setNotice(t('prodcenter.notes.deleted'));
    });
  };

  const startEditNote = (note: NoteRecord): void => {
    setEditingNote(note);
    setEditingNoteTitle(note.title || '');
    setEditingNoteContent(note.content || '');
  };

  const saveNoteEdit = async (): Promise<void> => {
    if (!editingNote || !editingNoteTitle.trim()) {
      setActionError(t('prodcenter.notes.needTitle'));
      return;
    }
    await runAction('note-edit', async () => {
      await apiFetch(`/api/notes/${encodeURIComponent(editingNote.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editingNoteTitle.trim(), content: editingNoteContent }),
      });
      setEditingNote(null);
      await loadNotes();
      setNotice(t('prodcenter.notes.updated'));
    });
  };

  // ---------- Calendar actions ----------
  const startEditEvent = (event: EventRecord): void => {
    setEventForm({
      id: event.id,
      title: event.title || '',
      description: event.description || '',
      date: toLocalDate(event.starts_at),
      time: toLocalTime(event.starts_at),
      endDate: toLocalDate(event.ends_at),
      endTime: toLocalTime(event.ends_at),
      reminder: String(event.reminder_minutes ?? 15),
      meetingLink: String((event as any).meeting_link || ''),
      notes: String((event as any).notes || ''),
      invite: String((event as any).invite || ''),
    });
    setNotice('');
    setActionError('');
  };

  const saveEvent = async (): Promise<void> => {
    if (!eventForm.title.trim()) {
      setActionError(t('prodcenter.calendar.needTitle'));
      return;
    }
    if (!eventForm.date || !eventForm.time) {
      setActionError(t('prodcenter.calendar.needTime'));
      return;
    }
    const startIso = toIso(`${eventForm.date}T${eventForm.time}`);
    if (!startIso) {
      setActionError(t('prodcenter.calendar.needTime'));
      return;
    }
    if (!eventForm.id && new Date(startIso).getTime() < Date.now() - 60_000) {
      setActionError(t('prodcenter.calendar.future'));
      return;
    }
    let endIso: string | null = null;
    if (eventForm.endDate || eventForm.endTime) {
      if (!eventForm.endDate || !eventForm.endTime) {
        setActionError(t('prodcenter.calendar.needEnd'));
        return;
      }
      endIso = toIso(`${eventForm.endDate}T${eventForm.endTime}`);
      if (!endIso) {
        setActionError(t('prodcenter.calendar.needEnd'));
        return;
      }
      if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
        setActionError(t('prodcenter.calendar.endAfter'));
        return;
      }
    }
    const payload: Record<string, unknown> = {
      title: eventForm.title.trim(),
      description: eventForm.description.trim(),
      starts_at: startIso,
      ends_at: endIso,
      reminder_minutes: Number(eventForm.reminder) || 0,
      meeting_link: eventForm.meetingLink.trim(),
      notes: eventForm.notes.trim(),
      invite: eventForm.invite.trim(),
    };
    if (eventForm.id) {
      await runAction('event-save', async () => {
        await apiFetch(`/api/events/${encodeURIComponent(eventForm.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...payload, allow_past: true }),
        });
        setEventForm({ id: '', title: '', description: '', date: '', time: '', endDate: '', endTime: '', reminder: '15', meetingLink: '', notes: '', invite: '' });
        await loadEvents(calMonth);
        setNotice(t('prodcenter.calendar.updated'));
      });
      return;
    }
    await runAction('event-save', async () => {
      await apiFetch('/api/events', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setEventForm({ id: '', title: '', description: '', date: '', time: '', endDate: '', endTime: '', reminder: '15', meetingLink: '', notes: '', invite: '' });
      await loadEvents(calMonth);
      setNotice(t('prodcenter.calendar.created'));
    });
  };

  const deleteEvent = async (event: EventRecord): Promise<void> => {
    setEventDeleteTarget(null);
    await runAction(`event-delete-${event.id}`, async () => {
      await apiFetch(`/api/events/${encodeURIComponent(event.id)}`, { method: 'DELETE' });
      await loadEvents(calMonth);
      setNotice(t('prodcenter.calendar.deleted'));
    });
  };

  // ---------- Chat actions ----------
  const toggleSelectedChat = (id: string): void => {
    setSelectedChats((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const selectAllChats = (): void => {
    setSelectedChats((current) => current.length === chats.length ? [] : chats.map((chat) => chat.id));
  };

  const applyBulk = async (): Promise<void> => {
    if (!selectedChats.length) {
      setActionError(t('prodcenter.chats.selectChats'));
      return;
    }
    if (bulkAction === 'delete') {
      setBulkDeleteConfirm(true);
      return;
    }
    await runAction('bulk', async () => {
      const data = await apiFetch<{ changed?: number }>('/api/conversations/bulk', {
        method: 'POST',
        body: JSON.stringify({ action: bulkAction, conversationIds: selectedChats }),
      });
      setSelectedChats([]);
      await loadChats();
      setNotice(t('prodcenter.chats.bulkDone', { count: Number(data.changed) || 0 }));
    });
  };

  const confirmBulkDelete = async (): Promise<void> => {
    setBulkDeleteConfirm(false);
    await runAction('bulk', async () => {
      const data = await apiFetch<{ changed?: number }>('/api/conversations/bulk', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', conversationIds: selectedChats }),
      });
      setSelectedChats([]);
      await loadChats();
      setNotice(t('prodcenter.chats.bulkDone', { count: Number(data.changed) || 0 }));
    });
  };

  const saveChatFolder = async (chat: ChatRecord, folderValue: string): Promise<void> => {
    const folder = folderValue.trim().slice(0, 32) || 'All';
    await runAction(`folder-${chat.id}`, async () => {
      await apiFetch(`/api/conversations/${encodeURIComponent(chat.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ folder }),
      });
      setFolderEditId('');
      setFolderEditValue('');
      await loadChats();
      setNotice(t('prodcenter.chats.folderSaved'));
    });
  };

  const removeChatFolder = async (chat: ChatRecord): Promise<void> => {
    await saveChatFolder(chat, 'All');
  };

  const loadChatFolders = async (): Promise<void> => {
    try {
      const data = await apiFetch<{ folders?: Array<{ id: string; name: string }> }>('/api/chat-folders');
      setChatFolders(Array.isArray(data.folders) ? data.folders : []);
    } catch {
      setActionError(t('prodcenter.loadError'));
    }
  };

  const createChatFolder = async (): Promise<void> => {
    const name = chatFolderForm.trim();
    if (!name) return;
    await runAction('chat-folder-create', async () => {
      await apiFetch('/api/chat-folders', { method: 'POST', body: JSON.stringify({ name }) });
      setChatFolderForm('');
      await loadChatFolders();
      setNotice(t('prodcenter.chats.folderCreated'));
    });
  };

  const renameChatFolder = async (id: string): Promise<void> => {
    const name = editingChatFolderName.trim();
    if (!name) return;
    await runAction(`chat-folder-rename-${id}`, async () => {
      await apiFetch(`/api/chat-folders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ name }) });
      setEditingChatFolderId('');
      setEditingChatFolderName('');
      await loadChatFolders();
      await loadChats();
      setNotice(t('prodcenter.chats.folderRenamed'));
    });
  };

  const deleteChatFolder = async (id: string): Promise<void> => {
    if (!window.confirm(t('prodcenter.chats.confirmDeleteFolder'))) return;
    await runAction(`chat-folder-delete-${id}`, async () => {
      await apiFetch(`/api/chat-folders/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadChatFolders();
      setNotice(t('prodcenter.chats.folderDeleted'));
    });
  };

  // ---------- Workflow actions ----------
  const createRule = async (): Promise<void> => {
    if (!ruleForm.name.trim()) {
      setActionError(t('prodcenter.workflow.needName'));
      return;
    }
    if (ruleForm.trigger === 'keyword' && !ruleForm.keyword.trim()) {
      setActionError(t('prodcenter.workflow.needKeyword'));
      return;
    }
    await runAction('rule-save', async () => {
      await apiFetch('/api/automation/rules', {
        method: 'POST',
        body: JSON.stringify({
          name: ruleForm.name.trim(),
          trigger_kind: ruleForm.trigger,
          keyword: ruleForm.keyword.trim(),
          action_kind: ruleForm.action,
          action_value: ruleForm.actionValue.trim(),
          enabled: ruleForm.enabled,
        }),
      });
      setRuleForm({ name: '', trigger: 'keyword', keyword: '', action: 'create_task', actionValue: '', enabled: true });
      await loadRules();
      setNotice(t('prodcenter.workflow.created'));
    });
  };

  const toggleRule = async (rule: RuleRecord): Promise<void> => {
    await runAction(`rule-toggle-${rule.id}`, async () => {
      await apiFetch(`/api/automation/rules/${encodeURIComponent(rule.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !rule.enabled }),
      });
      await loadRules();
      setNotice(!rule.enabled ? t('prodcenter.workflow.enabled') : t('prodcenter.workflow.disabled'));
    });
  };

  const deleteRule = async (rule: RuleRecord): Promise<void> => {
    setRuleDeleteTarget(null);
    await runAction(`rule-delete-${rule.id}`, async () => {
      await apiFetch(`/api/automation/rules/${encodeURIComponent(rule.id)}`, { method: 'DELETE' });
      await loadRules();
      setNotice(t('prodcenter.workflow.deleted'));
    });
  };

  const filteredTasks = tasks.filter((task) => {
    if (taskFilter === 'open') return !task.completed;
    if (taskFilter === 'done') return Boolean(task.completed);
    return true;
  });
  const taskReminders = tasks.filter((task) => Boolean(task.remind_at));
  const cells = monthCells(calMonth);
  const eventsByDay = new Map<string, EventRecord[]>();
  for (const event of events) {
    const date = event.starts_at ? new Date(event.starts_at) : null;
    if (!date || Number.isNaN(date.getTime())) continue;
    const key = dayKey(date);
    eventsByDay.set(key, [...(eventsByDay.get(key) || []), event]);
  }

  const reminderLabel = (minutes: number): string =>
    minutes <= 0 ? t('prodcenter.calendar.noReminder') : t('prodcenter.calendar.remindBefore', { count: minutes });

  return (
    <div className="w-full space-y-4" data-testid="productivity-center-view">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl font-bold">{t('prodcenter.title')}</h1>
          <p className="text-sm text-ink-2">{t('prodcenter.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => void refreshCurrentTab()}
          className="btn btn-secondary min-h-[44px] px-3 text-xs shrink-0"
        >
          {t('prodcenter.refresh')}
        </button>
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

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {(['tasks', 'reminders', 'saved', 'calendar', 'chats', 'workflow', 'notifications'] as Tab[]).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold ${tab === name ? 'btn btn-primary' : 'btn btn-secondary'}`}
          >
            {t(`prodcenter.tab.${name}`)}
          </button>
        ))}
      </div>

      {/* TASKS */}
      {tab === 'tasks' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.tasks.formTitle')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.tasks.formDesc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.tasks.title')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={taskForm.title}
                maxLength={200}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                placeholder={t('prodcenter.tasks.titlePlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.tasks.description')}</span>
              <textarea
                className="input min-h-[72px] w-full text-base"
                value={taskForm.description}
                maxLength={2000}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                placeholder={t('prodcenter.tasks.descriptionPlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.tasks.due')}</span>
              <input
                type="datetime-local"
                className="input min-h-[48px] w-full text-base"
                value={taskForm.due}
                onChange={(e) => setTaskForm({ ...taskForm, due: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.tasks.priority')}</span>
              <select className="input min-h-[48px] w-full text-base" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="low">{t('prodcenter.tasks.priorityLow')}</option>
                <option value="normal">{t('prodcenter.tasks.priorityNormal')}</option>
                <option value="high">{t('prodcenter.tasks.priorityHigh')}</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('prodcenter.tasks.assignMe')}</span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={taskForm.assignMe}
                onChange={(e) => setTaskForm({ ...taskForm, assignMe: e.target.checked })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.tasks.assignee')}</span>
              <input className="input min-h-[48px] w-full text-base" value={(taskForm as any).assignee || ''} onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value } as any)} placeholder={t('prodcenter.tasks.assigneePlaceholder')} />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('prodcenter.tasks.sharedWithChat')}</span>
              <input type="checkbox" className="w-5 h-5 shrink-0" checked={Boolean((taskForm as any).sharedWithChat)} onChange={(e) => setTaskForm({ ...taskForm, sharedWithChat: e.target.checked } as any)} />
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => void saveTask()}
                disabled={busy === 'task-save'}
                className="btn btn-primary min-h-[48px] flex-1 text-sm"
              >
                {busy === 'task-save' ? t('prodcenter.saving') : taskForm.id ? t('prodcenter.tasks.update') : t('prodcenter.tasks.create')}
              </button>
              {taskForm.id && (
                <button
                  type="button"
                  onClick={() => setTaskForm({ id: '', title: '', description: '', due: '', assignMe: false, priority: 'normal' })}
                  className="btn btn-secondary min-h-[48px] flex-1 text-sm"
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">{t('prodcenter.tasks.listTitle')}</h2>
              <div className="flex gap-1">
                {(['open', 'done', 'all'] as TaskFilter[]).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setTaskFilter(filter)}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold ${taskFilter === filter ? 'btn btn-primary' : 'btn btn-secondary'}`}
                  >
                    {t(`prodcenter.tasks.filter.${filter}`)}
                  </button>
                ))}
              </div>
            </div>
            {renderState(tasksLoading, tasksError, () => void loadTasks())}
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-3">{t('prodcenter.tasks.priority')}</span>
              <select className="input min-h-[40px] text-xs" value={taskPriorityFilter} onChange={(e) => { setTaskPriorityFilter(e.target.value); }}>
                <option value="">{t('prodcenter.tasks.allPriorities')}</option>
                <option value="low">{t('prodcenter.tasks.priorityLow')}</option>
                <option value="normal">{t('prodcenter.tasks.priorityNormal')}</option>
                <option value="high">{t('prodcenter.tasks.priorityHigh')}</option>
              </select>
              <button type="button" onClick={() => void loadTasks()} className="btn btn-secondary text-xs min-h-[40px]">{t('common.refresh')}</button>
            </div>
            {!tasksLoading && !tasksError && filteredTasks.length === 0 && (
              <p className="text-sm text-ink-3">{t('prodcenter.tasks.empty')}</p>
            )}
            {!tasksLoading && !tasksError && filteredTasks.length > 0 && (
              <ul className="space-y-2">
                {filteredTasks.map((task) => (
                  <li key={task.id} className="rounded-xl border border-line p-3 space-y-2">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-5 h-5 mt-0.5 shrink-0"
                        checked={Boolean(task.completed)}
                        onChange={() => void toggleTask(task)}
                        disabled={busy === `task-toggle-${task.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`text-sm font-semibold break-words ${task.completed ? 'line-through text-ink-3' : ''}`}>
                          {task.title || t('prodcenter.tasks.untitled')} {task.priority && task.priority !== 'normal' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded border border-line">{task.priority}</span>}
                        </div>
                        {task.description && <div className="text-xs text-ink-2 break-words mt-1">{task.description}</div>}
                        <div className="text-[11px] text-ink-3 mt-1 space-y-0.5">
                          {task.due_at && <div>{t('prodcenter.tasks.dueAt', { time: formatWhen(task.due_at) })}</div>}
                          {task.assigned_name && <div>{t('prodcenter.tasks.assignee', { name: task.assigned_name })}</div>}
                          {task.remind_at && <div>{t('prodcenter.tasks.remindAt', { time: formatWhen(task.remind_at) })}</div>}
                        </div>
                      </div>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTaskForm({
                            id: task.id,
                            title: task.title || '',
                            description: task.description || '',
                            due: toLocalInput(task.due_at),
                            assignMe: task.assigned_to === currentUser.id,
                            priority: task.priority || 'normal',
                          });
                          setNotice('');
                          setActionError('');
                        }}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaskDeleteTarget(task)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('prodcenter.delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-ink-3">{t('prodcenter.tasks.noPriorityNote')}</p>
          </section>
        </>
      )}

      {/* REMINDERS */}
      {tab === 'reminders' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.reminders.formTitle')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.reminders.formDesc')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRemForm({ ...remForm, target: 'message' })}
                className={`min-h-[48px] rounded-xl text-xs font-semibold ${remForm.target === 'message' ? 'btn btn-primary' : 'btn btn-secondary'}`}
              >
                {t('prodcenter.reminders.forMessage')}
              </button>
              <button
                type="button"
                onClick={() => setRemForm({ ...remForm, target: 'task' })}
                className={`min-h-[48px] rounded-xl text-xs font-semibold ${remForm.target === 'task' ? 'btn btn-primary' : 'btn btn-secondary'}`}
              >
                {t('prodcenter.reminders.forTask')}
              </button>
            </div>
            {remForm.target === 'message' ? (
              <>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('prodcenter.reminders.message')}</span>
                  {renderState(savedLoading, savedError, () => void loadSaved())}
                  {!savedLoading && !savedError && (
                    <select
                      className="input min-h-[48px] w-full text-base"
                      value={remForm.messageId}
                      onChange={(e) => setRemForm({ ...remForm, messageId: e.target.value })}
                    >
                      <option value="">{t('prodcenter.reminders.general')}</option>
                      {savedItems.filter((item) => item.message_id).map((item) => (
                        <option key={item.id} value={String(item.message_id)}>
                          {(item.body || t('prodcenter.saved.noText')).slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium">{t('prodcenter.reminders.note')}</span>
                  <input
                    className="input min-h-[48px] w-full text-base"
                    value={remForm.note}
                    maxLength={300}
                    onChange={(e) => setRemForm({ ...remForm, note: e.target.value })}
                    placeholder={t('prodcenter.reminders.notePlaceholder')}
                  />
                </label>
              </>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('prodcenter.reminders.task')}</span>
                {renderState(tasksLoading, tasksError, () => void loadTasks())}
                {!tasksLoading && !tasksError && (
                  <select
                    className="input min-h-[48px] w-full text-base"
                    value={remForm.taskId}
                    onChange={(e) => setRemForm({ ...remForm, taskId: e.target.value })}
                  >
                    <option value="">{t('prodcenter.reminders.chooseTaskPlaceholder')}</option>
                    {tasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {(task.title || t('prodcenter.tasks.untitled')).slice(0, 60)}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.reminders.when')}</span>
              <input
                type="datetime-local"
                className="input min-h-[48px] w-full text-base"
                value={remForm.when}
                onChange={(e) => setRemForm({ ...remForm, when: e.target.value })}
              />
            </label>
            <button
              type="button"
              onClick={() => void saveReminder()}
              disabled={busy === 'rem-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'rem-save' ? t('prodcenter.saving') : t('prodcenter.reminders.save')}
            </button>
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.reminders.listTitle')}</h2>
            {renderState(remindersLoading, remindersError, () => void loadReminders(), !remindersLoading && !remindersError && reminders.length === 0 ? t('prodcenter.reminders.empty') : undefined)}
            {!remindersLoading && !remindersError && reminders.length > 0 && (
              <ul className="space-y-2">
                {reminders.map((reminder) => (
                  <li key={reminder.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="text-sm font-semibold break-words">
                      {reminder.note?.trim() || t('prodcenter.reminders.generic')}
                    </div>
                    {reminder.body && <div className="text-xs text-ink-2 break-words">{reminder.body}</div>}
                    <div className="text-[11px] text-ink-3">
                      {formatWhen(reminder.remind_at)}
                      {' · '}
                      {reminder.done ? t('prodcenter.reminders.done') : reminder.due ? t('prodcenter.reminders.due') : t('prodcenter.reminders.pending')}
                    </div>
                    <button
                      type="button"
                      onClick={() => setReminderDeleteTarget(reminder)}
                      className="btn btn-secondary min-h-[44px] w-full text-xs"
                    >
                      {t('prodcenter.reminders.cancel')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!tasksLoading && !tasksError && taskReminders.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-line">
                <h3 className="text-sm font-semibold">{t('prodcenter.reminders.taskListTitle')}</h3>
                <ul className="space-y-2">
                  {taskReminders.map((task) => (
                    <li key={task.id} className="rounded-xl border border-line p-3 space-y-2">
                      <div className="text-sm font-semibold break-words">{task.title || t('prodcenter.tasks.untitled')}</div>
                      <div className="text-[11px] text-ink-3">{formatWhen(task.remind_at)}</div>
                      <button
                        type="button"
                        onClick={() => void clearTaskReminder(task)}
                        disabled={busy === `task-rem-${task.id}`}
                        className="btn btn-secondary min-h-[44px] w-full text-xs"
                      >
                        {t('prodcenter.reminders.cancel')}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}

      {/* SAVED + NOTES */}
      {tab === 'saved' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.saved.title')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.saved.desc')}</p>
            </div>
            {renderState(savedLoading, savedError, () => void loadSaved(), !savedLoading && !savedError && savedItems.length === 0 ? t('prodcenter.saved.empty') : undefined)}
            {!savedLoading && !savedError && savedItems.length > 0 && (
              <ul className="space-y-2">
                {savedItems.map((item) => (
                  <li key={item.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="text-sm break-words">{item.body?.trim() || item.note?.trim() || t('prodcenter.saved.noText')}</div>
                    {item.body?.trim() && item.note?.trim() && (
                      <div className="text-xs text-ink-2 break-words">{item.note}</div>
                    )}
                    <div className="text-[11px] text-ink-3">
                      {item.folder_name || t('prodcenter.saved.title')}
                      {item.created_at ? ` · ${formatWhen(item.created_at)}` : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSavedDeleteTarget(item)}
                      className="btn btn-secondary min-h-[44px] w-full text-xs"
                    >
                      {t('prodcenter.saved.unsave')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.notes.title')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.notes.desc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.notes.noteTitle')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={noteForm.title}
                maxLength={120}
                onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                placeholder={t('prodcenter.notes.titlePlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.notes.content')}</span>
              <textarea
                className="input min-h-[96px] w-full text-base"
                value={noteForm.content}
                onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                placeholder={t('prodcenter.notes.contentPlaceholder')}
              />
            </label>
            <button
              type="button"
              onClick={() => void createNote()}
              disabled={busy === 'note-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'note-save' ? t('prodcenter.saving') : t('prodcenter.notes.create')}
            </button>
            <p className="text-xs text-ink-3">{t('prodcenter.notes.editMissing')}</p>
            {renderState(notesLoading, notesError, () => void loadNotes(), !notesLoading && !notesError && notes.length === 0 ? t('prodcenter.notes.empty') : undefined)}
            {!notesLoading && !notesError && notes.length > 0 && (
              <ul className="space-y-2">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="text-sm font-semibold break-words">{note.title || t('prodcenter.notes.untitled')}</div>
                    {note.content && <div className="text-xs text-ink-2 whitespace-pre-wrap break-words">{note.content}</div>}
                    {note.updated_at && <div className="text-[11px] text-ink-3">{formatWhen(note.updated_at)}</div>}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => startEditNote(note)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteDeleteTarget(note)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('prodcenter.delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* CALENDAR */}
      {tab === 'calendar' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold">{t('prodcenter.calendar.monthTitle')}</h2>
                <p className="text-xs text-ink-2">{t('prodcenter.calendar.monthDesc')}</p>
              </div>
              <input
                type="month"
                className="input min-h-[48px] text-base w-40"
                value={calMonth}
                onChange={(e) => setCalMonth(e.target.value || currentMonth())}
                aria-label={t('prodcenter.calendar.monthTitle')}
              />
            </div>
            {renderState(eventsLoading, eventsError, () => void loadEvents(calMonth))}
            {!eventsLoading && !eventsError && (
              <div className="space-y-1">
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-ink-3">
                  {(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const).map((day) => (
                    <div key={day}>{t(`prodcenter.weekday.${day}`)}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {cells.map((cell) => {
                    const dayEvents = cell.day ? (eventsByDay.get(cell.dateKey) || []) : [];
                    return (
                      <div
                        key={cell.key}
                        className={`min-h-[52px] rounded-lg border p-1 text-[11px] ${cell.day ? 'border-line' : 'border-transparent'} ${dayEvents.length ? 'border-[var(--accent-color)]' : ''}`}
                      >
                        {cell.day && (
                          <>
                            <div className="font-semibold">{cell.day}</div>
                            {dayEvents.length > 0 && (
                              <div className="mt-0.5 text-[10px] accent-text font-semibold">
                                {t('prodcenter.calendar.eventCount', { count: dayEvents.length })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {!eventsLoading && !eventsError && events.length === 0 && (
              <p className="text-sm text-ink-3">{t('prodcenter.calendar.monthEmpty')}</p>
            )}
            {!eventsLoading && !eventsError && events.length > 0 && (
              <ul className="space-y-2">
                {events.map((event) => (
                  <li key={event.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="text-sm font-semibold break-words">{event.title || t('prodcenter.calendar.untitled')}</div>
                    <div className="text-xs text-ink-2 break-words">{formatWhen(event.starts_at)}</div>
                    {event.description && <div className="text-xs text-ink-2 break-words">{event.description}</div>}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => startEditEvent(event)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventDeleteTarget(event)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('prodcenter.delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{eventForm.id ? t('prodcenter.calendar.editTitle') : t('prodcenter.calendar.formTitle')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.calendar.formDesc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.eventTitle')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={eventForm.title}
                maxLength={120}
                onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                placeholder={t('prodcenter.calendar.titlePlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.description')}</span>
              <textarea
                className="input min-h-[72px] w-full text-base"
                value={eventForm.description}
                maxLength={2000}
                onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                placeholder={t('prodcenter.calendar.descriptionPlaceholder')}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('prodcenter.calendar.date')}</span>
                <input
                  type="date"
                  className="input min-h-[48px] w-full text-base"
                  value={eventForm.date}
                  onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('prodcenter.calendar.time')}</span>
                <input
                  type="time"
                  className="input min-h-[48px] w-full text-base"
                  value={eventForm.time}
                  onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('prodcenter.calendar.endDate')}</span>
                <input
                  type="date"
                  className="input min-h-[48px] w-full text-base"
                  value={eventForm.endDate}
                  onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium">{t('prodcenter.calendar.endTime')}</span>
                <input
                  type="time"
                  className="input min-h-[48px] w-full text-base"
                  value={eventForm.endTime}
                  onChange={(e) => setEventForm({ ...eventForm, endTime: e.target.value })}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.reminder')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={eventForm.reminder}
                onChange={(e) => setEventForm({ ...eventForm, reminder: e.target.value })}
              >
                {REMINDER_CHOICES.map((minutes) => (
                  <option key={minutes} value={String(minutes)}>
                    {reminderLabel(minutes)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.meetingLink')}</span>
              <input className="input min-h-[48px] w-full text-base" value={eventForm.meetingLink} onChange={(e) => setEventForm({ ...eventForm, meetingLink: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.invite')}</span>
              <input className="input min-h-[48px] w-full text-base" value={eventForm.invite} onChange={(e) => setEventForm({ ...eventForm, invite: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.calendar.notes')}</span>
              <textarea className="input min-h-[64px] w-full text-base" value={eventForm.notes} onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })} />
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => void saveEvent()}
                disabled={busy === 'event-save'}
                className="btn btn-primary min-h-[48px] flex-1 text-sm"
              >
                {busy === 'event-save' ? t('prodcenter.saving') : eventForm.id ? t('prodcenter.calendar.update') : t('prodcenter.calendar.create')}
              </button>
              {eventForm.id && (
                <button
                  type="button"
                  onClick={() => setEventForm({ id: '', title: '', description: '', date: '', time: '', endDate: '', endTime: '', reminder: '15', meetingLink: '', notes: '', invite: '' })}
                  className="btn btn-secondary min-h-[48px] flex-1 text-sm"
                >
                  {t('common.cancel')}
                </button>
              )}
            </div>
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.calendar.upcomingTitle')}</h2>
            {!eventsLoading && !eventsError && upcoming.length === 0 && (
              <p className="text-sm text-ink-3">{t('prodcenter.calendar.upcomingEmpty')}</p>
            )}
            {!eventsLoading && !eventsError && upcoming.length > 0 && (
              <ul className="space-y-2">
                {upcoming.map((event) => (
                  <li key={event.id} className="rounded-xl border border-line p-3 space-y-1">
                    <div className="text-sm font-semibold break-words">{event.title || t('prodcenter.calendar.untitled')}</div>
                    <div className="text-xs text-ink-2">{formatWhen(event.starts_at)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* CHATS */}
      {tab === 'chats' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.chats.foldersTitle')}</h2>
            </div>
            <div className="flex gap-2">
              <input className="input min-h-[44px] flex-1 text-sm" value={chatFolderForm} onChange={(e) => setChatFolderForm(e.target.value)} placeholder={t('prodcenter.chats.folderPlaceholder')} />
              <button type="button" onClick={() => void createChatFolder()} className="btn btn-primary min-h-[44px] px-4 text-sm">{t('prodcenter.chats.createFolder')}</button>
            </div>
            <ul className="space-y-2">
              {chatFolders.map((folder) => (
                <li key={folder.id} className="flex items-center gap-2 rounded-xl border border-line p-2">
                  {editingChatFolderId === folder.id ? (
                    <>
                      <input className="input min-h-[40px] flex-1 text-sm" value={editingChatFolderName} onChange={(e) => setEditingChatFolderName(e.target.value)} />
                      <button type="button" onClick={() => void renameChatFolder(folder.id)} className="btn btn-primary min-h-[40px] text-xs">{t('common.save')}</button>
                      <button type="button" onClick={() => { setEditingChatFolderId(''); setEditingChatFolderName(''); }} className="btn btn-secondary min-h-[40px] text-xs">{t('common.cancel')}</button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm">{folder.name}</span>
                      <button type="button" onClick={() => { setEditingChatFolderId(folder.id); setEditingChatFolderName(folder.name); }} className="btn btn-secondary min-h-[40px] text-xs">{t('common.edit')}</button>
                      <button type="button" onClick={() => void deleteChatFolder(folder.id)} className="btn btn-secondary min-h-[40px] text-xs">{t('prodcenter.delete')}</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.chats.bulkTitle')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.chats.bulkDesc')}</p>
            </div>
            {renderState(chatsLoading, chatsError, () => void loadChats(), !chatsLoading && !chatsError && chats.length === 0 ? t('prodcenter.chats.empty') : undefined)}
            {!chatsLoading && !chatsError && chats.length > 0 && (
              <>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    className="input min-h-[48px] flex-1 text-base"
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value)}
                    aria-label={t('prodcenter.chats.bulkAction')}
                  >
                    {BULK_ACTIONS.map((action) => (
                      <option key={action} value={action}>{t(`prodcenter.chats.action.${action}`)}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void applyBulk()}
                    disabled={busy === 'bulk'}
                    className="btn btn-primary min-h-[48px] px-4 text-sm"
                  >
                    {busy === 'bulk' ? t('prodcenter.saving') : t('prodcenter.chats.apply')}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-3">{t('prodcenter.chats.selected', { count: selectedChats.length })}</span>
                  <button type="button" onClick={selectAllChats} className="btn btn-secondary min-h-[44px] px-3 text-xs">
                    {selectedChats.length === chats.length ? t('prodcenter.chats.selectNone') : t('prodcenter.chats.selectAll')}
                  </button>
                </div>
                <ul className="space-y-2">
                  {chats.map((chat) => {
                    const title = chat.title?.trim() || t('prodcenter.chats.untitled');
                    const folder = chat.folder?.trim() || 'All';
                    const editing = folderEditId === chat.id;
                    return (
                      <li key={chat.id} className="rounded-xl border border-line p-3 space-y-2">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            className="w-5 h-5 mt-0.5 shrink-0"
                            checked={selectedChats.includes(chat.id)}
                            onChange={() => toggleSelectedChat(chat.id)}
                            aria-label={t('prodcenter.chats.selectChat', { title })}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-sm font-semibold break-words">{title}</div>
                            <div className="flex flex-wrap gap-1 text-[11px] text-ink-3">
                              <span className="px-2 py-0.5 rounded-full border border-line">{t('prodcenter.chats.folder', { name: folder })}</span>
                              {chat.pinned && <span className="px-2 py-0.5 rounded-full border border-line">{t('prodcenter.chats.pinned')}</span>}
                              {chat.muted && <span className="px-2 py-0.5 rounded-full border border-line">{t('prodcenter.chats.muted')}</span>}
                              {chat.archived && <span className="px-2 py-0.5 rounded-full border border-line">{t('prodcenter.chats.archived')}</span>}
                              {Number(chat.unread_count) > 0 && (
                                <span className="px-2 py-0.5 rounded-full border border-line accent-text">
                                  {t('prodcenter.chats.unread', { count: Number(chat.unread_count) })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {editing ? (
                          <div className="space-y-2">
                            <label className="block space-y-1">
                              <span className="text-xs font-medium">{t('prodcenter.chats.folderName')}</span>
                              <input
                                className="input min-h-[48px] w-full text-base"
                                value={folderEditValue}
                                maxLength={32}
                                onChange={(e) => setFolderEditValue(e.target.value)}
                                placeholder={t('prodcenter.chats.folderPlaceholder')}
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => void saveChatFolder(chat, folderEditValue)}
                                disabled={busy === `folder-${chat.id}`}
                                className="btn btn-primary min-h-[44px] text-xs"
                              >
                                {t('common.save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFolderEditId('');
                                  setFolderEditValue('');
                                }}
                                className="btn btn-secondary min-h-[44px] text-xs"
                              >
                                {t('common.cancel')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setFolderEditId(chat.id);
                                setFolderEditValue(folder === 'All' ? '' : folder);
                              }}
                              className="btn btn-secondary min-h-[44px] text-xs"
                            >
                              {t('prodcenter.chats.changeFolder')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void removeChatFolder(chat)}
                              disabled={folder === 'All' || busy === `folder-${chat.id}`}
                              className="btn btn-secondary min-h-[44px] text-xs disabled:opacity-50"
                            >
                              {t('prodcenter.chats.removeFolder')}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <p className="text-xs text-ink-3">{t('prodcenter.chats.folderNote')}</p>
          </section>
        </>
      )}

      {/* WORKFLOW */}
      {tab === 'workflow' && (
        <>
          <section className="card p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="font-display text-lg font-bold">{t('prodcenter.workflow.formTitle')}</h2>
              <p className="text-xs text-ink-2">{t('prodcenter.workflow.formDesc')}</p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.workflow.name')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={ruleForm.name}
                maxLength={60}
                onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                placeholder={t('prodcenter.workflow.namePlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.workflow.trigger')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={ruleForm.trigger}
                onChange={(e) => setRuleForm({ ...ruleForm, trigger: e.target.value })}
              >
                {TRIGGER_KINDS.map((trigger) => (
                  <option key={trigger} value={trigger}>{t(`prodcenter.workflow.triggerKind.${trigger}`)}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.workflow.keyword')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={ruleForm.keyword}
                maxLength={60}
                onChange={(e) => setRuleForm({ ...ruleForm, keyword: e.target.value })}
                placeholder={t('prodcenter.workflow.keywordPlaceholder')}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.workflow.action')}</span>
              <select
                className="input min-h-[48px] w-full text-base"
                value={ruleForm.action}
                onChange={(e) => setRuleForm({ ...ruleForm, action: e.target.value })}
              >
                {ACTION_KINDS.map((action) => (
                  <option key={action} value={action}>{t(`prodcenter.workflow.actionKind.${action}`)}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">{t('prodcenter.workflow.actionValue')}</span>
              <input
                className="input min-h-[48px] w-full text-base"
                value={ruleForm.actionValue}
                maxLength={120}
                onChange={(e) => setRuleForm({ ...ruleForm, actionValue: e.target.value })}
                placeholder={t('prodcenter.workflow.actionValuePlaceholder')}
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 cursor-pointer">
              <span className="text-sm font-medium">{t('prodcenter.workflow.enabledLabel')}</span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={ruleForm.enabled}
                onChange={(e) => setRuleForm({ ...ruleForm, enabled: e.target.checked })}
              />
            </label>
            <button
              type="button"
              onClick={() => void createRule()}
              disabled={busy === 'rule-save'}
              className="btn btn-primary min-h-[48px] w-full text-sm"
            >
              {busy === 'rule-save' ? t('prodcenter.saving') : t('prodcenter.workflow.create')}
            </button>
          </section>

          <section className="card p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.workflow.listTitle')}</h2>
            {renderState(rulesLoading, rulesError, () => void loadRules(), !rulesLoading && !rulesError && rules.length === 0 ? t('prodcenter.workflow.empty') : undefined)}
            {!rulesLoading && !rulesError && rules.length > 0 && (
              <ul className="space-y-2">
                {rules.map((rule) => (
                  <li key={rule.id} className="rounded-xl border border-line p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold break-words">{rule.name || t('prodcenter.workflow.untitled')}</div>
                      <span className="text-[11px] shrink-0 px-2 py-0.5 rounded-full border border-line">
                        {rule.enabled ? t('prodcenter.workflow.active') : t('prodcenter.workflow.paused')}
                      </span>
                    </div>
                    <div className="text-xs text-ink-2 break-words">
                      {t(`prodcenter.workflow.triggerKind.${rule.trigger_kind || 'keyword'}`)}
                      {rule.keyword ? ` · ${rule.keyword}` : ''}
                    </div>
                    <div className="text-xs text-ink-2 break-words">
                      {t(`prodcenter.workflow.actionKind.${rule.action_kind || 'create_task'}`)}
                      {rule.action_value ? ` · ${rule.action_value}` : ''}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleRule(rule)}
                        disabled={busy === `rule-toggle-${rule.id}`}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {rule.enabled ? t('prodcenter.workflow.disable') : t('prodcenter.workflow.enable')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRuleDeleteTarget(rule)}
                        className="btn btn-secondary min-h-[44px] text-xs"
                      >
                        {t('prodcenter.delete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Confirm modals */}
      {taskDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.tasks.deleteTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.tasks.deleteTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('prodcenter.tasks.deleteBody', { title: taskDeleteTarget.title || t('prodcenter.tasks.untitled') })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void deleteTask(taskDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.delete')}
              </button>
              <button type="button" onClick={() => setTaskDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {reminderDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.reminders.cancelTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.reminders.cancelTitle')}</h2>
            <p className="text-sm text-ink-2">{t('prodcenter.reminders.cancelBody')}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => void cancelReminder(reminderDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.reminders.cancelConfirm')}
              </button>
              <button type="button" onClick={() => setReminderDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {savedDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.saved.unsaveTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.saved.unsaveTitle')}</h2>
            <p className="text-sm text-ink-2">{t('prodcenter.saved.unsaveBody')}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => void unsaveMessage(savedDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.saved.unsave')}
              </button>
              <button type="button" onClick={() => setSavedDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingNote && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setEditingNote(null)}>
          <div className="surface rounded-2xl p-4 w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-base font-bold">{t('prodcenter.notes.edit')}</h2>
            <input className="input min-h-[48px] w-full text-base" value={editingNoteTitle} onChange={(e) => setEditingNoteTitle(e.target.value)} />
            <textarea className="input min-h-[96px] w-full text-base" value={editingNoteContent} onChange={(e) => setEditingNoteContent(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEditingNote(null)} className="btn btn-secondary min-h-[44px] text-xs">{t('common.cancel')}</button>
              <button type="button" onClick={() => void saveNoteEdit()} className="btn btn-primary min-h-[44px] text-xs">{t('common.save')}</button>
            </div>
          </div>
        </div>
      )}

      {noteDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.notes.deleteTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.notes.deleteTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('prodcenter.notes.deleteBody', { title: noteDeleteTarget.title || t('prodcenter.notes.untitled') })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void deleteNote(noteDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.delete')}
              </button>
              <button type="button" onClick={() => setNoteDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {eventDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.calendar.deleteTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.calendar.deleteTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('prodcenter.calendar.deleteBody', { title: eventDeleteTarget.title || t('prodcenter.calendar.untitled') })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void deleteEvent(eventDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.delete')}
              </button>
              <button type="button" onClick={() => setEventDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.chats.bulkDeleteTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.chats.bulkDeleteTitle')}</h2>
            <p className="text-sm text-ink-2">{t('prodcenter.chats.bulkDeleteBody', { count: selectedChats.length })}</p>
            <div className="space-y-2">
              <button type="button" onClick={() => void confirmBulkDelete()} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.chats.bulkDeleteConfirm')}
              </button>
              <button type="button" onClick={() => setBulkDeleteConfirm(false)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {ruleDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={t('prodcenter.workflow.deleteTitle')}>
          <div className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-line p-4 space-y-4 shadow-xl">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.workflow.deleteTitle')}</h2>
            <p className="text-sm text-ink-2">
              {t('prodcenter.workflow.deleteBody', { name: ruleDeleteTarget.name || t('prodcenter.workflow.untitled') })}
            </p>
            <div className="space-y-2">
              <button type="button" onClick={() => void deleteRule(ruleDeleteTarget)} className="btn btn-primary min-h-[52px] w-full text-sm">
                {t('prodcenter.delete')}
              </button>
              <button type="button" onClick={() => setRuleDeleteTarget(null)} className="btn btn-secondary min-h-[48px] w-full text-sm">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <section className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">{t('prodcenter.notifications.title')}</h2>
            <select value={notifSort} onChange={(e) => setNotifSort(e.target.value as any)} className="input text-xs w-auto">
              <option value="priority">{t('prodcenter.notifications.priority')}</option>
              <option value="newest">{t('prodcenter.notifications.newest')}</option>
            </select>
          </div>
          {notificationsLoading && <div className="text-sm text-ink-3">{t('common.loading')}</div>}
          {groupNotifications(notifications).map((g: any) => (
            <div key={g.group} className="space-y-1">
              <div className="text-xs font-semibold">{g.group} ({g.items.length})</div>
              {(notifSort === 'priority' ? sortByPriority(g.items) : g.items).map((n: any) => (
                <div key={n.id} className="card p-2 text-xs">{n.title || n.body}</div>
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

export default ProductivityCenterView;
