// The text styles every component and `Text` share: four sizes and six
// headings. Size, line height and tracking travel together, as in Apple's
// text styles. Native phones use rungs 1–3 and tablets 0–2. A large
// control can step above its region's type size.
type Metrics = readonly [size: number, lineHeight: number]
type Rungs = readonly [Metrics, Metrics, Metrics, Metrics, Metrics, Metrics]
export type TypeRung = 0 | 1 | 2 | 3 | 4 | 5

export const TYPE_STYLES = [
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "lg",
  "base",
  "sm",
  "xs",
] as const
export type TypeStyle = (typeof TYPE_STYLES)[number]
export type HeadingStyle = Extract<TypeStyle, `h${number}`>

export const TYPE_SCALE = {
  // Large Title: page titles, headline numbers, document titles.
  h1: [
    [28, 34],
    [30, 36],
    [32, 40],
    [34, 41],
    [36, 44],
    [40, 48],
  ],
  // Title 1: sections of a page.
  h2: [
    [22, 28],
    [24, 30],
    [26, 32],
    [28, 34],
    [30, 36],
    [32, 40],
  ],
  // Title 2: dialogs, sheets and panels.
  h3: [
    [18, 24],
    [20, 26],
    [22, 28],
    [22, 28],
    [24, 30],
    [26, 32],
  ],
  // Title 3: cards and groups.
  h4: [
    [16, 22],
    [17, 24],
    [18, 24],
    [20, 25],
    [21, 26],
    [22, 28],
  ],
  // Headline: the body size, semibold. Alerts, list and item titles.
  h5: [
    [14, 20],
    [15, 22],
    [16, 24],
    [17, 22],
    [18, 24],
    [19, 26],
  ],
  // The small size, semibold. Labels over a group of rows.
  h6: [
    [13, 18],
    [13, 18],
    [14, 20],
    [15, 20],
    [15, 21],
    [16, 22],
  ],
  // Introductions under a title.
  lg: [
    [16, 24],
    [17, 26],
    [18, 28],
    [19, 28],
    [20, 28],
    [21, 30],
  ],
  // Everything people read and act on: controls, labels, values, cells.
  base: [
    [14, 20],
    [15, 22],
    [16, 24],
    [17, 24],
    [18, 26],
    [19, 26],
  ],
  // Supporting text: descriptions, helpers, metadata, timestamps.
  sm: [
    [13, 18],
    [13, 18],
    [14, 20],
    [15, 20],
    [15, 21],
    [16, 22],
  ],
  // Marks: badges, keys, counters and chart ticks.
  xs: [
    [12, 16],
    [12, 16],
    [13, 18],
    [13, 18],
    [14, 18],
    [14, 20],
  ],
} as const satisfies Record<TypeStyle, Rungs>

/**
 * Code blocks: every highlighted block, diff and code field, as [size, line]
 * in px. The step follows the density's name and never the device, so a
 * browser, a phone and a tablet at one density draw the same code: `code` on
 * each density (density.ts) names it. The web sets it with the `type-code`
 * utility (foundations.ts).
 */
export const CODE_SCALE = {
  compact: [14, 24],
  default: [15, 26],
  spacious: [16, 28],
} as const satisfies Record<string, readonly [number, number]>

export type CodeStep = keyof typeof CODE_SCALE

/** The weight code is set in. Bold tokens take 700, since 600 barely differs. */
export const CODE_WEIGHT = 500

/**
 * Tracking per style, in em, for Inter with its optical sizes. Text sizes keep
 * the face's own; larger sizes tighten, less at each step down. The web scales
 * it by `--font-tracking`, the face's own factor (TYPEFACE_FIT). The styles drawn in the heading face scale by
 * `--font-heading-tracking` instead, falling back to `--font-tracking`, so a
 * heading face and a body face can each keep their own.
 */
export const TYPE_TRACKING = {
  h1: -0.02,
  h2: -0.018,
  h3: -0.015,
  h4: -0.01,
  h5: -0.005,
  h6: 0,
  lg: -0.01,
  base: 0,
  sm: 0,
  xs: 0,
} as const satisfies Record<TypeStyle, number>

