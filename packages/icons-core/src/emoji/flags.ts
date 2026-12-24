import { text } from "./glyphs"
import { at, type Drawings, round, spin, star as softStar } from "./parts"

/**
 * One shared set of flag colours, so 258 flags sit together. White is a light
 * tint, which keeps white flags visible on a white page.
 */
const W = "#edf1f7"
const K = "#2a2e3b"
const R = "#e02b41"
const D = "#a01f3c"
const O = "#ff8a2b"
const Y = "#ffcb2e"
const L = "#57b53a"
const G = "#14934f"
const F = "#0b6a44"
const S = "#62b6f0"
const T = "#1aa7c4"
const B = "#2461d8"
const N = "#1c3685"
const A = "#c98f2a"

/** The cloth: x 1 to 23, y 4 to 20. Everything is cut to its rounded corners. */
const flag = (...parts: string[]) => `< r1 4 22 16 3; ${parts.join("; ")}; >`
const field = (color: string) => `${color} r1 4 22 16 0`
const box = (color: string, x: number, y: number, w: number, h: number) =>
  `${color} r${round(x)} ${round(y)} ${round(w)} ${round(h)} 0`

/** Stripes overlap the next one slightly, so no seam shows between them. */
const stripes =
  (vertical: boolean) =>
  (colors: string[], weights: number[] = colors.map(() => 1)) => {
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const length = vertical ? 22 : 16
    let start = vertical ? 1 : 4
    return colors
      .map((color, index) => {
        const size = (weights[index]! / total) * length
        const from = start
        start += size
        const seam = index === colors.length - 1 ? 0 : 0.2
        return vertical
          ? box(color, from, 4, size + seam, 16)
          : box(color, 1, from, 22, size + seam)
      })
      .join("; ")
  }
const h = stripes(false)
const v = stripes(true)
const hoist = (color: string, depth = 9) => `${color} p1 4 ${1 + depth} 12 1 20`
const disc = (color: string, r = 4, x = 12, y = 12) =>
  `${color} c${x} ${y} ${r}`
const star = (
  color: string,
  r = 3,
  x = 12,
  y = 12,
  points = 5,
  inner = 0.42,
  turn = -90
) => softStar(x, y, r, color, r * 0.12, inner, points, turn)
const stars = (color: string, r: number, ...places: [number, number][]) =>
  places.map(([x, y]) => star(color, r, x, y)).join("; ")
const ringOf = (
  count: number,
  radius: number,
  r: number,
  color: string,
  x = 12,
  y = 12,
  from = 0,
  sweep = 360
) =>
  Array.from({ length: count }, (_, index) => {
    const angle =
      ((from + (index * sweep) / (sweep === 360 ? count : count - 1) - 90) *
        Math.PI) /
      180
    return star(
      color,
      r,
      round(x + radius * Math.cos(angle)),
      round(y + radius * Math.sin(angle))
    )
  }).join("; ")
const crescent = (
  color: string,
  behind: string,
  r = 3.5,
  x = 12,
  y = 12,
  dx = r * 0.32,
  dy = 0
) =>
  `${color} c${x} ${y} ${r}; ${behind} c${round(x + dx)} ${round(y + dy)} ${round(r * 0.8)}`
const nordic = (cloth: string, cross: string, inner = "", wide = 3.6) =>
  flag(
    field(cloth),
    box(cross, 9 - wide / 2, 4, wide, 16),
    box(cross, 1, 12 - wide / 2, 22, wide),
    ...(inner
      ? [
          box(inner, 9 - wide / 4, 4, wide / 2, 16),
          box(inner, 1, 12 - wide / 4, 22, wide / 2),
        ]
      : [])
  )
const cross = (color: string, wide: number) =>
  `${box(color, 12 - wide / 2, 4, wide, 16)}; ${box(color, 1, 12 - wide / 2, 22, wide)}`
const band = (color: string, width: number, up = true) =>
  up
    ? `${color}/${width}b M-3 22.9L27 1.1`
    : `${color}/${width}b M-3 1.1L27 22.9`

const union = (x: number, y: number, w: number, height: number) => {
  const [right, bottom, cx, cy] = [x + w, y + height, x + w / 2, y + height / 2]
  const k = height / 16
  const lines = `M${x} ${y}L${right} ${bottom}M${right} ${y}L${x} ${bottom}`
  return `< r${x} ${y} ${w} ${height} 0; ${box(N, x, y, w, height)}; ${W}/${round(3.6 * k)}b ${lines}; ${R}/${round(1.5 * k)}b ${lines}; ${box(W, cx - 2.6 * k, y, 5.2 * k, height)}; ${box(W, x, cy - 2.6 * k, w, 5.2 * k)}; ${box(R, cx - 1.6 * k, y, 3.2 * k, height)}; ${box(R, x, cy - 1.6 * k, w, 3.2 * k)}; >`
}
const canton = union(1, 4, 11, 8)
const ensign = (cloth: string, ...badge: string[]) =>
  flag(field(cloth), canton, ...badge)

const shield = (
  color: string,
  x: number,
  y: number,
  w: number,
  inner = "",
  mark = ""
) => {
  const shape = (width: number, fill: string) => {
    const [half, tall] = [width / 2, width * 1.2]
    return `${fill} M${round(x - half)} ${round(y - tall / 2)}h${round(width)}v${round(tall * 0.5)}q0 ${round(tall * 0.35)}${round(-half)} ${round(tall * 0.5)}q${round(-half)}${round(-tall * 0.15)}${round(-half)}${round(-tall * 0.5)}z`
  }
  return [shape(w, color), inner && shape(w * 0.62, inner), mark]
    .filter(Boolean)
    .join("; ")
}
const wreath = (color: string, r = 3, x = 12, y = 12, width = 1) =>
  `${color}/${width} M${round(x - r * 0.7)} ${round(y - r * 0.7)}Q${round(x - r * 1.5)} ${round(y + r)} ${x} ${round(y + r)}T${round(x + r * 0.7)} ${round(y - r * 0.7)}`
const sun = (color: string, r = 2, x = 12, y = 12, count = 12, reach = 1.8) =>
  `${color} c${x} ${y} ${r}; ${softStar(x, y, r * reach, color, 0.2, 0.55, count)}`
const eagle = (color: string, x: number, y: number, scale: number) =>
  at(
    x,
    y,
    scale,
    `${color} M12 2q2.5 0 2.5 3v2.5q3.5-1 6-5 4 6-.5 11.5-2 2.5-4.5 2.5l2.5 5.5H6l2.5-5.5q-2.5 0-4.5-2.5Q-.5 8.5 3.5 2.5q2.5 4 6 5V5q0-3 2.5-3z`
  )
const twinEagle = (color: string, x: number, y: number, scale: number) =>
  at(
    x,
    y,
    scale,
    `${color} M12 6.5q.5-4 4-4.5l2 2-2.5.500v3q3-.5 5-3.5 3 5.5-.5 10.5-2 2.3-4 2.5l1.5 3-3.5-.5-2 3.5-2-3.5-3.5.5 1.5-3q-2-.2-4-2.5Q.5 9.5 3.5 4q2 3 5 3.5v-3L6 4l2-2q3.5.5 4 4.5z`
  )
const lion = (
  color: string,
  x: number,
  y: number,
  scale: number,
  flip = false
) =>
  at(
    x,
    y,
    scale,
    `${flip ? "[m; " : ""}${color} M3 6Q4 2.5 8 3q3 .5 3.5 4.5 4 0 6 1 .5-3-1-5 4 0 4 4.5 0 2-1 3.5 1.5 5 1 9.5h-3l-1-5.5-5-.5-1 6h-3l-.5-7Q4.5 12 4 9.5L1.5 9z; ${color}/2.2 M4.5 12L1.5 9.5 0 12${flip ? "; ]" : ""}`
  )
const waves = (color: string, y: number, width = 1.5) =>
  `${color}/${width} M-1 ${y}q2-1.8 4 0t4 0 4 0 4 0 4 0 4 0 4 0`
