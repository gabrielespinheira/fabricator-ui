import { runInNewContext } from "node:vm"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  DEFAULT_SITE_SETTINGS,
  DENSITY_OPTIONS,
  getSiteSettings,
  ICON_LIBRARIES,
  MOTION_SPEEDS,
  resolveStoredIconLibrary,
  resolveStoredRadius,
  ROLE_PRESETS,
  SITE_SETTINGS_SCRIPT,
  SITE_SETTINGS_STORAGE_KEY,
} from "@/lib/site-settings"
import {
  COLOR_ROLES,
  normalizeRoleColor,
  ROLE_DEFAULTS,
  roleMaxChroma,
  sameRoleColor,
} from "@/registry/fabricator/color-roles"
import { DENSITY_NAMES } from "@/registry/fabricator/density"
import { MOTION_SPEED_NAMES } from "@/registry/fabricator/motion"
import { RADIUS_SIZES } from "@/registry/fabricator/radius"

function fakeStorage(stored: unknown) {
  return {
    getItem: (key: string) =>
      key === SITE_SETTINGS_STORAGE_KEY ? JSON.stringify(stored) : null,
  }
}

/** Runs the before-paint script and returns the radius it set on <html>. */
function runBeforePaintRadius(stored: unknown) {
  const dataset: Record<string, string> = {}
  runInNewContext(SITE_SETTINGS_SCRIPT, {
    localStorage: fakeStorage(stored),
    document: { documentElement: { dataset, style: { setProperty() {} } } },
  })
  return dataset.radius
}

/** Runs the before-paint script and returns the properties it set on <html>. */
function runBeforePaint(stored: unknown) {
  const properties: Record<string, string> = {}
  const documentElement = {
    dataset: {},
    style: {
      setProperty: (name: string, value: unknown) => {
        properties[name] = String(value)
      },
    },
  }
  runInNewContext(SITE_SETTINGS_SCRIPT, {
    localStorage: fakeStorage(stored),
    document: { documentElement },
  })
  return properties
}

describe("site settings", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it("applies stored colour roles before paint", () => {
    expect(
      runBeforePaint({
        colors: {
          primary: { hue: 260, chroma: 0.12 },
          destructive: { hue: 15, chroma: 0.1 },
        },
      })
    ).toEqual({
      "--primary-hue": "260",
      "--primary-chroma": "0.12",
      "--primary-lightness": "0.48",
      "--destructive-hue": "15",
      "--destructive-chroma": "0.1",
      "--destructive-lightness": "0.48",
    })
  })

  it("moves a stored old default to the new one, before paint and after", async () => {
    const stored = {
      colors: {
        info: { hue: 260, chroma: 0.18 },
        warning: { hue: 70, chroma: 0.1 },
      },
    }
    expect(runBeforePaint(stored)).toEqual({})
    vi.stubGlobal("window", {})
    vi.stubGlobal("localStorage", fakeStorage(stored))
    const { getSiteSettings: read } = await import("@/lib/site-settings")
    expect(read().colors).toEqual(ROLE_DEFAULTS)
  })

  it("skips invalid colours before paint", () => {
    expect(
      runBeforePaint({
        colors: {
          primary: { hue: "blue", chroma: 0.1 },
          info: { hue: 200, chroma: 4 },
          unknown: { hue: 10, chroma: 0.1 },
        },
      })
    ).toEqual({})
  })

  it("reads each role, clamped to its hue's maximum", async () => {
    vi.stubGlobal("window", {})
    vi.stubGlobal(
      "localStorage",
      fakeStorage({ colors: { primary: { hue: 190, chroma: 1 } } })
    )
    const { getSiteSettings: read } = await import("@/lib/site-settings")
    const { primary, ...others } = read().colors
    expect({ primary: ROLE_DEFAULTS.primary, ...others }).toEqual(ROLE_DEFAULTS)
    expect(primary.hue).toBe(190)
    expect(primary.chroma).toBeCloseTo(roleMaxChroma(190), 2)
  })

  it("offers presets each role can hold, its default among them", () => {
    for (const role of COLOR_ROLES) {
      const presets = ROLE_PRESETS[role]
      expect(
        presets.some(({ color }) => sameRoleColor(color, ROLE_DEFAULTS[role]))
      ).toBe(true)
      for (const { color } of presets) {
        expect(normalizeRoleColor(role, color)).toEqual(color)
      }
    }
  })

  it("uses the defaults while rendering on the server", () => {
    expect(getSiteSettings().colors).toEqual(ROLE_DEFAULTS)
  })
})

