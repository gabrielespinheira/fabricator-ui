/**
 * The pen the Files icons are drawn with: solid shapes that can be joined, cut
 * and rounded, so every drawing leaves as flat paths with real holes. A file
 * tree draws hundreds of these, and masks or live strokes would cost it.
 */
import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import PathKitInit, { type SkPath } from "pathkit-wasm/bin/pathkit.js"
import svgpath from "svgpath"

import type { IconElement } from "../types"
import { getUiIconData, loadUiIcons, type UiIcon } from "../ui-icons"
import { refit } from "./refit"

export class FileGlyphError extends Error {
  override name = "FileGlyphError"
}

const require = createRequire(import.meta.url)
const kit = await PathKitInit({
  // Read here: its own loader takes Bun for a browser and fetches the file.
  wasmBinary: fs.readFileSync(require.resolve("pathkit-wasm/bin/pathkit.wasm")),
})

/** The line weight of the UI icons, and the width of every cut in this set. */
export const LINE = 1.75
/** The space around a badge or a folder's mark: one pixel at 16px. */
export const GAP = 1.6

export type Box = [x: number, y: number, width: number, height: number]

function made(shape: SkPath | null) {
  if (!shape) throw new FileGlyphError("PathKit could not build this shape")
  return shape
}

function outline(source: SkPath, width: number, cap: "ROUND" | "BUTT") {
  return made(
    source.copy().stroke({
      width,
      join: cap === "ROUND" ? kit.StrokeJoin.ROUND : kit.StrokeJoin.MITER,
      cap: kit.StrokeCap[cap],
      miter_limit: 8,
    })
  )
}

export class Shape {
  constructor(private readonly source: SkPath) {}

  private combine(shapes: Shape[], operation: unknown) {
    return new Shape(
      shapes.reduce(
        (result, shape) =>
          made(result.copy().op(shape.source.copy(), operation)),
        this.source
      )
    )
  }

  add(...shapes: Shape[]) {
    return this.combine(shapes, kit.PathOp.UNION)
  }

  cut(...shapes: Shape[]) {
    return this.combine(shapes, kit.PathOp.DIFFERENCE)
  }

  keep(...shapes: Shape[]) {
    return this.combine(shapes, kit.PathOp.INTERSECT)
  }

  grow(distance: number) {
    if (distance === 0) return this
    const edge = new Shape(
      outline(this.source, Math.abs(distance) * 2, "ROUND")
    )
    return distance > 0 ? this.add(edge) : this.cut(edge)
  }

  /** Rounds the outer corners by `outer` and the inner ones by `inner`. */
  soften(outer: number, inner = outer) {
    return this.grow(-outer)
      .grow(outer + inner)
      .grow(-inner)
  }

  /** The closed outlines the shape is made of, each as its own solid. */
  parts() {
    return (this.source.toSVGString().match(/M[^M]+/g) ?? []).map((d) =>
      fill(d)
    )
  }

  /** Closes the holes, for cutting a badge's whole silhouette from its base. */
  filled() {
    const [first, ...rest] = this.parts()
    return first ? join(first, ...rest) : this
  }

  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    return new Shape(this.source.copy().transform(a, c, e, b, d, f, 0, 0, 1))
  }

  move(x: number, y: number) {
    return this.transform(1, 0, 0, 1, x, y)
  }

  scale(x: number, y = x, [cx, cy]: [number, number] = [12, 12]) {
    return this.transform(x, 0, 0, y, cx - cx * x, cy - cy * y)
  }

  turn(degrees: number, cx = 12, cy = 12) {
    const angle = (degrees * Math.PI) / 180
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return this.transform(
      cos,
      sin,
      -sin,
      cos,
      cx - cx * cos + cy * sin,
      cy - cx * sin - cy * cos
    )
  }

  get bounds() {
    const { fLeft, fTop, fRight, fBottom } = this.source.computeTightBounds()
    return { x: fLeft, y: fTop, width: fRight - fLeft, height: fBottom - fTop }
  }

  /** Scales and centres the shape in a box, keeping its proportions. */
  fit([x, y, width, height]: Box) {
    const from = this.bounds
    const scale = Math.min(width / from.width, height / from.height)
    return this.transform(
      scale,
      0,
      0,
      scale,
      x + width / 2 - (from.x + from.width / 2) * scale,
      y + height / 2 - (from.y + from.height / 2) * scale
    )
  }

  toString() {
    return refit(this.source.toSVGString())
  }
}

