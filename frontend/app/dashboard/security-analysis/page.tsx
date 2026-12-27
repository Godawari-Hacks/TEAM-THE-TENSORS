"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Loader2,
  Upload,
  FileImage,
  X,
  CheckCircle2,
  Activity,
  Brain,
  RefreshCw,
} from "lucide-react"
import { authClient } from "@/lib/auth-client"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

interface Indicator {
  id?: string
  category?: string
  severity?: string
  description?: string
  sources?: string[]
}

interface AnalysisResult {
  id?: string
  createdAt?: string
  score?: number
  riskLevel?: string
  confidence?: number
  uncertainty?: number
  disagreement?: number
  engineMode?: string
  modelUsed?: string
  language?: string
  extractedText?: string
  extractedUrls?: string[]
  indicators?: Indicator[]
  footprintFindings?: unknown[]
  limitations?: string[]
  recommendedActions?: string[]
  disclaimer?: string
}

function getRiskStyle(risk?: string) {
  switch (risk?.toLowerCase()) {
    case "high":
      return "border-red-500/30 bg-red-500/10 text-red-500"
    case "medium":
      return "border-amber-500/30 bg-amber-500/10 text-amber-500"
    case "low":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
    default:
      return "border-border bg-muted text-muted-foreground"
  }
}

function formatFinding(finding: unknown): string {
  if (typeof finding === "string") return finding

  if (finding && typeof finding === "object") {
    const item = finding as Record<string, unknown>

    return String(
      item.description ||
        item.finding ||
        item.title ||
        item.message ||
        JSON.stringify(item)
    )
  }

  return String(finding)
}

