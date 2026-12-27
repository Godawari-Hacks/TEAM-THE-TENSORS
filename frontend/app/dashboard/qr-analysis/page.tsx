"use client"

import { useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import {
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileImage,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"

type ScanMethod = "Camera" | "Image Upload"

type Indicator = {
  type?: string
  category?: string
  severity?: string
  title?: string
  description?: string
  evidence?: string
  explanation?: string
  recommendation?: string
  [key: string]: unknown
}

type AnalysisReport = {
  analysisType?: string
  analysisId?: string
  scanMethod?: ScanMethod
  analyzedAt?: string
  extractedUrl?: string
  score?: number
  riskLevel?: string
  confidence?: number
  uncertainty?: number
  engineMode?: string
  modelUsed?: string
  summary?: string
  indicators?: Indicator[]
  recommendedActions?: (string | Record<string, unknown>)[]
  limitations?: (string | Record<string, unknown>)[]
  disclaimer?: string
}

function readable(value: unknown): string {
  if (typeof value === "string") return value
  if (typeof value === "number") return String(value)

  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>

    for (const key of [
      "title",
      "description",
      "message",
      "recommendation",
      "action",
      "text",
    ]) {
      if (typeof item[key] === "string") return item[key] as string
    }

    return JSON.stringify(value)
  }

  return "No additional details available."
}

function riskColor(level?: string) {
  switch (level?.toLowerCase()) {
    case "high":
    case "critical":
      return "text-red-500"
    case "medium":
    case "moderate":
      return "text-amber-500"
    case "low":
      return "text-green-500"
    default:
      return "text-muted-foreground"
  }
}

function riskBackground(level?: string) {
  switch (level?.toLowerCase()) {
    case "high":
    case "critical":
      return "bg-red-500/10 border-red-500/30"
    case "medium":
    case "moderate":
      return "bg-amber-500/10 border-amber-500/30"
    case "low":
      return "bg-green-500/10 border-green-500/30"
    default:
      return "bg-muted border-border"
  }
}

export default function QRAnalysisPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const scanningRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [preview, setPreview] = useState("")
  const [fileName, setFileName] = useState("")
  const [decoded, setDecoded] = useState("")
  const [scanMethod, setScanMethod] = useState<ScanMethod>("Image Upload")

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState("")
  const [error, setError] = useState("")

  const [readingImage, setReadingImage] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  const [report, setReport] = useState<AnalysisReport | null>(null)

  function stopCamera() {
    scanningRef.current = false

    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }

    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraActive(false)
  }

  useEffect(() => {
    return () => {
      scanningRef.current = false

      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current)
      }

      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function handleDecodedValue(value: string, method: ScanMethod) {
    stopCamera()
    setDecoded(value)
    setScanMethod(method)
    setReport(null)
    setError("")
  }

  async function handleFile(file?: File) {
    if (!file) return

    setError("")
    setCameraError("")
    setDecoded("")
    setReport(null)
    stopCamera()

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Please upload a PNG, JPG, or WebP image.")
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.")
      return
    }

    setReadingImage(true)

    const objectUrl = URL.createObjectURL(file)
    setPreview(objectUrl)
    setFileName(file.name)

    try {
      const image = new Image()

      image.src = objectUrl

      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error("Unable to read image."))
      })

      const canvas = document.createElement("canvas")
      const context = canvas.getContext("2d")

      if (!context) {
        throw new Error("Could not process the uploaded image.")
      }

      const scale = Math.min(
        1,
        1200 / Math.max(image.naturalWidth, image.naturalHeight)
      )

      canvas.width = Math.round(image.naturalWidth * scale)
      canvas.height = Math.round(image.naturalHeight * scale)

      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const imageData = context.getImageData(0, 0, canvas.width, canvas.height)

      const result = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: "attemptBoth",
      })

      if (!result) {
        throw new Error("No QR code was detected in this image.")
      }

      handleDecodedValue(result.data, "Image Upload")
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to scan this image."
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
    stopCamera()

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is unavailable. Open this page using HTTPS or localhost."
      )
      return
    }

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
        throw new Error("Camera preview could not be initialized.")
      }

      video.srcObject = stream
      await video.play()

      setCameraActive(true)
      scanningRef.current = true
      setScanMethod("Camera")

      const canvas = document.createElement("canvas")
      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      })

      if (!context) {
        throw new Error("Could not initialize QR scanner.")
      }

      let frameCount = 0

      const scanFrame = () => {
        if (!scanningRef.current || !videoRef.current) return

        const currentVideo = videoRef.current

        if (
          currentVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          currentVideo.videoWidth > 0 &&
          currentVideo.videoHeight > 0
        ) {
          frameCount++

          if (frameCount % 2 === 0) {
            const scale = Math.min(
              1,
              900 / Math.max(currentVideo.videoWidth, currentVideo.videoHeight)
            )

            canvas.width = Math.round(currentVideo.videoWidth * scale)
            canvas.height = Math.round(currentVideo.videoHeight * scale)

            context.drawImage(currentVideo, 0, 0, canvas.width, canvas.height)

            const imageData = context.getImageData(
              0,
              0,
              canvas.width,
              canvas.height
            )

            const result = jsQR(
              imageData.data,
              imageData.width,
              imageData.height,
              { inversionAttempts: "attemptBoth" }
            )

            if (result) {
              handleDecodedValue(result.data, "Camera")
              return
            }
          }
        }

        animationRef.current = requestAnimationFrame(scanFrame)
      }

      animationRef.current = requestAnimationFrame(scanFrame)
    } catch (err) {
      stopCamera()

      const cameraError = err as Error

      if (cameraError.name === "NotAllowedError") {
        setCameraError(
          "Camera permission was denied. Allow camera access in your browser settings."
        )
      } else if (cameraError.name === "NotFoundError") {
        setCameraError("No camera was found on this device.")
      } else {
        setCameraError(cameraError.message || "Unable to start the camera.")
      }
    }
  }

  async function analyzeQrUrl() {
    if (!decoded.trim()) return

    let url: URL

    try {
      url = new URL(decoded.trim())

      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error()
      }
    } catch {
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
        body: JSON.stringify({
          text: decoded.trim(),
          scanMethod,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || data.message || "QR analysis failed.")
      }

      const result = data.report as AnalysisReport | undefined

      if (!result) {
        throw new Error("The server returned an empty report.")
      }

      setReport({
        ...result,
        analysisId: data.analysisId || result.analysisId,
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while analyzing the QR code."
      )
    } finally {
      setAnalyzing(false)
    }
  }

  function resetScanner() {
    stopCamera()

    if (preview) URL.revokeObjectURL(preview)

    setPreview("")
    setFileName("")
    setDecoded("")
    setReport(null)
    setError("")
    setCameraError("")
    setScanMethod("Image Upload")

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const score = Math.min(100, Math.max(0, report?.score ?? 0))
  const findings = report?.indicators ?? []
  const recommendations = report?.recommendedActions ?? []
  const limitations = report?.limitations ?? []

  const analyzedDate = report?.analyzedAt
    ? new Date(report.analyzedAt).toLocaleString()
    : "Not provided"

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <QrCode size={17} />
            Dashboard / QR Code Analysis
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            QR Code Analysis
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Scan a QR code, inspect its decoded URL, and analyze potential
            security threats before visiting it.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <ShieldCheck size={17} className="text-green-500" />
          Local QR decoding
        </div>
      </div>

      {/* Scanner */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-5 rounded-2xl border bg-card p-5">
          <div>
            <h2 className="text-lg font-semibold">Scan your QR code</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload a QR image or use your device camera.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={readingImage || analyzing}
              className="flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
            >
              <Upload size={17} />
              Upload image
            </button>

            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              disabled={readingImage || analyzing}
              className="flex items-center justify-center gap-2 rounded-xl bg-primary p-3 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {cameraActive ? <X size={17} /> : <Camera size={17} />}
              {cameraActive ? "Stop camera" : "Use camera"}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />

          {/* Camera preview */}
          <div className="relative overflow-hidden rounded-xl border bg-black">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`aspect-video w-full object-cover ${
                cameraActive ? "block" : "hidden"
              }`}
            />

            {!cameraActive && preview ? (
              <img
                src={preview}
                alt="Uploaded QR code"
                className="max-h-80 w-full object-contain"
              />
            ) : null}

            {!cameraActive && !preview && (
              <div className="flex aspect-video flex-col items-center justify-center gap-3 text-white">
                <QrCode size={55} className="opacity-70" />
                <p className="text-sm text-white/70">
                  Your QR code preview will appear here.
                </p>
              </div>
            )}

            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-48 w-48 rounded-2xl border-2 border-green-400 shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
              </div>
            )}
          </div>

          {cameraActive && (
            <p className="text-center text-sm text-muted-foreground">
              Point your rear camera at the QR code.
            </p>
          )}

          {fileName && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileImage size={16} />
              {fileName}
            </div>
          )}

          {readingImage && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" />
              Reading QR code...
            </div>
          )}

          {cameraError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
              {cameraError}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-500">
              {error}
            </div>
          )}

          <div className="rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
            QR decoding happens in your browser. The decoded URL is sent to
            SURAKXIT only when you choose to analyze it. The scanner does not
            automatically open the destination.
          </div>
        </section>

        {/* Decoded result */}
        <section className="space-y-5 rounded-2xl border bg-card p-5">
          <div>
            <h2 className="text-lg font-semibold">Decoded QR content</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Check the decoded content before requesting a security analysis.
            </p>
          </div>

          {decoded ? (
            <>
              <div className="rounded-xl border p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <CheckCircle2 size={17} className="text-green-500" />
                  QR code successfully decoded
                </div>

                <p className="text-sm leading-relaxed break-all">{decoded}</p>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Scan method</span>
                  <span className="font-medium">{scanMethod}</span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Content type</span>
                  <span className="font-medium">
                    {/^https?:\/\//i.test(decoded.trim())
                      ? "Web URL"
                      : "Other content"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={analyzeQrUrl}
                disabled={analyzing || !/^https?:\/\//i.test(decoded.trim())}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary p-3 font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Analyzing URL...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    Analyze QR URL
                  </>
                )}
              </button>

              {!/^https?:\/\//i.test(decoded.trim()) && (
                <p className="text-xs text-muted-foreground">
                  This QR code does not contain a web URL, so URL threat
                  analysis is unavailable.
                </p>
              )}
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
              <QrCode size={45} className="opacity-40" />
              <p className="text-sm">
                Scan or upload a QR code to see its decoded content.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Report */}
      {report && (
        <section className="space-y-6 rounded-2xl border bg-card p-5 md:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert size={21} />
                <h2 className="text-xl font-bold">QR Security Report</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Your QR code security assessment.
              </p>
            </div>

            <span
              className={`w-fit rounded-lg border px-3 py-1.5 text-sm font-semibold ${riskBackground(
                report.riskLevel
              )} ${riskColor(report.riskLevel)}`}
            >
              {(report.riskLevel || "Unknown").toUpperCase()} RISK
            </span>
          </div>

          {/* Risk overview */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Risk score</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-bold tabular-nums">{score}</span>
                <span className="text-sm text-muted-foreground">/ 100</span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Analysis engine</p>
              <p className="mt-3 text-lg font-semibold">
                {report.engineMode || "Local analysis"}
              </p>
              {report.modelUsed && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Model: {report.modelUsed}
                </p>
              )}
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Confidence</p>
              <p className="mt-3 text-3xl font-bold">
                {typeof report.confidence === "number"
                  ? `${Math.round(report.confidence * 100)}%`
                  : "N/A"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Model-reported confidence, if available.
              </p>
            </div>
          </div>

          {/* Scan information */}
          <div>
            <h3 className="mb-3 font-semibold">Scan information</h3>

            <div className="grid gap-3 rounded-xl border p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground">Analysis ID</p>
                <p className="mt-1 font-mono text-xs break-all">
                  {report.analysisId || "Not provided"}
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">Scan method</p>
                <p className="mt-1 font-medium">
                  {report.scanMethod || scanMethod}
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">Analysis date</p>
                <p className="mt-1 flex items-center gap-2 font-medium">
                  <Clock size={14} />
                  {analyzedDate}
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">Analysis type</p>
                <p className="mt-1 font-medium">QR Code URL Analysis</p>
              </div>
            </div>
          </div>

          {/* Destination */}
          <div>
            <h3 className="mb-3 font-semibold">QR destination</h3>

            <div className="rounded-xl border bg-muted/30 p-4 text-sm break-all">
              {report.extractedUrl || decoded}
            </div>
          </div>

          {/* Summary */}
          <div>
            <h3 className="mb-3 font-semibold">Analysis summary</h3>
            <p className="rounded-xl border p-4 text-sm leading-relaxed text-muted-foreground">
              {report.summary ||
                "No summary was returned by the analysis engine."}
            </p>
          </div>

          {/* Findings */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Threat findings</h3>
              <span className="text-xs text-muted-foreground">
                {findings.length} finding(s)
              </span>
            </div>

            {findings.length > 0 ? (
              <div className="space-y-3">
                {findings.map((finding, index) => (
                  <div key={index} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">
                        {finding.title ||
                          finding.type ||
                          finding.category ||
                          `Finding ${index + 1}`}
                      </p>

                      {finding.severity && (
                        <span
                          className={`rounded-md border px-2 py-1 text-xs font-semibold ${riskBackground(
                            finding.severity
                          )} ${riskColor(finding.severity)}`}
                        >
                          {finding.severity.toUpperCase()}
                        </span>
                      )}
                    </div>

                    {finding.description && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {finding.description}
                      </p>
                    )}

                    {finding.explanation && (
                      <div className="mt-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">
                          Explanation
                        </p>
                        <p className="mt-1 text-sm">{finding.explanation}</p>
                      </div>
                    )}

                    {finding.evidence && (
                      <div className="mt-3 rounded-lg bg-muted/50 p-3">
                        <p className="text-xs font-semibold text-muted-foreground uppercase">
                          Evidence
                        </p>
                        <p className="mt-1 text-sm break-all">
                          {finding.evidence}
                        </p>
                      </div>
                    )}

                    {finding.recommendation && (
                      <p className="mt-3 text-sm">
                        <span className="font-semibold">Recommendation: </span>
                        {finding.recommendation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                No specific threat indicators were returned. This does not
                guarantee that the destination is safe.
              </p>
            )}
          </div>

          {/* Recommendations */}
          <div>
            <h3 className="mb-3 font-semibold">Recommended actions</h3>

            {recommendations.length > 0 ? (
              <ul className="space-y-2">
                {recommendations.map((action, index) => (
                  <li
                    key={index}
                    className="flex gap-3 rounded-lg border p-3 text-sm"
                  >
                    <CheckCircle2
                      size={17}
                      className="mt-0.5 shrink-0 text-green-500"
                    />
                    <span>{readable(action)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No additional recommendations were returned.
              </p>
            )}
          </div>

          {/* Limitations */}
          <div>
            <h3 className="mb-3 font-semibold">Analysis limitations</h3>

            {limitations.length > 0 ? (
              <ul className="space-y-2">
                {limitations.map((limitation, index) => (
                  <li
                    key={index}
                    className="rounded-lg border p-3 text-sm text-muted-foreground"
                  >
                    {readable(limitation)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No additional limitations were returned.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
            <p className="text-sm font-semibold">Security disclaimer</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {report.disclaimer ||
                "This report is an automated assessment, not a guarantee of safety. The destination website has not necessarily been opened or fully inspected. Verify the domain independently before entering passwords, payment details, or personal information."}
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row">
            <button
              type="button"
              onClick={resetScanner}
              className="flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium hover:bg-muted"
            >
              <RefreshCw size={16} />
              Scan another QR code
            </button>

            {report.extractedUrl && (
              <a
                href={report.extractedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium hover:bg-muted"
              >
                <ExternalLink size={16} />
                Open destination (at your own risk)
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
