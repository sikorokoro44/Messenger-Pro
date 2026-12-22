// On-device broadcast list helper.
// A broadcast list is a saved set of contacts. Sending a broadcast sends one
// normal 1:1 message to each contact. State is stored in the app's own
// storage (localStorage), keyed by the signed-in user id. No server call for
// list storage.

export type BroadcastStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function defaultStorage(): BroadcastStorage | null {
  try {
    const ls = (globalThis as { localStorage?: BroadcastStorage }).localStorage;
    if (ls && typeof ls.getItem === 'function') return ls;
  } catch {
    // ignore
  }
  return null;
}

function resolveStorage(arg?: BroadcastStorage | { storage?: BroadcastStorage } | null): BroadcastStorage | null {
  if (!arg) return defaultStorage();
  if (typeof (arg as BroadcastStorage).getItem === 'function') return arg as BroadcastStorage;
  if ((arg as { storage?: BroadcastStorage }).storage) return (arg as { storage?: BroadcastStorage }).storage || null;
  return defaultStorage();
}

export interface BroadcastList {
  id: string;
  name: string;
  contactIds: string[];
  createdAt: number;
  updatedAt: number;
}

export function broadcastKey(userId: string): string {
  return `mp_broadcast_lists:${userId || 'anon'}`;
}
export const broadcastListsKey = broadcastKey;
export const storageKey = broadcastKey;
export const keyForUser = broadcastKey;

function readLists(userId: string, storage?: BroadcastStorage | { storage?: BroadcastStorage } | null): BroadcastList[] {
  const s = resolveStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(broadcastKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((x) => x && typeof x === 'object')
        .map((x: any) => ({
          id: String(x.id || ''),
          name: String(x.name || ''),
          contactIds: Array.isArray(x.contactIds) ? x.contactIds.map((c: any) => String(c)).filter(Boolean) : [],
          createdAt: Number(x.createdAt || Date.now()),
          updatedAt: Number(x.updatedAt || Date.now()),
        }))
        .filter((x) => x.id);
    }
  } catch {
    // ignore corrupt
  }
  return [];
}

function writeLists(userId: string, lists: BroadcastList[], storage?: BroadcastStorage | { storage?: BroadcastStorage } | null): void {
  const s = resolveStorage(storage);
  if (!s) return;
  try {
    s.setItem(broadcastKey(userId), JSON.stringify(lists));
  } catch {
    // ignore
  }
}

export function getBroadcastLists(userId: string, storage?: BroadcastStorage | { storage?: BroadcastStorage } | null): BroadcastList[] {
  return readLists(userId, resolveStorage(storage));
}
export const getBroadcasts = getBroadcastLists;
export const loadBroadcastLists = getBroadcastLists;
export const listBroadcastLists = getBroadcastLists;
export const getLists = getBroadcastLists;

export function saveBroadcastLists(userId: string, lists: BroadcastList[], storage?: BroadcastStorage | { storage?: BroadcastStorage } | null): void {
  writeLists(userId, lists || [], storage);
}

