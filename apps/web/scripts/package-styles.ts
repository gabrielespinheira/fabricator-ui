import { existsSync } from "node:fs"
// The compiled stylesheet of the npm distributions: @fabricator-ui/react and
// @fabricator-ui/html. Same tokens, foundations and utilities as the registry.
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import {
  __unstable__loadDesignSystem,
  compile,
  optimize,
} from "@tailwindcss/node"
import postcss from "postcss"

import type { CssObject } from "@/registry/fabricator/css-object"
import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
  PALETTE_LINKS,
  TEXT_RENDERING,
} from "@/registry/fabricator/foundations"
import {
  CODE_FONT_STACK,
  PACKAGE_CODE_FAMILY,
  PACKAGE_FONT_FAMILY,
  TYPEFACE_CSS,
  TYPEFACE_FAMILIES,
} from "@/registry/fabricator/package-fonts"
import { RADIUS_BASE_CSS } from "@/registry/fabricator/radius"
import { TAILWIND_CSS } from "@/registry/fabricator/tailwind"

import { fastChildSelectors } from "../lib/fast-child-selectors.mjs"
import { PACKAGE_CLASS_PREFIX } from "./react-package-source"

const web = path.resolve(import.meta.dirname, "..")
const INCREASED_CONTRAST = "@media (prefers-contrast: more)"
export const CSS_LAYER_ORDER = "@layer theme, base, components, utilities;"

export function renderCss(object: CssObject): string {
  return Object.entries(object)
    .map(([key, value]) =>
      typeof value === "string"
        ? `${key}:${value};`
        : `${key}{${renderCss(value)}}`
    )
    .join("\n")
}

function variables(values: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [`--${key}`, value])
  )
}

function getFoundations() {
  const { "@layer base": base, ...foundations } = FABRICATOR_FOUNDATIONS.css
  for (const name of Object.keys(TAILWIND_CSS)) delete foundations[name]
  const rules = Object.fromEntries(
    Object.entries(foundations).filter(([key]) => !key.startsWith("@utility"))
  )
  const utilities: CssObject = {
    ...Object.fromEntries(
      Object.entries(foundations).filter(([key]) => key.startsWith("@utility"))
    ),
    "@utility cn-rtl-flip": { "&:dir(rtl)": { scale: "-1 1" } },
  }
  return { base, rules, utilities }
}

/** The `@theme inline` that maps Tailwind's namespaces onto Fabricator's tokens. */
export function getThemeCss() {
  const theme = {
    ...Object.fromEntries(
      Object.keys(FABRICATOR_PALETTE.light)
        .filter((name) => name !== "radius")
        .map((name) => [`color-${name}`, `var(--${name})`])
    ),
    ...FABRICATOR_FOUNDATIONS.cssVars.theme,
    ...FABRICATOR_PALETTE.theme,
    "radius-sm": "calc(var(--radius) * 0.6)",
    "radius-md": "calc(var(--radius) * 0.8)",
    "radius-lg": "var(--radius)",
    "radius-xl": "calc(var(--radius) * 1.4)",
    "radius-2xl": "calc(var(--radius) * 1.8)",
    "radius-3xl": "calc(var(--radius) * 2.2)",
    "radius-4xl": "calc(var(--radius) * 2.6)",
  }
  return renderCss({ "@theme inline": variables(theme) })
}

/** Fabricator's own utilities (`bg-surface-2`, `motion-press`, text roles), for any Tailwind compiler. */
export function getUtilitiesCss() {
  return renderCss({ ...TAILWIND_CSS, ...getFoundations().utilities })
}

/** Tailwind's prefixed theme, utilities and variants: the part every package stylesheet compiles. */
function utilityImports() {
  return [
    `@import "tailwindcss/theme.css" layer(theme) prefix(${PACKAGE_CLASS_PREFIX});`,
    `@import "tailwindcss/utilities.css" layer(components) prefix(${PACKAGE_CLASS_PREFIX}) source(none);`,
    '@import "tw-animate-css";',
    "@custom-variant dark (&:where(.dark, .dark *));",
    getThemeCss(),
    // The app's own --font-mono wins.
    renderCss({ "@theme inline": { "--font-mono": PACKAGE_CODE_FAMILY } }),
  ]
}

