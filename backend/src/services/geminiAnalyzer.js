import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { extractUrls } from '../utils/urlExtractor.js';
import { analyzeLocally } from './threatAnalyzer.js';

const GeminiReportSchema = z.object({
  score: z.number().min(0).max(100),
  riskLevel: z.enum(['low', 'medium', 'high']),
  confidence: z.number().min(0).max(1),
  extractedText: z.string().optional().default(''),
  summary: z.string().optional().default(''),
  indicators: z
    .array(
      z.object({
        id: z.string().min(1),
        category: z.string().optional().default('general'),
        severity: z.enum(['low', 'medium', 'high']).optional().default('medium'),
        description: z.string().min(1),
      }),
    )
    .optional()
    .default([]),
  limitations: z.array(z.string()).optional().default([]),
  recommendedActions: z.array(z.string()).optional().default([]),
});

export async function analyzeWithGemini({
  text = '',
  urls = [],
  localSummary,
  footprintSummary,
  screenshotBuffer = null,
  screenshotMimeType = 'image/png',
} = {}) {
  if (!env.geminiApiKey) {
    return null;
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const models = [env.geminiModel, ...env.geminiFallbackModels].filter(
    (m, i, arr) => m && arr.indexOf(m) === i,
  );

  const prompt = [
    'Analyze the following message/URL/metadata for phishing, scam, or social engineering risk.',
    'Return strict JSON matching: { score, riskLevel, confidence, extractedText, summary, indicators, limitations, recommendedActions }.',
    `Input text: ${JSON.stringify(text)}`,
    `Provided URLs: ${JSON.stringify(urls)}`,
    `Local heuristic summary: ${JSON.stringify(localSummary)}`,
    `Footprint summary: ${JSON.stringify(footprintSummary)}`,
  ].join('\n');

  const contents = [prompt];
  if (screenshotBuffer && Buffer.isBuffer(screenshotBuffer) && screenshotBuffer.length > 0) {
    contents.push({
      inlineData: {
        data: screenshotBuffer.toString('base64'),
        mimeType: screenshotMimeType,
      },
    });
  }

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.geminiTimeoutMs);
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
        },
      });
      const rawText = response?.text || '';
      const parsed = GeminiReportSchema.parse(JSON.parse(rawText));
      return {
        modelUsed: model,
        ...parsed,
      };
    } catch {
      // try next fallback model
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

const STALE_NO_CONTENT_LIMITATION = 'No readable text or URLs were available for analysis.';

export function mergeAnalysisReports({
  localReport,
  geminiReport = null,
  footprintReport = null,
  extractedText = '',
  providedUrls = [],
  disagreementThreshold = 35,
}) {
  const indicatorMap = new Map();

  const addIndicator = (ind, source) => {
    const id = String(ind.id || 'unknown_indicator').trim();
    const existing = indicatorMap.get(id);
    if (existing) {
      if (!existing.sources.includes(source)) existing.sources.push(source);
      if (ind.severity === 'high') existing.severity = 'high';
    } else {
      indicatorMap.set(id, {
        id,
        category: ind.category || 'general',
        severity: ind.severity || 'medium',
        description: ind.description || id,
        sources: [source],
      });
    }
  };

  for (const ind of localReport?.indicators || []) addIndicator(ind, 'local');
  for (const ind of footprintReport?.indicators || []) addIndicator(ind, 'footprint');
  for (const ind of geminiReport?.indicators || []) addIndicator(ind, 'gemini');

  const combinedUrls = extractUrls(`${localReport?.extractedUrls?.join(' ') || ''} ${extractedText}`, providedUrls);
  const recheckedUrls = analyzeLocally({ text: extractedText, urls: combinedUrls });
  for (const ind of recheckedUrls.indicators) addIndicator(ind, 'local');

  const localScore = Number(localReport?.score ?? 0);
  const hasGemini = Boolean(geminiReport);
  const gemScore = hasGemini ? Number(geminiReport.score ?? localScore) : localScore;

  const disagreement = hasGemini && Math.abs(localScore - gemScore) >= disagreementThreshold;

  let mergedScore;
  let mergedConfidence;
  if (hasGemini) {
    mergedScore = disagreement
      ? Math.round(localScore * 0.45 + gemScore * 0.55)
      : Math.round(localScore * 0.35 + gemScore * 0.65);
    const baseConf = (Number(localReport?.confidence ?? 0.5) + Number(geminiReport.confidence ?? 0.5)) / 2;
    mergedConfidence = disagreement ? Math.max(0.2, Number((baseConf - 0.25).toFixed(2))) : Number(baseConf.toFixed(2));
  } else {
    mergedScore = localScore;
    mergedConfidence = Number(localReport?.confidence ?? 0.4);
  }

  const hasContent = Boolean((extractedText && extractedText.trim()) || combinedUrls.length > 0);
  const limitationsSet = new Set([
    ...(localReport?.limitations || []),
    ...(geminiReport?.limitations || []),
  ]);

  if (hasContent) {
    limitationsSet.delete(STALE_NO_CONTENT_LIMITATION);
  }
  if (disagreement) {
    limitationsSet.add('Manual verification recommended: local heuristic and Gemini scores disagreed significantly.');
  }

  const riskLevel = mergedScore >= 70 ? 'high' : mergedScore >= 35 ? 'medium' : 'low';
  const uncertainty = Number((1 - mergedConfidence).toFixed(2));

  const recommendedActions = Array.from(
    new Set([
      ...(geminiReport?.recommendedActions || []),
      ...(localReport?.recommendedActions || []),
    ]),
  );

  return {
    score: Math.max(0, Math.min(100, mergedScore)),
    riskLevel,
    confidence: mergedConfidence,
    uncertainty,
    disagreement,
    engineMode: hasGemini ? 'hybrid_gemini' : 'local_only',
    modelUsed: geminiReport?.modelUsed || null,
    language: localReport?.language || 'english',
    extractedText: extractedText || geminiReport?.extractedText || '',
    extractedUrls: combinedUrls,
    indicators: Array.from(indicatorMap.values()),
    footprintFindings: footprintReport?.findings || [],
    limitations: Array.from(limitationsSet),
    recommendedActions,
    disclaimer:
      'This threat assessment is probabilistic and non-definitive. It does not guarantee whether content is safe or malicious; always verify independently.',
  };
}
