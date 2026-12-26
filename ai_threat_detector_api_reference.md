# AI Threat Detector Backend — API Reference

Node.js (v18+) / Express ES-module REST API backed by **Prisma ORM** and **Neon PostgreSQL**.

## Base URL & Common Headers

- **Base URL:** `http://localhost:4000` (configurable via `PORT`)
- **Authentication Header (protected routes):** `Authorization: Bearer <jwt_token>`
- **CORS:** Requests must come from an origin listed in `ALLOWED_ORIGINS` (`http://localhost:3000`, `http://localhost:5173` by default).

---

## Endpoints Summary

| Method | Endpoint | Auth | Content-Type | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | None | — | Service health, DB type, footprint flag, and Gemini config status |
| `POST` | `/api/auth/register` | None | `application/json` | Register a new user and return a JWT |
| `POST` | `/api/auth/login` | None | `application/json` | Authenticate a user and return a JWT |
| `GET` | `/api/auth/me` | Required | — | Get the authenticated user's profile |
| `POST` | `/api/analyze` | Optional | `multipart/form-data` | Analyze text, URLs, metadata, and/or screenshot |
| `GET` | `/api/history` | Required | — | List past analyses scoped to the authenticated user |
| `GET` | `/api/dashboard/summary` | Required | — | Aggregated risk stats scoped to the authenticated user |
| `DELETE` | `/api/history/:id` | Required | — | Delete a single analysis record owned by the user |

---

## 1. Health Check

### `GET /health`
- **Auth:** None
- **Success Response (`200 OK`):**

```json
{
  "status": "ok",
  "service": "ai-threat-detector-backend",
  "database": "prisma-neon-postgresql",
  "footprintEnabled": false,
  "geminiConfigured": true,
  "timestamp": "2026-12-26T09:00:00.000Z"
}
```

---

## 2. Authentication

### `POST /api/auth/register`
- **Auth:** None
- **Request Body (`application/json`):**

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!",
  "name": "Aarav"
}
```
*(Note: `name` is optional; `password` must be at least 8 characters.)*

- **Success Response (`201 Created`):**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "b4c0e8f1-2a3d-4c5e-9f01-123456789abc",
    "email": "user@example.com",
    "name": "Aarav",
    "createdAt": "2026-12-26T09:01:00.000Z"
  }
}
```

### `POST /api/auth/login`
- **Auth:** None
- **Request Body (`application/json`):**

```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

- **Success Response (`200 OK`):**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "b4c0e8f1-2a3d-4c5e-9f01-123456789abc",
    "email": "user@example.com",
    "name": "Aarav",
    "createdAt": "2026-12-26T09:01:00.000Z"
  }
}
```

### `GET /api/auth/me`
- **Auth:** Required (`Authorization: Bearer <jwt_token>`)
- **Success Response (`200 OK`):**

```json
{
  "user": {
    "id": "b4c0e8f1-2a3d-4c5e-9f01-123456789abc",
    "email": "user@example.com",
    "name": "Aarav",
    "createdAt": "2026-12-26T09:01:00.000Z"
  }
}
```

---

## 3. Threat Analysis & History

