/** Shapes several emoji share. Each returns drawing notation for `draw.ts`. */

export type Drawings = Record<string, string>

/** Places a full 24 × 24 drawing with its centre at x, y and its own scale. */
export function at(
  x: number,
  y: number,
  scale: number,
  drawing: string,
  rotate = 0
) {
  return `[t${x - 12} ${y - 12} r${rotate} s${scale}; ${drawing}; ]`
}

/** The heart from Fabricator Icons, filled. */
export const HEART =
  "M13.546 20.009a2.05 2.05 0 0 1-3.075.019l-5.646-5.465c-1.537-1.537-3.075-3.28-3.075-5.637a5.637 5.637 0 0 1 9.831-3.769.615.615 0 0 0 .838 0 5.637 5.637 0 0 1 9.831 3.768c0 2.347-1.537 4.1-3.075 5.637z"

export function heart(color: string) {
  return `${color}+1 ${HEART}`
}

/** The flame from Fabricator Icons, filled. */
export const FLAME =
  "M12.157 1.966c.864-.539 1.448-.011 1.336.954-.269 2.38.808 4.019 2.728 5.758 2.537 2.301 3.963 4.625 3.962 7.207 0 4.21-3.457 6.365-8.149 6.365-4.816 0-8.217-2.526-8.217-6.601 0-2.088.909-4.086 2.828-5.713.584-.505 1.134-.168 1.213.595.067.629.314 1.347.752 1.841.337-1.022.348-2.043.157-3.02-.55-2.784.617-5.5 3.39-7.386Z"
export const FLAME_CORE =
  "M11.877 12.562c.55 1.482 3.57 2.728 3.569 5.22 0 1.875-1.493 3.02-3.446 3.02s-3.457-1.179-3.457-2.975c0-1.673 1.111-3.312 3.334-5.265Z"

export const flame = `o3+1 ${FLAME}; y2+1 ${FLAME_CORE}`

/** A drop with its tip at the top. */
export function drop(
  x: number,
  top: number,
  w: number,
  h: number,
  color = "b2"
) {
  const r = w / 2
  const body = h - r
  return `${color} M${x} ${top}c${r * 0.25} 0 ${r} ${body * 0.62} ${r} ${body}a${r} ${r} 0 0 1${-w} 0c0${-body * 0.38} ${r * 0.75}${-body} ${r}${-body}z`
}

/** A five-point star with soft points. */
export function star(
  x: number,
  y: number,
  r: number,
  color = "y2",
  soft = r * 0.22,
  inner = 0.5,
  points = 5,
  turn = -90
) {
  const outer = r - soft / 2
  const corners = Array.from({ length: points * 2 }, (_, index) => {
    const radius = index % 2 ? outer * inner : outer
    const angle = ((turn + (index * 180) / points) * Math.PI) / 180
    return `${round(x + Math.cos(angle) * radius)} ${round(y + Math.sin(angle) * radius)}`
  })
  return `${color}+${round(soft)} p${corners.join(" ")}`
}

/** A four-point sparkle with hollow sides. */
export function sparkle(x: number, y: number, r: number, color = "y2") {
  const k = round(r * 0.18)
  const far = round(r - k)
  return `${color} M${x} ${round(y - r)}q${k} ${far} ${r} ${r}q${-far} ${k}${-r} ${r}q${-k}${-far}${-r}${-r}q${far}${-k} ${r}${-r}z`
}

export function round(value: number) {
  return Number(value.toFixed(3))
}

/** Repeats a drawing around a centre. */
export function spin(
  count: number,
  drawing: string,
  start = 0,
  x = 12,
  y = 12
) {
  return Array.from(
    { length: count },
    (_, index) =>
      `[r${round(start + (index * 360) / count)} ${x} ${y}; ${drawing}; ]`
  ).join("; ")
}
