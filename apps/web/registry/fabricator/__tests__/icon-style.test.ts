import { ICON_STYLE_VALUES } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import {
  getIconStyleVars,
  ICON_STYLE_SWITCH_CSS,
  ICON_STYLES,
} from "@/registry/fabricator/icon-style"
import {
  DEFAULT_LOOK,
  lookCssVars,
  parseLook,
} from "@/registry/fabricator/look"

describe("the icon style", () => {
  it("is the same list in the CLI", () => {
    expect([...ICON_STYLE_VALUES]).toEqual([...ICON_STYLES])
  })

  it("shows the lines, the lines on their tone, or the solid drawing", () => {
    expect(getIconStyleVars("outline")).toEqual({
      "icon-line": "inline",
      "icon-tone": "none",
      "icon-solid": "none",
    })
    expect(getIconStyleVars("fill")).toEqual({
      "icon-line": "none",
      "icon-tone": "none",
      "icon-solid": "inline",
    })
    expect(getIconStyleVars("duotone")).toEqual({
      "icon-line": "inline",
      "icon-tone": "inline",
      "icon-solid": "none",
    })
  })

  it("sets every variable in every region, so regions nest", () => {
    expect(Object.keys(ICON_STYLE_SWITCH_CSS)).toHaveLength(ICON_STYLES.length)
    for (const rule of Object.values(ICON_STYLE_SWITCH_CSS))
      expect(Object.keys(rule).sort()).toEqual([
        "--icon-line",
        "--icon-solid",
        "--icon-tone",
      ])
  })

  it("adds a project's variables only when it isn't the default", () => {
    expect(lookCssVars(DEFAULT_LOOK).light).not.toHaveProperty("icon-solid")
    const styled = parseLook(new URLSearchParams("iconStyle=fill"))
    expect(styled.success && lookCssVars(styled.look).light).toMatchObject(
      getIconStyleVars("fill")
    )
  })
})
