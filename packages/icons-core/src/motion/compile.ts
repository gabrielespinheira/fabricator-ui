import { type Bounds, getBounds } from "../geometry"
import { UI_STROKE_WIDTH } from "../runtime/attributes"
import type {
  AnimatedDrawing,
  AnimatedElement,
  AnimatedRig,
  AnimatedRigPart,
  IconElement,
  IconWeight,
} from "../runtime/types"
import { splitPath } from "../ui-geometry"
import { measureReach, type ReachShape, samplePoints } from "./reach"
import type { Anchor, Box, Point, RigSpec } from "./spec"

type Layer = "node" | "secondary" | "cutout"

/** Shapes a weight is drawn with, ready for parts: one per subpath, or per island of a face. */
export type Unit = {
  layer: Layer
  element: number
  /** The subpath, when the element splits. */
  sub?: number
  shape: IconElement
  bounds: Bounds
  centre: Point
}

/** Rest values: the first keyframe of every track, and the last unless a reset or hold says otherwise. */
export const REST: Readonly<Record<string, number>> = {
  x: 0,
  y: 0,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  skewX: 0,
  skewY: 0,
  opacity: 1,
  pathLength: 1,
}
const MOVABLE = new Set(Object.keys(REST))

/** The shortest a story may run, start to end, and the longest. */
export const PLAY_LIMITS = { min: 0.5, max: 1 } as const

function isFace([, attributes]: IconElement, layer: Layer, weight: IconWeight) {
  if (attributes.stroke && attributes.stroke !== "none") return false
  if (layer === "secondary") return true
  if (weight === "fill" && layer === "node") return true
  return Boolean(attributes.fill && attributes.fill !== "none")
}

function boundsOf(shape: IconElement): Bounds {
  return getBounds([shape])
}

function centreOf({ minX, minY, maxX, maxY }: Bounds): Point {
  return [(minX + maxX) / 2, (minY + maxY) / 2]
}

function overlaps(first: Bounds, second: Bounds, slack = 0.05) {
  return (
    first.minX <= second.maxX + slack &&
    second.minX <= first.maxX + slack &&
    first.minY <= second.maxY + slack &&
    second.minY <= first.maxY + slack
  )
}

/** Faces split only between islands that don't touch, so even-odd holes stay with their face. */
function groupIslands(bounds: Bounds[]) {
  const group = bounds.map((_, index) => index)
  const find = (index: number): number =>
    group[index] === index ? index : (group[index] = find(group[index]!))
  for (let first = 0; first < bounds.length; first++)
    for (let second = first + 1; second < bounds.length; second++)
      if (overlaps(bounds[first]!, bounds[second]!))
        group[find(first)] = find(second)
  const islands = new Map<number, number[]>()
  bounds.forEach((_, index) => {
    const root = find(index)
    islands.set(root, [...(islands.get(root) ?? []), index])
  })
  return [...islands.values()]
}

export function getUnits(
  elements: IconElement[],
  layer: Layer,
  weight: IconWeight
): Unit[] {
  return elements.flatMap((element, index): Unit[] => {
    const [tag, attributes] = element
    const whole = () => {
      const bounds = boundsOf(element)
      return [
        {
          layer,
          element: index,
          shape: element,
          bounds,
          centre: centreOf(bounds),
        },
      ]
    }
    if (tag !== "path" || !attributes.d) return whole()
    const subpaths = splitPath(attributes.d)
    if (subpaths.length < 2) return whole()
    const shapes = subpaths.map(([, { d }]): IconElement => [
      "path",
      { ...attributes, d: d ?? "" },
    ])
    const bounds = shapes.map(boundsOf)
    if (!isFace(element, layer, weight))
      return shapes.map((shape, sub) => ({
        layer,
        element: index,
        sub,
        shape,
        bounds: bounds[sub]!,
        centre: centreOf(bounds[sub]!),
      }))
    const islands = groupIslands(bounds)
    if (islands.length < 2) return whole()
    return islands.map((members, sub) => {
      const shape: IconElement = [
        "path",
        {
          ...attributes,
          d: members.map((member) => shapes[member]![1].d).join(""),
        },
      ]
      const island = boundsOf(shape)
      return {
        layer,
        element: index,
        sub,
        shape,
        bounds: island,
        centre: centreOf(island),
      }
    })
  })
}

