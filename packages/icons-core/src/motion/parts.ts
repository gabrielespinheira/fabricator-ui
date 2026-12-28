/**
 * Archetypes that find their parts: list rows slide one by one, chart bars
 * grow, clock hands go round, signal arcs light up outward, sun rays turn by
 * their angle, ticks write themselves again, rain falls out of its cloud, and
 * a hopping object's small details pop as it lands. An icon whose drawing has
 * none of these parts keeps its whole-icon archetype.
 */
import type { UiIcon } from "../ui-icons"
import { getUnits, type Unit } from "./compile"
import {
  BEAT,
  easeIn,
  easeInOut,
  easeOut,
  hop,
  nudge,
  out,
  pass,
  redraw,
  spin,
} from "./kit"
import {
  boundsOf,
  gapTo,
  getStrokes,
  isHorizontal,
  isTick,
  isVertical,
  round,
  type Stroke,
  takeOf,
} from "./shapes"
import type { PartSpec, Point, RigSpec, TrackSpec } from "./spec"

type Bounds = ReturnType<typeof boundsOf>

const area = ({ minX, minY, maxX, maxY }: Bounds) =>
  Math.max(maxX - minX, 0.5) * Math.max(maxY - minY, 0.5)
const sizeOf = ({ minX, minY, maxX, maxY }: Bounds) =>
  Math.max(maxX - minX, maxY - minY)

/** A rig of named parts, each taking the units given. */
function rigOf(
  groups: readonly (readonly [
    string,
    readonly Unit[],
    Omit<PartSpec, "take">,
  ])[],
  play: TrackSpec[],
  extra: Omit<RigSpec, "parts" | "play"> = {}
): RigSpec {
  return {
    parts: Object.fromEntries(
      groups.map(([name, units, spec]) => [
        name,
        { take: units.map(takeOf), ...spec },
      ])
    ),
    play,
    ...extra,
  }
}

/** Each other unit joins the row whose lines it sits on, if any. */
function joinRows(rows: Stroke[][], units: Unit[]) {
  const members = rows.map((row) => row.map((line) => line.unit))
  for (const unit of units) {
    if (members.some((row) => row.includes(unit))) continue
    const index = rows.findIndex(
      ([line]) => Math.abs(unit.centre[1] - line!.middle[1]) < 1.6
    )
    if (index >= 0) members[index]!.push(unit)
  }
  return members
}

/** List rows slide right one after another. */
function rows(units: Unit[]): RigSpec | undefined {
  // A line touching other ink is a glyph's crossbar or foot, not a row.
  const lines = getStrokes(units)
    .filter((stroke) => isHorizontal(stroke) && stroke.length >= 3.5)
    .filter((stroke) =>
      units.every((unit) => unit === stroke.unit || gapTo(stroke, unit) > 2)
    )
    .sort((a, b) => a.middle[1] - b.middle[1])
  // Lines level with each other are one row.
  const levels: Stroke[][] = []
  for (const line of lines) {
    const level = levels.at(-1)
    if (level && line.middle[1] - level[0]!.middle[1] < 1) level.push(line)
    else levels.push([line])
  }
  if (levels.length < 2 || levels.length > 6) return
  const members = joinRows(levels, units)
  // A row slides as far as the ink beside it leaves room for, up to 2.4.
  const others = units.filter((unit) => !members.flat().includes(unit))
  const fits = (x: number) =>
    lines.every((line) =>
      others.every(
        (unit) =>
          gapTo(
            { ...line, middle: [line.middle[0] + x, line.middle[1]] },
            unit
          ) > 2
      )
    )
  let x = 2.4
  while (x > 1.2 && !fits(x)) x = round(x - 0.2)
  const names = members.map((_, index) => `row-${index}`)
  return rigOf(
    members.map((group, index) => [names[index]!, group, { origin: "left" }]),
    names.map((name, index) =>
      nudge(name, { x, at: round(index * 0.08), duration: 0.55 })
    )
  )
}

