import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../middleware/authMiddleware.js";
import { analyzeLocally } from "../services/threatAnalyzer.js";
import {
  analyzeWithGemini,
  mergeAnalysisReports,
} from "../services/geminiAnalyzer.js";
import { extractUrls } from "../utils/urlExtractor.js";
import { prisma, appendAuditLog } from "../db/database.js";

const router = Router();

const MAX_TEXT_LENGTH = 10000;

function isHttpUrl(value) {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

function extractQrUrl(text) {
  const trimmed = text.trim();

  if (isHttpUrl(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return null;

  const candidate = match[0].replace(/[),.;!?]+$/, "");

  return isHttpUrl(candidate) ? candidate : null;
}

router.post("/analyze", requireAuth, async (req, res, next) => {
  try {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!text) {
      return res.status(400).json({
        success: false,
        error: "QR code content is required.",
      });
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(413).json({
        success: false,
        error: "QR code content is too large.",
      });
    }

    const url = extractQrUrl(text);

    if (!url) {
      return res.status(422).json({
        success: false,
        error: "This QR code does not contain a valid HTTP or HTTPS URL.",
        message: "Only QR codes containing web URLs can be analyzed.",
      });
    }

    const urls = extractUrls(url);
    const localReport = await analyzeLocally({
      text: url,
      urls,
    });

    const geminiReport = await analyzeWithGemini({
      text: url,
      urls,
      localSummary: localReport,
      footprintSummary: null,
    });

    const report = mergeAnalysisReports(localReport, null, geminiReport, urls);

    const analysisId = randomUUID();

    const savedReport = {
      ...report,
      analysisType: "qr_code",
      extractedUrl: url,
      analyzedAt: new Date().toISOString(),
    };

    await prisma.analysis.create({
      data: {
        id: analysisId,
        userId: req.user.id,
        inputPreview: `[QR Code] ${url.slice(0, 180)}`,
        score: savedReport.score ?? 0,
        riskLevel: savedReport.riskLevel ?? "unknown",
        confidence: savedReport.confidence ?? 0,
        engineMode: savedReport.engineMode ?? "local_only",
        report: savedReport,
      },
    });

    await appendAuditLog({
      action: "qr_code_analyzed",
      userId: req.user.id,
      analysisId,
      engineMode: savedReport.engineMode,
      score: savedReport.score,
      ip: req.ip,
    });

    return res.status(200).json({
      success: true,
      analysisId,
      report: savedReport,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
