import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  DEFAULT_LOOK,
  type FabricatorLook,
  lookToSearchParams,
} from "@/registry/fabricator/look"
import {
  APP_SHELL_CARD_SHADOW_DARK,
  APP_SHELL_FRAME_BLACK,
  APP_SHELL_FRAME_MUTED_BLACK,
  getLookFromUrl,
  getNativeCssVariables,
  getNativeRuntimeVariables,
  getNativeScopeVariables,
  getNativeTheme,
  RADIUS_SCALE,
  resolveNativeColor,
} from "@/registry/fabricator/native-theme"
import { APP_SHELL_CONTENT_WIDTHS } from "@/registry/fabricator/shared/lib/app-shell-model"
import { defineTheme } from "@/registry/fabricator/theme"

// The website's computed values, measured in a browser on /app-shell.
describe("native palette literals", () => {
  it("resolves Tailwind percentage lightness and alpha like decimal OKLCH", () => {
    expect(resolveNativeColor("oklch(82.8% 0.189 84.429)")).toBe(
      resolveNativeColor("oklch(0.828 0.189 84.429)")
    )
    expect(resolveNativeColor("oklch(50% 0 0 / 25%)")).toBe(
      resolveNativeColor("oklch(0.5 0 0 / 0.25)")
    )
  })
})

