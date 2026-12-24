import {
  FABRICATOR_PALETTE,
  FABRICATOR_TOKENS,
  PALETTE_LINKS,
} from "./foundation-tokens"

// Only the mode-dependent variables belong to this scope. In particular,
// keep the enclosing project's hues, motion speed, density and radius.
function getSurfaceTheme(mode: "light" | "dark") {
  const tokens = Object.entries(FABRICATOR_TOKENS[mode]).filter(
    ([key]) =>
      key === "shadow-color" ||
      (Object.hasOwn(FABRICATOR_TOKENS.dark, key) &&
        !key.endsWith("-hue") &&
        !key.endsWith("-chroma"))
  )
  const palette = {
    ...Object.fromEntries(tokens),
    ...FABRICATOR_PALETTE[mode],
    ...PALETTE_LINKS[mode],
  }
  return {
    ...Object.fromEntries(
      Object.entries(palette).map(([name, value]) => ["--" + name, value])
    ),
    "color-scheme": mode,
  }
}

/** A Surface with `invert`, and one turned back inside it. */
export const COMPOSITE_CSS: Record<string, Record<string, string>> = {
  ':root:not(.dark) [data-composite-theme="inverse"], :root.dark [data-composite-theme="normal"]':
    getSurfaceTheme("dark"),
  ':root.dark [data-composite-theme="inverse"], :root:not(.dark) [data-composite-theme="normal"]':
    getSurfaceTheme("light"),
}