/** Bars shrink back and grow again, one after another, from their base. */
function bars(units: Unit[]): RigSpec | undefined {
  const width = ({ bounds }: Unit) => bounds.maxX - bounds.minX
  const height = ({ bounds }: Unit) => bounds.maxY - bounds.minY
  // The axis spans the chart both ways; a bar is long one way and thin the other.
  const others = units.filter((unit) => width(unit) < 12 || height(unit) < 12)
  const columns = others.filter(
    (unit) => width(unit) <= 5 && height(unit) >= 2.5
  )
  const rows = others.filter((unit) => height(unit) <= 5 && width(unit) >= 2.5)
  const sum = (list: Unit[], size: (unit: Unit) => number) =>
    list.reduce((total, unit) => total + size(unit), 0)
  const isColumns = sum(columns, height) >= sum(rows, width)
  const found = (isColumns ? columns : rows).sort((a, b) =>
    isColumns ? a.centre[0] - b.centre[0] : a.centre[1] - b.centre[1]
  )
  if (found.length < 2 || found.length > 6) return
  // A divider rides on the bar it sits in.
  const members = found.map((bar) => [bar])
  for (const unit of others) {
    if (found.includes(unit)) continue
    const index = found.findIndex(
      ({ bounds }) =>
        unit.centre[0] >= bounds.minX - 0.6 &&
        unit.centre[0] <= bounds.maxX + 0.6 &&
        unit.centre[1] >= bounds.minY - 0.6 &&
        unit.centre[1] <= bounds.maxY + 0.6
    )
    if (index >= 0) members[index]!.push(unit)
  }
  const names = found.map((_, index) => `bar-${index}`)
  const key = isColumns ? "scaleY" : "scaleX"
  return rigOf(
    members.map((group, index) => [
      names[index]!,
      group,
      { origin: isColumns ? "bottom" : "left" },
    ]),
    names.map((name, index) => ({
      part: name,
      at: round(index * 0.08),
      duration: 0.6,
      times: [0, 0.3, 0.62, 0.82, 1],
      ease: [easeIn, out, easeInOut, easeInOut],
      values: { [key]: [1, 0.3, 1.1, 0.97, 1] },
    }))
  )
}

/** The biggest round unit: a clock face, a sun's disc. */
function findDisc(units: Unit[]) {
  return units
    .filter(({ bounds }) => {
      const width = bounds.maxX - bounds.minX
      const height = bounds.maxY - bounds.minY
      return width > 4 && Math.abs(width - height) < 0.6
    })
    .sort((a, b) => area(b.bounds) - area(a.bounds))[0]
}

/** The hands go once round the face. */
function clock(units: Unit[]): RigSpec | undefined {
  const face = findDisc(units)
  if (!face || sizeOf(face.bounds) < 10) return
  const centre = face.centre
  const hands = units.filter((unit) => {
    if (unit === face || sizeOf(unit.bounds) > sizeOf(face.bounds) * 0.6)
      return false
    const { minX, minY, maxX, maxY } = unit.bounds
    return (
      centre[0] >= minX - 0.6 &&
      centre[0] <= maxX + 0.6 &&
      centre[1] >= minY - 0.6 &&
      centre[1] <= maxY + 0.6
    )
  })
  if (hands.length === 0) return
  return rigOf(
    [["hands", hands, { origin: [round(centre[0]), round(centre[1])] }]],
    [spin("hands", { angle: 360, duration: 0.9 })],
    { reset: { hands: { rotate: 0 } } }
  )
}