// The prefix renames Tailwind's own theme variables, but not where Fabricator's
// utilities read one, and an app without Tailwind has no `--spacing` of its own.
const SPACING = "var(--spacing)"
const PACKAGE_SPACING = `var(--${PACKAGE_CLASS_PREFIX}-spacing)`

/** Minified, with the child variants unwrapped (lib/fast-child-selectors). */
function minify(css: string) {
  const { code } = optimize(css.replaceAll(SPACING, PACKAGE_SPACING), {
    minify: true,
  })
  return postcss([fastChildSelectors()]).process(code, { from: undefined }).css
}

async function compileStyles(input: string[], candidates: string[]) {
  const compiler = await compile(input.join("\n"), {
    base: web,
    onDependency() {},
  })
  return minify(compiler.build(candidates))
}

/** The foundations' rules for every element, kept to the package's own. */
function scopeRules(rules: CssObject, scope: string): CssObject {
  return Object.fromEntries(
    Object.entries(rules).map(([selectors, body]) => [
      selectors
        .split(",")
        .map((part) => {
          const [, element = "", pseudo = ""] =
            /^(.*?)(::[a-z]+)?$/.exec(part.trim()) ?? []
          return `${element === "*" ? "" : element}${scope}${pseudo}`
        })
        .join(", "),
      body,
    ])
  )
}

/**
 * The parts of Tailwind's preflight the components are drawn against. An app
 * without Tailwind has the browser's margins, bullets and underlines instead.
 */
const ELEMENT_RESET: Record<string, CssObject> = {
  "h1, h2, h3, h4, h5, h6": {
    "font-size": "inherit",
    "font-weight": "inherit",
  },
  a: { color: "inherit", "text-decoration": "inherit" },
  "ol, ul, menu": { "list-style": "none" },
  table: { "border-collapse": "collapse" },
  hr: { height: "0", color: "inherit", "border-top-width": "1px" },
  "img, svg, video, canvas, iframe": {
    display: "block",
    "vertical-align": "middle",
  },
  "img, video": { "max-width": "100%", height: "auto" },
}

/** The tokens, modes and resets, without utilities. Without `pageBase`, it resets only the package's own elements. */
function baseRules(options: { pageBase?: CssObject } = {}) {
  const { cssVars } = FABRICATOR_FOUNDATIONS
  const { base, rules } = getFoundations()
  const scope = `:where([class^="${PACKAGE_CLASS_PREFIX}:"], [class*=" ${PACKAGE_CLASS_PREFIX}:"])`
  const code = `:where(.${PACKAGE_CLASS_PREFIX}\\:font-mono)`
  const pageBase =
    options.pageBase && typeof base === "object"
      ? { ...base, ...options.pageBase }
      : undefined
  return {
    pageBase,
    css: renderCss({
      "@layer base": {
        // The palette follows the colour seeds (`--primary-hue`, `--surface-chroma`),
        // so a theme sets two numbers per role. At the default seeds the links
        // draw the literal palette.
        ":where(:root)": variables({
          ...cssVars.light,
          ...FABRICATOR_PALETTE.light,
          ...PALETTE_LINKS.light,
        }),
        ":where(.dark)": variables({
          ...cssVars.dark,
          ...FABRICATOR_PALETTE.dark,
          ...PALETTE_LINKS.dark,
        }),
        ...(pageBase ?? {
          // Components draw in the theme's face even where the page sets none.
          [scope]: {
            "font-family": PACKAGE_FONT_FAMILY,
            ...TEXT_RENDERING,
            "box-sizing": "border-box",
            margin: "0",
            padding: "0",
            border: "0 solid var(--border)",
            "outline-color": "var(--ring)",
          },
          ...Object.fromEntries(
            Object.entries(ELEMENT_RESET).map(([elements, rules]) => [
              `:where(${elements})${scope}`,
              rules,
            ])
          ),
          // A block of code sets its font once: the tokens and lines inside it
          // have classes too, and would each go back to the theme's face.
          [`${code} ${scope}, ${code} :where(code, kbd, samp, pre)`]: {
            "font-family": "inherit",
          },
          ...scopeRules(RADIUS_BASE_CSS, scope),
          [`:where(button, input, select, textarea)${scope}`]: {
            font: "inherit",
            "font-kerning": "normal",
            "font-optical-sizing": "auto",
            color: "inherit",
            background: "transparent",
          },
          // The rest of the foundations' base styles the page; this one only
          // sets a token.
          ...(typeof base === "object"
            ? { [INCREASED_CONTRAST]: base[INCREASED_CONTRAST] }
            : {}),
        }),
        ...rules,
        // Typefaces (data-font, data-font-heading).
        ...TYPEFACE_CSS,
      },
    }),
  }
}

