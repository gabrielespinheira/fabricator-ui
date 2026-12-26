import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import {
  DENSITY_ICON_STEPS,
  DENSITY_SPACE_STEPS,
  DENSITY_TEXT_STEPS,
  getIconStroke,
} from "@/registry/fabricator/density"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

// Every Fabricator style map sizes its controls with the density tokens
// (registry/fabricator/density.ts): `h-(--density-36)`,
// `text-(length:--density-text-13)`, `size-(--density-icon-16)`. Fixed
// heights, text sizes and icon sizes would ignore the density a project or a
// container picks, so they fail here. New components follow the same rule.

const STYLES = path.join(WEB, "registry/styles/fabricator")

const RULES: [string, RegExp][] = [
  [
    "a fixed text size (use text-(length:--density-text-<px>))",
    /(?:^|:)text-\[1[1-6]px\]!?$/,
  ],
  [
    "a fixed control size (use --density-<px>)",
    /(?:^|:)-?(?:h|size|min-h|min-w)-(?:5|6|7|8|9|10|11|12)!?$/,
  ],
  [
    "a fixed icon size (use size-(--density-icon-16) or -14)",
    /svg.*:size-(?:3\.5|4|\[18px\])!?$/,
  ],
]

// Deliberately fixed, as "<placeholder> <class>": the extra-small button is
// the 24px floor in every density, and so are the two places that hold its
// room while it isn't there (the citation preview's skeleton, an image's
// status line). The drawer's swipe area and the resizable grip keep their
// shape, a diagram's icon is as big in its tile as in the drawing it exports,
// and Native Select is left out of the Fabricator library.
const ALLOWED = new Set([
  "cn-button-size-xs min-h-6",
  "cn-button-size-xs text-[12px]",
  "cn-button-size-icon-xs size-6",
  "cn-canvas-diagram-icon-tile [&_svg]:size-6",
  "cn-citation-preview-skeleton-open h-6",
  "cn-image-generation-status-row data-cancelable:min-h-6",
  "cn-drawer-swipe-handle group-data-[swipe-axis=x]/drawer-popup:after:h-12",
  "cn-resizable-handle-icon h-6",
])

const SKIPPED_FILES = new Set(["native-select.css"])

function findViolations() {
  return readdirSync(STYLES)
    .filter((name) => name.endsWith(".css") && !SKIPPED_FILES.has(name))
    .flatMap((name) =>
      [
        ...readFileSync(path.join(STYLES, name), "utf8").matchAll(
          /\.(cn-[\w-]+)\s*\{\s*@apply ([^;]*);/g
        ),
      ].flatMap(([, placeholder, classes]) =>
        classes
          .split(/\s+/)
          .filter((token) => !ALLOWED.has(`${placeholder} ${token}`))
          .flatMap((token) =>
            RULES.filter(([, pattern]) => pattern.test(token)).map(
              ([reason]) => `${name} .${placeholder}: ${token} (${reason})`
            )
          )
      )
    )
}

// A step the scale doesn't define compiles to nothing: the gap or the size
// silently falls away. The native style maps read the same tokens.
const STYLE_FOLDERS = [STYLES, path.join(WEB, "registry/styles/native")]

const DEFINED_TOKENS = new Set([
  ...DENSITY_SPACE_STEPS.map((step) => `--density-${step}`),
  ...DENSITY_TEXT_STEPS.map((step) => `--density-text-${step}`),
  ...DENSITY_ICON_STEPS.map((step) => `--density-icon-${step}`),
])

function findUndefinedTokens() {
  return STYLE_FOLDERS.flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith(".css"))
      .flatMap((name) =>
        [
          ...readFileSync(path.join(folder, name), "utf8").matchAll(
            /--density-(?:text-|icon-)?\d+(?![\w-])/g
          ),
        ]
          .map(([token]) => token)
          .filter((token) => !DEFINED_TOKENS.has(token))
          .map((token) => `${path.basename(folder)}/${name}: ${token}`)
      )
  )
}

// A rule that pins an icon step to a fixed size (the extra-small button) pins
// its stroke too, to the auto stroke of that size, or the icon draws too
// heavy or too light for it.
function findMismatchedStrokes() {
  return readdirSync(STYLES)
    .filter((name) => name.endsWith(".css"))
    .flatMap((name) =>
      [
        ...readFileSync(path.join(STYLES, name), "utf8").matchAll(
          /\.(cn-[\w-]+)\s*\{\s*@apply ([^;]*);/g
        ),
      ].flatMap(([, placeholder, classes]) =>
        [...classes.matchAll(/\[--density-icon-(\d+):([\d.]+)rem\]/g)].flatMap(
          ([, step, rem]) => {
            const stroke = classes.match(
              new RegExp(`\\[--density-icon-stroke-${step}:([\\d.]+)\\]`)
            )?.[1]
            const expected = String(getIconStroke(Number(rem) * 16))
            return stroke === expected
              ? []
              : [
                  `${name} .${placeholder}: --density-icon-stroke-${step} is ${stroke}, not ${expected}`,
                ]
          }
        )
      )
    )
}

// Examples are what people and agents copy, into apps and wireframes, so their
// own text takes the type styles (`type-sm`), which follow density; Tailwind's
// `text-sm` is a fixed 14px. Display sizes (`text-2xl` and up) stay Tailwind's.
const EXAMPLES = path.join(WEB, "examples/base")
const FIXED_TEXT = /(?<![\w-])text-(?:xs|sm|base|lg)(?![\w/[-])/g

function findFixedExampleText() {
  return readdirSync(EXAMPLES)
    .filter((name) => name.endsWith(".tsx"))
    .flatMap((name) =>
      readFileSync(path.join(EXAMPLES, name), "utf8")
        .split("\n")
        .flatMap((line, index) =>
          [...line.matchAll(FIXED_TEXT)].map(
            ([token]) =>
              `${name}:${index + 1}: ${token} (use type-${token.slice(5)})`
          )
        )
    )
}

describe("density usage", () => {
  it("sizes examples' own text with the type styles", () => {
    expect(findFixedExampleText()).toEqual([])
  })

  it("pins an icon step's stroke with its size", () => {
    expect(findMismatchedStrokes()).toEqual([])
  })

  it("style maps size controls with the density tokens", () => {
    expect(findViolations()).toEqual([])
  })

  it("names only the steps the density scale defines", () => {
    expect(findUndefinedTokens()).toEqual([])
  })
})
