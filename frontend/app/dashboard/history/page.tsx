"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Activity,
  AlertTriangle,
  Clock,
  Search,
  Trash2,
  Eye,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Loader2,
  FileText,
  X,
} from "lucide-react"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

type Analysis = {
  id: string
  score: number
  riskLevel: string
  confidence?: number
  engineMode?: string
  inputPreview?: string
  report?: Record<string, unknown>
  createdAt: string
}

type Filter = "all" | "high" | "medium" | "low"

function getRiskColor(risk: string) {
  switch (risk.toLowerCase()) {
    case "high":
    case "critical":
      return "border-red-500/20 bg-red-500/10 text-red-600"
    case "medium":
      return "border-amber-500/20 bg-amber-500/10 text-amber-600"
    case "low":
      return "border-green-500/20 bg-green-500/10 text-green-600"
    default:
      return "border-muted bg-muted text-muted-foreground"
  }
}

function getRiskIcon(risk: string) {
  switch (risk.toLowerCase()) {
    case "high":
    case "critical":
      return ShieldAlert
    case "medium":
      return AlertTriangle
    default:
      return ShieldCheck
  }
}

function getAnalysisType(item: Analysis) {
  const preview = item.inputPreview || ""

  if (preview.startsWith("[personal-footprint]")) {
    return "Digital Footprint"
  }

  if (preview.startsWith("[url]")) {
    return "URL Scanner"
  }

  if (preview.startsWith("[screenshot]")) {
    return "Screenshot Analysis"
  }

  return "Security Analysis"
}

function getPreview(item: Analysis) {
  return (
    item.inputPreview
      ?.replace(/^\[(personal-footprint|url|screenshot)\]\s*/i, "")
      .trim() || "Analysis report"
  )
}

function formatDate(date: string) {
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime())
    ? "Unknown date"
    : parsed.toLocaleString()
}

function normalizeRecords(data: unknown): Analysis[] {
  if (Array.isArray(data)) return data as Analysis[]

  if (!data || typeof data !== "object") return []

  const response = data as Record<string, unknown>

  const records =
    response.items ?? response.history ?? response.analyses ?? response.data

  return Array.isArray(records) ? (records as Analysis[]) : []
}