/**
 * Tracking for Inter without its optical-size axis: React Native's static
 * cuts, and copy-in projects, whose installer can't ask for the axis.
 */
export const STATIC_INTER_TRACKING = 2

/** The styles `Text` draws in the heading face (`font-heading`). */
export const HEADING_FACE_STYLES = [
  "h1",
  "h2",
  "h3",
  "h4",
] as const satisfies readonly TypeStyle[]

function isHeadingFace(style: TypeStyle) {
  return HEADING_FACE_STYLES.some((heading) => heading === style)
}

/** The weight each style sets: headings are semibold, text is regular. */
export const TYPE_WEIGHT = {
  h1: 600,
  h2: 600,
  h3: 600,
  h4: 600,
  h5: 600,
  h6: 600,
  lg: 400,
  base: 400,
  sm: 400,
  xs: 400,
} as const satisfies Record<TypeStyle, number>

/**
 * The twelve roles before the styles, kept as aliases so installed components
 * keep working. New code uses the styles.
 */
export const LEGACY_TYPE_ROLES = {
  action: "base",
  label: "base",
  input: "base",
  body: "base",
  helper: "sm",
  caption: "sm",
  mark: "xs",
  lead: "lg",
  subtitle: "h4",
  title: "h3",
  page: "h1",
  metric: "h1",
} as const satisfies Record<string, TypeStyle>

const STYLE_ENTRIES = [
  ...TYPE_STYLES.map((style) => [style, style] as const),
  ...Object.entries(LEGACY_TYPE_ROLES),
] as ReadonlyArray<readonly [string, TypeStyle]>

/**
 * Each style's tracking, scaled by its face's factor. The factor resolves
 * where these are declared, so a scope that changes it declares them again.
 */
export function getWebTrackingVariables(): Record<string, string> {
  return Object.fromEntries(
    STYLE_ENTRIES.map(([name, style]) => {
      const tracking = TYPE_TRACKING[style]
      return [
        `type-${name}-tracking`,
        tracking === 0
          ? "0em"
          : isHeadingFace(style)
            ? `calc(var(--font-heading-tracking, var(--font-tracking, 1)) * ${tracking}em)`
            : `calc(var(--font-tracking, 1) * ${tracking}em)`,
      ]
    })
  )
}

/** Browsers inherit a unitless line height. Native Text needs logical units. */
export function getWebTypeVariables(
  rung: TypeRung,
  code: CodeStep
): Record<string, string> {
  const [codeSize, codeLine] = CODE_SCALE[code]
  return {
    ...Object.fromEntries(
      STYLE_ENTRIES.flatMap(([name, style]) => {
        const [size, lineHeight] = TYPE_SCALE[style][rung]
        return [
          [`type-${name}-size`, `${size / 16}rem`],
          [`type-${name}-leading`, String(lineHeight / size)],
        ]
      })
    ),
    ...getWebTrackingVariables(),
    "type-code-size": `${codeSize / 16}rem`,
    "type-code-leading": String(codeLine / codeSize),
  }
}

/**
 * React Native's letter spacing is in points, at the style's own size. Its
 * Inter has no optical sizes, so it takes the tracking twice.
 */
export function getNativeTypeVariables(
  rung: TypeRung,
  code: CodeStep
): Record<string, number> {
  const [codeSize, codeLine] = CODE_SCALE[code]
  return {
    ...Object.fromEntries(
      STYLE_ENTRIES.flatMap(([name, style]) => {
        const [size, lineHeight] = TYPE_SCALE[style][rung]
        return [
          [`--type-${name}-size`, size],
          [`--type-${name}-leading`, lineHeight],
          [
            `--type-${name}-tracking`,
            Number(
              (TYPE_TRACKING[style] * STATIC_INTER_TRACKING * size).toFixed(2)
            ),
          ],
        ]
      })
    ),
    "--type-code-size": codeSize,
    "--type-code-leading": codeLine,
  }
}
