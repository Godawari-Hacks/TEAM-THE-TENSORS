"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import {
  ShieldCheck,
  LayoutDashboard,
  ScanSearch,
  Link2,
  Image as ImageIcon,
  Globe,
  History,
  FileText,
  Bell,
  User,
  Settings,
  Heart,
  QrCode,
} from "lucide-react"

const navigation = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
      {
        label: "Security Analysis",
        href: "/dashboard/security-analysis",
        icon: ScanSearch,
      },
      { label: "URL Scanner", href: "/dashboard/url-scanner", icon: Link2 },

      {
        label: "Digital Footprint",
        href: "/dashboard/digital-footprint",
        icon: Globe,
      },
      {
        label: "QR Code Analysis",
        href: "/dashboard/qr-analysis",
        icon: QrCode,
      },
      { label: "Analysis History", href: "/dashboard/history", icon: History },
      { label: "Reports", href: "/dashboard/reports", icon: FileText },
      { label: "Notifications", href: "/dashboard/notifications", icon: Bell },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      { label: "Profile", href: "/dashboard/profile", icon: User },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
      {
        label: "Donate",
        href: "/donate",
        icon: Heart,
      },
    ],
  },
]

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-card md:flex">
        <Link
          href="/dashboard"
          className="flex h-24 items-center justify-center border-b border-border px-4"
        >
          <Image
            src="/logo.jpeg"
            alt="SAJAG Logo"
            width={300}
            height={120}
            priority
            className="h-20 w-full object-contain"
          />
        </Link>

        <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-6">
          {navigation.map((group) => (
            <div key={group.title}>
              <p className="mb-3 px-3 text-xs font-semibold tracking-widest text-muted-foreground">
                {group.title}
              </p>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active =
                    pathname === item.href ||
                    (item.href !== "/dashboard" &&
                      pathname.startsWith(`${item.href}/`))

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-4">
          <p className="text-xs text-muted-foreground">
            SAJAG Security Platform
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Protect yourself. Stay aware.
          </p>
        </div>
      </aside>

      <div className="min-h-screen md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border bg-background/95 px-6 backdrop-blur">
          <div className="flex items-center gap-2 md:hidden">
            <ShieldCheck className="h-7 w-7 text-primary" />
            <span className="font-bold tracking-widest">SAJAG</span>
          </div>

          <p className="hidden text-sm text-muted-foreground md:block">
            Security Intelligence Dashboard
          </p>
        </header>

        <main className="mx-auto w-full max-w-7xl p-5 sm:p-8">{children}</main>
      </div>
    </div>
  )
}
