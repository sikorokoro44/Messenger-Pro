// Local moderation risk scoring for reported text.
// Gives moderators a score before they read the report.
export function moderationRisk(text: unknown): { score: number; level: 'low' | 'medium' | 'high'; reasons: string[] } {
  const raw = String(text ?? '').toLowerCase();
  const reasons: string[] = [];
  let score = 0;
  if (/https?:\/\/|bit\.ly|tinyurl|t\.co|is\.gd/.test(raw)) {
    score += 30;
    reasons.push('link');
  }
  if (/prize|winner|airtime|congratulations|urgent|free money|lottery/.test(raw)) {
    score += 35;
    reasons.push('scam words');
  }
  if (/kill|threat|hate|abuse|idiot|stupid/.test(raw)) {
    score += 35;
    reasons.push('abuse');
  }
  if (/spam|buy now|click here|promo/.test(raw)) {
    score += 20;
    reasons.push('spam');
  }
  if (raw.length > 500) {
    score += 5;
    reasons.push('long text');
  }
  score = Math.min(100, score);
  const level = score >= 60 ? 'high' : score >= 25 ? 'medium' : 'low';
  return { score, level, reasons };
}
