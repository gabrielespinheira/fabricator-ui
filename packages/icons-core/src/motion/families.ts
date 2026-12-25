/**
 * Rigs composed for icons that share a drawing, so a family moves alike:
 *
 *   - a frame (circle, square, badge, …) braces while its mark makes the
 *     mark's own move, and pops as the mark lands;
 *   - a base with a state glyph (folder-plus, bell-check) reacts in its own way
 *     while the glyph moves;
 *   - an object with a badge (plus, minus, x, check, dot), the badge found by
 *     its shape, does the same;
 *   - an object crossed out (`-off`) gives a damped shudder as its slash
 *     strikes again.
 *
 * Parts are picked from the outline drawing; fill and duotone shapes follow
 * them (compile.ts).
 */
import type { IconDirection } from "../runtime/types"
import { getSharedFrame } from "../ui-families"
import type { UiIcon } from "../ui-icons"
import { getArchetype } from "./archetypes"
import { getUnits, type Unit } from "./compile"
import {
  beat,
  brace,
  easeInOut,
  easeOut,
  hop,
  nod,
  nudge,
  out,
  pass,
  pop,
  pulse,
  redraw,
  shake,
  spin,
  swing,
  tilt,
  wobble,
} from "./kit"
import {
  boundsOf,
  findCross,
  fromCentre,
  getStrokes,
  isDiagonal,
  isHorizontal,
  isSame,
  isTick,
  isVertical,
  round,
  takeOf,
} from "./shapes"
import type { Anchor, Box, Point, RigSpec, TrackSpec } from "./spec"

type Kind = "frame" | "state" | "badge" | "off"

type Split = {
  kind: Kind
  base: Unit[]
  mark: Unit[]
  /** What the mark draws: `check`, `arrow-up`, `slash`, … */
  markName: string
  /** The icon the base is drawn from, when it is one. */
  baseIcon?: UiIcon
}

/** How one part moves, as a function of where its tracks start. */
type Move = {
  origin?: Point | Anchor
  clip?: Box
  play: (part: string, at: number) => TrackSpec[]
  reset?: Record<string, number>
}

/** The units of a badge named by the icon's last word, found by shape. */
function findBadge(name: string, units: Unit[]): Unit[] | undefined {
  const strokes = getStrokes(units)
  switch (name) {
    case "plus":
      return findCross(strokes, isHorizontal, isVertical)
    case "x":
      return findCross(
        strokes,
        isDiagonal,
        (stroke, first) =>
          isDiagonal(stroke) &&
          Math.sign(stroke.dx * stroke.dy) !== Math.sign(first.dx * first.dy)
      )
    case "minus": {
      const lines = strokes.filter(
        (stroke) =>
          isHorizontal(stroke) &&
          stroke.length > 3.2 &&
          stroke.length < 10 &&
          fromCentre(stroke.middle) > 4.5
      )
      // Only a lone short line off the centre reads as a minus.
      return lines.length === 1 ? [lines[0]!.unit] : undefined
    }
    case "check": {
      const ticks = units.filter(isTick)
      return ticks.length === 1 ? ticks : undefined
    }
    case "dot": {
      const dots = units.filter(({ bounds, centre }) => {
        const size = Math.max(
          bounds.maxX - bounds.minX,
          bounds.maxY - bounds.minY
        )
        return size > 0.5 && size < 6.5 && fromCentre(centre) > 5
      })
      const dot = dots.sort(
        (a, b) => fromCentre(b.centre) - fromCentre(a.centre)
      )[0]
      return dot && dot.shape[0] === "circle" ? [dot] : undefined
    }
  }
}

function splitFrame(icon: UiIcon, units: Unit[]): Split | undefined {
  const frame = getSharedFrame(icon.node)
  if (!frame || frame === "panel" || icon.node.length < 2) return
  return {
    kind: "frame",
    base: units.filter((unit) => unit.element === 0),
    mark: units.filter((unit) => unit.element > 0),
    markName: icon.name.slice(icon.name.indexOf("-") + 1),
  }
}

