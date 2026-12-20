export type PwaDisplayMode =
  | "standalone"
  | "minimal-ui"
  | "fullscreen"
  | "browser"

export type ServiceWorkerState =
  | "unsupported"
  | "insecure"
  | "registering"
  | "active"
  | "waiting"
  | "installing"
  | "error"

export type SafeAreaInsets = {
  top: number
  right: number
  bottom: number
  left: number
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}

export function detectDisplayMode({
  navigatorStandalone = false,
  matchesStandalone = false,
  matchesMinimalUi = false,
  matchesFullscreen = false,
}: {
  navigatorStandalone?: boolean
  matchesStandalone?: boolean
  matchesMinimalUi?: boolean
  matchesFullscreen?: boolean
}): PwaDisplayMode {
  if (navigatorStandalone || matchesStandalone) return "standalone"
  if (matchesFullscreen) return "fullscreen"
  if (matchesMinimalUi) return "minimal-ui"
  return "browser"
}

export function readDisplayMode(): PwaDisplayMode {
  if (typeof window === "undefined") return "browser"
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return detectDisplayMode({
    navigatorStandalone: nav.standalone === true,
    matchesStandalone: window.matchMedia("(display-mode: standalone)").matches,
    matchesMinimalUi: window.matchMedia("(display-mode: minimal-ui)").matches,
    matchesFullscreen: window.matchMedia("(display-mode: fullscreen)").matches,
  })
}

export function isIosUserAgent(userAgent: string, maxTouchPoints = 0) {
  const iosDevice = /iPhone|iPad|iPod/i.test(userAgent)
  const ipadDesktopMode = /Macintosh/i.test(userAgent) && maxTouchPoints > 1
  return iosDevice || ipadDesktopMode
}

export function getInstallGuidance({
  displayMode,
  isIos,
  hasInstallPrompt,
}: {
  displayMode: PwaDisplayMode
  isIos: boolean
  hasInstallPrompt: boolean
}) {
  if (displayMode !== "browser") {
    return {
      status: "installed" as const,
      title: "Running as an installed PWA",
      description:
        "Launched from the Home Screen or desktop dock without browser chrome.",
    }
  }
  if (hasInstallPrompt) {
    return {
      status: "prompt" as const,
      title: "Ready to install",
      description:
        "Use the install action below to add Fabricator UI as a standalone app.",
    }
  }
  if (isIos) {
    return {
      status: "ios-manual" as const,
      title: "Add to iOS Home Screen",
      description:
        "Tap the Share button in Safari, choose Add to Home Screen, then launch Fabricator from the Home Screen icon.",
    }
  }
  return {
    status: "manual" as const,
    title: "Install from your browser menu",
    description:
      "Open the browser menu and choose Install App or Add to Home Screen to test standalone mode.",
  }
}

export function isServiceWorkerOriginEligible(
  protocol: string,
  hostname: string
) {
  if (protocol === "https:") return true
  return (
    protocol === "http:" &&
    (hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".localhost"))
  )
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB"]
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return unit === 0
    ? `${Math.round(value)} B`
    : `${value.toFixed(1)} ${units[unit]}`
}

export function resolveThemeColorHex(isDark: boolean, surface?: string) {
  if (isDark) {
    if (surface === "slate") return "#151721"
    if (surface === "stone") return "#1c1611"
    return "#171717"
  }
  if (surface === "slate") return "#f3f5fa"
  if (surface === "stone") return "#f9f6f2"
  return "#fafafa"
}

