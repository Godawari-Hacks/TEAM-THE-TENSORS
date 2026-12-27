"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import {
  Bell,
  Moon,
  Sun,
  Monitor,
  ShieldCheck,
  Mail,
  AlertTriangle,
  Activity,
  Save,
  Loader2,
  Lock,
  Info,
} from "lucide-react"

type Preferences = {
  securityAlerts: boolean
  highRiskAlerts: boolean
  accountActivity: boolean
}

const DEFAULT_PREFERENCES: Preferences = {
  securityAlerts: true,
  highRiskAlerts: true,
  accountActivity: false,
}

const STORAGE_KEY = "SURAKXIT-notification-preferences"

export default function SettingsPage() {
  const { theme, setTheme, resolvedTheme } = useTheme()

  const [preferences, setPreferences] =
    useState<Preferences>(DEFAULT_PREFERENCES)

  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)

      if (stored) {
        const parsed = JSON.parse(stored)

        setPreferences({
          securityAlerts:
            typeof parsed.securityAlerts === "boolean"
              ? parsed.securityAlerts
              : DEFAULT_PREFERENCES.securityAlerts,
          highRiskAlerts:
            typeof parsed.highRiskAlerts === "boolean"
              ? parsed.highRiskAlerts
              : DEFAULT_PREFERENCES.highRiskAlerts,
          accountActivity:
            typeof parsed.accountActivity === "boolean"
              ? parsed.accountActivity
              : DEFAULT_PREFERENCES.accountActivity,
        })
      }
    } catch {
      console.error("Could not load notification preferences.")
    } finally {
      setLoaded(true)
    }
  }, [])

  const updatePreference = (key: keyof Preferences, value: boolean) => {
    setPreferences((current) => ({
      ...current,
      [key]: value,
    }))
    setSaved(false)
  }

  const savePreferences = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }

  const themeOptions = [
    {
      value: "light",
      label: "Light",
      description: "Use the light appearance.",
      icon: Sun,
    },
    {
      value: "dark",
      label: "Dark",
      description: "Use the dark appearance.",
      icon: Moon,
    },
    {
      value: "system",
      label: "System",
      description: "Follow your device appearance.",
      icon: Monitor,
    },
  ] as const

  const notificationOptions = [
    {
      key: "securityAlerts" as const,
      title: "Security alerts",
      description: "Receive updates about security-related events.",
      icon: ShieldCheck,
    },
    {
      key: "highRiskAlerts" as const,
      title: "High-risk detections",
      description: "Get notified when an analysis detects high-risk content.",
      icon: AlertTriangle,
    },
    {
      key: "accountActivity" as const,
      title: "Account activity",
      description: "Receive updates about activity on your account.",
      icon: Activity,
    },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize your SURAKXIT experience and preferences.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Sun className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="text-sm text-muted-foreground">
              Choose how SURAKXIT looks on your device.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {themeOptions.map((option) => {
            const Icon = option.icon
            const selected = theme === option.value

            return (
              <button
                key={option.value}
                onClick={() => setTheme(option.value)}
                className={`rounded-xl border p-4 text-left transition ${
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:bg-muted"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5" />
                  {selected && (
                    <span className="text-xs font-semibold text-primary">
                      Selected
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-sm font-semibold">{option.label}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {option.description}
                </p>
              </button>
            )
          })}
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Current appearance: {resolvedTheme || "Loading..."}
        </p>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold">Notification preferences</h2>
            <p className="text-sm text-muted-foreground">
              Choose which notification preferences you want enabled.
            </p>
          </div>
        </div>

        {!loaded ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {notificationOptions.map((option) => {
              const Icon = option.icon

              return (
                <div
                  key={option.key}
                  className="flex items-center justify-between gap-4 py-5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                    <div>
                      <h3 className="text-sm font-medium">{option.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {option.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences[option.key]}
                    aria-label={option.title}
                    onClick={() =>
                      updatePreference(option.key, !preferences[option.key])
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      preferences[option.key]
                        ? "bg-primary"
                        : "bg-muted-foreground/30"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                        preferences[option.key] ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={savePreferences}
            disabled={!loaded}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save preferences
          </button>

          {saved && (
            <span className="text-sm text-green-600 dark:text-green-400">
              Preferences saved successfully.
            </span>
          )}
        </div>

        <div className="mt-5 flex items-start gap-2 rounded-lg bg-muted/50 p-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            These preferences are currently stored in this browser. They do not
            yet trigger email, push, or in-app notifications.
          </p>
        </div>
      </section>

      {/* Security */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold">Security and privacy</h2>
            <p className="text-sm text-muted-foreground">
              Information about how your account is protected.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-green-600" />
            <div>
              <p className="text-sm font-medium">Authentication</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your account authentication is managed by Better Auth.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Account email</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your email address is used for account identification.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Analysis privacy</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your saved analysis history is associated with your
                authenticated account.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
