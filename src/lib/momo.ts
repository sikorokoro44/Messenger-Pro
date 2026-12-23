// Pure helpers for MoMo money requests and airtime/data top-up inside a chat.
// No real money moves here: a real payout needs the owner's merchant account.

export const ESwatini_COUNTRY_CODE = '+268';
export const LOCAL_DIGITS = 8;
export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 10000;

export type Network = 'mtn' | 'eswatini-mobile';

export function normalizeEswatiniPhone(value: unknown): string {
  const raw = String(value ?? '').replace(/[\s\-()]/g, '');
  let digits = raw.replace(/^\+/, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('268')) {
    digits = digits.slice(3);
  }
  if (digits.length === LOCAL_DIGITS && /^\d{8}$/.test(digits)) {
    return `${ESwatini_COUNTRY_CODE}${digits}`;
  }
  // already full
  if (/^268\d{8}$/.test(raw.replace(/^\+/, ''))) {
    return `+${raw.replace(/^\+/, '')}`;
  }
  return '';
}

export function isValidEswatiniPhone(value: unknown): boolean {
  return normalizeEswatiniPhone(value) !== '';
}

export function validateAmount(value: unknown, min = MIN_AMOUNT, max = MAX_AMOUNT): { ok: boolean; amount: number; error: string | null } {
  const n = Number(String(value ?? '').trim());
  if (!Number.isFinite(n)) return { ok: false, amount: 0, error: 'Enter an amount' };
  const amount = Math.round(n * 100) / 100;
  if (amount < min) return { ok: false, amount, error: `Minimum is ${min} SZL` };
  if (amount > max) return { ok: false, amount, error: `Maximum is ${max} SZL` };
  return { ok: true, amount, error: null };
}

export function formatSz (value: unknown): string {
  const n = Number(value) || 0;
  return `SZL ${n.toFixed(2)}`;
}

export interface UssdResult {
  code: string;
  tel: string;
}

export function buildAirtimeUssd(network: Network, phone: unknown, amount: unknown): UssdResult {
  const p = normalizeEswatiniPhone(phone);
  const a = Number(amount) || 0;
  let code = '';
  if (network === 'mtn') {
    code = `*136*${p.replace('+268', '')}*${a}#`;
  } else {
    code = `*123*${p.replace('+268', '')}*${a}#`;
  }
  return { code, tel: `tel:${encodeURIComponent(code)}` };
}

export function buildDataUssd(network: Network, phone: unknown, bundleCode: unknown): UssdResult {
  const p = normalizeEswatiniPhone(phone);
  const b = String(bundleCode ?? '').trim();
  let code = '';
  if (network === 'mtn') {
    code = `*136*${p.replace('+268', '')}*${b}#`;
  } else {
    code = `*123*${p.replace('+268', '')}*${b}#`;
  }
  return { code, tel: `tel:${encodeURIComponent(code)}` };
}

export function buildMomoRequestText(input: { amount: number; phone: string; reason?: string; requester?: string }): string {
  const reason = (input.reason || '').trim();
  const requester = (input.requester || 'me').trim();
  const parts = [
    `MoMo request: ${formatSz(input.amount)} to ${input.phone}.`,
  ];
  if (reason) parts.push(`Reason: ${reason}.`);
  parts.push(`From ${requester}. Open MoMo to pay.`);
  return parts.join(' ');
}

export function buildMomoPayLink(phone: unknown, amount: unknown): string {
  const p = normalizeEswatiniPhone(phone);
  const a = Number(amount) || 0;
  // MTN MoMo Eswatini app/USSD entry point (template; real payout needs merchant account).
  return `tel:${encodeURIComponent(`*123*${p.replace('+268', '')}*${a}#`)}`;
}

export function buildShareText(text: unknown): string {
  return String(text ?? '').trim();
}