function splitState(
  icon: UiIcon,
  units: Unit[],
  icons: ReadonlyMap<string, UiIcon>
): Split | undefined {
  const words = icon.name.split("-")
  for (let count = words.length - 1; count >= 1; count--) {
    const base = icons.get(words.slice(0, count).join("-"))
    if (!base || base.node.length >= icon.node.length) continue
    if (!base.node.every((element, index) => isSame(element, icon.node[index])))
      continue
    return {
      kind: "state",
      base: units.filter((unit) => unit.element < base.node.length),
      mark: units.filter((unit) => unit.element >= base.node.length),
      markName: words.slice(count).join("-"),
      baseIcon: base,
    }
  }
}

function splitOff(
  icon: UiIcon,
  units: Unit[],
  icons: ReadonlyMap<string, UiIcon>
): Split | undefined {
  if (!/-off(-|$)/.test(icon.name)) return
  const slash = getStrokes(units).find(
    ({ dx, dy }) =>
      Math.abs(dx) > 12 &&
      Math.abs(dy) > 12 &&
      Math.abs(Math.abs(dx) - Math.abs(dy)) < 3
  )?.unit
  if (!slash) return
  return {
    kind: "off",
    base: units.filter((unit) => unit !== slash),
    mark: [slash],
    markName: "slash",
    baseIcon: icons.get(icon.name.replace(/-off(?=-|$)/, "")),
  }
}

function splitBadge(
  icon: UiIcon,
  units: Unit[],
  icons: ReadonlyMap<string, UiIcon>
): Split | undefined {
  const words = icon.name.replace(/-2$/, "").split("-")
  const name = words.at(-1)!
  if (words.length < 2) return
  const mark = findBadge(name, units)
  if (!mark || mark.length === units.length) return
  return {
    kind: "badge",
    base: units.filter((unit) => !mark.includes(unit)),
    mark,
    markName: name,
    baseIcon: icons.get(words.slice(0, -1).join("-")),
  }
}

const STEP: Record<IconDirection, Point> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
  "up-left": [-1, -1],
  "up-right": [1, -1],
  "down-left": [-1, 1],
  "down-right": [1, 1],
}

const DIRECTION = "(up-left|up-right|down-left|down-right|up|down|left|right)"

