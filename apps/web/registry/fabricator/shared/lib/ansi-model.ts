// Terminal output as styled text: the colours and weights a program printed
// become spans, every other escape code goes, and a line rewritten in place
// (a progress bar) keeps its last state. Pure, shared by React web and React
// Native.

import type { SyntaxLine, SyntaxTokenKind } from "./syntax-highlight-model"

type AnsiColor =
  "black" | "red" | "green" | "yellow" | "blue" | "magenta" | "cyan" | "white"

type AnsiSpan = {
  text: string
  /** One of the terminal's eight; brighter ones and exact ones fold onto them. */
  color?: AnsiColor
  bold?: boolean
  dim?: boolean
  italic?: boolean
  underline?: boolean
}

const COLORS = [
  "black",
  "red",
  "green",
  "yellow",
  "blue",
  "magenta",
  "cyan",
  "white",
] as const satisfies readonly AnsiColor[]

const ESC = "\u001B"
// Styles (CSI … m), any other CSI, OSC up to its end (a hyperlink's address,
// a title), the string sequences (DCS, SOS, PM, APC), character sets, and
// what's left of two characters. A cut-off code at the end goes too.
const ESCAPES = new RegExp(
  [
    `${ESC}\\[([0-9;:]*)m`,
    `${ESC}\\[[0-?]*[ -/]*(?:[@-~]|$)`,
    `${ESC}\\][^\\u0007${ESC}]*(?:\\u0007|${ESC}\\\\|$)`,
    `${ESC}[PX^_][^${ESC}]*(?:${ESC}\\\\|$)`,
    `${ESC}[ -/]+(?:[0-~]|$)`,
    `${ESC}(?:[0-~]|$)`,
  ].join("|"),
  "g"
)

// Bells, backspaces and the rest of the controls that draw nothing.
// eslint-disable-next-line no-control-regex -- they are what it removes
const CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001A\u001C-\u001F\u007F]/g

/** The terminal colour nearest an exact one. */
function nearestColor(r: number, g: number, b: number): AnsiColor {
  const top = Math.max(r, g, b)
  const low = Math.min(r, g, b)
  if (top - low < 40) return top < 110 ? "black" : "white"
  const middle = (top + low) / 2
  const bits =
    (r > middle ? 1 : 0) + (g > middle ? 2 : 0) + (b > middle ? 4 : 0)
  return COLORS[bits] ?? "white"
}

/** One of the 256: the sixteen named, a 6×6×6 cube, then greys. */
function indexedColor(index: number): AnsiColor {
  if (index < 16) return COLORS[index % 8] ?? "white"
  if (index >= 232) return index < 244 ? "black" : "white"
  const cube = index - 16
  const level = (step: number) => (step === 0 ? 0 : 55 + step * 40)
  return nearestColor(
    level(Math.floor(cube / 36)),
    level(Math.floor(cube / 6) % 6),
    level(cube % 6)
  )
}

type Style = Omit<AnsiSpan, "text">

function applyStyle(style: Style, parameters: string): Style {
  const codes = parameters === "" ? [0] : parameters.split(/[;:]/).map(Number)
  let next = { ...style }
  for (let at = 0; at < codes.length; at += 1) {
    const code = codes[at] ?? 0
    if (code === 0) next = {}
    else if (code === 1) next.bold = true
    else if (code === 2) next.dim = true
    else if (code === 3) next.italic = true
    else if (code === 4) next.underline = true
    else if (code === 22) {
      delete next.bold
      delete next.dim
    } else if (code === 23) delete next.italic
    else if (code === 24) delete next.underline
    else if (code >= 30 && code <= 37) next.color = COLORS[code - 30]
    else if (code >= 90 && code <= 97) next.color = COLORS[code - 90]
    else if (code === 39) delete next.color
    else if (code === 38 || code === 48 || code === 58) {
      // An exact colour carries its own numbers. Backgrounds aren't drawn.
      const mode = codes[at + 1]
      if (mode === 5) {
        if (code === 38) next.color = indexedColor(codes[at + 2] ?? 7)
        at += 2
      } else if (mode === 2) {
        if (code === 38) {
          next.color = nearestColor(
            codes[at + 2] ?? 0,
            codes[at + 3] ?? 0,
            codes[at + 4] ?? 0
          )
        }
        at += 4
      }
    }
  }
  return next
}

/** Whether output holds anything to style, strip or rewrite. */
function hasAnsi(text: string) {
  return text.includes(ESC) || /\r(?!\n)/.test(text)
}

const isSameStyle = (a: Style, b: Style) =>
  a.color === b.color &&
  a.bold === b.bold &&
  a.dim === b.dim &&
  a.italic === b.italic &&
  a.underline === b.underline

/** Output as lines of spans. */
function parseAnsi(text: string): AnsiSpan[][] {
  const lines: AnsiSpan[][] = [[]]
  let style: Style = {}
  // After a return with no newline, the next words start the line again.
  let isReturned = false

  const write = (chunk: string) => {
    for (const [index, part] of chunk.split(/(\r?\n|\r)/).entries()) {
      if (part === "\n" || part === "\r\n") {
        lines.push([])
        isReturned = false
        continue
      }
      if (part === "\r" && index % 2 === 1) {
        isReturned = true
        continue
      }
      const clean = part.replace(CONTROLS, "")
      if (!clean) continue
      if (isReturned) {
        lines[lines.length - 1] = []
        isReturned = false
      }
      const line = lines[lines.length - 1]!
      const last = line.at(-1)
      if (last && isSameStyle(last, style)) last.text += clean
      else line.push({ text: clean, ...style })
    }
  }

  let from = 0
  for (const match of text.matchAll(ESCAPES)) {
    write(text.slice(from, match.index))
    from = match.index + match[0].length
    if (match[1] !== undefined) style = applyStyle(style, match[1])
  }
  write(text.slice(from))
  return lines
}

/** Output without its codes, for copying and for searching. */
function stripAnsi(text: string) {
  if (!hasAnsi(text)) return text
  return parseAnsi(text)
    .map((line) => line.map((span) => span.text).join(""))
    .join("\n")
}

// The syntax colours stand in for the terminal's: they are the look's own, and
// each reads on a well in light and dark.
const COLOR_KINDS: Record<AnsiColor, SyntaxTokenKind> = {
  black: "punctuation",
  red: "deleted",
  green: "inserted",
  yellow: "constant",
  blue: "function",
  magenta: "keyword",
  cyan: "type",
  white: "plain",
}

/** Output as Syntax Highlight draws it. Underlines aren't drawn. */
function getAnsiLines(text: string): SyntaxLine[] {
  return parseAnsi(text.replace(/\r?\n$/, "")).map((line) => ({
    diff: null,
    tokens: line.map((span) => ({
      content: span.text,
      kind: span.color
        ? COLOR_KINDS[span.color]
        : span.dim
          ? "punctuation"
          : "plain",
      isStrong: span.bold ?? false,
      isEmphasis: span.italic ?? false,
    })),
  }))
}

export {
  getAnsiLines,
  hasAnsi,
  parseAnsi,
  stripAnsi,
  type AnsiColor,
  type AnsiSpan,
}
