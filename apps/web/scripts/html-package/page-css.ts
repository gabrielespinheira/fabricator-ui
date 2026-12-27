import type { CssObject } from "@/registry/fabricator/css-object"
import {
  CODE_FAMILIES,
  getCodeFontsourceUrl,
} from "@/registry/fabricator/package-fonts"
import { TYPEFACE_FIT } from "@/registry/fabricator/typeface"

import { renderCss } from "../package-styles"

export const FONT_STYLESHEET =
  "https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.3.1/opsz.css"

/** The code face beside Inter. The file downloads when a page draws code. */
export const CODE_FONT_STYLESHEET = getCodeFontsourceUrl(
  TYPEFACE_FIT.inter.code
)!

/** A wireframe page owns its document, so it gets an app's base: font, colours, borders. */
export function getPageBase(): CssObject {
  return {
    ":root": {
      "--font-sans":
        "'Inter Variable', ui-sans-serif, system-ui, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji'",
      "--font-heading": "var(--font-sans)",
      "--font-mono": CODE_FAMILIES[TYPEFACE_FIT.inter.code],
    },
    "*, ::after, ::before, ::backdrop": {
      "border-color": "var(--border)",
      "outline-color": "color-mix(in oklab, var(--ring) 50%, transparent)",
    },
    body: {
      "min-height": "100vh",
      "background-color": "var(--background)",
      color: "var(--foreground)",
      "font-family": "var(--font-sans)",
      "font-size": "var(--type-base-size, 0.875rem)",
      "line-height": "var(--type-base-leading, 1.42857)",
    },
  }
}

const GREYS = [
  "oklch(0.35 0 0)",
  "oklch(0.5 0 0)",
  "oklch(0.62 0 0)",
  "oklch(0.72 0 0)",
  "oklch(0.8 0 0)",
  "oklch(0.42 0 0)",
  "oklch(0.56 0 0)",
  "oklch(0.68 0 0)",
]

/** `data-fidelity="low"`: every colour role and chart series in greys, media desaturated. */
export function getFidelityCss() {
  const roles = ["primary", "info", "success", "warning", "destructive"]
  return renderCss({
    "html[data-fidelity=low]": {
      ...Object.fromEntries(roles.map((role) => [`--${role}-chroma`, "0"])),
      // Destructive is a literal colour, not one derived from its chroma.
      "--destructive":
        "color-mix(in oklab, var(--foreground) 72%, var(--background))",
      ...Object.fromEntries(
        GREYS.slice(0, 5).map((grey, index) => [`--chart-${index + 1}`, grey])
      ),
      ...Object.fromEntries(
        GREYS.map((grey, index) => [`--chart-series-${index + 1}`, grey])
      ),
    },
    "html[data-fidelity=low] :is(img, video, canvas, picture)": {
      filter: "grayscale(1)",
    },
  })
}
