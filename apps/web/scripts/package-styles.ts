// The compiled stylesheet of the npm distributions: @fabricator-ui/react and
// @fabricator-ui/html. Same tokens, foundations and utilities as the registry.

import path from "node:path"
import { compile, optimize } from "@tailwindcss/node"

import type { CssObject } from "@/registry/fabricator/css-object"
import {
  FABRICATOR_FOUNDATIONS,
  FABRICATOR_PALETTE,
  TEXT_RENDERING,
} from "@/registry/fabricator/foundations"

import { PACKAGE_CLASS_PREFIX } from "./react-package-source"

const web = path.resolve(import.meta.dirname, "..")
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
  const reducedMotion =
    typeof base === "object"
      ? base["@media (prefers-reduced-motion: reduce)"]
      : undefined
  const motion =
    typeof reducedMotion === "object"
      ? reducedMotion["*, ::before, ::after"]
      : undefined
  const rules = Object.fromEntries(
    Object.entries(foundations).filter(([key]) => !key.startsWith("@utility"))
  )
  const utilities: CssObject = {
    ...Object.fromEntries(
      Object.entries(foundations).filter(([key]) => key.startsWith("@utility"))
    ),
    "@utility cn-rtl-flip": { "&:dir(rtl)": { scale: "-1 1" } },
  }
  return { base, motion, rules, utilities }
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
  return renderCss(getFoundations().utilities)
}

/**
 * Package-prefixed styles for the given candidates. Without `pageBase`, it
 * resets only the package's own elements, for apps that bring their own base.
 */
export async function buildPackageStyles(
  candidates: string[],
  options: { pageBase?: CssObject } = {}
) {
  const { cssVars } = FABRICATOR_FOUNDATIONS
  const { base, motion, rules } = getFoundations()
  const scope = `:where([class^="${PACKAGE_CLASS_PREFIX}:"], [class*=" ${PACKAGE_CLASS_PREFIX}:"])`
  const pageBase =
    options.pageBase && typeof base === "object"
      ? { ...base, ...options.pageBase }
      : undefined
  const compiler = await compile(
    [
      CSS_LAYER_ORDER,
      `@import "tailwindcss/theme.css" layer(theme) prefix(${PACKAGE_CLASS_PREFIX});`,
      ...(pageBase ? ['@import "tailwindcss/preflight.css" layer(base);'] : []),
      `@import "tailwindcss/utilities.css" layer(components) prefix(${PACKAGE_CLASS_PREFIX}) source(none);`,
      '@import "tw-animate-css";',
      '@import "shadcn/tailwind.css";',
      "@custom-variant dark (&:where(.dark, .dark *));",
      getThemeCss(),
      renderCss({
        "@layer base": {
          ":where(:root)": variables({
            ...cssVars.light,
            ...FABRICATOR_PALETTE.light,
          }),
          ":where(.dark)": variables({
            ...cssVars.dark,
            ...FABRICATOR_PALETTE.dark,
          }),
          ...(pageBase ?? {
            [scope]: {
              ...TEXT_RENDERING,
              "box-sizing": "border-box",
              border: "0 solid var(--border)",
              "outline-color": "var(--ring)",
            },
            [`:where(button, input, select, textarea)${scope}`]: {
              font: "inherit",
              "font-kerning": "normal",
              "font-optical-sizing": "auto",
              color: "inherit",
              margin: "0",
              padding: "0",
              background: "transparent",
            },
            ...(typeof motion === "object" && {
              "@media (prefers-reduced-motion: reduce)": {
                [`${scope}, ${scope}::before, ${scope}::after`]: motion,
              },
            }),
          }),
          ...rules,
        },
      }),
      getUtilitiesCss(),
    ].join("\n"),
    { base: web, onDependency() {} }
  )
  const optimized = optimize(compiler.build(candidates), { minify: true }).code
  // Keep the layer order explicit for an app that compiles this CSS with Tailwind again.
  return `${CSS_LAYER_ORDER}\n${optimized}`
}