function union(bounds: Bounds[]): Bounds {
  return {
    minX: Math.min(...bounds.map(({ minX }) => minX)),
    minY: Math.min(...bounds.map(({ minY }) => minY)),
    maxX: Math.max(...bounds.map(({ maxX }) => maxX)),
    maxY: Math.max(...bounds.map(({ maxY }) => maxY)),
  }
}

function grow({ minX, minY, maxX, maxY }: Bounds, by: number): Bounds {
  return { minX: minX - by, minY: minY - by, maxX: maxX + by, maxY: maxY + by }
}

function contains(outer: Bounds, inner: Bounds) {
  return (
    inner.minX >= outer.minX &&
    inner.minY >= outer.minY &&
    inner.maxX <= outer.maxX &&
    inner.maxY <= outer.maxY
  )
}

function isInside([x, y]: Point, { minX, minY, maxX, maxY }: Bounds) {
  return x >= minX && x <= maxX && y >= minY && y <= maxY
}

function isInBox([x, y]: Point, [x1, y1, x2, y2]: Box) {
  return x >= x1 && x <= x2 && y >= y1 && y <= y2
}

const area = ({ minX, minY, maxX, maxY }: Bounds) =>
  Math.max(maxX - minX, 0.01) * Math.max(maxY - minY, 0.01)

function overlapArea(first: Bounds, second: Bounds) {
  const width =
    Math.min(first.maxX, second.maxX) - Math.max(first.minX, second.minX)
  const height =
    Math.min(first.maxY, second.maxY) - Math.max(first.minY, second.minY)
  return width < 0 || height < 0
    ? 0
    : Math.max(width, 0.01) * Math.max(height, 0.01)
}

const round = (value: number) => Math.round(value * 1000) / 1000

function anchorPoint(
  anchor: Anchor,
  { minX, minY, maxX, maxY }: Bounds
): Point {
  const x = anchor.endsWith("left")
    ? minX
    : anchor.endsWith("right")
      ? maxX
      : (minX + maxX) / 2
  const y = anchor.startsWith("top")
    ? minY
    : anchor.startsWith("bottom")
      ? maxY
      : (minY + maxY) / 2
  return [round(x), round(y)]
}

/** Each element once, or split into the parts its units belong to. */
function buildLayer(
  elements: IconElement[],
  units: Unit[],
  partOf: (unit: Unit) => number | undefined
): AnimatedElement[] {
  return elements.flatMap(([tag, attributes], index): AnimatedElement[] => {
    const own = units.filter((unit) => unit.element === index)
    const groups = new Map<number | undefined, Unit[]>()
    for (const unit of own)
      groups.set(partOf(unit), [...(groups.get(partOf(unit)) ?? []), unit])
    if (groups.size <= 1) {
      const [part] = groups.keys()
      return [part === undefined ? [tag, attributes] : [tag, attributes, part]]
    }
    return [...groups].map(([part, members]): AnimatedElement => {
      const shape: IconElement =
        members.length === 1
          ? members[0]!.shape
          : [
              "path",
              {
                ...attributes,
                d: members.map((member) => member.shape[1].d).join(""),
              },
            ]
      return part === undefined
        ? [shape[0], shape[1]]
        : [shape[0], shape[1], part]
    })
  })
}

export type WeightDrawing = {
  node: IconElement[]
  secondary?: IconElement[]
  cutout?: IconElement[]
}

export type RigInput = {
  name: string
  /** The outline drawing parts are picked from. */
  outline: IconElement[]
  /** Every weight as published. */
  weights: Record<IconWeight, WeightDrawing>
}

export type SplitDrawing = Pick<
  AnimatedDrawing,
  "node" | "secondary" | "cutout"
>

export type CompiledMotion = {
  rig: AnimatedRig
  /** Drawings split into parts; none when every part moves the whole drawing. */
  drawings?: Record<IconWeight, SplitDrawing>
  /** How far ink gets past the 24-unit box while playing, in icon units. */
  reach: number
}

export class RigError extends Error {
  override name = "RigError"
}

function fail(name: string, message: string): never {
  throw new RigError(`Animated ${name}: ${message}`)
}

/** Outline units a take names: "2" for a whole shape, "2:1" for one subpath. */
export function selectUnits(units: Unit[], take: string) {
  const [element, sub] = take.split(":").map(Number)
  if (element === undefined || !Number.isInteger(element)) return []
  return units.filter(
    (unit) =>
      unit.element === element && (sub === undefined || (unit.sub ?? 0) === sub)
  )
}

