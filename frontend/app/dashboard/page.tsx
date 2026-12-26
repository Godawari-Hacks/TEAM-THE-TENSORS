
"use client"

import { useCallback, useEffect, useState } from "react"
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  Loader2,
  ScanSearch,
} from "lucide-react"

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

type Summary = {
  totalAnalyses: number
  averageScore: number
  byRisk: {
    low: number
    medium: number
    high: number
  }
}

type Analysis = {
  id: string
  score?: number | null
  riskLevel?: string | null
  createdAt?: string
  inputPreview?: string | null
}

const initialSummary: Summary = {
  totalAnalyses: 0,
  averageScore: 0,
  byRisk: { low: 0, medium: 0, high: 0 },
}

function formatDate(value?: string) {
  if (!value) return "Date unavailable"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString()
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(initialSummary)
  const [history, setHistory] = useState<Analysis[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState("")

  const loadData = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true)
    setError("")

    try {
      const [summaryResponse, historyResponse] = await Promise.all([
        fetch(`${API_URL}/api/dashboard/summary`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch(`${API_URL}/api/history`, {
          credentials: "include",
          cache: "no-store",
        }),
      ])

      if (summaryResponse.status === 401 || historyResponse.status === 401) {
        window.location.href = "/login"
        return
      }

      if (!summaryResponse.ok || !historyResponse.ok) {
        throw new Error("Could not load your analytics.")
      }

      const summaryData = await summaryResponse.json()
      const historyData = await historyResponse.json()

      setSummary({
        totalAnalyses: summaryData.totalAnalyses ?? 0,
        averageScore: summaryData.averageScore ?? 0,
        byRisk: {
          low: summaryData.byRisk?.low ?? 0,
          medium: summaryData.byRisk?.medium ?? 0,
          high: summaryData.byRisk?.high ?? 0,
        },
      })

      setHistory(historyData.items ?? [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const totalRisk =
    summary.byRisk.low +
    summary.byRisk.medium +
    summary.byRisk.high

  const riskPercent = (value: number) =>
    totalRisk === 0 ? 0 : (value / totalRisk) * 100

  // Build a seven-day activity chart from the user's history.
  const today = new Date()
  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setHours(0, 0, 0, 0)
    date.setDate(today.getDate() - (6 - index))

    const count = history.filter((item) => {
      if (!item.createdAt) return false
      const created = new Date(item.createdAt)
      return (
        created.getFullYear() === date.getFullYear() &&
        created.getMonth() === date.getMonth() &&
        created.getDate() === date.getDate()
      )
    }).length

    return {
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      count,
    }
  })

  const maxActivity = Math.max(1, ...activity.map((day) => day.count))

  const stats = [
    {
      label: "Total analyses",
      value: summary.totalAnalyses,
      icon: Activity,
      description: "All your completed scans",
    },
    {
      label: "Average risk score",
      value: `${summary.averageScore.toFixed(1)}%`,
      icon: BarChart3,
      description: "Average threat score",
    },
    {
      label: "High-risk detections",
      value: summary.byRisk.high,
      icon: AlertTriangle,
      description: "Potential threats detected",
    },
    {
      label: "Low-risk analyses",
      value: summary.byRisk.low,
      icon: ShieldCheck,
      description: "Low-risk results",
    },
  ]

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">
            SURAKXIT / Workspace
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Overview
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Monitor your security activity and threat analytics.
          </p>
        </div>

        <button
          onClick={() => void loadData(true)}
          disabled={loading || refreshing}
          className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh analytics
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600"
        >
          {error}
          <button
            onClick={() => void loadData(true)}
            className="ml-2 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {stat.label}
                </p>
                <div className="rounded-xl bg-primary/10 p-2.5">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
              </div>
              <p className="mt-5 text-3xl font-bold">
                {loading ? (
                  <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
                ) : (
                  stat.value
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stat.description}
              </p>
            </div>
          )
        })}
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <ShieldAlert className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">Risk distribution</h2>
              <p className="text-xs text-muted-foreground">
                Breakdown of your analysis results
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center gap-8 sm:flex-row">
            <div
              className="relative flex h-44 w-44 shrink-0 items-center justify-center rounded-full"
              style={{
                background:
                  totalRisk === 0
                    ? "conic-gradient(var(--border) 0% 100%)"
                    : `conic-gradient(
                        #16a34a 0% ${riskPercent(summary.byRisk.low)}%,
                        #eab308 ${riskPercent(summary.byRisk.low)}% ${riskPercent(summary.byRisk.low + summary.byRisk.medium)}%,
                        #dc2626 ${riskPercent(summary.byRisk.low + summary.byRisk.medium)}% 100%
                      )`,
              }}
            >
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-card">
                <span className="text-3xl font-bold">{totalRisk}</span>
                <span className="text-xs text-muted-foreground">Analyses</span>
              </div>
            </div>

            <div className="w-full space-y-5">
              {[
                {
                  label: "Low risk",
                  value: summary.byRisk.low,
                  color: "bg-green-500",
                },
                {
                  label: "Medium risk",
                  value: summary.byRisk.medium,
                  color: "bg-yellow-500",
                },
                {
                  label: "High risk",
                  value: summary.byRisk.high,
                  color: "bg-red-500",
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                      {item.label}
                    </span>
                    <span className="font-semibold">{item.value}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${riskPercent(item.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">Recent activity</h2>
              <p className="text-xs text-muted-foreground">
                Analyses completed over the last seven days
              </p>
            </div>
          </div>

          <div className="mt-8 flex h-48 items-end justify-around gap-3 border-b border-border pb-2">
            {activity.map((day) => (
              <div
                key={day.label}
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {day.count}
                </span>
                <div className="flex h-32 w-full items-end justify-center">
                  <div
                    className="w-full max-w-10 rounded-t-lg bg-primary/80 transition-all"
                    style={{
                      height: `${Math.max(
                        day.count > 0 ? 8 : 2,
                        (day.count / maxActivity) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-xs text-muted-foreground">
                  {day.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Based on the analysis records currently returned by your history API.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Recent analyses</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Your latest security checks
            </p>
          </div>
          <a
            href="/dashboard/history"
            className="text-sm font-semibold text-primary hover:underline"
          >
            View all
          </a>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : history.length === 0 ? (
          <div className="py-12 text-center">
            <ScanSearch className="mx-auto h-9 w-9 text-muted-foreground/40" />
            <p className="mt-3 font-medium">No analyses yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Start your first security analysis to see activity here.
            </p>
            <a
              href="/dashboard/security-analysis"
              className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Start analysis
            </a>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-border">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.inputPreview || "Security analysis"}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatDate(item.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      item.riskLevel === "high"
                        ? "bg-red-500/10 text-red-600"
                        : item.riskLevel === "medium"
                          ? "bg-yellow-500/10 text-yellow-600"
                          : "bg-green-500/10 text-green-600"
                    }`}
                  >
                    {item.riskLevel || "Unknown"} risk
                  </span>
                  {typeof item.score === "number" && (
                    <span className="text-sm font-semibold">
                      {item.score.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
