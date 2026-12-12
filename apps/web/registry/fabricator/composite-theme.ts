import type { CssObject } from "./css-object"
import {
  FABRICATOR_TOKENS,
  FABRICATOR_PALETTE,
  PALETTE_LINKS,
} from "./foundation-tokens"
import { RADIUS_ROLE_VARS, toShapeVars, type RadiusShape } from "./radius"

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

export const COMPOSITE_THEME: Record<string, Record<string, string>> = {
  ':root:not(.dark) [data-composite-theme="inverse"], :root.dark [data-composite-theme="normal"]':
    getSurfaceTheme("dark"),
  ':root.dark [data-composite-theme="inverse"], :root:not(.dark) [data-composite-theme="normal"]':
    getSurfaceTheme("light"),
}

// Resolve the same roles as the foundations at the primitive's own density.
// Scope them locally so installing Composite leaves the site's shape alone.
function getShapeScope(shape: RadiusShape) {
  const values = { ...toShapeVars(shape), ...RADIUS_ROLE_VARS }
  return {
    ...Object.fromEntries(
      Object.entries(values).map(([name, value]) => ["--" + name, value])
    ),
    "--radius-corner-scale": "1",
    "corner-shape": "var(--corner-shape)",
  }
}

const squircle = '[data-composite-shape="squircle"]'
export const COMPOSITE_CSS: CssObject = {
  ...COMPOSITE_THEME,
  [squircle]: getShapeScope("squircle"),
  '[data-composite-shape="rounded"]': getShapeScope("rounded"),
  '[data-composite-shape="pill"]': getShapeScope("pill"),
  "@supports (corner-shape: squircle)": {
    [squircle]: { "--radius-corner-scale": "var(--radius-squircle-scale)" },
  },
}
