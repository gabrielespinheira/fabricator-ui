import { useEffect, useState, useSyncExternalStore } from "react"
import {
  DownloadIcon,
  RefreshCwIcon,
  Share2Icon,
  Trash2Icon,
} from "@fabricator-ui/icons"

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/styles/base-fabricator/ui/alert"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Textarea } from "@/styles/base-fabricator/ui/textarea"

import {
  clearPwaCaches,
  formatBytes,
  getInstallGuidance,
  getInstallPrompt,
  isIosUserAgent,
  type PwaDisplayMode,
  readCacheStats,
  readDisplayMode,
  readSafeAreaInsets,
  registerPwaServiceWorker,
  type SafeAreaInsets,
  type ServiceWorkerState,
  subscribeInstallPrompt,
  triggerInstallPrompt,
} from "./pwa-runtime"

const NOTE_STORAGE_KEY = "fabricator.pwa.note"

function readStoredNote() {
  try {
    return window.localStorage.getItem(NOTE_STORAGE_KEY) ?? ""
  } catch {
    return ""
  }
}

function PwaPage() {
  const [displayMode, setDisplayMode] = useState<PwaDisplayMode>(() =>
    readDisplayMode()
  )
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  )
  const [insets, setInsets] = useState<SafeAreaInsets>(() =>
    readSafeAreaInsets()
  )
  const [viewport, setViewport] = useState(() => ({
    width: typeof window === "undefined" ? 0 : window.innerWidth,
    height: typeof window === "undefined" ? 0 : window.innerHeight,
    visualHeight:
      typeof window === "undefined"
        ? 0
        : Math.round(window.visualViewport?.height ?? window.innerHeight),
    dpr: typeof window === "undefined" ? 1 : window.devicePixelRatio,
  }))
  const [swState, setSwState] = useState<ServiceWorkerState>("registering")
  const [swError, setSwError] = useState("")
  const [cacheStats, setCacheStats] = useState({ cacheCount: 0, entryCount: 0 })
  const [storageEstimate, setStorageEstimate] = useState<{
    usage: number
    quota: number
  } | null>(null)
  const [note, setNote] = useState(readStoredNote)
  const [statusMessage, setStatusMessage] = useState("")
  const installPrompt = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstallPrompt,
    () => null
  )

  const isIos =
    typeof navigator !== "undefined" &&
    isIosUserAgent(navigator.userAgent, navigator.maxTouchPoints)
  const guidance = getInstallGuidance({
    displayMode,
    isIos,
    hasInstallPrompt: installPrompt !== null,
  })

  const refreshDiagnostics = async () => {
    setDisplayMode(readDisplayMode())
    setInsets(readSafeAreaInsets())
    setViewport({
      width: window.innerWidth,
      height: window.innerHeight,
      visualHeight: Math.round(
        window.visualViewport?.height ?? window.innerHeight
      ),
      dpr: window.devicePixelRatio,
    })
    setCacheStats(await readCacheStats())
    if ("storage" in navigator && "estimate" in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate()
        setStorageEstimate({
          usage: estimate.usage ?? 0,
          quota: estimate.quota ?? 0,
        })
      } catch {
        setStorageEstimate(null)
      }
    }
  }

  useEffect(() => {
    let active = true
    void registerPwaServiceWorker().then((result) => {
      if (!active) return
      setSwState(result.state)
      if (result.error) setSwError(result.error)
      void refreshDiagnostics()
    })

    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    const onResize = () => {
      setDisplayMode(readDisplayMode())
      setInsets(readSafeAreaInsets())
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
        visualHeight: Math.round(
          window.visualViewport?.height ?? window.innerHeight
        ),
        dpr: window.devicePixelRatio,
      })
    }

    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    window.addEventListener("resize", onResize)
    window.visualViewport?.addEventListener("resize", onResize)
    return () => {
      active = false
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
      window.removeEventListener("resize", onResize)
      window.visualViewport?.removeEventListener("resize", onResize)
    }
  }, [])

  const capabilities = [
    {
      label: "Service Worker",
      value:
        swState === "active"
          ? "Active"
          : swState === "insecure"
            ? "Needs HTTPS or localhost"
            : swState,
      active: swState === "active",
    },
    {
      label: "Web Share API",
      value:
        typeof navigator !== "undefined" && "share" in navigator
          ? "Available"
          : "Unavailable",
      active: typeof navigator !== "undefined" && "share" in navigator,
    },
    {
      label: "Clipboard API",
      value:
        typeof navigator !== "undefined" && "clipboard" in navigator
          ? "Available"
          : "Unavailable",
      active: typeof navigator !== "undefined" && "clipboard" in navigator,
    },
    {
      label: "Notifications",
      value:
        typeof Notification !== "undefined"
          ? Notification.permission
          : "Unavailable",
      active:
        typeof Notification !== "undefined" &&
        Notification.permission === "granted",
    },
    {
      label: "App Badging",
      value:
        typeof navigator !== "undefined" && "setAppBadge" in navigator
          ? "Available"
          : "Unavailable",
      active: typeof navigator !== "undefined" && "setAppBadge" in navigator,
    },
    {
      label: "Screen Wake Lock",
      value:
        typeof navigator !== "undefined" && "wakeLock" in navigator
          ? "Available"
          : "Unavailable",
      active: typeof navigator !== "undefined" && "wakeLock" in navigator,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={displayMode === "standalone" ? "default" : "secondary"}>
          {displayMode === "standalone"
            ? "Standalone PWA"
            : `Mode: ${displayMode}`}
        </Badge>
        <Badge variant={isOnline ? "secondary" : "destructive"}>
          {isOnline ? "Online" : "Offline"}
        </Badge>
        <Badge variant="outline">
          {viewport.width} × {viewport.height} · {viewport.dpr}x
        </Badge>
      </div>

      <Alert>
        <AlertTitle>{guidance.title}</AlertTitle>
        <AlertDescription>
          <p>{guidance.description}</p>
          {guidance.status === "prompt" && (
            <Button
              size="sm"
              className="mt-3 w-fit"
              onClick={async () => {
                const outcome = await triggerInstallPrompt()
                if (outcome) {
                  setStatusMessage(`Install prompt ${outcome}.`)
                  void refreshDiagnostics()
                }
              }}
            >
              <DownloadIcon data-icon="inline-start" />
              Install app
            </Button>
          )}
        </AlertDescription>
      </Alert>

      {swError && (
        <Alert variant="destructive">
          <AlertTitle>Service worker error</AlertTitle>
          <AlertDescription>{swError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Viewport & safe areas</CardTitle>
            <CardDescription>
              Live geometry measured inside the standalone shell.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">
                  Top inset (status bar)
                </dt>
                <dd className="font-mono tabular-nums">{insets.top}px</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">
                  Bottom inset (home bar)
                </dt>
                <dd className="font-mono tabular-nums">{insets.bottom}px</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Side insets (L / R)</dt>
                <dd className="font-mono tabular-nums">
                  {insets.left}px / {insets.right}px
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Visual viewport</dt>
                <dd className="font-mono tabular-nums">
                  {viewport.width} × {viewport.visualHeight}px
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Offline cache & storage</CardTitle>
            <CardDescription>
              Precached shell assets managed by the demo service worker.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Worker state</dt>
                <dd>
                  <Badge
                    variant={swState === "active" ? "secondary" : "outline"}
                  >
                    {swState}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Cached entries</dt>
                <dd className="font-mono tabular-nums">
                  {cacheStats.entryCount} ({cacheStats.cacheCount}{" "}
                  {cacheStats.cacheCount === 1 ? "cache" : "caches"})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">Origin storage</dt>
                <dd className="font-mono tabular-nums">
                  {storageEstimate
                    ? `${formatBytes(storageEstimate.usage)} / ${formatBytes(storageEstimate.quota)}`
                    : "Unavailable"}
                </dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await refreshDiagnostics()
                setStatusMessage("Refreshed PWA diagnostics.")
              }}
            >
              <RefreshCwIcon data-icon="inline-start" />
              Refresh
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              Reload app
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const cleared = await clearPwaCaches()
                await refreshDiagnostics()
                setStatusMessage(
                  cleared > 0
                    ? `Cleared ${cleared} PWA cache${cleared === 1 ? "" : "s"}.`
                    : "No cached entries to clear."
                )
              }}
            >
              <Trash2Icon data-icon="inline-start" />
              Clear cache
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Persistent PWA storage</CardTitle>
          <CardDescription>
            Save a note locally, close the Home Screen app and reopen it to
            confirm state survives standalone relaunches.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="pwa-note">Saved note</FieldLabel>
              <Textarea
                id="pwa-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Write a note to verify Home Screen persistence…"
              />
              <FieldDescription>
                Stored in this PWA’s isolated origin storage on iOS.
              </FieldDescription>
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => {
                  try {
                    window.localStorage.setItem(NOTE_STORAGE_KEY, note)
                    setStatusMessage(
                      `Saved ${note.length} characters to origin storage.`
                    )
                  } catch {
                    setStatusMessage("Origin storage is blocked in this mode.")
                  }
                }}
              >
                Save note
              </Button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.share({
                        title: "Fabricator UI PWA",
                        text:
                          note.trim() ||
                          "Testing Fabricator UI as a standalone PWA.",
                        url: window.location.href,
                      })
                      setStatusMessage("Opened system share sheet.")
                    } catch {
                      setStatusMessage("Share dismissed.")
                    }
                  }}
                >
                  <Share2Icon data-icon="inline-start" />
                  Share
                </Button>
              )}
            </div>
            {statusMessage && (
              <p role="status" className="text-sm text-muted-foreground">
                {statusMessage}
              </p>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>System file & photo picker</CardTitle>
          <CardDescription>
            Verifies native iOS photo library, camera and Files sheets inside a
            standalone web app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Field>
            <FieldLabel htmlFor="pwa-file">Choose a file or photo</FieldLabel>
            <Input id="pwa-file" type="file" />
            <FieldDescription>Selection stays on this device.</FieldDescription>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Platform web capabilities</CardTitle>
          <CardDescription>
            Live feature availability reported by this browser and display mode.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm">
            {capabilities.map((capability) => (
              <div
                key={capability.label}
                className="flex items-center justify-between gap-4"
              >
                <dt>{capability.label}</dt>
                <dd>
                  <Badge variant={capability.active ? "secondary" : "outline"}>
                    {capability.value}
                  </Badge>
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}

export { PwaPage }
