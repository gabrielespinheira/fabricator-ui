// Original Fabricator geometry and motion, shared by CSS and React Native.
// Append variants: native themes persist their index, so existing indices stay put.
export const SPINNER_VALUES = [
  "orbit",
  "ripple",
  "cascade",
  "wave",
  "pulse",
  "braid",
  "ring",
  "comet",
  "bounce",
  "equalizer",
  "flip",
  "scan",
  "quad-swap",
  "quad-fold",
  "tic-tac",
  "bloom",
  "checker",
  "diagonal",
  "triangle",
  "square",
  "rings",
  "hex",
] as const
export type SpinnerVariant = (typeof SPINNER_VALUES)[number]
type ParticleVariant = Exclude<SpinnerVariant, "ring">

export const SPINNERS = [
  {
    value: "orbit",
    label: "Orbit",
    description: "A bright trail travels around a circle of dots.",
  },
  {
    value: "ripple",
    label: "Ripple",
    description: "An expanding wave pushes the matrix outward.",
  },
  {
    value: "cascade",
    label: "Cascade",
    description: "Short columns rain down in staggered bursts.",
  },
  {
    value: "wave",
    label: "Wave",
    description: "Dots ride a travelling sine wave.",
  },
  {
    value: "pulse",
    label: "Pulse",
    description: "A diamond of tiles expands and contracts as one.",
  },
  {
    value: "braid",
    label: "Braid",
    description: "Two strands cross over and under each other.",
  },
  {
    value: "comet",
    label: "Comet",
    description: "A sharp tail chases the square perimeter.",
  },
  {
    value: "bounce",
    label: "Bounce",
    description: "Three dots jump and squash on landing.",
  },
  {
    value: "equalizer",
    label: "Equalizer",
    description: "Bars stretch in syncopated beats.",
  },
  {
    value: "flip",
    label: "Flip",
    description: "Four tiles turn edge-on, then open again.",
  },
  {
    value: "scan",
    label: "Scan",
    description: "A beam sweeps across three columns.",
  },
  {
    value: "quad-swap",
    label: "Quad swap",
    description: "Four tiles trade corners around a 2×2 grid.",
  },
  {
    value: "quad-fold",
    label: "Quad fold",
    description: "A 2×2 grid folds into the centre and opens.",
  },
  {
    value: "tic-tac",
    label: "Tic tac",
    description: "A 3×3 grid lights up one row at a time.",
  },
  {
    value: "bloom",
    label: "Bloom",
    description: "Nine dots burst outward from a 3×3 grid.",
  },
  {
    value: "checker",
    label: "Checker",
    description: "Alternating tiles turn across a 4×4 checkerboard.",
  },
  {
    value: "diagonal",
    label: "Diagonal",
    description: "A wave zips diagonally through a 4×4 grid.",
  },
  {
    value: "triangle",
    label: "Triangle",
    description: "A trail climbs and descends ten triangular tiles.",
  },
  {
    value: "square",
    label: "Square",
    description: "A hollow square of twelve tiles expands and contracts.",
  },
  {
    value: "rings",
    label: "Rings",
    description: "Two concentric dotted circles run in opposite directions.",
  },
  {
    value: "hex",
    label: "Hex",
    description: "Nineteen hexagonal cells swell in a honeycomb wave.",
  },
  { value: "ring", label: "Ring", description: "The classic rotating arc." },
] as const satisfies readonly {
  value: SpinnerVariant
  label: string
  description: string
}[]

export function isSpinnerVariant(value: unknown): value is SpinnerVariant {
  return SPINNER_VALUES.some((variant) => variant === value)
}

/** The pattern a look stores in `--spinner-variant`: its index, orbit otherwise. */
export function resolveSpinnerVariant(stored: string): SpinnerVariant {
  const text = stored.trim()
  if (!/^\d+$/.test(text)) return "orbit"
  return SPINNER_VALUES[Number(text)] ?? "orbit"
}

/**
 * The patterns a spinner mounts. One when `variant` names it or the look's is
 * known; every pattern while it isn't (on the server), where CSS shows the
 * look's and hides the rest.
 */
export function getSpinnerPatterns(
  variant: SpinnerVariant | undefined,
  look: SpinnerVariant | null
): readonly SpinnerVariant[] {
  if (variant) return [variant]
  return look ? [look] : SPINNER_VALUES
}

