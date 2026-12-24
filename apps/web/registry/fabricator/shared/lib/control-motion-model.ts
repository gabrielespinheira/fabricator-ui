// Easing curves, springs and transitions as a Controls panel edits them,
// shared by React web and React Native. Plain functions: no React, DOM or
// React Native.

import { sampleSpring } from "./spring-model"

/** The two handles of a cubic Bézier: x1, y1, x2, y2. */
type EasingValue = readonly [number, number, number, number]

type SpringValue = { stiffness: number; damping: number; mass: number }

type TransitionValue =
  | { type: "ease"; duration: number; delay: number; ease: EasingValue }
  | { type: "spring"; delay: number; spring: SpringValue }

const EASING_PRESETS: readonly {
  id: string
  label: string
  value: EasingValue
}[] = [
  { id: "linear", label: "Linear", value: [0, 0, 1, 1] },
  { id: "ease", label: "Ease", value: [0.25, 0.1, 0.25, 1] },
  { id: "ease-in", label: "Ease in", value: [0.42, 0, 1, 1] },
  { id: "ease-out", label: "Ease out", value: [0, 0, 0.58, 1] },
  { id: "ease-in-out", label: "Ease in out", value: [0.42, 0, 0.58, 1] },
  { id: "expo-out", label: "Expo out", value: [0.16, 1, 0.3, 1] },
  { id: "back-out", label: "Back out", value: [0.34, 1.56, 0.64, 1] },
]

const DEFAULT_EASING: EasingValue = [0.25, 0.1, 0.25, 1]

const DEFAULT_SPRING: SpringValue = { stiffness: 400, damping: 30, mass: 1 }

const DEFAULT_TRANSITION: TransitionValue = {
  type: "ease",
  duration: 0.3,
  delay: 0,
  ease: [0, 0, 0.58, 1],
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

/** How far past its ends the editor draws a curve, in shares of its height. */
const EASING_OVERSHOOT = 0.6

/** Where a height of the curve falls in the editor's box, from the top. */
function getEasingTop(height: number) {
  const top = (1 + EASING_OVERSHOOT - height) / (1 + EASING_OVERSHOOT * 2)
  return Math.min(1, Math.max(0, top))
}

/** The height of the curve at a share of the editor's box from the top. */
function getEasingHeight(top: number) {
  const share = Math.min(1, Math.max(0, top))
  return round(1 + EASING_OVERSHOOT - share * (1 + EASING_OVERSHOOT * 2))
}

/** Handles stay within the time axis; their values may overshoot by one. */
function clampEasing([x1, y1, x2, y2]: EasingValue): EasingValue {
  const time = (value: number) => round(Math.min(1, Math.max(0, value)))
  const value = (height: number) => round(Math.min(2, Math.max(-1, height)))
  return [time(x1), value(y1), time(x2), value(y2)]
}

/** The curve in a 100 by 100 box, its start at the bottom left. */
function getEasingPath([x1, y1, x2, y2]: EasingValue) {
  const x = (value: number) => round(value * 100)
  const y = (value: number) => round(100 - value * 100)
  return `M0,100 C${x(x1)},${y(y1)} ${x(x2)},${y(y2)} 100,0`
}

function getEasingPreset(value: EasingValue) {
  return EASING_PRESETS.find((preset) =>
    preset.value.every((part, index) => Math.abs(part - value[index]!) < 0.005)
  )
}

function getEasingName(value: EasingValue) {
  return getEasingPreset(value)?.label ?? "Custom"
}

function formatEasing(value: EasingValue) {
  return `cubic-bezier(${value.map(round).join(", ")})`
}

/** Reads `cubic-bezier(…)`, its four numbers alone, or a preset's name. */
function parseEasing(text: string): EasingValue | null {
  const name = text.trim().toLowerCase()
  const preset = EASING_PRESETS.find(
    ({ id, label }) => id === name || label.toLowerCase() === name
  )
  if (preset) return preset.value
  const numbers = name.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
  const [x1, y1, x2, y2] = numbers
  if (
    numbers.length !== 4 ||
    x1 === undefined ||
    y1 === undefined ||
    x2 === undefined ||
    y2 === undefined
  )
    return null
  return clampEasing([x1, y1, x2, y2])
}

/** The most points a spring's line has. */
const SPRING_POINTS = 60

/** Steps per second `sampleSpring` works in. */
const SPRING_STEPS = 240

/**
 * The spring's path from 0 to 1 as evenly spaced points, and the seconds it
 * takes to settle. One that never does is cut off after four.
 */
function getSpringCurve({ stiffness, damping, mass }: SpringValue) {
  const weight = Math.max(0.01, mass)
  const config = { stiffness: stiffness / weight, damping: damping / weight }
  const seconds = sampleSpring(config, 1).duration / 1000
  // Whole steps between points, or the line would be ragged.
  const steps = Math.round(seconds * SPRING_STEPS)
  const count = Math.floor(steps / Math.ceil(steps / SPRING_POINTS))
  return {
    points: sampleSpring(config, Math.max(1, count)).samples,
    seconds: round(seconds),
  }
}

/** The spring as a line in a 100 by 100 box, its target two thirds up. */
function getSpringPoints(value: SpringValue) {
  const { points } = getSpringCurve(value)
  return points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * 100
      return `${round(x)},${round(100 - point * 62)}`
    })
    .join(" ")
}

function getSpringLabel({ stiffness, damping }: SpringValue) {
  return `${stiffness} / ${damping}`
}

function getTransitionLabel(value: TransitionValue) {
  return value.type === "spring"
    ? `Spring, ${getSpringLabel(value.spring)}`
    : `${getEasingName(value.ease)}, ${value.duration}s`
}

export {
  clampEasing,
  EASING_OVERSHOOT,
  getEasingHeight,
  getEasingTop,
  DEFAULT_EASING,
  DEFAULT_SPRING,
  DEFAULT_TRANSITION,
  EASING_PRESETS,
  formatEasing,
  getEasingName,
  getEasingPath,
  getEasingPreset,
  getSpringCurve,
  getSpringLabel,
  getSpringPoints,
  getTransitionLabel,
  parseEasing,
}
export type { EasingValue, SpringValue, TransitionValue }