export function readSafeAreaInsets(): SafeAreaInsets {
  if (typeof window === "undefined") {
    return { top: 0, right: 0, bottom: 0, left: 0 }
  }
  const probe = document.createElement("div")
  probe.style.cssText =
    "position:fixed;inset:0;padding-top:env(safe-area-inset-top,0px);padding-right:env(safe-area-inset-right,0px);padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px);visibility:hidden;pointer-events:none;"
  document.body.appendChild(probe)
  const styles = window.getComputedStyle(probe)
  const parse = (value: string) => Math.round(Number.parseFloat(value) || 0)
  const insets = {
    top: parse(styles.paddingTop),
    right: parse(styles.paddingRight),
    bottom: parse(styles.paddingBottom),
    left: parse(styles.paddingLeft),
  }
  probe.remove()
  return insets
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null
const installPromptListeners = new Set<() => void>()

export function initInstallPromptCapture() {
  if (typeof window === "undefined") return () => {}
  const onBeforeInstallPrompt = (event: Event) => {
    event.preventDefault()
    deferredInstallPrompt = event as BeforeInstallPromptEvent
    for (const listener of installPromptListeners) listener()
  }
  const onAppInstalled = () => {
    deferredInstallPrompt = null
    for (const listener of installPromptListeners) listener()
  }
  window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt)
  window.addEventListener("appinstalled", onAppInstalled)
  return () => {
    window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt)
    window.removeEventListener("appinstalled", onAppInstalled)
  }
}

export function getInstallPrompt() {
  return deferredInstallPrompt
}

export function subscribeInstallPrompt(listener: () => void) {
  installPromptListeners.add(listener)
  return () => {
    installPromptListeners.delete(listener)
  }
}

export async function triggerInstallPrompt() {
  const prompt = deferredInstallPrompt
  if (!prompt) return null
  await prompt.prompt()
  const choice = await prompt.userChoice
  deferredInstallPrompt = null
  for (const listener of installPromptListeners) listener()
  return choice.outcome
}

export async function registerPwaServiceWorker(): Promise<{
  state: ServiceWorkerState
  registration: ServiceWorkerRegistration | null
  error?: string
}> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return { state: "unsupported", registration: null }
  }
  if (
    !isServiceWorkerOriginEligible(
      window.location.protocol,
      window.location.hostname
    )
  ) {
    return { state: "insecure", registration: null }
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    })
    const state: ServiceWorkerState = registration.active
      ? "active"
      : registration.waiting
        ? "waiting"
        : registration.installing
          ? "installing"
          : "active"
    return { state, registration }
  } catch (failure: unknown) {
    return {
      state: "error",
      registration: null,
      error:
        failure instanceof Error
          ? failure.message
          : "Service worker registration failed.",
    }
  }
}

export async function readCacheStats() {
  if (typeof window === "undefined" || !("caches" in window)) {
    return { cacheCount: 0, entryCount: 0 }
  }
  const keys = (await caches.keys()).filter((key) =>
    key.startsWith("fabricator-pwa-")
  )
  let entryCount = 0
  for (const key of keys) {
    const cache = await caches.open(key)
    const requests = await cache.keys()
    entryCount += requests.length
  }
  return { cacheCount: keys.length, entryCount }
}

export async function clearPwaCaches() {
  if (typeof window === "undefined" || !("caches" in window)) return 0
  const keys = (await caches.keys()).filter((key) =>
    key.startsWith("fabricator-pwa-")
  )
  await Promise.all(keys.map((key) => caches.delete(key)))
  return keys.length
}

function readSurfaceSetting() {
  try {
    const raw = window.localStorage.getItem("fabricator.demo.settings")
    if (!raw) return "neutral"
    const parsed = JSON.parse(raw) as { surface?: string }
    return parsed.surface ?? "neutral"
  } catch {
    return "neutral"
  }
}

export function startThemeColorSync() {
  if (typeof window === "undefined") return () => {}
  const apply = () => {
    const root = document.documentElement
    const isDark = root.classList.contains("dark")
    const color = resolveThemeColorHex(isDark, readSurfaceSetting())
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    )
    if (!meta) {
      meta = document.createElement("meta")
      meta.name = "theme-color"
      document.head.appendChild(meta)
    }
    meta.content = color
  }
  apply()
  const observer = new MutationObserver(apply)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  })
  window.addEventListener("storage", apply)
  return () => {
    observer.disconnect()
    window.removeEventListener("storage", apply)
  }
}
