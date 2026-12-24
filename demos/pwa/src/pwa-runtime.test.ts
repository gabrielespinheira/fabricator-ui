import { describe, expect, it } from "vitest"

import {
  detectDisplayMode,
  formatBytes,
  getInstallGuidance,
  isIosUserAgent,
  isServiceWorkerOriginEligible,
  resolveThemeColorHex,
} from "./pwa-runtime"

describe("PWA display mode detection", () => {
  it("treats iOS navigator.standalone and CSS standalone as standalone", () => {
    expect(detectDisplayMode({ navigatorStandalone: true })).toBe("standalone")
    expect(detectDisplayMode({ matchesStandalone: true })).toBe("standalone")
    expect(detectDisplayMode({ matchesMinimalUi: true })).toBe("minimal-ui")
    expect(detectDisplayMode({ matchesFullscreen: true })).toBe("fullscreen")
    expect(detectDisplayMode({})).toBe("browser")
  })
})

describe("iOS detection and install guidance", () => {
  it("recognizes iPhone, iPad, and iPadOS desktop-mode user agents", () => {
    expect(
      isIosUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15"
      )
    ).toBe(true)
    expect(
      isIosUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
        5
      )
    ).toBe(true)
    expect(
      isIosUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
        0
      )
    ).toBe(false)
  })

  it("shows installed status in standalone and iOS instructions in Safari", () => {
    expect(
      getInstallGuidance({
        displayMode: "standalone",
        isIos: true,
        hasInstallPrompt: false,
      }).status
    ).toBe("installed")

    expect(
      getInstallGuidance({
        displayMode: "browser",
        isIos: true,
        hasInstallPrompt: false,
      }).status
    ).toBe("ios-manual")

    expect(
      getInstallGuidance({
        displayMode: "browser",
        isIos: false,
        hasInstallPrompt: true,
      }).status
    ).toBe("prompt")
  })
})

describe("service worker origin rules and formatting", () => {
  it("allows HTTPS and loopback hosts only", () => {
    expect(isServiceWorkerOriginEligible("https:", "example.com")).toBe(true)
    expect(isServiceWorkerOriginEligible("http:", "localhost")).toBe(true)
    expect(isServiceWorkerOriginEligible("http:", "127.0.0.1")).toBe(true)
    expect(isServiceWorkerOriginEligible("http:", "192.168.1.10")).toBe(false)
  })

  it("formats storage sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B")
    expect(formatBytes(512)).toBe("512 B")
    expect(formatBytes(2048)).toBe("2.0 KB")
    expect(formatBytes(1_572_864)).toBe("1.5 MB")
  })

  it("picks light and dark theme colors for the status bar", () => {
    expect(resolveThemeColorHex(false, "neutral")).toBe("#fafafa")
    expect(resolveThemeColorHex(true, "neutral")).toBe("#171717")
    expect(resolveThemeColorHex(true, "slate")).toBe("#151721")
  })
})