/** The mark's own move, by what it draws. */
function getMarkMove(markName: string, units: Unit[]): Move {
  const plain = markName.replace(/-2$/, "")
  const name = /^(up|down|left|right)$/.test(plain) ? `arrow-${plain}` : plain
  const { minX, minY, maxX, maxY } = boundsOf(units)
  const span = Math.max(maxX - minX, maxY - minY)
  const arrow = new RegExp(`^(?:arrow|move)-${DIRECTION}$`).exec(name)?.[1]
  if (arrow) {
    const [x, y] = STEP[arrow as IconDirection]
    const distance = span + 3
    return {
      clip: [minX - 1.4, minY - 1.4, maxX + 1.4, maxY + 1.4],
      play: (part, at) => [
        pass(part, { x: x * distance, y: y * distance, at, duration: 0.8 }),
      ],
    }
  }
  const chevron = new RegExp(`^(?:chevrons?|triangle)-${DIRECTION}$`).exec(
    name
  )?.[1]
  if (chevron) {
    const [x, y] = STEP[chevron as IconDirection]
    return { play: (part, at) => [nudge(part, { x: x * 1.6, y: y * 1.6, at })] }
  }
  switch (name) {
    case "check":
    case "check-check":
      return {
        play: (part, at) => [
          redraw(part, { at, duration: 0.6 }),
          {
            part,
            at: at + 0.46,
            duration: 0.28,
            ease: easeOut,
            values: { scale: [1, 1.18, 1] },
          },
        ],
      }
    case "slash":
      return { play: (part, at) => [redraw(part, { at, duration: 0.6 })] }
    case "x":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.6,
            times: [0, 0.18, 0.62, 0.82, 1],
            ease: [easeOut, "inOut", easeInOut, easeInOut],
            values: {
              rotate: [0, -14, 98, 88, 90],
              scale: [1, 0.86, 1.08, 1, 1],
            },
          },
        ],
        reset: { rotate: 0 },
      }
    case "plus":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.62,
            times: [0, 0.22, 0.6, 1],
            ease: [easeOut, out, easeInOut],
            values: { rotate: [0, -12, 100, 90], scale: [1, 0.7, 1.12, 1] },
          },
        ],
        reset: { rotate: 0 },
      }
    case "minus":
    case "equal":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.5,
            times: [0, 0.26, 0.62, 0.84, 1],
            ease: [easeOut, out, easeInOut, easeInOut],
            values: { scaleX: [1, 0.5, 1.16, 0.97, 1] },
          },
        ],
      }
    case "dot":
      return { play: (part, at) => [pop(part, { scale: 1.45, at })] }
    case "heart":
      return { play: (part, at) => [beat(part, { at, scale: 1.2 })] }
    case "star":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.66,
            times: [0, 0.2, 0.6, 0.82, 1],
            ease: [easeOut, "inOut", easeInOut, easeInOut],
            values: {
              rotate: [0, -10, 78, 70, 72],
              scale: [1, 0.8, 1.14, 1, 1],
            },
          },
        ],
        reset: { rotate: 0 },
      }
    case "asterisk":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.62,
            times: [0, 0.2, 0.62, 1],
            ease: [easeOut, "inOut", easeInOut],
            values: { rotate: [0, -10, 66, 60], scale: [1, 0.84, 1.1, 1] },
          },
        ],
        reset: { rotate: 0 },
      }
    case "percent":
      return {
        play: (part, at) => [spin(part, { angle: 180, at, duration: 0.7 })],
        reset: { rotate: 0 },
      }
    case "exclamation-point":
    case "alert":
      return { play: (part, at) => [shake(part, { distance: 0.8, at })] }
    case "question-mark":
      return {
        origin: "bottom",
        play: (part, at) => [tilt(part, { angle: 12, at })],
      }
    case "info":
    case "lock":
    case "key":
    case "pin":
      return {
        origin: "bottom",
        play: (part, at) => [hop(part, { height: 1.4, at })],
      }
    case "user":
    case "user-round":
      return { origin: "bottom", play: (part, at) => [nod(part, { at })] }
    case "bell":
      return {
        origin: "top",
        play: (part, at) => [swing(part, { angle: 14, at })],
      }
    case "clock":
    case "timer":
      return { origin: "bottom", play: (part, at) => [wobble(part, { at })] }
    case "pen":
    case "pencil":
    case "pen-line":
      return {
        origin: "bottom-left",
        play: (part, at) => [tilt(part, { angle: -12, at })],
      }
    case "search":
      return {
        origin: "bottom-right",
        play: (part, at) => [tilt(part, { angle: 12, at })],
      }
    case "cog":
    case "settings":
    case "loader":
    case "refresh-cw":
    case "rotate-cw":
      return {
        play: (part, at) => [spin(part, { angle: 360, at, duration: 0.8 })],
        reset: { rotate: 0 },
      }
    case "sync":
      return {
        play: (part, at) => [spin(part, { angle: 360, at, duration: 0.8 })],
        reset: { rotate: 0 },
      }
    case "snow":
      return {
        play: (part, at) => [
          {
            part,
            at,
            duration: 0.62,
            times: [0, 0.2, 0.62, 1],
            ease: [easeOut, "inOut", easeInOut],
            values: { rotate: [0, -10, 66, 60], scale: [1, 0.86, 1.08, 1] },
          },
        ],
        reset: { rotate: 0 },
      }
    case "code":
      return { play: (part, at) => [shake(part, { distance: 0.7, at })] }
    case "activity":
    case "pulse":
      return { play: (part, at) => [redraw(part, { at, duration: 0.66 })] }
    case "music":
      return {
        origin: "bottom",
        play: (part, at) => [hop(part, { height: 1.3, at })],
      }
    case "reply":
      return { play: (part, at) => [nudge(part, { x: -1.4, at })] }
    case "play":
    case "text":
    case "terminal":
      return { play: (part, at) => [nudge(part, { x: 1.4, at })] }
    case "pause":
    case "stop":
    case "divide":
    case "ellipsis":
    case "more":
    case "menu":
      return { play: (part, at) => [pulse(part, { scale: 1.18, at })] }
    default:
      return { play: (part, at) => [pop(part, { scale: 1.16, at })] }
  }
}

/** A move made smaller, moved to another part and start; `keep` keys land on a symmetry angle, so they stay. */
function soften(
  track: TrackSpec,
  part: string,
  amount: number,
  at: number,
  keep: Record<string, number> = {}
) {
  const values = Object.fromEntries(
    Object.entries(track.values).map(([key, frames]) => {
      if (key in keep) return [key, frames]
      const rest = /^scale|^opacity|^pathLength/.test(key) ? 1 : 0
      return [key, frames.map((value) => round(rest + (value - rest) * amount))]
    })
  )
  return { ...track, part, values, at: round((track.at ?? 0) + at) }
}