/**
 * Package-prefixed styles for the given candidates, with the tokens and
 * resets: one stylesheet for the whole set.
 */
export async function buildPackageStyles(
  candidates: string[],
  options: { pageBase?: CssObject } = {}
) {
  const { pageBase, css } = baseRules(options)
  const [theme, utilities, ...rest] = utilityImports()
  const optimized = await compileStyles(
    [
      CSS_LAYER_ORDER,
      theme,
      ...(pageBase ? ['@import "tailwindcss/preflight.css" layer(base);'] : []),
      utilities,
      ...rest,
      css,
      getUtilitiesCss(),
    ],
    candidates
  )
  // Keep the layer order explicit for an app that compiles this CSS with Tailwind again.
  return `${CSS_LAYER_ORDER}\n${optimized}`
}

/** A stylesheet's top-level statements and blocks, comments dropped. */
export function splitTopLevel(css: string) {
  const statements: string[] = []
  let depth = 0
  let start = 0
  let quote = ""
  for (let index = 0; index < css.length; index++) {
    const char = css[index]
    if (quote) {
      if (char === "\\") index++
      else if (char === quote) quote = ""
      continue
    }
    // Selectors escape quotes and braces: `.\[class\^\=\'size-\'\]`.
    if (char === "\\") index++
    else if (char === '"' || char === "'") quote = char
    else if (char === "/" && css[index + 1] === "*") {
      const end = css.indexOf("*/", index + 2)
      if (depth === 0) start = end + 2
      index = end + 1
    } else if (char === "{") depth++
    else if (char === "}") {
      depth--
      if (depth === 0) {
        statements.push(css.slice(start, index + 1).trim())
        start = index + 1
      }
    } else if (char === ";" && depth === 0) {
      statements.push(css.slice(start, index + 1).trim())
      start = index + 1
    }
  }
  return statements.filter(Boolean)
}

/** Global rules every utility shares: registered properties, their fallbacks, theme variables and keyframes. */
function isShared(statement: string) {
  return (
    statement.startsWith("@property ") ||
    statement.startsWith("@layer properties{") ||
    statement.startsWith("@layer theme{") ||
    statement.startsWith("@keyframes ")
  )
}

// Longhands that override a shorthand, and alternatives that set one box: a
// layer never holds two of them from different utilities.
const PROPERTY_FAMILIES: Record<string, string> = {
  top: "inset",
  right: "inset",
  bottom: "inset",
  left: "inset",
  width: "size",
  height: "size",
  "row-gap": "gap",
  "column-gap": "gap",
  "align-items": "items",
  "justify-items": "items",
  "place-items": "items",
  "align-content": "content",
  "justify-content": "content",
  "place-content": "content",
  "align-self": "self",
  "justify-self": "self",
  "place-self": "self",
}