export function getSpinnerDuration(speed = 1) {
  return 1100 / (Number.isFinite(speed) && speed > 0 ? speed : 1)
}

export function getSpinnerAnimationName(variant: SpinnerVariant) {
  return `fabricator-spinner-${variant}`
}

export function getSpinnerVariables(
  variant: SpinnerVariant
): Record<string, string> {
  return {
    "--spinner-variant": String(SPINNER_VALUES.indexOf(variant)),
    ...Object.fromEntries(
      SPINNER_VALUES.map((value) => [
        `--spinner-${value}`,
        value === variant ? "inline" : "none",
      ])
    ),
    ...Object.fromEntries(
      SPINNER_VALUES.map((value) => [
        `--spinner-${value}-animation`,
        value === variant ? getSpinnerAnimationName(value) : "none",
      ])
    ),
  }
}

export type SpinnerDot = {
  x: number
  y: number
  phase: number
  opacity: number
  width: number
  height: number
  shape: "circle" | "square" | "triangle" | "hexagon"
  travelX: number
  travelY: number
}

function createDot(
  x: number,
  y: number,
  phase: number,
  options: Partial<SpinnerDot> = {}
): SpinnerDot {
  const dot: SpinnerDot = {
    x,
    y,
    phase: ((phase % 1) + 1) % 1,
    opacity: 1,
    width: 2.7,
    height: 2.7,
    shape: "circle",
    travelX: 0,
    travelY: 0,
    ...options,
  }
  // Math functions can differ in their final bits between server and browser engines.
  const round = (value: number) => Number(value.toFixed(6)) + 0
  return {
    ...dot,
    x: round(dot.x),
    y: round(dot.y),
    phase: round(dot.phase),
    travelX: round(dot.travelX),
    travelY: round(dot.travelY),
  }
}

export function getSpinnerPolygonPoints(
  shape: "triangle" | "hexagon",
  width: number,
  height: number
) {
  const points: readonly (readonly [number, number])[] =
    shape === "triangle"
      ? [
          [0.5, 0],
          [1, 1],
          [0, 1],
        ]
      : [
          [0.5, 0],
          [1, 0.25],
          [1, 0.75],
          [0.5, 1],
          [0, 0.75],
          [0, 0.25],
        ]
  return points.map(([x, y]) => `${x * width},${y * height}`).join(" ")
}

// The same 24-unit canvas fits a badge or an empty state. Below 20px,
// trade detail for separation between neighbouring marks.
export const SPINNER_DETAIL_SIZE = 20

export function getSpinnerStroke(compact: boolean) {
  return compact ? 3 : 2.25
}

export const SPINNER_ARC = "M12 3a9 9 0 0 1 7.794 13.5"

function circle(
  count: number,
  radius: number,
  diameter: number,
  direction = 1
) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI
    return createDot(
      12 + Math.sin(angle) * radius,
      12 - Math.cos(angle) * radius,
      (-direction * i) / count,
      { width: diameter, height: diameter }
    )
  })
}

function grid(
  size: number,
  spacing: number,
  draw: (x: number, y: number, col: number, row: number) => SpinnerDot
) {
  return Array.from({ length: size * size }, (_, i) => {
    const col = i % size
    const row = Math.floor(i / size)
    const centre = (size - 1) / 2
    return draw(
      12 + (col - centre) * spacing,
      12 + (row - centre) * spacing,
      col,
      row
    )
  })
}