const palm = (x: number, y: number, scale: number, leaf = G, trunk = "n3") =>
  at(
    x,
    y,
    scale,
    `${trunk}/3 M12 22Q10.5 15 12.5 9; ${leaf} M12.5 9Q7 3 2 9q5-1 10.5 0zM12.5 9Q18 3 23 9q-5-1-10.5 0zM12.5 9Q5 9 4.5 16q3.5-4 8-7zM12.5 9q7.5 0 8 7-3.5-4-8-7zM12.5 9Q10 3 13 0q2.5 4-.5 9z`
  )
const leaf =
  "M12 5.5l-1.2 2.2-1.5-.8.7 3.7-1.9-1.9-.4 1-2-.3.7 2-.8.5 3.2 2.7-.4 1.3 3.1-.5V18h1v-2.6l3.1.5-.4-1.3 3.2-2.7-.8-.5.7-2-2 .3-.4-1-1.9 1.9.7-3.7-1.5.800z"
const saltire = (color: string, width: number) =>
  `${band(color, width)}; ${band(color, width, false)}`

const france = flag(v([B, W, R]))
const norway = nordic(R, W, N, 4.4)
const spain = flag(
  h([R, Y, R], [1, 2, 1]),
  shield(R, 7.5, 12, 3.6, W),
  `${A} r5.5 8.3 4 1.3 .5`,
  `${A} r4.5 10.5 1 4.5 .3`,
  `${A} r9.5 10.5 1 4.5 .3`
)
const america = flag(
  h([R, W, R, W, R, W, R, W, R]),
  box(N, 1, 4, 10, 8.9),
  `${W}/1.2 ${[5.7, 8.4, 11.1].map((y) => [2.8, 5, 7.2, 9.4].map((x) => `M${x} ${y}h.01`).join("")).join("")}`
)
const southernCross = (color: string, r = 1.3, rim = "") =>
  [
    [17.5, 6.5],
    [20.5, 10],
    [14.7, 11],
    [17.5, 16.5],
  ]
    .map(
      ([x, y]) =>
        `${rim ? `${star(rim, r * 1.5, x, y)}; ` : ""}${star(color, r, x, y, rim ? 5 : 7)}`
    )
    .join("; ")
const australia = ensign(
  N,
  star(W, 2.4, 6.5, 16, 7),
  southernCross(W),
  star(W, 0.8, 19, 12.5)
)
const ocean = flag(
  field(W),
  ...[5, 8, 11, 14, 17, 20].map((y) => waves(B, y)),
  canton,
  palm(18, 11, 0.44),
  `${Y} M15.7 15.5l1.2 1 1.1-1.7 1.1 1.7 1.2-1-.4 2.5h-3.8z`
)
const britishBadge = (base: string, mark: string) =>
  shield(W, 17.5, 12.5, 6.5, base, mark)

