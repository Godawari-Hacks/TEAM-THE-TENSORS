import { Router } from 'express';
import crypto from 'node:crypto';
import { uploadScreenshot } from '../middleware/upload.js';
import { attachUserOptional, requireAuth } from '../middleware/authMiddleware.js';
import { analyzeLocally } from '../services/threatAnalyzer.js';
import { analyzeFootprints } from '../services/footprintAnalyzer.js';
import { analyzeWithGemini, mergeAnalysisReports } from '../services/geminiAnalyzer.js';
import { runOcrFallback } from '../services/ocrService.js';
import { extractUrls } from '../utils/urlExtractor.js';
import { prisma, appendAuditLog } from '../db/database.js';
import { env } from '../config/env.js';

const router = Router();

function redactSensitiveDigits(text = '') {
  return String(text).replace(/\b\d{4,8}\b/g, '[REDACTED_CODE]');
}

function parseUrlsField(rawUrls) {
  if (!rawUrls) return [];
  if (Array.isArray(rawUrls)) return rawUrls.map((u) => String(u).trim()).filter(Boolean);
  if (typeof rawUrls === 'string') {
    try {
      const parsed = JSON.parse(rawUrls);
      if (Array.isArray(parsed)) return parsed.map((u) => String(u).trim()).filter(Boolean);
    } catch {
      // comma-separated fallback
    }
    return rawUrls
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
  }
  return [];
}

function parseMetadata(rawMeta) {
  if (!rawMeta) return {};
  if (typeof rawMeta === 'object') return rawMeta;
  try {
    return JSON.parse(String(rawMeta));
  } catch {
    return {};
  }
}

router.post('/analyze', attachUserOptional, uploadScreenshot.single('screenshot'), async (req, res, next) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const providedUrls = parseUrlsField(req.body?.urls);
    const metadata = parseMetadata(req.body?.metadata);
    const sender = typeof metadata?.sender === 'string' ? metadata.sender.trim() : '';
    const screenshot = req.file || null;

    if (!text && providedUrls.length === 0 && !screenshot) {
      return res.status(400).json({
        error: 'Empty submission: provide at least one of text, urls, or screenshot.',
      });
    }

    const footprintOptIn =
      req.body?.footprintEnabled !== undefined
        ? ['true', '1', 'yes', 'on'].includes(String(req.body.footprintEnabled).toLowerCase())
        : env.footprintEnabled;

    // 1. Local heuristic + URL analysis
    const localReport = analyzeLocally({ text, urls: providedUrls, sender });
    const allUrls = extractUrls(`${text} ${localReport.extractedUrls.join(' ')}`, providedUrls);

    // 2. Optional footprint analysis
    const footprintReport = await analyzeFootprints({
      urls: allUrls,
      sender,
      enabled: footprintOptIn,
    });

    // 3. Gemini multimodal analysis (if configured)
    const geminiReport = await analyzeWithGemini({
      text,
      urls: allUrls,
      localSummary: { score: localReport.score, riskLevel: localReport.riskLevel, indicators: localReport.indicators },
      footprintSummary: footprintReport.findings,
      screenshotBuffer: screenshot?.buffer || null,
      screenshotMimeType: screenshot?.mimetype || 'image/png',
    });

    // 4. OCR fallback if screenshot uploaded and Gemini not used
    let extractedText = text;
    if (screenshot && !geminiReport) {
      const ocr = await runOcrFallback(screenshot.buffer, screenshot.mimetype);
      if (ocr.text) {
        extractedText = [text, ocr.text].filter(Boolean).join('\n');
      }
    } else if (geminiReport?.extractedText) {
      extractedText = [text, geminiReport.extractedText].filter(Boolean).join('\n').trim() || geminiReport.extractedText;
    }

    // 5. Merge reports
    const merged = mergeAnalysisReports({
      localReport,
      geminiReport,
      footprintReport,
      extractedText,
      providedUrls,
    });

    let recordId = crypto.randomUUID();
    let createdAt = new Date().toISOString();

    if (req.user?.sub) {
      const created = await prisma.analysis.create({
        data: {
          id: recordId,
          userId: req.user.sub,
          inputPreview: redactSensitiveDigits(extractedText || providedUrls.join(', ') || '[screenshot]').slice(0, 240),
          score: merged.score,
          riskLevel: merged.riskLevel,
          confidence: merged.confidence,
          engineMode: merged.engineMode,
          report: merged,
        },
      });
      recordId = created.id;
      createdAt = created.createdAt.toISOString();
    }

    await appendAuditLog({
      action: 'analysis.run',
      userId: req.user?.sub || null,
      analysisId: recordId,
      engineMode: merged.engineMode,
      score: merged.score,
      ip: req.ip,
    });

    return res.status(200).json({
      id: recordId,
      createdAt,
      ...merged,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.analysis.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard/summary', requireAuth, async (req, res, next) => {
  try {
    const [totalAnalyses, agg, grouped] = await Promise.all([
      prisma.analysis.count({ where: { userId: req.user.sub } }),
      prisma.analysis.aggregate({
        where: { userId: req.user.sub },
        _avg: { score: true },
      }),
      prisma.analysis.groupBy({
        by: ['riskLevel'],
        where: { userId: req.user.sub },
        _count: { _all: true },
      }),
    ]);

    const byRisk = { low: 0, medium: 0, high: 0 };
    for (const row of grouped) {
      if (byRisk[row.riskLevel] !== undefined) {
        byRisk[row.riskLevel] = row._count._all;
      }
    }

    return res.json({
      totalAnalyses,
      averageScore: agg._avg.score !== null ? Number(agg._avg.score.toFixed(1)) : 0,
      byRisk,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/history/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await prisma.analysis.deleteMany({
      where: { id, userId: req.user.sub },
    });

    if (deleted.count === 0) {
      return res.status(404).json({ error: 'Analysis record not found' });
    }

    await appendAuditLog({ action: 'analysis.delete', userId: req.user.sub, analysisId: id, ip: req.ip });
    return res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

export default router;
