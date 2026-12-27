// The theme's icon style: which of Fabricator Icons' drawings an icon from
// `@fabricator-ui/icons/themed` shows. The other icon libraries have no such
// setting, so a project on one of them leaves it at the default.
//
// All the drawings are in each icon's markup, in three layers, and these
// variables show some of them (packages/icons/src/create-themed-icon.ts).
// Append names: React Native stores a style by its index.

export const ICON_STYLES = ["outline", "fill", "duotone"] as const

export type IconStyle = (typeof ICON_STYLES)[number]

export const DEFAULT_ICON_STYLE: IconStyle = "outline"

export function isIconStyle(value: unknown): value is IconStyle {
  return ICON_STYLES.some((style) => style === value)
}

/** What each style shows: the lines, the tone under them, the solid drawing. */
const LAYERS: Record<
  IconStyle,
  [line: boolean, tone: boolean, solid: boolean]
> = {
  outline: [true, false, false],
  fill: [false, false, true],
  duotone: [true, true, false],
}

/** Every layer's variable for a style, without the `--`. */
export function getIconStyleVars(style: IconStyle) {
  const [line, tone, solid] = LAYERS[style].map((isShown) =>
    isShown ? "inline" : "none"
  ) as [string, string, string]
  return { "icon-line": line, "icon-tone": tone, "icon-solid": solid }
}

/**
 * `data-icon-style="<style>"` on <html> or any element sets the style of the
 * icons inside it. Each rule sets every variable, so regions nest.
 */
export const ICON_STYLE_SWITCH_CSS = Object.fromEntries(
  ICON_STYLES.map((style) => [
    `:root[data-icon-style="${style}"], [data-icon-style="${style}"]`,
    Object.fromEntries(
      Object.entries(getIconStyleVars(style)).map(([name, value]) => [
        `--${name}`,
        value,
      ])
    ),
  ])
)
