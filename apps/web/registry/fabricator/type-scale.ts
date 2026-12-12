// Size and line height travel together. The last two columns are the larger
// device rungs on native; a tablet's default uses the same text as a phone.
type Metrics = readonly [size: number, lineHeight: number]
type Rungs = readonly [Metrics, Metrics, Metrics, Metrics, Metrics]
export type TypeRung = 0 | 1 | 2 | 3 | 4

export const TYPE_SCALE = {
  action: [
    [13, 16],
    [14, 18],
    [15, 20],
    [16, 22],
    [17, 24],
  ],
  label: [
    [13, 18],
    [14, 20],
    [15, 21],
    [16, 22],
    [17, 24],
  ],
  input: [
    [13, 18],
    [14, 20],
    [16, 22],
    [17, 24],
    [18, 26],
  ],
  body: [
    [13, 18],
    [14, 20],
    [15, 22],
    [16, 24],
    [17, 25],
  ],
  helper: [
    [12, 17],
    [13, 19],
    [14, 20],
    [15, 22],
    [16, 24],
  ],
  caption: [
    [12, 16],
    [12, 16],
    [13, 18],
    [14, 20],
    [14, 20],
  ],
  mark: [
    [11, 14],
    [12, 16],
    [13, 18],
    [13, 18],
    [13, 18],
  ],
  subtitle: [
    [15, 20],
    [16, 22],
    [17, 23],
    [18, 24],
    [19, 26],
  ],
  title: [
    [18, 24],
    [20, 26],
    [21, 27],
    [22, 28],
    [24, 30],
  ],
  page: [
    [22, 28],
    [26, 32],
    [28, 34],
    [30, 36],
    [32, 38],
  ],
  lead: [
    [14, 20],
    [15, 22],
    [16, 24],
    [17, 25],
    [18, 27],
  ],
  metric: [
    [28, 32],
    [32, 36],
    [36, 40],
    [40, 44],
    [40, 44],
  ],
} as const satisfies Record<string, Rungs>

/** Browsers inherit a unitless line height. Native Text needs logical units. */
export function getWebTypeVariables(rung: TypeRung): Record<string, string> {
  return Object.fromEntries(
    Object.entries(TYPE_SCALE).flatMap(([role, scale]) => {
      const [size, lineHeight] = scale[rung]
      return [
        [`type-${role}-size`, `${size / 16}rem`],
        [`type-${role}-leading`, String(lineHeight / size)],
      ]
    })
  )
}

export function getNativeTypeVariables(rung: TypeRung): Record<string, number> {
  return Object.fromEntries(
    Object.entries(TYPE_SCALE).flatMap(([role, scale]) => {
      const [size, lineHeight] = scale[rung]
      return [
        [`--type-${role}-size`, size],
        [`--type-${role}-leading`, lineHeight],
      ]
    })
  )
}
