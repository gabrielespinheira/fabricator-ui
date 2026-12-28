// Gradients and fills as a Controls panel edits them, shared by React web and
// React Native. Plain functions: no React, DOM or React Native.

import { formatHex, parseColor } from "./color-model"

type GradientType = "linear" | "radial" | "conic"

type GradientStop = {
  color: string
  /** Percent along the gradient, 0 to 100. */
  position: number
}

type GradientValue = {
  type: GradientType
  /** Degrees, for linear and conic. */
  angle: number
  /** At least two, in order. */
  stops: readonly GradientStop[]
}

type ImageFit = "fill" | "fit" | "tile"

type FillValue =
  | { type: "solid"; color: string }
  | { type: "gradient"; gradient: GradientValue }
  | { type: "image"; src: string | null; fit: ImageFit }

const DEFAULT_GRADIENT: GradientValue = {
  type: "linear",
  angle: 90,
  stops: [
    { color: "#8b5cf6", position: 0 },
    { color: "#38bdf8", position: 100 },
  ],
}

const MIN_STOPS = 2

function sortStops(stops: readonly GradientStop[]) {
  return [...stops].sort((a, b) => a.position - b.position)
}

function toPosition(position: number) {
  return Math.round(Math.min(100, Math.max(0, position)))
}

function writeStops(stops: readonly GradientStop[]) {
  return sortStops(stops)
    .map(({ color, position }) => `${color} ${position}%`)
    .join(", ")
}

function getGradientCss({ type, angle, stops }: GradientValue) {
  const list = writeStops(stops)
  if (type === "radial") return `radial-gradient(circle, ${list})`
  if (type === "conic") return `conic-gradient(from ${angle}deg, ${list})`
  return `linear-gradient(${angle}deg, ${list})`
}

/** The stops left to right, whatever the gradient's shape, for its bar. */
function getStopsCss(stops: readonly GradientStop[]) {
  return `linear-gradient(90deg, ${writeStops(stops)})`
}

/** The color the gradient has at a position, as hex. */
function getColorAt(stops: readonly GradientStop[], position: number) {
  const ordered = sortStops(stops)
  const after = ordered.findIndex((stop) => stop.position >= position)
  const start = ordered[after < 0 ? ordered.length - 1 : Math.max(0, after - 1)]
  const end = ordered[after < 0 ? ordered.length - 1 : after]
  if (!start || !end) return "#000000"
  const from = parseColor(start.color)
  const to = parseColor(end.color)
  if (!from || !to || start === end || position <= start.position)
    return start.color
  const share = (position - start.position) / (end.position - start.position)
  const mix = (a: number, b: number) => a + (b - a) * share
  return formatHex({
    r: mix(from.r, to.r),
    g: mix(from.g, to.g),
    b: mix(from.b, to.b),
    a: mix(from.a, to.a),
  })
}

type StopChange = {
  value: GradientValue
  /** Where the stop now is among the others. */
  index: number
}

function placeStop(
  gradient: GradientValue,
  others: readonly GradientStop[],
  stop: GradientStop
): StopChange {
  const stops = sortStops([...others, stop])
  return { value: { ...gradient, stops }, index: stops.indexOf(stop) }
}

function addGradientStop(gradient: GradientValue, position: number) {
  const place = toPosition(position)
  return placeStop(gradient, gradient.stops, {
    color: getColorAt(gradient.stops, place),
    position: place,
  })
}

function moveGradientStop(
  gradient: GradientValue,
  index: number,
  position: number
): StopChange {
  const stop = gradient.stops[index]
  if (!stop) return { value: gradient, index }
  return placeStop(
    gradient,
    gradient.stops.filter((other) => other !== stop),
    { ...stop, position: toPosition(position) }
  )
}

function setStopColor(gradient: GradientValue, index: number, color: string) {
  return {
    ...gradient,
    stops: gradient.stops.map((stop, place) =>
      place === index ? { ...stop, color } : stop
    ),
  }
}

/** The gradient without one stop; the same one at its last two. */
function removeGradientStop(gradient: GradientValue, index: number) {
  if (gradient.stops.length <= MIN_STOPS) return gradient
  return {
    ...gradient,
    stops: gradient.stops.filter((_, place) => place !== index),
  }
}

function reverseGradient(gradient: GradientValue): GradientValue {
  return {
    ...gradient,
    stops: sortStops(
      gradient.stops.map((stop) => ({ ...stop, position: 100 - stop.position }))
    ),
  }
}

const FIT_CSS: Record<ImageFit, string> = {
  fill: "center / cover no-repeat",
  fit: "center / contain no-repeat",
  tile: "center / auto repeat",
}

/** A fill as a CSS `background`; undefined for an image nobody picked yet. */
function getFillCss(fill: FillValue | undefined) {
  if (!fill) return undefined
  if (fill.type === "solid") return fill.color
  if (fill.type === "gradient") return getGradientCss(fill.gradient)
  if (!fill.src) return undefined
  const src = fill.src.replaceAll('"', "%22").replaceAll("\\", "%5C")
  return `url("${src}") ${FIT_CSS[fill.fit]}`
}

const FILL_LABELS = {
  solid: "Solid",
  gradient: "Gradient",
  image: "Image",
} as const

const GRADIENT_LABELS = {
  linear: "Linear",
  radial: "Radial",
  conic: "Angular",
} as const

/** The fill of another type that starts from what this one showed. */
function changeFillType(
  fill: FillValue | undefined,
  type: FillValue["type"]
): FillValue {
  if (fill?.type === type) return fill
  if (type === "solid") {
    const color =
      fill?.type === "gradient" ? fill.gradient.stops[0]?.color : undefined
    return { type, color: color ?? "#8b5cf6" }
  }
  if (type === "image") return { type, src: null, fit: "fill" }
  if (fill?.type !== "solid") return { type, gradient: DEFAULT_GRADIENT }
  const rgba = parseColor(fill.color)
  return {
    type,
    gradient: {
      ...DEFAULT_GRADIENT,
      stops: [
        { color: fill.color, position: 0 },
        {
          color: rgba ? formatHex({ ...rgba, a: 0 }) : fill.color,
          position: 100,
        },
      ],
    },
  }
}

export {
  addGradientStop,
  changeFillType,
  DEFAULT_GRADIENT,
  FILL_LABELS,
  getColorAt,
  getFillCss,
  getGradientCss,
  getStopsCss,
  GRADIENT_LABELS,
  moveGradientStop,
  removeGradientStop,
  reverseGradient,
  setStopColor,
}
export type { FillValue, GradientStop, GradientType, GradientValue, ImageFit }
