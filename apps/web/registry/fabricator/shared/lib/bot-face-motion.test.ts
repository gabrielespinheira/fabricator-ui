import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import {
  BOT_FACE_ACTS,
  BOT_FACE_CHANNELS,
  BOT_FACE_GESTURE_MOVES,
  type BotFaceMove,
  getBotFaceEntrance,
} from "./bot-face-acting"
import { getBotFaceOutlineContour } from "./bot-face-body"
import { BOT_FACE_EYE_EDGE } from "./bot-face-eye-morph"
import {
  BOT_FACE_EYES,
  BOT_FACE_SHAPES,
  type BotFaceEyes,
  type BotFaceShape,
} from "./bot-face-model"
import {
  BOT_FACE_ENERGY,
  BOT_FACE_GESTURES,
  BOT_FACE_STATES,
  type BotFaceFrame,
  type BotFaceInput,
  type BotFaceState,
  createBotFaceMotion,
  drawBotFace,
  getBotFaceFigure,
  getBotFacePace,
  playBotFaceGesture,
  pokeBotFace,
  stepBotFaceMotion,
} from "./bot-face-motion"

const FRAME = 1000 / 60

type Face = Partial<BotFaceInput> & {
  shape?: BotFaceShape
  eyes?: BotFaceEyes
  from?: BotFaceState
  seed?: number
}

function createFace({
  shape = "squircle",
  eyes = "slant",
  from = "idle",
  seed = 1,
  ...rest
}: Face = {}) {
  const figure = getBotFaceFigure(shape, eyes)
  const motion = createBotFaceMotion(from, figure, seed)
  const input: BotFaceInput = {
    state: from,
    figure,
    energy: 1,
    blink: true,
    attention: null,
    level: null,
    isPressed: false,
    ...rest,
  }
  return {
    motion,
    input,
    draw: () => drawBotFace(motion, input),
    /** Lives for a while, a frame at a time. */
    run(duration: number, onFrame?: (time: number) => void, delta = FRAME) {
      for (let frame = 1; frame <= Math.round(duration / delta); frame++) {
        stepBotFaceMotion(motion, input, delta)
        onFrame?.(frame * delta)
      }
    },
  }
}

function readPoints(path: string) {
  const values = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  return Array.from({ length: values.length / 2 }, (_, index) => ({
    x: values[index * 2]!,
    y: values[index * 2 + 1]!,
  }))
}

function getSpan(path: string, axis: "x" | "y") {
  const values = readPoints(path).map((point) => point[axis])
  return Math.max(...values) - Math.min(...values)
}

function getMiddle(path: string, axis: "x" | "y") {
  const values = readPoints(path).map((point) => point[axis])
  return (Math.max(...values) + Math.min(...values)) / 2
}

/** Where a frame puts a point of the box, 100 units wide. */
function place(
  { body: [a, b, c, d, x, y] }: BotFaceFrame,
  atX: number,
  atY: number
) {
  return {
    x: a * (atX - 50) + c * (atY - 50) + x + 50,
    y: b * (atX - 50) + d * (atY - 50) + y + 50,
  }
}

/** Whether an outline has any of these points inside it. */
function hasInside(
  outline: { x: number; y: number }[],
  points: { x: number; y: number }[]
) {
  return points.some(({ x, y }) => {
    let isInside = false
    outline.forEach((from, index) => {
      const to = outline[(index + 1) % outline.length]!
      if (
        from.y > y !== to.y > y &&
        x < from.x + ((to.x - from.x) * (y - from.y)) / (to.y - from.y)
      )
        isInside = !isInside
    })
    return isInside
  })
}

const listMoves = (): [string, BotFaceMove, boolean][] => [
  ...BOT_FACE_STATES.flatMap((state) =>
    BOT_FACE_ACTS[state].moves.map(
      (move, index) =>
        [
          `${state} ${index}`,
          move,
          // Played back to back, it may end where it starts instead of at rest.
          BOT_FACE_ACTS[state].pause[1] === 0,
        ] as [string, BotFaceMove, boolean]
    )
  ),
  ...Object.entries(BOT_FACE_GESTURE_MOVES).map(
    ([name, move]) => [name, move, false] as [string, BotFaceMove, boolean]
  ),
  ...BOT_FACE_STATES.flatMap((from) =>
    BOT_FACE_STATES.map(
      (to) =>
        [`${from} to ${to}`, getBotFaceEntrance(from, to), false] as [
          string,
          BotFaceMove,
          boolean,
        ]
    )
  ),
]

