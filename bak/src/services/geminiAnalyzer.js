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
  indicators: z.array(
    z.object({
      id: z.string().min(1),
      category: z.string().optional().default('general'),
      severity: z.enum(['low', 'medium', 'high']).optional().default('medium'),
      description: z.string().min(1),
    }),
  ).optional().default([]),
  limitations: z.array(z.string()).optional().default([]),
  recommendedActions: z.array(z.string()).optional().default([]),
});

function parseGeminiResponse(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  return GeminiReportSchema.parse(JSON.parse(cleaned));
}

export async function analyzeWithGemini({
  text = '',
  urls = [],
  localSummary = {},
  footprintSummary = [],
  screenshotBuffer = null,
  screenshotMimeType = 'image/png',
} = {}) {
  if (!env.geminiApiKey) {
    console.error(
      '[Gemini] API key is missing. Check GEMINI_API_KEY in backend .env and env.js.',
    );
    return null;
  }

  const models = [
    env.geminiModel,
    ...(Array.isArray(env.geminiFallbackModels)
      ? env.geminiFallbackModels
      : []),
  ].filter((model, index, all) => model && all.indexOf(model) === index);

  if (models.length === 0) {
    console.error('[Gemini] No Gemini models are configured.');
    return null;
  }

  const ai = new GoogleGenAI({
    apiKey: env.geminiApiKey,
  });

  const prompt = [
    'You are a cybersecurity threat analysis engine.',
    'Analyze the supplied text and URLs for phishing, scams, malicious activity, and social engineering.',
    '',
    'Important rules:',
    '- Do not assume a URL is safe merely because it uses HTTPS.',
    '- Do not claim a domain is malicious without supporting evidence.',
    '- Distinguish suspicious indicators from confirmed malicious activity.',
    '- Treat unknown domain reputation as unknown, not safe.',
    '- Do not invent threat-intelligence lookup results.',
    '- Base your score on the evidence supplied.',
    '- Return only valid JSON, without Markdown fences.',
    '',
    'Return this JSON structure:',
    JSON.stringify({
      score: 0,
      riskLevel: 'low',
      confidence: 0.5,
      extractedText: '',
      summary: '',
      indicators: [
        {
          id: 'example_indicator',
          category: 'url_risk',
          severity: 'medium',
          description: 'Explanation of the indicator',
        },
      ],
      limitations: [],
      recommendedActions: [],
    }),
    '',
    `Input text: ${JSON.stringify(text)}`,
    `Submitted URLs: ${JSON.stringify(urls)}`,
    `Local analysis: ${JSON.stringify(localSummary)}`,
    `Footprint findings: ${JSON.stringify(footprintSummary)}`,
  ].join('\n');

  const contents = [prompt];

  if (
    screenshotBuffer &&
    Buffer.isBuffer(screenshotBuffer) &&
    screenshotBuffer.length > 0
  ) {
    contents.push({
      inlineData: {
        data: screenshotBuffer.toString('base64'),
        mimeType: screenshotMimeType,
      },
    });
  }

  for (const model of models) {
    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      env.geminiTimeoutMs || 30000,
    );

    try {
      console.log(`[Gemini] Trying model: ${model}`);

      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
        },
      });

      const parsed = parseGeminiResponse(response?.text);

      console.log(`[Gemini] Successfully analyzed using ${model}`);

      return {
        modelUsed: model,
        ...parsed,
      };
    } catch (error) {
      console.error(
        `[Gemini] Model ${model} failed:`,
        error?.message || error,
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  console.error(
    '[Gemini] All configured models failed. Falling back to local analysis.',
  );

  return null;
}

const STALE_NO_CONTENT_LIMITATION =
  'No readable text or URLs were available for analysis.';

export function mergeAnalysisReports({
  localReport,
  geminiReport = null,
  footprintReport = null,
  extractedText = '',
  providedUrls = [],
  disagreementThreshold = 35,
}) {
  const indicatorMap = new Map();

  const addIndicator = (indicator, source) => {
    const id = String(indicator.id || 'unknown_indicator').trim();
    const existing = indicatorMap.get(id);

    if (existing) {
      if (!existing.sources.includes(source)) {
        existing.sources.push(source);
      }

      if (indicator.severity === 'high') {
        existing.severity = 'high';
      }

      return;
    }

    indicatorMap.set(id, {
      id,
      category: indicator.category || 'general',
      severity: indicator.severity || 'medium',
      description: indicator.description || id,
      sources: [source],
    });
  };

  for (const indicator of localReport?.indicators || []) {
    addIndicator(indicator, 'local');
  }

  for (const indicator of footprintReport?.indicators || []) {
    addIndicator(indicator, 'footprint');
  }

  for (const indicator of geminiReport?.indicators || []) {
    addIndicator(indicator, 'gemini');
  }

  const combinedUrls = extractUrls(
    `${localReport?.extractedUrls?.join(' ') || ''} ${extractedText}`,
    providedUrls,
  );

  const recheckedUrls = analyzeLocally({
    text: extractedText,
    urls: combinedUrls,
  });

  for (const indicator of recheckedUrls.indicators) {
    addIndicator(indicator, 'local');
  }

  const localScore = Math.max(
    Number(localReport?.score ?? 0),
    Number(recheckedUrls.score ?? 0),
  );

  const hasGemini = Boolean(geminiReport);
  const gemScore = hasGemini
    ? Number(geminiReport.score ?? localScore)
    : localScore;

  const disagreement =
    hasGemini &&
    Math.abs(localScore - gemScore) >= disagreementThreshold;

  let mergedScore;
  let mergedConfidence;

  if (hasGemini) {
    mergedScore = disagreement
      ? Math.round(localScore * 0.45 + gemScore * 0.55)
      : Math.round(localScore * 0.35 + gemScore * 0.65);

    const baseConfidence =
      (Number(localReport?.confidence ?? 0.5) +
        Number(geminiReport.confidence ?? 0.5)) /
      2;

    mergedConfidence = disagreement
      ? Math.max(0.2, Number((baseConfidence - 0.25).toFixed(2)))
      : Number(baseConfidence.toFixed(2));
  } else {
    mergedScore = localScore;
    mergedConfidence = Number(localReport?.confidence ?? 0.4);

    if (combinedUrls.length > 0 && mergedConfidence > 0.4) {
      mergedConfidence = 0.4;
    }
  }

  mergedScore = Math.max(0, Math.min(100, mergedScore));

  const hasContent = Boolean(
    (extractedText && extractedText.trim()) || combinedUrls.length > 0,
  );

  const limitationsSet = new Set([
    ...(localReport?.limitations || []),
    ...(geminiReport?.limitations || []),
    ...(footprintReport?.limitations || []),
  ]);

  if (hasContent) {
    limitationsSet.delete(STALE_NO_CONTENT_LIMITATION);
  }

  if (combinedUrls.length > 0 && !hasGemini) {
    limitationsSet.add(
      'Gemini analysis was unavailable. No live domain reputation or threat-intelligence verification was performed.',
    );
  }

  if (disagreement) {
    limitationsSet.add(
      'Manual verification recommended: local heuristic and Gemini scores disagreed significantly.',
    );
  }

  const riskLevel =
    mergedScore >= 70
      ? 'high'
      : mergedScore >= 35
        ? 'medium'
        : 'low';

  const uncertainty = Number((1 - mergedConfidence).toFixed(2));

  const recommendedActions = Array.from(
    new Set([
      ...(geminiReport?.recommendedActions || []),
      ...(localReport?.recommendedActions || []),
    ]),
  );

  if (combinedUrls.length > 0 && !hasGemini) {
    recommendedActions.push(
      'Do not treat this URL as verified safe. Check its reputation through a trusted security service.',
    );
  }

  return {
    score: mergedScore,
    riskLevel,
    confidence: mergedConfidence,
    uncertainty,
    disagreement,
    engineMode: hasGemini ? 'hybrid_gemini' : 'local_only',
    modelUsed: geminiReport?.modelUsed || null,
    summary:
      geminiReport?.summary ||
      'Analysis completed using local heuristic detection.',
    language: localReport?.language || 'english',
    extractedText: extractedText || geminiReport?.extractedText || '',
    extractedUrls: combinedUrls,
    indicators: Array.from(indicatorMap.values()),
    footprintFindings: footprintReport?.findings || [],
    limitations: Array.from(limitationsSet),
    recommendedActions,
    disclaimer:
      'This threat assessment is probabilistic and non-definitive. It does not guarantee whether content is safe or malicious. Always verify independently.',
  };
}