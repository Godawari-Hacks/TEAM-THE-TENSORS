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

function extractQrUrl(value) {
  const text = value.trim();

  try {
    const directUrl = new URL(text);

    if (
      ["http:", "https:"].includes(directUrl.protocol) &&
      directUrl.hostname
    ) {
      return directUrl.toString();
    }
  } catch {
    // The QR content may contain text surrounding a URL.
  }

  const match = text.match(/https?:\/\/[^\s<>"']+/i);

  if (!match) return null;

  const candidate = match[0].replace(/[),.;!?]+$/, "");

  try {
    const url = new URL(candidate);

    if (!["http:", "https:"].includes(url.protocol)) return null;

    return url.toString();
  } catch {
    return null;
  }
}

function normalizeScanMethod(value) {
  return value === "Camera" ? "Camera" : "Image Upload";
}

router.post("/analyze", requireAuth, async (req, res, next) => {
  try {
    const text =
      typeof req.body?.text === "string" ? req.body.text.trim() : "";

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
    const scanMethod = normalizeScanMethod(req.body?.scanMethod);

    // Run the existing local threat analysis.
    const localReport = await analyzeLocally({
      text: url,
      urls,
    });

    // Gemini may return null if unavailable or quota-limited.
    const geminiReport = await analyzeWithGemini({
      text: url,
      urls,
      localSummary: localReport,
      footprintSummary: null,
    });

    // Use the existing report-merging function.
    const mergedReport = mergeAnalysisReports({
      localReport,
      geminiReport,
      footprintReport: null,
      extractedText: url,
      providedUrls: urls,
    });

    const analysisId = randomUUID();
    const analyzedAt = new Date().toISOString();

    const report = {
      ...mergedReport,
      analysisType: "qr_code",
      analysisId,
      scanMethod,
      analyzedAt,
      extractedUrl: url,
      summary:
        typeof mergedReport.summary === "string"
          ? mergedReport.summary
          : "The decoded QR code URL was assessed using the available local and AI threat analysis engines.",
      indicators: Array.isArray(mergedReport.indicators)
        ? mergedReport.indicators
        : [],
      recommendedActions: Array.isArray(mergedReport.recommendedActions)
        ? mergedReport.recommendedActions
        : [],
      limitations: Array.isArray(mergedReport.limitations)
        ? mergedReport.limitations
        : [],
    };

    await prisma.analysis.create({
      data: {
        id: analysisId,
        userId: req.user.id,
        inputPreview: `[QR Code] ${url.slice(0, 180)}`,
        score: report.score ?? 0,
        riskLevel: report.riskLevel ?? "unknown",
        confidence: report.confidence ?? 0,
        engineMode: report.engineMode ?? "local_only",
        report,
      },
    });

    await appendAuditLog({
      action: "qr_code_analyzed",
      userId: req.user.id,
      analysisId,
      engineMode: report.engineMode,
      score: report.score,
      ip: req.ip,
    });

    return res.status(200).json({
      success: true,
      analysisId,
      report,
    });
  } catch (error) {
    next(error);
  }
});

export default router;