const flags: Record<string, string> = {
  AC: ensign(
    N,
    britishBadge(G, `${S} M15.6 11h3.8v1.5h-3.8z; ${W}/.9 M15.5 14l2-2 2 2`)
  ),
  AD: flag(
    v([B, Y, R], [8, 9, 8]),
    shield(A, 12, 12, 5, R, `${Y} r12 9.7 1.5 2.3 0; ${Y} r10.5 12 1.5 2.3 0`)
  ),
  AE: flag(h([G, W, K]), box(R, 1, 4, 5.7, 16)),
  AF: flag(
    v([K, R, G]),
    wreath(W, 2.7, 12, 12, 1),
    `${W} M10.5 13.5v-2q0-1.5 1.5-1.5t1.5 1.5v2z`
  ),
  AG: flag(
    field(R),
    `< p1 4 23 4 12 20; ${box(K, 1, 4, 22, 7)}; ${sun(Y, 2.6, 12, 10.8, 14, 1.7)}; ${box(S, 1, 10.8, 22, 3)}; ${box(W, 1, 13.5, 22, 7)}; >`
  ),
  AI: ensign(
    N,
    britishBadge(
      W,
      `${T} M14.8 13.7h5.4q-.8 2-2.7 2.7-1.9-.7-2.7-2.7z; ${O}/1.3 M16.3 10.5q1.2-1 2.4 0M16 12.5h3`
    )
  ),
  AL: flag(field(R), twinEagle(K, 12, 12, 0.56)),
  AM: flag(h([R, B, O])),
  AO: flag(
    h([R, K]),
    `${Y}/1.5 M13 7.5q4 1 3.5 5.5-1 3.7-5 3.5; ${Y}/1.5 M9.5 10.5l6.5 5.5`,
    star(Y, 1.9, 11.5, 10.8)
  ),
  AQ: flag(
    field(B),
    `${W} M8 7.5q1 2 2.5 1.5Q12 7 15 7.5q3.5 1 3.5 4.5 0 4-3 4.5-2 1-3.5-.5-1.5.5-2-1-2.5 0-2.5-2 .3-1-1-1.5Q5.5 9 8 7.5z`
  ),
  AR: flag(h([S, W, S]), sun(Y, 1.5, 12, 12, 12, 1.7)),
  AS: flag(
    field(N),
    `${R} p23 4 1 12 23 20`,
    `${W} p23 5.7 5 12 23 18.3`,
    `${A} M14 10.5Q17 8 21.5 9.5q-1.5 2-4 2.7l3 1.8q-3 1.5-6.5 0-1.5-1.5 0-3.5z`
  ),
  AT: flag(h([R, W, R])),
  AU: australia,
  AW: flag(
    field(S),
    box(Y, 1, 14, 22, 1.1),
    box(Y, 1, 16.3, 22, 1.1),
    star(W, 3, 6, 8.5, 4, 0.4),
    star(R, 2.3, 6, 8.5, 4, 0.36)
  ),
  AX: nordic(B, Y, R, 4.4),
  AZ: flag(
    h([S, R, G]),
    crescent(W, R, 2.3, 11.5),
    star(W, 1.3, 14.2, 12, 8, 0.55)
  ),
  BA: flag(
    field(N),
    `${Y} p8 4 20 4 20 20`,
    `< r1 4 22 16 0; ${[0, 1, 2, 3, 4, 5].map((i) => star(W, 1.5, round(5.5 + i * 2.7), round(4 + i * 3.5))).join("; ")}; >`
  ),
  BB: flag(v([N, Y, N]), `${K}/1.5 M12 8v8M9.5 8.5v2q0 2 2.5 2t2.5-2v-2`),
  BD: flag(field(F), disc(R, 4.7, 11)),
  BE: flag(v([K, Y, R])),
  BF: flag(h([R, G]), star(Y, 3)),
  BG: flag(h([W, G, R])),
  BH: flag(
    field(R),
    `${W} p1 4 7 4 9.5 5.6 7 7.2 9.5 8.8 7 10.4 9.5 12 7 13.6 9.5 15.2 7 16.8 9.5 18.4 7 20 1 20`
  ),
  BI: flag(
    field(R),
    `${G} p1 4 12 12 1 20`,
    `${G} p23 4 12 12 23 20`,
    saltire(W, 2),
    disc(W, 4.3),
    stars(R, 1.2, [12, 10], [10.2, 13.3], [13.8, 13.3])
  ),
  BJ: flag(h([Y, R]), box(G, 1, 4, 8.5, 16)),
  BL: flag(
    field(W),
    shield(B, 12, 12.5, 6.5),
    box(R, 8.9, 11, 6.2, 1.9),
    `${Y} M9 6.7l1.5 1 1.5-1.5 1.5 1.5 1.5-1v1.7H9z`,
    `${Y}/.9 M10.5 10h.1M12 10h.1M13.5 10h.1`,
    `${A}/1 M6.5 9q-1.5 3 .5 6M17.5 9q1.5 3-.5 6`
  ),
  BM: ensign(
    R,
    britishBadge(
      W,
      `${G} M15 14h5q-.7 1.7-2.5 2.4-1.8-.7-2.5-2.4z; ${R}/1.5 M17.5 10.5v2.5`
    )
  ),
  BN: flag(
    field(Y),
    `${W} p1 5 1 10.5 23 19 23 13.5`,
    `${K} p1 7.7 1 11.5 23 19 23 15.2`,
    `${R}/1.4 M12 7.5v7.5M9.5 9q-.5 5 2.5 5.5t2.5-5.5; ${R} M10 7.7q2-2 4 0z; ${R} r9 15.3 6 1.5 .7`
  ),
  BO: flag(
    h([R, Y, G]),
    shield(A, 12, 12, 3.5, S),
    wreath(G, 2.5, 12, 12, 0.7)
  ),
  BQ: flag(
    field(W),
    `${N} p23 9.5 23 20 5 20`,
    `${Y} p1 4 9 4 1 9.5`,
    `${K}/1 M7.5 9.7q3 0 3 3T7.5 15.7 4.5 12.7 7.5 9.7z`,
    star(R, 1.9, 7.5, 12.7, 6, 0.55)
  ),
  BR: flag(
    field(G),
    `${Y} p12 5.7 21 12 12 18.3 3 12`,
    disc(N, 3.7),
    `${W}/1 M8.7 11.3q4-1 6.7 2`
  ),
  BS: flag(h([T, Y, T]), hoist(K)),
  BT: flag(
    field(Y),
    `${O} p23 4 23 20 1 20`,
    `${W}/2 M6.5 16.5q-.5-2.5 2-3t3.5-2 3.5-2.5 3-2; ${W}/1.2 M9.5 13l-1-2M12 11.5l2 2.5M15.5 9l1.7 2`,
    disc(W, 1.6, 18, 7.5)
  ),
  BV: norway,
  BW: flag(field(S), box(W, 1, 9.3, 22, 5.4), box(K, 1, 10.3, 22, 3.4)),
  BY: flag(
    h([R, G], [2, 1]),
    box(W, 1, 4, 3.3, 16),
    `${R}/1.1s M2.7 5l1 1.5-1 1.5-1-1.5zM2.7 9l1 1.5-1 1.5-1-1.5zM2.7 13l1 1.5-1 1.5-1-1.5zM2.7 17l1 1.5-1 1.5-1-1.5z`
  ),
  BZ: flag(
    field(N),
    box(R, 1, 4, 22, 1.7),
    box(R, 1, 18.3, 22, 1.7),
    disc(W, 5),
    wreath(G, 3.7, 12, 12, 0.9),
    shield(S, 12, 12.3, 3.5, Y)
  ),
  CA: flag(v([R, W, R], [1, 2, 1]), `${R}+.2 ${leaf}`),
  CC: flag(
    field(G),
    disc(Y, 2.3, 5.5, 8),
    palm(5.5, 8.2, 0.17, G, G),
    crescent(Y, G, 2.3, 11.5),
    stars(Y, 1.1, [17.5, 6.5], [20.5, 10], [15.5, 11], [17.5, 17], [18.7, 13])
  ),
  CD: flag(field(S), band(Y, 5.5), band(R, 3.7), star(Y, 2.7, 5, 8)),
  CF: flag(h([B, W, G, Y]), box(R, 10.2, 4, 3.6, 16), star(Y, 1.5, 4, 6)),
  CG: flag(field(Y), `${G} p1 4 16 4 1 16`, `${R} p23 20 8 20 23 8`),
  CH: `< r4 4 16 16 3; ${box(R, 4, 4, 16, 16)}; ${box(W, 10.3, 7, 3.4, 10)}; ${box(W, 7, 10.3, 10, 3.4)}; >`,
  CI: flag(v([O, W, G])),
  CK: ensign(N, ringOf(12, 3.9, 0.8, W, 17.5, 12)),
  CL: flag(h([W, R]), box(B, 1, 4, 8, 8), star(W, 2.3, 5, 8)),
  CM: flag(v([G, R, Y]), star(Y, 2.5)),
  CN: flag(
    field(R),
    star(Y, 2.9, 5.5, 8.5),
    stars(Y, 1, [10, 5.7], [11.8, 7.7], [11.8, 10.3], [10, 12.3])
  ),
  CO: flag(h([Y, B, R], [2, 1, 1])),
  CP: france,
  CQ: flag(
    field(W),
    cross(R, 3.2),
    box(R, 1, 4, 11, 8),
    lion(Y, 6, 6.5, 0.16),
    lion(Y, 6, 9.7, 0.16)
  ),
  CR: flag(h([N, W, R, W, N], [1, 1, 2, 1, 1])),
  CU: flag(h([B, W, B, W, B]), hoist(R, 10.5), star(W, 2, 4.7)),
  CV: flag(
    field(N),
    box(W, 1, 12, 22, 4),
    box(R, 1, 13.3, 22, 1.4),
    ringOf(10, 3.8, 0.9, Y, 9, 13.3)
  ),
  CW: flag(
    field(N),
    box(Y, 1, 14, 22, 2),
    star(W, 1.2, 4.5, 7),
    star(W, 1.8, 7.5, 9.5)
  ),
  CX: flag(
    field(G),
    `${N} p1 4 23 20 1 20`,
    disc(Y, 2.6),
    `${G} M10.5 12.5l2.5-2 .5 2.5z`,
    stars(W, 1.1, [5, 9.5], [7.7, 13], [3.5, 13.5], [5.5, 17.3]),
    `${Y}/1.5 M15.5 6.5q2.5-.5 3.5 2.5l2.5-1.5`
  ),
  CY: flag(
    field(W),
    `${O} M7 10.5q2.5.5 4-.5l1-1.5q2 0 5.5-1.5-1.5 2-3 2.7.5 1.8-1.5 2.8-2.5 1-5 .5Q6.5 12.5 7 10.5z`,
    `${G}/1.2 M8.5 15.5q1.7 1.5 3.5 1.3 1.8.2 3.5-1.3`
  ),
  CZ: flag(h([W, R]), hoist(N, 11)),
  DE: flag(h([K, R, Y])),
  DG: ocean,
  DJ: flag(h([S, G]), hoist(W, 11), star(R, 2, 4.7)),
  DK: nordic(R, W, "", 3),
  DM: flag(
    field(F),
    box(Y, 9.3, 4, 1.9, 16),
    box(K, 11.1, 4, 1.9, 16),
    box(W, 12.9, 4, 1.9, 16),
    box(Y, 1, 9.3, 22, 1.9),
    box(K, 1, 11.1, 22, 1.9),
    box(W, 1, 12.9, 22, 1.9),
    disc(R, 4.2),
    ringOf(10, 3.2, 0.6, L),
    `v3 e12 12 1 1.7; ${L} c12 10.5 .9`
  ),
  DO: flag(
    field(N),
    box(R, 12, 4, 11, 8),
    box(R, 1, 12, 11, 8),
    cross(W, 3.4),
    shield(R, 12, 12, 2.5, N)
  ),
  DZ: flag(
    v([G, W]),
    `${R} c12 12 3.9; ${G} M12.9 8.9a3.1 3.1 0 0 0-.9 6.1V8.7z; ${W} M12 8.9q.5-.1 1.2 0a3.1 3.1 0 0 1 0 6.2q-.7.1-1.2 0z`,
    star(R, 1.7, 14, 12)
  ),
  EA: spain,
  EC: flag(
    h([Y, B, R], [2, 1, 1]),
    shield(A, 12, 11.7, 4.5, S),
    `n4 M8.5 8q3.5-2 7 0L12 9.5z`
  ),
  EE: flag(h([B, K, W])),
  EG: flag(h([R, W, K]), eagle(A, 12, 12, 0.2)),
  EH: flag(
    h([K, W, G]),
    hoist(R, 8),
    crescent(R, W, 2, 14.5),
    star(R, 1, 16.5)
  ),
  ER: flag(
    h([G, S]),
    `${R} p1 4 23 12 1 20`,
    wreath(Y, 2.9, 8, 12, 1),
    `${Y}/1.2 M8 9.5V14.5`
  ),
  ES: spain,
  ET: flag(h([G, Y, R]), disc(B, 3.7), star(Y, 2.7)),
  EU: flag(field(B), ringOf(12, 5.2, 1, Y)),
  FI: nordic(W, B, "", 4),
  FJ: ensign(
    S,
    britishBadge(
      W,
      `${R} r14.25 9 6.5 2.2 0; ${R} r16.9 10.5 1.2 5 0; ${G} c15.8 13 .7; ${Y} c19.2 13 .7`
    )
  ),
  FK: ensign(
    N,
    britishBadge(
      B,
      `${G} M15.6 11h3.8v1H15.6z; ${W} e17.5 10.8 1.3 .9; ${W}/.8 M15.7 13.5q1-.8 1.8 0t1.8 0`
    )
  ),
  FM: flag(
    field(S),
    stars(W, 1.7, [12, 6.7], [12, 17.3], [6.5, 12], [17.5, 12])
  ),
  FO: nordic(W, B, R, 4.4),
  FR: france,
  GA: flag(h([L, Y, B])),
  GB: flag(union(1, 4, 22, 16)),
  GD: flag(
    field(R),
    `< r3.5 6.2 17 11.6 0; ${box(Y, 3.5, 6.2, 17, 11.6)}; ${G} p3.5 6.2 12 12 3.5 17.8; ${G} p20.5 6.2 12 12 20.5 17.8; >`,
    disc(R, 2.6),
    star(Y, 2),
    stars(
      Y,
      0.8,
      [7, 5.1],
      [12, 5.1],
      [17, 5.1],
      [7, 18.9],
      [12, 18.9],
      [17, 18.9]
    )
  ),
  GE: flag(
    field(W),
    cross(R, 3),
    ...[
      [6, 7.3],
      [18, 7.3],
      [6, 16.7],
      [18, 16.7],
    ].map(([x, y]) => `${R}/1.2b M${x} ${y! - 1.7}v3.4M${x! - 1.7} ${y}h3.4`)
  ),
  GF: flag(field(G), `${Y} p1 4 23 20 1 20`, star(R, 3)),
  GG: flag(field(W), cross(R, 4), `${Y}/1.5b M12 7.5v9M7.5 12h9`),
  GH: flag(h([R, Y, G]), star(K, 3)),
  GI: flag(
    h([W, R], [2, 1]),
    `${R} M6.5 14V9.5h2V8h2v1.5h.5V7h2v2.5h.5V8h2v1.5h2V14z`,
    `${K} r11.2 11.5 1.6 2.5 .5; ${Y}/1.2 M12 14v4M12 17.5h1.3`
  ),
  GL: flag(h([W, R]), `${R} M4 12a5 5 0 0 1 10 0z; ${W} M4 12a5 5 0 0 0 10 0z`),
  GM: flag(h([R, W, B, W, G], [6, 1, 4, 1, 6])),
  GN: flag(v([R, Y, G])),
  GP: flag(
    field(K),
    box(B, 1, 4, 22, 5),
    `${Y}/1.3 M6 5.5v2M5 6h2M12 5.5v2M11 6h2M18 5.5v2M17 6h2`,
    sun(Y, 2.7, 12, 14.5, 14, 1.45),
    `${L}/1.3 M10 19q3-3 4.5-8`
  ),
  GQ: flag(
    h([G, W, R]),
    hoist(S, 6.5),
    `s3 r11.7 10 4 4.3 .8; ${G} c13.7 11.3 1.2; n3 r13.3 12 .8 1.7 .2`
  ),
  GR: flag(
    h([B, W, B, W, B, W, B, W, B]),
    box(B, 1, 4, 8.9, 8.9),
    box(W, 4.56, 4, 1.78, 8.9),
    box(W, 1, 7.56, 8.9, 1.78)
  ),
  GS: ensign(
    N,
    britishBadge(
      G,
      `${W} r15.5 9.5 2 2.5 0; ${Y} c17.5 12.5 1.2; ${B} r17.5 12.7 2 1.5 0`
    )
  ),
  GT: flag(
    v([S, W, S]),
    wreath(G, 2.6, 12, 12.2, 0.9),
    `y1 r11 11 2 2.3 .3; ${G} c12 10 .9`
  ),
  GU: flag(
    field(R),
    box(N, 2.4, 5.4, 19.2, 13.2),
    `${W} M12 7.2q4 4.8 0 9.6-4-4.8 0-9.6z; ${S} M12 8.3q3 3.7 0 4.2-3-.5 0-4.2z; n1 M10.2 12.5h3.6q-.3 1.8-1.8 3.5-1.5-1.7-1.8-3.5z; ${G}/1 M12.5 10v3`
  ),
  GW: flag(h([Y, G]), box(R, 1, 4, 8, 16), star(K, 2.4, 5)),
  GY: flag(
    field(G),
    `${W} p1 4 23 12 1 20`,
    `${Y} p1 5 20.5 12 1 19`,
    `${K} p1 4 12.5 12 1 20`,
    `${R} p1 5.5 10.5 12 1 18.5`
  ),
  HK: flag(
    field(R),
    spin(
      5,
      `${W} M12 11.2Q9 9.5 10.3 6.5 12 5.5 13.5 7q.5 2.3-1.5 4.2z; ${R}/.6 M12 10.5Q11.5 9 12 8`
    )
  ),
  HM: australia,
  HN: flag(
    h([S, W, S]),
    stars(
      S,
      1.2,
      [12, 12],
      [8.5, 10.5],
      [8.5, 13.5],
      [15.5, 10.5],
      [15.5, 13.5]
    )
  ),
  HR: flag(
    h([R, W, N]),
    `${W} r9 7.7 6 7.3 1; ${R} r9 8.5 1.5 1.5 0; ${R} r12 8.5 1.5 1.5 0; ${R} r10.5 10 1.5 1.5 0; ${R} r13.5 10 1.5 1.5 0; ${R} r9 11.5 1.5 1.5 0; ${R} r12 11.5 1.5 1.5 0; ${R} r10.5 13 1.5 1.5 0; ${R} r13.5 13 1.5 1.5 0; ${S} r9 6.5 6 1.7 .5`
  ),
  HT: flag(
    h([N, R]),
    box(W, 8.5, 9, 7, 6),
    palm(12, 11.6, 0.2),
    `${A} r10 13.3 4 1 .4`
  ),
  HU: flag(h([R, W, G])),
  IC: flag(
    v([W, B, Y]),
    shield(S, 12, 12.5, 3.7, B),
    `${Y} M10.5 9l.7.7.8-1 .8 1 .7-.7v1.3h-3z`
  ),
  ID: flag(h([R, W])),
  IE: flag(v([G, W, O])),
  IL: flag(
    field(W),
    box(B, 1, 5.7, 22, 2),
    box(B, 1, 16.3, 22, 2),
    `${B}/.9s M12 9l2.6 4.5H9.4zM12 15l2.6-4.5H9.4z`
  ),
  IM: flag(field(R), spin(3, `${W}/1.7 M12 12V8.3L15.3 7.5l.7-2.2`)),
  IN: flag(
    h([O, W, G]),
    `${N}/.9 M12 9.9q2.1 0 2.1 2.1T12 14.1 9.9 12 12 9.9z; ${N} c12 12 .8`
  ),
  IO: ocean,
  IQ: flag(
    h([R, W, K]),
    `${G}/1.3 M7 11v2h2.5M11 13V10.7M13 11v2h2.5V11M17 13V10.7`
  ),
  IR: flag(
    h([G, W, R]),
    `${R}/1.1 M12 10v4M10.7 10.5q-1.5 2 .5 3.3M13.3 10.5q1.5 2-.5 3.3`
  ),
  IS: nordic(B, W, R, 4.4),
  IT: flag(v([G, W, R])),
  JE: flag(
    field(W),
    saltire(R, 2.2),
    shield(R, 12, 7.5, 2.9),
    `${Y} M10.7 5l.6.5.7-.9.7.9.6-.5v1.2h-2.6z`
  ),
  JM: flag(
    field(G),
    `${K} p1 4 12 12 1 20`,
    `${K} p23 4 12 12 23 20`,
    saltire(Y, 2.7)
  ),
  JO: flag(h([K, W, G]), hoist(R, 11), star(W, 1.5, 4.7, 12, 7)),
  JP: flag(field(W), disc(R, 4.7)),
  KE: flag(
    h([K, W, R, W, G], [5, 1, 5, 1, 5]),
    `${W}/.9 M8.5 7l7 10M15.5 7l-7 10; ${R} e12 12 2.3 4.5; ${K} M9.9 10q-.4 2 0 4 1.2-.8 1.2-2t-1.2-2zM14.1 10q.4 2 0 4-1.2-.8-1.2-2t1.2-2z; ${W} e12 12 .6 1.2`
  ),
  KG: flag(
    field(R),
    sun(Y, 3, 12, 12, 16, 1.5),
    `${R}/.7 M12 9.9q2.1 0 2.1 2.1T12 14.1 9.9 12 12 9.9zM10.5 10.5l3 3M13.5 10.5l-3 3`
  ),
  KH: flag(
    h([N, R, N], [1, 2, 1]),
    `${W} M6.5 15.5V13.7h1.2V11.5l1-1.7 1 1.7v1.5h1V10L12 7.7 13.3 10v3h1V11.5l1-1.7 1 1.7v2.2h1.2v1.8z`
  ),
  KI: flag(
    field(R),
    sun(Y, 2.7, 12, 12, 14, 1.6),
    `${Y}/1.2 M9 6.5q1.5-.8 3 .3 1.5-1.1 3-.3`,
    box(B, 1, 12.5, 22, 8),
    waves(W, 13, 1.2),
    waves(W, 15.7, 1.2),
    waves(W, 18.4, 1.2)
  ),
  KM: flag(
    h([Y, W, R, B]),
    hoist(G, 10.5),
    crescent(W, G, 2.7, 4.8),
    stars(W, 0.7, [6.3, 9.9], [6.6, 11.3], [6.6, 12.7], [6.3, 14.1])
  ),
  KN: flag(
    field(G),
    `${R} p23 4 23 20 1 20`,
    band(Y, 7),
    band(K, 5),
    stars(W, 1.7, [7.5, 15.2], [16.5, 8.8])
  ),
  KP: flag(
    h([B, W, R, W, B], [3, 0.7, 8, 0.7, 3]),
    disc(W, 3.5, 8.5),
    star(R, 3.2, 8.5)
  ),
  KR: flag(
    field(W),
    `[r34; ${R} M8 12a4 4 0 0 1 8 0z; ${B} M8 12a4 4 0 0 0 8 0z; ${R} c10 12 2; ${B} c14 12 2; ]`,
    `${K}/.9b M4 8.7L6.2 5.7M5.2 9.5L7.4 6.5M6.4 10.3L8.6 7.3M20 15.3L17.8 18.3M18.8 14.5L16.6 17.5M17.6 13.7L15.4 16.7M20 8.7L17.8 5.7M18.8 9.5L16.6 6.5M17.6 10.3L15.4 7.3M4 15.3L6.2 18.3M5.2 14.5L7.4 17.5M6.4 13.7L8.6 16.7`
  ),
  KW: flag(h([G, W, R]), `${K} p1 4 7 9.33 7 14.67 1 20`),
  KY: ensign(
    N,
    britishBadge(
      R,
      `${W}/.9 M15.6 13q1-.8 1.9 0t1.9 0M15.6 14.7q1-.8 1.9 0; ${Y} r15.5 9.5 4 1.7 0; ${G} c17.5 8 1.1`
    )
  ),
  KZ: flag(
    field(T),
    sun(Y, 2.4, 12.7, 10.5, 14, 1.55),
    `${Y} M7.5 13q2.5 3.5 5.2 3.5T17.9 13q-2.5 1.7-5.2 1.5T7.5 13z`,
    `${Y}/1 M3 5v14M2.2 7.5h1.7M2.2 11h1.7M2.2 14.5h1.7`
  ),
  LA: flag(h([R, N, R], [1, 2, 1]), disc(W, 3.2)),
  LB: flag(
    h([R, W, R], [1, 2, 1]),
    `${G}+.4 M12 8.5l2 2h-1l2.5 2h-1.5l2.5 2.3h-9l2.5-2.3H8.5l2.5-2h-1z; n3 r11.4 14.5 1.2 1.3 0`
  ),
  LC: flag(
    field(S),
    `${W} p12 5.5 18 18 6 18`,
    `${K} p12 7.5 17 18 7 18`,
    `${Y} p12 12 18 18 6 18`
  ),
  LI: flag(
    h([N, R]),
    `${Y} M4 10.5q-.5-3 1.8-2.5.2-1.2 1.2-1.2t1.2 1.2q2.3-.5 1.8 2.5z; ${Y} c7 6.2 .8`
  ),
  LK: flag(
    field(Y),
    box(G, 2.3, 5.3, 3, 13.4),
    box(O, 5.3, 5.3, 3, 13.4),
    box(D, 9.5, 5.3, 12.2, 13.4),
    lion(Y, 15.7, 12, 0.36)
  ),
  LR: flag(
    h([R, W, R, W, R, W, R, W, R, W, R]),
    box(N, 1, 4, 8, 7.3),
    star(W, 2.2, 5, 7.7)
  ),
  LS: flag(
    h([N, W, G], [3, 4, 3]),
    `${K} M12 8.7l.8 1.3 3 4q.5 1-3.8 1t-3.8-1l3-4z`
  ),
  LT: flag(h([Y, G, R])),
  LU: flag(h([R, W, S])),
  LV: flag(h([D, W, D], [2, 1, 2])),
  LY: flag(
    h([R, K, G], [1, 2, 1]),
    crescent(W, K, 2.7, 11.3),
    star(W, 1.3, 14)
  ),
  MA: flag(field(R), `${G}/.8s M12 7.5l2.65 8.15-6.93-5.04h8.56l-6.93 5.04z`),
  MC: flag(h([R, W])),
  MD: flag(v([B, Y, R]), eagle("n3", 12, 12, 0.32), shield(R, 12, 12, 2.3, B)),
  ME: flag(
    field(A),
    box(R, 2.5, 5.5, 19, 13),
    twinEagle(Y, 12, 12, 0.44),
    shield(B, 12, 12.2, 1.9)
  ),
  MF: france,
  MG: flag(h([R, G]), box(W, 1, 4, 7.3, 16)),
  MH: flag(
    field(N),
    `${O} p1 20 23 5.5 23 8.5`,
    `${W} p1 20 23 8.5 23 12`,
    star(W, 3, 6, 9, 12, 0.5)
  ),
  MK: flag(
    field(R),
    spin(8, `${Y} p12 12 10.5 -3 13.5 -3`),
    disc(R, 3.6),
    disc(Y, 2.9)
  ),
  ML: flag(v([G, Y, R])),
  MM: flag(h([Y, G, R]), star(W, 5)),
  MN: flag(
    v([R, B, R]),
    `${Y} r3.2 11 1 6.5 0; ${Y} r5.8 11 1 6.5 0; ${Y} c5 12.5 .9; ${Y} r4.2 14.5 1.6 1 0; ${Y} c5 9.2 1.2; ${Y} M5 5.5l1 1.7q-1 1-2 0z`
  ),
  MO: flag(
    field(F),
    `${W} M12 9q2 2 0 5-2-3 0-5zM9 10.5q2.5.8 3 3.7-2.9-.6-3-3.7zM15 10.5q-2.5.8-3 3.7 2.9-.6 3-3.7z; ${W}/.9 M8.5 15.7h7M9.5 17.2h5`,
    stars(Y, 0.9, [12, 7], [9.7, 7.6], [14.3, 7.6], [8, 9], [16, 9])
  ),
  MP: flag(
    field(B),
    wreath(R, 4.7, 12, 11.7, 1.3),
    `s3 M10.7 16l.5-6h1.6l.5 6zM10 8h4l-.7 2h-2.6z`,
    star(W, 3, 12, 11.5)
  ),
  MQ: flag(h([G, K]), hoist(R, 11)),
  MR: flag(
    field(G),
    box(R, 1, 4, 22, 2.5),
    box(R, 1, 17.5, 22, 2.5),
    `${Y} M7.5 10.5q.5 5 4.5 5t4.5-5q-1.5 2.7-4.5 2.7T7.5 10.5z`,
    star(Y, 1.5, 12, 10)
  ),
  MS: ensign(
    N,
    britishBadge(
      S,
      `n3 r15.5 14 4 1.3 0; ${K}/.9 M18.5 10v4; ${G}/1.2 M16.7 11.3v2.7`
    )
  ),
  MT: flag(v([W, R]), `s3/1.5b M5 5.5v5M2.5 8h5`),
  MU: flag(h([R, N, Y, G])),
  MV: flag(
    field(R),
    box(F, 5, 7.5, 14, 9),
    crescent(W, F, 2.9, 11.7, 12, -1.1)
  ),
  MW: flag(
    h([K, R, G]),
    `< r1 4 22 5.33 0; ${sun(R, 2.6, 12, 9.3, 18, 1.6)}; >`
  ),
  MX: flag(
    v([G, W, R]),
    eagle("n3", 12, 11.5, 0.2),
    wreath(G, 2.3, 12, 12, 0.8)
  ),
  MY: flag(
    h([R, W, R, W, R, W, R, W, R, W]),
    box(N, 1, 4, 11, 8.2),
    crescent(Y, N, 2.6, 5.2, 8.1),
    star(Y, 1.9, 8.8, 8.1, 12, 0.55)
  ),
  MZ: flag(
    h([G, W, K, W, Y], [5, 0.7, 5, 0.7, 5]),
    hoist(R, 10),
    star(Y, 2.5, 4.9),
    `${K}/.9 M3.5 13.2l3-2.5`
  ),
  NA: flag(
    field(B),
    `${G} p23 4 23 20 1 20`,
    band(W, 6.5),
    band(R, 4.7),
    sun(Y, 1.5, 5.5, 8, 12, 1.7)
  ),
  NC: flag(
    h([B, R, G]),
    `${K} c9.5 12 4.2; ${Y} c9.5 12 3.5; ${K}/1.3 M9.5 9.5v5M8.5 11h2M8.5 13h2`
  ),
  NE: flag(h([O, W, G]), disc(O, 2)),
  NF: flag(
    v([G, W, G], [7, 9, 7]),
    `${G}+.4 M12 6.5l1.7 3h-.7l1.7 2.5h-.7l2 3.5H8l2-3.5h-.7L11 9.5h-.7z; ${G} r11.5 15 1 2 0`
  ),
  NG: flag(v([G, W, G])),
  NI: flag(
    h([B, W, B]),
    `${B}/.8 M12 9.9q2.2 0 2.2 2.1T12 14.1 9.8 12 12 9.9z; ${Y} p12 10.7 13.3 13 10.7 13`
  ),
  NL: flag(h([R, W, B])),
  NO: norway,
  NP: `${N}+1.5 M5 2.5L18.5 11.5H12L18.5 21.5H5z; ${R}+.5 M6 4.7L15.5 11h-6L15.5 20H6z; ${W} M7 8.5q.3 1.7 2 1.7t2-1.7q-.8.700-2 .7t-2-.7z; ${sun(W, 1.2, 9.2, 16.5, 12, 1.7)}`,
  NR: flag(field(N), box(Y, 1, 11.3, 22, 1.4), star(W, 2.3, 6.5, 16, 12, 0.5)),
  NU: flag(field(Y), canton, disc(N, 1.2, 6.5, 8), stars(Y, 0.9, [6.5, 8])),
  NZ: ensign(N, southernCross(R, 1.1, W)),
  OM: flag(
    h([W, R, G]),
    box(R, 1, 4, 6, 16),
    `${W}/1.2 M2.5 6l3 3M5.5 6l-3 3M4 5.7V8`
  ),
  PA: flag(
    field(W),
    box(R, 12, 4, 11, 8),
    box(B, 1, 12, 11, 8),
    star(B, 2.2, 6.5, 8),
    star(R, 2.2, 17.5, 16)
  ),
  PE: flag(v([R, W, R])),
  PF: flag(
    h([R, W, R], [1, 2, 1]),
    `${Y} M8.7 12a3.3 3.3 0 0 1 6.6 0z; ${B} M8.7 12.3h6.6a3.3 3.3 0 0 1-6.6 0z; ${R} M9.5 12.8h5l-.7 1h-3.6z; ${R}/.9 M11 12.5v-2M13 12.5v-2`
  ),
  PG: flag(
    field(K),
    `${R} p1 4 23 4 23 20`,
    stars(W, 1.2, [5.5, 11.5], [8, 14.2], [3.5, 14.5], [5.8, 17.5]),
    `${Y}/1.5 M14 6.5q3.5.500 4 4.5l2-3M18 11l-2.5 1`
  ),
  PH: flag(
    h([B, R]),
    hoist(W, 11.5),
    sun(Y, 1.5, 5, 12, 8, 1.6),
    stars(Y, 0.8, [2.6, 7.2], [2.6, 16.8], [9.8, 12])
  ),
  PK: flag(
    field(F),
    box(W, 1, 4, 5.5, 16),
    crescent(W, F, 3.9, 14.5, 12.2, 1.2, -0.9),
    star(W, 1.5, 16.7, 9.7)
  ),
  PL: flag(h([W, R])),
  PM: flag(
    field(T),
    box(R, 1, 4, 5.5, 5.4),
    `${G}/1 M1 4l5.5 5.3M6.5 4L1 9.3; ${W}/1b M3.75 4v5.3M1 6.7h5.5`,
    box(W, 1, 9.3, 5.5, 5.4),
    `${K}/.8 M2.5 10.5v1M4 12v1M5.3 10.5v1M2.5 13v.7`,
    box(R, 1, 14.6, 5.5, 5.4),
    `${Y}/1.2 M2.5 16.3h2.5M2.5 18.3h2.5`,
    `${Y} M9 14h12q-1.2 3-3.5 3h-5.5Q9.7 17 9 14z; ${W} M10.5 8.5h3.5V13h-3.5zM15.5 7h4v6h-4z; n3/.8 M12.2 7v7M17.5 6v8`,
    waves(W, 18.5, 1.1)
  ),
  PN: ensign(
    N,
    britishBadge(
      B,
      `${G} p15.3 9.5 19.7 9.5 17.5 13; ${Y}/1 M17.5 13v2.5M16.5 14.7h2`
    )
  ),
  PR: flag(h([R, W, R, W, R]), hoist(B, 11), star(W, 2.1, 4.9)),
  PS: flag(h([K, W, G]), hoist(R, 7.5)),
  PT: flag(
    field(R),
    box(G, 1, 4, 8.8, 16),
    disc(Y, 3.3, 9.8),
    shield(R, 9.8, 12.2, 3.7, W)
  ),
  PW: flag(field(S), disc(Y, 4.5, 10.5)),
  PY: flag(
    h([R, W, B]),
    `${G}/.8 M12 9.9q2.2 0 2.2 2.1T12 14.1 9.8 12 12 9.9z`,
    star(Y, 1.2)
  ),
  QA: flag(
    field(D),
    `${W} p1 4 7.5 4 10 5.78 7.5 7.56 10 9.33 7.5 11.11 10 12.89 7.5 14.67 10 16.44 7.5 18.22 10 20 1 20`
  ),
  RE: flag(
    field(N),
    `${Y}/1.3b M12 11.5V3M12 11.5L1 4M12 11.5L23 4M12 11.5L0 12.5M12 11.5L24 12.5`,
    `${R} p12 11 23.5 20 .5 20`
  ),
  RO: flag(v([B, Y, R])),
  RS: flag(
    h([R, N, W]),
    shield(R, 8.5, 12.5, 4.7, W, `${R}/.9b M8.5 10.5v3.5M7 12h3`),
    `${Y} M6.5 9l.8.700 1.2-1.5 1.2 1.5.8-.7V10.5h-4z`
  ),
  RU: flag(h([W, B, R])),
  RW: flag(h([S, Y, G], [2, 1, 1]), sun(Y, 1.7, 18, 8, 14, 1.7)),
  SA: flag(
    field(G),
    `${W}/1.3 M6 9v2.5h3V9M11 11.5V8.5M13 9v2.5h3V9M18 11.5V8.5; ${W}/1.2 M7 15h10.5M8.5 14v2`
  ),
  SB: flag(
    field(G),
    `${B} p1 4 23 4 1 20`,
    band(Y, 1.5),
    stars(W, 1.1, [3.8, 6.3], [8.2, 6.3], [6, 8.5], [3.8, 10.7], [8.2, 10.7])
  ),
  SC: flag(
    field(N),
    `${Y} p1 20 8.5 4 16 4`,
    `${R} p1 20 16 4 23 4 23 9.5`,
    `${W} p1 20 23 9.5 23 14.8`,
    `${G} p1 20 23 14.8 23 20`
  ),
  SD: flag(h([R, W, K]), hoist(G, 7.5)),
  SE: nordic(B, Y, "", 3.6),
  SG: flag(
    h([R, W]),
    crescent(W, R, 2.6, 5.5, 8, 1.2),
    stars(W, 0.7, [8.5, 6], [7.3, 7.2], [9.7, 7.2], [7.7, 9], [9.3, 9])
  ),
  SH: ensign(
    N,
    britishBadge(
      B,
      `${Y} r15.3 9.3 4.4 1.7 0; ${W} M16 14.5h3l-.5 1h-2z; ${W} r16.7 12 1.5 2 0`
    )
  ),
  SI: flag(
    h([W, B, R]),
    shield(
      R,
      7,
      9.5,
      4.2,
      B,
      `${W} M5.5 10.7L6.3 9.5l.7-1.2.7 1.2.8 1.2q-.3 1-1.5 1.5-1.2-.5-1.5-1.5z`
    )
  ),
  SJ: norway,
  SK: flag(
    h([W, B, R]),
    shield(W, 8.2, 12.2, 6.7),
    shield(R, 8.2, 12.1, 5.5),
    `${W}/1b M8.2 9.5v4.5M6.9 10.5h2.6M6.4 12.2h3.6; ${B} M6 13.9q1-.9 2.2 0 1.2-.9 2.2 0-.7 1.1-2.2 1.5-1.5-.4-2.2-1.5z`
  ),
  SL: flag(h([L, W, B])),
  SM: flag(
    h([W, S]),
    wreath(G, 3, 12, 12.2, 1),
    shield(S, 12, 12.2, 3.5, W),
    `${Y} M10.5 8.5l.7.600.8-1 .8 1 .7-.6v1.4h-3z`
  ),
  SN: flag(v([G, Y, R]), star(G, 2.7)),
  SO: flag(field(S), star(W, 4.2)),
  SR: flag(h([G, W, R, W, G], [2, 1, 4, 1, 2]), star(Y, 2.9)),
  SS: flag(
    h([K, W, R, W, G], [5, 0.8, 5, 0.8, 5]),
    hoist(B, 9.5),
    star(Y, 2.3, 4.5, 12, 5, 0.42, -108)
  ),
  ST: flag(
    h([G, Y, G], [2, 3, 2]),
    hoist(R, 6.5),
    stars(K, 1.7, [12, 12], [18, 12])
  ),
  SV: flag(
    h([B, W, B]),
    wreath(G, 2.2, 12, 12, 0.9),
    `${Y} p12 10.3 13.5 13 10.5 13`
  ),
  SX: flag(
    h([R, B]),
    hoist(W, 12),
    `${Y} c5.3 12 2.3`,
    shield(B, 5.3, 12, 2.7, W)
  ),
  SY: flag(h([G, W, K]), stars(R, 1.7, [7, 12], [12, 12], [17, 12])),
  SZ: flag(
    h([B, Y, R, Y, B], [3, 1, 8, 1, 3]),
    `n2/.9 M5 10.3h14M5 13.7h14; ${W} e12 12 5.5 2.7; ${K} M12 9.3q5.5 0 5.5 2.7T12 14.7z; ${K} c9 12 .8; ${W} c15 12 .8`
  ),
  TA: ensign(
    N,
    britishBadge(
      B,
      `${W} p15.3 10 17.5 8.7 19.7 10 17.5 11.5; ${W}/.9 M16 13.5h3`
    )
  ),
  TC: ensign(
    N,
    shield(
      Y,
      17.5,
      12.5,
      6,
      "",
      `p2 c16 11.5 1; ${R} c19 11.5 1; ${G} r16.9 13 1.2 2.3 .4`
    )
  ),
  TD: flag(v([N, Y, R])),
  TF: flag(
    field(N),
    box(W, 1, 4, 10.5, 7.7),
    box(B, 1, 4, 3.2, 7),
    box(W, 4.2, 4, 3.2, 7),
    box(R, 7.4, 4, 3.2, 7),
    `${W}/1.3 M14.5 11h6M17.5 11v5M15.5 13.5h4`,
    ringOf(5, 4, 0.7, W, 17.5, 13.5)
  ),
  TG: flag(h([G, Y, G, Y, G]), box(R, 1, 4, 9.6, 9.6), star(W, 3, 5.8, 8.9)),
  TH: flag(h([R, W, N, W, R], [1, 1, 2, 1, 1])),
  TJ: flag(
    h([R, W, G], [2, 3, 2]),
    `${Y} M9.7 14.5q-.5-2.5 1-2 .3-1.3 1.3-1.3t1.3 1.3q1.5-.5 1 2z; ${Y}/.8 M9 10.3h.1M10.8 9.3h.1M13.2 9.3h.1M15 10.3h.1`
  ),
  TK: flag(
    field(N),
    `${Y} M7 16.5Q15 14.5 20.5 6q.5 6-2.5 10-6 1.5-11 .5z`,
    stars(W, 1.1, [5, 7.5], [8, 9.5], [3.5, 10.5], [6, 13])
  ),
  TL: flag(
    field(R),
    hoist(Y, 12),
    hoist(K, 8),
    star(W, 2, 3.9, 12, 5, 0.42, -120)
  ),
  TM: flag(
    field(G),
    box(R, 4, 4, 4, 16),
    `${Y}/1.3 M6 6v.1M6 9v.1M6 12v.1M6 15v.1M6 18v.1`,
    crescent(W, G, 2.3, 12.5, 7.7, 0.8, -0.5),
    stars(W, 0.7, [15.7, 5.8], [17.5, 7], [15.5, 8], [17, 9.2])
  ),
  TN: flag(
    field(R),
    disc(W, 4.7),
    crescent(R, W, 3.3, 11.7),
    star(R, 1.6, 13.2)
  ),
  TO: flag(field(R), box(W, 1, 4, 9.5, 7.5), `${R}/2b M5.75 5v5.5M3 7.75h5.5`),
  TR: flag(
    field(R),
    crescent(W, R, 3.9, 9.5),
    star(W, 1.9, 14.7, 12, 5, 0.42, -108)
  ),
  TT: flag(field(R), band(W, 6.5, false), band(K, 4.5, false)),
  TV: ensign(
    S,
    stars(
      Y,
      1.1,
      [14.5, 17],
      [16.5, 14.5],
      [16, 10.7],
      [18, 12.3],
      [19.5, 9.5],
      [21, 6.7],
      [20, 15.5]
    )
  ),
  TW: flag(field(R), box(N, 1, 4, 11, 8), sun(W, 1.5, 6.5, 8, 12, 1.9)),
  TZ: flag(field(G), `${S} p23 4 23 20 1 20`, band(Y, 6.5), band(K, 4.5)),
  UA: flag(h([B, Y])),
  UG: flag(
    h([K, Y, R, K, Y, R]),
    disc(W, 3.5),
    `s4 M10.5 14.5q-1-3 1.5-4.5 0-1.5 1.5-1.2l-.5 1.7q1 2-.5 4z; ${R} M12 9.5l-.7-1.2h1.7z`
  ),
  UM: america,
  UN: flag(
    field(S),
    wreath(W, 4.7, 12, 11.7, 1.2),
    `${W}/.9 M12 8.2q3.3 0 3.3 3.3T12 14.8 8.7 11.5 12 8.2zM12 8.2v6.6M8.7 11.5h6.6`
  ),
  US: america,
  UY: flag(
    h([W, B, W, B, W, B, W, B, W]),
    box(W, 1, 4, 9, 8.8),
    sun(Y, 1.9, 5.5, 8.5, 12, 1.7)
  ),
  UZ: flag(
    h([T, R, W, R, G], [5, 0.6, 5, 0.6, 5]),
    crescent(W, T, 1.9, 5, 6.6),
    stars(
      W,
      0.6,
      [9, 7.9],
      [11, 7.9],
      [13, 7.9],
      [11, 6.5],
      [13, 6.5],
      [13, 5.2]
    )
  ),
  VA: `< r4 4 16 16 3; ${box(Y, 4, 4, 8.2, 16)}; ${box(W, 12, 4, 8, 16)}; >; ${A}/1.2 M14 15l4-4.5M18 15l-4-4.5; s3 c14 9.7 1.2; ${Y} c18 9.7 1.2; ${R} M15 8.5q-.2-2 1-2.5 1.2.5 1 2.5z`,
  VC: flag(
    v([B, Y, G], [1, 2, 1]),
    `${G} p9.3 7.5 11 10.2 9.3 12.9 7.6 10.2; ${G} p14.7 7.5 16.4 10.2 14.7 12.9 13 10.2; ${G} p12 12 13.7 14.7 12 17.4 10.3 14.7`
  ),
  VE: flag(h([Y, B, R]), ringOf(8, 5, 0.9, W, 12, 15.5, -65, 130)),
  VG: ensign(
    N,
    britishBadge(
      G,
      `${W} r16.9 10.5 1.2 4 .5; n1 c17.5 10.2 .8; ${Y}/.8 M15.8 11.5h.1M15.8 13.5h.1M19.2 11.5h.1M19.2 13.5h.1`
    )
  ),
  VI: flag(
    field(W),
    eagle(Y, 12, 12, 0.48),
    shield(B, 12, 12.2, 3.5, W, `${R}/.7b M11.3 11.7v2M12.7 11.7v2`),
    text("V", 4.5, 12, 4, B, 1.1),
    text("I", 19.7, 12, 4, B, 1.2)
  ),
  VN: flag(field(R), star(Y, 4.5)),
  VU: flag(
    h([R, G]),
    `${K} p1 4 12 12 1 20`,
    `${K}/3.4b M10 12h14; ${Y}/1.3 M0 3.5L10.5 12 0 20.5M10.5 12H24`,
    `${Y}/1 M4.5 10q-1.8 1.7 0 3.5 2 .5 2-1.5 0-1.5-1.5-1.2`
  ),
  WF: flag(
    field(R),
    box(W, 1, 4, 10.7, 7.7),
    box(B, 1, 4, 3.3, 7),
    box(W, 4.3, 4, 3.3, 7),
    box(R, 7.6, 4, 3.3, 7),
    `${W} p17 9.5 20 12.5 14 12.5; ${W} p17 16.5 20 13.5 14 13.5; ${W} p13.5 10 16.5 13 13.5 16; ${W} p20.5 10 17.5 13 20.5 16`
  ),
  WS: flag(
    field(R),
    box(N, 1, 4, 11, 8),
    stars(W, 1.1, [6.5, 5.7], [6.5, 10.4], [4, 7.5], [9, 7.5]),
    star(W, 0.7, 7.7, 8.7)
  ),
  XK: flag(
    field(B),
    `${Y} M11.5 9l2 1.5 1.7 1.2-1 1.3.300 1.3-2.5 2-1.7-2-1.8-1.3.5-1.8z`,
    ringOf(6, 6, 0.9, W, 12, 13.5, -45, 90)
  ),
  YE: flag(h([R, W, K])),
  YT: flag(
    field(W),
    shield(B, 12, 12.5, 6.5),
    `${R} M8.75 12.5h6.5q0 2-3.25 3.9-3.25-1.9-3.25-3.9z; ${Y}/1 M10.5 14h.1M13.5 14h.1; ${W} M10.5 9.5q.3 1.7 1.5 1.7t1.5-1.7q.7 2.5-1.5 2.5t-1.5-2.5z; s3/1.5 M7 9q-2 3 .3 6.5M17 9q2 3-.3 6.5; ${R}/1.2 M9.5 6.7h5`
  ),
  ZA: flag(
    h([R, B]),
    `${W}/7.5s M0 2L11 12 0 22M11 12h14; ${G}/4.5s M0 2L11 12 0 22M11 12h14; ${Y} p1 5.7 8 12 1 18.3; ${K} p1 7.5 6 12 1 16.5`
  ),
  ZM: flag(
    field(G),
    box(R, 14, 10, 3, 10),
    box(K, 17, 10, 3, 10),
    box(O, 20, 10, 3, 10),
    `${O} M14.5 6q2 1.5 4 1 2 .5 4-1-1 3-4 3.2-3-.2-4-3.2z`
  ),
  ZW: flag(
    h([G, Y, R, K, R, Y, G]),
    hoist(K, 11.5),
    hoist(W, 10.5),
    star(R, 2.5, 4.8),
    `${Y}/1.3 M4.8 10.5q-1 1.5 0 3M4 14h1.7`
  ),
}