describe("the acting", () => {
  it("keeps the ten states it shipped with and gives every one something to do", () => {
    expect(BOT_FACE_STATES.slice(0, 10)).toEqual([
      "idle",
      "listening",
      "thinking",
      "working",
      "speaking",
      "happy",
      "sad",
      "questioning",
      "awaiting-permission",
      "error",
    ])
    for (const state of BOT_FACE_STATES)
      expect(BOT_FACE_ACTS[state].moves.length, state).toBeGreaterThan(0)
  })

  it("brings every move back to rest inside its own length", () => {
    for (const [name, move, isLoop] of listMoves()) {
      for (const channel of [...BOT_FACE_CHANNELS, "spin"] as const) {
        const track = move[channel]
        if (!track) continue
        const label = `${name} ${channel}`
        const times = track.filter((_, index) => index % 2 === 0)
        const values = track.filter((_, index) => index % 2 === 1)
        expect(times.length, label).toBe(values.length)
        expect(times[0], label).toBeGreaterThanOrEqual(0)
        expect(times.at(-1), label).toBeLessThanOrEqual(move.length)
        times.forEach((time, index) => {
          if (index > 0) expect(time, label).toBeGreaterThan(times[index - 1]!)
        })
        const last = values.at(-1)!
        // A turn stays where it lands: a whole step looks the same as none.
        if (channel === "turn" || channel === "spin") expect(last % 1).toBe(0)
        else if (channel === "tilt") expect(last % 360, label).toBe(0)
        else expect(last, label).toBe(isLoop ? values[0] : 0)
      }
    }
  })

  it("enters a state by what came before it", () => {
    const fromIdle = getBotFaceEntrance("idle", "working")
    expect(getBotFaceEntrance("sleeping", "working")).not.toBe(fromIdle)
    expect(getBotFaceEntrance("awaiting-permission", "working")).not.toBe(
      fromIdle
    )
    expect(getBotFaceEntrance("questioning", "thinking")).toBe(
      getBotFaceEntrance("awaiting-permission", "working")
    )
    // Nothing softens a failure.
    expect(getBotFaceEntrance("sleeping", "error")).toBe(
      getBotFaceEntrance("working", "error")
    )
  })
})

describe("a face without motion", () => {
  it("tells every state apart, in every eye style", () => {
    for (const eyes of BOT_FACE_EYES) {
      const drawings = BOT_FACE_STATES.map((from) =>
        JSON.stringify(createFace({ from, eyes }).draw())
      )
      expect(new Set(drawings).size, eyes).toBe(BOT_FACE_STATES.length)
    }
  })

  it("draws the same thing on the server and in the browser", () => {
    for (const from of BOT_FACE_STATES)
      expect(createFace({ from, seed: 4242 }).draw()).toEqual(
        createFace({ from, seed: 7 }).draw()
      )
  })

  it("starts to move from that same drawing", () => {
    for (const from of BOT_FACE_STATES) {
      const face = createFace({ from })
      const still = face.draw()
      face.run(FRAME)
      const next = face.draw()
      still.body.forEach((value, index) =>
        expect(Math.abs(value - next.body[index]!), from).toBeLessThan(
          index < 4 ? 0.02 : 1
        )
      )
    }
  })
})

