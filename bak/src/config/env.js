function parseList(value, fallback = []) {
  if (!value || typeof value !== "string") return fallback;
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIntEnv(value, fallback) {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseBoolEnv(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  const v = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(v)) return true;
  if (["0", "false", "no", "off"].includes(v)) return false;
  return fallback;
}

export const env = {
  port: parseIntEnv(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  allowedOrigins: parseList(process.env.ALLOWED_ORIGINS, [
    "http://localhost:3000",
    "http://localhost:5173",
  ]),
  maxUploadMb: parseIntEnv(process.env.MAX_UPLOAD_MB, 5),
  jwtSecret: process.env.JWT_SECRET || "dev-secret-change-me",
  rateLimitWindowMs: parseIntEnv(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMax: parseIntEnv(process.env.RATE_LIMIT_MAX, 60),

  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
  geminiFallbackModels: parseList(process.env.GEMINI_FALLBACK_MODELS, [
    "gemini-3.8-flash",
  ]),
  geminiTimeoutMs: parseIntEnv(process.env.GEMINI_TIMEOUT_MS, 20_000),

  databaseUrl: (process.env.DATABASE_URL || "").trim(),
  directUrl: (process.env.DIRECT_URL || "").trim(),

  footprintEnabled: parseBoolEnv(process.env.FOOTPRINT_ENABLED, false),
  footprintTimeoutMs: parseIntEnv(process.env.FOOTPRINT_TIMEOUT_MS, 4000),
  footprintMaxRedirects: parseIntEnv(process.env.FOOTPRINT_MAX_REDIRECTS, 5),
};