// Dedup contact ids, keep order.
export function dedupContacts(contactIds: string[] | null | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const c of contactIds || []) {
    const id = String(c || '').trim();
    if (!id) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
export const uniqueContacts = dedupContacts;
export const normalizeContacts = dedupContacts;
export const dedupeContacts = dedupContacts;

export function createBroadcastList(
  userId: string,
  name: string,
  contactIds: string[],
  storage?: BroadcastStorage | { storage?: BroadcastStorage } | null,
): BroadcastList {
  const now = Date.now();
  const list: BroadcastList = {
    id: `bc_${now}_${Math.random().toString(36).slice(2, 8)}`,
    name: String(name || '').trim() || 'Broadcast',
    contactIds: dedupContacts(contactIds),
    createdAt: now,
    updatedAt: now,
  };
  const lists = getBroadcastLists(userId, storage);
  lists.push(list);
  writeLists(userId, lists, storage);
  return list;
}
export const addBroadcastList = createBroadcastList;
export const newBroadcastList = createBroadcastList;
export const saveBroadcastList = createBroadcastList;

export function updateBroadcastList(
  userId: string,
  listId: string,
  patch: Partial<Pick<BroadcastList, 'name' | 'contactIds'>>,
  storage?: BroadcastStorage | { storage?: BroadcastStorage } | null,
): BroadcastList | null {
  const lists = getBroadcastLists(userId, storage);
  const idx = lists.findIndex((l) => l.id === String(listId));
  if (idx < 0) return null;
  if (patch.name !== undefined) lists[idx].name = String(patch.name).trim() || lists[idx].name;
  if (patch.contactIds !== undefined) lists[idx].contactIds = dedupContacts(patch.contactIds);
  lists[idx].updatedAt = Date.now();
  writeLists(userId, lists, storage);
  return lists[idx];
}
export const renameBroadcastList = (userId: string, listId: string, newName: string, storage?: any) =>
  updateBroadcastList(userId, listId, { name: newName }, storage);
export const editBroadcastList = updateBroadcastList;

export function deleteBroadcastList(
  userId: string,
  listId: string,
  storage?: BroadcastStorage | { storage?: BroadcastStorage } | null,
): void {
  const lists = getBroadcastLists(userId, storage).filter((l) => l.id !== String(listId));
  writeLists(userId, lists, storage);
}
export const removeBroadcastList = deleteBroadcastList;
export const deleteBroadcast = deleteBroadcastList;

export function getBroadcastList(
  userId: string,
  listId: string,
  storage?: BroadcastStorage | { storage?: BroadcastStorage } | null,
): BroadcastList | null {
  return getBroadcastLists(userId, storage).find((l) => l.id === String(listId)) || null;
}

export function getBroadcastContacts(list: BroadcastList | null | undefined): string[] {
  return dedupContacts(list?.contactIds || []);
}

export interface BroadcastProgress {
  sent: number;
  total: number;
  failed: string[];
  results: { contactId: string; ok: boolean; error?: string }[];
}

export interface SendBroadcastOptions {
  pauseMs?: number;
  onProgress?: (sent: number, total: number) => void;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function sendBroadcast(
  contactIds: string[],
  send: (contactId: string) => Promise<void> | void,
  opts?: SendBroadcastOptions,
): Promise<BroadcastProgress> {
  const ids = dedupContacts(contactIds);
  const total = ids.length;
  const results: { contactId: string; ok: boolean; error?: string }[] = [];
  const failed: string[] = [];
  let sent = 0;
  const sleep = opts?.sleep || defaultSleep;
  const pauseMs = opts?.pauseMs ?? 0;
  const alreadySent = new Set<string>();
  for (let i = 0; i < ids.length; i++) {
    const cid = ids[i];
    if (alreadySent.has(cid)) continue; // never send twice
    try {
      await send(cid);
      alreadySent.add(cid);
      sent++;
      results.push({ contactId: cid, ok: true });
    } catch (e: any) {
      failed.push(cid);
      results.push({ contactId: cid, ok: false, error: String(e?.message || e || 'failed') });
    }
    if (opts?.onProgress) opts.onProgress(sent, total);
    if (i < ids.length - 1 && pauseMs > 0) {
      await sleep(pauseMs);
    }
  }
  return { sent, total, failed, results };
}
export const broadcastMessage = sendBroadcast;
export const sendBroadcastMessage = sendBroadcast;
export const runBroadcast = sendBroadcast;

export async function retryFailedBroadcast(
  failedIds: string[],
  send: (contactId: string) => Promise<void> | void,
  opts?: SendBroadcastOptions,
): Promise<BroadcastProgress> {
  return sendBroadcast(failedIds, send, opts);
}
export const retryBroadcast = retryFailedBroadcast;
export const retryFailed = retryFailedBroadcast;

// Sending order helper: returns the ordered list of contact ids to send.
export function broadcastSendOrder(contactIds: string[]): string[] {
  return dedupContacts(contactIds);
}
export const sendOrder = broadcastSendOrder;

const broadcastList = {
  broadcastKey,
  getBroadcastLists,
  saveBroadcastLists,
  createBroadcastList,
  updateBroadcastList,
  renameBroadcastList,
  deleteBroadcastList,
  getBroadcastList,
  getBroadcastContacts,
  dedupContacts,
  sendBroadcast,
  retryFailedBroadcast,
  broadcastSendOrder,
};

export default broadcastList;
