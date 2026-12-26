import { detectLanguage } from '../utils/languageDetector.js';
import { extractUrls, scoreUrlStructure } from '../utils/urlExtractor.js';

const RULE_PACKS = [
  {
    id: 'suspicious_phrases',
    category: 'social_engineering',
    weight: 18,
    patterns: [/click here/i, /verify your account/i, /unusual activity/i, /confirm identity/i, /account will be closed/i],
  },
  {
    id: 'urgency_pressure',
    category: 'urgency',
    weight: 20,
    patterns: [/urgent/i, /immediately/i, /within 24 hours/i, /final notice/i, /suspended/i, /turunt/i, /chhito/i],
  },
  {
    id: 'otp_sensitive_request',
    category: 'credential_theft',
    weight: 35,
    patterns: [/\botp\b/i, /one[- ]time password/i, /verification code/i, /pin code/i, /seed phrase/i],
  },
  {
    id: 'financial_scam',
    category: 'financial',
    weight: 25,
    patterns: [/wire transfer/i, /crypto/i, /gift card/i, /refund/i, /lottery/i, /prize/i, /paisa/i, /khata/i],
  },
  {
    id: 'impersonation',
    category: 'impersonation',
    weight: 22,
    patterns: [/bank support/i, /customer care/i, /tax authority/i, /irs/i, /police/i, /helpdesk/i],
  },
];

export function analyzeLocally({ text = '', urls = [], sender = '' } = {}) {
  const combinedText = `${text || ''} ${sender || ''}`.trim();
  const language = detectLanguage(combinedText);
  const extractedUrls = extractUrls(combinedText, urls);

  const indicators = [];
  let score = 0;

  for (const pack of RULE_PACKS) {
    const matched = pack.patterns.some((re) => re.test(combinedText));
    if (matched) {
      score += pack.weight;
      indicators.push({
        id: pack.id,
        category: pack.category,
        severity: pack.weight >= 30 ? 'high' : pack.weight >= 20 ? 'medium' : 'low',
        description: `Matched local heuristic rule: ${pack.id}`,
        sources: ['local'],
      });
    }
  }

  const urlAnalyses = extractedUrls.map(scoreUrlStructure);
  const maxUrlScore = urlAnalyses.reduce((max, u) => Math.max(max, u.score), 0);
  if (urlAnalyses.length > 0 && maxUrlScore >= 15) {
    score += Math.min(35, Math.round(maxUrlScore * 0.5));
    indicators.push({
      id: 'suspicious_url_characteristics',
      category: 'url_risk',
      severity: maxUrlScore >= 50 ? 'high' : 'medium',
      description: `URL structural risk detected (${urlAnalyses.map((u) => u.reasons.join(',')).filter(Boolean).join('; ')})`,
      sources: ['local'],
    });
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  const riskLevel = clampedScore >= 70 ? 'high' : clampedScore >= 35 ? 'medium' : 'low';
  const signalCount = indicators.length;
  const confidence = Math.max(0.25, Math.min(0.92, 0.35 + signalCount * 0.12));
  const uncertainty = Number((1 - confidence).toFixed(2));

  const limitations = [];
  if (!combinedText && extractedUrls.length === 0) {
    limitations.push('No readable text or URLs were available for analysis.');
  }

  const recommendedActions =
    riskLevel === 'high'
      ? ['Do not click links or share OTP/credentials.', 'Verify independently via official channels.', 'Report and block the sender.']
      : riskLevel === 'medium'
        ? ['Treat unsolicited requests with caution.', 'Confirm URLs and sender identity before acting.']
        : ['No strong heuristic threat indicators detected; remain cautious with sensitive data.'];

  return {
    engine: 'local',
    language,
    extractedUrls,
    urlAnalyses,
    score: clampedScore,
    riskLevel,
    confidence: Number(confidence.toFixed(2)),
    uncertainty,
    indicators,
    limitations,
    recommendedActions,
  };
}
