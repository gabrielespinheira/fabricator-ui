// The native half of Sweep: a photograph of the screen that stays on top while
// the screen under it changes, and the light that opens it. Everything about
// how a sweep looks and moves arrives as numbers, worked out before it starts;
// no JavaScript runs while it plays.

import { requireOptionalNativeModule } from "expo"

/** Keyframes with straight lines between them. `at` runs from 0 to 1. */
type SweepNativeFrames<Key extends string> = ({ at: number } & Record<
  Key,
  number
>)[]

type SweepNativeSpeck = {
  x: number
  y: number
  /** Its width. */
  size: number
  opacity: number
  /** `#rrggbb`. */
  color: string
}

type SweepNativeScreen = {
  width: number
  height: number
  /** The middle of `target` in the window; missing without one. */
  x?: number
  y?: number
}

/** A whole sweep, in points and milliseconds. */
type SweepNativeScene = {
  /** Until the new screen is whole, and that the light stays on the edges after. */
  duration: number
  rest: number
  /** Where the light starts, in the window. */
  x: number
  y: number
  /** The light is drawn in a square this wide, then only scaled. */
  box: number
  /** How solid the new screen is round the front, by shares of the square's half. */
  edge: readonly { radius: number; opacity: number }[]
  /** The new screen: the scale of the square whose hole shows it, and its own. */
  front: SweepNativeFrames<"x" | "y" | "page" | "opacity">
  /** The light's scale. */
  wave: SweepNativeFrames<"x" | "y">
  /** The old screen's scale. */
  leaving: SweepNativeFrames<"scale">
  /** The light and the glow under it: turns in degrees. */
  light: SweepNativeFrames<"opacity" | "turn" | "glowTurn">
  near: SweepNativeFrames<"x" | "y" | "opacity">
  far: SweepNativeFrames<"x" | "y" | "opacity">
  rim: SweepNativeFrames<"opacity">
  nearDust: SweepNativeSpeck[]
  farDust: SweepNativeSpeck[]
  /** The steps of `light`'s and `glow`'s tables. */
  lightSize: { angles: number; radii: number }
  glowSize: { angles: number; radii: number }
}

type SweepNativeModule = {
  /**
   * Puts a photograph of the screen on top of the app, and tells how large the
   * window is. Null when nothing should play: the system asks for reduced
   * motion, the app isn't in front, or the screen can't be photographed.
   */
  capture(options: {
    /** The view the light opens from, by its React tag. */
    target: number | null
    /** Milliseconds the photograph may wait for `play` before it is taken away. */
    longestHold: number
    /** Milliseconds a touch counts as part of the press that started it. */
    ownPress: number
  }): Promise<SweepNativeScreen | null>
  /**
   * Opens the photograph over the new screen. Resolves when that is whole, or
   * when a touch ended the sweep.
   *
   * The pictures are RGBA with premultiplied alpha. The light's and the glow's
   * are tables: a row for each distance from the middle, a column for each
   * angle. The rim's is square, and stretched over the screen.
   */
  play(
    scene: SweepNativeScene,
    light: Uint8Array,
    glow: Uint8Array,
    rim: Uint8Array
  ): Promise<void>
  /** Takes the photograph away. */
  cancel(): Promise<void>
}

/** Null where the app was built without it, as Expo Go is. */
const SweepNative =
  requireOptionalNativeModule<SweepNativeModule>("SweepNative")

export {
  SweepNative,
  type SweepNativeFrames,
  type SweepNativeModule,
  type SweepNativeScene,
  type SweepNativeScreen,
  type SweepNativeSpeck,
}