export function getSpinnerDots(
  variant: ParticleVariant,
  compact = false
): SpinnerDot[] {
  const size = compact ? 3 : 5
  const gap = compact ? 7 : 4.5
  const diameter = compact ? 5 : 3
  const tile = { shape: "square", width: diameter, height: diameter } as const
  switch (variant) {
    case "orbit":
      return compact ? circle(8, 8.5, 4.5) : circle(12, 9, 3.25)
    case "rings":
      return compact
        ? [...circle(4, 3.5, 3.3, -1), ...circle(8, 9, 3.8)]
        : [...circle(6, 4, 2.6, -1), ...circle(12, 8, 2.8)]
    case "ripple":
      return grid(size, compact ? 6.5 : 4, (x, y) =>
        createDot(x, y, -Math.hypot(x - 12, y - 12) / 17, {
          width: diameter,
          height: diameter,
          travelX: (x - 12) * 0.18,
          travelY: (y - 12) * 0.18,
        })
      )
    case "pulse":
      return grid(size, gap, (x, y) =>
        createDot(x, y, 0, {
          ...tile,
          travelX: (x - 12) * 0.08,
          travelY: (y - 12) * 0.08,
        })
      ).filter(
        ({ x, y }) =>
          Math.abs(x - 12) + Math.abs(y - 12) <= (gap * (size - 1)) / 2
      )
    case "comet":
    case "square": {
      const side = variant === "square" && !compact ? 4 : size
      const spacing = side === 4 ? 5 : gap
      const end = side - 1
      return grid(side, spacing, (x, y, col, row) => {
        if (variant === "square")
          return createDot(x, y, 0, {
            ...tile,
            travelX: (x - 12) * 0.16,
            travelY: (y - 12) * 0.16,
          })
        const order =
          row === 0
            ? col
            : col === end
              ? end + row
              : row === end
                ? 3 * end - col
                : 4 * end - row
        return createDot(x, y, -order / (4 * end), tile)
      }).filter(
        ({ x, y }) =>
          Math.max(Math.abs(x - 12), Math.abs(y - 12)) === (spacing * end) / 2
      )
    }
    case "cascade":
      return Array.from({ length: size * 3 }, (_, i) => {
        const col = i % size
        const row = Math.floor(i / size)
        return createDot(
          12 + (col - (size - 1) / 2) * gap,
          5 + row * 7,
          -col * 0.21 - row * 0.19,
          {
            ...tile,
            height: 4.5,
            travelY: 1.75,
          }
        )
      })
    case "wave":
      return Array.from({ length: size }, (_, i) =>
        createDot(12 + (i - (size - 1) / 2) * gap, 12, -i / size, {
          width: diameter,
          height: diameter,
          travelY: compact ? 2.75 : 3.75,
        })
      )
    case "braid": {
      const count = compact ? 3 : 4
      const width = compact ? 4.6 : 3.8
      return Array.from({ length: count * 2 }, (_, i) => {
        const strand = i < count ? 1 : -1
        const col = i % count
        return createDot(
          12 + (col - (count - 1) / 2) * (compact ? 7.5 : 5.5),
          12 - strand * 5,
          -col / (2 * count),
          {
            width,
            height: width,
            travelY: strand * 10,
            opacity: strand === 1 ? 1 : 0.55,
          }
        )
      })
    }
    case "bounce":
      return Array.from({ length: 3 }, (_, i) =>
        createDot(4.5 + i * 7.5, 12, -i * 0.19, {
          travelY: 2.75,
          width: 5,
          height: 5,
        })
      )
    case "equalizer":
      return Array.from({ length: size }, (_, i) =>
        createDot(12 + (i - (size - 1) / 2) * gap, 12, -i * 0.19, {
          ...tile,
          height: 16,
        })
      )
    case "scan":
      return grid(3, 7, (x, y, col) =>
        createDot(x, y, -col / 3, {
          ...tile,
          width: 4.75,
          height: 4.75,
        })
      )
    case "flip":
    case "quad-swap":
    case "quad-fold":
      return grid(2, variant === "quad-swap" ? 9 : 10, (x, y, col, row) =>
        createDot(x, y, variant === "flip" ? (col + row) * 0.14 : 0, {
          shape: "square",
          width: 6.5,
          height: 6.5,
          travelX: variant === "quad-fold" ? 12 - x : 0,
          travelY: variant === "quad-fold" ? 12 - y : 0,
        })
      )
    case "tic-tac":
      return grid(3, 7, (x, y, col, row) =>
        createDot(x, y, -row / 3 - col * 0.035, {
          shape: "square",
          width: 4.8,
          height: 4.8,
        })
      )
    case "bloom":
      return grid(3, 6, (x, y) =>
        createDot(x, y, -Math.hypot(x - 12, y - 12) * 0.045, {
          width: 4.5,
          height: 4.5,
          travelX: (x - 12) * (y === 12 ? 0.5 : 0.1),
          travelY: (y - 12) * (x === 12 ? 0.5 : 0.1),
        })
      )
    case "checker":
    case "diagonal":
      return grid(compact ? 3 : 4, compact ? 7 : 5, (x, y, col, row) =>
        createDot(
          x,
          y,
          variant === "checker"
            ? ((row + col) % 2) * 0.5
            : -(row + col) * (compact ? 0.2 : 0.14),
          { ...tile, width: compact ? 4.8 : 3.5, height: compact ? 4.8 : 3.5 }
        )
      )
    case "triangle": {
      const last = compact ? 2 : 3
      const step = compact ? 8 : 5.5
      // Lift the bounding box slightly to balance the weight of the base.
      return Array.from({ length: last + 1 }, (_, row) =>
        Array.from({ length: row + 1 }, (_, col) => {
          const order =
            col === row
              ? row
              : row === last
                ? 2 * last - col
                : col === 0
                  ? 3 * last - row
                  : 1.5 * last
          return createDot(
            12 + (col - row / 2) * step,
            3.5 + row * (15 / last),
            -order / (3 * last),
            {
              shape: "triangle",
              width: compact ? 6 : 4.25,
              height: compact ? 5.25 : 3.8,
            }
          )
        })
      ).flat()
    }
    case "hex": {
      const radius = compact ? 1 : 2
      const step = compact ? 7 : 4.5
      return Array.from({ length: 2 * radius + 1 }, (_, row) => {
        const r = row - radius
        return Array.from(
          { length: 2 * radius + 1 - Math.abs(r) },
          (_, col) => {
            const dx = (col - radius + Math.abs(r) / 2) * step
            const dy = (r * step * Math.sqrt(3)) / 2
            return createDot(
              12 + dx,
              12 + dy,
              Math.atan2(dy, dx) / (2 * Math.PI),
              {
                shape: "hexagon",
                width: compact ? 5.25 : 3.4,
                height: compact ? 6 : 3.9,
              }
            )
          }
        )
      }).flat()
    }
  }
}

