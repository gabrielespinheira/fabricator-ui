// The small marks that float by the head: a thought, a question, a ball to pass
// the time. One path in the body's colour. A mark grows and shrinks instead of
// fading, so it stays as flat as the face.
import { getBotFaceOutlineContour } from "./bot-face-body"
import {
  getContourPath,
  getHeartContour,
  getStarContour,
  getStrokeContour,
  placeContour,
} from "./bot-face-contour"

export type BotFaceMark =
  | "thought"
  | "question"
  | "alert"
  | "sleep"
  | "hearts"
  | "ball"
  | "confetti"
  | "sparkle"
  | "steam"
  | "sweat"
  | "trail"
  | "voice"
  | "hearing"

/** One bounce of the ball, in milliseconds. The head meets it on the beat. */
export const BOT_FACE_BALL_BEAT = 880

export type BotFaceMarkScene = {
  /** Milliseconds since the mark came out, and how far out it is, 0 to 1. */
  time: number
  amount: number
  /** Milliseconds into the state's current move, and that move's length. */
  moveTime: number
  moveLength: number
  /** Changes with every move, so two bursts of confetti differ. */
  turn: number
  /** The top of the head, and the body's sides, where they are now. */
  headX: number
  headY: number
  left: number
  right: number
  /** How far the body has moved sideways. */
  bodyX: number
  /** Breaths taken. It breathes out from a quarter before each whole one. */
  breaths: number
  /** Loudness, 0 to 1. */
  voice: number
  /** The face's own silhouette, for the confetti. */
  radii: readonly number[]
}

const round = (count: number, reach: (angle: number) => [number, number]) =>
  Array.from({ length: count }, (_, index) =>
    reach((index / count) * 2 * Math.PI)
  ).flat()
const DOT = round(20, (angle) => [Math.cos(angle), Math.sin(angle)])
const HEART = getHeartContour(9.9, 32)
const SPARK = getStarContour(4, 12, 4)
const DROP = round(24, (angle) => [
  3.6 * Math.sin(angle) * Math.sin(angle / 2) ** 1.4,
  -5 * Math.cos(angle),
])
const HOOK = getStrokeContour(
  [
    -5.4, -5.2, -4.6, -8, -2.4, -10, 0.6, -10.4, 3.6, -9.4, 5.2, -6.8, 4.8, -4,
    2.6, -1.8, 0.4, 0.2, 0, 2.8,
  ],
  2.3
)
const BAR = getStrokeContour([0, -9, 0, 2], 3.2)
const SNORE = getStrokeContour([-4.6, -5, 4.6, -5, -4.6, 5, 4.6, 5], 1.75)
const WAVE = getStrokeContour(
  Array.from({ length: 9 }, (_, index) => {
    const angle = ((index - 4) / 4) * 0.72
    return [14 * Math.cos(angle) - 14, 14 * Math.sin(angle)]
  }).flat(),
  2.1
)

/** How far along something is that starts `late` and takes `length`, 0 to 1. */
function getProgress(time: number, late: number, length: number) {
  "worklet"
  return Math.min(1, Math.max(0, (time - late) / length))
}

/** Grows over the first part of a life and shrinks over the last. */
function getLife(progress: number, grow: number, shrink: number) {
  "worklet"
  const shown = Math.min(1, progress / grow, (1 - progress) / shrink)
  return shown <= 0 ? 0 : shown * shown * (3 - 2 * shown)
}

/** A round-ended line of a given length, drawn from its left end. */
function getPillLine(length: number, radius: number) {
  "worklet"
  const points: number[] = []
  for (let index = 0; index < 20; index++) {
    const isRight = index < 10
    const angle =
      ((index % 10) / 9) * Math.PI + (isRight ? -0.5 : 0.5) * Math.PI
    points.push(
      (isRight ? length : 0) + radius * Math.cos(angle),
      radius * Math.sin(angle)
    )
  }
  return points
}