### `POST /api/analyze`
- **Auth:** Optional (`Authorization: Bearer <jwt_token>`; when provided, the analysis is saved to Neon PostgreSQL under the user's history with 4–8 digit sequences redacted in `inputPreview`.)
- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `text` *(string, optional)*: Message or email body to analyze.
  - `urls` *(string, optional)*: JSON array (e.g. `["http://example.com"]`) or comma-separated list of URLs.
  - `metadata` *(string, optional)*: JSON object string (e.g. `{"sender":"support@fake-bank.xyz"}`).
  - `footprintEnabled` *(string, optional)*: `true` or `false` to opt in/out of SSRF-guarded digital footprint checks per request.
  - `screenshot` *(file, optional)*: Image file (`PNG`, `JPEG`, `WEBP`, or `GIF`) up to `MAX_UPLOAD_MB`.

*(At least one of `text`, `urls`, or `screenshot` must be provided; otherwise `400` is returned.)*

- **Success Response (`200 OK`):**

```json
{
  "id": "9a7c2d10-4b3e-4f1a-8c2d-001122334455",
  "createdAt": "2026-12-26T09:05:00.000Z",
  "score": 82,
  "riskLevel": "high",
  "confidence": 0.78,
  "uncertainty": 0.22,
  "disagreement": false,
  "engineMode": "hybrid_gemini",
  "modelUsed": "gemini-2.5-flash",
  "language": "english",
  "extractedText": "URGENT: Your bank account is suspended. Share your OTP 482910 and click here to verify your account.",
  "extractedUrls": [
    "http://paypal-verify.xyz/login"
  ],
  "indicators": [
    {
      "id": "urgency_pressure",
      "category": "urgency",
      "severity": "high",
      "description": "Matched local heuristic rule: urgency_pressure",
      "sources": ["local", "gemini"]
    },
    {
      "id": "suspicious_url_characteristics",
      "category": "url_risk",
      "severity": "high",
      "description": "URL structural risk detected (non_https_scheme,high_abuse_tld,brand_lookalike_domain,credential_harvest_path)",
      "sources": ["local"]
    }
  ],
  "footprintFindings": [
    {
      "target": "http://paypal-verify.xyz/login",
      "type": "url",
      "domainAgeDays": 4,
      "dnsSummary": {
        "a": ["203.0.113.10"],
        "aaaa": [],
        "mx": [],
        "spf": false,
        "dmarc": false
      },
      "tlsSummary": null,
      "redirectChain": [
        {
          "url": "http://paypal-verify.xyz/login",
          "status": 200
        }
      ],
      "riskSignals": [
        "newly_registered_domain",
        "missing_dmarc"
      ],
      "warnings": []
    }
  ],
  "limitations": [],
  "recommendedActions": [
    "Do not click links or share OTP/credentials.",
    "Verify independently via official channels.",
    "Report and block the sender."
  ],
  "disclaimer": "This threat assessment is probabilistic and non-definitive. It does not guarantee whether content is safe or malicious; always verify independently."
}
```

### `GET /api/history`
- **Auth:** Required (`Authorization: Bearer <jwt_token>`)
- **Success Response (`200 OK`):**

```json
{
  "items": [
    {
      "id": "9a7c2d10-4b3e-4f1a-8c2d-001122334455",
      "userId": "b4c0e8f1-2a3d-4c5e-9f01-123456789abc",
      "inputPreview": "URGENT: Your bank account is suspended. Share your OTP [REDACTED_CODE] and click here to verify your account.",
      "score": 82,
      "riskLevel": "high",
      "confidence": 0.78,
      "engineMode": "hybrid_gemini",
      "report": {
        "score": 82,
        "riskLevel": "high",
        "confidence": 0.78,
        "uncertainty": 0.22,
        "disagreement": false,
        "engineMode": "hybrid_gemini",
        "indicators": []
      },
      "createdAt": "2026-12-26T09:05:00.000Z"
    }
  ],
  "total": 1
}
```

### `GET /api/dashboard/summary`
- **Auth:** Required (`Authorization: Bearer <jwt_token>`)
- **Success Response (`200 OK`):**

```json
{
  "totalAnalyses": 3,
  "averageScore": 54.3,
  "byRisk": {
    "low": 1,
    "medium": 1,
    "high": 1
  }
}
```

### `DELETE /api/history/:id`
- **Auth:** Required (`Authorization: Bearer <jwt_token>`)
- **Success Response (`200 OK`):**

```json
{
  "deleted": true,
  "id": "9a7c2d10-4b3e-4f1a-8c2d-001122334455"
}
```

---

## 4. Common Error Responses

| Status | Meaning | Example Body |
| :--- | :--- | :--- |
| `400` | Bad Request / Empty Submission | `{"error": "Empty submission: provide at least one of text, urls, or screenshot."}` |
| `401` | Unauthorized | `{"error": "Authentication required"}` |
| `404` | Not Found | `{"error": "Analysis record not found"}` |
| `409` | Conflict (duplicate email) | `{"error": "Email already registered"}` |
| `413` | File Too Large (`MAX_UPLOAD_MB`) | `{"error": "File too large", "code": "LIMIT_FILE_SIZE"}` |
| `429` | Rate Limit Exceeded | `{"error": "Too many requests. Please try again later.", "retryAfterSeconds": 45}` |
| `500` | Internal Server Error | `{"error": "Internal server error"}` |