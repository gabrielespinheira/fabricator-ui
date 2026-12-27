import { createElement, type ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const scheme = vi.hoisted((): { current: "light" | "dark" } => ({
  current: "light",
}))

vi.mock("react-native", () => ({ useColorScheme: () => scheme.current }))
vi.mock("react-native-svg", () => ({
  Svg: "svg",
  Path: "path",
  Circle: "circle",
  Ellipse: "ellipse",
  Rect: "rect",
  Line: "line",
  Polyline: "polyline",
  Polygon: "polygon",
  Defs: "defs",
  LinearGradient: "linearGradient",
  RadialGradient: "radialGradient",
  Stop: "stop",
}))

const { FOREGROUND, IconProvider, resolveIconDefaults } =
  await import("./context")
const root = await import("./index")
const { HouseIcon } = root
const themed = await import("./themed")
const { HouseIcon: FillHouseIcon } = await import("./fill")
const { HouseIcon: DuotoneHouseIcon } = await import("./duotone")

const render = renderToStaticMarkup

beforeEach(() => {
  scheme.current = "light"
})

describe("resolved icon defaults", () => {
  it("follow the device scheme when nothing is set", () => {
    expect(resolveIconDefaults({}, "dark")).toEqual({
      colorScheme: "dark",
      foreground: FOREGROUND.dark,
    })
  })

  it("take the app's scheme over the device's", () => {
    expect(resolveIconDefaults({ colorScheme: "light" }, "dark")).toEqual({
      colorScheme: "light",
      foreground: FOREGROUND.light,
    })
  })

  it("draw in the default colour, and keep the other defaults", () => {
    expect(
      resolveIconDefaults(
        { color: "#2563eb", size: 20, strokeWidth: 1.5 },
        "dark"
      )
    ).toEqual({
      color: "#2563eb",
      size: 20,
      strokeWidth: 1.5,
      colorScheme: "dark",
      foreground: "#2563eb",
    })
  })

  it("drop an outer provider's colour when the inner one changes scheme only", () => {
    const outer = resolveIconDefaults({ colorScheme: "dark" }, "light")
    expect(
      resolveIconDefaults({ ...outer, colorScheme: "light" }, "light")
        .foreground
    ).toBe(FOREGROUND.light)
  })
})

describe("nested providers", () => {
  it("inherit what the inner one leaves out", () => {
    const markup = render(
      createElement(
        IconProvider,
        { size: 20, color: "#2563eb" },
        createElement(
          IconProvider,
          { color: "#dc2626" },
          createElement(HouseIcon)
        )
      )
    )
    expect(markup).toContain('width="20" height="20"')
    expect(markup).toContain('stroke="#dc2626"')
  })

  it("keep the outer scheme on a device in the other one", () => {
    const markup = render(
      createElement(
        IconProvider,
        { colorScheme: "dark" },
        createElement(IconProvider, { size: 16 }, createElement(HouseIcon))
      )
    )
    expect(markup).toContain(`stroke="${FOREGROUND.dark}"`)
  })

  it("follow the device again when the inner one passes no scheme on purpose", () => {
    const markup = render(
      createElement(
        IconProvider,
        { colorScheme: "dark", size: 20 },
        createElement(
          IconProvider,
          { colorScheme: undefined, size: undefined },
          createElement(HouseIcon)
        )
      )
    )
    expect(markup).toContain(`stroke="${FOREGROUND.light}"`)
    expect(markup).toContain('width="24" height="24"')
  })

  it("follow the device under a provider that sets no scheme", () => {
    scheme.current = "dark"
    const markup = render(
      createElement(IconProvider, { size: 16 }, createElement(HouseIcon))
    )
    expect(markup).toContain(`stroke="${FOREGROUND.dark}"`)
  })
})

describe("themed icons", () => {
  const under = (variant: "fill" | "duotone" | undefined, icon: ReactElement) =>
    render(createElement(IconProvider, { variant }, icon))

  it("have every export the root entry has", () => {
    expect(Object.keys(root).filter((name) => !(name in themed))).toEqual([])
  })

  it("draw the provider's style, an outline without one", () => {
    const icon = createElement(themed.HouseIcon)
    expect(render(icon)).toBe(render(createElement(HouseIcon)))
    expect(under("fill", icon)).toBe(render(createElement(FillHouseIcon)))
    expect(under("duotone", icon)).toBe(render(createElement(DuotoneHouseIcon)))
  })

  it("keep the style a prop or an inner provider picks", () => {
    expect(
      under("fill", createElement(themed.HouseIcon, { variant: "outline" }))
    ).toBe(render(createElement(HouseIcon)))
    // A control that sizes its icons leaves the theme's style alone.
    expect(
      under(
        "fill",
        createElement(
          IconProvider,
          { size: 24 },
          createElement(themed.HouseIcon)
        )
      )
    ).toBe(under("fill", createElement(themed.HouseIcon, { size: 24 })))
  })

  it("leave an icon imported in one style alone", () => {
    expect(under("fill", createElement(HouseIcon))).toBe(
      render(createElement(HouseIcon))
    )
  })
})
