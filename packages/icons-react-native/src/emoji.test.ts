import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("react-native", () => ({ useColorScheme: () => "light" }))
vi.mock("react-native-svg", () => ({
  // Kept as data: react-dom would drop the names only a native view reads.
  Svg: ({
    accessible,
    accessibilityLabel,
    accessibilityRole,
    children,
    ...props
  }: Record<string, unknown>) =>
    createElement(
      "svg",
      {
        ...props,
        "data-accessible": accessible,
        "data-label": accessibilityLabel,
        "data-role": accessibilityRole,
      },
      children as never
    ),
  G: "g",
  Path: "path",
  Circle: "circle",
  Ellipse: "ellipse",
  Rect: "rect",
  Line: "line",
  Polyline: "polyline",
  Polygon: "polygon",
}))

const { RollingOnTheFloorLaughingEmoji, ThumbsUpEmoji } =
  await import("./emoji")
const { IconProvider } = await import("./context")

describe("native emoji", () => {
  it("draws grouped shapes at the provider's size", () => {
    const svg = renderToStaticMarkup(
      createElement(
        IconProvider,
        { size: 16 },
        createElement(RollingOnTheFloorLaughingEmoji)
      )
    )
    expect(svg).toContain('width="16"')
    expect(svg).toMatch(/<g transform="matrix\([^"]+\)"><path /)
  })

  it("reads as its Unicode name until it is labelled or hidden", () => {
    const render = (props: object) =>
      renderToStaticMarkup(createElement(ThumbsUpEmoji, props))
    expect(render({})).toContain(
      'data-accessible="true" data-label="thumbs up" data-role="image"'
    )
    expect(render({ "aria-label": "Liked" })).toContain('data-label="Liked"')
    expect(render({ "aria-hidden": true })).not.toContain("data-label")
  })
})
