import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { HouseIcon as DuotoneHouseIcon } from "./duotone"
import { HouseIcon as FillHouseIcon } from "./fill"
import * as root from "./index"
import * as themed from "./themed"

const render = renderToStaticMarkup
const { CheckIcon, HomeIcon, HouseIcon } = themed

describe("themed icons", () => {
  it("have every export the root entry has", () => {
    const missing = Object.keys(root).filter((name) => !(name in themed))
    expect(missing).toEqual([])
    expect(HomeIcon).toBe(HouseIcon)
  })

  it("carry every style, and are an outline until a theme says otherwise", () => {
    const markup = render(createElement(HouseIcon))
    expect(markup).toContain('style="display:var(--icon-line, inline)"')
    expect(markup).toContain("display:var(--icon-tone, none)")
    expect(markup).toContain('style="display:var(--icon-solid, none)"')
    expect(markup.match(/<svg/g)).toHaveLength(1)
  })

  it("are the plain drawing when a prop picks the style", () => {
    // A duotone's lines are the outline's, so all three match their own entry.
    expect(render(createElement(HouseIcon, { variant: "outline" }))).toBe(
      render(createElement(root.HouseIcon))
    )
    expect(render(createElement(HouseIcon, { variant: "fill" }))).toBe(
      render(createElement(FillHouseIcon))
    )
    expect(render(createElement(HouseIcon, { variant: "duotone" }))).toBe(
      render(createElement(DuotoneHouseIcon))
    )
  })

  it("stay one drawing when every style looks the same", () => {
    const outline = render(createElement(root.CheckIcon))
    expect(render(createElement(CheckIcon))).toBe(outline)
    expect(render(createElement(CheckIcon, { variant: "fill" }))).toBe(outline)
  })

  it("colour and size the solid drawing with the rest", () => {
    const markup = render(createElement(HouseIcon, { size: 16, color: "red" }))
    expect(markup).toContain('width="16"')
    expect(markup).toContain('fill="red" stroke="none"')
    expect(markup).not.toContain("currentColor")
  })

  it("keep each icon's cutouts apart", () => {
    const markup = render(
      createElement(
        "p",
        null,
        createElement(themed.CameraIcon),
        createElement(themed.CameraIcon)
      )
    )
    const ids = [...markup.matchAll(/<mask id="([^"]+)"/g)].map(([, id]) => id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(markup).toContain(`url(#${id})`)
  })
})
