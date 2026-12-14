/** The page reveals, in the order the docs offer them. */
export const THEME_TOGGLE_TRANSITIONS = [
  "circle",
  "rectangle",
  "wipe",
  "square",
  "diamond",
  "hexagon",
  "triangle",
  "blinds",
  "fade",
  "none",
] as const
/** `variant` predates `transition`; `circle-blur` is `circle` with `blur`. */
export const THEME_TOGGLE_VARIANTS = [
  "rectangle",
  "circle",
  "circle-blur",
  "blinds",
  "square",
  "diamond",
  "hexagon",
  "triangle",
  "wipe",
  "fade",
  "none",
] as const
export const THEME_TOGGLE_STARTS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "center",
  "bottom-up",
  "trigger",
] as const
export type ThemeToggleTransition = (typeof THEME_TOGGLE_TRANSITIONS)[number]
export type ThemeToggleVariant = (typeof THEME_TOGGLE_VARIANTS)[number]
export type ThemeToggleStart = (typeof THEME_TOGGLE_STARTS)[number]
export type ThemeToggleTheme = "light" | "dark"

/** What a person picks; `system` follows the device. In the tabs' order. */
export const THEME_PREFERENCES = ["light", "dark", "system"] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export function getThemePreference(value: string): ThemePreference | undefined {
  return THEME_PREFERENCES.find((preference) => preference === value)
}

export function getResolvedTheme(
  preference: ThemePreference,
  systemTheme: ThemeToggleTheme
): ThemeToggleTheme {
  return preference === "system" ? systemTheme : preference
}

/** The tab an arrow key moves to, or null for a key the tabs leave alone. */
export function getThemePreferenceStep(key: string, index: number) {
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null
  const count = THEME_PREFERENCES.length
  return (index + (key === "ArrowRight" ? 1 : count - 1)) % count
}

class ThemeToggleGeometryError extends Error {
  override name = "ThemeToggleGeometryError"
}

export type ThemeToggleRectangle = {
  left: number
  top: number
  width: number
  height: number
}

export function getThemeToggleOrigin(
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle
) {
  "worklet"
  if (start === "trigger") {
    return trigger
      ? {
          x: trigger.left + trigger.width / 2,
          y: trigger.top + trigger.height / 2,
        }
      : { x: width / 2, y: height / 2 }
  }
  return {
    x:
      start === "center" || start === "bottom-up"
        ? width / 2
        : start.endsWith("right")
          ? width
          : 0,
    y: start === "center" ? height / 2 : start.startsWith("top") ? 0 : height,
  }
}

