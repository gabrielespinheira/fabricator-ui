import { runInNewContext } from "node:vm"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { SiteSettings } from "@/lib/site-settings"
import { ROLE_DEFAULTS } from "@/registry/fabricator/color-roles"
import { DENSITY_NAMES } from "@/registry/fabricator/density"
import { ICON_STYLES } from "@/registry/fabricator/icon-style"
import { LOADER_NAMES } from "@/registry/fabricator/loader"
import {
  MOTION_OPTIONS,
  RADIUS_OPTIONS,
  ROLE_PRESETS,
  SURFACE_PRESETS,
} from "@/registry/fabricator/look-presets"
import { SPINNER_NAMES } from "@/registry/fabricator/spinner"
import { getThemeAttributes, getThemeStyle } from "@/registry/fabricator/theme"
import { TYPEFACES } from "@/registry/fabricator/typeface"

// The before-paint script can't import the theme functions, so it repeats
// them. For every setting the site offers, it must write what applyTheme
// writes after hydration, or the page changes once React starts.

/** The attributes and custom properties the script puts on <html>. */
function runScript(script: string, stored: string) {
  const dataset: Record<string, string> = {}
  const style: Record<string, string> = {}
  runInNewContext(script, {
    localStorage: { getItem: () => stored },
    document: {
      documentElement: {
        dataset,
        style: {
          setProperty: (name: string, value: unknown) => {
            style[name] = String(value)
          },
        },
      },
    },
  })
  const attributes = Object.fromEntries(
    Object.entries(dataset).map(([key, value]) => [
      `data-${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      value,
    ])
  )
  return { attributes, style }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe("the site's theme", () => {
  it("writes the same attributes and seeds before paint as after hydration", async () => {
    const storage = new Map<string, string>()
    vi.stubGlobal("window", {})
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    })
    const site = await import("@/lib/site-settings")
    const cases: Partial<SiteSettings>[] = [
      {},
      ...RADIUS_OPTIONS.map(({ value }) => ({ radius: value })),
      ...MOTION_OPTIONS.map(({ value }) => ({ motion: value })),
      ...DENSITY_NAMES.map((density) => ({ density })),
      ...LOADER_NAMES.map((loader) => ({ loader })),
      ...SPINNER_NAMES.map((spinner) => ({ spinner })),
      ...ICON_STYLES.map((iconStyle) => ({ iconStyle })),
      // Another pack has no styles, whichever was chosen before it.
      { iconLibrary: "tabler", iconStyle: "fill" },
      ...TYPEFACES.map((font) => ({ font })),
      ...SURFACE_PRESETS.map(({ tint }) => ({ surface: tint })),
      ...ROLE_PRESETS.primary.map(({ color }) => ({
        colors: { ...ROLE_DEFAULTS, primary: color },
      })),
      {
        colors: {
          ...ROLE_DEFAULTS,
          primary: { hue: 260, chroma: 0.2 },
          success: { hue: 150, chroma: 0.1, lightness: 0.7 },
        },
      },
      {
        radius: "xlarge",
        density: "compact",
        motion: "snappy",
        loader: "blueprint",
        font: "geist",
        surface: { hue: 250, chroma: 0.02 },
      },
    ]
    expect(cases.length).toBeGreaterThan(15)
    for (const patch of cases) {
      const settings = { ...site.DEFAULT_SITE_SETTINGS, ...patch }
      // What the settings menu stores, versions included.
      site.setSiteSettings(settings)
      const stored = storage.get(site.SITE_SETTINGS_STORAGE_KEY) ?? "{}"
      const theme = site.siteSettingsToTheme(site.getSiteSettings())
      expect(runScript(site.SITE_SETTINGS_SCRIPT, stored), stored).toEqual({
        attributes: getThemeAttributes(theme),
        style: getThemeStyle(theme),
      })
    }
  })
})
