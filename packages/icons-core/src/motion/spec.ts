import type { AnimatedEase, IconElement, IconWeight } from "../runtime/types"

export type Point = readonly [x: number, y: number]
export type Box = readonly [x1: number, y1: number, x2: number, y2: number]

/** A point on a part's outline bounds. */
export type Anchor =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"

/**
 * A moving part, picked from the outline drawing. Fill and Duotone shapes
 * join the part whose outline they sit in, so one rig moves all three weights.
 */
export type PartSpec = {
  /** Outline shapes ("2") or their subpaths ("2:1"), numbered as `splitPath` splits them. */
  take?: readonly string[]
  /** Outline shapes and subpaths whose bounds' centre is inside this box, after every `take`. */
  box?: Box
  /** The pivot: a point in icon units, or a point on the part's outline bounds. */
  origin?: Point | Anchor
  /** A box the part stays inside, fixed to its parent. */
  clip?: Box
  /** The part it rides on. */
  parent?: string
  /** Moves the whole drawing. */
  whole?: boolean
  /**
   * Weights whose shapes for this part ride on its parent instead, or stay
   * put: where a hole cut for it in another shape would show as it moved.
   */
  still?: readonly IconWeight[]
}

export type TrackSpec = {
  part: string
  values: Readonly<Record<string, readonly number[]>>
  duration: number
  at?: number
  ease?: AnimatedEase | readonly AnimatedEase[]
  times?: readonly number[]
}

/** A shape drawn only while playing, in icon units. */
export type EffectSpec = {
  part: string
  /** A shape, or outline shapes to copy, numbered as in `take`. */
  shape: IconElement | string
  origin?: Point
  clip?: Box
  parent?: string
  /** Stroke width as a share of the icon's default. */
  stroke?: number
  skip?: readonly IconWeight[]
}

/** How one icon moves. `play` starts on the trigger; leaving springs every value home. */
export type RigSpec = {
  parts: Readonly<Record<string, PartSpec>>
  effects?: readonly EffectSpec[]
  play: readonly TrackSpec[]
  /** Values set without motion at the end, where the drawing looks the same. */
  reset?: Readonly<Record<string, Readonly<Record<string, number>>>>
  /** The end pose holds while triggered. */
  hold?: boolean
}
