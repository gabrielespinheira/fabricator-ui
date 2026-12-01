// Text Motion on React Native: where a piece starts and ends, and when.
//
// The website's keyframes read these from its style map in em, so motion
// keeps its proportions at any type size. React Native has no em, so the
// same proportions are here, times the piece's font size. When each piece
// plays comes from the shared text-motion-model, as on the website.

import type { TextMotionLayer } from "@/registry/fabricator/shared/lib/text-motion-model"

// The website's --text-motion-* values (styles/fabricator/text-motion.css).
const DISTANCE_EM = 0.35
const SCALE = 0.8
const CARET_EM = 0.06

// No per-view blur exists on React Native, and a blurred glyph reads as a
// faint one, so blur starts a piece at this opacity instead.
const BLUR_OPACITY = 0.4

/** How far a piece is from rest. `mask` travels a piece's own height. */
export type TextMotionPose = {
  opacity: number
  translateX: number
  translateY: number
  scale: number
  rotateX: number
  /** 1 from below its clip, -1 out through the top, 0 unmasked. */
  mask: number
}

/**
 * The pose a piece enters from or exits to. Layers set one property each,
 * and where two set the same one the later wins, as in the website's
 * cascade: fall over rise, mask over both. Reduce Motion keeps the fade.
 */
export function getTextMotionPose(
  layers: readonly TextMotionLayer[],
  phase: "enter" | "exit",
  fontSize: number,
  isReduced: boolean
): TextMotionPose {
  const has = (layer: TextMotionLayer) => layers.includes(layer)
  const way = phase === "enter" ? 1 : -1
  const distance = fontSize * DISTANCE_EM
  const pose: TextMotionPose = {
    opacity: has("fade") ? 0 : 1,
    translateX: 0,
    translateY: 0,
    scale: 1,
    rotateX: 0,
    mask: 0,
  }
  if (isReduced) return pose
  if (has("blur") && !has("fade")) pose.opacity = BLUR_OPACITY
  if (has("rise")) pose.translateY = distance * way
  if (has("fall")) pose.translateY = -distance * way
  if (has("slide")) pose.translateX = distance * way
  if (has("scale")) pose.scale = SCALE
  if (has("flip")) pose.rotateX = -90 * way
  if (has("mask")) {
    pose.translateY = 0
    pose.mask = way
  }
  return pose
}

/** The website's perspective and flip axis for a piece, in points. */
export function getTextMotionFlipDepth(fontSize: number) {
  return { perspective: fontSize * 10, origin: fontSize * -0.5 }
}

type PieceTiming = {
  /** `type` shows a piece at the end of its step, and nothing moves. */
  phase: "enter" | "type" | "exit"
  step: number
  stagger: number
  /** Where a group starts this one, in piece durations. */
  start: number
  /** One piece's duration, the reveal role, in milliseconds. */
  duration: number
}

/** When a piece starts and how long it plays, in milliseconds. */
export function getTextMotionPieceTiming({
  phase,
  step,
  stagger,
  start,
  duration,
}: PieceTiming) {
  if (phase === "exit") return { delay: duration * step * stagger, duration }
  const delay = duration * (start + step * stagger)
  return { delay, duration: phase === "type" ? duration * stagger : duration }
}

/**
 * A loop's beat for one piece: offsets spread over 40% of the loop, a rise
 * to the peak over 20%, back over 20%, then still until the next.
 */
export function getTextMotionLoopTiming(
  step: number,
  steps: number,
  loopDuration: number
) {
  return {
    offset: (loopDuration * 0.4 * step) / Math.max(steps, 1),
    toPeak: loopDuration * 0.2,
    toRest: loopDuration * 0.2,
    hold: loopDuration * 0.6,
  }
}

/** How high a wave lifts a piece: 0.6 of the travel distance, upward. */
export function getTextMotionWaveHeight(fontSize: number) {
  return fontSize * DISTANCE_EM * -0.6
}

/** The typing caret: as thin as a text field's, 0.06em, at least 1pt. */
export function getTextMotionCaretWidth(fontSize: number) {
  return Math.max(1, fontSize * CARET_EM)
}

/** New scrambled glyphs about every 50ms at the default speed. */
export function getTextMotionScrambleFrame(duration: number) {
  return Math.max(16, duration / 14)
}

/**
 * Whether a Text Motion has scrolled into view: its top inside the screen,
 * above the last tenth, as the website's observer margin has it.
 */
export function isTextMotionInView(
  top: number,
  height: number,
  windowHeight: number
) {
  if (height <= 0) return false
  return top < windowHeight * 0.9 && top + height > 0
}