const pole = "s4 r1 1.5 2.3 21.5 1.15"
/** Flown from a pole, 20 by 14.5. */
const flown = (...parts: string[]) =>
  `< r2.5 2.5 20.5 14.5 2; ${parts.join("; ")}; >; ${pole}`
const special: Drawings = {
  "🏁": flown(
    "s6 r2.5 2.5 21 15 0",
    ...Array.from(
      { length: 12 },
      (_, i) =>
        `s1 r${round(3.3 + (i % 6) * 3.3)} ${2.5 + ((i % 2) + (i > 5 ? 2 : 0)) * 3.63} 3.3 3.63 0`
    )
  ),
  "🚩": `r2+1.5 M3.5 3.5L21.5 10 3.5 16.5z; ${pole}`,
  "🎌": `s4/1.7 M3 3l14 19.5M21 3L7 22.5; [r-14 6 9; s1 r.5 3.5 11 9 1.5; ${R} c6 8 2.5; ]; [r14 18 9; s1 r12.5 3.5 11 9 1.5; ${R} c18 8 2.5; ]`,
  "🏴": flown("s5 r2.5 2.5 21 15 0"),
  "🏳️": flown("s2 r2.5 2.5 21 15 0"),
  "🏳️‍🌈": flag(h([R, O, Y, G, B, "v3"])),
  "🏳️‍⚧️": flag(h([S, "#ff9fc0", W, "#ff9fc0", S])),
  "🏴‍☠️": flown(
    "s6 r2.5 2.5 21 15 0",
    "s1 M13 4.5q4 0 4 3.7 0 1.7-1.3 2.5v1.5h-5.4v-1.5Q9 9.9 9 8.2 9 4.5 13 4.5z; s6 c11.4 8.2 1.1; s6 c14.6 8.2 1.1; s1/1.7 M8.5 11.5l9 3.5M17.5 11.5l-9 3.5; s1 M11 10h4v2.5h-4z; s6/.7 M12.3 11v1.5M13.7 11v1.5"
  ),
}

