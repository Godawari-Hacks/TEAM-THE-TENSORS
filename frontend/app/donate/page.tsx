"use client"

import Image from "next/image"
import Link from "next/link"
import {
  Heart,
  ShieldCheck,
  QrCode,
  ArrowLeft,
  Smartphone,
  CheckCircle2,
} from "lucide-react"

export default function DonatePage() {
  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/dashboard"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10">
            <Heart className="h-8 w-8 text-rose-500" />
          </div>

          <p className="mb-2 text-sm font-semibold tracking-widest text-primary uppercase">
            Support SURAKXIT
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Help us make the internet safer
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            SURAKXIT is built to help people identify online threats and protect
            their digital privacy. Your voluntary contribution helps us maintain
            and improve the platform.
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="mb-6 flex items-center justify-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Donate using eSewa</h2>
          </div>

          <div className="mx-auto flex max-w-sm flex-col items-center">
            <div className="w-full rounded-2xl border bg-white p-4">
              <Image
                src="/esewa2.jpg"
                alt="SURAKXIT eSewa donation QR code"
                width={400}
                height={400}
                priority
                className="h-auto w-full object-contain"
              />
            </div>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              Scan this QR code using your eSewa app to make a donation.
            </p>
          </div>

          <div className="my-8 border-t" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-medium">Easy donation</p>
                <p className="text-sm text-muted-foreground">
                  Scan the QR code directly from your eSewa app.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="font-medium">Voluntary support</p>
                <p className="text-sm text-muted-foreground">
                  Contribute only if you want to. There is no obligation.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border bg-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-green-600" />
            <div>
              <h3 className="font-semibold">SURAKXIT will always be free</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Donations are entirely optional. You do not need to donate to
                access security analysis, URL scanning, digital footprint
                analysis, reports, or any other SURAKXIT feature.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Thank you for supporting a safer digital world. ❤️
        </p>
      </div>
    </main>
  )
}