/** Copies outline shapes into one path, for an effect. */
function copyShape(name: string, units: Unit[], take: string): IconElement {
  const shapes = take
    .split(",")
    .flatMap((entry) => selectUnits(units, entry.trim()))
  if (shapes.length === 0)
    fail(name, `an effect copies "${take}", which the outline doesn't have`)
  if (shapes.length === 1) {
    const [tag, attributes] = shapes[0]!.shape
    return [
      tag,
      Object.fromEntries(
        Object.entries(attributes).filter(
          ([key]) => !/^(fill|stroke)/.test(key)
        )
      ),
    ]
  }
  if (shapes.some(({ shape }) => shape[0] !== "path"))
    fail(name, `an effect copies "${take}": only paths join`)
  return ["path", { d: shapes.map(({ shape }) => shape[1].d).join("") }]
}

/** Resolves a rig against an icon's drawings: parts, pivots and the split drawing of each weight. */
export function compileRig(input: RigInput, spec: RigSpec): CompiledMotion {
  const { name, outline } = input
  const effects = spec.effects ?? []
  const outlineUnits = getUnits(outline, "node", "outline")

  // Outline units, and which part claims each.
  const shapeNames = Object.keys(spec.parts)
  const claims = new Map<Unit, string>()
  for (const [part, { take }] of Object.entries(spec.parts)) {
    for (const entry of take ?? []) {
      const matches = selectUnits(outlineUnits, entry)
      if (matches.length === 0)
        fail(
          name,
          `part "${part}" takes "${entry}", which the outline doesn't have`
        )
      for (const unit of matches) claims.set(unit, part)
    }
  }
  for (const [part, { box }] of Object.entries(spec.parts)) {
    if (!box) continue
    for (const unit of outlineUnits)
      if (!claims.has(unit) && isInBox(unit.centre, box)) claims.set(unit, part)
  }

  // One part that takes the whole drawing moves it as a whole.
  const parts = { ...spec.parts }
  const [only] = shapeNames
  if (
    shapeNames.length === 1 &&
    only !== undefined &&
    !parts[only]!.whole &&
    outlineUnits.every((unit) => claims.get(unit) === only)
  ) {
    parts[only] = { ...parts[only]!, whole: true, take: undefined }
    claims.clear()
  }

  const wholes = shapeNames.filter((part) => parts[part]!.whole)
  if (wholes.length > 1) fail(name, "only one part can move the whole drawing")
  for (const part of wholes)
    if (parts[part]!.parent !== undefined)
      fail(
        name,
        `part "${part}" moves the whole drawing, so it can't ride on another`
      )

  const effectNames = effects.map((effect) => effect.part)
  const names = [...shapeNames, ...effectNames]
  if (new Set(names).size !== names.length)
    fail(name, "part names repeat between parts and effects")
  const index = new Map(names.map((part, position) => [part, position]))
  const owner = new Map(
    [...claims].map(([unit, part]) => [unit, index.get(part)!])
  )

  const drawingBounds = union(outlineUnits.map((unit) => unit.bounds))
  const memberBounds = (part: number) => {
    const members = outlineUnits.filter((unit) => owner.get(unit) === part)
    return members.length
      ? union(members.map((unit) => unit.bounds))
      : undefined
  }

  const rigParts: AnimatedRigPart[] = names.map((part, position) => {
    const shape = parts[part]
    const effect = effects.find((candidate) => candidate.part === part)
    const parent = shape?.parent ?? effect?.parent
    if (parent !== undefined && !parts[parent])
      fail(name, `part "${part}" rides on "${parent}", which isn't a part`)
    let origin: Point
    if (shape) {
      const bounds = shape.whole ? drawingBounds : memberBounds(position)
      if (!bounds) fail(name, `part "${part}" has no shapes in the outline`)
      const pivot = shape.origin ?? "center"
      origin = typeof pivot === "string" ? anchorPoint(pivot, bounds) : pivot
    } else {
      const drawn =
        typeof effect!.shape === "string"
          ? copyShape(name, outlineUnits, effect!.shape)
          : effect!.shape
      origin = effect!.origin ?? centreOf(boundsOf(drawn))
    }
    const clip = shape?.clip ?? effect?.clip
    return {
      origin: [round(origin[0]), round(origin[1])],
      ...(parent !== undefined && { parent: index.get(parent)! }),
      ...(clip && { clip: [...clip] as [number, number, number, number] }),
      ...(shape?.whole && { whole: true as const }),
    }
  })

  // A part can't ride on itself, however far up.
  rigParts.forEach((part, position) => {
    const seen = new Set([position])
    for (
      let parent = part.parent;
      parent !== undefined;
      parent = rigParts[parent]!.parent
    ) {
      if (seen.has(parent))
        fail(name, `part "${names[position]}" rides on itself`)
      seen.add(parent)
    }
  })

  const hasSplitParts = outlineUnits.some((unit) => owner.has(unit))
  let drawings: CompiledMotion["drawings"]
  if (hasSplitParts) {
    // Other weights' shapes join the part of the outline shapes they sit on:
    // the smallest single shape, or group of a part's shapes, that holds them.
    const groups = new Map<number | undefined, Unit[]>()
    for (const unit of outlineUnits)
      groups.set(owner.get(unit), [
        ...(groups.get(owner.get(unit)) ?? []),
        unit,
      ])
    const regions = [
      ...outlineUnits.map((unit) => ({
        part: owner.get(unit),
        bounds: unit.bounds,
      })),
      ...[...groups].map(([part, members]) => ({
        part,
        bounds: union(members.map((unit) => unit.bounds)),
      })),
    ].map(({ part, bounds }) => ({ part, box: grow(bounds, 1.25) }))
    const nearest = (unit: Unit) => {
      // A copy of an outline shape, like Duotone's tint along a slash, moves with it.
      const twin = outlineUnits.find((candidate) =>
        (["minX", "minY", "maxX", "maxY"] as const).every(
          (edge) => Math.abs(candidate.bounds[edge] - unit.bounds[edge]) < 0.05
        )
      )
      if (twin) return owner.get(twin)
      const candidates = regions.filter(
        ({ box }) =>
          isInside(unit.centre, box) && contains(grow(box, 2), unit.bounds)
      )
      if (candidates.length > 0)
        return candidates.reduce((best, region) =>
          area(region.box) < area(best.box) ? region : best
        ).part
      const touching = regions
        .map((region) => ({
          region,
          shared: overlapArea(region.box, unit.bounds),
        }))
        .filter(({ shared }) => shared > 0)
      if (touching.length === 0) return undefined
      return touching.reduce((best, next) =>
        next.shared > best.shared ? next : best
      ).region.part
    }
    const byOutline = (unit: Unit) => {
      const match = outlineUnits.find(
        (candidate) =>
          candidate.element === unit.element && candidate.sub === unit.sub
      )
      return match ? owner.get(match) : undefined
    }
    const sameAsOutline = (node: IconElement[]) =>
      node.length === outline.length &&
      node.every(
        ([tag, attributes], position) =>
          tag === outline[position]![0] &&
          attributes.d === outline[position]![1].d
      )
    // A part kept still in a weight hands its shapes there to its parent.
    const settle = (part: number | undefined, weight: IconWeight) => {
      while (part !== undefined && parts[names[part]!]?.still?.includes(weight))
        part = rigParts[part]!.parent
      return part
    }
    const build = (weight: IconWeight): SplitDrawing => {
      const drawing = input.weights[weight]
      const result: Partial<Record<Layer, AnimatedElement[]>> = {}
      for (const layer of ["node", "secondary", "cutout"] as const) {
        const elements = drawing[layer]
        if (!elements?.length) continue
        const units = getUnits(elements, layer, weight)
        const find =
          layer === "node" && sameAsOutline(elements) ? byOutline : nearest
        result[layer] = buildLayer(elements, units, (unit) =>
          settle(find(unit), weight)
        )
      }
      return result as SplitDrawing
    }
    drawings = {
      outline: build("outline"),
      fill: build("fill"),
      duotone: build("duotone"),
    }
  }

  // Tracks keep to the rest drawing at both ends.
  const resets = spec.reset ?? {}
  if (spec.hold && spec.reset)
    fail(name, "a hold story keeps its end pose, so it has no reset")
  let end = 0
  const play = spec.play.map((track) => {
    const part = index.get(track.part)
    if (part === undefined)
      fail(name, `a track moves "${track.part}", which isn't a part`)
    const isEffect = !parts[track.part]
    const count = Object.values(track.values)[0]?.length ?? 0
    if (count < 2) fail(name, `"${track.part}" needs two keyframes or more`)
    for (const [key, frames] of Object.entries(track.values)) {
      if (!MOVABLE.has(key)) fail(name, `"${track.part}" animates ${key}`)
      if (frames.length !== count)
        fail(name, `"${track.part}" has keyframe lists of different lengths`)
      if (frames.some((frame) => !Number.isFinite(frame)))
        fail(name, `"${track.part}" ${key} has a keyframe that isn't a number`)
      // An effect is hidden at both ends, wherever else it is.
      if (isEffect) {
        if (key === "opacity" && (frames[0] !== 0 || frames.at(-1) !== 0))
          fail(name, `effect "${track.part}" must start and end hidden`)
        continue
      }
      const rest = REST[key]!
      if (frames[0] !== rest)
        fail(name, `"${track.part}" ${key} starts at ${frames[0]}, not ${rest}`)
      const last = frames.at(-1)
      const reset = resets[track.part]?.[key]
      if (!spec.hold && last !== rest && reset === undefined)
        fail(name, `"${track.part}" ${key} ends at ${last}, not ${rest}`)
    }
    if (isEffect && !("opacity" in track.values))
      fail(name, `effect "${track.part}" needs an opacity track`)
    if (track.times) {
      if (track.times.length !== count)
        fail(name, `"${track.part}" times don't match its keyframes`)
      if (track.times[0] !== 0 || track.times.at(-1) !== 1)
        fail(name, `"${track.part}" times must run from 0 to 1`)
      for (let step = 1; step < track.times.length; step++)
        if (track.times[step]! <= track.times[step - 1]!)
          fail(name, `"${track.part}" times must rise`)
    }
    if (Array.isArray(track.ease) && track.ease.length !== count - 1)
      fail(name, `"${track.part}" needs one ease per segment`)
    if (track.duration <= 0) fail(name, `"${track.part}" needs a duration`)
    end = Math.max(end, (track.at ?? 0) + track.duration)
    return {
      part,
      values: Object.fromEntries(
        Object.entries(track.values).map(([key, frames]) => [
          key,
          frames.map(round),
        ])
      ),
      duration: round(track.duration),
      ...(track.at && { at: round(track.at) }),
      ...(track.ease && {
        ease: Array.isArray(track.ease) ? [...track.ease] : track.ease,
      }),
      ...(track.times && { times: track.times.map(round) }),
    }
  }) as AnimatedRig["play"]
  if (end < PLAY_LIMITS.min || end > PLAY_LIMITS.max)
    fail(
      name,
      `plays for ${round(end)} s, outside ${PLAY_LIMITS.min} to ${PLAY_LIMITS.max} s`
    )

  const reset = Object.entries(resets).map(
    ([part, values]): [number, Record<string, number>] => {
      if (!index.has(part))
        fail(name, `a reset names "${part}", which isn't a part`)
      for (const [key, value] of Object.entries(values))
        if (value !== REST[key])
          fail(name, `"${part}" resets ${key} to ${value}, not rest`)
      return [index.get(part)!, { ...values }]
    }
  )

  const rig: AnimatedRig = {
    parts: rigParts,
    play,
    ...(effects.length > 0 && {
      effects: effects.map((effect) => {
        const [tag, attributes] =
          typeof effect.shape === "string"
            ? copyShape(name, outlineUnits, effect.shape)
            : effect.shape
        return {
          part: index.get(effect.part)!,
          shape: [
            tag,
            {
              ...attributes,
              ...(effect.stroke !== undefined && {
                strokeWidth: String(round(effect.stroke * UI_STROKE_WIDTH)),
              }),
            },
          ] as IconElement,
          ...(effect.skip?.length && { skip: [...effect.skip] }),
        }
      }),
    }),
    ...(reset.length > 0 && { reset }),
    ...(spec.hold && { hold: true as const }),
  }
  // Every weight's split drawing counts: its shapes can join other parts.
  const drawn = Object.entries(drawings ?? {}).flatMap(([weight, drawing]) =>
    (["node", "secondary"] as const).flatMap((layer) =>
      (drawing[layer] ?? []).map(([tag, attributes, part]): ReachShape => ({
        points: samplePoints([tag, attributes]),
        half: isFace([tag, attributes], layer, weight as IconWeight)
          ? 0
          : Number(attributes.strokeWidth ?? UI_STROKE_WIDTH) / 2,
        part,
      }))
    )
  )
  const reach = measureReach(rig, [
    ...outlineUnits.map((unit): ReachShape => ({
      points: samplePoints(unit.shape),
      half: UI_STROKE_WIDTH / 2,
      part: owner.get(unit),
    })),
    ...drawn,
    ...(rig.effects ?? []).map(({ part, shape }): ReachShape => ({
      points: samplePoints(shape),
      half: Number(shape[1].strokeWidth ?? UI_STROKE_WIDTH) / 2,
      part,
    })),
  ])
  return { rig, ...(drawings && { drawings }), reach }
}
