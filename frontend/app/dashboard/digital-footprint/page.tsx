"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileImage,
  Globe,
  Link2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react"
import { authClient } from "@/lib/auth-client"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

type ScanMode = "url" | "screenshot"

type Finding = {
  category: string
  severity: "low" | "medium" | "high"
  information: string
  evidence: string
  explanation: string
  recommendation: string
}

type PrivacyReport = {
  id?: string
  summary: string
  exposureLevel: "low" | "medium" | "high"
  score: number
  findings: Finding[]
  recommendations: string[]
  limitations: string[]
  disclaimer: string
  analyzedAt?: string
  createdAt?: string
  sourceUrl?: string
  engineMode?: string
}

type HistoryItem = {
  id: string
  inputPreview?: string
  score: number
  riskLevel: string
  engineMode?: string
  createdAt: string
  report: PrivacyReport
}

function severityStyle(level: string) {
  switch (level.toLowerCase()) {
    case "high":
      return "border-red-500/30 bg-red-500/10 text-red-500"
    case "medium":
      return "border-amber-500/30 bg-amber-500/10 text-amber-500"
    default:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
  }
}

function formatDate(value?: string) {
  if (!value) return "Unavailable"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString()
}

export default function DigitalFootprintPage() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()

  const [mode, setMode] = useState<ScanMode>("url")
  const [url, setUrl] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [notes, setNotes] = useState("")

  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [error, setError] = useState("")
  const [report, setReport] = useState<PrivacyReport | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)

    try {
      const response = await fetch(`${API_URL}/api/footprint/history`, {
        credentials: "include",
      })

      if (response.status === 401) {
        router.replace("/login")
        return
      }

      if (!response.ok) return

      const data = await response.json()
      setHistory(Array.isArray(data.items) ? data.items : [])
    } catch {
      // History is optional.
    } finally {
      setHistoryLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (!isPending && !session) router.replace("/login")
  }, [isPending, session, router])

  useEffect(() => {
    if (session) void loadHistory()
  }, [session, loadHistory])

  function resetResult() {
    setReport(null)
    setError("")
  }

  async function handleScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setReport(null)

    if (mode === "url" && !url.trim()) {
      setError("Please enter a public profile URL.")
      return
    }

    if (mode === "screenshot") {
      if (!file) {
        setError("Please select a social media screenshot.")
        return
      }

      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError("Only JPG, PNG and WebP images are supported.")
        return
      }

      if (file.size > 10 * 1024 * 1024) {
        setError("The screenshot must be smaller than 10 MB.")
        return
      }
    }

    setLoading(true)

    try {
      let response: Response

      if (mode === "url") {
        response = await fetch(`${API_URL}/api/footprint/scan-url`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url: url.trim(),
          }),
        })
      } else {
        const formData = new FormData()
        formData.append("screenshot", file!)
        formData.append("text", notes)

        response = await fetch(`${API_URL}/api/footprint/scan`, {
          method: "POST",
          credentials: "include",
          body: formData,
        })
      }

      const data = await response.json().catch(() => ({}))

      if (response.status === 401) {
        router.replace("/login")
        return
      }

      if (!response.ok) {
        throw new Error(data.error || "Privacy analysis failed.")
      }

      setReport(data)
      await loadHistory()

      setTimeout(() => {
        document.getElementById("privacy-results")?.scrollIntoView({
          behavior: "smooth",
        })
      }, 100)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setLoading(false)
    }
  }

  function selectHistory(item: HistoryItem) {
    setReport(item.report)
    document.getElementById("privacy-results")?.scrollIntoView({
      behavior: "smooth",
    })
  }

  if (isPending || !session) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-primary/20 bg-primary/10 p-3">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>

          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              SURAKXIT INTELLIGENCE
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Personal Digital Footprint
            </h1>
          </div>
        </div>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Discover personal information exposed online through publicly
          accessible profiles or screenshots. Understand your privacy exposure
          and learn how to protect your online identity.
        </p>
      </div>

      {/* Scanner */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="font-semibold">Digital footprint scanner</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose how you want to analyze your digital footprint.
          </p>
        </div>

        {/* Mode selector */}
        <div className="mb-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setMode("url")
              resetResult()
            }}
            disabled={loading}
            className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-semibold transition ${
              mode === "url"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            <Globe className="h-5 w-5" />
            Scan by URL
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("screenshot")
              resetResult()
            }}
            disabled={loading}
            className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-semibold transition ${
              mode === "screenshot"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            <FileImage className="h-5 w-5" />
            Screenshot
          </button>
        </div>

        <form onSubmit={handleScan} className="space-y-5">
          {mode === "url" ? (
            <div className="space-y-3">
              <label htmlFor="profile-url" className="text-sm font-medium">
                Public social media profile URL
              </label>

              <div className="relative">
                <Link2 className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />

                <input
                  id="profile-url"
                  type="url"
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value)
                    resetResult()
                  }}
                  placeholder="https://www.linkedin.com/in/example/"
                  maxLength={2048}
                  disabled={loading}
                  required
                  className="w-full rounded-xl border border-border bg-background py-3 pr-4 pl-12 text-sm transition outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <p className="text-xs leading-5 text-muted-foreground">
                Enter a profile URL you own or are authorized to analyze. Only
                publicly accessible webpage content can be checked.
              </p>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-5 text-muted-foreground">
                Some social platforms restrict automated access or require
                login. SURAKXIT cannot access private profiles, private posts, or
                content behind authentication.
              </div>
            </div>
          ) : (
            <>
              <label
                htmlFor="privacy-image"
                className="flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-background p-6 text-center transition hover:border-primary/50"
              >
                {file ? (
                  <>
                    <CheckCircle2 className="mb-3 h-9 w-9 text-emerald-500" />
                    <span className="text-sm font-semibold break-all">
                      {file.name}
                    </span>
                    <span className="mt-2 text-xs text-muted-foreground">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="mb-3 h-9 w-9 text-primary" />
                    <span className="text-sm font-semibold">
                      Upload your screenshot
                    </span>
                    <span className="mt-2 text-xs text-muted-foreground">
                      Instagram, Facebook, TikTok, LinkedIn or other platforms
                    </span>
                    <span className="mt-3 text-xs text-muted-foreground">
                      JPG, PNG or WebP
                    </span>
                  </>
                )}
              </label>

              <input
                id="privacy-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={loading}
                onChange={(event) => {
                  setFile(event.target.files?.[0] || null)
                  resetResult()
                }}
              />

              {file && (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="flex items-center gap-2 text-xs text-red-500"
                >
                  <X className="h-4 w-4" />
                  Remove screenshot
                </button>
              )}

              <div className="space-y-2">
                <label htmlFor="privacy-notes" className="text-sm font-medium">
                  Additional context (optional)
                </label>

                <textarea
                  id="privacy-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Example: This is my public Instagram profile..."
                  rows={3}
                  maxLength={3000}
                  disabled={loading}
                  className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-5 text-muted-foreground">
                Upload only screenshots you own or have permission to analyze.
                The image is sent to the configured AI provider. Avoid uploading
                passwords or private messages.
              </div>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-500">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              (mode === "url" && !url.trim()) ||
              (mode === "screenshot" && !file)
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing privacy exposure...
              </>
            ) : (
              <>
                <Activity className="h-4 w-4" />
                Analyze digital footprint
              </>
            )}
          </button>
        </form>
      </section>

      {/* Loading */}
      {loading && (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <div>
            <p className="text-sm font-medium">
              Analyzing your digital footprint
            </p>
            <p className="text-xs text-muted-foreground">
              Collecting accessible information and checking for privacy
              exposure.
            </p>
          </div>
        </div>
      )}

      {/* Results */}
      {report && (
        <section id="privacy-results" className="space-y-5">
          <div>
            <p className="text-xs font-semibold tracking-wider text-primary uppercase">
              Analysis results
            </p>

            <h2 className="mt-1 text-xl font-bold">
              Your privacy exposure report
            </h2>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {report.summary}
            </p>

            {report.sourceUrl && (
              <p className="mt-2 text-xs break-all text-muted-foreground">
                Scanned URL: {report.sourceUrl}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Exposure score</p>
              <p className="mt-2 text-4xl font-bold tabular-nums">
                {report.score}
                <span className="text-lg text-muted-foreground">/100</span>
              </p>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.max(0, Math.min(100, report.score))}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-xs text-muted-foreground">
                Based only on the submitted material.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Exposure level</p>

              <div className="mt-3">
                <span
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase ${severityStyle(report.exposureLevel)}`}
                >
                  {report.exposureLevel}
                </span>
              </div>

              <p className="mt-4 text-xs text-muted-foreground">
                Estimated privacy exposure.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">Findings detected</p>
              <p className="mt-2 text-4xl font-bold tabular-nums">
                {report.findings.length}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Potentially exposed information items.
              </p>
            </div>
          </div>

          {/* Findings */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="mb-4 font-semibold">Exposed information</h3>

            {report.findings.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl bg-muted/40 p-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                <p className="text-sm text-muted-foreground">
                  No personal information exposure was identified in the
                  submitted material. This does not guarantee your entire online
                  presence is private.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {report.findings.map((finding, index) => (
                  <div
                    key={`${finding.category}-${index}`}
                    className="rounded-xl border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold">
                        {finding.information}
                      </h4>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold uppercase ${severityStyle(finding.severity)}`}
                      >
                        {finding.severity}
                      </span>
                    </div>

                    <p className="mt-3 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      {finding.category.replaceAll("_", " ")}
                    </p>

                    <div className="mt-3 rounded-lg bg-muted/40 p-3">
                      <p className="text-xs font-semibold">Evidence</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {finding.evidence}
                      </p>
                    </div>

                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                      {finding.explanation}
                    </p>

                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div>
                        <p className="text-xs font-semibold">Recommendation</p>
                        <p className="mt-1 text-sm leading-5">
                          {finding.recommendation}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recommendations */}
          <div className="rounded-2xl border border-border bg-card p-5">
            <h3 className="mb-4 flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-5 w-5 text-primary" />
              Privacy improvement recommendations
            </h3>

            {report.recommendations.length ? (
              <ul className="space-y-3">
                {report.recommendations.map((item, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="leading-6">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No additional recommendations were generated.
              </p>
            )}
          </div>

          {report.limitations.length > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <h3 className="font-semibold text-amber-500">
                Analysis limitations
              </h3>

              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                {report.limitations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs leading-6 text-muted-foreground">
            {report.disclaimer}
            <p className="mt-2">
              Analyzed: {formatDate(report.analyzedAt || report.createdAt)}
            </p>
          </div>
        </section>
      )}

      {/* History */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">Privacy analysis history</h2>
          </div>

          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={historyLoading}
            aria-label="Refresh history"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
          >
            <RefreshCw
              className={`h-4 w-4 ${historyLoading ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        {historyLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : history.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Your previous privacy analyses will appear here.
          </p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => {
              const isUrlScan =
                item.engineMode === "gemini_public_profile_footprint"

              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => selectHistory(item)}
                  className="flex w-full flex-col justify-between gap-3 rounded-xl border border-border p-4 text-left transition hover:border-primary/40 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    {isUrlScan ? (
                      <Globe className="h-5 w-5 text-primary" />
                    ) : (
                      <FileImage className="h-5 w-5 text-primary" />
                    )}

                    <div>
                      <p className="text-sm font-medium">
                        {isUrlScan
                          ? "Public profile URL scan"
                          : "Screenshot privacy analysis"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">
                      {item.score}/100
                    </span>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs uppercase ${severityStyle(item.riskLevel)}`}
                    >
                      {item.riskLevel}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>  
    </div>
  )
}