function propertyFamily(property: string) {
  if (property.startsWith("--")) return property
  const vendorless = property.replace(/^-(?:webkit|moz|ms)-/, "")
  return (
    PROPERTY_FAMILIES[vendorless] ??
    (/^(?:min|max)-(?:width|height|inline-size|block-size)$/.test(vendorless)
      ? "size"
      : (vendorless.split("-")[0] ?? vendorless))
  )
}

const DESCRIPTORS = new Set(["syntax", "inherits", "initial-value"])

function declaredProperties(css: string) {
  return [
    ...new Set(
      [...css.matchAll(/(?:^|[{;\s])(--[\w-]+|-?[a-z][a-z-]*)\s*:(?!:)/g)]
        .map((match) => match[1] ?? "")
        .filter((property) => property && !DESCRIPTORS.has(property))
    ),
  ].sort()
}

/** The variants before a utility: `md:hover:px-2` → `md:hover`, ignoring colons in brackets. */
function variantsOf(candidate: string) {
  const parts: string[] = []
  let depth = 0
  let current = ""
  for (const char of candidate) {
    if (char === "[" || char === "(") depth++
    if (char === "]" || char === ")") depth--
    if (char === ":" && depth === 0) {
      parts.push(current)
      current = ""
    } else current += char
  }
  return parts.slice(1).join(":")
}

function layerName(prefix: string, index: number) {
  return `${prefix}${index.toString(36)}`
}

// A utility this many files use ships once, in the base. A copy in every file
// would match every element that uses it once per loaded file: `flex` alone sat
// in 133 of them. Measured on 2026-12-25 with every component's CSS loaded,
// moving from twelve files to four cut the style work of mounting 100
// Checkboxes by 17%, Sliders by 18% and Skeletons by 27%. Lower, and a small
// app downloads utilities it never draws: at four a six-component app pays
// 7 KB (gzip), one with 15 to 30 components breaks even and one with 120 saves
// 33 KB. Three buys a few percent more style time for another 4 KB.
const SHARED_BY = 4

/**
 * The package's stylesheets. `base` holds the tokens, modes, resets, theme
 * variables, keyframes, registered properties and the widely shared utilities
 * once; each source file gets the rest of its own utilities, so an app's CSS
 * follows the components it imports.
 *
 * Files load in whatever order an app imports them, and a rule repeated in a
 * later file would beat one it should lose to (`hidden` over `md:block`). So
 * every utility sits in a layer, `components.<layer>`, in Tailwind's own class
 * order; a layer holds rules that can't set the same property, and the base
 * declares the layers' order once.
 */
export async function buildPackageStylesheets(
  files: ReadonlyMap<string, readonly string[]>
) {
  const all = [...new Set([...files.values()].flat())].sort()
  const system = await __unstable__loadDesignSystem(
    [...utilityImports(), getUtilitiesCss()].join("\n"),
    { base: web }
  )
  const ordered = system
    .getClassOrder(all)
    .filter((entry): entry is [string, bigint] => entry[1] !== null)
    .sort(([, left], [, right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([candidate]) => candidate)
  const rules = system.candidatesToCss(ordered)
  // Important declarations reverse layer order, so important utilities get
  // their own layers, declared last to first.
  const layerOf = new Map<string, string>()
  const ruleOf = new Map<string, string>()
  const sequences = {
    normal: { prefix: "l", count: 0, families: new Map<string, string>() },
    important: { prefix: "i", count: 0, families: new Map<string, string>() },
  }
  ordered.forEach((candidate, index) => {
    // The utility without its registered properties: those live in the base.
    const css = (rules[index] ?? "")
      .replace(/@property[^{]+\{[^}]*\}/g, "")
      .trim()
    if (!css) return
    const sequence = css.includes("!important")
      ? sequences.important
      : sequences.normal
    const properties = declaredProperties(css)
    const group = `${variantsOf(candidate)}|${properties.join(",")}`
    if (
      sequence.count === 0 ||
      properties.some((property) => {
        const owner = sequence.families.get(propertyFamily(property))
        return owner !== undefined && owner !== group
      })
    ) {
      sequence.count++
      sequence.families = new Map()
    }
    for (const property of properties)
      sequence.families.set(propertyFamily(property), group)
    layerOf.set(candidate, layerName(sequence.prefix, sequence.count - 1))
    ruleOf.set(candidate, css)
  })

  const uses = new Map<string, number>()
  for (const candidates of files.values())
    for (const candidate of new Set(candidates))
      uses.set(candidate, (uses.get(candidate) ?? 0) + 1)
  const isInBase = (candidate: string) =>
    (uses.get(candidate) ?? 0) >= SHARED_BY

  /** The layered rules for these candidates, or "" when none has any. */
  const toLayeredCss = (own: ReadonlySet<string>) => {
    const blocks: string[] = []
    let current = ""
    let body: string[] = []
    for (const candidate of ordered) {
      const name = layerOf.get(candidate)
      if (!own.has(candidate) || !name) continue
      if (name !== current && body.length) {
        blocks.push(`@layer ${current}{${body.join("\n")}}`)
        body = []
      }
      current = name
      body.push(ruleOf.get(candidate) ?? "")
    }
    if (body.length) blocks.push(`@layer ${current}{${body.join("\n")}}`)
    if (blocks.length === 0) return ""
    return minify(`@layer components{${blocks.join("\n")}}`)
  }

  const stylesheets = new Map<string, string>()
  for (const [file, candidates] of files) {
    const css = toLayeredCss(
      new Set(candidates.filter((candidate) => !isInBase(candidate)))
    )
    if (css) stylesheets.set(file, `${CSS_LAYER_ORDER}\n${css}`)
  }

  const shared = splitTopLevel(await buildPackageStyles(all)).filter(isShared)
  const base = splitTopLevel(await buildPackageStyles([])).filter(
    (statement) => !isShared(statement)
  )
  const [order, ...rest] = base
  const layers = [
    ...Array.from({ length: sequences.normal.count }, (_, index) =>
      layerName("l", index)
    ),
    ...Array.from({ length: sequences.important.count }, (_, index) =>
      layerName("i", sequences.important.count - 1 - index)
    ),
  ]
  return {
    base: [
      order,
      `@layer components{@layer ${layers.join(",")};}`,
      ...shared,
      ...rest,
      toLayeredCss(new Set(all.filter(isInBase))),
    ].join("\n"),
    files: stylesheets,
    layers: layers.length,
  }
}

/**
 * Fabricator's theme for an app's own Tailwind: the token utilities
 * (`bg-primary`, `rounded-lg`), the Fabricator utilities (`motion-press`,
 * `type-body`) and the variants the components use. Self-contained, so the app
 * needs no other Fabricator CSS dependency.
 */
export async function buildPackageTailwindTheme() {
  const require = createRequire(path.join(web, "package.json"))
  // tw-animate-css exports its CSS under the `style` condition only.
  const animate = (require.resolve.paths("tw-animate-css") ?? [])
    .map((directory) =>
      path.join(directory, "tw-animate-css/dist/tw-animate.css")
    )
    .find((filename) => existsSync(filename))
  if (!animate) throw new Error("tw-animate-css is not installed in apps/web")
  return [
    '/* Fabricator UI for your app\'s Tailwind: @import "tailwindcss"; then this file. */',
    "@custom-variant dark (&:where(.dark, .dark *));",
    await readFile(animate, "utf8"),
    getThemeCss(),
    // The default faces for the app's own `font-sans`, which data-font
    // switches, and `font-mono`.
    renderCss({
      "@theme": {
        "--font-sans": TYPEFACE_FAMILIES.inter,
        "--font-mono": CODE_FONT_STACK,
      },
    }),
    getUtilitiesCss(),
  ].join("\n")
}
