import { Router } from "express";
import crypto from "node:crypto";

import { uploadScreenshot } from "../middleware/upload.js";
import {
  attachUserOptional,
  requireAuth,
} from "../middleware/authMiddleware.js";

import { analyzeLocally } from "../services/threatAnalyzer.js";
import { analyzeFootprints } from "../services/footprintAnalyzer.js";
import {
  analyzeWithGemini,
  mergeAnalysisReports,
} from "../services/geminiAnalyzer.js";
import { runOcrFallback } from "../services/ocrService.js";

import { extractUrls } from "../utils/urlExtractor.js";
import { prisma, appendAuditLog } from "../db/database.js";
import { env } from "../config/env.js";

const router = Router();

function redactSensitiveDigits(text = "") {
  return String(text).replace(/\b\d{4,8}\b/g, "[REDACTED_CODE]");
}

function parseUrlsField(rawUrls) {
  if (!rawUrls) return [];

  if (Array.isArray(rawUrls)) {
    return rawUrls.map((url) => String(url).trim()).filter(Boolean);
  }

  if (typeof rawUrls === "string") {
    try {
      const parsed = JSON.parse(rawUrls);

      if (Array.isArray(parsed)) {
        return parsed.map((url) => String(url).trim()).filter(Boolean);
      }
    } catch {
      // Fall back to comma-separated URLs.
    }

    return rawUrls
      .split(",")
      .map((url) => url.trim())
      .filter(Boolean);
  }

  return [];
}

function parseMetadata(rawMeta) {
  if (!rawMeta) return {};

  if (typeof rawMeta === "object") return rawMeta;

  try {
    return JSON.parse(String(rawMeta));
  } catch {
    return {};
  }
}

// POST /api/analyze
// Authentication is optional. Logged-in users have their analyses saved.
router.post(
  "/analyze",
  attachUserOptional,
  uploadScreenshot.single("screenshot"),
  async (req, res, next) => {
    try {
      const text =
        typeof req.body?.text === "string" ? req.body.text.trim() : "";

      const providedUrls = parseUrlsField(req.body?.urls);
      const metadata = parseMetadata(req.body?.metadata);

      const sender =
        typeof metadata?.sender === "string" ? metadata.sender.trim() : "";

      const screenshot = req.file || null;

      if (!text && providedUrls.length === 0 && !screenshot) {
        return res.status(400).json({
          error:
            "Empty submission: provide at least one of text, urls, or screenshot.",
        });
      }

      const footprintOptIn =
        req.body?.footprintEnabled !== undefined
          ? ["true", "1", "yes", "on"].includes(
              String(req.body.footprintEnabled).toLowerCase(),
            )
          : env.footprintEnabled;

      // 1. Local heuristic and URL analysis.
      const localReport = analyzeLocally({
        text,
        urls: providedUrls,
        sender,
      });

      const allUrls = extractUrls(
        `${text} ${localReport.extractedUrls.join(" ")}`,
        providedUrls,
      );

      // 2. Optional footprint analysis.
      const footprintReport = await analyzeFootprints({
        urls: allUrls,
        sender,
        enabled: footprintOptIn,
      });

      // 3. Gemini multimodal analysis.
      const geminiReport = await analyzeWithGemini({
        text,
        urls: allUrls,
        localSummary: {
          score: localReport.score,
          riskLevel: localReport.riskLevel,
          indicators: localReport.indicators,
        },
        footprintSummary: footprintReport.findings,
        screenshotBuffer: screenshot?.buffer || null,
        screenshotMimeType: screenshot?.mimetype || "image/png",
      });

      // 4. OCR fallback.
      let extractedText = text;

      if (screenshot && !geminiReport) {
        const ocr = await runOcrFallback(
          screenshot.buffer,
          screenshot.mimetype,
        );

        if (ocr.text) {
          extractedText = [text, ocr.text].filter(Boolean).join("\n");
        }
      } else if (geminiReport?.extractedText) {
        extractedText =
          [text, geminiReport.extractedText]
            .filter(Boolean)
            .join("\n")
            .trim() || geminiReport.extractedText;
      }

      // 5. Merge analysis reports.
      const merged = mergeAnalysisReports({
        localReport,
        geminiReport,
        footprintReport,
        extractedText,
        providedUrls,
      });

      let recordId = crypto.randomUUID();
      let createdAt = new Date().toISOString();

      // Better Auth user ID.
      const userId = req.user?.id || null;

      // Save analysis for authenticated users.
      if (userId) {
        const created = await prisma.analysis.create({
          data: {
            id: recordId,
            userId,
            inputPreview: redactSensitiveDigits(
              extractedText || providedUrls.join(", ") || "[screenshot]",
            ).slice(0, 240),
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

      // Audit log.
      await appendAuditLog({
        action: "analysis.run",
        userId,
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
  },
);

// GET /api/history
// Returns only the authenticated user's analysis history.
router.get("/history", requireAuth, async (req, res, next) => {
  try {
    const items = await prisma.analysis.findMany({
      where: {
        userId: req.user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      items,
      total: items.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/summary
// Returns dashboard statistics for the authenticated user.
router.get("/dashboard/summary", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [totalAnalyses, agg, grouped] = await Promise.all([
      prisma.analysis.count({
        where: { userId },
      }),

      prisma.analysis.aggregate({
        where: { userId },
        _avg: { score: true },
      }),

      prisma.analysis.groupBy({
        by: ["riskLevel"],
        where: { userId },
        _count: { _all: true },
      }),
    ]);

    const byRisk = {
      low: 0,
      medium: 0,
      high: 0,
    };

    for (const row of grouped) {
      if (byRisk[row.riskLevel] !== undefined) {
        byRisk[row.riskLevel] = row._count._all;
      }
    }

    return res.json({
      totalAnalyses,
      averageScore:
        agg._avg.score !== null ? Number(agg._avg.score.toFixed(1)) : 0,
      byRisk,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/history/:id
// Users can delete only their own analysis records.
router.delete("/history/:id", requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const deleted = await prisma.analysis.deleteMany({
      where: {
        id,
        userId,
      },
    });

    if (deleted.count === 0) {
      return res.status(404).json({
        error: "Analysis record not found",
      });
    }

    await appendAuditLog({
      action: "analysis.delete",
      userId,
      analysisId: id,
      ip: req.ip,
    });

    return res.json({
      deleted: true,
      id,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
