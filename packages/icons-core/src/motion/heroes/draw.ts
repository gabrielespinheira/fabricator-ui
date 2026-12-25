/** Shapes the hero rigs draw as effects: rays, sparks and sound marks, in icon units. */
import type { IconElement } from "../../runtime/types"

const keep = (value: number) => String(Math.round(value * 1000) / 1000)

/** Short strokes pointing out from a centre, one per angle (degrees, 0 pointing right, clockwise). */
export function rays(
  cx: number,
  cy: number,
  from: number,
  to: number,
  angles: readonly number[]
): IconElement {
  const d = angles
    .map((angle) => {
      const cos = Math.cos((angle * Math.PI) / 180)
      const sin = Math.sin((angle * Math.PI) / 180)
      return `M${keep(cx + from * cos)} ${keep(cy + from * sin)}L${keep(cx + to * cos)} ${keep(cy + to * sin)}`
    })
    .join("")
  return ["path", { d }]
}

/** Arcs of circles around one centre, one per radius, between two angles. */
export function waves(
  cx: number,
  cy: number,
  radii: readonly number[],
  from: number,
  to: number
): IconElement {
  const d = radii
    .map((r) => {
      const point = (angle: number) =>
        `${keep(cx + r * Math.cos((angle * Math.PI) / 180))} ${keep(cy + r * Math.sin((angle * Math.PI) / 180))}`
      return `M${point(from)}A${keep(r)} ${keep(r)} 0 0 ${to > from ? 1 : 0} ${point(to)}`
    })
    .join("")
  return ["path", { d }]
}

/** Dots as zero-length round-capped strokes: they read as dots at any stroke. */
export function dots(
  points: readonly (readonly [number, number])[]
): IconElement {
  return [
    "path",
    { d: points.map(([x, y]) => `M${keep(x)} ${keep(y)}h0`).join("") },
  ]
}

/** A four-pointed twinkle: a small plus. */
export function twinkle(cx: number, cy: number, size: number): IconElement {
  return [
    "path",
    {
      d: `M${keep(cx)} ${keep(cy - size)}V${keep(cy + size)}M${keep(cx - size)} ${keep(cy)}H${keep(cx + size)}`,
    },
  ]
}
