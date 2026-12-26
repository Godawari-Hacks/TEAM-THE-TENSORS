"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import {
  QrCode,
  Upload,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Copy,
  RefreshCw,
  Loader2,
  Link2,
  FileText,
  Camera,
  X,
  ScanLine,
  ExternalLink,
} from "lucide-react"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

const MAX_FILE_SIZE = 5 * 1024 * 1024

type Finding = {
  name?: string
  title?: string
  severity?: string
  description?: string
  evidence?: string
  recommendation?: string
}

type AnalysisReport = {
  score?: number
  riskLevel?: string
  confidence?: number
  summary?: string
  indicators?: Finding[]
  recommendedActions?: string[]
  limitations?: string[]
  engineMode?: string
  extractedUrl?: string
  [key: string]: unknown
}

function isWebUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

function riskClass(risk?: string) {
  switch (risk?.toLowerCase()) {
    case "high":
    case "critical":
      return "bg-red-500/10 text-red-600 border-red-500/20"
    case "medium":
    case "moderate":
      return "bg-amber-500/10 text-amber-600 border-amber-500/20"
    case "low":
    case "safe":
      return "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
    default:
      return "bg-muted text-muted-foreground border-border"
  }
}

export default function QrAnalysisPage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const scanActiveRef = useRef(false)

  const [preview, setPreview] = useState("")
  const [fileName, setFileName] = useState("")
  const [decoded, setDecoded] = useState("")
  const [error, setError] = useState("")
  const [cameraError, setCameraError] = useState("")
  const [cameraActive, setCameraActive] = useState(false)
  const [readingImage, setReadingImage] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [report, setReport] = useState<AnalysisReport | null>(null)

  const stopCamera = useCallback(() => {
    scanActiveRef.current = false

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }

    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null

    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }

    setCameraActive(false)
  }, [])

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }

    setPreview("")
  }, [])

  useEffect(() => {
    return () => {
      scanActiveRef.current = false

      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current)
      }

      streamRef.current?.getTracks().forEach((track) => track.stop())

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [])

  async function handleFile(file?: File) {
    if (!file) return

    stopCamera()
    clearPreview()

    setError("")
    setCameraError("")
    setDecoded("")
    setReport(null)
    setFileName("")

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Please upload a PNG, JPG, or WebP image.")
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Image size must be 5 MB or less.")
      return
    }

    setReadingImage(true)

    try {
      const imageUrl = URL.createObjectURL(file)
      previewUrlRef.current = imageUrl

      setPreview(imageUrl)
      setFileName(file.name)

      const bitmap = await createImageBitmap(file)

      if (bitmap.width > 6000 || bitmap.height > 6000) {
        bitmap.close()
        throw new Error("Image dimensions are too large.")
      }

      const canvas = document.createElement("canvas")
      canvas.width = bitmap.width
      canvas.height = bitmap.height

      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      })

      if (!context) {
        bitmap.close()
        throw new Error("Could not process the image.")
      }

      context.drawImage(bitmap, 0, 0)
      bitmap.close()

      const imageData = context.getImageData(0, 0, canvas.width, canvas.height)

      const result = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth",
      })

      if (!result?.data) {
        throw new Error(
          "No QR code found. Upload a clearer image with the entire QR code visible."
        )
      }

      setDecoded(result.data)
    } catch (err) {
      clearPreview()
      setFileName("")
      setError(
        err instanceof Error ? err.message : "Unable to read this QR code."
      )
    } finally {
      setReadingImage(false)
    }
  }

  async function startCamera() {
    setError("")
    setCameraError("")
    setDecoded("")
    setReport(null)
    clearPreview()
    setFileName("")

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access requires HTTPS or localhost and a supported browser."
      )
      return
    }

    stopCamera()

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      })

      streamRef.current = stream

      const video = videoRef.current

      if (!video) {
        stopCamera()
        throw new Error("Camera preview could not be initialized.")
      }

      video.srcObject = stream
      video.setAttribute("playsinline", "true")

      await video.play()

      const canvas = document.createElement("canvas")
      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      })

      if (!context) {
        stopCamera()
        throw new Error("Could not initialize the QR scanner.")
      }

      scanActiveRef.current = true
      setCameraActive(true)

      let frameCount = 0

      const scanFrame = () => {
        if (!scanActiveRef.current) return

        const currentVideo = videoRef.current

        if (
          !currentVideo ||
          currentVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA
        ) {
          animationRef.current = requestAnimationFrame(scanFrame)
          return
        }

        frameCount += 1

        // Scan every second frame to reduce mobile CPU usage.
        if (frameCount % 2 === 0) {
          animationRef.current = requestAnimationFrame(scanFrame)
          return
        }

        const width = currentVideo.videoWidth
        const height = currentVideo.videoHeight

        if (width > 0 && height > 0) {
          const scale = Math.min(1, 900 / Math.max(width, height))
          const scanWidth = Math.round(width * scale)
          const scanHeight = Math.round(height * scale)

          canvas.width = scanWidth
          canvas.height = scanHeight

          context.drawImage(currentVideo, 0, 0, scanWidth, scanHeight)

          const imageData = context.getImageData(0, 0, scanWidth, scanHeight)

          const result = jsQR(
            imageData.data,
            imageData.width,
            imageData.height,
            { inversionAttempts: "attemptBoth" }
          )

          if (result?.data) {
            scanActiveRef.current = false
            setDecoded(result.data)
            stopCamera()
            return
          }
        }

        animationRef.current = requestAnimationFrame(scanFrame)
      }

      animationRef.current = requestAnimationFrame(scanFrame)
    } catch (err) {
      stopCamera()

      if (err instanceof Error && err.name === "NotAllowedError") {
        setCameraError(
          "Camera permission denied. Allow camera access in your browser settings."
        )
      } else if (err instanceof Error && err.name === "NotFoundError") {
        setCameraError("No camera was found on this device.")
      } else if (err instanceof Error && err.name === "NotReadableError") {
        setCameraError(
          "Your camera may already be in use by another application."
        )
      } else {
        setCameraError(
          err instanceof Error ? err.message : "Could not start the camera."
        )
      }
    }
  }

  async function analyzeQrUrl() {
    const url = decoded.trim()

    if (!isWebUrl(url)) {
      setError("This QR code does not contain a valid HTTP or HTTPS URL.")
      return
    }

    setAnalyzing(true)
    setError("")
    setReport(null)

    try {
      const response = await fetch(`${API_URL}/api/qr/analyze`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: url }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || data.message || "QR analysis failed.")
      }

      const result = data.report || data.analysis

      if (!result || typeof result !== "object") {
        throw new Error("The server returned an invalid analysis report.")
      }

      setReport(result as AnalysisReport)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not analyze this QR code."
      )
    } finally {
      setAnalyzing(false)
    }
  }

  async function copyDecoded() {
    try {
      await navigator.clipboard.writeText(decoded)
    } catch {
      setError("Unable to copy. Please select and copy the text manually.")
    }
  }

  function resetScanner() {
    stopCamera()
    clearPreview()

    setDecoded("")
    setFileName("")
    setError("")
    setCameraError("")
    setReport(null)
    setAnalyzing(false)
    setReadingImage(false)

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const isUrl = isWebUrl(decoded.trim())
  const score = typeof report?.score === "number" ? report.score : null

  const findings = Array.isArray(report?.indicators) ? report.indicators : []

  const actions = Array.isArray(report?.recommendedActions)
    ? report.recommendedActions
    : []

  return (
    <div className="space-y-8">
      <header>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <QrCode className="h-7 w-7" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              QR Code Analysis
            </h1>
            <p className="text-sm text-muted-foreground">
              Scan QR codes and identify potentially dangerous links.
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-5 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">QR Scanner</h2>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              void handleFile(event.target.files?.[0])
            }}
          />

          {!preview && (
            <button
              type="button"
              disabled={readingImage}
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-52 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/30 p-6 text-center transition hover:border-primary hover:bg-primary/5 disabled:opacity-60"
            >
              {readingImage ? (
                <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary" />
              ) : (
                <Upload className="mb-4 h-10 w-10 text-muted-foreground" />
              )}

              <span className="font-semibold">
                {readingImage ? "Reading QR code..." : "Upload QR image"}
              </span>

              <span className="mt-2 text-sm text-muted-foreground">
                PNG, JPG or WebP · Maximum 5 MB
              </span>
            </button>
          )}

          {preview && (
            <div className="space-y-3">
              <div className="flex min-h-52 items-center justify-center rounded-xl bg-muted/30 p-4">
                <img
                  src={preview}
                  alt="Uploaded QR code"
                  className="max-h-72 max-w-full rounded-lg object-contain"
                />
              </div>

              <p className="truncate text-sm text-muted-foreground">
                {fileName}
              </p>
            </div>
          )}

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">OR</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            onClick={() => {
              if (cameraActive) {
                stopCamera()
              } else {
                void startCamera()
              }
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-5 py-3 font-semibold text-primary transition hover:bg-primary/5"
          >
            {cameraActive ? (
              <>
                <X className="h-5 w-5" />
                Stop camera
              </>
            ) : (
              <>
                <Camera className="h-5 w-5" />
                Scan using mobile camera
              </>
            )}
          </button>

          {cameraError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-600">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {cameraError}
            </div>
          )}

          <div className={cameraActive ? "space-y-3" : "hidden"}>
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="max-h-[420px] min-h-64 w-full object-cover"
              />

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-52 w-52 max-w-[75vw] rounded-2xl border-2 border-emerald-400 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
              </div>
            </div>

            <p className="text-center text-sm text-muted-foreground">
              Position the QR code inside the scanning frame.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Security checks</h3>
            </div>

            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                QR content extraction
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                Suspicious URL detection
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                Gemini and local threat analysis
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                Security recommendations
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5">
            <div className="mb-2 flex items-center gap-2 text-amber-600">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-semibold">Stay protected</h3>
            </div>

            <p className="text-sm leading-6 text-muted-foreground">
              Never enter passwords or payment information on an unfamiliar
              website opened through a QR code. SAJAG does not automatically
              open scanned links.
            </p>
          </div>
        </aside>
      </div>

      {decoded && (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h2 className="text-lg font-semibold">QR decoded</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Review the extracted content before proceeding.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void copyDecoded()}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
            >
              <Copy className="h-4 w-4" />
              Copy
            </button>
          </div>

          <div className="rounded-xl bg-muted/50 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {isUrl ? (
                <Link2 className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              {isUrl ? "Extracted URL" : "Extracted text"}
            </div>

            <p className="text-sm leading-6 break-all">{decoded}</p>
          </div>

          {isUrl ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void analyzeQrUrl()}
                disabled={analyzing}
                className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {analyzing ? "Analyzing..." : "Analyze with SAJAG"}
              </button>

              <span className="text-xs text-muted-foreground">
                The URL will not be opened automatically.
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              This QR code does not contain an HTTP or HTTPS URL. Its content
              was decoded locally and has not been sent to the backend.
            </div>
          )}

          <button
            type="button"
            onClick={resetScanner}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="h-4 w-4" />
            Scan another QR code
          </button>
        </section>
      )}

      {report && (
        <section className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Security analysis report</h2>
              <p className="text-sm text-muted-foreground">
                SAJAG QR code URL analysis
              </p>
            </div>

            {report.riskLevel && (
              <span
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold capitalize ${riskClass(report.riskLevel)}`}
              >
                {report.riskLevel} risk
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">Risk score</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">
                {score === null ? "—" : `${score}/100`}
              </p>
            </div>

            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">Risk level</p>
              <p className="mt-2 text-xl font-bold capitalize">
                {report.riskLevel || "Unknown"}
              </p>
            </div>

            <div className="rounded-xl bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">Engine mode</p>
              <p className="mt-2 text-sm font-semibold break-words">
                {report.engineMode || "SAJAG"}
              </p>
            </div>
          </div>

          {report.summary && (
            <div>
              <h3 className="mb-2 font-semibold">Summary</h3>
              <p className="text-sm leading-7 text-muted-foreground">
                {report.summary}
              </p>
            </div>
          )}

          {findings.length > 0 && (
            <div>
              <h3 className="mb-3 font-semibold">
                Security findings ({findings.length})
              </h3>

              <div className="space-y-3">
                {findings.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {item.name || item.title || `Finding ${index + 1}`}
                      </p>

                      {item.severity && (
                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${riskClass(item.severity)}`}
                        >
                          {item.severity}
                        </span>
                      )}
                    </div>

                    {(item.description || item.evidence) && (
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        {item.description || item.evidence}
                      </p>
                    )}

                    {item.recommendation && (
                      <p className="mt-3 text-sm">
                        <strong>Recommendation: </strong>
                        {item.recommendation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {actions.length > 0 && (
            <div>
              <h3 className="mb-3 font-semibold">Recommended actions</h3>
              <ul className="space-y-2">
                {actions.map((action, index) => (
                  <li
                    key={index}
                    className="flex gap-2 text-sm text-muted-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {action}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(report.limitations) &&
            report.limitations.length > 0 && (
              <div className="rounded-xl bg-muted/50 p-4">
                <h3 className="mb-2 font-semibold">Limitations</h3>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {report.limitations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

          <button
            type="button"
            onClick={resetScanner}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
          >
            <RefreshCw className="h-4 w-4" />
            Scan another QR code
          </button>
        </section>
      )}
    </div>
  )
}
