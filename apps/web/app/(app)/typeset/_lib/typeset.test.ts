import { describe, expect, it } from "vitest"

import { withInstallFont } from "@/registry/fabricator-init"
import { fabricatorBlocks } from "@/registry/fabricator/blocks"
import { parseLook } from "@/registry/fabricator/look"

import {
  getAgentPrompt,
  getApplyCommand,
  getApplyUrl,
  getCreateCommand,
  getInstalledFonts,
  getPairingStyle,
  shufflePairing,
  TYPESET_EXAMPLES,
} from "./typeset"

const SITE = "https://example.com"

describe("getCreateCommand", () => {
  it("writes no look for Inter alone, the default", () => {
    expect(getCreateCommand({ heading: "inter", body: "inter" })).toBe(
      "npx fabcli@latest create my-app"
    )
  })

  it("writes the text font and a different heading font", () => {
    expect(getCreateCommand({ heading: "noto-sans", body: "geist" })).toBe(
      "npx fabcli@latest create my-app --font geist --font-heading noto-sans"
    )
    expect(getCreateCommand({ heading: "sf-pro", body: "inter" })).toBe(
      "npx fabcli@latest create my-app --font-heading sf-pro"
    )
  })
})

describe("getApplyCommand", () => {
  it("applies only the fonts through the init URL", () => {
    expect(getApplyCommand(SITE, { heading: "noto-sans", body: "inter" })).toBe(
      'npx fabcli@latest apply "https://example.com/init?font=inter&fontHeading=noto-sans&only=font" --only font'
    )
  })

  it("installs what the look reads back", () => {
    for (const pairing of [
      { heading: "sf-pro", body: "geist" },
      { heading: "noto-sans", body: "sf-pro" },
      { heading: "geist", body: "geist" },
    ] as const) {
      const params = new URL(getApplyUrl(SITE, pairing)).searchParams
      const result = parseLook(params)
      expect(result.success && result.look.font).toBe(pairing.body)
      expect(result.success && (result.look.fontHeading ?? pairing.body)).toBe(
        pairing.heading
      )
      const install = withInstallFont(params)
      expect(
        [install.get("font"), install.get("fontHeading")].filter(
          (font) => font && font !== "inherit"
        )
      ).toEqual(getInstalledFonts(pairing))
    }
  })
})

describe("getInstalledFonts", () => {
  it("installs Inter for SF Pro and nothing for an SF Pro heading", () => {
    expect(getInstalledFonts({ heading: "sf-pro", body: "sf-pro" })).toEqual([
      "inter",
    ])
    expect(getInstalledFonts({ heading: "sf-pro", body: "geist" })).toEqual([
      "geist",
    ])
    expect(getInstalledFonts({ heading: "noto-sans", body: "inter" })).toEqual([
      "inter",
      "noto-sans",
    ])
  })
})

describe("getPairingStyle", () => {
  it("fits each face, and tracks headings by their own face", () => {
    expect(getPairingStyle({ heading: "geist", body: "inter" })).toEqual({
      "--font-sans": "var(--font-inter)",
      "--font-heading": "var(--font-geist)",
      "--font-mono": "var(--font-geist-mono)",
      "--font-fit": "cap-height 0.7275",
      "--font-tracking": "1",
      "--font-heading-tracking": "2",
      fontSizeAdjust: "cap-height 0.7275",
    })
  })
})

describe("getAgentPrompt", () => {
  it("names the pairing and the command, and SF Pro's fallback only for SF Pro", () => {
    const prompt = getAgentPrompt(SITE, { heading: "noto-sans", body: "inter" })
    expect(prompt).toContain("Noto Sans for headings, Inter for text")
    expect(prompt).toContain(
      getApplyCommand(SITE, { heading: "noto-sans", body: "inter" })
    )
    expect(prompt).not.toContain("SF Pro")
    expect(
      getAgentPrompt(SITE, { heading: "sf-pro", body: "sf-pro" })
    ).toContain("fall back to Inter")
  })
})

describe("shufflePairing", () => {
  it("never deals the current pairing", () => {
    const current = { heading: "inter", body: "inter" } as const
    for (const random of [0, 0.25, 0.5, 0.999]) {
      expect(shufflePairing(current, () => random)).not.toEqual(current)
    }
  })
})

describe("TYPESET_EXAMPLES", () => {
  it("shows screens that are blocks", () => {
    const names = new Set(fabricatorBlocks.map(({ name }) => name))
    for (const example of TYPESET_EXAMPLES) {
      if (example.kind === "screen") expect(names.has(example.block)).toBe(true)
    }
  })
})
