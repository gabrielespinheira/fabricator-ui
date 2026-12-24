import svgpath from "svgpath"

import { round } from "./parts"

/**
 * The set's own letters, drawn as strokes so no emoji depends on a font. Each
 * glyph sits in a box 10 units tall with its baseline at 10: [width, path].
 */
const GLYPHS: Record<string, [number, string]> = {
  A: [7, "M0 10L3.5 0L7 10M1.3 6.7h4.4"],
  B: [6, "M0 0h3a2.35 2.35 0 0 1 0 4.7H0M0 4.7h3.3a2.65 2.65 0 0 1 0 5.3H0V0"],
  C: [6.8, "M6.8 2Q5.7 0 3.7 0Q0 0 0 5T3.7 10Q5.7 10 6.8 8"],
  D: [6.5, "M0 0H2.5Q6.5 0 6.5 5T2.5 10H0V0"],
  E: [5.2, "M5.2 0H0V10H5.2M0 5H4.5"],
  F: [5, "M5 0H0V10M0 5H4.3"],
  G: [7, "M6.8 1.8Q5.6 0 3.7 0Q0 0 0 5T3.7 10Q7 10 7 5.7H4.3"],
  H: [6, "M0 0V10M6 0V10M0 5H6"],
  I: [0, "M0 0V10"],
  J: [4.5, "M4.5 0V7Q4.5 10 2.2 10Q.3 10 0 8"],
  K: [6, "M0 0V10M6 0L0 6M2.3 4L6 10"],
  L: [4.8, "M0 0V10H4.8"],
  M: [8, "M0 10V0L4 6L8 0V10"],
  N: [6.5, "M0 10V0L6.5 10V0"],
  O: [7.4, "M3.7 0Q0 0 0 5T3.7 10T7.4 5T3.7 0"],
  P: [5.8, "M0 10V0H3a2.9 2.9 0 0 1 0 5.8H0"],
  R: [6, "M0 10V0H3a2.85 2.85 0 0 1 0 5.7H0M3 5.7L6 10"],
  S: [
    5.6,
    "M5.4 1.8Q4.5 0 2.8 0Q.2 0 .2 2.5T2.8 5T5.6 7.5Q5.6 10 2.8 10Q.8 10 0 8.2",
  ],
  T: [6, "M0 0H6M3 0V10"],
  U: [6.4, "M0 0V6.5Q0 10 3.2 10T6.4 6.5V0"],
  V: [7, "M0 0L3.5 10L7 0"],
  W: [9.5, "M0 0L2.3 10L4.75 2L7.2 10L9.5 0"],
  X: [6.5, "M0 0L6.5 10M6.5 0L0 10"],
  Y: [6.5, "M0 0L3.25 5L6.5 0M3.25 5V10"],
  Z: [6, "M0 0H6L0 10H6"],
  a: [5, "M5 3.5V10M5 6.7a2.5 3.2 0 1 0-5 0a2.5 3.2 0 1 0 5 0"],
  b: [5, "M0 0V10M0 6.7a2.5 3.2 0 1 1 5 0a2.5 3.2 0 1 1-5 0"],
  c: [4.5, "M4.5 4.5Q3.7 3.5 2.5 3.5Q0 3.5 0 6.7T2.5 10Q3.7 10 4.5 9"],
  d: [5, "M5 0V10M5 6.7a2.5 3.2 0 1 0-5 0a2.5 3.2 0 1 0 5 0"],
  "0": [6.4, "M3.2 0Q0 0 0 5T3.2 10T6.4 5T3.2 0"],
  "1": [2.8, "M0 2L2.8 0V10"],
  "2": [5.6, "M.2 2.5Q.4 0 2.9 0T5.6 2.7Q5.6 4.3 4 6L0 10H5.7"],
  "3": [
    5.6,
    "M.3 1.6Q1.2 0 2.9 0Q5.3 0 5.3 2.4T2.5 4.8Q5.6 4.8 5.6 7.4T2.7 10Q.7 10 0 8.2",
  ],
  "4": [6.4, "M4.7 10V0L0 7H6.4"],
  "5": [
    5.6,
    "M5.2 0H.8L.4 4.7Q1.5 3.7 2.9 3.7Q5.6 3.7 5.6 6.8T2.6 10Q.9 10 0 8.7",
  ],
  "6": [
    6,
    "M5.2 1.3Q4.4 0 3.2 0Q0 0 0 5.7M0 6.7a3 3.3 0 1 1 6 0a3 3.3 0 1 1-6 0",
  ],
  "7": [5.7, "M0 0H5.7L2 10"],
  "8": [6, "M3 4.7a2.5 2.35 0 1 1 .01 0M3 4.7a3 2.65 0 1 1-.01 0"],
  "9": [
    6,
    "M.8 8.7Q1.6 10 2.8 10Q6 10 6 4.3M6 3.3a3 3.3 0 1 0-6 0a3 3.3 0 1 0 6 0",
  ],
  "!": [0, "M0 0V6.2M0 9.9V10"],
  "?": [
    5.2,
    "M0 2.5Q.2 0 2.7 0Q5.2 .2 5.2 2.6Q5.2 4 3.7 4.9Q2.6 5.6 2.6 6.8M2.6 9.9V10",
  ],
  "#": [7, "M2.4 0L1.2 10M5.9 0L4.7 10M.6 3.2H7M0 6.8H6.4"],
  "*": [6.6, "M3.3 1.5V8.5M.3 3.2L6.3 6.8M6.3 3.2L.3 6.8"],
  $: [
    5.6,
    "M5.3 2.7Q4.4 1.3 2.8 1.3Q.3 1.3 .3 3.2T2.8 5T5.5 6.9T2.8 8.7Q.9 8.7 0 7.2M2.8 -.5V10.5",
  ],
  "¥": [6.5, "M0 0L3.25 5L6.5 0M3.25 5V10M.6 5.5H5.9M.6 7.9H5.9"],
  "€": [
    6.5,
    "M6.5 1.7Q5.6 0 4.2 0Q1.3 0 1.3 5T4.2 10Q5.6 10 6.5 8.3M0 3.9H4.5M0 6.1H4.5",
  ],
  "£": [6, "M5.5 2.3Q5 0 3.3 0Q1.3 0 1.3 2.5V7.5Q1.3 9.2 0 10H6M0 5.2H4.2"],
  "%": [
    7,
    "M6.5 0L.5 10M1.6 0a1.6 1.9 0 1 0 .01 0M5.4 6.2a1.6 1.9 0 1 0 .01 0",
  ],
  "&": [
    7,
    "M7 10L1.5 3.5Q.5 1.7 1.5 .6Q3-.6 4.3 .7Q5.2 2.3 3.5 3.7Q0 5.5 0 7.5Q.2 10 2.8 10Q5.7 10 6.5 5.5",
  ],
  "+": [6, "M3 2V8M0 5H6"],
  // Characters for the Japanese and Chinese signs.
  コ: [8, "M0 1H8V9M0 9H8"],
  サ: [9, "M0 3H9M2.5 0V5.5M6.7 0V4.5Q6.7 8.5 3 10"],
  月: [7, "M1.5 0H7V9Q7 10 5.5 10M1.5 0V6Q1.5 8.5 0 10M1.5 3.3H7M1.5 6.5H7"],
  有: [
    9.5,
    "M0 1.7H9.5M4.5-.5Q3.5 3.5 0 6M3 4V10M3 4H8.3V9Q8.3 10 7 10M3 6H8.3M3 8H8.3",
  ],
  指: [
    9.5,
    "M0 2.5H3.5M1.8-.3V9Q1.8 10 .5 10M0 6.5L3.5 5.3M5-.3V3Q5 3.8 6 3.8H9.5M9 .3L5 2M5 5.7H9.2V10H5ZM5 7.8H9.2",
  ],
  得: [
    9.5,
    "M2.5-.3L0 2M2.7 2.5L0 5.5M1.5 4.5V10M4.5 0H8.8V3.7H4.5ZM4.5 1.9H8.8M3.8 5.3H9.5M3.8 7.3H9.5M7.5 5.5V9.3Q7.5 10 6 10M4.7 8.3L5.3 9",
  ],
  割: [
    9.5,
    "M0 1.3V.5H5.7V1.3M2.9-.5V6.3M.7 2.3H5M.9 4.2H4.9M0 6.3H5.7M1 7.8H4.7V10H1ZM7.3 1V7M9.5-.3V9Q9.5 10 8 10",
  ],
  無: [
    9.5,
    "M2-.3L.3 2.5M1.5 .8H9M0 3.2H9.5M0 6.2H9.5M2.3 .8V6.2M4.8 .8V6.2M7.3 .8V6.2M.8 8L0 10M3.3 8V10M6 8L6.5 10M8.7 8L9.5 10",
  ],
  禁: [
    9.5,
    "M0 1.3H4.5M2.3-.5V4.2M2.3 1.5L0 4M2.5 1.5L4.3 3.5M5 1.3H9.5M7.3-.5V4.2M7.2 1.5L5 4M7.5 1.5L9.5 4M1.5 5.3H8M0 7H9.5M4.8 7V10M2.3 8.3L1 9.7M7.3 8.3L8.5 9.7",
  ],
  可: [9.5, "M0 .5H9.5M7.5 .5V9Q7.5 10 5.8 10M1.2 3.3H5V7H1.2Z"],
  申: [8, "M0 1.7H8V7H0ZM0 4.3H8M4-.3V10.3"],
  合: [9.5, "M4.75 0L0 4.2M4.75 0L9.5 4.2M2.7 4.5H6.8M1.8 6.3H7.7V10H1.8Z"],
  空: [
    9.5,
    "M4.75-.5V1M0 2.8V1H9.5V2.8M3.3 2.5Q3 4.5 .8 5M6 2.5V3.8Q6 4.7 7.3 4.7H8.5M1.5 6.3H8M4.75 6.3V10M0 10H9.5",
  ],
  祝: [
    9.5,
    "M1.8-.5V1M0 2H3.5L0 6M2 4.5V10M2.5 5L3.7 6M4.8 .3H9V4.3H4.8ZM6 4.5Q6 8.5 3.7 10M7.7 4.5V9Q7.7 10 8.7 10Q9.5 10 9.5 8.3",
  ],
  秘: [
    9.5,
    "M3.5 0L.5 .8M0 2.7H3.8M2 .5V10M2 3.5L0 6.5M2.2 4L3.7 5.7M8.7 .5Q7.5 6.5 4 9.5M6 .3L7 1.7M5 4V8.5Q5 10 6.5 10H7.5Q8.7 10 8.7 8M4 4.5L3.9 6.5M9 4L9.7 6",
  ],
  営: [
    9.5,
    "M1.8-.3L2.5 1.3M4.7-.5V1.2M7.8-.3L6.9 1.3M0 3.7V2.2H9.5V3.7M2.3 3.7H7.2V5.7H2.3ZM1.3 7.2H8.2V10H1.3ZM4.7 5.7L4.3 7.2",
  ],
  満: [
    9.5,
    "M.3 .2L1.5 1.3M0 3.5L1.3 4.5M0 9.7L1.7 6M3 1.5H9.5M4.7 0V3.5M7.8 0V3.5M4.7 3.5H7.8M3 10V5H9.5V9Q9.5 10 8.5 10M6.2 3.5V7.5M4.7 6.3V8H7.8V6.3",
  ],
  中: [8, "M0 2.3H8V6.8H0ZM4-.3V10.3"],
  福: [
    9.5,
    "M1.8-.5V1M0 2H3.5L0 6M2 4.5V10M4.5 0H9.5M5 1.8H9V3.8H5ZM4.7 5.3H9.3V10H4.7ZM7 5.3V10M4.7 7.7H9.3",
  ],
}

/** The space between letters, in glyph units. */
const GAP = 2.7

/**
 * Text centred on x, y. `weight` is the final stroke width. With `width`, long
 * words are condensed to fit it instead of getting shorter.
 */
export function text(
  value: string,
  x: number,
  y: number,
  height: number,
  color: string,
  weight = height * 0.22,
  width = Infinity
) {
  const letters = Array.from(value, (letter) => {
    const glyph = GLYPHS[letter]
    if (!glyph) throw new Error(`No glyph for "${letter}"`)
    return glyph
  })
  const natural =
    letters.reduce((sum, [advance]) => sum + advance, 0) +
    GAP * (letters.length - 1)
  const scaleY = height / 10
  const scaleX = Math.min(scaleY, (width - weight) / natural)
  let left = x - (natural * scaleX) / 2
  const paths = letters.map(([advance, path]) => {
    const placed = svgpath(path)
      .scale(scaleX, scaleY)
      .translate(left, y - height / 2)
      .round(2)
      .toString()
    left += (advance + GAP) * scaleX
    return placed
  })
  return `${color}/${round(weight)} ${paths.join("")}`
}