/** Rays turn by the angle between them while the disc swells. */
function rays(units: Unit[]): RigSpec | undefined {
  const disc = findDisc(units)
  if (!disc) return
  const centre = disc.centre
  const radius = sizeOf(disc.bounds) / 2
  const found = getStrokes(units).filter((stroke) => {
    if (stroke.length > 4.5 || stroke.unit === disc) return false
    // A ray stands clear of the disc: a cog's teeth grow out of its rim.
    const [x, y] = stroke.middle
    const ends = [-0.5, 0.5].map((end) =>
      Math.hypot(
        x + stroke.dx * end - centre[0],
        y + stroke.dy * end - centre[1]
      )
    )
    if (Math.min(...ends) < radius + 1) return false
    // A dot is a ray; a stroke points at the centre.
    if (stroke.length < 0.1) return true
    const along = Math.abs(
      stroke.dx * (y - centre[1]) - stroke.dy * (x - centre[0])
    )
    return along / stroke.length < 0.8
  })
  if (found.length < 6) return
  const angle = round(360 / found.length)
  return rigOf(
    [
      [
        "rays",
        found.map(({ unit }) => unit),
        { origin: [round(centre[0]), round(centre[1])] },
      ],
      ["disc", [disc], { origin: "center" }],
    ],
    [
      {
        part: "rays",
        duration: 0.7,
        times: [0, 0.2, 0.62, 0.82, 1],
        ease: [easeOut, "inOut", easeInOut, easeInOut],
        values: {
          rotate: [0, -8, angle + 5, angle - 1.5, angle],
          scale: [1, 0.92, 1.06, 1, 1],
        },
      },
      {
        part: "disc",
        at: BEAT.short,
        duration: 0.6,
        times: [0, 0.3, 0.7, 1],
        ease: [easeOut, out, easeInOut],
        values: { scale: [1, 0.9, 1.06, 1] },
      },
    ],
    { reset: { rays: { rotate: 0 } } }
  )
}

/** Signal arcs dim and light again from the source outward. */
function waves(units: Unit[], source?: Point): RigSpec | undefined {
  const levels = getStrokes(units).filter(isVertical)
  if (levels.length >= 3) {
    // An equaliser: each level bounces on its own beat.
    const sorted = levels.sort((a, b) => a.middle[0] - b.middle[0])
    const names = sorted.map((_, index) => `level-${index}`)
    const depth = [0.45, 0.7, 0.35, 0.6, 0.5, 0.4]
    return rigOf(
      sorted.map((level, index) => [
        names[index]!,
        [level.unit],
        { origin: "center" },
      ]),
      names.map((name, index) => ({
        part: name,
        at: round((index % 3) * 0.06),
        duration: 0.62,
        times: [0, 0.3, 0.62, 0.84, 1],
        ease: [easeInOut, easeInOut, easeInOut, easeInOut],
        values: { scaleY: [1, depth[index % depth.length]!, 1.18, 0.94, 1] },
      }))
    )
  }
  const body = [...units].sort((a, b) => area(b.bounds) - area(a.bounds))[0]
  const smallest = [...units].sort((a, b) => area(a.bounds) - area(b.bounds))[0]
  if (!body || !smallest) return
  // The source: a dot (wifi, rss), else the right edge of the body (a speaker).
  const dot = area(smallest.bounds) < 6 ? smallest : undefined
  const from: Point = source ??
    dot?.centre ?? [body.bounds.maxX, body.centre[1]]
  const arcs = units
    .filter(
      (unit) =>
        unit !== dot &&
        unit.shape[0] === "path" &&
        /[aAcCqQ]/.test(unit.shape[1].d ?? "") &&
        !/z/i.test(unit.shape[1].d ?? "")
    )
    .sort(
      (a, b) =>
        Math.hypot(a.centre[0] - from[0], a.centre[1] - from[1]) -
        Math.hypot(b.centre[0] - from[0], b.centre[1] - from[1])
    )
  if (arcs.length < 2 || arcs.length > 5) return
  const names = arcs.map((_, index) => `arc-${index}`)
  const origin: Point = [round(from[0]), round(from[1])]
  return rigOf(
    arcs.map((arc, index) => [names[index]!, [arc], { origin }]),
    names.map((name, index) => ({
      part: name,
      at: round(index * 0.09),
      duration: 0.5,
      times: [0, 0.3, 0.68, 1],
      ease: [easeOut, out, easeInOut],
      values: { opacity: [1, 0.2, 1, 1], scale: [1, 0.9, 1.04, 1] },
    }))
  )
}

/** Each tick writes itself again, one after another. */
function ticks(units: Unit[]): RigSpec | undefined {
  const found = units
    .filter(isTick)
    .sort((a, b) => a.centre[1] - b.centre[1] || a.centre[0] - b.centre[0])
  if (found.length === 0 || found.length > 4) return
  const names = found.map((_, index) => `tick-${index}`)
  return rigOf(
    found.map((tick, index) => [names[index]!, [tick], { origin: "center" }]),
    names.flatMap((name, index) => [
      redraw(name, { at: round(index * 0.12), duration: 0.6 }),
      {
        part: name,
        at: round(index * 0.12 + 0.46),
        duration: 0.28,
        ease: easeOut,
        values: { scale: [1, 1.14, 1] },
      },
    ])
  )
}