describe("a face in motion", () => {
  // Every state on every silhouette, for as long as it takes to see its moves.
  const audit = BOT_FACE_STATES.map((state, index) => {
    const worst = { state, outside: 0, above: 0, beside: 0, isFinite: true }
    BOT_FACE_SHAPES.forEach((shape, turn) => {
      const face = createFace({
        shape,
        eyes: BOT_FACE_EYES[(turn + index) % BOT_FACE_EYES.length],
        seed: turn * 991 + 3,
      })
      face.run(300)
      face.input.state = state
      let frame = 0
      face.run(5000, () => {
        if (frame++ % 4 !== 0) return
        const drawing = face.draw()
        const { radii, form } = face.motion
        worst.isFinite &&= !/NaN|Infinity|undefined/.test(
          JSON.stringify(drawing) + drawing.body.join()
        )
        const turned = (drawing.turn * Math.PI) / 180
        for (const { x, y } of [
          ...readPoints(drawing.left),
          ...readPoints(drawing.right),
        ]) {
          const angle = Math.atan2(y - form.y, x - form.x) - turned
          const ray =
            (((angle + Math.PI) / (2 * Math.PI)) * radii.length +
              radii.length * 4) %
            radii.length
          const near = radii[Math.floor(ray)]!
          const next = radii[(Math.floor(ray) + 1) % radii.length]!
          const reach = near + (next - near) * (ray % 1)
          worst.outside = Math.max(
            worst.outside,
            Math.hypot(x - form.x, y - form.y) + BOT_FACE_EYE_EDGE - reach
          )
        }
        for (let step = 0; step < radii.length; step += 5) {
          const angle = (step / radii.length) * 2 * Math.PI - Math.PI + turned
          const { x, y } = place(
            drawing,
            form.x + radii[step]! * Math.cos(angle),
            form.y + radii[step]! * Math.sin(angle)
          )
          worst.above = Math.max(worst.above, -y)
          worst.beside = Math.max(worst.beside, -x, x - 100)
        }
      })
    })
    return worst
  })

  it.each(audit)(
    "keeps the eyes on the face while $state, whatever its shape",
    ({ outside, isFinite }) => {
      expect(isFinite).toBe(true)
      expect(outside).toBeLessThan(1.5)
    }
  )

  it.each(audit)("stays close to its box while $state", ({ above, beside }) => {
    expect(above).toBeLessThan(26)
    expect(beside).toBeLessThan(20)
  })

  it("picks up from wherever it was when it is interrupted", () => {
    const face = createFace()
    let last = face.draw()
    let index = 0
    face.run(12_000, (time) => {
      // Never long enough to arrive.
      if (time > (index + 1) * 130)
        face.input.state = BOT_FACE_STATES[(index++ * 7) % 26]!
      const next = face.draw()
      for (const [x, y] of [
        [5, 5],
        [95, 5],
        [5, 95],
        [95, 95],
      ] as const) {
        const from = place(last, x, y)
        const to = place(next, x, y)
        expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(8)
      }
      last = next
    })
    expect(index).toBeGreaterThan(80)
  })

  it("keeps its speed through a change of state", () => {
    const face = createFace()
    face.input.state = "happy"
    face.run(180)
    const pose = { ...face.motion.pose }
    const velocity = { ...face.motion.velocity }
    expect(Object.values(velocity).some((value) => value !== 0)).toBe(true)
    face.input.state = "sad"
    stepBotFaceMotion(face.motion, face.input, 0)
    for (const channel of BOT_FACE_CHANNELS) {
      expect(face.motion.pose[channel]).toBeCloseTo(pose[channel], 9)
      expect(face.motion.velocity[channel]).toBeCloseTo(velocity[channel], 9)
    }
  })

  it("lives the same life at 60 and 120 frames a second", () => {
    for (const state of ["thinking", "happy", "error"] as const) {
      const run = (delta: number) => {
        const face = createFace()
        face.input.state = state
        face.run(2000, undefined, delta)
        return face.motion.pose
      }
      const slow = run(FRAME)
      const fast = run(FRAME / 2)
      for (const channel of ["x", "y", "roll", "yaw", "pitch"] as const)
        expect(
          Math.abs(slow[channel] - fast[channel]),
          `${state} ${channel}`
        ).toBeLessThan(1)
      for (const channel of ["squash", "open", "gazeX", "gazeY"] as const)
        expect(
          Math.abs(slow[channel] - fast[channel]),
          `${state} ${channel}`
        ).toBeLessThan(0.05)
    }
  })

  it("looks before it turns its head", () => {
    const face = createFace({ attention: { x: 1, y: 0 } })
    face.run(80)
    const { pose, target } = face.motion
    expect(pose.gazeX / target.gazeX).toBeGreaterThan(
      pose.yaw / target.yaw + 0.1
    )
  })

  it("never makes the same move twice in a row", () => {
    for (const state of BOT_FACE_STATES) {
      const { moves } = BOT_FACE_ACTS[state]
      if (moves.length < 2) continue
      const face = createFace()
      face.input.state = state
      const played: BotFaceMove[] = []
      let count = 0
      face.run(40_000, () => {
        const { playing, moveCount } = face.motion
        if (!playing || moveCount === count) return
        count = moveCount
        played.push(playing.move)
      })
      expect(new Set(played).size, state).toBeGreaterThanOrEqual(moves.length)
      played.forEach((move, index) => {
        if (index > 0) expect(move, state).not.toBe(played[index - 1])
      })
    }
  })

  it("keeps two faces out of step", () => {
    const pose = (seed: number) => {
      const face = createFace({ seed })
      const poses: number[] = []
      face.run(12_000, () => poses.push(face.motion.pose.yaw))
      return poses
    }
    const first = pose(11)
    const second = pose(4096)
    expect(
      first.filter((yaw, index) => Math.abs(yaw - second[index]!) > 2).length
    ).toBeGreaterThan(first.length / 4)
  })
})

