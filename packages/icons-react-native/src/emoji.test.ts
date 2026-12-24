import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("react-native", () => ({
  useColorScheme: () => "light",
  Text: ({ allowFontScaling, style, ...props }: Record<string, unknown>) =>
    createElement("span", {
      ...props,
      "data-scales": allowFontScaling,
      "data-style": JSON.stringify(style),
    }),
}))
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

const { Emoji, RedHeartEmoji, RollingOnTheFloorLaughingEmoji, ThumbsUpEmoji } =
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

  it("draws a character as its named component does", () => {
    const render = renderToStaticMarkup
    const props = { size: 16, "aria-label": "Liked" }
    expect(render(createElement(Emoji, { emoji: "👍", ...props }))).toBe(
      render(createElement(ThumbsUpEmoji, props))
    )
    const heart = render(createElement(RedHeartEmoji))
    expect(render(createElement(Emoji, { emoji: "❤️" }))).toBe(heart)
    expect(render(createElement(Emoji, { emoji: "❤" }))).toBe(heart)
  })

  it("shows a character it has no drawing for in the same box", () => {
    const html = renderToStaticMarkup(
      createElement(
        IconProvider,
        { size: 20 },
        createElement(Emoji, { emoji: "👍🏽" })
      )
    )
    expect(html).toContain('aria-label="👍🏽"')
    expect(html).toContain("&quot;width&quot;:20,&quot;height&quot;:20")
    expect(html).toContain(">👍🏽</span>")
  })
})