/** The cloud bobs; what falls from it falls through and comes again. */
function weather(units: Unit[], name: string): RigSpec | undefined {
  const cloud = [...units].sort((a, b) => area(b.bounds) - area(a.bounds))[0]
  if (!cloud || area(cloud.bounds) < 90) return
  const below = units.filter(
    (unit) =>
      unit !== cloud &&
      unit.centre[1] > cloud.centre[1] + 1 &&
      sizeOf(unit.bounds) < 11
  )
  if (below.length === 0) return
  const isBolt = /lightning|zap/.test(name)
  const top = Math.min(...below.map((unit) => unit.bounds.minY))
  const bottom = Math.max(...below.map((unit) => unit.bounds.maxY))
  const drop = round(bottom - top + 2.4)
  return rigOf(
    [
      [
        "cloud",
        units.filter((unit) => !below.includes(unit)),
        { origin: "bottom" },
      ],
      [
        "fall",
        below,
        isBolt
          ? { origin: "top" }
          : { origin: "center", clip: [-0.5, round(top - 1.2), 24.5, 24.5] },
      ],
    ],
    [
      {
        part: "cloud",
        duration: 0.8,
        times: [0, 0.3, 0.62, 1],
        ease: [easeInOut, easeInOut, easeInOut],
        values: { y: [0, -0.7, 0.25, 0] },
      },
      isBolt
        ? {
            part: "fall",
            at: BEAT.mid,
            duration: 0.5,
            times: [0, 0.2, 0.4, 0.6, 1],
            ease: [easeOut, easeIn, easeOut, easeInOut],
            values: {
              opacity: [1, 0.15, 1, 0.3, 1],
              scaleY: [1, 1.1, 0.96, 1.04, 1],
            },
          }
        : pass("fall", { y: drop, at: BEAT.mid, duration: 0.8 }),
    ]
  )
}

/** The object hops; its small details pop as it lands. */
function hopWithDetails(units: Unit[]): RigSpec | undefined {
  if (units.length < 2) return
  const drawing = boundsOf(units)
  const details = units.filter((unit) => {
    const { minX, minY, maxX, maxY } = unit.bounds
    return (
      area(unit.bounds) < area(drawing) * 0.06 &&
      sizeOf(unit.bounds) < 6 &&
      minX > drawing.minX + 1 &&
      maxX < drawing.maxX - 1 &&
      minY > drawing.minY + 1 &&
      maxY < drawing.maxY - 1
    )
  })
  if (details.length === 0 || details.length > 3) return
  const names = details.map((_, index) => `detail-${index}`)
  return rigOf(
    [
      ["icon", [], { whole: true, origin: "bottom" }],
      ...details.map(
        (detail, index) =>
          [names[index]!, [detail], { origin: "center" as const }] as const
      ),
    ],
    [
      hop("icon", { height: 1.8 }),
      ...names.map((name, index): TrackSpec => ({
        part: name,
        at: round(0.4 + index * 0.06),
        duration: 0.34,
        times: [0, 0.4, 1],
        ease: [easeOut, easeInOut],
        values: { scale: [1, 1.3, 1] },
      })),
    ]
  )
}

/** A part-aware rig for an icon outside the families, if its drawing has the parts. */
export function getPartRig(icon: UiIcon): RigSpec | undefined {
  const units = getUnits(icon.node, "node", "outline")
  switch (icon.motion) {
    case "rows":
      return rows(units)
    case "bars":
      return bars(units)
    case "clock":
      return clock(units)
    case "turn":
      return rays(units)
    case "radiate":
    case "sound":
      return waves(units)
    case "check":
      return ticks(units)
    case "sweep":
      return /rain|drizzle|hail|snow|lightning|zap/.test(icon.name)
        ? weather(units, icon.name)
        : undefined
    case "settle":
    case "open":
    case "hop":
      return hopWithDetails(units)
  }
}
