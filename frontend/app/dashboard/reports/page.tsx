"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Activity,
  AlertTriangle,
  Download,
  FileText,
  Footprints,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

type Report = {
  id: string
  inputPreview?: string
  score?: number
  riskLevel?: string
  engineMode?: string
  createdAt?: string
  report?: Record<string, any>
}

const FILTERS = [
  "All",
  "Security Analysis",
  "URL Scanner",
  "Digital Footprint",
  "QR Code Analysis",
]

function getReportType(report: Report) {
  const data = report.report || {}
  const preview = (report.inputPreview || "").toLowerCase()
  const type = String(data.analysisType || "").toLowerCase()

  if (type === "qr_code" || preview.startsWith("[qr code]")) {
    return "QR Code Analysis"
  }

  if (
    type.includes("footprint") ||
    preview.startsWith("[personal-footprint]")
  ) {
    return "Digital Footprint"
  }

  if (type.includes("url") || preview.startsWith("[url]")) {
    return "URL Scanner"
  }

  return "Security Analysis"
}

function getTypeIcon(type: string) {
  switch (type) {
    case "Digital Footprint":
      return Footprints
    case "QR Code Analysis":
      return QrCode
    case "URL Scanner":
      return Search
    default:
      return ShieldCheck
  }
}

function getRiskColor(level?: string) {
  switch (level?.toLowerCase()) {
    case "high":
    case "critical":
      return "border-red-500/20 bg-red-500/10 text-red-500"
    case "medium":
    case "moderate":
      return "border-amber-500/20 bg-amber-500/10 text-amber-500"
    case "low":
      return "border-green-500/20 bg-green-500/10 text-green-500"
    default:
      return "border-border bg-muted text-muted-foreground"
  }
}

function formatDate(value?: string) {
  if (!value) return "Unknown date"

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString()
}