/** A country flag is its two-letter code in regional indicators. */
const country = (code: string) =>
  String.fromCodePoint(
    ...Array.from(code, (letter) => 0x1f1a5 + letter.charCodeAt(0))
  )
/** Parts of the UK use a black flag followed by tag letters. */
const region = (code: string) =>
  `🏴${String.fromCodePoint(...Array.from(code, (letter) => 0xe0000 + letter.charCodeAt(0)), 0xe007f)}`

export default {
  ...special,
  ...Object.fromEntries(
    Object.entries(flags).map(([code, drawing]) => [country(code), drawing])
  ),
  [region("gbeng")]: flag(field(W), cross(R, 3.6)),
  [region("gbsct")]: flag(field(B), saltire(W, 3)),
  [region("gbwls")]: flag(
    h([W, G]),
    at(
      12,
      12,
      0.62,
      `${R} M1 9l3.5-3.5 3.5.5 1.5 3 2.5-.5L10 1.5l5.5 3L20 1.5 19 8q3.5 1 3.5 4.5l-1.5 1.5q2 2 1.5 6.5h-3l-1-4.5-4.5-.5L13 21h-3.5l-.5-5.5-2.5-1L4 17.5 2 16l2.5-4L5 9.5z; ${R}/1.5 M21.5 12Q24.5 10 22.5 6.5`
    )
  ),
} satisfies Drawings