function read(d: string) {
  // PathKit reads neither arcs with packed flags nor shorthand curves.
  const source = kit.FromSVGString(
    svgpath(d).abs().unarc().unshort().toString()
  )
  if (!source) throw new FileGlyphError(`Cannot read the path ${d}`)
  return source
}

export function fill(d: string, rule: "nonzero" | "evenodd" = "nonzero") {
  const source = read(d)
  source.setFillType(
    rule === "evenodd" ? kit.FillType.EVENODD : kit.FillType.WINDING
  )
  return new Shape(made(source.simplify()))
}

export function line(d: string, width = LINE, cap: "ROUND" | "BUTT" = "ROUND") {
  return new Shape(made(outline(read(d), width, cap).simplify()))
}

export function dot(x: number, y: number, r: number, ry = r) {
  return fill(
    `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`
  )
}

/** A box with the soft corners of the UI set. */
export function tile(x: number, y: number, w: number, h: number, r = 5) {
  const k = r * 0.33
  const [x2, y2] = [x + w, y + h]
  return fill(
    `M${x + r} ${y}H${x2 - r}C${x2 - k} ${y} ${x2} ${y + k} ${x2} ${y + r}V${y2 - r}C${x2} ${y2 - k} ${x2 - k} ${y2} ${x2 - r} ${y2}H${x + r}C${x + k} ${y2} ${x} ${y2 - k} ${x} ${y2 - r}V${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`
  )
}

export function join(first: Shape, ...rest: Shape[]) {
  return first.add(...rest)
}

function pathOf([tag, a]: IconElement) {
  const n = (key: string) => Number(a[key] ?? 0)
  if (tag === "path") return a.d ?? ""
  if (tag === "line") return `M${n("x1")} ${n("y1")}L${n("x2")} ${n("y2")}`
  if (tag === "circle" || tag === "ellipse") {
    const rx = n(tag === "circle" ? "r" : "rx")
    const ry = n(tag === "circle" ? "r" : "ry")
    return `M${n("cx") - rx} ${n("cy")}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`
  }
  if (tag === "polyline" || tag === "polygon")
    return `M${a.points}${tag === "polygon" ? "Z" : ""}`
  const r = Math.min(n("rx") || n("ry"), n("width") / 2, n("height") / 2)
  const [x, y, w, h] = [n("x"), n("y"), n("width"), n("height")]
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`
}

function solid(
  element: IconElement,
  inherited: "fill" | "stroke",
  weight: number
) {
  const {
    fill: paint,
    stroke,
    "stroke-width": width,
    "fill-rule": rule,
  } = element[1]
  const d = pathOf(element)
  const parts: Shape[] = []
  if (paint ? paint !== "none" : inherited === "fill")
    parts.push(fill(d, rule === "evenodd" ? "evenodd" : "nonzero"))
  if (stroke ? stroke !== "none" : inherited === "stroke")
    parts.push(line(d, Number(width ?? weight)))
  return parts
}

let uiIcons: Map<string, UiIcon> | undefined

/** A UI icon in its Fill weight, with its cutouts made real. */
export function ui(name: string, weight = LINE) {
  uiIcons ??= new Map(loadUiIcons().map((icon) => [icon.name, icon]))
  const icon = uiIcons.get(name)
  if (!icon) throw new FileGlyphError(`There is no UI icon named ${name}`)
  const data = getUiIconData(icon, "fill")
  const [first, ...rest] = data.node.flatMap((shape) =>
    solid(shape, "fill", weight)
  )
  if (!first) throw new FileGlyphError(`${name} has no Fill drawing`)
  const cuts = (data.cutout ?? []).flatMap((shape) =>
    solid(shape, "stroke", weight)
  )
  return join(first, ...rest).cut(...cuts)
}

/** A logo's published one-colour silhouette, the reference a mark is redrawn from. */
export function silhouette(name: string) {
  const file = path.join(
    path.dirname(require.resolve("simple-icons/package.json")),
    "icons",
    `${name}.svg`
  )
  const d = /<path d="([^"]+)"/.exec(fs.readFileSync(file, "utf8"))?.[1]
  if (!d) throw new FileGlyphError(`${name} has no silhouette`)
  return fill(d)
}