// A still frame keeps the whole silhouette visible, even for dots in phase.
export function getSpinnerOpacity(dot: SpinnerDot) {
  "worklet"
  return 0.6 + dot.phase * 0.4
}

export type SpinnerFrame = {
  at: number
  opacity: number
  scaleX: number
  scaleY: number
  translateX: number
  translateY: number
  rotation: number
}
export type SpinnerMotion = readonly [
  SpinnerFrame,
  SpinnerFrame,
  ...SpinnerFrame[],
]

function frame(
  at: number,
  values: Partial<Omit<SpinnerFrame, "at">> = {}
): SpinnerFrame {
  return {
    at,
    opacity: 1,
    scaleX: 1,
    scaleY: 1,
    translateX: 0,
    translateY: 0,
    rotation: 0,
    ...values,
  }
}

function swell(at: number, opacity: number, scale: number, travel = 0) {
  return frame(at, {
    opacity,
    scaleX: scale,
    scaleY: scale,
    translateX: travel,
    translateY: travel,
  })
}

function waveFrame(index: number) {
  const y = Number(Math.sin((index * Math.PI) / 8).toFixed(4))
  return frame(index / 16, { translateY: -y, opacity: 0.8 + y * 0.2 })
}

const MOTIONS = {
  orbit: [
    frame(0),
    frame(0.08, { opacity: 0.94 }),
    frame(0.42, { opacity: 0.42 }),
    frame(0.8, { opacity: 0.22 }),
    frame(0.9, { opacity: 0.22 }),
    frame(1),
  ],
  ripple: [
    swell(0, 0.38, 0.82),
    swell(0.22, 1, 1, 0.35),
    swell(0.56, 0.64, 0.92, 1),
    swell(0.82, 0.35, 0.8, 0.45),
    swell(1, 0.38, 0.82),
  ],
  cascade: [
    frame(0, { opacity: 0.32, translateY: -1, scaleY: 0.65 }),
    frame(0.26, { opacity: 0.85, translateY: -0.35 }),
    frame(0.46, { translateY: 0.4 }),
    frame(0.72, { opacity: 0.4, translateY: 1, scaleY: 0.75 }),
    frame(1, { opacity: 0.32, translateY: -1, scaleY: 0.65 }),
  ],
  wave: [
    waveFrame(0),
    waveFrame(1),
    ...Array.from({ length: 15 }, (_, i) => waveFrame(i + 2)),
  ],
  pulse: [
    swell(0, 0.58, 0.86, -0.5),
    swell(0.15, 0.7, 0.9),
    swell(0.38, 1, 1, 1),
    swell(0.55, 0.94, 1, 0.9),
    swell(0.88, 0.58, 0.86, -0.5),
    swell(1, 0.58, 0.86, -0.5),
  ],
  braid: [
    frame(0),
    frame(0.125, { translateY: 0.15 }),
    frame(0.25, { translateY: 0.5 }),
    frame(0.375, { translateY: 0.85 }),
    frame(0.5, { translateY: 1 }),
    frame(0.625, { translateY: 0.85 }),
    frame(0.75, { translateY: 0.5 }),
    frame(0.875, { translateY: 0.15 }),
    frame(1),
  ],
  comet: [
    swell(0, 1, 1.08),
    swell(0.14, 0.85, 1),
    swell(0.42, 0.32, 0.88),
    swell(0.91, 0.24, 0.82),
    swell(1, 1, 1.08),
  ],
  bounce: [
    frame(0, { translateY: 0.45, opacity: 0.55 }),
    frame(0.1, { translateY: -0.52, opacity: 0.88 }),
    frame(0.2, { translateY: -0.95 }),
    frame(0.25, { translateY: -1 }),
    frame(0.3, { translateY: -0.95 }),
    frame(0.4, { translateY: -0.52, opacity: 0.88 }),
    frame(0.5, { translateY: 0.45, opacity: 0.55, scaleY: 0.88, scaleX: 1.08 }),
    frame(0.58, { translateY: 0.45, opacity: 0.55 }),
    frame(1, { translateY: 0.45, opacity: 0.55 }),
  ],
  equalizer: [
    frame(0, { scaleY: 0.32, opacity: 0.65 }),
    frame(0.22),
    frame(0.47, { scaleY: 0.42, opacity: 0.76 }),
    frame(0.72, { scaleY: 0.78 }),
    frame(1, { scaleY: 0.32, opacity: 0.65 }),
  ],
  flip: [
    frame(0),
    frame(0.25, { rotation: 90, scaleX: 0.32, opacity: 0.64 }),
    frame(0.5, { rotation: 180 }),
    frame(0.75, { rotation: 270, scaleX: 0.32, opacity: 0.64 }),
    frame(1, { rotation: 360 }),
  ],
  scan: [
    frame(0),
    frame(0.25, { opacity: 0.32 }),
    frame(0.5, { opacity: 0.24 }),
    frame(0.75, { opacity: 0.32 }),
    frame(1),
  ],
  "quad-swap": [
    frame(0),
    frame(0.08, { rotation: 6 }),
    frame(0.25, { rotation: 90 }),
    frame(0.42, { rotation: 174 }),
    frame(0.5, { rotation: 180 }),
    frame(0.58, { rotation: 186 }),
    frame(0.75, { rotation: 270 }),
    frame(0.92, { rotation: 354 }),
    frame(1, { rotation: 360 }),
  ],
  "quad-fold": [
    swell(0, 1, 1),
    swell(0.18, 1, 0.98, 0.04),
    frame(0.38, {
      scaleX: 0.46,
      scaleY: 0.9,
      translateX: 0.46,
      translateY: 0.14,
      opacity: 0.8,
    }),
    swell(0.5, 0.76, 0.5, 0.44),
    frame(0.62, {
      scaleY: 0.46,
      scaleX: 0.9,
      translateY: 0.46,
      translateX: 0.14,
      opacity: 0.8,
    }),
    swell(0.82, 1, 0.98, 0.04),
    swell(1, 1, 1),
  ],
  "tic-tac": [
    frame(0, { opacity: 0.34, scaleX: 0.65 }),
    frame(0.2),
    frame(0.48, { opacity: 0.72, scaleX: 0.9 }),
    frame(0.8, { opacity: 0.34, scaleX: 0.65 }),
    frame(1, { opacity: 0.34, scaleX: 0.65 }),
  ],
  bloom: [
    swell(0, 0.44, 0.8),
    swell(0.22, 1, 1, 0.45),
    swell(0.45, 0.88, 0.92, 1),
    swell(0.72, 0.38, 0.77, 0.5),
    swell(1, 0.44, 0.8),
  ],
  checker: [
    frame(0),
    frame(0.25, { opacity: 0.78, scaleX: 0.8, scaleY: 0.8, rotation: 90 }),
    frame(0.5, { opacity: 0.4, scaleX: 0.3, scaleY: 0.3, rotation: 180 }),
    frame(0.75, { opacity: 0.78, scaleX: 0.8, scaleY: 0.8, rotation: 270 }),
    frame(1, { rotation: 360 }),
  ],
  diagonal: [
    swell(0, 0.32, 0.76),
    swell(0.23, 1, 1.05),
    swell(0.42, 0.82, 1),
    swell(0.78, 0.32, 0.76),
    swell(1, 0.32, 0.76),
  ],
  triangle: [
    swell(0, 1, 1),
    swell(0.2, 0.88, 1),
    swell(0.52, 0.42, 0.92),
    swell(0.87, 0.34, 0.9),
    swell(1, 1, 1),
  ],
  square: [
    swell(0, 0.58, 0.84, -1),
    swell(0.16, 0.68, 0.9, -0.75),
    swell(0.4, 0.96, 1, 0.8),
    swell(0.5, 1, 1, 1),
    swell(0.6, 0.96, 1, 0.8),
    swell(0.84, 0.68, 0.9, -0.75),
    swell(1, 0.58, 0.84, -1),
  ],
  rings: [
    swell(0, 1, 1),
    swell(0.22, 0.86, 1),
    swell(0.64, 0.32, 0.86),
    swell(0.85, 0.28, 0.84),
    swell(1, 1, 1),
  ],
  hex: [
    swell(0, 0.32, 0.8),
    swell(0.26, 1, 1),
    swell(0.55, 0.76, 0.94),
    swell(0.9, 0.32, 0.8),
    swell(1, 0.32, 0.8),
  ],
} satisfies Record<ParticleVariant, SpinnerMotion>

