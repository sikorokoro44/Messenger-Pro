// Pure helper for sharing one message as text.
export interface MessageSharePayload {
  title: string;
  text: string;
  canShare: boolean;
}

export function buildMessageSharePayload(message: unknown): MessageSharePayload {
  const record = (message && typeof message === 'object' ? message : {}) as Record<string, unknown>;
  const body = String(record.body ?? record.text ?? '').trim();
  const sender = String(record.sender_name ?? record.senderName ?? record.sender_id ?? '').trim();
  if (!body) return { title: 'Message', text: '', canShare: false };
  const text = sender ? `${sender}: ${body}` : body;
  return { title: 'Share message', text: text.slice(0, 2000), canShare: true };
}
