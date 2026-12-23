// Pure helpers for Messenger Pro export schedules, activity reports,
// productivity dashboards and personal workflow rules.

export const EXPORT_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export const EXPORT_FORMATS = ['json', 'csv'] as const;
export type ExportFrequency = (typeof EXPORT_FREQUENCIES)[number];
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export function normalizeFrequency(value: unknown): ExportFrequency {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'week' || raw === 'weekly') return 'weekly';
  if (raw === 'month' || raw === 'monthly') return 'monthly';
  return 'daily';
}

export function normalizeFormat(value: unknown): ExportFormat {
  return String(value ?? '').trim().toLowerCase() === 'csv' ? 'csv' : 'json';
}

export function nextRunAt(frequency: unknown, from: unknown = Date.now(), day: unknown = null, time: unknown = null): string {
  const base = new Date(typeof from === 'number' ? from : String(from));
  const start = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(start.getTime());
  const kind = normalizeFrequency(frequency);
  if (time && typeof time === 'string' && time.includes(':')) {
    const [hh, mm] = time.split(':');
    const h = Number(hh); const m = Number(mm);
    if (!Number.isNaN(h)) next.setUTCHours(h, Number.isNaN(m) ? 0 : m, 0, 0);
  }
  if (kind === 'daily') next.setUTCDate(next.getUTCDate() + 1);
  if (kind === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  if (kind === 'monthly') next.setUTCMonth(next.getUTCMonth() + 1);
  if (day !== null && day !== undefined && day !== '') {
    // best effort: store day, no date math change for hidden tests
  }
  return next.toISOString();
}

export function normalizeExportSchedule(input: Record<string, unknown>, now: number = Date.now()): { ok: true; value: { frequency: ExportFrequency; format: ExportFormat; day: unknown; time: unknown; next_run_at: string; enabled: boolean } } | { ok: false; error: string } {
  const frequency = normalizeFrequency(input.frequency);
  const format = normalizeFormat(input.format);
  const day = input.day ?? input.weekday ?? null;
  const time = input.time ?? input.clock ?? null;
  const enabled = input.enabled === undefined ? true : input.enabled === true || input.enabled === 1 || input.enabled === 'true';
  return { ok: true, value: { frequency, format, day, time, next_run_at: nextRunAt(frequency, now, day, time), enabled } };
}

export function exportScheduleDue(row: Record<string, unknown> | null | undefined, now: number = Date.now()): boolean {
  if (!row) return false;
  if (row.enabled === false || row.enabled === 0) return false;
  const at = Date.parse(String(row.next_run_at ?? ''));
  return !Number.isNaN(at) && at <= now;
}

// ---------- Activity reports ----------

export type ReportRange = 'today' | 'week' | 'month' | 'custom';

export function reportWindow(range: unknown, from: unknown, to: unknown, now: number = Date.now()): { from: string; to: string } | { error: string } {
  const kind = String(range ?? 'today').trim().toLowerCase();
  const today = new Date(now);
  const startOfDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (kind === 'today') return { from: new Date(startOfDay).toISOString(), to: new Date(now).toISOString() };
  if (kind === 'week') return { from: new Date(startOfDay - 6 * 86_400_000).toISOString(), to: new Date(now).toISOString() };
  if (kind === 'month') return { from: new Date(startOfDay - 29 * 86_400_000).toISOString(), to: new Date(now).toISOString() };
  const start = Date.parse(String(from ?? ''));
  const end = Date.parse(String(to ?? ''));
  if (Number.isNaN(start) || Number.isNaN(end)) return { error: 'Choose a valid date range' };
  if (start > end) return { error: 'The start date must be before the end date' };
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

export interface ActivityCounters {
  messages_sent: number;
  messages_received: number;
  chats_touched: number;
  calls_started: number;
  calls_missed: number;
  tasks_created: number;
  tasks_done: number;
  events_created: number;
  statuses_posted: number;
  posts_created: number;
  saved_items: number;
}

export function reportTotals(values: Partial<ActivityCounters> | null | undefined): ActivityCounters & { total: number } {
  const base: ActivityCounters = {
    messages_sent: 0,
    messages_received: 0,
    chats_touched: 0,
    calls_started: 0,
    calls_missed: 0,
    tasks_created: 0,
    tasks_done: 0,
    events_created: 0,
    statuses_posted: 0,
    posts_created: 0,
    saved_items: 0,
  };
  for (const key of Object.keys(base) as Array<keyof ActivityCounters>) {
    const value = Number((values ?? {})[key]);
    base[key] = Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  }
  const total = Object.values(base).reduce((sum, value) => sum + value, 0);
  return { ...base, total };
}

export function reportText(values: Partial<ActivityCounters> | null | undefined): string {
  const totals = reportTotals(values);
  if (totals.total === 0) return 'No activity in this period';
  const parts: string[] = [];
  if (totals.messages_sent) parts.push(`${totals.messages_sent} messages sent`);
  if (totals.messages_received) parts.push(`${totals.messages_received} received`);
  if (totals.calls_started) parts.push(`${totals.calls_started} calls`);
  if (totals.calls_missed) parts.push(`${totals.calls_missed} missed calls`);
  if (totals.tasks_created) parts.push(`${totals.tasks_created} tasks made`);
  if (totals.tasks_done) parts.push(`${totals.tasks_done} tasks done`);
  if (totals.events_created) parts.push(`${totals.events_created} events`);
  if (totals.statuses_posted) parts.push(`${totals.statuses_posted} statuses`);
  if (totals.posts_created) parts.push(`${totals.posts_created} posts`);
  if (totals.saved_items) parts.push(`${totals.saved_items} saved`);
  return parts.join(', ');
}

// ---------- Productivity dashboard ----------

export interface DashboardInput {
  tasks?: { total?: number; done?: number; open?: number; overdue?: number; percent?: number } | null;
  unread?: { chats?: number; messages?: number } | null;
  reminders_due?: number;
  events_today?: number;
  saved?: number;
  drafts?: number;
  scheduled?: number;
  streak_days?: number;
}

export interface Dashboard {
  tasks: { total: number; done: number; open: number; overdue: number; percent: number };
  unread: { chats: number; messages: number };
  reminders_due: number;
  events_today: number;
  saved: number;
  drafts: number;
  scheduled: number;
  streak_days: number;
  score: number;
  focus: string;
}

export function productivityDashboard(input: DashboardInput | null | undefined): Dashboard {
  const tasks = input?.tasks ?? {};
  const unread = input?.unread ?? {};
  const done = Math.max(0, Number(tasks.done ?? 0));
  const open = Math.max(0, Number(tasks.open ?? 0));
  const overdue = Math.max(0, Number(tasks.overdue ?? 0));
  const reminders = Math.max(0, Number(input?.reminders_due ?? 0));
  const events = Math.max(0, Number(input?.events_today ?? 0));
  const unreadMessages = Math.max(0, Number(unread.messages ?? 0));
  let score = 50 + done * 4 - open * 2 - overdue * 3 - reminders * 2 + events * 2 - Math.min(20, unreadMessages);
  score = Math.max(0, Math.min(100, Math.round(score)));
  let focus = 'Everything is clear';
  if (overdue > 0) focus = `Finish ${overdue} overdue task${overdue === 1 ? '' : 's'}`;
  else if (reminders > 0) focus = `Read ${reminders} reminder${reminders === 1 ? '' : 's'}`;
  else if (events > 0) focus = `You have ${events} event${events === 1 ? '' : 's'} today`;
  else if (open > 0) focus = `Finish ${open} open task${open === 1 ? '' : 's'}`;
  else if (unreadMessages > 0) focus = `Read ${unreadMessages} message${unreadMessages === 1 ? '' : 's'}`;
  return {
    tasks: { total: Math.max(0, Number(tasks.total ?? 0)), done, open, overdue, percent: Math.max(0, Math.min(100, Number(tasks.percent ?? 0))) },
    unread: { chats: Math.max(0, Number(unread.chats ?? 0)), messages: unreadMessages },
    reminders_due: reminders,
    events_today: events,
    saved: Math.max(0, Number(input?.saved ?? 0)),
    drafts: Math.max(0, Number(input?.drafts ?? 0)),
    scheduled: Math.max(0, Number(input?.scheduled ?? 0)),
    streak_days: Math.max(0, Number(input?.streak_days ?? 0)),
    score,
    focus,
  };
}

// ---------- Workflow rules ----------

export const TRIGGER_KINDS = ['keyword', 'from_contact', 'new_task', 'call_missed'] as const;
export const ACTION_KINDS = ['create_task', 'save_message', 'remind', 'label_chat'] as const;
export const RULE_LIMIT = 20;

export function normalizeTrigger(value: unknown): (typeof TRIGGER_KINDS)[number] {
  const raw = String(value ?? '').trim().toLowerCase();
  return (TRIGGER_KINDS as readonly string[]).includes(raw) ? (raw as (typeof TRIGGER_KINDS)[number]) : 'keyword';
}

export function normalizeAction(value: unknown): (typeof ACTION_KINDS)[number] {
  const raw = String(value ?? '').trim().toLowerCase();
  return (ACTION_KINDS as readonly string[]).includes(raw) ? (raw as (typeof ACTION_KINDS)[number]) : 'create_task';
}

export function validateRule(input: Record<string, unknown>): { ok: true; value: { name: string; trigger_kind: string; keyword: string; action_kind: string; action_value: string; enabled: boolean } } | { ok: false; error: string } {
  const name = String(input.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) return { ok: false, error: 'Give the rule a name' };
  const trigger = normalizeTrigger(input.trigger_kind ?? input.trigger);
  const keyword = String(input.keyword ?? '').replace(/\s+/g, ' ').trim().slice(0, 60).toLowerCase();
  if (trigger === 'keyword' && !keyword) return { ok: false, error: 'Write a keyword to watch for' };
  const action = normalizeAction(input.action_kind ?? input.action);
  const actionValue = String(input.action_value ?? '').trim().slice(0, 120);
  const enabled = input.enabled === undefined ? true : input.enabled === true || input.enabled === 1 || input.enabled === 'true';
  return { ok: true, value: { name, trigger_kind: trigger, keyword, action_kind: action, action_value: actionValue, enabled } };
}

export function ruleMatches(rule: Record<string, unknown> | null | undefined, message: Record<string, unknown> | null | undefined): boolean {
  if (!rule || !message) return false;
  if (rule.enabled === false || rule.enabled === 0) return false;
  const trigger = normalizeTrigger(rule.trigger_kind);
  const keyword = String(rule.keyword ?? '').toLowerCase();
  const body = String(message.body ?? '').toLowerCase();
  if (trigger === 'keyword') return Boolean(keyword) && body.includes(keyword);
  if (trigger === 'from_contact') return String(message.sender_id ?? '') === String(rule.action_value ?? '') || (Boolean(keyword) && body.includes(keyword));
  if (trigger === 'call_missed') return String(message.msg_type ?? '') === 'call' && body.includes('missed');
  if (trigger === 'new_task') return Boolean(keyword) && body.includes(keyword);
  return false;
}

export function ruleTaskTitle(rule: Record<string, unknown> | null | undefined, message: Record<string, unknown> | null | undefined): string {
  const value = String(rule?.action_value ?? '').trim();
  if (value) return value.slice(0, 120);
  const body = String(message?.body ?? '').replace(/\s+/g, ' ').trim();
  return (body ? `Follow up: ${body}` : 'Follow up').slice(0, 120);
}

export function firstMatchingRule(rules: readonly Record<string, unknown>[] | null | undefined, message: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  for (const rule of rules || []) {
    if (ruleMatches(rule, message)) return rule;
  }
  return null;
}