// They share the body's colour, so two that touch become one odd shape.
describe("the marks", () => {
  // Confetti comes out from behind the body, so it has to cross its edge.
  const states = BOT_FACE_STATES.filter(
    (state) => BOT_FACE_ACTS[state].mark && state !== "celebrating"
  )
  it.each(states)("stay clear of the body and each other while %s", (state) => {
    for (const shape of BOT_FACE_SHAPES) {
      const face = createFace({ shape, from: state, state })
      let marks = 0
      for (let sample = 0; sample < 40; sample++) {
        face.run(190)
        const frame = face.draw()
        const { radii, form } = face.motion
        // A hair smaller, for the ball that lands on it.
        const body = readPoints(
          getBotFaceOutlineContour(
            radii.map((radius) => radius - 1),
            form.x,
            form.y
          ).join(" ")
        ).map(({ x, y }) => place(frame, x, y))
        const pieces = frame.mark.split("M").slice(1).map(readPoints)
        marks += pieces.length
        pieces.forEach((piece, index) => {
          expect(hasInside(body, piece), `${shape} body`).toBe(false)
          for (const other of pieces.slice(index + 1))
            expect(hasInside(piece, other), `${shape} marks`).toBe(false)
        })
      }
      expect(marks, shape).toBeGreaterThan(0)
    }
  })

  it("let one z go with each breath out", () => {
    const face = createFace({ from: "sleeping", state: "sleeping" })
    const getSizes = () =>
      face
        .draw()
        .mark.split("M")
        .slice(1)
        .map((path) => getSpan(path, "x"))
    let born = 0
    let before = getSizes().length
    const { breaths } = face.motion
    face.run(40_000, () => {
      const now = getSizes().length
      if (now > before) born += 1
      before = now
    })
    expect(born).toBe(Math.round(face.motion.breaths - breaths))
  })
})

describe("the eyes", () => {
  function getBlinks(face: ReturnType<typeof createFace>, duration: number) {
    let isShut = false
    let blinks = 0
    face.run(duration, () => {
      const height = getSpan(face.draw().left, "y")
      if (height < 3 && !isShut) blinks += 1
      isShut = height < 3
    })
    return blinks
  }

  it("blink about as often as a person's do", () => {
    // Someone talking blinks more than someone reading.
    const speaking = getBlinks(createFace({ from: "speaking" }), 60_000)
    const reading = getBlinks(createFace({ from: "reading" }), 60_000)
    expect(speaking).toBeGreaterThan(18)
    expect(speaking).toBeLessThan(40)
    expect(reading).toBeGreaterThan(5)
    expect(reading).toBeLessThan(18)
  })

  it("stay open when blinking is off", () => {
    expect(
      getBlinks(createFace({ from: "speaking", blink: false }), 30_000)
    ).toBe(0)
  })

  it("follow what the face is told to look at, and then go their own way", () => {
    const face = createFace({ attention: { x: 1, y: 0 } })
    const middle = getMiddle(createFace().draw().left, "x")
    face.run(700)
    expect(getMiddle(face.draw().left, "x")).toBeGreaterThan(middle + 15)
    face.input.attention = { x: -1, y: 0 }
    face.run(700)
    expect(getMiddle(face.draw().left, "x")).toBeLessThan(middle - 10)
    face.input.attention = null
    face.run(700)
    expect(Math.abs(face.motion.target.gazeX)).toBeLessThan(0.95)
  })
})

describe("the voice", () => {
  const getVoices = (input: Face) => {
    const face = createFace(input)
    const heights: number[] = []
    const waves: string[] = []
    face.run(3000, () => {
      const drawing = face.draw()
      heights.push(drawing.body[3])
      waves.push(drawing.mark)
    })
    return {
      swing: Math.max(...heights) - Math.min(...heights),
      hasWaves: waves.slice(30).some((path) => path !== ""),
    }
  }

  it("moves the body by the loudness it is given", () => {
    const quiet = getVoices({ from: "speaking", level: 0 })
    const loud = getVoices({ from: "speaking", level: 1 })
    expect(quiet.hasWaves).toBe(false)
    expect(loud.hasWaves).toBe(true)
    expect(loud.swing).toBeGreaterThan(quiet.swing)
  })

  it("is made up while speaking, and only then", () => {
    expect(getVoices({ from: "speaking" }).hasWaves).toBe(true)
    const listener = createFace({ from: "listening" })
    listener.run(2000)
    expect(listener.motion.voice).toBeLessThan(0.01)
  })
})