describe("getNativeTheme at the default look", () => {
  it("matches the website in light mode", () => {
    const { colors } = getNativeTheme("light", DEFAULT_LOOK)
    expect(colors).toMatchObject({
      frame: "#e6e6e6",
      main: "#f3f3f3",
      panel: "#f3f3f3",
      popover: "#ffffff",
      foreground: "#171717",
      muted: "#4f4f4f",
      mutedOnFrame: "#434343",
      primary: "#171717",
      primaryForeground: "#ffffff",
      hover: "rgba(0, 0, 0, 0.04)",
      active: "rgba(0, 0, 0, 0.07)",
      border: "rgba(23, 23, 23, 0.12)",
    })
  })

  it("matches the website in dark mode", () => {
    const { colors } = getNativeTheme("dark", DEFAULT_LOOK)
    expect(colors).toMatchObject({
      frame: "#0d0d0d",
      main: "#171717",
      panel: "#171717",
      popover: "#232323",
      foreground: "#f5f5f5",
      muted: "#bcbcbc",
      mutedOnFrame: "#bcbcbc",
      primary: "#f5f5f5",
      primaryForeground: "#000000",
      hover: "rgba(255, 255, 255, 0.06)",
      active: "rgba(255, 255, 255, 0.1)",
      border: "rgba(245, 245, 245, 0.12)",
    })
  })

  it("derives the fills the components use", () => {
    const { colors } = getNativeTheme("dark", DEFAULT_LOOK)
    expect(colors.foregroundSoft).toBe("rgba(245, 245, 245, 0.8)")
    expect(colors.wash).toBe("rgba(255, 255, 255, 0.03)")
    expect(colors.tabTrack).toBe("rgba(245, 245, 245, 0.05)")
    expect(colors.segmentedTrack).toBe("rgba(245, 245, 245, 0.06)")
    expect(colors.segmentLabel).toBe("rgba(245, 245, 245, 0.7)")
    expect(colors.switchThumb).toBe("#ffffff")
    expect(colors.scrim).toBe("rgba(0, 0, 0, 0.8)")
    expect(getNativeTheme("light", DEFAULT_LOOK).colors.scrim).toBe(
      "rgba(0, 0, 0, 0.4)"
    )
    expect(colors.placeholder).toBe("rgba(29, 29, 29, 0.5)")
  })

  it("resolves shadows to values React Native can read", () => {
    const light = getNativeTheme("light", DEFAULT_LOOK).shadows
    const dark = getNativeTheme("dark", DEFAULT_LOOK).shadows
    expect(light.card).toBe(
      "0 0 0 1px rgba(0, 0, 0, 0.06), 0 1px 1px -0.5px rgba(0, 0, 0, 0.06)"
    )
    expect(dark.card).toBe("0 1px 2px rgba(0, 0, 0, 0.24)")
    expect(light.selection).toBe(light.card)
    expect(dark.selection).toBe(
      "inset 0 1px 0 0 rgba(255, 255, 255, 0.01), inset 0 0 0 1px rgba(255, 255, 255, 0.02), 0 1px 1px -0.5px rgba(0, 0, 0, 0.18)"
    )
    for (const shadow of [light.raised, dark.raised, light.page, dark.page]) {
      expect(shadow).not.toMatch(/var\(|oklch\(/)
    }
  })

  it("takes the radius scale, Medium's by default", () => {
    expect(getNativeTheme("light", DEFAULT_LOOK).radius).toMatchObject({
      sm: 6,
      md: 8,
      lg: 10,
      xl: 14,
    })
    expect(
      getNativeTheme("light", { ...DEFAULT_LOOK, radius: "small" }).radius
    ).toMatchObject({ lg: 4 })
  })

  it("takes the default density", () => {
    const theme = getNativeTheme("light", DEFAULT_LOOK)
    expect(theme.space[30]).toBe(30)
    expect(theme.text[13]).toBe(13)
    expect(theme.icon[16]).toBe(16)
    expect(theme.compact.space[36]).toBe(32)
    expect(theme.spacious.space[36]).toBe(44)
  })

  it("takes the default motion speed", () => {
    expect(getNativeTheme("light", DEFAULT_LOOK).motion).toEqual({
      sheetEnterMs: 400,
      sheetExitMs: 250,
      sheetEasing: [0.32, 0.72, 0, 1],
      moveMs: 250,
      moveEasing: [0.77, 0, 0.175, 1],
    })
  })
})

describe("getNativeTheme with a look", () => {
  const look = (change: Partial<FabricatorLook>): FabricatorLook => ({
    ...DEFAULT_LOOK,
    ...change,
  })

  // Measured on /app-shell with the surface at 220_0.035 and primary at 260_0.17.
  const tinted = look({
    surface: { hue: 220, chroma: 0.035 },
    colors: { ...DEFAULT_LOOK.colors, primary: { hue: 260, chroma: 0.17 } },
  })

  it("follows the surface tint in light mode", () => {
    expect(getNativeTheme("light", tinted).colors).toMatchObject({
      main: "#e9f6fb",
      panel: "#e9f6fb",
      popover: "#f0fbff",
      // Chrome rounds this one to #dce9ee, a step away in one channel.
      frame: "#dde9ee",
      muted: "#4f4f4f",
      mutedOnFrame: "#434343",
      foreground: "#171717",
      placeholder: "rgba(228, 240, 244, 0.5)",
    })
  })

  it("follows the surface tint in dark mode", () => {
    expect(getNativeTheme("dark", tinted).colors).toMatchObject({
      main: "#041a21",
      panel: "#041a21",
      popover: "#12262c",
      frame: "#021014",
      muted: "#bcbcbc",
      mutedOnFrame: "#bcbcbc",
      foreground: "#f5f5f5",
      placeholder: "rgba(11, 32, 39, 0.5)",
    })
  })

  it("follows the primary colour", () => {
    expect(getNativeTheme("light", tinted).colors).toMatchObject({
      primary: "#1957bb",
      primaryForeground: "#ffffff",
    })
    // A fill is its seed in both modes.
    expect(getNativeTheme("dark", tinted).colors).toMatchObject({
      primary: "#1957bb",
      primaryForeground: "#ffffff",
    })
  })

  it("follows the density", () => {
    const theme = getNativeTheme("light", look({ density: "spacious" }))
    expect(theme.space[30]).toBe(38)
    expect(theme.text[13]).toBe(15)
    expect(theme.icon[16]).toBe(18)
    expect(theme.compact.space[36]).toBe(32)
  })

  it("follows the radius", () => {
    expect(
      getNativeTheme("light", look({ radius: "xlarge" })).radius
    ).toMatchObject({ lg: 14, surface: 20, panel: 32 })
  })

  it("follows the motion speed, off included", () => {
    expect(
      getNativeTheme("light", look({ motion: "smooth" })).motion
    ).toMatchObject({ sheetEnterMs: 500, sheetExitMs: 320, moveMs: 360 })
    expect(
      getNativeTheme("light", look({ motion: "off" })).motion
    ).toMatchObject({ sheetEnterMs: 0, sheetExitMs: 0, moveMs: 0 })
  })
})

describe("getNativeScopeVariables", () => {
  const app = defineTheme({ primary: "violet" })

  it("sets only what the part draws differently, and no size", () => {
    expect(getNativeScopeVariables("light", app, app)).toEqual({})
    const brand = defineTheme({
      primary: "#e11d48",
      radius: "xlarge",
      density: "spacious",
    })
    const names = Object.keys(getNativeScopeVariables("light", brand, app))
    expect(names).toContain("--primary")
    expect(names).not.toContain("--foreground")
    expect(
      names.filter((name) => /^--(density|radius|type)-/.test(name))
    ).toEqual([])
  })

  it("sets back what the part around it changed", () => {
    const brand = defineTheme({ primary: "#e11d48" })
    const around = getNativeScopeVariables("light", brand, app)
    const inner = getNativeScopeVariables("dark", app, app, around)
    expect(Object.keys(inner).sort()).toEqual(Object.keys(around).sort())
    expect(inner["--primary"]).toBe(
      getNativeRuntimeVariables("dark", app)["--primary"]
    )
  })
})

describe("getLookFromUrl", () => {
  it("reads the website's look params", () => {
    expect(
      getLookFromUrl(
        "fabricator-ui://look?surface=220_0.035&radius=xlarge&motion=smooth&density=spacious"
      )
    ).toEqual({
      ...DEFAULT_LOOK,
      surface: { hue: 220, chroma: 0.035 },
      radius: "xlarge",
      motion: "smooth",
      density: "spacious",
    })
  })

  it("reads a link without params as the default look", () => {
    expect(getLookFromUrl("fabricator-ui://look")).toEqual(DEFAULT_LOOK)
  })

  it("round-trips lookToSearchParams", () => {
    const look: FabricatorLook = {
      ...DEFAULT_LOOK,
      surface: { hue: 145, chroma: 0.022 },
      density: "compact",
    }
    expect(
      getLookFromUrl(`fabricator-ui://look?${lookToSearchParams(look)}`)
    ).toEqual(look)
  })

  it("ignores other links and invalid looks", () => {
    expect(
      getLookFromUrl(
        "app.fabricator-ui.mobile://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
      )
    ).toBeNull()
    expect(getLookFromUrl("fabricator-ui://look?radius=star")).toBeNull()
  })
})

describe("the App Shell's tokens", () => {
  const styleMap = readFileSync(
    path.join(__dirname, "../../styles/fabricator/app-shell.css"),
    "utf8"
  )

  it("stay in step with the style map", () => {
    const percent = (share: number) => `black_${Math.round(share * 100)}%`
    expect(styleMap).toContain(
      `[--app-shell-frame-fill:color-mix(in_oklab,var(--surface-1),${percent(APP_SHELL_FRAME_BLACK.light)})]`
    )
    expect(styleMap).toContain(
      `dark:[--app-shell-frame-fill:color-mix(in_oklab,var(--surface-1),${percent(APP_SHELL_FRAME_BLACK.dark)})]`
    )
    expect(styleMap).toContain(
      `[--app-shell-frame-muted:color-mix(in_oklab,var(--muted-foreground),${percent(APP_SHELL_FRAME_MUTED_BLACK.light)})]`
    )
    expect(styleMap).toContain(
      `dark:[--app-shell-card-shadow:${APP_SHELL_CARD_SHADOW_DARK.replaceAll(" ", "_")}]`
    )
  })

  it("give the content the widths the model names", () => {
    for (const [size, width] of Object.entries(APP_SHELL_CONTENT_WIDTHS)) {
      expect(styleMap).toContain(
        `data-[content-size=${size}]:[--app-shell-content-width:${width / 16}rem]`
      )
    }
  })

  it("paint the frame once, at the shell's root", () => {
    // A second layer in the frame's colour shows its edge at the main card's
    // corners when a surface change reaches the two at different times.
    // app-shell-frame.browser.mjs looks at the pixels, and at a sidebar in the page.
    expect(styleMap).toContain(
      "[&>[data-slot=sidebar-wrapper]>[data-slot=sidebar]:not([data-peeking])_[data-slot=sidebar-inner]]:bg-transparent"
    )
    const sidebar = readFileSync(
      path.join(__dirname, "../../styles/fabricator/sidebar.css"),
      "utf8"
    )
    const inner = /\.cn-sidebar-inner \{([^}]*)\}/.exec(sidebar)?.[1]
    expect(inner).toContain("transition-[border-radius,box-shadow]")
  })

  it("paint the frame once on React Native too", () => {
    const native = (name: string) =>
      readFileSync(
        path.join(__dirname, `../../styles/native/${name}.css`),
        "utf8"
      )
    expect(native("app-shell").match(/bg-app-shell-frame/g)).toHaveLength(1)
    // The sidebar says when the frame is right under it. Alone, or inside the
    // page, it has its own surface.
    expect(native("sidebar")).toMatch(
      /\.cn-sidebar-inner \{[^}]*bg-sidebar[^}]*data-\[on-frame=true\]:bg-transparent/
    )
  })

  it("paint a translucent window's glass once, tinted with the surface", () => {
    // The root alone paints the glass; whatever an app paints with the frame's
    // colour turns see-through, so it never doubles it.
    expect(styleMap).toContain(
      "data-translucent:not-data-[size=phone]:[--app-shell-frame:transparent]"
    )
    expect(styleMap).toContain(
      "data-translucent:not-data-[size=phone]:bg-(--app-shell-glass)"
    )
    // See-through, with the chroma raised so the tint survives the blend.
    expect(styleMap).toContain(
      "[--app-shell-glass:oklch(from_var(--app-shell-frame-fill)_l_calc(c*2.2)_h/0.45)]"
    )
    expect(styleMap).toContain(
      "dark:[--app-shell-glass:oklch(from_var(--surface-1)_l_calc(c*2.2)_h/0.45)]"
    )
    // A theme variant writing the frame ties with the rule above on
    // specificity, wins on order, and paints over the glass.
    expect(styleMap).not.toMatch(/(dark|light):\[--app-shell-frame:/)
  })

  it("use the website's radius scale", () => {
    const globals = readFileSync(
      path.join(__dirname, "../../../app/globals.css"),
      "utf8"
    )
    for (const [name, scale] of Object.entries(RADIUS_SCALE)) {
      expect(globals).toContain(
        scale === 1
          ? `--radius-${name}: var(--radius);`
          : `--radius-${name}: calc(var(--radius) * ${scale});`
      )
    }
  })
})

it("shares the page theme-reveal timing with native and disables it with motion off", () => {
  expect(getNativeCssVariables("light", DEFAULT_LOOK)["--motion-theme"]).toBe(
    700
  )
  expect(
    getNativeCssVariables("dark", { ...DEFAULT_LOOK, motion: "off" })[
      "--motion-theme"
    ]
  ).toBe(0)
})
