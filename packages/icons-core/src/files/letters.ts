import { type Box, join, line, type Shape } from "./shape"

/** Letterforms on a unit square, drawn as strokes like the rest of the set. */
const LETTERS: Record<string, string> = {
  "0": "M0 .5C0 .15 .15 0 .5 0C.85 0 1 .15 1 .5C1 .85 .85 1 .5 1C.15 1 0 .85 0 .5Z",
  "1": "M.15 .22L.6 0V1",
  "3": "M.02 0H1L.45 .4C.8 .38 1 .5 1 .7C1 .9 .8 1 .5 1C.25 1 .08 .93 0 .8",
  "5": "M.95 0H.12L.05 .45H.55C.85 .45 1 .55 1 .72C1 .9 .8 1 .5 1C.25 1 .08 .94 0 .82",
  A: "M0 1L.5 0L1 1M.2 .68H.8",
  a: "M.1 .12C.25 .02 .35 0 .5 0C.85 0 1 .15 1 .4V1M1 .42H.45C.15 .42 0 .52 0 .7C0 .9 .15 1 .4 1C.7 1 1 .85 1 .6",
  C: "M1 .2C.9 .07 .75 0 .55 0C.2 0 0 .2 0 .5C0 .8 .2 1 .55 1C.75 1 .9 .93 1 .8",
  E: "M1 0H0V1H1M0 .5H.8",
  F: "M1 0H0V1M0 .5H.8",
  f: "M1 0C.55 -.05 .5 .1 .45 .3L.3 1.15M.05 .38H.85",
  G: "M.98 .2C.88 .07 .72 0 .54 0C.2 0 0 .2 0 .5C0 .8 .2 1 .54 1C.82 1 1 .85 1 .55H.6",
  H: "M0 0V1M1 0V1M0 .5H1",
  J: "M1 0V.66C1 .9 .82 1 .55 1C.3 1 .1 .92 0 .75",
  h: "M0 0V1M0 .62C.1 .4 .3 .33 .5 .33C.85 .33 1 .45 1 .7V1",
  M: "M0 1V0L.5 .62L1 0V1",
  O: "M0 .5C0 .15 .15 0 .5 0C.85 0 1 .15 1 .5C1 .85 .85 1 .5 1C.15 1 0 .85 0 .5Z",
  S: "M.96 .17C.86 .05 .7 0 .5 0C.2 0 .04 .1 .04 .26C.04 .62 .98 .38 .98 .74C.98 .9 .8 1 .5 1C.28 1 .1 .94 0 .82",
  T: "M0 0H1M.5 0V1",
  W: "M0 0L.24 1L.5 .3L.76 1L1 0",
  X: "M0 0L1 1M1 0L0 1",
  x: "M0 .33L1 1M1 .33L0 1",
  Y: "M0 0L.5 .5L1 0M.5 .5V1",
  "+": "M.5 .2V.8M0 .5H1",
  "#": "M.35 0L.2 1M.8 0L.65 1M0 .33H1M0 .67H1",
}

/** Writes letters across a box; the box is the ink, stroke included. */
export function text(letters: string, [x, y, width, height]: Box, weight = 2) {
  const count = letters.length
  const gap = weight * 0.85
  const advance = (width + gap) / count
  const w = advance - gap - weight
  const h = height - weight
  const [first, ...rest] = Array.from(letters).map((letter, index): Shape => {
    const d = LETTERS[letter]
    if (!d) throw new Error(`There is no drawing for the letter ${letter}`)
    const left = x + weight / 2 + index * advance
    const top = y + weight / 2
    let vertical = false
    let command = ""
    const placed = d.replace(/[A-Z]|-?\d*\.?\d+/g, (token) => {
      if (/[A-Z]/.test(token)) {
        command = token
        vertical = command === "V"
        return token
      }
      const value = Number(token)
      const result = vertical ? top + value * h : left + value * w
      if (command !== "H" && command !== "V") vertical = !vertical
      return `${result.toFixed(3)}`
    })
    return line(placed, weight)
  })
  return first ? join(first, ...rest) : line("")
}