export default function HistoryPage() {
  const [analyses, setAnalyses] = useState<Analysis[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<Filter>("all")

  const [selected, setSelected] = useState<Analysis | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Analysis | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const [deleting, setDeleting] = useState(false)

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true)
      setError("")

      const response = await fetch(`${API_URL}/api/history`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Please sign in to view your analysis history.")
        }

        throw new Error(`Unable to load history (${response.status}).`)
      }

      const data = await response.json()
      const records = normalizeRecords(data)

      setAnalyses(
        records
          .filter((item) => item && typeof item.id === "string")
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading history."
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const filteredAnalyses = useMemo(() => {
    return analyses.filter((item) => {
      const risk = item.riskLevel?.toLowerCase() || ""

      const matchesFilter =
        filter === "all" ||
        (filter === "high" && ["high", "critical"].includes(risk)) ||
        (filter === "medium" && risk === "medium") ||
        (filter === "low" && risk === "low")

      const query = search.toLowerCase().trim()

      const matchesSearch =
        !query ||
        getPreview(item).toLowerCase().includes(query) ||
        getAnalysisType(item).toLowerCase().includes(query) ||
        risk.includes(query)

      return matchesFilter && matchesSearch
    })
  }, [analyses, filter, search])

  const stats = useMemo(
    () => ({
      total: analyses.length,
      high: analyses.filter((item) =>
        ["high", "critical"].includes(item.riskLevel?.toLowerCase())
      ).length,
      medium: analyses.filter(
        (item) => item.riskLevel?.toLowerCase() === "medium"
      ).length,
      low: analyses.filter((item) => item.riskLevel?.toLowerCase() === "low")
        .length,
    }),
    [analyses]
  )

  async function deleteAnalysis() {
    if (!deleteTarget || deleting) return

    try {
      setDeleting(true)
      setDeleteError("")

      const response = await fetch(
        `${API_URL}/api/history/${deleteTarget.id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      )

      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? "Analysis not found."
            : "Failed to delete this analysis."
        )
      }

      setAnalyses((previous) =>
        previous.filter((item) => item.id !== deleteTarget.id)
      )

      if (selected?.id === deleteTarget.id) {
        setSelected(null)
      }

      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Something went wrong."
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8 pb-10">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Activity className="h-4 w-4" />
            Security monitoring
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            Analysis History
          </h1>

          <p className="mt-2 text-muted-foreground">
            Review and manage your previous security and privacy analyses.
          </p>
        </div>

        <button
          onClick={fetchHistory}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total analyses", value: stats.total, icon: FileText },
          { label: "High risk", value: stats.high, icon: ShieldAlert },
          { label: "Medium risk", value: stats.medium, icon: AlertTriangle },
          { label: "Low risk", value: stats.low, icon: ShieldCheck },
        ].map((stat) => {
          const Icon = stat.icon

          return (
            <div key={stat.label} className="rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <Icon className="h-5 w-5 text-muted-foreground" />
              </div>

              <p className="mt-3 text-3xl font-bold tabular-nums">
                {stat.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Search and filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search analyses..."
            className="w-full rounded-lg border bg-background py-3 pr-4 pl-10 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value as Filter)}
          className="rounded-lg border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="all">All risk levels</option>
          <option value="high">High risk</option>
          <option value="medium">Medium risk</option>
          <option value="low">Low risk</option>
        </select>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
          <span>{error}</span>
          <button onClick={fetchHistory} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <div className="flex min-h-64 items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading analysis history...
        </div>
      ) : !error && filteredAnalyses.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed bg-card px-5 text-center">
          <div className="mb-4 rounded-2xl bg-muted p-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>

          <h2 className="text-lg font-semibold">
            {analyses.length === 0 ? "No analyses yet" : "No matching analyses"}
          </h2>

          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {analyses.length === 0
              ? "Your completed security and digital footprint analyses will appear here."
              : "Try changing your search or risk filter."}
          </p>

          {analyses.length === 0 && (
            <Link
              href="/dashboard/security-analysis"
              className="mt-5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              Start an analysis
            </Link>
          )}
        </div>
      ) : (
        /* Analysis records */
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Previous analyses</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filteredAnalyses.length} record(s) found
            </p>
          </div>

          <div className="divide-y">
            {filteredAnalyses.map((item) => {
              const RiskIcon = getRiskIcon(item.riskLevel || "")

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 p-5 transition hover:bg-muted/30 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="rounded-xl bg-muted p-3">
                      <RiskIcon className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">
                          {getAnalysisType(item)}
                        </h3>

                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getRiskColor(item.riskLevel || "")}`}
                        >
                          {item.riskLevel || "Unknown"} risk
                        </span>
                      </div>

                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {getPreview(item)}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDate(item.createdAt)}
                        </span>

                        <span>Score: {item.score ?? 0}/100</span>

                        {item.engineMode && (
                          <span className="capitalize">
                            {item.engineMode.replaceAll("_", " ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => setSelected(item)}
                      className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
                    >
                      <Eye className="h-4 w-4" />
                      View
                    </button>

                    <button
                      onClick={() => {
                        setDeleteError("")
                        setDeleteTarget(item)
                      }}
                      aria-label="Delete analysis"
                      className="rounded-lg border border-red-500/20 p-2 text-red-600 transition hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Analysis details modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="analysis-detail-title"
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-background p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 id="analysis-detail-title" className="text-xl font-bold">
                  Analysis details
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {getAnalysisType(selected)}
                </p>
              </div>

              <button
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-lg p-2 hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Risk level</p>
                <p className="mt-1 font-semibold capitalize">
                  {selected.riskLevel}
                </p>
              </div>

              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Score</p>
                <p className="mt-1 text-xl font-bold">{selected.score}/100</p>
              </div>
            </div>

            <div className="mb-5">
              <p className="mb-2 text-sm font-semibold">Input</p>
              <p className="rounded-lg border bg-muted/30 p-3 text-sm break-words">
                {getPreview(selected)}
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold">Full report</p>
              <pre className="max-h-80 overflow-auto rounded-lg border bg-muted/30 p-4 text-xs leading-relaxed break-words whitespace-pre-wrap">
                {JSON.stringify(selected.report || {}, null, 2)}
              </pre>
            </div>

            <button
              onClick={() => setSelected(null)}
              className="mt-5 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!deleting) {
              setDeleteTarget(null)
              setDeleteError("")
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            aria-describedby="delete-description"
            className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10">
              <Trash2 className="h-7 w-7 text-red-600" />
            </div>

            <h2 id="delete-title" className="text-center text-xl font-bold">
              Delete analysis?
            </h2>

            <p
              id="delete-description"
              className="mt-2 text-center text-sm leading-relaxed text-muted-foreground"
            >
              Are you sure you want to permanently delete this analysis? This
              action cannot be undone.
            </p>

            <div className="mt-4 rounded-lg bg-muted/50 p-3">
              <p className="text-sm font-medium">
                {getAnalysisType(deleteTarget)}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {getPreview(deleteTarget)}
              </p>
            </div>

            {deleteError && (
              <p className="mt-3 text-center text-sm text-red-600">
                {deleteError}
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => {
                  setDeleteTarget(null)
                  setDeleteError("")
                }}
                disabled={deleting}
                className="flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={deleteAnalysis}
                disabled={deleting}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