export function getSpinnerMotion(variant: ParticleVariant): SpinnerMotion {
  return MOTIONS[variant]
}

/** Linear sampling of the exact CSS keyframes. */
export function getSpinnerFrame(
  motion: SpinnerMotion,
  phase: number
): SpinnerFrame {
  let previous = motion[0]
  for (const next of motion.slice(1)) {
    if (phase > next.at) {
      previous = next
      continue
    }
    const progress = (phase - previous.at) / (next.at - previous.at)
    return {
      at: phase,
      opacity: previous.opacity + (next.opacity - previous.opacity) * progress,
      scaleX: previous.scaleX + (next.scaleX - previous.scaleX) * progress,
      scaleY: previous.scaleY + (next.scaleY - previous.scaleY) * progress,
      translateX:
        previous.translateX +
        (next.translateX - previous.translateX) * progress,
      translateY:
        previous.translateY +
        (next.translateY - previous.translateY) * progress,
      rotation:
        previous.rotation + (next.rotation - previous.rotation) * progress,
    }
  }
  return previous
}

/**
 * A dot's keyframes in the order one shared clock reaches them. The dot starts
 * `phase` into the cycle, so its frames wrap round the end of the clock.
 */
export function getSpinnerTimeline(
  motion: SpinnerMotion,
  phase: number
): readonly SpinnerFrame[] {
  const start = getSpinnerFrame(motion, phase)
  return [
    { ...start, at: 0 },
    ...motion
      .filter((state) => state.at > phase)
      .map((state) => ({ ...state, at: state.at - phase })),
    ...motion
      .filter((state) => state.at < phase)
      .map((state) => ({ ...state, at: state.at + 1 - phase })),
    ...(phase > 0 ? [{ ...start, at: 1 }] : []),
  ]
}

// Loading cycles stay independent of UI transition speeds, and keep turning
// under Reduce Motion: a still spinner reads as a frozen page.
export const SPINNER_STYLES =
  Object.entries(MOTIONS)
    .map(
      ([variant, motion]) => `
@keyframes fabricator-spinner-${variant} {
${motion.map((state) => `${state.at * 100}% { opacity: ${state.opacity}; transform: translate(calc(var(--spinner-travel-x, 0px) * ${state.translateX}), calc(var(--spinner-travel-y, 0px) * ${state.translateY})) rotate(${state.rotation}deg) scale(${state.scaleX}, ${state.scaleY}); }`).join("\n")}
}`
    )
    .join("\n") +
  `
@keyframes fabricator-spinner-ring { to { transform: rotate(360deg); } }
[data-slot="spinner-dot"] { transform-box: fill-box; transform-origin: center; }
[data-variant="quad-swap"] [data-slot="spinner-dot"] { transform-box: view-box; }
[data-unseen] [data-spinner-motion] { animation-play-state: paused; }
[data-animated="false"] [data-spinner-motion],
[data-motion="off"] [data-spinner-motion] { animation: none !important; }
`
