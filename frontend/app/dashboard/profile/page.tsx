"use client"

import { useState, type FormEvent } from "react"
import { authClient } from "@/lib/auth-client"
import {
  UserRound,
  Mail,
  CalendarDays,
  ShieldCheck,
  Pencil,
  X,
  Check,
  Loader2,
  LogOut,
  Camera,
} from "lucide-react"

export default function ProfilePage() {
  const { data: session, isPending } = authClient.useSession()
  const user = session?.user

  const [editing, setEditing] = useState(false)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const startEditing = () => {
    setName(user?.name || "")
    setMessage("")
    setError("")
    setEditing(true)
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = name.trim()

    if (!trimmedName) {
      setError("Name cannot be empty.")
      return
    }

    if (trimmedName.length > 100) {
      setError("Name must be 100 characters or fewer.")
      return
    }

    setSaving(true)
    setError("")
    setMessage("")

    try {
      const result = await authClient.updateUser({
        name: trimmedName,
      })

      if (result.error) {
        throw new Error(result.error.message || "Could not update profile.")
      }

      setMessage("Your profile was updated successfully.")
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setSaving(false)
    }
  }

  const handleSignOut = async () => {
    await authClient.signOut()
    window.location.href = "/"
  }

  const initials = (user?.name || user?.email || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  const createdAt = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Not available"

  if (isPending) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Sign in required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in to view and manage your SURAKXIT profile.
          </p>
          <a
            href="/"
            className="mt-5 inline-flex rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
          >
            Go to homepage
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-6 lg:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your personal information and SURAKXIT account.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-400">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-2xl font-bold text-primary">
            {user.image ? (
              <img
                src={user.image}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">
              {user.name || "SURAKXIT User"}
            </h2>
            <p className="mt-1 text-sm break-all text-muted-foreground">
              {user.email}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-medium text-green-600 dark:text-green-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Account active
            </div>
          </div>

          {!editing && (
            <button
              onClick={startEditing}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium transition hover:bg-muted"
            >
              <Pencil className="h-4 w-4" />
              Edit profile
            </button>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold">Personal information</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your account details and personal information.
          </p>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="max-w-xl space-y-5">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-2 block text-sm font-medium"
              >
                Full name
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={100}
                required
                className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm transition outline-none focus:border-primary"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Email address
              </label>
              <input
                value={user.email}
                disabled
                className="w-full cursor-not-allowed rounded-lg border border-border bg-muted px-4 py-3 text-sm text-muted-foreground"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Email address cannot be changed from this page.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm font-medium hover:bg-muted"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <UserRound className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Full name</p>
                <p className="mt-1 text-sm font-medium">
                  {user.name || "Not provided"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Email address</p>
                <p className="mt-1 text-sm font-medium break-all">
                  {user.email}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CalendarDays className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Member since</p>
                <p className="mt-1 text-sm font-medium">{createdAt}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Camera className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Profile picture</p>
                <p className="mt-1 text-sm font-medium">
                  {user.image ? "Uploaded" : "Default avatar"}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold">Sign out</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign out of your SURAKXIT account on this device.
            </p>
          </div>

          <button
            onClick={handleSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-destructive/30 px-4 py-2.5 text-sm font-medium text-destructive transition hover:bg-destructive/10"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </section>
    </div>
  )
}
