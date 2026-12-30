// The typefaces for the packages and HTML wireframes, which load fonts from
// Fontsource rather than next/font or the shadcn `font` param. The website
// keeps its own data-font rules (app/fabricator-site.css), on next/font.

import type { CssObject } from "@/registry/fabricator/css-object"
import { getWebTrackingVariables } from "@/registry/fabricator/type-scale"
import {
  APPLE_SYSTEM_FONTS,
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

/**
 * The font every block of code draws in, beside any typeface and on every
 * platform: Geist Mono with its ligatures on by default
 * (scripts/build-code-font.py). React Native reads this one name.
 */
export const CODE_FONT_FAMILY = "Geist Mono Code"

/** Code's font stack. `ui-monospace` is SF Mono in Safari only. */
export const CODE_FONT_STACK = `"${CODE_FONT_FAMILY}", "Geist Mono Variable", "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`

/** The variable files browsers load, in assets/fonts/code. */
export const CODE_FONT_WEB_FILES = {
  normal: "GeistMonoCode.woff2",
  italic: "GeistMonoCode-Italic.woff2",
} as const

/**
 * The `@font-face` rules that load the code font from `directory`, relative to
 * the stylesheet. A browser downloads a file only once a page draws code in it.
 */
export function getCodeFontFaces(directory: string) {
  return Object.entries(CODE_FONT_WEB_FILES)
    .map(
      ([style, file]) =>
        `@font-face{font-family:"${CODE_FONT_FAMILY}";font-style:${style};font-weight:100 900;font-display:swap;src:url("${directory}/${file}") format("woff2")}`
    )
    .join("\n")
}

/**
 * The handwriting a hand-drawn Canvas is written in: Shantell Sans, all the way
 * over on its handwritten axis (scripts/build-hand-font.py).
 */
export const HAND_FONT_FAMILY = "Shantell Sans Sketch"

/** The variable file browsers load, in assets/fonts/hand. */
export const HAND_FONT_WEB_FILE = "ShantellSansSketch.woff2"

/** The `@font-face` rule that loads the handwriting, as `getCodeFontFaces`. */
export function getHandFontFace(directory: string) {
  return `@font-face{font-family:"${HAND_FONT_FAMILY}";font-style:normal;font-weight:400 700;font-display:swap;src:url("${directory}/${HAND_FONT_WEB_FILE}") format("woff2")}`
}

type FontsourceFont = { package: string; version: string; stylesheet: string }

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
  const { package: name, version, stylesheet } = TYPEFACE_FONTSOURCE[typeface]
  return `https://cdn.jsdelivr.net/npm/${name}@${version}/${stylesheet}`
}

/**
 * The font switch: `data-font` (and `data-font-heading`) on <html> or any
 * element sets the faces inside it, with the fit each needs on the shared
 * scale. Without one, text takes the project's `--font-sans`, or Inter where
 * nothing sets it. Code keeps its own font under all of them.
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

/** What package code draws in: the project's mono, or the code font. */
export const PACKAGE_CODE_FAMILY = `var(--font-mono, ${CODE_FONT_STACK})`