/** The base's reaction: its own archetype, softer, or a gulp. */
function getBaseMove(split: Split, icon: UiIcon): Move {
  const base = split.baseIcon ?? icon
  if (split.kind === "frame" || OWN_MOTIONS.has(base.motion))
    return { origin: "center", play: (part, at) => [brace(part, { at })] }
  const archetype = getArchetype(base.motion, base.name)
  const [whole] = Object.values(archetype.parts)
  const isPass = Boolean(whole?.clip)
  const origin = whole?.origin ?? "bottom"
  if (isPass || base.motion === "rows")
    return {
      origin: "bottom",
      play: (part, at) => [
        {
          part,
          at,
          duration: 0.6,
          times: [0, 0.2, 0.5, 1],
          ease: [easeOut, out, easeInOut],
          values: { scaleY: [1, 0.93, 1.035, 1], scaleX: [1, 1.03, 0.99, 1] },
        },
      ],
    }
  const [first] = Object.values(archetype.reset ?? {})
  return {
    origin,
    play: (part, at) =>
      archetype.play.map((track) =>
        soften(track, part, split.kind === "off" ? 0.55 : 0.65, at, first)
      ),
    ...(first && { reset: { ...first } }),
  }
}

/** Motions of icons with their own components, which have no archetype. */
const OWN_MOTIONS = new Set(["sidebar-toggle", "panel-left", "panel-right"])

const OPPOSITE: Record<string, string> = {
  left: "right",
  right: "left",
  up: "down",
  down: "up",
}
const PANEL_SIDE: Record<string, string> = {
  left: "left",
  right: "right",
  top: "up",
  bottom: "down",
}

/** A panel's open and close chevrons point away from its side, or toward it. */
function getPanelMark(split: Split) {
  const side = /^panel-(left|right|top|bottom)$/.exec(
    split.baseIcon?.name ?? ""
  )?.[1]
  if (!side) return split.markName
  const toward = PANEL_SIDE[side]!
  return `chevron-${split.markName === "open" ? OPPOSITE[toward] : toward}`
}

/** A composed story ends within a second: a part that starts late plays faster. */
const LONGEST = 1

/** When each part starts, so the second answers the first. */
const TIMING: Record<Kind, { base: number; mark: number }> = {
  frame: { base: 0, mark: 0 },
  state: { base: 0, mark: 0.06 },
  badge: { base: 0, mark: 0.06 },
  off: { base: 0.28, mark: 0 },
}

/** What an icon is composed of, if it belongs to a family. */
export function splitFamily(
  icon: UiIcon,
  icons: ReadonlyMap<string, UiIcon>
): Split | undefined {
  const units = getUnits(icon.node, "node", "outline")
  const split =
    splitFrame(icon, units) ??
    splitState(icon, units, icons) ??
    splitOff(icon, units, icons) ??
    splitBadge(icon, units, icons)
  if (!split || split.base.length === 0 || split.mark.length === 0) return
  return split
}

export function getFamilyRig(
  icon: UiIcon,
  icons: ReadonlyMap<string, UiIcon>
): RigSpec | undefined {
  const split = splitFamily(icon, icons)
  if (!split) return
  const base = getBaseMove(split, icon)
  const mark = getMarkMove(getPanelMark(split), split.mark)
  const timing = TIMING[split.kind]
  const reset = {
    ...(base.reset && { base: base.reset }),
    ...(mark.reset && { mark: mark.reset }),
  }
  return {
    parts: {
      base: { take: split.base.map(takeOf), origin: base.origin ?? "bottom" },
      mark: {
        take: split.mark.map(takeOf),
        origin: mark.origin ?? "center",
        ...(mark.clip && { clip: mark.clip }),
        ...(split.kind !== "off" && { parent: "base" }),
      },
    },
    play: [
      ...base.play("base", timing.base),
      ...mark.play("mark", timing.mark),
    ].map((track) => {
      const at = track.at ?? 0
      return at + track.duration > LONGEST
        ? { ...track, duration: round(LONGEST - at) }
        : track
    }),
    ...(Object.keys(reset).length > 0 && { reset }),
  }
}