export function getThemeToggleReveal(
  variant: ThemeToggleVariant,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle
) {
  const origin = getThemeToggleOrigin(start, width, height, trigger)
  if (variant === "circle-blur") {
    const position = `${(origin.x / width) * 100}% ${(origin.y / height) * 100}%`
    return {
      from: `circle(0% at ${position})`,
      to: `circle(150% at ${position})`,
      hasBlur: true,
    }
  }
  if (variant === "circle") {
    const radius = Math.ceil(
      Math.hypot(
        Math.max(origin.x, width - origin.x),
        Math.max(origin.y, height - origin.y)
      )
    )
    return {
      from: `circle(0px at ${origin.x}px ${origin.y}px)`,
      to: `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
      hasBlur: false,
    }
  }
  if (variant === "blinds" || variant === "wipe") {
    const geometry = getThemeToggleGeometry(
      variant,
      start,
      width,
      height,
      trigger
    )
    const clip = (progress: number) =>
      geometry.kind === "inset"
        ? getThemeToggleInset(geometry, progress)
        : `path('${getThemeTogglePath(geometry, progress)}')`
    return { from: clip(0), to: clip(1), hasBlur: false }
  }
  if (variant === "fade" || variant === "none") {
    return {
      from: "inset(0% 0% 0% 0%)",
      to: "inset(0% 0% 0% 0%)",
      hasBlur: false,
    }
  }

  if (variant !== "rectangle") {
    const shape = getThemeTogglePolygon(variant, origin, width, height, 0)
    const point = `${(origin.x / width) * 100}% ${(origin.y / height) * 100}%`
    return {
      from: `polygon(${shape.vertices.map(() => point).join(", ")})`,
      to: `polygon(${shape.vertices.map(({ x, y }) => `${(x / width) * 100}% ${(y / height) * 100}%`).join(", ")})`,
      hasBlur: false,
    }
  }

  if (start === "trigger") {
    return {
      from: `inset(${origin.y}px ${width - origin.x}px ${height - origin.y}px ${origin.x}px)`,
      to: "inset(0px 0px 0px 0px)",
      hasBlur: false,
    }
  }
  const insets: Record<Exclude<ThemeToggleStart, "trigger">, string> = {
    "top-left": "0% 100% 100% 0%",
    "top-right": "0% 0% 100% 100%",
    "bottom-left": "100% 100% 0% 0%",
    "bottom-right": "100% 0% 0% 100%",
    center: "50% 50% 50% 50%",
    "bottom-up": "100% 0% 0% 0%",
  }
  return {
    from: `inset(${insets[start]})`,
    to: "inset(0% 0% 0% 0%)",
    hasBlur: false,
  }
}

export function getThemeToggleFrames(
  variant: ThemeToggleVariant,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle
) {
  if (variant === "blinds") {
    const geometry = getThemeToggleGeometry(
      variant,
      start,
      width,
      height,
      trigger
    )
    return getThemeToggleBlindsFrames(geometry)
  }
  const reveal = getThemeToggleReveal(variant, start, width, height, trigger)
  if (variant === "circle-blur") {
    return [
      { clipPath: reveal.from, filter: "blur(8px)" },
      { clipPath: reveal.to, filter: "blur(0px)" },
    ]
  }
  return [
    { clipPath: reveal.from, opacity: 0, offset: 0 },
    { opacity: 1, offset: 0.25 },
    { clipPath: reveal.to, opacity: 1, offset: 1 },
  ]
}

/** Custom properties can be serialized as seconds by the CSS compiler. */
export function getThemeToggleDuration(value: string, scale: number) {
  const time = value.trim()
  const unit = time.endsWith("ms") ? 1 : time.endsWith("s") ? 1000 : 1
  return Number.parseFloat(time) * unit * scale
}

export const THEME_TOGGLE_PROGRESS = "--fabricator-theme-progress"

type ThemeTogglePoint = { x: number; y: number }
type ThemeTogglePolygonVariant =
  | "rectangle"
  | "square"
  | "diamond"
  | "hexagon"
  | "triangle"

function getThemeTogglePolygon(
  variant: ThemeTogglePolygonVariant,
  origin: ThemeTogglePoint,
  width: number,
  height: number,
  feather: number
) {
  const aspect = variant === "rectangle" ? width / height : 1
  const count = variant === "triangle" ? 3 : 6
  const vertices =
    variant === "square" || variant === "rectangle"
      ? [
          { x: -aspect, y: -1 },
          { x: aspect, y: -1 },
          { x: aspect, y: 1 },
          { x: -aspect, y: 1 },
        ]
      : variant === "diamond"
        ? [
            { x: 0, y: -1 },
            { x: 1, y: 0 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
          ]
        : Array.from({ length: count }, (_, index) => {
            const angle = -Math.PI / 2 + (index * Math.PI * 2) / count
            return { x: Math.cos(angle), y: Math.sin(angle) }
          })
  const planes = vertices.map((point, index) => {
    const next = vertices[(index + 1) % vertices.length]
    if (!next)
      throw new ThemeToggleGeometryError("Missing theme reveal polygon vertex")
    const length = Math.hypot(next.x - point.x, next.y - point.y)
    const x = (next.y - point.y) / length
    const y = (point.x - next.x) / length
    return { x, y, extent: x * point.x + y * point.y }
  })
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ]
  const scale = Math.max(
    ...planes.flatMap((plane) =>
      corners.map(
        (point) =>
          (plane.x * (point.x - origin.x) +
            plane.y * (point.y - origin.y) +
            feather +
            1) /
          plane.extent
      )
    )
  )
  return {
    kind: "polygon" as const,
    origin,
    feather,
    vertices: vertices.map((point) => ({
      x: origin.x + point.x * scale,
      y: origin.y + point.y * scale,
    })),
    planes: planes.map((plane) => ({ ...plane, extent: plane.extent * scale })),
  }
}

/** Convex geometry shared by the sharp fallback and the feathered masks. */
export function getThemeToggleShape(
  variant: ThemeToggleVariant,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle,
  /** Width of the soft edge in pixels; the legacy variants pick their own. */
  edge?: number
) {
  if (
    variant === "blinds" ||
    variant === "wipe" ||
    variant === "fade" ||
    variant === "none"
  )
    return null
  const origin = getThemeToggleOrigin(start, width, height, trigger)
  const feather =
    edge ??
    (variant === "circle"
      ? 0
      : Math.max(16, Math.min(32, Math.min(width, height) * 0.035)))
  if (variant === "circle" || variant === "circle-blur")
    return {
      kind: "circle" as const,
      origin,
      feather,
      radius: Math.hypot(
        Math.max(origin.x, width - origin.x),
        Math.max(origin.y, height - origin.y)
      ),
    }
  return getThemeTogglePolygon(variant, origin, width, height, feather)
}

function getThemeToggleFadeStops(
  base: number,
  extent: number,
  feather: number
) {
  const round = (value: number) => Number(value.toFixed(6))
  const edge = `${round(base)}% + var(${THEME_TOGGLE_PROGRESS}, 0) * ${round(extent)}%`
  return [
    `#000 calc(${edge} - ${round(feather)}%)`,
    `#000e calc(${edge} - ${round(feather * 0.75)}%)`,
    `#0008 calc(${edge} - ${round(feather * 0.5)}%)`,
    `#0002 calc(${edge} - ${round(feather * 0.25)}%)`,
    `#0000 calc(${edge})`,
  ].join(", ")
}

/** Fade alpha at the moving boundary; never filter the page's text. */
export function getThemeToggleMask(
  variant: ThemeToggleVariant,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle,
  edge?: number
) {
  if (variant === "circle-blur") return null
  const shape = getThemeToggleShape(
    variant,
    start,
    width,
    height,
    trigger,
    edge
  )
  if (!shape) return null
  if (shape.kind === "circle") {
    const stops = getThemeToggleFadeStops(
      0,
      ((shape.radius + shape.feather + 1) / shape.radius) * 100,
      (shape.feather / shape.radius) * 100
    )
    return {
      shape,
      composite: "add",
      image: `radial-gradient(circle farthest-corner at ${(shape.origin.x / width) * 100}% ${(shape.origin.y / height) * 100}%, ${stops})`,
    }
  }
  const gradients = shape.planes.map((plane) => {
    const length = Math.abs(plane.x) * width + Math.abs(plane.y) * height
    const base =
      length / 2 +
      plane.x * (shape.origin.x - width / 2) +
      plane.y * (shape.origin.y - height / 2)
    const stops = getThemeToggleFadeStops(
      (base / length) * 100,
      (plane.extent / length) * 100,
      (shape.feather / length) * 100
    )
    const angle = (Math.atan2(plane.x, -plane.y) * 180) / Math.PI
    return `linear-gradient(${angle}deg, ${stops})`
  })
  return { shape, composite: "intersect", image: gradients.join(", ") }
}

/** `transition` wins over the older `variant`; `circle-blur` turns blur on. */
export function getThemeToggleTransition({
  transition,
  variant,
  blur,
}: {
  transition?: ThemeToggleTransition
  variant?: ThemeToggleVariant
  blur?: boolean
}): { transition: ThemeToggleTransition; blur: boolean } {
  const legacy = variant === "circle-blur" ? "circle" : variant
  return {
    transition: transition ?? legacy ?? "circle",
    blur: blur ?? (transition === undefined && variant === "circle-blur"),
  }
}

/** The soft edge a blurred reveal draws, in pixels. */
export function getThemeToggleEdge(width: number, height: number) {
  return Math.round(Math.max(24, Math.min(64, Math.min(width, height) * 0.06)))
}

type ThemeToggleInsets = {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * The covered region, as plain data a Reanimated worklet can read: the web
 * reveal clips the new theme to it, the native reveal paints it.
 */
export type ThemeToggleGeometry =
  | { kind: "circle"; x: number; y: number; radius: number }
  | {
      kind: "polygon"
      x: number
      y: number
      vertices: ThemeTogglePoint[]
    }
  | {
      kind: "inset"
      width: number
      height: number
      from: ThemeToggleInsets
    }
  | {
      kind: "blinds"
      width: number
      height: number
      axis: "x" | "y"
      slats: { start: number; end: number; anchor: number; delay: number }[]
    }
  | { kind: "fill"; width: number; height: number }

export function getThemeToggleGeometry(
  variant: ThemeToggleVariant,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger?: ThemeToggleRectangle
): ThemeToggleGeometry {
  const origin = getThemeToggleOrigin(start, width, height, trigger)
  if (variant === "circle" || variant === "circle-blur")
    return {
      kind: "circle",
      ...origin,
      radius: Math.ceil(
        Math.hypot(
          Math.max(origin.x, width - origin.x),
          Math.max(origin.y, height - origin.y)
        )
      ),
    }
  if (variant === "fade" || variant === "none")
    return { kind: "fill", width, height }
  if (variant === "rectangle")
    return {
      kind: "inset",
      width,
      height,
      from:
        start === "bottom-up"
          ? { top: height, right: 0, bottom: 0, left: 0 }
          : {
              top: origin.y,
              right: width - origin.x,
              bottom: height - origin.y,
              left: origin.x,
            },
    }
  if (variant === "wipe") {
    const none = { top: 0, right: 0, bottom: 0, left: 0 }
    return {
      kind: "inset",
      width,
      height,
      from:
        start === "bottom-up"
          ? { ...none, top: height }
          : start === "center"
            ? { ...none, left: width / 2, right: width / 2 }
            : origin.x <= width / 2
              ? { ...none, right: width }
              : { ...none, left: width },
    }
  }
  if (variant === "blinds") {
    // Slats run across the page; bottom-up turns them sideways so they rise.
    const axis = start === "bottom-up" ? "y" : "x"
    const size = axis === "x" ? width : height
    const point = axis === "x" ? origin.x : origin.y
    const count = Math.max(6, Math.min(14, Math.round(size / 96)))
    return {
      kind: "blinds",
      width,
      height,
      axis,
      slats: Array.from({ length: count }, (_, index) => {
        const slatStart = (index * size) / count
        const slatEnd = ((index + 1) * size) / count
        const anchor = Math.max(slatStart, Math.min(slatEnd, point))
        return {
          start: slatStart,
          end: slatEnd,
          anchor,
          delay: (Math.abs(anchor - point) / size) * 0.45,
        }
      }),
    }
  }
  return {
    kind: "polygon",
    ...origin,
    vertices: getThemeTogglePolygon(variant, origin, width, height, 0).vertices,
  }
}

function formatThemeToggleNumber(value: number) {
  "worklet"
  return String(Math.round(value * 100) / 100)
}

function getThemeToggleRectanglePath(
  left: number,
  top: number,
  right: number,
  bottom: number
) {
  "worklet"
  const f = formatThemeToggleNumber
  return `M${f(left)} ${f(top)}L${f(right)} ${f(top)}L${f(right)} ${f(bottom)}L${f(left)} ${f(bottom)}Z`
}

/** The covered region at a progress from 0 to 1, as an SVG path. */
export function getThemeTogglePath(
  geometry: ThemeToggleGeometry,
  progress: number
) {
  "worklet"
  const f = formatThemeToggleNumber
  if (geometry.kind === "circle") {
    const radius = geometry.radius * progress
    return `M${f(geometry.x - radius)} ${f(geometry.y)}a${f(radius)} ${f(radius)} 0 1 0 ${f(radius * 2)} 0a${f(radius)} ${f(radius)} 0 1 0 ${f(-radius * 2)} 0Z`
  }
  if (geometry.kind === "polygon") {
    let path = ""
    for (let index = 0; index < geometry.vertices.length; index++) {
      const vertex = geometry.vertices[index]
      if (!vertex) continue
      const x = geometry.x + (vertex.x - geometry.x) * progress
      const y = geometry.y + (vertex.y - geometry.y) * progress
      path += `${index === 0 ? "M" : "L"}${f(x)} ${f(y)}`
    }
    return `${path}Z`
  }
  if (geometry.kind === "inset") {
    const rest = 1 - progress
    return getThemeToggleRectanglePath(
      geometry.from.left * rest,
      geometry.from.top * rest,
      geometry.width - geometry.from.right * rest,
      geometry.height - geometry.from.bottom * rest
    )
  }
  if (geometry.kind === "blinds") {
    let path = ""
    for (const slat of geometry.slats) {
      const opening = Math.max(
        0,
        Math.min(1, (progress - slat.delay) / (1 - slat.delay))
      )
      const from = slat.anchor + (slat.start - slat.anchor) * opening
      const to = slat.anchor + (slat.end - slat.anchor) * opening
      path +=
        geometry.axis === "x"
          ? getThemeToggleRectanglePath(from, 0, to, geometry.height)
          : getThemeToggleRectanglePath(0, from, geometry.width, to)
    }
    return path
  }
  return getThemeToggleRectanglePath(0, 0, geometry.width, geometry.height)
}

function getThemeToggleInset(
  geometry: Extract<ThemeToggleGeometry, { kind: "inset" }>,
  progress: number
) {
  const rest = 1 - progress
  const { top, right, bottom, left } = geometry.from
  return `inset(${[top, right, bottom, left].map((value) => `${formatThemeToggleNumber(value * rest)}px`).join(" ")})`
}

function getThemeToggleBlindsFrames(geometry: ThemeToggleGeometry) {
  return Array.from({ length: 25 }, (_, index) => ({
    clipPath: `path('${getThemeTogglePath(geometry, index / 24)}')`,
    offset: index / 24,
  }))
}

function getThemeToggleClip(geometry: ThemeToggleGeometry, progress: number) {
  const f = formatThemeToggleNumber
  if (geometry.kind === "circle")
    return `circle(${f(geometry.radius * progress)}px at ${f(geometry.x)}px ${f(geometry.y)}px)`
  if (geometry.kind === "inset") return getThemeToggleInset(geometry, progress)
  if (geometry.kind === "polygon")
    return `polygon(${geometry.vertices
      .map(
        (vertex) =>
          `${f(geometry.x + (vertex.x - geometry.x) * progress)}px ${f(geometry.y + (vertex.y - geometry.y) * progress)}px`
      )
      .join(", ")})`
  return `path('${getThemeTogglePath(geometry, progress)}')`
}

// Each side that moves fades from clear to opaque over `edge` pixels, and
// travels past the viewport by that much so the last frame is fully opaque.
function getThemeToggleInsetMask(
  geometry: Extract<ThemeToggleGeometry, { kind: "inset" }>,
  edge: number
) {
  const directions = {
    left: "to right",
    right: "to left",
    top: "to bottom",
    bottom: "to top",
  } as const
  const gradients = (Object.keys(directions) as (keyof typeof directions)[])
    .filter((side) => geometry.from[side] > 0)
    .map((side) => {
      const from = geometry.from[side]
      const position = `calc(${formatThemeToggleNumber(from)}px - var(${THEME_TOGGLE_PROGRESS}, 0) * ${formatThemeToggleNumber(from + edge)}px`
      const stops = [
        ["#0000", 0],
        ["#0002", 0.25],
        ["#0008", 0.5],
        ["#000e", 0.75],
        ["#000", 1],
      ] as const
      return `linear-gradient(${directions[side]}, ${stops
        .map(
          ([color, at]) =>
            `${color} ${position} + ${formatThemeToggleNumber(edge * at)}px)`
        )
        .join(", ")})`
    })
  return { composite: "intersect", image: gradients.join(", ") }
}

const THEME_TOGGLE_BLUR_FRAMES = [
  { filter: "blur(0px)" },
  { filter: "blur(8px)" },
]

export type ThemeTogglePageAnimation = {
  /** The incoming theme's snapshot: its starting style and keyframes. */
  next: { style: string; frames: Record<string, string | number>[] }
  /** The outgoing theme's snapshot, when it blurs away. */
  previous?: { frames: Record<string, string | number>[] }
}

/**
 * What the snapshots do for a transition. A blurred shape feathers its edge
 * with an alpha mask; blinds, fade and browsers without animated masks blur
 * the outgoing theme instead. Crisp shapes clip, which the compositor runs.
 */
export function getThemeTogglePageAnimation(
  transition: ThemeToggleTransition,
  blur: boolean,
  start: ThemeToggleStart,
  width: number,
  height: number,
  trigger: ThemeToggleRectangle | undefined,
  { masks }: { masks: boolean }
): ThemeTogglePageAnimation | null {
  if (transition === "none") return null
  const geometry = getThemeToggleGeometry(
    transition,
    start,
    width,
    height,
    trigger
  )
  const previous = blur ? { frames: THEME_TOGGLE_BLUR_FRAMES } : undefined
  if (geometry.kind === "fill")
    return {
      next: { style: "opacity: 0;", frames: [{ opacity: 0 }, { opacity: 1 }] },
      ...(previous && { previous }),
    }
  if (geometry.kind === "blinds") {
    const frames = getThemeToggleBlindsFrames(geometry)
    return {
      next: { style: `clip-path: ${frames[0]?.clipPath};`, frames },
      ...(previous && { previous }),
    }
  }
  if (blur && masks) {
    const edge = getThemeToggleEdge(width, height)
    const mask =
      geometry.kind === "inset"
        ? getThemeToggleInsetMask(geometry, edge)
        : getThemeToggleMask(transition, start, width, height, trigger, edge)
    if (mask)
      return {
        next: {
          style: `mask-image: ${mask.image}; mask-composite: ${mask.composite}; mask-mode: alpha; mask-repeat: no-repeat; mask-size: 100% 100%;`,
          frames: [
            { [THEME_TOGGLE_PROGRESS]: "0" },
            { [THEME_TOGGLE_PROGRESS]: "1" },
          ],
        },
      }
  }
  const from = getThemeToggleClip(geometry, 0)
  return {
    next: {
      style: `clip-path: ${from};`,
      frames: [
        { clipPath: from },
        { clipPath: getThemeToggleClip(geometry, 1) },
      ],
    },
    ...(previous && { previous }),
  }
}