describe("motion setting", () => {
  it("offers the foundations' speeds, slowest first, then Off", () => {
    expect(MOTION_SPEEDS.map((speed) => speed.value)).toEqual([
      ...MOTION_SPEED_NAMES,
      "off",
    ])
  })

  it("sets the stored speed on <html> before paint", () => {
    const dataset: Record<string, string> = {}
    runInNewContext(SITE_SETTINGS_SCRIPT, {
      localStorage: fakeStorage({ motion: "smooth" }),
      document: { documentElement: { dataset, style: { setProperty() {} } } },
    })
    expect(dataset.motion).toBe("smooth")
  })
})

describe("density setting", () => {
  it("offers the foundations' densities, smallest first", () => {
    expect(DENSITY_OPTIONS.map((density) => density.value)).toEqual([
      ...DENSITY_NAMES,
    ])
  })

  it("sets a stored density on <html> before paint", () => {
    const dataset: Record<string, string> = {}
    runInNewContext(SITE_SETTINGS_SCRIPT, {
      localStorage: fakeStorage({ density: "spacious" }),
      document: { documentElement: { dataset, style: { setProperty() {} } } },
    })
    expect(dataset.density).toBe("spacious")
  })

  it("leaves <html> alone for the default or an unknown density", () => {
    for (const density of ["default", "huge"]) {
      const dataset: Record<string, string> = {}
      runInNewContext(SITE_SETTINGS_SCRIPT, {
        localStorage: fakeStorage({ density }),
        document: { documentElement: { dataset, style: { setProperty() {} } } },
      })
      expect(dataset).not.toHaveProperty("density")
    }
  })

  it("reads a stored density and drops an unknown one", async () => {
    vi.stubGlobal("window", {})
    vi.stubGlobal("localStorage", fakeStorage({ density: "compact" }))
    const first = await import("@/lib/site-settings")
    expect(first.getSiteSettings().density).toBe("compact")

    vi.resetModules()
    vi.stubGlobal("localStorage", fakeStorage({ density: "huge" }))
    const second = await import("@/lib/site-settings")
    expect(second.getSiteSettings().density).toBe("default")
    vi.unstubAllGlobals()
    vi.resetModules()
  })
})

describe("icon pack", () => {
  it("defaults to Fabricator, listed first", () => {
    expect(DEFAULT_SITE_SETTINGS.iconLibrary).toBe("fabricator")
    expect(ICON_LIBRARIES[0]?.value).toBe("fabricator")
    expect(ICON_LIBRARIES.map(({ value }) => value)).toContain("lucide")
  })

  it("moves a stored Lucide to the new default: it was the old default, and it draws the same icons", () => {
    expect(resolveStoredIconLibrary({ iconLibrary: "lucide" })).toBe(
      "fabricator"
    )
  })

  it("keeps a Lucide chosen since then", () => {
    expect(
      resolveStoredIconLibrary({ iconLibrary: "lucide", iconPackVersion: 2 })
    ).toBe("lucide")
  })

  it("keeps any other choice, and falls back on an unknown one", () => {
    expect(resolveStoredIconLibrary({ iconLibrary: "tabler" })).toBe("tabler")
    expect(resolveStoredIconLibrary({ iconLibrary: "nope" })).toBe("fabricator")
    expect(resolveStoredIconLibrary({})).toBe("fabricator")
  })
})

describe("radius", () => {
  it("defaults to Medium", () => {
    expect(DEFAULT_SITE_SETTINGS.radius).toBe("medium")
    expect(resolveStoredRadius({})).toBe("medium")
    expect(resolveStoredRadius({ radius: "star" })).toBe("medium")
  })

  it("moves a stored shape to the size that replaced it", () => {
    expect(resolveStoredRadius({ radius: "rounded" })).toBe("medium")
    expect(resolveStoredRadius({ radius: "squircle" })).toBe("medium")
    expect(resolveStoredRadius({ radius: "pill" })).toBe("xlarge")
  })

  it("sets the same radius before paint, and nothing for the default", () => {
    for (const radius of [
      undefined,
      "star",
      "rounded",
      "squircle",
      "pill",
      ...RADIUS_SIZES,
    ]) {
      const resolved = resolveStoredRadius({ radius })
      expect(runBeforePaintRadius({ radius })).toBe(
        resolved === "medium" ? undefined : resolved
      )
    }
  })
})
