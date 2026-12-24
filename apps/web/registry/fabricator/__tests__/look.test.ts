import { describe, expect, it } from "vitest"

import {
  COLOR_ROLES,
  type ColorRole,
  ROLE_DEFAULTS,
  ROLE_PALETTE_LINKS,
  type RoleColor,
  roleMaxChroma,
} from "@/registry/fabricator/color-roles"
import { DENSITIES, toDensityVars } from "@/registry/fabricator/density"
import { SURFACE_PALETTE_LINKS } from "@/registry/fabricator/foundations"
import { LOADERS } from "@/registry/fabricator/loader"
import {
  DEFAULT_LOOK,
  type FabricatorLook,
  lookCssVars,
  lookToSearchParams,
  parseLook,
} from "@/registry/fabricator/look"
import { ROLE_PRESETS } from "@/registry/fabricator/look-presets"
import { MOTION_SPEEDS, toMotionVars } from "@/registry/fabricator/motion"
import { SQUIRCLE_CORNER_SCALE } from "@/registry/fabricator/radius"

/** The look the compiled styles draw: Rounded, where a project's default is Squircle. */
const COMPILED_LOOK: FabricatorLook = { ...DEFAULT_LOOK, radius: "rounded" }

const CUSTOM_LOOK: FabricatorLook = {
  surface: { hue: 145, chroma: 0.022 },
  colors: {
    ...ROLE_DEFAULTS,
    primary: { hue: 260, chroma: 0.15 },
    success: { hue: 165, chroma: 0.09 },
  },
  radius: "pill",
  motion: "snappy",
  density: "spacious",
  loader: "blueprint",
  font: "geist",
  fontHeading: "noto-sans",
}

/** CUSTOM_LOOK with only preset colours, which text holds exactly. */
const PRESET_LOOK: FabricatorLook = {
  ...CUSTOM_LOOK,
  colors: {
    ...ROLE_DEFAULTS,
    primary: ROLE_PRESETS.primary.find(({ value }) => value === "violet")!
      .color,
    info: ROLE_PRESETS.info.find(({ value }) => value === "sky")!.color,
  },
}

function readColor(query: string) {
  const result = parseLook(new URLSearchParams(query))
  if (!result.success) throw new Error(result.error)
  const [key] = [...new URLSearchParams(query).keys()]
  return key === "surface"
    ? result.look.surface
    : result.look.colors[key as ColorRole]
}

/** The OKLab distance between two colours at the hex lightness. */
function distance(a: RoleColor, b: RoleColor) {
  const toAb = ({ hue, chroma }: RoleColor) => [
    chroma * Math.cos((hue * Math.PI) / 180),
    chroma * Math.sin((hue * Math.PI) / 180),
  ]
  const [a1, b1] = toAb(a)
  const [a2, b2] = toAb(b)
  return Math.hypot(a1 - a2, b1 - b2)
}

describe("lookToSearchParams", () => {
  it("writes nothing for the default look", () => {
    expect(lookToSearchParams(DEFAULT_LOOK).toString()).toBe("")
  })

  it("writes Rounded, since Squircle is the default", () => {
    expect(lookToSearchParams(COMPILED_LOOK).toString()).toBe("shape=rounded")
    expect(
      parseLook(new URLSearchParams("")).success && DEFAULT_LOOK.radius
    ).toBe("squircle")
  })

  it("writes only what differs from the defaults: presets by name, other colours as hex", () => {
    expect(Object.fromEntries(lookToSearchParams(CUSTOM_LOOK))).toEqual({
      surface: "sage",
      primary: "#2559b0",
      success: "#1c6d51",
      shape: "pill",
      motion: "snappy",
      density: "spacious",
      loader: "blueprint",
      font: "geist",
      fontHeading: "noto-sans",
    })
  })

  it("keeps a look of presets unencoded, so the URL stays readable", () => {
    expect(lookToSearchParams(PRESET_LOOK).toString()).not.toMatch(/%/)
  })
})

