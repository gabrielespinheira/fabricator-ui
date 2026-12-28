// The typefaces for the packages and HTML wireframes, which load fonts from
// Fontsource rather than next/font or the shadcn `font` param. The website
// keeps its own data-font rules (app/fabricator-site.css), on next/font.

import type { CssObject } from "@/registry/fabricator/css-object"
import { getWebTrackingVariables } from "@/registry/fabricator/type-scale"
import {
  APPLE_SYSTEM_FONTS,
  type CodeFace,
  DEFAULT_TYPEFACE,
  getTypefaceFitVars,
  type Typeface,
  TYPEFACE_FIT,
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

const MONO_FALLBACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

/** Each code face's font stack. `ui-monospace` is SF Mono in Safari only. */
export const CODE_FAMILIES: Record<CodeFace, string> = {
  "geist-mono": `"Geist Mono Variable", "Geist Mono", ${MONO_FALLBACK}`,
  "noto-sans-mono": `"Noto Sans Mono Variable", "Noto Sans Mono", ${MONO_FALLBACK}`,
  "system-mono": MONO_FALLBACK,
}

type FontsourceFont = { package: string; version: string; stylesheet: string }

/** The Fontsource package that loads a code face; the system's needs none. */
export const CODE_FONTSOURCE: Record<CodeFace, FontsourceFont | null> = {
  "geist-mono": {
    package: "@fontsource-variable/geist-mono",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "noto-sans-mono": {
    package: "@fontsource-variable/noto-sans-mono",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "system-mono": null,
}

/**
 * The Fontsource package and stylesheet that load a typeface. SF Pro is the
 * system's, so it loads Inter for every other system.
 */
export const TYPEFACE_FONTSOURCE: Record<Typeface, FontsourceFont> = {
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
  return toFontsourceUrl(TYPEFACE_FONTSOURCE[typeface])
}

/** The code face's stylesheet from jsDelivr, or null for the system's. */
export function getCodeFontsourceUrl(code: CodeFace) {
  const font = CODE_FONTSOURCE[code]
  return font && toFontsourceUrl(font)
}

function toFontsourceUrl({
  package: name,
  version,
  stylesheet,
}: FontsourceFont) {
  return `https://cdn.jsdelivr.net/npm/${name}@${version}/${stylesheet}`
}

/**
 * The font switch: `data-font` (and `data-font-heading`) on <html> or any
 * element sets the faces inside it, with the fit each needs on the shared
 * scale and the code face that goes with it. Without one, text takes the
 * project's `--font-sans`, or Inter where nothing sets it.
 */
export const TYPEFACE_CSS: CssObject = {
  // The type scale's tracking reads the face's factor where it is declared.
  "[data-font], [data-font-heading]": Object.fromEntries(
    Object.entries(getWebTrackingVariables()).map(([name, value]) => [
      `--${name}`,
      value,
    ])
  ),
  ...Object.fromEntries(
    TYPEFACES.map((typeface) => [
      `:root[data-font="${typeface}"], [data-font="${typeface}"]`,
      {
        "--font-sans": TYPEFACE_FAMILIES[typeface],
        "--font-heading": "var(--font-sans)",
        "--font-mono": CODE_FAMILIES[TYPEFACE_FIT[typeface].code],
        ...getTypefaceFitVars(typeface),
        "font-size-adjust": "var(--font-fit)",
      },
    ])
  ),
  ...Object.fromEntries(
    TYPEFACES.map((typeface) => [
      `:root[data-font-heading="${typeface}"], [data-font-heading="${typeface}"]`,
      {
        "--font-heading": TYPEFACE_FAMILIES[typeface],
        "--font-heading-tracking": String(TYPEFACE_FIT[typeface].tracking),
        // Inter needs no fit, and the text's face may.
        ...(TYPEFACE_FIT[typeface].fit !== "none" && {
          "--font-fit": TYPEFACE_FIT[typeface].fit,
          "font-size-adjust": "var(--font-fit)",
        }),
      },
    ])
  ),
}

/** What package elements draw in: the project's sans, or the default face. */
export const PACKAGE_FONT_FAMILY = `var(--font-sans, ${TYPEFACE_FAMILIES[DEFAULT_TYPEFACE]})`

/** What package code draws in: the project's mono, or the default face's. */
export const PACKAGE_CODE_FAMILY = `var(--font-mono, ${CODE_FAMILIES[TYPEFACE_FIT[DEFAULT_TYPEFACE].code]})`