export function getBotFaceMarkPath(mark: BotFaceMark, scene: BotFaceMarkScene) {
  "worklet"
  const { time, amount, moveTime } = scene
  // Swells past its size on the way out.
  const pop = amount * (1 + 0.7 * Math.sin(Math.PI * amount))
  let path = ""
  const add = (
    points: readonly number[],
    x: number,
    y: number,
    scale: number,
    angle = 0
  ) => {
    if (scale > 0.02)
      path += getContourPath(placeContour(points, x, y, scale, angle))
  }
  if (mark === "thought")
    for (let index = 0; index < 3; index++) {
      const life = (time / 2700 + index / 3) % 1
      const size = 1.6 + 5.4 * life
      add(
        DOT,
        75 + 24 * life + 1.5 * Math.sin(life * 9),
        17 - 25 * life,
        amount * size * getLife(life, 0.12, 0.13)
      )
    }
  else if (mark === "question") {
    const angle = 0.16 + 0.13 * Math.sin(time / 330)
    const y = 15 + 1.5 * Math.sin(time / 420)
    add(HOOK, 88, y, 1.12 * pop, angle)
    add(
      DOT,
      88 - 11.6 * pop * Math.sin(angle),
      y + 11.6 * pop * Math.cos(angle),
      2.9 * pop
    )
  } else if (mark === "alert") {
    const beat = (time % 1700) / 1700
    const pulse =
      pop *
      (1 + (beat < 0.33 ? 0.22 * Math.abs(Math.sin(beat * 6 * Math.PI)) : 0))
    add(BAR, 89, 14, pulse, 0.14)
    add(DOT, 87.2, 14 + 13.6 * pulse, 3.2 * pulse)
  } else if (mark === "sleep")
    // One leaves with each breath out and is gone after two.
    for (let index = 0; index < 2; index++) {
      const life = ((scene.breaths + 0.25 + index) / 2) % 1
      const along = 1 - (1 - life) ** 1.4
      add(
        SNORE,
        71 + 27 * along + 2 * Math.sin(life * 8),
        21 - 31 * along,
        amount * (0.5 + 0.75 * life) * getLife(life, 0.14, 0.24),
        0.26 * Math.sin(life * 7) - 0.1
      )
    }
  else if (mark === "hearts")
    for (let index = 0; index < 4; index++) {
      const life = (time / 2600 + index / 4) % 1
      const side = index % 2 === 0 ? -1 : 1
      add(
        HEART,
        48 + side * (38 + 6 * life) + 2 * Math.sin(life * 10 + index),
        24 - 32 * life,
        amount *
          (0.36 + 0.42 * ((index * 0.37) % 1)) *
          getLife(life, 0.16, 0.2),
        side * 0.25
      )
    }
  else if (mark === "ball") {
    const beat = (moveTime % BOT_FACE_BALL_BEAT) / BOT_FACE_BALL_BEAT
    const flat = 0.3 * Math.max(0, 1 - Math.min(beat, 1 - beat) / 0.05)
    const size = 6.4 * pop
    add(
      DOT.map((value, index) =>
        index % 2 === 0 ? value * (1 + flat * 0.6) : value * (1 - flat)
      ),
      scene.headX,
      scene.headY - size * (1 - flat) - 108 * beat * (1 - beat),
      size
    )
  } else if (mark === "confetti") {
    // Small copies of the face's own silhouette. They shoot out from behind it,
    // the air stops them, and they tumble down.
    const flight = getProgress(moveTime, 220, 1350)
    const piece = getBotFaceOutlineContour(scene.radii, 0, 0, 5)
    for (let index = 0; index < 11; index++) {
      const noise = Math.sin(index * 127.1 + scene.turn * 74.7) * 43758.5453
      const chance = noise - Math.floor(noise)
      const angle = -Math.PI * (0.02 + 0.096 * index + 0.03 * (chance - 0.5))
      const up = -Math.sin(angle)
      const reach =
        (59 + 3 * up + 15 * ((chance * 9.7) % 1)) * (1 - (1 - flight) ** 4)
      const tumble = Math.cos((2.2 + 2 * chance) * Math.PI * flight + index)
      add(
        piece.map((value, axis) =>
          axis % 2 === 0 ? value : value * (0.35 + 0.65 * Math.abs(tumble))
        ),
        50 + reach * Math.cos(angle),
        48 - reach * up + 36 * flight * flight,
        amount * (0.09 + 0.07 * chance) * getLife(flight, 0.26, 0.45),
        angle + (index % 2 === 0 ? 2.5 : -2.5) * flight
      )
    }
  } else if (mark === "sparkle")
    for (const [x, y, size, delay] of [
      [91, 12, 0.82, 790],
      [6, 21, 0.5, 1400],
      [99, 40, 0.42, 2010],
    ] as const) {
      const life = ((time + delay) % 1830) / 1830
      if (life < 0.5)
        add(
          SPARK,
          x,
          y,
          amount * size * Math.sin(life * 2 * Math.PI),
          life * 1.4
        )
    }
  else if (mark === "steam")
    // A jet from each side: three puffs that swell as they go, the first farthest.
    for (let index = 0; index < 6; index++) {
      const late = index % 3
      const life = getProgress(moveTime, 320 + late * 70, 720)
      const reach = (20 - 7.8 * late) * (1 - (1 - life) ** 3)
      add(
        DOT,
        index < 3 ? scene.left - 4 - reach : scene.right + 4 + reach,
        36 - 0.5 * reach - 5 * life,
        amount * (4.3 - 1.1 * late) * getLife(life, 0.34, 0.45)
      )
    }
  else if (mark === "sweat") {
    const life = ((time + 500) % 1500) / 1500
    add(
      DROP,
      87 + 2 * life,
      14 + 22 * life * life,
      amount * 1.2 * getLife(life, 0.2, 0.3),
      -0.15
    )
  } else if (mark === "trail") {
    // What it has written so far; the line drops away on the carriage return.
    const left = scene.moveLength - moveTime
    const away = Math.min(1, Math.max(0, (330 - left) / 240))
    const from = 15
    const length = Math.max(0, 49 + scene.bodyX - from)
    if (scene.moveLength > 1000 && away < 1 && amount > 0.5 && length > 5)
      path += getContourPath(
        placeContour(
          getPillLine(away > 0 ? 58 : length, 2.4 * (1 - away)),
          from,
          99 + 5 * away,
          1
        )
      )
  } else if (mark === "voice") {
    // Each starts clear of what is inside it, however far that comes out.
    let x = scene.right + 3
    for (let index = 0; index < 2; index++) {
      const loud = Math.min(1, scene.voice * 2 - index * 0.6)
      if (loud < 0.25) break
      const size = amount * loud * (0.95 + index * 0.4)
      add(WAVE, x + 5.6 * size, 44, size)
      x += 7.7 * size + 2.5
    }
  }
  // Waves that travel in from the other side, louder as the voice is.
  else
    for (let index = 0; index < 2; index++) {
      const life = (time / 1500 + index / 2 + 0.25) % 1
      add(
        WAVE,
        scene.left - 20 + 16 * life,
        46,
        amount *
          (0.75 + 0.5 * scene.voice) *
          (1.25 - 0.6 * life) *
          getLife(life, 0.3, 0.3)
      )
    }
  return path
}
