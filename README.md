# SURAKXIT – AI Threat Detector

**An AI-powered platform for detecting online threats and protecting digital privacy.**

SURAKXIT is an AI-powered cybersecurity platform designed to help users identify suspicious messages, phishing URLs, potentially malicious QR codes, and personal information exposure. It combines local threat detection with Google's Gemini AI to provide understandable security analysis and practical recommendations.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Google Authentication Setup](#google-authentication-setup)
- [API Endpoints](#api-endpoints)
- [How It Works](#how-it-works)
- [Security and Privacy](#security-and-privacy)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

The internet exposes users to various cybersecurity threats, including phishing attacks, fraudulent messages, suspicious websites, malicious links, and personal information leakage.

SURAKXIT aims to make cybersecurity more accessible by providing a centralized platform where users can analyze potential threats and understand their digital exposure.

The platform uses a hybrid analysis approach:

- **Local Analysis:** Rule-based checks and security indicators.
- **AI Analysis:** Google Gemini analyzes submitted content and provides contextual explanations.
- **Hybrid Reporting:** Combines available analysis results into an understandable security report.

## Features

### 1. AI Security Analysis

Analyze suspicious content, messages, URLs, and screenshots to identify potential cybersecurity threats.

Features include:
- Phishing detection.
- Suspicious message analysis.
- Malicious URL indicators.
- Screenshot and image analysis.
- Risk scoring.
- AI-generated explanations.
- Recommended security actions.

### 2. URL Scanner

Analyze URLs to identify potentially unsafe websites.

The scanner can examine:
- URL structure and suspicious patterns.
- Domain-related security indicators.
- DNS records.
- TLS certificate information.
- Domain registration information.
- Redirect behavior.
- Potential phishing indicators.

### 3. Digital Footprint Analysis

Helps users understand how much personal information may be exposed in the content they provide.

Analysis categories include:
- Contact information.
- Location information.
- Identity information.
- Education details.
- Workplace information.
- Financial information.
- Daily routines.
- Oversharing.

Users can analyze screenshots or publicly accessible profile URLs.

### 4. QR Code Analysis

Analyze QR codes to identify potentially suspicious destinations.

Features include:
- QR code image upload.
- Mobile camera scanning.
- Browser-based QR decoding.
- Extracted URL inspection.
- AI-powered security analysis.
- Risk score and recommendations.

QR codes are decoded locally in the browser. Their destinations are not automatically opened.

### 5. Analysis History

Users can access their previous analyses.

Features include:
- View previous analysis results.
- Search analysis history.
- Filter by risk level.
- Review saved findings.
- Delete previous records.

### 6. Reports

A dedicated reports section provides access to saved analysis reports.

Reports include:
- Analysis overview.
- Risk score and risk level.
- Threat findings.
- Detailed explanations.
- Recommended actions.
- Analysis limitations.
- Print-to-PDF functionality.

### 7. User Authentication

SURAKXIT uses Better Auth for authentication.

Features include:
- Google OAuth login.
- User sessions.
- Protected dashboard routes.
- User profile management.
- Sign out.

### 8. Dashboard and Settings

The dashboard provides access to the platform's main features.

Users can manage:
- Profile information.
- Application theme.
- Notification preferences.
- Security analysis features.
- Analysis history and reports.

---

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | Next.js |
| UI Library | React |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Backend | Node.js |
| Backend Framework | Express.js |
| Database | PostgreSQL |
| Database Hosting | Neon |
| ORM | Prisma |
| Authentication | Better Auth |
| AI Integration | Google Gemini API |
| Validation | Zod |
| File Uploads | Multer |
| QR Code Scanning | jsQR |

---

## Project Structure

```text
cyber/
│
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── db/
│   │   ├── lib/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── .env
│   └── package.json
│
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   │   ├── digital-footprint/
│   │   │   ├── history/
│   │   │   ├── profile/
│   │   │   ├── qr-analysis/
│   │   │   ├── reports/
│   │   │   ├── security-analysis/
│   │   │   ├── settings/
│   │   │   └── url-scanner/
│   │   │
│   │   ├── donate/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── components/
│   ├── lib/
│   ├── public/
│   ├── .env.local
│   └── package.json
│
└── README.md
```

---

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js 18 or newer.
- npm.
- PostgreSQL database or a Neon PostgreSQL account.
- Google Gemini API key.
- Google Cloud project for Google OAuth.

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd cyber
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Configure Backend Environment

Create a `.env` file inside the `backend` directory.

```env
PORT=4000
NODE_ENV=development

ALLOWED_ORIGINS=http://localhost:3000

DATABASE_URL="YOUR_NEON_DATABASE_URL"
DIRECT_URL="YOUR_DIRECT_DATABASE_URL"

GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash
GEMINI_FALLBACK_MODELS=gemini-3.8-flash
GEMINI_TIMEOUT_MS=90000

BETTER_AUTH_SECRET=YOUR_AUTH_SECRET
BETTER_AUTH_URL=http://localhost:4000
```

Use the actual environment variable names required by your backend configuration. Keep credentials private and never commit `.env` files.

### 4. Set Up the Database

Generate the Prisma client:

```bash
npm run db:generate
```

Push the Prisma schema to the database:

```bash
npm run db:push
```

Alternatively, use the migration scripts when working with database migrations.

### 5. Start the Backend

```bash
npm run dev
```

The backend should run at:

```text
http://localhost:4000
```

### 6. Install Frontend Dependencies

Open another terminal:

```bash
cd frontend
npm install
```

### 7. Configure Frontend Environment

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

### 8. Start the Frontend

```bash
npm run dev
```

The frontend should be available at:

```text
http://localhost:3000
```

---

## Environment Variables

### Backend

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `NODE_ENV` | Application environment |
| `ALLOWED_ORIGINS` | Allowed frontend origins |
| `DATABASE_URL` | PostgreSQL connection URL |
| `DIRECT_URL` | Direct PostgreSQL connection URL |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Primary Gemini model |
| `GEMINI_FALLBACK_MODELS` | Fallback AI models |
| `GEMINI_TIMEOUT_MS` | AI request timeout |
| `BETTER_AUTH_SECRET` | Better Auth secret |
| `BETTER_AUTH_URL` | Backend authentication URL |

### Frontend

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL |

---

## Database Setup

SURAKXIT uses PostgreSQL with Prisma ORM.

The database stores information such as:

- User accounts.
- Authentication sessions.
- Authentication providers.
- Analysis history.
- Security analysis reports.
- Audit logs.

The Prisma schema defines the database models and their relationships.

Useful commands:

```bash
# Generate Prisma Client
npm run db:generate

# Push schema changes
npm run db:push

# Create a migration
npm run db:migrate

# Deploy migrations
npm run db:deploy

# Open Prisma Studio
npm run db:studio
```

Run these commands from the backend directory.

---

## Google Authentication Setup

SURAKXIT uses Google OAuth through Better Auth.

To configure Google login:

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Configure Google Auth Platform branding.
4. Create OAuth credentials.
5. Configure the authorized redirect URI:

```text
http://localhost:4000/api/auth/callback/google
```

6. Add the Google OAuth credentials to the backend environment using the variable names expected by your Better Auth configuration.
7. Add your frontend origin to the trusted origins configuration.

For local development:

```text
Frontend: http://localhost:3000
Backend:  http://localhost:4000
```

---

## API Endpoints

The following are the main application endpoints.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/analyze` | Analyze submitted security content |
| GET | `/api/history` | Retrieve analysis history |
| DELETE | `/api/history/:id` | Delete an analysis |
| POST | `/api/footprint/scan` | Analyze a screenshot for digital footprint exposure |
| POST | `/api/footprint/scan-url` | Analyze a publicly accessible profile URL |
| GET | `/api/footprint/history` | Retrieve footprint scan history |
| POST | `/api/qr/analyze` | Analyze extracted QR code content |
| ALL | `/api/auth/*` | Better Auth endpoints |

Some endpoints require an authenticated user session.

---

## How It Works

SURAKXIT follows a hybrid analysis workflow.

```text
             User Input
                 |
                 v
       Frontend Application
                 |
                 v
          Backend API
                 |
                 v
          Input Validation
                 |
                 v
          Local Analysis
                 |
                 v
          Gemini AI Analysis
                 |
                 v
        Report Combination
                 |
                 v
         Risk Assessment
                 |
                 v
          Save to Database
                 |
                 v
          Display Results
```

The application combines local security checks with AI-generated analysis when available. If the AI service is unavailable, the backend can fall back to local analysis.

---

## Security and Privacy

SURAKXIT is designed with user privacy and defensive cybersecurity in mind.

- Authentication protects user-specific dashboard features.
- Analysis history is associated with authenticated users.
- QR codes are decoded locally in the browser.
- QR destinations are not automatically opened.
- Digital footprint URL scanning is intended for publicly accessible content.
- Private profile access restrictions should not be bypassed.
- Uploaded screenshots should only be used for the requested analysis.
- API keys and database credentials must remain on the backend.
- AI-generated results should be treated as security guidance, not a guarantee that content is safe or malicious.

---

## Future Improvements

Potential future enhancements include:

- More advanced phishing detection.
- Improved malicious domain intelligence.
- Real-time threat intelligence integration.
- Enhanced report export options.
- More comprehensive QR code security checks.
- Expanded digital footprint monitoring.
- Additional security notifications.
- Improved mobile experience.
- Security awareness and educational resources.

---

## Contributing

Contributions, suggestions, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your changes.
5. Submit a pull request.

---

**SURAKXIT – Making the digital world safer, one scan at a time.**