describe("parseLook", () => {
  it("reads the default look from no params", () => {
    expect(parseLook(new URLSearchParams())).toEqual({
      success: true,
      look: DEFAULT_LOOK,
    })
  })

  it("reads back what lookToSearchParams writes", () => {
    expect(parseLook(lookToSearchParams(PRESET_LOOK))).toEqual({
      success: true,
      look: PRESET_LOOK,
    })
  })

  it("reads a written hex back within a step no one can see", () => {
    for (const key of ["surface", ...COLOR_ROLES] as const) {
      const max = key === "surface" ? 0.04 : roleMaxChroma(0)
      for (let hue = 0; hue < 360; hue += 15) {
        for (const share of [0.25, 0.6, 1]) {
          const color = readColor(`${key}=${hue}_${(max * share).toFixed(4)}`)
          const look = { ...DEFAULT_LOOK, colors: { ...DEFAULT_LOOK.colors } }
          if (key === "surface") look.surface = color
          else look.colors[key] = color
          const text = lookToSearchParams(look).toString()
          // OKLab's just noticeable difference is about 0.02.
          expect(distance(readColor(text), color)).toBeLessThan(0.006)
        }
      }
    }
  })

  it("reads names in any case, for the role they belong to", () => {
    expect(readColor("primary=Violet")).toEqual(
      ROLE_PRESETS.primary.find(({ value }) => value === "violet")!.color
    )
    expect(readColor("surface=slate")).toEqual({ hue: 260, chroma: 0.02 })
    expect(readColor("info=sky")).toEqual(
      ROLE_PRESETS.info.find(({ value }) => value === "sky")!.color
    )
  })

  it("reads hex and oklch() for their hue and strength", () => {
    const violet = readColor("primary=%237c3aed")
    expect(violet.hue).toBeCloseTo(293, 0)
    expect(readColor("primary=7c3aed")).toEqual(violet)
    expect(readColor("primary=oklch(55%25 0.2 293)")).toEqual({
      hue: 293,
      chroma: 0.2,
    })
    expect(readColor("primary=oklch(0.7 50%25 120deg)")).toEqual({
      hue: 120,
      chroma: Math.min(0.2, roleMaxChroma(120)),
    })
    expect(readColor("primary=%23fff")).toEqual({ hue: 0, chroma: 0 })
  })

  it("leans the surface towards a vivid colour as far as it goes", () => {
    expect(readColor("surface=%233b82f6").chroma).toBe(0.04)
    expect(readColor("surface=%23e2e8f0").chroma).toBeLessThan(0.02)
  })

  it("ignores params it doesn't own", () => {
    const params = new URLSearchParams("base=radix&radius=large&shape=pill")
    expect(parseLook(params)).toEqual({
      success: true,
      look: { ...DEFAULT_LOOK, radius: "pill" },
    })
  })

  it("keeps a status colour in its family", () => {
    const result = parseLook(new URLSearchParams("destructive=150_0.19"))
    expect(result.success && result.look.colors.destructive.hue).toBe(50)
  })

  it("caps the surface strength", () => {
    const result = parseLook(new URLSearchParams("surface=145_0.5"))
    expect(result.success && result.look.surface).toEqual({
      hue: 145,
      chroma: 0.04,
    })
  })

  it("starts from a base look when given one", () => {
    const result = parseLook(
      new URLSearchParams("density=compact"),
      CUSTOM_LOOK
    )
    expect(result).toEqual({
      success: true,
      look: { ...CUSTOM_LOOK, density: "compact" },
    })
  })

  it("names the choices when a colour is unknown", () => {
    const result = parseLook(new URLSearchParams("info=violet"))
    expect(!result.success && result.error).toBe(
      'Invalid "info": violet. Use sky, blue, indigo, or a hex like #7c3aed.'
    )
  })

  it.each([
    ["surface=violet", "surface"],
    ["primary=260", "primary"],
    ["primary=blue_0.2", "primary"],
    ["primary=fff", "primary"],
    ["shape=square", "shape"],
    ["motion=fast", "motion"],
    ["density=comfortable", "density"],
    ["loader=spinner", "loader"],
  ])("rejects %s", (query, param) => {
    const result = parseLook(new URLSearchParams(query))
    expect(result.success).toBe(false)
    expect(!result.success && result.error).toContain(`"${param}"`)
  })
})

