import Link from "next/link"
import {
  ShieldCheck,
  ScanEye,
  ShieldAlert,
  BrainCircuit,
  LifeBuoy,
  ArrowRight,
  LockKeyhole,
  Globe2,
  Activity,
  CheckCircle2,
  Menu,
} from "lucide-react"
import { DottedGlowBackground } from "@/components/ui/dotted-glow-background"
import Image from "next/image"

const features = [
  {
    icon: ScanEye,
    number: "01",
    title: "Digital Footprint Analyzer",
    description:
      "Discover what personal information is exposed online and understand how it could put your digital identity at risk.",
  },
  {
    icon: ShieldAlert,
    number: "02",
    title: "AI Threat Detector",
    description:
      "Analyze suspicious messages, links, screenshots and potential scams with multilingual AI-powered intelligence.",
  },
  {
    icon: BrainCircuit,
    number: "03",
    title: "Personal Risk Intelligence",
    description:
      "Connect your digital exposure with potential threats to receive contextual and personalized security insights.",
  },
  {
    icon: LifeBuoy,
    number: "04",
    title: "Digital Safety Centre",
    description:
      "Get actionable guidance, organize digital evidence and learn how to respond when cyber threats occur.",
  },
]

const steps = [
  {
    number: "01",
    title: "Understand your exposure",
    description:
      "Discover potential privacy risks in your publicly shared digital information.",
  },
  {
    number: "02",
    title: "Scan potential threats",
    description:
      "Submit suspicious messages, URLs or screenshots for intelligent analysis.",
  },
  {
    number: "03",
    title: "Understand your risks",
    description:
      "Receive explanations connecting relevant exposure and threat indicators.",
  },
  {
    number: "04",
    title: "Take control",
    description:
      "Get personalized recommendations to strengthen your digital safety.",
  },
]

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground selection:bg-primary/30">
      {/* NAVIGATION */}
      <nav className="relative z-50 border-b border-border">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between px-6 py-5 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
              <Image src="/alt.jpeg" alt="SURAKXIT Logo" width={40} height={40} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-[0.15em]">SURAKXIT</h1>
              <p className="text-[9px] tracking-[0.25em] text-muted-foreground">
                DIGITAL SAFETY ECOSYSTEM
              </p>
            </div>
          </Link>

          <div className="hidden items-center gap-9 text-sm text-muted-foreground md:flex">
            <Link href="#about" className="transition hover:text-foreground">
              About
            </Link>
            <Link href="#features" className="transition hover:text-foreground">
              Features
            </Link>
            <Link
              href="#how-it-works"
              className="transition hover:text-foreground"
            >
              How it works
            </Link>
            <Link
              href="#national-impact"
              className="transition hover:text-foreground"
            >
              Our Vision
            </Link>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110"
            >
              Get Started <ArrowRight className="ml-2 inline h-4 w-4" />
            </Link>
          </div>

          <Link
            href="/login"
            className="rounded-lg border border-border p-2 md:hidden"
          >
            <Menu className="h-5 w-5" />
          </Link>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section
        id="about"
        className="relative mx-auto flex w-full max-w-[1500px] items-center justify-center"
      >
        <DottedGlowBackground
          className="pointer-events-none absolute inset-0 mask-radial-to-90% mask-radial-at-center opacity-100"
          opacity={1}
          gap={10}
          radius={1.6}
          colorLightVar="--color-neutral-500"
          glowColorLightVar="--color-neutral-600"
          colorDarkVar="--color-neutral-500"
          glowColorDarkVar="--color-sky-800"
          backgroundOpacity={0}
          speedMin={0.3}
          speedMax={1.6}
          speedScale={1}
        />

        <div className="relative z-10 grid w-full items-center gap-16 px-6 py-24 md:px-12 lg:grid-cols-2 lg:px-20 lg:py-36">
          <div className="flex flex-col items-start">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.07] px-4 py-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-xs font-medium tracking-wide text-primary">
                YOUR DIGITAL SAFETY PARTNER
              </span>
            </div>

            <h2 className="max-w-2xl text-5xl leading-[1.12] font-bold tracking-tight sm:text-6xl lg:text-7xl">
              Your Digital World.
              <span className="mt-2 block bg-gradient-to-r from-primary via-cyan-400 to-teal-400 bg-clip-text text-transparent">
                Your Safety.
              </span>
              Your Control.
            </h2>

            <p className="mt-8 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
              Understand your digital exposure, detect online threats, and
              protect your digital identity with intelligent security designed
              for everyone.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                href="/signup"
                className="group rounded-xl bg-primary px-7 py-4 text-sm font-semibold text-primary-foreground shadow-xl shadow-primary/20 transition hover:-translate-y-1 hover:brightness-110"
              >
                Get Protected
                <ArrowRight className="ml-2 inline h-4 w-4 transition group-hover:translate-x-1" />
              </Link>

              <Link
                href="#features"
                className="rounded-xl border border-border bg-card/50 px-7 py-4 text-sm font-semibold text-foreground transition hover:border-primary/40 hover:bg-accent"
              >
                Explore SURAKXIT
              </Link>
            </div>

            <div className="mt-12 flex flex-wrap gap-7 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-primary" />
                Privacy focused
              </span>
              <span className="flex items-center gap-2">
                <Globe2 className="h-4 w-4 text-primary" />
                Built for Nepal
              </span>
              <span className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                AI-powered insights
              </span>
            </div>
          </div>

          {/* HERO VISUAL */}
          <div className="relative mx-auto flex w-full max-w-lg items-center justify-center">
            <div className="absolute h-80 w-80 rounded-full bg-primary/10 blur-[100px]" />

            <div className="relative w-full rounded-3xl border border-border bg-card/90 p-7 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-border pb-5">
                <div>
                  <p className="text-xs text-muted-foreground">
                    SURAKXIT SECURITY
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">
                    Your Safety Overview
                  </h3>
                </div>
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3">
                  <ShieldCheck className="h-6 w-6 text-emerald-400" />
                </div>
              </div>

              <div className="mt-7 rounded-2xl border border-primary/20 bg-primary/[0.06] p-5">
                <p className="text-sm text-muted-foreground">
                  Your digital safety starts here
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <div className="rounded-xl bg-primary/10 p-3">
                    <ScanEye className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">Know your exposure</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Understand your digital footprint
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {[
                  {
                    icon: ShieldAlert,
                    title: "Threat Detection",
                    desc: "Analyze suspicious activity",
                    color: "text-orange-400",
                  },
                  {
                    icon: BrainCircuit,
                    title: "Risk Intelligence",
                    desc: "Understand potential risks",
                    color: "text-purple-400",
                  },
                  {
                    icon: LifeBuoy,
                    title: "Safety Assistance",
                    desc: "Get actionable guidance",
                    color: "text-emerald-400",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center gap-4 rounded-xl border border-border bg-background/40 p-4"
                  >
                    <item.icon className={`h-5 w-5 ${item.color}`} />
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.desc}
                      </p>
                    </div>
                    <CheckCircle2 className="ml-auto h-4 w-4 text-muted-foreground" />
                  </div>
                ))}
              </div>

              <p className="mt-6 text-center text-[10px] tracking-wider text-muted-foreground">
                YOUR DIGITAL SAFETY. YOUR CONTROL.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* INTRODUCTION */}
      <section className="border-y border-border bg-card px-6 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-xs font-semibold tracking-[0.25em] text-primary uppercase">
            WHY SURAKXIT?
          </p>
          <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
            Digital threats are evolving.
            <span className="text-primary"> Your protection should too.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-muted-foreground">
            From suspicious messages to exposed personal information, digital
            risks are not always easy to recognize. SURAKXIT brings awareness,
            threat detection and personalized protection together in one
            accessible platform.
          </p>
        </div>
      </section>

      {/* FEATURES */}
      <section
        id="features"
        className="mx-auto max-w-[1300px] px-6 py-24 lg:px-10"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.25em] text-primary uppercase">
            OUR CAPABILITIES
          </p>
          <h2 className="mt-5 text-3xl font-bold sm:text-5xl">
            Four layers of
            <span className="text-primary"> digital protection.</span>
          </h2>
          <p className="mt-5 leading-8 text-muted-foreground">
            A connected ecosystem that helps you understand, detect, prevent and
            respond to digital threats.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {features.map((feature) => (
            <div
              key={feature.number}
              className="group rounded-2xl border border-border bg-card/50 p-8 transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:bg-accent/50"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl border border-primary/20 bg-primary/10 p-3">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <span className="text-sm font-medium text-muted-foreground">
                  {feature.number}
                </span>
              </div>
              <h3 className="mt-7 text-xl font-semibold">{feature.title}</h3>
              <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">
                {feature.description}
              </p>
              <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-primary opacity-0 transition group-hover:opacity-100">
                Explore feature <ArrowRight className="h-3 w-3" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="border-y border-border bg-card px-6 py-24"
      >
        <div className="mx-auto max-w-[1300px]">
          <div className="text-center">
            <p className="text-xs font-semibold tracking-[0.25em] text-primary uppercase">
              SIMPLE. SMART. PROACTIVE.
            </p>
            <h2 className="mt-5 text-3xl font-bold sm:text-5xl">
              Your journey to digital safety
            </h2>
          </div>

          <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.number} className="relative">
                <span className="text-5xl font-bold text-primary/20">
                  {step.number}
                </span>
                <div className="mt-5 h-px w-full bg-gradient-to-r from-primary/50 to-transparent" />
                <h3 className="mt-6 text-lg font-semibold">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* NATIONAL IMPACT */}
      <section
        id="national-impact"
        className="relative overflow-hidden px-6 py-28"
      >
        <div className="absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[120px]" />
        <div className="relative mx-auto max-w-4xl text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
            <Globe2 className="h-8 w-8 text-primary" />
          </div>
          <p className="mt-8 text-xs font-semibold tracking-[0.25em] text-primary uppercase">
            A SAFER DIGITAL NEPAL
          </p>
          <h2 className="mt-5 text-3xl font-bold sm:text-5xl">
            Protecting individuals.
            <span className="block text-primary">
              Strengthening communities.
            </span>
          </h2>
          <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-muted-foreground">
            SURAKXIT envisions a safer digital Nepal through individual protection
            and privacy-preserving collective threat intelligence. Validated and
            anonymized threat patterns can help communities become more aware of
            emerging cyber risks.
          </p>
          <Link
            href="/signup"
            className="mt-10 inline-flex items-center rounded-xl bg-primary px-7 py-4 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110"
          >
            Be Part of a Safer Digital Future{" "}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pb-24">
        <div className="mx-auto max-w-[1200px] rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-teal-500/[0.07] px-8 py-16 text-center sm:px-16">
          <ShieldCheck className="mx-auto h-12 w-12 text-primary" />
          <h2 className="mt-6 text-3xl font-bold sm:text-4xl">
            Take control of your digital safety.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
            Start understanding your digital exposure and make smarter decisions
            about your online security.
          </p>
          <Link
            href="/signup"
            className="mt-9 inline-flex items-center rounded-xl bg-primary px-8 py-4 text-sm font-semibold text-primary-foreground transition hover:brightness-110"
          >
            Get Started <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border bg-card px-6 py-12">
        <div className="mx-auto flex max-w-[1300px] flex-col justify-between gap-8 md:flex-row md:items-center">
          <div>
            <Link href="/" className="flex items-center gap-3">
              <Image src="/alt.jpeg" alt="SURAKXIT Logo" width={40} height={40} />
              <span className="text-xl font-bold tracking-[0.15em]">SURAKXIT</span>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">
              Know Your Exposure. Detect Your Threats. Protect Your Digital
              Life.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-muted-foreground">
            <Link href="#about" className="hover:text-foreground">
              About
            </Link>
            <Link href="#features" className="hover:text-foreground">
              Features
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Login
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Sign Up
            </Link>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-[1300px] border-t border-border pt-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} SURAKXIT. Building a safer digital future
          for Nepal.
        </div>
      </footer>
    </main>
  )
}
