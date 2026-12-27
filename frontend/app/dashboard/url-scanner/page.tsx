
"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  Search,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Loader2,
  Globe,
  CheckCircle2,
  RefreshCw,
  Info,
} from "lucide-react"
import { authClient } from "@/lib/auth-client"

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

interface Indicator {
  id?: string
  category?: string
  severity?: string
  description?: string
}

interface ScanResult {
  id?: string
  createdAt?: string
  score?: number
  riskLevel?: string
  confidence?: number
  uncertainty?: number
  engineMode?: string
  modelUsed?: string
  indicators?: Indicator[]
  recommendedActions?: string[]
  limitations?: string[]
  disclaimer?: string
  extractedUrls?: string[]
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

export default function URLScannerPage() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()

  const [url, setUrl] = useState("")
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<ScanResult | null>(null)

  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError("")
    setResult(null)

    let normalizedURL: URL

    try {
      const value = url.trim()
      const candidate = /^https?:\/\//i.test(value)
        ? value
        : `https://${value}`

      normalizedURL = new URL(candidate)

      if (
        !["http:", "https:"].includes(normalizedURL.protocol) ||
        !normalizedURL.hostname.includes(".") ||
        normalizedURL.username ||
        normalizedURL.password
      ) {
        throw new Error("Invalid URL")
      }
    } catch {
      setError("Please enter a valid HTTP or HTTPS website URL.")
      return
    }

    const formData = new FormData()

    // Send the URL as a URL, not as message text.
    formData.append("text", "")
    formData.append("urls", JSON.stringify([normalizedURL.href]))
    formData.append("metadata", JSON.stringify({ sender: "" }))
    formData.append("footprintEnabled", "false")

    setScanning(true)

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
          data.error || data.message || "URL analysis failed."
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
      setScanning(false)
    }
  }

  function resetScanner() {
    setUrl("")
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
      {/* Header */}
      <div>
        <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Globe className="h-4 w-4" />
          Security Tools
        </div>

        <h1 className="text-3xl font-bold tracking-tight">
          URL Scanner
        </h1>

        <p className="mt-2 text-muted-foreground">
          Analyze website URLs for suspicious patterns and potential
          phishing or security threats.
        </p>
      </div>

      {/* Scanner Form */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <Search className="h-6 w-6" />
          </div>

          <div>
            <h2 className="font-semibold">Website Security Check</h2>
            <p className="text-sm text-muted-foreground">
              Enter a URL to submit it for security analysis.
            </p>
          </div>
        </div>

        <form onSubmit={handleScan} className="space-y-4">
          <div>
            <label
              htmlFor="url"
              className="mb-2 block text-sm font-medium"
            >
              Website URL
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Globe className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <input
                  id="url"
                  type="text"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com"
                  disabled={scanning}
                  required
                  className="h-12 w-full rounded-xl border border-border bg-background pl-10 pr-4 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={scanning || !url.trim()}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Scan URL
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Submit suspicious URLs for analysis. Do not open suspicious
              links directly in your browser.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </form>
      </div>

      {/* Scanning State */}
      {scanning && (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <Loader2 className="mx-auto mb-4 h-9 w-9 animate-spin text-primary" />

          <h3 className="font-semibold">Analyzing URL</h3>

          <p className="mt-2 text-sm text-muted-foreground">
            Processing the submitted URL through the SURAKXIT analysis engine.
          </p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">Scan Results</h2>
            </div>

            <button
              type="button"
              onClick={resetScanner}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <RefreshCw className="h-4 w-4" />
              Scan Another URL
            </button>
          </div>

          {/* Scanned URL */}
          <div className="break-all rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              SUBMITTED URL
            </p>
            <p className="text-sm font-medium">{url}</p>
          </div>

          {/* Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Risk Score</p>

              <p className="mt-2 text-3xl font-bold tabular-nums">
                {typeof result.score === "number" ? result.score : "—"}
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

          {/* Detection Status */}
          <div className="rounded-2xl border border-border bg-card p-6">
            <div className="mb-4 flex items-center gap-2">
              {result.riskLevel?.toLowerCase() === "high" ? (
                <ShieldAlert className="h-5 w-5 text-red-500" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-primary" />
              )}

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

                      <span className="rounded-full bg-muted px-3 py-1 text-xs capitalize text-muted-foreground">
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
              <div className="rounded-xl bg-muted/50 p-5 text-center">
                <Info className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />

                <p className="text-sm font-medium">
                  No threat indicators were returned.
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  This does not confirm that the website is safe.
                </p>
              </div>
            )}
          </div>

          {/* Recommendations */}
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
          {result.limitations?.length ? (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Analysis Limitations
              </div>

              <ul className="list-inside list-disc space-y-2 text-sm text-muted-foreground">
                {result.limitations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Engine Information */}
          <div className="rounded-xl border border-border bg-card p-5">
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
            </div>
          </div>

          {result.disclaimer && (
            <p className="text-xs text-muted-foreground">
              {result.disclaimer}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