describe("lookCssVars", () => {
  it("adds nothing for the compiled styles' look", () => {
    expect(lookCssVars(COMPILED_LOOK)).toEqual({
      theme: {},
      light: {},
      dark: {},
      css: {},
    })
  })

  it("starts a project on Squircle", () => {
    expect(DEFAULT_LOOK.radius).toBe("squircle")
    expect(lookCssVars(DEFAULT_LOOK).light).toEqual(
      lookCssVars({ ...COMPILED_LOOK, radius: "squircle" }).light
    )
  })

  it("tints the surfaces and links the theme tokens to them", () => {
    const { light, dark } = lookCssVars({
      ...COMPILED_LOOK,
      surface: { hue: 145, chroma: 0.022 },
    })
    expect(light).toEqual({
      "surface-hue": "145",
      "surface-chroma": "0.022",
      ...SURFACE_PALETTE_LINKS.light,
    })
    expect(dark).toEqual(SURFACE_PALETTE_LINKS.dark)
  })

  it("sets the colour roles and links the theme tokens to them", () => {
    const { light, dark } = lookCssVars({
      ...COMPILED_LOOK,
      colors: { ...ROLE_DEFAULTS, primary: { hue: 260, chroma: 0.2 } },
    })
    expect(light).toMatchObject({
      "primary-hue": "260",
      "primary-chroma": "0.2",
      ...ROLE_PALETTE_LINKS.light,
    })
    expect(light).not.toHaveProperty("success-hue")
    expect(dark).toEqual(ROLE_PALETTE_LINKS.dark)
  })

  it("sets a status colour without relinking the theme tokens", () => {
    const { light, dark } = lookCssVars({
      ...COMPILED_LOOK,
      colors: { ...ROLE_DEFAULTS, success: { hue: 165, chroma: 0.09 } },
    })
    expect(light).toEqual({ "success-hue": "165", "success-chroma": "0.09" })
    expect(dark).toEqual({})
  })

  it("rounds the corners into pills", () => {
    expect(lookCssVars({ ...COMPILED_LOOK, radius: "pill" }).light).toEqual({
      "radius-control-ratio": "0.5",
      "radius-surface-ratio": "0.5",
      "radius-surface-base": "4px",
      "radius-panel-ratio": "0.5",
      "radius-panel-base": "8px",
      "radius-mark-base": "6px",
      "radius-card-base": "8px",
      radius: "0.75rem",
    })
  })

  it("draws squircles, scaled where the browser supports them", () => {
    expect(lookCssVars({ ...COMPILED_LOOK, radius: "squircle" }).light).toEqual(
      {
        "radius-control-ratio": "0.25",
        "radius-surface-base": "14px",
        "radius-panel-base": "20px",
        "radius-mark-base": "5px",
        "radius-card-base": "2px",
        "corner-shape": "superellipse(1.5)",
        "radius-squircle-scale": String(SQUIRCLE_CORNER_SCALE),
        radius: "0.625rem",
      }
    )
  })

  it("round-trips the squircle shape", () => {
    const look = { ...COMPILED_LOOK, radius: "squircle" as const }
    expect(lookToSearchParams(look).toString()).toBe("")
    expect(parseLook(lookToSearchParams(look))).toEqual({
      success: true,
      look,
    })
  })

  it("sets the density's tokens", () => {
    expect(lookCssVars({ ...COMPILED_LOOK, density: "compact" }).light).toEqual(
      toDensityVars(DENSITIES.compact)
    )
  })

  it("sets the loader's tokens", () => {
    expect(
      lookCssVars({ ...COMPILED_LOOK, loader: "blueprint" }).light
    ).toEqual(LOADERS.blueprint)
  })

  it("sets the motion speed's tokens", () => {
    expect(lookCssVars({ ...COMPILED_LOOK, motion: "snappy" }).light).toEqual(
      toMotionVars(MOTION_SPEEDS.snappy)
    )
  })

  it("installs Geist and Noto Sans as the font, with nothing extra", () => {
    for (const font of ["geist", "noto-sans"] as const) {
      expect(lookCssVars({ ...COMPILED_LOOK, font })).toEqual(
        lookCssVars(COMPILED_LOOK)
      )
    }
  })

  it("puts the Apple system font in front for SF Pro, untracked", () => {
    const vars = lookCssVars({ ...COMPILED_LOOK, font: "sf-pro" })
    expect(vars.light).toEqual({
      "font-ui": "-apple-system, BlinkMacSystemFont, var(--font-sans)",
      "font-tracking": "0",
    })
    expect(vars.theme).toEqual({ "--font-heading": "var(--font-ui)" })
    expect(vars.css).toEqual({
      "@layer base": { body: { "font-family": "var(--font-ui)" } },
    })
  })

  it("leaves another shadcn font to shadcn", () => {
    expect(parseLook(new URLSearchParams("font=figtree"))).toEqual({
      success: true,
      look: DEFAULT_LOOK,
    })
  })

  it("reads a heading face only when it differs from the text's", () => {
    const heading = (query: string) => {
      const result = parseLook(new URLSearchParams(query))
      return result.success ? result.look.fontHeading : null
    }
    expect(heading("font=geist&fontHeading=sf-pro")).toBe("sf-pro")
    expect(heading("font=geist&fontHeading=geist")).toBeUndefined()
    expect(heading("fontHeading=inherit")).toBeUndefined()
    expect(
      lookToSearchParams({ ...DEFAULT_LOOK, fontHeading: "inter" })
    ).toEqual(new URLSearchParams())
  })

  it("tracks each face of a pairing on its own", () => {
    // SF Pro headings over Inter text: only the headings drop their tracking.
    const headings = lookCssVars({ ...COMPILED_LOOK, fontHeading: "sf-pro" })
    expect(headings.theme).toEqual({ "--font-heading": "var(--font-ui)" })
    expect(headings.light).toEqual({
      "font-ui": "-apple-system, BlinkMacSystemFont, var(--font-sans)",
      "font-heading-tracking": "0",
    })
    expect(headings.css).toEqual({})
    // SF Pro text under Noto Sans headings: the headings keep theirs.
    const text = lookCssVars({
      ...COMPILED_LOOK,
      font: "sf-pro",
      fontHeading: "noto-sans",
    })
    expect(text.theme).toEqual({})
    expect(text.light).toMatchObject({
      "font-tracking": "0",
      "font-heading-tracking": "1",
    })
    // Two faces that need nothing add nothing.
    expect(
      lookCssVars({
        ...COMPILED_LOOK,
        font: "geist",
        fontHeading: "noto-sans",
      })
    ).toEqual(lookCssVars(COMPILED_LOOK))
  })

  it("stops motion", () => {
    expect(lookCssVars({ ...COMPILED_LOOK, motion: "off" }).light).toEqual({
      "motion-scale": "0",
    })
  })
})