function readable(value: unknown): string {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)

  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>

    for (const key of [
      "title",
      "description",
      "message",
      "recommendation",
      "action",
      "text",
    ]) {
      if (typeof item[key] === "string") {
        return item[key] as string
      }
    }

    return JSON.stringify(value)
  }

  return "No details available."
}

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("All")

  const [selectedReport, setSelectedReport] = useState<Report | null>(null)

  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchReports = useCallback(async () => {
    setLoading(true)
    setError("")

    try {
      const response = await fetch(`${API_URL}/api/history`, {
        credentials: "include",
        cache: "no-store",
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to load reports.")
      }

      const items = Array.isArray(data)
        ? data
        : data.items || data.history || data.analyses || data.data || []

      if (!Array.isArray(items)) {
        throw new Error("Invalid reports response.")
      }

      setReports(items)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load reports.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const type = getReportType(report)

      const matchesFilter = filter === "All" || type === filter

      const searchable = [
        report.inputPreview,
        report.id,
        report.riskLevel,
        type,
        report.report?.summary,
        report.report?.extractedUrl,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return matchesFilter && searchable.includes(search.toLowerCase())
    })
  }, [reports, filter, search])

  const highRisk = reports.filter((r) =>
    ["high", "critical"].includes(r.riskLevel?.toLowerCase() || "")
  ).length

  const mediumRisk = reports.filter((r) =>
    ["medium", "moderate"].includes(r.riskLevel?.toLowerCase() || "")
  ).length

  const lowRisk = reports.filter(
    (r) => r.riskLevel?.toLowerCase() === "low"
  ).length

  async function deleteReport() {
    if (!deleteId) return

    setDeleting(true)
    setError("")

    try {
      const response = await fetch(
        `${API_URL}/api/history/${encodeURIComponent(deleteId)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete report.")
      }

      setReports((current) =>
        current.filter((report) => report.id !== deleteId)
      )

      if (selectedReport?.id === deleteId) {
        setSelectedReport(null)
      }

      setDeleteId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.")
    } finally {
      setDeleting(false)
    }
  }

  const reportData = selectedReport?.report || {}

  const findings = Array.isArray(reportData.indicators)
    ? reportData.indicators
    : Array.isArray(reportData.findings)
      ? reportData.findings
      : []

  const recommendations = Array.isArray(reportData.recommendedActions)
    ? reportData.recommendedActions
    : Array.isArray(reportData.recommendations)
      ? reportData.recommendations
      : []

  const limitations = Array.isArray(reportData.limitations)
    ? reportData.limitations
    : []

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-6 md:py-8">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #report-print-area,
          #report-print-area * {
            visibility: visible !important;
          }

          #report-print-area {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            padding: 24px !important;
            color: #111 !important;
            background: white !important;
          }

          #report-print-area * {
            color: #111 !important;
            border-color: #ddd !important;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header */}
      <header className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
            <FileText size={15} />
            Dashboard / Reports
          </div>

          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Reports
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Manage and review your security analysis reports.
          </p>
        </div>

        <button
          onClick={fetchReports}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      {/* Statistics */}
      <section className="no-print grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Total reports",
            value: reports.length,
            icon: FileText,
            color: "text-muted-foreground",
          },
          {
            label: "High risk",
            value: highRisk,
            icon: AlertTriangle,
            color: "text-red-500",
          },
          {
            label: "Medium risk",
            value: mediumRisk,
            icon: Activity,
            color: "text-amber-500",
          },
          {
            label: "Low risk",
            value: lowRisk,
            icon: ShieldCheck,
            color: "text-green-500",
          },
        ].map((item) => {
          const Icon = item.icon

          return (
            <div key={item.label} className="rounded-xl border bg-card p-4">
              <Icon size={19} className={item.color} />
              <p className="mt-3 text-2xl font-bold tabular-nums">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
            </div>
          )
        })}
      </section>

      {/* Filters */}
      <section className="no-print space-y-3">
        <div className="relative">
          <Search
            size={17}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by report name, URL, or ID..."
            className="w-full rounded-xl border bg-card py-3 pr-4 pl-10 text-sm transition outline-none focus:border-primary"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
                filter === item
                  ? "bg-primary text-primary-foreground"
                  : "border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {/* Error */}
      {error && (
        <div className="no-print flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Report list */}
      <section className="no-print space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Saved reports</h2>
          <span className="text-xs text-muted-foreground">
            {filteredReports.length} results
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 rounded-xl border p-12 text-sm text-muted-foreground">
            <Loader2 size={19} className="animate-spin" />
            Loading reports...
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-14 text-center">
            <FileText size={38} className="mb-3 text-muted-foreground" />
            <h3 className="font-semibold">No reports found</h3>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Completed security, URL, digital footprint, and QR analyses will
              appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReports.map((report) => {
              const type = getReportType(report)
              const Icon = getTypeIcon(type)

              return (
                <article
                  key={report.id}
                  className="flex flex-col gap-4 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/20 md:flex-row md:items-center md:justify-between"
                >
                  {/* Left: report details */}
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <Icon size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold">{type}</h3>

                      <p className="mt-1 line-clamp-2 text-sm break-words text-muted-foreground">
                        {report.inputPreview || "Analysis report"}
                      </p>

                      <p className="mt-2 text-xs text-muted-foreground">
                        {formatDate(report.createdAt)}
                      </p>
                    </div>
                  </div>

                  {/* Right: status and actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">
                    <span
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${getRiskColor(
                        report.riskLevel
                      )}`}
                    >
                      {(report.riskLevel || "Unknown").toUpperCase()}
                    </span>

                    <span className="min-w-[58px] text-center text-sm font-semibold tabular-nums">
                      {report.score ?? 0}/100
                    </span>

                    <button
                      onClick={() => setSelectedReport(report)}
                      className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                    >
                      View report
                    </button>

                    <button
                      onClick={() => setDeleteId(report.id)}
                      aria-label="Delete report"
                      className="rounded-lg border p-2 text-red-500 transition hover:bg-red-500/10"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Report details */}
      {selectedReport && (
        <section
          id="report-print-area"
          className="space-y-6 rounded-2xl border bg-card p-5 md:p-7"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-muted-foreground">
                SURAKXIT / Security Report
              </p>
              <h2 className="mt-1 text-xl font-bold">
                {getReportType(selectedReport)}
              </h2>
              <p className="mt-1 font-mono text-xs break-all text-muted-foreground">
                Report ID: {selectedReport.id}
              </p>
            </div>

            <div className="no-print flex gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                <Download size={16} />
                Download PDF
              </button>

              <button
                onClick={() => setSelectedReport(null)}
                aria-label="Close report"
                className="rounded-lg border p-2 hover:bg-muted"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Risk score</p>
              <p className="mt-2 text-3xl font-bold">
                {selectedReport.score ?? 0}/100
              </p>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Risk level</p>
              <p
                className={`mt-2 text-xl font-bold ${getRiskColor(selectedReport.riskLevel).split(" ")[2]}`}
              >
                {(selectedReport.riskLevel || "Unknown").toUpperCase()}
              </p>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">Analysis engine</p>
              <p className="mt-2 text-sm font-semibold break-all">
                {selectedReport.engineMode || "Not specified"}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Analysis information</h3>
            <div className="space-y-2 rounded-xl border p-4 text-sm">
              <p>
                <span className="text-muted-foreground">Date: </span>
                {formatDate(selectedReport.createdAt)}
              </p>

              {reportData.scanMethod && (
                <p>
                  <span className="text-muted-foreground">Scan method: </span>
                  {readable(reportData.scanMethod)}
                </p>
              )}

              {reportData.extractedUrl && (
                <p className="break-all">
                  <span className="text-muted-foreground">Destination: </span>
                  {readable(reportData.extractedUrl)}
                </p>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Summary</h3>
            <p className="rounded-xl border p-4 text-sm leading-relaxed">
              {readable(reportData.summary || "No summary available.")}
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">
              Findings ({findings.length})
            </h3>

            {findings.length ? (
              <div className="space-y-3">
                {findings.map((finding: any, index: number) => (
                  <div key={index} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {finding.title ||
                          finding.type ||
                          finding.category ||
                          `Finding ${index + 1}`}
                      </p>

                      {finding.severity && (
                        <span
                          className={`rounded-md border px-2 py-1 text-xs ${getRiskColor(finding.severity)}`}
                        >
                          {String(finding.severity).toUpperCase()}
                        </span>
                      )}
                    </div>

                    {finding.description && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {finding.description}
                      </p>
                    )}

                    {finding.evidence && (
                      <p className="mt-2 text-sm break-all">
                        <strong>Evidence: </strong>
                        {finding.evidence}
                      </p>
                    )}

                    {finding.explanation && (
                      <p className="mt-2 text-sm">
                        <strong>Explanation: </strong>
                        {finding.explanation}
                      </p>
                    )}

                    {finding.recommendation && (
                      <p className="mt-2 text-sm">
                        <strong>Recommendation: </strong>
                        {finding.recommendation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                No specific findings were recorded.
              </p>
            )}
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">Recommended actions</h3>

            {recommendations.length ? (
              <ul className="space-y-2">
                {recommendations.map((item: unknown, index: number) => (
                  <li key={index} className="rounded-lg border p-3 text-sm">
                    {readable(item)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No recommendations recorded.
              </p>
            )}
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold">Limitations</h3>

            {limitations.length ? (
              <ul className="space-y-2">
                {limitations.map((item: unknown, index: number) => (
                  <li
                    key={index}
                    className="rounded-lg border p-3 text-sm text-muted-foreground"
                  >
                    {readable(item)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No limitations recorded.
              </p>
            )}
          </div>

          <div className="rounded-xl border p-4 text-xs leading-relaxed text-muted-foreground">
            {readable(
              reportData.disclaimer ||
                "This automated report is an assessment, not a guarantee of safety. Verify important findings independently."
            )}
          </div>
        </section>
      )}

      {/* Delete confirmation */}
      {deleteId && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-full bg-red-500/10 p-3 text-red-500">
                <Trash2 size={20} />
              </div>
              <h3 className="font-semibold">Delete this report?</h3>
            </div>

            <p className="text-sm text-muted-foreground">
              This will permanently remove this report from your history.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setDeleteId(null)}
                disabled={deleting}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                onClick={deleteReport}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {deleting && <Loader2 size={15} className="animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