describe("gestures", () => {
  it.each(BOT_FACE_GESTURES)("%s shows, and hands the face back", (gesture) => {
    const face = createFace({ seed: 5, blink: true })
    face.run(400)
    const before = JSON.stringify(face.draw())
    playBotFaceGesture(face.motion, gesture)
    face.run(220)
    expect(JSON.stringify(face.draw())).not.toBe(before)
    const length =
      gesture === "blink" ? 0 : BOT_FACE_GESTURE_MOVES[gesture].length
    face.run(length + 900)
    expect(face.motion.gesture).toBeNull()
    expect(Math.abs(face.motion.pose.tilt)).toBeLessThan(1)
    expect(Math.abs(face.motion.pose.turn)).toBeLessThan(1)
  })

  it.each([
    ["spin", "turn", "squircle", 90, 360],
    ["spin", "turn", "heart", 360, 360],
    ["dizzy", "tilt", "squircle", 360, 720],
  ] as const)(
    "%s takes the %s of a %s all the way round without winding it back",
    (gesture, channel, shape, step, whole) => {
      const face = createFace({ shape })
      playBotFaceGesture(face.motion, gesture)
      let turned = 0
      let last = 0
      let back = 0
      face.run(BOT_FACE_GESTURE_MOVES[gesture].length + 700, () => {
        const value = face.motion.pose[channel]
        // The count starts over a whole step at a time.
        const change = value - last - Math.round((value - last) / step) * step
        turned += change
        back = Math.min(back, change)
        last = value
      })
      expect(turned).toBeCloseTo(whole, 0)
      // A spring may lean back a little once it is there.
      expect(back).toBeGreaterThan(-4)
    }
  )

  it("takes the place of the entrance when it comes with a new state", () => {
    const face = createFace()
    face.run(200)
    playBotFaceGesture(face.motion, "nod")
    face.input.state = "working"
    face.run(FRAME)
    expect(face.motion.gesture).not.toBeNull()
    expect(face.motion.playing).toBeNull()

    // One that was already under way gives in to the state.
    const late = createFace()
    playBotFaceGesture(late.motion, "nod")
    late.run(400)
    late.input.state = "working"
    late.run(FRAME)
    expect(late.motion.gesture).toBeNull()
    expect(late.motion.playing).not.toBeNull()
  })

  it("gets dizzy when it is poked four times in a hurry", () => {
    const poke = (wait: number) => {
      const face = createFace()
      let isDizzy = false
      for (let count = 0; count < 4; count++) {
        pokeBotFace(face.motion)
        isDizzy ||= face.motion.gesture !== null
        face.run(wait)
      }
      return isDizzy
    }
    expect(poke(200)).toBe(true)
    expect(poke(600)).toBe(false)
  })
})

describe("the look's settings", () => {
  it("turns energy into the size of a move, never into the expression", () => {
    const hop = (energy: number) => {
      const face = createFace({ energy })
      playBotFaceGesture(face.motion, "hop")
      let height = 0
      face.run(700, () => (height = Math.min(height, face.motion.pose.y)))
      return -height
    }
    expect(hop(BOT_FACE_ENERGY.playful)).toBeGreaterThan(hop(1) * 1.2)
    expect(hop(BOT_FACE_ENERGY.calm)).toBeLessThan(hop(1) * 0.7)
    const eyes = (energy: number) => {
      const face = createFace({ energy, from: "angry" })
      face.run(200)
      return face.motion.pose.lid
    }
    expect(eyes(BOT_FACE_ENERGY.calm)).toBeCloseTo(
      eyes(BOT_FACE_ENERGY.playful),
      9
    )
  })

  it("follows the project's timing within reason", () => {
    expect(getBotFacePace(250, 380)).toBe(1)
    expect(getBotFacePace(360, 460)).toBeLessThan(1)
    expect(getBotFacePace(180, 300)).toBeGreaterThan(1)
    expect(getBotFacePace(1, 1)).toBe(1.6)
    expect(getBotFacePace(4000, 4000)).toBe(0.6)
  })
})

describe("React Native", () => {
  // Its compiler turns a worklet into a constant that holds what it calls, so
  // one declared further down is undefined there and fine on the web.
  it.each(["acting", "body", "contour", "eye-morph", "marks", "motion"])(
    "bot-face-%s declares its helpers before their use",
    (name) => {
      const source = readFileSync(
        new URL(`./bot-face-${name}.ts`, import.meta.url),
        "utf8"
      )
      const late = [...source.matchAll(/function (\w+)\(/g)]
        .filter(({ 1: helper, index }) =>
          new RegExp(`\\b${helper}\\(`).test(source.slice(0, index))
        )
        .map(({ 1: helper }) => helper)
      expect(late).toEqual([])
    }
  )
})
