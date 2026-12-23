// Pure helpers for Messenger Pro productivity: saved messages, folders,
// reminders, notes and tasks.

// ---------- Reminders ----------

export interface ReminderInput {
  remindAt: string;
  note: string;
}

export function normalizeReminderTime(value: unknown, now: number = Date.now()): { value: string | null; error?: string } {
  const raw = String(value ?? '').trim();
  if (!raw) return { value: null, error: 'Choose a time for the reminder' };
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return { value: null, error: 'Choose a valid time' };
  if (date.getTime() <= now) return { value: null, error: 'Choose a time in the future' };
  return { value: date.toISOString() };
}

export function reminderDue(row: Record<string, unknown> | null | undefined, now: number = Date.now()): boolean {
  if (!row) return false;
  if (row.done === true || row.done === 1) return false;
  const at = Date.parse(String(row.remind_at ?? ''));
  if (Number.isNaN(at)) return false;
  return at <= now;
}

export function reminderText(row: Record<string, unknown> | null | undefined): string {
  const note = String(row?.note ?? '').trim();
  if (note) return note;
  return 'Reminder for a saved message';
}

// ---------- Saved messages and folders ----------

export function normalizeFolderName(value: unknown, fallback = 'Saved'): string {
  const name = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return name || fallback;
}

export function groupSaved(
  rows: readonly Record<string, unknown>[] | null | undefined,
  folders: readonly Record<string, unknown>[] | null | undefined
): Array<{ id: string; name: string; count: number; items: Record<string, unknown>[] }> {
  const list = [...(rows || [])];
  const groups: Array<{ id: string; name: string; count: number; items: Record<string, unknown>[] }> = [];
  const seen = new Set<string>();
  for (const folder of folders || []) {
    const id = String(folder.id ?? '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const items = list.filter((row) => String(row.folder_id ?? '') === id);
    groups.push({ id, name: normalizeFolderName(folder.name), count: items.length, items });
  }
  const loose = list.filter((row) => !row.folder_id || !seen.has(String(row.folder_id)));
  if (loose.length) {
    groups.push({ id: '', name: 'Saved', count: loose.length, items: loose });
  }
  return groups;
}

export function searchSaved(rows: readonly Record<string, unknown>[] | null | undefined, query: unknown): Record<string, unknown>[] {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...(rows || [])];
  return (rows || []).filter((row) => {
    const haystack = `${String(row.note ?? '')} ${String(row.body ?? '')} ${String(row.folder_name ?? '')}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function toggleSaved(rows: readonly Record<string, unknown>[] | null | undefined, messageId: unknown): { saved: boolean; rows: Record<string, unknown>[] } {
  const id = String(messageId ?? '');
  const list = [...(rows || [])];
  const index = list.findIndex((row) => String(row.message_id ?? '') === id);
  if (index >= 0) {
    list.splice(index, 1);
    return { saved: false, rows: list };
  }
  return { saved: true, rows: list };
}

// ---------- Tasks ----------

export function taskFromMessage(message: Record<string, unknown> | null | undefined, fallback = 'Follow up'): { title: string; description: string; source_message_id: string | null } {
  const row = message ?? {};
  const body = String(row.body ?? '').replace(/\s+/g, ' ').trim();
  const source = String(row.id ?? '');
  const title = body ? (body.length > 80 ? `${body.slice(0, 77)}...` : body) : fallback;
  const sender = String(row.sender_name ?? '').trim();
  return {
    title,
    description: sender ? `From ${sender}` : '',
    source_message_id: source || null,
  };
}

export interface TaskInput {
  title: string;
  description: string;
  due_at: string | null;
  list_id: string | null;
  assigned_to: string | null;
  shared_with: string[];
  remind_at: string | null;
  priority: 'low' | 'normal' | 'high';
}

export function validateTaskInput(input: Record<string, unknown>, now: number = Date.now()): { ok: true; value: TaskInput } | { ok: false; error: string } {
  const title = String(input.title ?? '').replace(/\s+/g, ' ').trim();
  if (!title) return { ok: false, error: 'Task title required' };
  const description = String(input.description ?? '').trim().slice(0, 2000);
  let due: string | null = null;
  if (input.due_at !== undefined && input.due_at !== null && String(input.due_at).trim() !== '') {
    const date = new Date(String(input.due_at));
    if (Number.isNaN(date.getTime())) return { ok: false, error: 'Choose a valid deadline' };
    if (date.getTime() < now) return { ok: false, error: 'Choose a deadline in the future' };
    due = date.toISOString();
  }
  let remind: string | null = null;
  if (input.remind_at !== undefined && input.remind_at !== null && String(input.remind_at).trim() !== '') {
    const check = normalizeReminderTime(input.remind_at, now);
    if (check.error) return { ok: false, error: check.error };
    remind = check.value;
  }
  const shared = Array.isArray(input.shared_with) ? [...new Set(input.shared_with.map((id) => String(id)).filter(Boolean))] : [];
  const priorityRaw = String(input.priority ?? 'normal').toLowerCase();
  const priority = priorityRaw === 'low' || priorityRaw === 'high' ? priorityRaw : 'normal';
  return {
    ok: true,
    value: {
      title,
      description,
      due_at: due,
      list_id: String(input.list_id ?? '').trim() || null,
      assigned_to: String(input.assigned_to ?? '').trim() || null,
      shared_with: shared,
      remind_at: remind,
      priority,
    },
  };
}

export function normalizeTaskListName(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'My tasks';
}

export function taskStats(rows: readonly Record<string, unknown>[] | null | undefined): { total: number; done: number; open: number; overdue: number; percent: number } {
  const now = Date.now();
  const list = [...(rows || [])];
  const done = list.filter((row) => row.completed === true || row.completed === 1).length;
  const overdue = list.filter((row) => {
    if (row.completed === true || row.completed === 1) return false;
    const due = Date.parse(String(row.due_at ?? ''));
    return !Number.isNaN(due) && due < now;
  }).length;
  const total = list.length;
  return { total, done, open: total - done, overdue, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function taskReminderDue(row: Record<string, unknown> | null | undefined, now: number = Date.now()): boolean {
  if (!row) return false;
  if (row.completed === true || row.completed === 1) return false;
  if (row.remind_done === true || row.remind_done === 1) return false;
  const at = Date.parse(String(row.remind_at ?? ''));
  if (Number.isNaN(at)) return false;
  return at <= now;
}

export function canSeeTask(row: Record<string, unknown> | null | undefined, userId: string): boolean {
  if (!row) return false;
  if (String(row.user_id ?? '') === userId) return true;
  if (String(row.assigned_to ?? '') === userId) return true;
  let shared: unknown = row.shared_with_json ?? row.shared_with ?? [];
  if (typeof shared === 'string') {
    try {
      shared = JSON.parse(shared);
    } catch {
      shared = [];
    }
  }
  return Array.isArray(shared) && shared.map(String).includes(userId);
}

export function canEditTask(row: Record<string, unknown> | null | undefined, userId: string): boolean {
  if (!row) return false;
  return String(row.user_id ?? '') === userId;
}

export function taskAssigneeLabel(row: Record<string, unknown> | null | undefined): string {
  const name = String(row?.assigned_name ?? row?.assigned_to ?? '').trim();
  return name || 'Unassigned';
}
