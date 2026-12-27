import Link from "next/link"
import { ShieldCheck } from "lucide-react"
import { GoogleSignInButton } from "@/components/google-sign-in-button"

export default function SignupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-10 flex items-center justify-center gap-3">
          <ShieldCheck className="h-9 w-9 text-primary" />
          <span className="text-2xl font-bold tracking-[0.15em]">SURAKXIT</span>
        </Link>

        <div className="rounded-3xl border border-border bg-card p-8 shadow-xl sm:p-10">
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-bold">Create your account</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Join SURAKXIT and take control of your digital safety.
            </p>
          </div>

          <GoogleSignInButton />

          <p className="mt-8 text-center text-xs leading-6 text-muted-foreground">
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>

        <Link
          href="/"
          className="mt-8 block text-center text-sm text-muted-foreground hover:text-foreground"
        >
          Back to home
        </Link>
      </div>
    </main>
  )
}
