"use client"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"

export function GoogleSignInButton() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleGoogleSignIn() {
    setLoading(true)
    setError("")

    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "http://localhost:3000/dashboard",
      })

      if (result.error) {
        setError(result.error.message || "Google sign-in failed.")
        setLoading(false)
      }
    } catch {
      setError("Unable to connect to the authentication server.")
      setLoading(false)
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-background px-5 py-3.5 text-sm font-semibold transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="text-lg font-bold text-primary">G</span>
        {loading ? "Redirecting to Google..." : "Continue with Google"}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-center text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  )
}