export default function SecurityAnalysisPage() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()

  const [text, setText] = useState("")
  const [sender, setSender] = useState("")
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [footprintEnabled, setFootprintEnabled] = useState(true)

  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<AnalysisResult | null>(null)

  async function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setResult(null)

    if (!text.trim() && !screenshot) {
      setError("Enter a message or upload a screenshot to analyze.")
      return
    }

    const formData = new FormData()

    formData.append("text", text.trim())
    formData.append("urls", JSON.stringify([]))
    formData.append("metadata", JSON.stringify({ sender: sender.trim() }))
    formData.append("footprintEnabled", String(footprintEnabled))

    if (screenshot) {
      formData.append("screenshot", screenshot)
    }

    setAnalyzing(true)

    try {
      const response = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        credentials: "include",
        body: formData,
      })

      if (response.status === 401) {
        router.replace("/login")
        return
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Analysis failed. Please try again."
        )
      }

      setResult(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      )
    } finally {
      setAnalyzing(false)
    }
  }

  function resetAnalysis() {
    setText("")
    setSender("")
    setScreenshot(null)
    setResult(null)
    setError("")
  }

  if (isPending) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!session) {
    router.replace("/login")
    return null
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Page Header */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4" />
          Security Tools
        </div>

        <h1 className="text-3xl font-bold tracking-tight">Security Analysis</h1>

        <p className="mt-2 text-muted-foreground">
          Analyze suspicious messages and screenshots using SURAKXIT's AI-powered
          threat detection engine.
        </p>
      </div>

      {/* Analysis Form */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <Activity className="h-6 w-6" />
          </div>

          <div>
            <h2 className="font-semibold">New Security Analysis</h2>
            <p className="text-sm text-muted-foreground">
              Submit suspicious content for threat detection.
            </p>
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-6">
          {/* Message */}
          <div>
            <label htmlFor="message" className="mb-2 block text-sm font-medium">
              Message Content
            </label>

            <textarea
              id="message"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste a suspicious email, SMS, chat message, or other text here..."
              rows={7}
              disabled={analyzing}
              className="w-full resize-y rounded-xl border border-border bg-background p-4 text-sm transition outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />

            <p className="mt-2 text-xs text-muted-foreground">
              You can paste suspicious emails, messages, or other text.
            </p>
          </div>

          {/* Sender */}
          <div>
            <label htmlFor="sender" className="mb-2 block text-sm font-medium">
              Sender Information
              <span className="ml-2 font-normal text-muted-foreground">
                (Optional)
              </span>
            </label>

            <input
              id="sender"
              type="text"
              value={sender}
              onChange={(event) => setSender(event.target.value)}
              placeholder="e.g. support@example.com"
              disabled={analyzing}
              className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm transition outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
            />
          </div>

          {/* Screenshot */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Screenshot Upload
              <span className="ml-2 font-normal text-muted-foreground">
                (Optional)
              </span>
            </label>

            <label
              htmlFor="screenshot"
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 px-6 py-8 text-center transition hover:border-primary/50 hover:bg-muted/40"
            >
              {screenshot ? (
                <>
                  <FileImage className="mb-3 h-8 w-8 text-primary" />

                  <span className="max-w-full text-sm font-medium break-all">
                    {screenshot.name}
                  </span>

                  <span className="mt-1 text-xs text-muted-foreground">
                    {(screenshot.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </>
              ) : (
                <>
                  <Upload className="mb-3 h-8 w-8 text-muted-foreground" />

                  <span className="text-sm font-medium">
                    Click to upload a screenshot
                  </span>

                  <span className="mt-1 text-xs text-muted-foreground">
                    Upload a suspicious email, message, or webpage screenshot.
                  </span>
                </>
              )}
            </label>

            <input
              id="screenshot"
              type="file"
              accept="image/*"
              disabled={analyzing}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0] || null

                if (file && file.size > 10 * 1024 * 1024) {
                  setError("Screenshot must be smaller than 10 MB.")
                  event.target.value = ""
                  return
                }

                setError("")
                setScreenshot(file)
              }}
            />

            {screenshot && (
              <button
                type="button"
                onClick={() => setScreenshot(null)}
                disabled={analyzing}
                className="mt-3 flex items-center gap-2 text-sm text-red-500 hover:underline"
              >
                <X className="h-4 w-4" />
                Remove screenshot
              </button>
            )}
          </div>

          {/* Digital Footprint Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
            <div>
              <p className="text-sm font-medium">Digital Footprint Analysis</p>

              <p className="mt-1 text-xs text-muted-foreground">
                Include additional footprint checks when supported.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={footprintEnabled}
              onClick={() => setFootprintEnabled(!footprintEnabled)}
              disabled={analyzing}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                footprintEnabled ? "bg-primary" : "bg-muted"
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                  footprintEnabled ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={analyzing || (!text.trim() && !screenshot)}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Analyzing Content...
              </>
            ) : (
              <>
                <ShieldCheck className="h-5 w-5" />
                Analyze for Threats
              </>
            )}
          </button>
        </form>
      </div>

      {/* Loading */}
      {analyzing && (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <Brain className="mx-auto mb-4 h-9 w-9 animate-pulse text-primary" />
          <h3 className="font-semibold">AI Analysis in Progress</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            SURAKXIT is examining the submitted content for potential threats.
          </p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">Analysis Results</h2>
            </div>

            <button
              type="button"
              onClick={resetAnalysis}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <RefreshCw className="h-4 w-4" />
              New Analysis
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Risk Score</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {result.score ?? "—"}
                <span className="text-base font-normal text-muted-foreground">
                  /100
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Risk Level</p>
              <div className="mt-3">
                <span
                  className={`inline-flex rounded-full border px-3 py-1.5 text-sm font-semibold capitalize ${getRiskStyle(result.riskLevel)}`}
                >
                  {result.riskLevel || "Unknown"}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Confidence</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {typeof result.confidence === "number"
                  ? `${Math.round(result.confidence * 100)}%`
                  : "—"}
              </p>
            </div>
          </div>

          {/* Engine Details */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="mb-3 font-semibold">Analysis Information</h3>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">Engine: </span>
                {result.engineMode || "Not specified"}
              </p>

              <p>
                <span className="text-muted-foreground">Model: </span>
                {result.modelUsed || "Not specified"}
              </p>

              <p>
                <span className="text-muted-foreground">Language: </span>
                {result.language || "Not specified"}
              </p>

              <p>
                <span className="text-muted-foreground">Uncertainty: </span>
                {typeof result.uncertainty === "number"
                  ? `${Math.round(result.uncertainty * 100)}%`
                  : "Not specified"}
              </p>
            </div>
          </div>

          {/* Indicators */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Threat Indicators</h3>
            </div>

            {result.indicators?.length ? (
              <div className="space-y-3">
                {result.indicators.map((indicator, index) => (
                  <div
                    key={indicator.id || index}
                    className="rounded-xl border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {indicator.category || "Security Indicator"}
                      </p>

                      <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground capitalize">
                        {indicator.severity || "Unspecified"}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-muted-foreground">
                      {indicator.description || "No description available."}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No threat indicators were returned.
              </p>
            )}
          </div>

          {/* Extracted Text */}
          {result.extractedText && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="mb-3 font-semibold">Extracted Text</h3>
              <p className="text-sm break-words whitespace-pre-wrap text-muted-foreground">
                {result.extractedText}
              </p>
            </div>
          )}

          {/* Extracted URLs */}
          {result.extractedUrls && result.extractedUrls.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="mb-3 font-semibold">URLs Found in Content</h3>
              <ul className="space-y-2">
                {result.extractedUrls.map((url, index) => (
                  <li
                    key={index}
                    className="rounded-lg bg-muted/50 p-3 text-sm break-all"
                  >
                    {url}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                These URLs were extracted from the submitted content. They have
                not necessarily been independently scanned.
              </p>
            </div>
          )}

          {/* Footprint Findings */}
          {result.footprintFindings && result.footprintFindings.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-6">
              <h3 className="mb-4 font-semibold">Digital Footprint Findings</h3>

              <ul className="space-y-3">
                {result.footprintFindings.map((finding, index) => (
                  <li
                    key={index}
                    className="flex gap-3 text-sm text-muted-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {formatFinding(finding)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommended Actions */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="mb-4 font-semibold">Recommended Actions</h3>

            {result.recommendedActions?.length ? (
              <ul className="space-y-3">
                {result.recommendedActions.map((action, index) => (
                  <li key={index} className="flex gap-3 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {action}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No specific recommendations were returned.
              </p>
            )}
          </div>

          {/* Limitations */}
          {result.limitations && result.limitations.length > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Analysis Limitations
              </div>

              <ul className="list-inside list-disc space-y-2 text-sm text-muted-foreground">
                {result.limitations.map((limitation, index) => (
                  <li key={index}>{limitation}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Disclaimer */}
          {result.disclaimer && (
            <p className="text-xs text-muted-foreground">{result.disclaimer}</p>
          )}
        </div>
      )}
    </div>
  )
}
