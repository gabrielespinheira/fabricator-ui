/**
 * Whole-icon rigs by kind of motion: the floor every icon stands on before a
 * family or hero rig gives its parts their own story.
 */
import type { IconDirection, IconMotion } from "../runtime/types"
import {
  beat,
  float,
  hop,
  lift,
  nod,
  nudge,
  pass,
  pop,
  pulse,
  shake,
  spin,
  squeeze,
  swing,
  tilt,
  wobble,
} from "./kit"
import type { Anchor, RigSpec } from "./spec"

const PART = "icon"

function whole(
  origin: Anchor | readonly [number, number],
  play: RigSpec["play"],
  extra: Omit<RigSpec, "parts" | "play"> & { clip?: boolean } = {}
): RigSpec {
  const { clip, ...rest } = extra
  return {
    parts: {
      [PART]: {
        whole: true,
        origin,
        ...(clip && { clip: [-0.5, -0.5, 24.5, 24.5] as const }),
      },
    },
    play,
    ...rest,
  }
}

const STEP: Record<IconDirection, readonly [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
  "up-left": [-0.72, -0.72],
  "up-right": [0.72, -0.72],
  "down-left": [-0.72, 0.72],
  "down-right": [0.72, 0.72],
}

export function isDirection(motion: IconMotion): motion is IconDirection {
  return Object.hasOwn(STEP, motion)
}

/** Leaves through the icon's edge and comes back in from the other side. */
export function passWhole(direction: IconDirection, distance = 24) {
  const [x, y] = STEP[direction]
  return whole("center", [pass(PART, { x: x * distance, y: y * distance })], {
    clip: true,
  })
}

/** A short push the way it points, with a wind-up and a settle. */
export function nudgeWhole(direction: IconDirection, distance = 2.4) {
  const [x, y] = STEP[direction]
  return whole("center", [nudge(PART, { x: x * distance, y: y * distance })])
}

export function getArchetype(motion: IconMotion, name: string): RigSpec {
  if (isDirection(motion))
    return /(^|-)(arrow|move|corner)(-|$)/.test(name) &&
      !/-from-|-to-/.test(name)
      ? passWhole(motion)
      : nudgeWhole(motion)
  switch (motion) {
    case "exchange-horizontal":
      return whole("center", [shake(PART, { distance: 1.4, duration: 0.6 })])
    case "exchange-vertical":
      return whole("center", [
        {
          ...shake(PART, { distance: 1.4, duration: 0.6 }),
          values: { y: [0, -1.4, 1.4, -0.9, 0.5, 0] },
        },
      ])
    case "expand":
      return whole("center", [pulse(PART, { scale: 1.14 })])
    case "contract":
      return whole("center", [squeeze(PART, { scale: 0.84 })])
    case "receive":
      return whole("bottom", [
        {
          part: PART,
          duration: 0.66,
          times: [0, 0.2, 0.5, 0.76, 1],
          ease: ["easeOut", "out", "easeInOut", "easeInOut"],
          values: {
            y: [0, -1.1, 1.3, -0.3, 0],
            scaleY: [1, 1.03, 0.94, 1.01, 1],
          },
        },
      ])
    case "dispatch":
      return whole("bottom", [lift(PART, { height: 2.2 })])
    case "exit-diagonal":
      return nudgeWhole("up-right", 2.2)
    case "send":
      return passWhole("up-right", 22)
    case "rotate-back":
      return whole("center", [spin(PART, { angle: -360 })], {
        reset: { [PART]: { rotate: 0 } },
      })
    case "rotate-forward":
    case "turn":
      return whole("center", [spin(PART, { angle: 360 })], {
        reset: { [PART]: { rotate: 0 } },
      })
    case "blink":
      // Twice, the second time opening a little wide.
      return whole("center", [
        {
          part: PART,
          duration: 0.66,
          times: [0, 0.2, 0.36, 0.54, 0.74, 1],
          ease: ["easeIn", "easeOut", "easeIn", "out", "easeInOut"],
          values: { scaleY: [1, 0.08, 1, 0.08, 1.05, 1] },
        },
      ])
    case "envelope":
    case "stack":
    case "lift":
      return whole("bottom", [lift(PART)])
    case "shutter":
      return whole("center", [squeeze(PART, { scale: 0.86 })])
    case "clock":
      return whole("bottom", [wobble(PART, { angle: 7 })])
    case "heartbeat":
      return whole("center", [beat(PART)])
    case "radiate":
    case "sound":
    case "pulse":
      return whole("center", [pulse(PART)])
    case "shackle":
      return whole("bottom", [hop(PART, { height: 1.6 })])
    case "check":
    case "mark":
      return whole("center", [pop(PART, { scale: 1.16 })])
    case "drag":
      return whole("center", [shake(PART, { distance: 0.9 })])
    case "rows":
      return nudgeWhole("right", 1.8)
    case "bars":
    case "rise":
      // Bars grow one by one where they are parts; whole, it rises gently.
      return whole("bottom", [
        {
          part: PART,
          duration: 0.6,
          times: [0, 0.24, 0.58, 0.8, 1],
          ease: ["easeOut", "out", "easeInOut", "easeInOut"],
          values: { scaleY: [1, 0.84, 1.07, 0.99, 1] },
        },
      ])
    case "bookmark":
      return whole("top", [
        {
          part: PART,
          duration: 0.6,
          times: [0, 0.3, 0.62, 1],
          ease: ["easeOut", "out", "easeInOut"],
          values: { scaleY: [1, 0.86, 1.06, 1] },
        },
      ])
    case "pencil":
      return whole("bottom-left", [tilt(PART, { angle: -9 })])
    case "bell":
      return whole("top", [swing(PART, { angle: 12 })])
    case "toggle":
      return nudgeWhole("right", 1.6)
    case "open":
    case "settle":
    case "hop":
      return whole("bottom", [
        hop(PART, { height: motion === "hop" ? 2.6 : 1.8 }),
      ])
    case "press":
      return whole("center", [squeeze(PART, { scale: 0.86 })])
    case "scan":
      return whole("bottom-right", [
        {
          part: PART,
          duration: 0.86,
          times: [0, 0.3, 0.62, 0.84, 1],
          ease: ["easeInOut", "easeInOut", "easeInOut", "easeOut"],
          values: {
            rotate: [0, -9, 7, -2, 0],
            scale: [1, 1.04, 1.04, 1.01, 1],
          },
        },
      ])
    case "swing":
      return whole("bottom-left", [tilt(PART, { angle: -14 })])
    case "sweep":
      return whole("center", [float(PART, { height: 1.2, angle: 4 })])
    case "widen":
      return whole("center", [
        {
          part: PART,
          duration: 0.6,
          times: [0, 0.24, 0.56, 0.8, 1],
          ease: ["easeOut", "out", "easeInOut", "easeInOut"],
          values: { scaleX: [1, 0.9, 1.1, 0.98, 1] },
        },
      ])
    case "spark":
      return whole("center", [
        {
          ...pop(PART, { scale: 1.18 }),
          values: {
            scale: [1, 0.76, 1.18, 0.97, 1],
            rotate: [0, -8, 10, -3, 0],
          },
        },
      ])
    case "nod":
      return whole("bottom", [nod(PART)])
    case "sidebar-toggle":
    case "panel-left":
    case "panel-right":
      throw new Error(`The ${motion} icons have their own components`)
    default:
      return whole("bottom", [hop(PART, { height: 1.8 })])
  }
}
