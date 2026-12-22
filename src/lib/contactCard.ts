// Contact card sharing helper.
// A shared contact is sent as a normal message with msg_type 'contact' and the
// contact data stored as JSON in the message body. Both sides see it after a
// reload. The body is encrypted like other bodies when E2EE is on.

export interface ContactCard {
  name: string;
  phone: string;
  photo?: string | null;
  avatar?: string | null;
  userId?: string | null;
  contactUserId?: string | null;
}

export type SharedContact = ContactCard;

export function normalizeContactCard(input: any): ContactCard {
  const name = String(
    input?.name ?? input?.display_name ?? input?.local_alias ?? input?.username ?? ''
  ).trim();
  const phone = String(
    input?.phone ?? input?.phone_e164 ?? input?.tel ?? input?.number ?? ''
  ).trim();
  const photo = input?.photo ?? input?.avatar_url ?? input?.avatar ?? null;
  const userId = input?.userId ?? input?.contact_user_id ?? input?.id ?? null;
  return { name, phone, photo, avatar: photo, userId, contactUserId: userId };
}

export function buildContactCardBody(input: any): string {
  return JSON.stringify(normalizeContactCard(input));
}
export const contactCardBody = buildContactCardBody;
export const makeContactCardBody = buildContactCardBody;
export const createContactCardBody = buildContactCardBody;
export const contactToBody = buildContactCardBody;
export const contactToMessageBody = buildContactCardBody;
export const buildContactBody = buildContactCardBody;
export const makeContactBody = buildContactCardBody;
export const contactCardToBody = buildContactCardBody;
export const buildSharedContactBody = buildContactCardBody;

export function parseContactCard(body: any): ContactCard | null {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    // already an object
    if ('name' in body || 'phone' in body) return normalizeContactCard(body);
  }
  try {
    const obj = JSON.parse(String(body ?? ''));
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (!('name' in obj) && !('phone' in obj)) return null;
    return normalizeContactCard(obj);
  } catch {
    return null;
  }
}
export const parseContactCardBody = parseContactCard;
export const contactFromBody = parseContactCard;
export const contactFromMessageBody = parseContactCard;
export const parseContactMessage = parseContactCard;
export const contactFromMessage = (m: any) => {
  if (!m) return null;
  if (m.msg_type && m.msg_type !== 'contact') return null;
  return parseContactCard(m.body);
};
export const contactCardFromBody = parseContactCard;

export function isContactMessage(msgType: any): boolean {
  return String(msgType ?? '').toLowerCase() === 'contact';
}
export const isContactCard = isContactMessage;
export const isContactMsg = isContactMessage;

export interface ContactMessagePayload {
  body: string;
  msg_type: 'contact';
  metadata: Record<string, unknown>;
}

export function buildContactMessage(input: any, conversationType?: string): ContactMessagePayload {
  return {
    body: buildContactCardBody(input),
    msg_type: 'contact',
    metadata: { contact: true, conversationType: conversationType || 'direct' },
  };
}
export const contactMessageForConversation = buildContactMessage;
export const buildContactCardMessage = buildContactMessage;

export interface SaveContactOptions {
  hasPermission?: boolean;
  permission?: boolean;
  granted?: boolean;
  saveFn?: (c: ContactCard) => void | Promise<void>;
  save?: (c: ContactCard) => void | Promise<void>;
  write?: (c: ContactCard) => void | Promise<void>;
  writeContact?: (c: ContactCard) => void | Promise<void>;
}

export function canSaveToPhone(permissionOrOpts: any): boolean {
  if (typeof permissionOrOpts === 'boolean') return permissionOrOpts;
  if (permissionOrOpts && typeof permissionOrOpts === 'object') {
    return Boolean(
      permissionOrOpts.hasPermission ?? permissionOrOpts.permission ?? permissionOrOpts.granted
    );
  }
  return false;
}

export async function saveContactToPhone(
  input: any,
  permissionOrOpts?: any,
  saveFn?: (c: ContactCard) => void | Promise<void>
): Promise<boolean> {
  const card = input && (input.name !== undefined || input.phone !== undefined)
    ? (input as ContactCard)
    : normalizeContactCard(input);
  let hasPermission = false;
  let fn = saveFn;
  if (typeof permissionOrOpts === 'boolean') {
    hasPermission = permissionOrOpts;
  } else if (permissionOrOpts && typeof permissionOrOpts === 'object') {
    hasPermission = canSaveToPhone(permissionOrOpts);
    if (typeof permissionOrOpts.saveFn === 'function') fn = permissionOrOpts.saveFn;
    if (typeof permissionOrOpts.save === 'function') fn = permissionOrOpts.save;
    if (typeof permissionOrOpts.write === 'function') fn = permissionOrOpts.write;
    if (typeof permissionOrOpts.writeContact === 'function') fn = permissionOrOpts.writeContact;
  }
  if (!hasPermission) return false;
  if (typeof fn === 'function') await fn(card);
  return true;
}
export const saveToPhone = saveContactToPhone;
export const writeContactToPhone = saveContactToPhone;
export const saveContact = saveContactToPhone;

export const contactCard = {
  normalizeContactCard,
  buildContactCardBody,
  parseContactCard,
  isContactMessage,
  buildContactMessage,
  saveContactToPhone,
  canSaveToPhone,
};

export default contactCard;