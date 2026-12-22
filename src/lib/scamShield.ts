// On-device scam shield. Pure, synchronous, no network calls.
// Takes message text and returns a risk level plus the list of signal keys
// that fired. Used to show a soft warning banner in an open chat.

export type ScamRiskLevel = 'none' | 'low' | 'medium' | 'high';

export interface ScamShieldResult {
  risk: ScamRiskLevel;
  riskLevel: ScamRiskLevel;
  level: ScamRiskLevel;
  signals: string[];
  signalKeys: string[];
  keys: string[];
  hasRisk: boolean;
}

// Stable signal keys (used by tests and UI).
export const SCAM_SIGNAL_OTP = 'otp_request';
export const SCAM_SIGNAL_MONEY = 'money_urgency';
export const SCAM_SIGNAL_PRIZE = 'prize_lottery';
export const SCAM_SIGNAL_LINK = 'shortened_or_suspicious_link';
export const SCAM_SIGNAL_IMPERSONATION = 'impersonation';

const OTP_PATTERNS: RegExp[] = [
  /one[- ]?time (code|password|pin|otp)/i,
  /verification code/i,
  /\botp\b/i,
  /\bpin (code|number)?\b/i,
  /send (me )?(the )?(code|otp|pin)/i,
  /share (your |the )?(code|otp|pin)/i,
  /tell me (the )?(code|otp|pin)/i,
  /give me (the )?(code|otp|pin)/i,
  /what is (your |the )?(code|otp|pin)/i,
  /code you (just )?(received|got|have)/i,
  /enter (the )?(code|otp|pin)/i,
];

const MONEY_PATTERNS: RegExp[] = [
  /send (me )?money/i,
  /transfer (me )?money/i,
  /need (some )?money/i,
  /wire (me )?money/i,
  /money (now|today|urgently|asap|immediately)/i,
  /urgent(ly)?.*money/i,
  /money.*urgent(ly)?/i,
  /pay (me|this)/i,
  /western union/i,
  /moneygram/i,
  /cash app/i,
  /wire transfer/i,
  /\bemergency\b.*\b(money|cash|funds|transfer)\b/i,
  /\b(money|cash|funds|transfer)\b.*\bemergency\b/i,
  /asap.*\b(money|cash|funds)\b/i,
  /\b(money|cash|funds)\b.*asap/i,
];

const PRIZE_PATTERNS: RegExp[] = [
  /\bprize\b/i,
  /\blottery\b/i,
  /\bwinner\b/i,
  /\bwon\b/i,
  /you (have )?won/i,
  /congratulations.*win/i,
  /claim your (prize|reward|winnings)/i,
  /lucky draw/i,
  /giveaway/i,
  /free money/i,
  /\breward\b/i,
];

const SHORTENED_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'short.io',
];

function isShortenedOrSuspiciousLink(text: string): boolean {
  const urlRegex = /\bhttps?:\/\/[^\s<>"']+/gi;
  const matches = text.match(urlRegex) || [];
  if (matches.length === 0) return false;
  for (const raw of matches) {
    const url = raw.replace(/[.,;:!?)]+$/, '');
    let host = '';
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      // Fall through; treat unparseable as suspicious.
      return true;
    }
    if (SHORTENED_DOMAINS.some((d) => host === d || host.endsWith('.' + d))) {
      return true;
    }
    // Suspicious: IP address host, or non-standard port, or javascript-like.
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
    if (url.toLowerCase().startsWith('javascript:')) return true;
  }
  // "unknown links": flag http (non-https) links as suspicious too.
  if (/\bhttp:\/\/[^\s<>"']+/i.test(text)) return true;
  return false;
}

const IMPERSONATION_PATTERNS: RegExp[] = [
  /this is your bank/i,
  /this is (the )?bank/i,
  /i am (from|with) (your )?bank/i,
  /from your bank/i,
  /i lost (my )?phone/i,
  /lost my phone/i,
  /this is my new number/i,
  /new number (here|now)/i,
  /i am stuck/i,
  /\bstranded\b/i,
  /this is (the )?police/i,
  /i need (your )?help/i,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

export function analyzeScamRisk(text: string): ScamShieldResult {
  const input = typeof text === 'string' ? text : String(text ?? '');
  const trimmed = input.trim();
  const signals: string[] = [];

  if (trimmed.length === 0) {
    return buildResult(signals);
  }

  if (matchesAny(trimmed, OTP_PATTERNS)) signals.push(SCAM_SIGNAL_OTP);
  if (matchesAny(trimmed, MONEY_PATTERNS)) signals.push(SCAM_SIGNAL_MONEY);
  if (matchesAny(trimmed, PRIZE_PATTERNS)) signals.push(SCAM_SIGNAL_PRIZE);
  if (isShortenedOrSuspiciousLink(trimmed)) signals.push(SCAM_SIGNAL_LINK);
  if (matchesAny(trimmed, IMPERSONATION_PATTERNS)) signals.push(SCAM_SIGNAL_IMPERSONATION);

  return buildResult(signals);
}

function buildResult(signals: string[]): ScamShieldResult {
  const unique = Array.from(new Set(signals));
  let risk: ScamRiskLevel = 'none';
  if (unique.length >= 3) risk = 'high';
  else if (unique.length === 2) risk = 'medium';
  else if (unique.length === 1) risk = 'low';
  return {
    risk,
    riskLevel: risk,
    level: risk,
    signals: unique,
    signalKeys: unique,
    keys: unique,
    hasRisk: unique.length > 0,
  };
}

// Aliases for compatibility with callers/tests that use different names.
export const assessScamRisk = analyzeScamRisk;
export const checkScamRisk = analyzeScamRisk;
export const checkScam = analyzeScamRisk;
export const scamShield = analyzeScamRisk;
export const getScamSignals = (text: string) => analyzeScamRisk(text).signals;
export const isScamMessage = (text: string) => analyzeScamRisk(text).hasRisk;

// Default export for convenience.
export default analyzeScamRisk;
