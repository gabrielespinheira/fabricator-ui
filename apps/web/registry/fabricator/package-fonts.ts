// The typefaces for the packages and HTML wireframes, which load fonts from
// Fontsource rather than next/font or the shadcn `font` param. The website
// keeps its own data-font rules (app/fabricator-site.css), on next/font.

import type { CssObject } from "@/registry/fabricator/css-object"
import {
  APPLE_SYSTEM_FONTS,
  DEFAULT_TYPEFACE,
  type Typeface,
  TYPEFACES,
} from "@/registry/fabricator/typeface"

const FALLBACK =
  'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"'

/** Each typeface's font stack, by the family names Fontsource registers. */
export const TYPEFACE_FAMILIES: Record<Typeface, string> = {
  inter: `"Inter Variable", "Inter", ${FALLBACK}`,
  geist: `"Geist Variable", "Geist", ${FALLBACK}`,
  "noto-sans": `"Noto Sans Variable", "Noto Sans", ${FALLBACK}`,
  // The Apple system font, then Inter everywhere else.
  "sf-pro": `${APPLE_SYSTEM_FONTS}, "Inter Variable", "Inter", ${FALLBACK}`,
}

/**
 * The Fontsource package and stylesheet that load a typeface. SF Pro is the
 * system's, so it loads Inter for every other system.
 */
export const TYPEFACE_FONTSOURCE: Record<
  Typeface,
  { package: string; version: string; stylesheet: string }
> = {
  inter: {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    // The optical-size axis, as the website draws Inter.
    stylesheet: "opsz.css",
  },
  geist: {
    package: "@fontsource-variable/geist",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "noto-sans": {
    package: "@fontsource-variable/noto-sans",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "sf-pro": {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    stylesheet: "opsz.css",
  },
}

/** `import "<this>"`: the stylesheet that loads a typeface from npm. */
export function getFontsourceImport(typeface: Typeface) {
  const { package: name, stylesheet } = TYPEFACE_FONTSOURCE[typeface]
  return `${name}/${stylesheet}`
}

/** The same stylesheet from jsDelivr, for a page with no bundler. */
export function getFontsourceUrl(typeface: Typeface) {
  const { package: name, version, stylesheet } = TYPEFACE_FONTSOURCE[typeface]
  return `https://cdn.jsdelivr.net/npm/${name}@${version}/${stylesheet}`
}

/**
 * The font switch: `data-font` (and `data-font-heading`) on <html> or any
 * element sets the faces inside it. Without one, text takes the project's
 * `--font-sans`, or Inter where nothing sets it.
 */
export const TYPEFACE_CSS: CssObject = {
  ...Object.fromEntries(
    TYPEFACES.map((typeface) => [
      `:root[data-font="${typeface}"], [data-font="${typeface}"]`,
      {
        "--font-sans": TYPEFACE_FAMILIES[typeface],
        "--font-heading": "var(--font-sans)",
        // Apple's renderer tracks the system font by size.
        "--font-tracking": typeface === "sf-pro" ? "0" : "1",
      },
    ])
  ),
  ...Object.fromEntries(
    TYPEFACES.map((typeface) => [
      `:root[data-font-heading="${typeface}"], [data-font-heading="${typeface}"]`,
      {
        "--font-heading": TYPEFACE_FAMILIES[typeface],
        "--font-heading-tracking": typeface === "sf-pro" ? "0" : "1",
      },
    ])
  ),
}

/** What package elements draw in: the project's sans, or the default face. */
export const PACKAGE_FONT_FAMILY = `var(--font-sans, ${TYPEFACE_FAMILIES[DEFAULT_TYPEFACE]})`
