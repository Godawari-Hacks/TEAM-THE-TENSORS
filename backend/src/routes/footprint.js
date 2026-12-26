
import { Router } from "express";
import crypto from "node:crypto";

import { requireAuth } from "../middleware/authMiddleware.js";
import { uploadScreenshot } from "../middleware/upload.js";

import {
  analyzePersonalFootprint,
  analyzePublicFootprint,
} from "../services/personalFootprintAnalyzer.js";

import { fetchPublicProfile } from "../services/publicProfileFetcher.js";

import { prisma, appendAuditLog } from "../db/database.js";

const router = Router();

async function saveFootprintReport({
  userId,
  report,
  inputPreview,
  action,
  ip,
}) {
  const created = await prisma.analysis.create({
    data: {
      id: crypto.randomUUID(),
      userId,
      inputPreview,
      score: report.score,
      riskLevel: report.exposureLevel,
      confidence: 0.5,
      engineMode: report.engineMode,
      report,
    },
  });

  await appendAuditLog({
    action,
    userId,
    analysisId: created.id,
    engineMode: report.engineMode,
    score: report.score,
    ip,
  });

  return {
    id: created.id,
    createdAt: created.createdAt,
    ...report,
  };
}

// ==========================================
// SCREENSHOT DIGITAL FOOTPRINT SCAN
// ==========================================

router.post(
  "/scan",
  requireAuth,
  uploadScreenshot.single("screenshot"),
  async (req, res, next) => {
    try {
      const screenshot = req.file;

      const additionalText =
        typeof req.body?.text === "string"
          ? req.body.text.trim().slice(0, 3000)
          : "";

      if (!screenshot) {
        return res.status(400).json({
          error: "Upload a social media screenshot to analyze.",
        });
      }

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
      ];

      if (!allowedTypes.includes(screenshot.mimetype)) {
        return res.status(400).json({
          error: "Use a JPEG, PNG, or WebP screenshot.",
        });
      }

      const report = await analyzePersonalFootprint({
        screenshotBuffer: screenshot.buffer,
        screenshotMimeType: screenshot.mimetype,
        additionalText,
      });

      const result = await saveFootprintReport({
        userId: req.user.id,
        report,
        inputPreview: "[personal-footprint] Screenshot privacy analysis",
        action: "personal_footprint.scan",
        ip: req.ip,
      });

      return res.status(200).json(result);
    } catch (error) {
      console.error("[Personal Footprint Screenshot]", error);
      next(error);
    }
  },
);

// ==========================================
// PUBLIC PROFILE URL DIGITAL FOOTPRINT SCAN
// ==========================================

router.post(
  "/scan-url",
  requireAuth,
  async (req, res, next) => {
    try {
      const profileUrl =
        typeof req.body?.url === "string"
          ? req.body.url.trim()
          : "";

      if (!profileUrl) {
        return res.status(400).json({
          error: "Enter a public profile URL.",
        });
      }

      if (profileUrl.length > 2048) {
        return res.status(400).json({
          error: "The URL is too long.",
        });
      }

      let parsedUrl;

      try {
        parsedUrl = new URL(profileUrl);
      } catch {
        return res.status(400).json({
          error: "Enter a valid profile URL.",
        });
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
          error: "Only HTTP and HTTPS URLs are supported.",
        });
      }

      console.log("[Privacy URL] Fetching public profile:", parsedUrl.hostname);

      let profile;

      try {
        profile = await fetchPublicProfile(profileUrl);
      } catch (error) {
        console.error("[Privacy URL] Fetch failed:", error.message);

        return res.status(422).json({
          error:
            error.message ||
            "Unable to access publicly available profile information.",
        });
      }

      const report = await analyzePublicFootprint(profile);

      const result = await saveFootprintReport({
        userId: req.user.id,
        report,
        inputPreview: `[personal-footprint] Public URL scan: ${parsedUrl.hostname}`,
        action: "personal_footprint.url_scan",
        ip: req.ip,
      });

      return res.status(200).json(result);
    } catch (error) {
      console.error("[Personal Footprint URL]", error);
      next(error);
    }
  },
);

// ==========================================
// DIGITAL FOOTPRINT SCAN HISTORY
// ==========================================

router.get(
  "/history",
  requireAuth,
  async (req, res, next) => {
    try {
      const items = await prisma.analysis.findMany({
        where: {
          userId: req.user.id,
          inputPreview: {
            startsWith: "[personal-footprint]",
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 30,
        select: {
          id: true,
          inputPreview: true,
          score: true,
          riskLevel: true,
          engineMode: true,
          createdAt: true,
          report: true,
        },
      });   

      return res.json({
        items,
        total: items.length,
      });
    } catch (error) {
      next(error);
    }
  },
);

export default router;
