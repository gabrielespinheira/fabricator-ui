// A canvas as one SVG file, drawn from the graph rather than from the page,
// so it's the same picture from a browser, a phone or a server. Lines come
// from the function the canvas draws them with and shapes from their own
// outlines. A kind that draws itself says how with `toSvg`; without it, it's
// a card with its icon, name and description.

import { type ReactNode } from "react"

import { getEdgeAnchor, getNodeOutline, getSideMiddle } from "./canvas-anchors"
import {
  type CanvasEdgeTip,
  getEdgeDashes,
  getEdgeDrawing,
  getEdgeLabels,
  getEdgeLanes,
  getEdgeMarkers,
  getEdgeWidth,
} from "./canvas-edge-model"
import {
  type CanvasFormatNote,
  type CanvasFormatSource,
  type CanvasSvgColor,
  type CanvasSvgContext,
  type CanvasSvgFont,
  type CanvasSvgTextSize,
  type CanvasSvgWords,
} from "./canvas-format"
import {
  type CanvasNodeDefinition,
  getEdgeRoute,
  getFittedSize,
  getKindDescription,
  getKindPorts,
  getKindSize,
  getTextBox,
} from "./canvas-kit-model"
import { type CanvasLook, getLookLine, getLookMarker } from "./canvas-look"
import {
  type CanvasEdge,
  type CanvasEdgeMarker,
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  getPaintOrder,
} from "./canvas-model"
import { type CanvasShapeOutline } from "./canvas-outline"
import { getImageProblem, getSafeImage } from "./canvas-safety"
import {
  CANVAS_SHADES,
  getShade,
  getTextShade,
  mixColors,
  SHAPE_TINTS,
  toHex,
} from "./canvas-shades"
import { createVisibleGraph } from "./canvas-structure"
import {
  getPaletteLiteral,
  isPaletteColorName,
  isPaletteRole,
  PALETTE_COLORS,
} from "./palette-model"

// MARK: The theme

type CanvasSvgScheme = "light" | "dark"

type CanvasSvgTheme = {
  scheme: CanvasSvgScheme
  /** CSS colours a drawing can hold: hex, rgb, hsl or oklch. */
  colors: Record<CanvasSvgColor | "secondary", string>
  fonts: Record<Exclude<CanvasSvgFont, "hand">, string> & {
    /** Its own handwriting when unset. */
    hand?: string
  }
  /** Each text size in pixels, with its line height. */
  text: Record<CanvasSvgTextSize, { size: number; leading: number }>
  /** A card's corners. */
  radius: number
  /** The app's density next to the default one. */
  scale: number
}

/** What a canvas drawn by hand is written in, and what stands in for it. */
const HAND_FONT = "Shantell Sans Sketch"
const HAND_STACK = `"${HAND_FONT}", "Comic Sans MS", cursive`

const SANS = "Inter, ui-sans-serif, system-ui, sans-serif"

const TEXT_SIZES: CanvasSvgTheme["text"] = {
  xs: { size: 12, leading: 16 },
  sm: { size: 13, leading: 18 },
  base: { size: 15, leading: 22 },
  h4: { size: 17, leading: 24 },
  h3: { size: 20, leading: 26 },
  h1: { size: 30, leading: 36 },
}

const SHARED_THEME = {
  fonts: {
    sans: SANS,
    heading: SANS,
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  text: TEXT_SIZES,
  radius: 12,
  scale: 1,
} as const

/** Fabricator's own colours, for a drawing made away from any screen. */
const SVG_THEMES: Record<CanvasSvgScheme, CanvasSvgTheme> = {
  light: {
    ...SHARED_THEME,
    scheme: "light",
    colors: {
      background: "#fafafa",
      surface: "#ffffff",
      wash: "#0000000a",
      note: "#fff2dc",
      line: "#17171780",
      hairline: "#1717171f",
      foreground: "#171717",
      muted: "#666666",
      primary: "#171717",
      onPrimary: "#fafafa",
      secondary: "#666666",
      info: "#1156c1",
      success: "#067132",
      warning: "#81520a",
      destructive: "#b00a1d",
    },
  },
  dark: {
    ...SHARED_THEME,
    scheme: "dark",
    colors: {
      background: "#171717",
      surface: "#252525",
      wash: "#ffffff0f",
      note: "#312518",
      line: "#f5f5f580",
      hairline: "#f5f5f51f",
      foreground: "#f5f5f5",
      muted: "#bababa",
      primary: "#f5f5f5",
      onPrimary: "#171717",
      secondary: "#bababa",
      info: "#79abfc",
      success: "#69c27e",
      warning: "#d3a062",
      destructive: "#f28881",
    },
  },
}

// MARK: Words

/** How wide each kind of letter is next to the type's size, on average. */
const WIDTHS: [RegExp, number][] = [
  [/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/, 1],
  [/[iIjl.,:;'`|! ]/, 0.28],
  [/[frt()[\]/\\]/, 0.35],
  [/[1{}"_-]/, 0.43],
  [/[acksvxyzJL7?*]/, 0.55],
  [/[mMW@%]/, 0.92],
  [/w/, 0.82],
  [/[CDGHNOQU]/, 0.74],
  [/[A-Z]/, 0.66],
]

/** How wide that handwriting runs next to Inter, on average. */
const HAND_FIT = 1.05

type CanvasMeasureText = (
  text: string,
  font: { family: string; size: number; weight: number }
) => number

/** Near enough where nothing can measure: Inter's widths, by kind of letter. */
const guessTextWidth: CanvasMeasureText = (text, { family, size, weight }) => {
  if (family.includes("mono")) return text.length * size * 0.6
  const fit = family.includes(HAND_FONT) ? HAND_FIT : 1
  let width = 0
  for (const letter of text)
    width += WIDTHS.find(([kind]) => kind.test(letter))?.[1] ?? 0.6
  return width * size * fit * (weight >= 600 ? 1.02 : 1)
}

/** Lines no wider than `width`, breaking inside a word only when it has to. */
function wrapText(
  text: string,
  width: number,
  measure: (text: string) => number
): string[] {
  const lines: string[] = []
  for (const paragraph of text.split("\n")) {
    let line = ""
    for (const word of paragraph.match(/\S+\s*|\s+/g) ?? [""]) {
      if (line === "" || measure((line + word).trimEnd()) <= width) line += word
      else {
        lines.push(line.trimEnd())
        line = word
      }
      while (measure(line.trimEnd()) > width && line.length > 1) {
        let cut = line.length - 1
        while (cut > 1 && measure(line.slice(0, cut)) > width) cut -= 1
        lines.push(line.slice(0, cut))
        line = line.slice(cut)
      }
    }
    lines.push(line.trimEnd())
  }
  return lines
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

/** Text as it can sit in a file, without the characters XML can't hold. */
function escapeXml(text: string) {
  return (
    text
      // oxlint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
      .replace(/[&<>"']/g, (letter) => ESCAPES[letter] ?? letter)
  )
}

/** Two decimals are finer than a screen's pixel at any zoom. */
function n(value: number) {
  return Math.round(value * 100) / 100
}

// MARK: The drawing

type CanvasSvgOptions = {
  theme?: CanvasSvgTheme
  /** Leaves the page's colour out, for putting the drawing on another. */
  isTransparent?: boolean
  /** Room round the drawing, in canvas units. */
  padding?: number
  measureText?: CanvasMeasureText
  /** An icon as SVG markup of its own; "" when it can't be written. */
  getIcon?: (icon: ReactNode) => string
  /** Images already fetched, as `data:` URLs by address. */
  images?: ReadonlyMap<string, string>
  /** CSS for the file itself, such as the faces its text is set in. */
  css?: string
}

type CanvasSvgDrawing = CanvasSize & {
  content: string
  notes: CanvasFormatNote[]
  /** The addresses it draws images from. */
  images: string[]
}

/** Lines that fill a shape stand back, so words over them can be read. */
const HATCH_OPACITY = 0.4

const LEAST_SHAPE: CanvasSize = { width: 144, height: 60 }
const CARD_WIDTH = 240

/** Whether a node lies under the lines, holding others. */
function isArea(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined
) {
  return Boolean(definition?.container) && !node.collapsed
}

function createPainter(
  {
    theme = SVG_THEMES.light,
    measureText = guessTextWidth,
    getIcon,
    images,
  }: CanvasSvgOptions,
  look?: CanvasLook
) {
  const base = SVG_THEMES[theme.scheme].colors
  const colors = { ...base }
  for (const key of Object.keys(base) as (keyof typeof base)[])
    colors[key] = toHex(theme.colors[key], base[key])
  const used = new Set<string>()
  let clips = 0

  const getColor: CanvasSvgContext["getColor"] = (color, slot) => {
    const own = !color
      ? slot === "text" || slot === "marker"
        ? colors.foreground
        : colors.line
      : color === "gray"
        ? colors.muted
        : isPaletteRole(color)
          ? colors[color]
          : isPaletteColorName(color)
            ? toHex(
                getPaletteLiteral("mark", theme.scheme, PALETTE_COLORS[color]),
                colors.line
              )
            : toHex(color, colors.line)
    if (slot === "paper" && !color) return colors.note
    if (slot === "paper" || slot === "marker")
      return color ? getShade(own, CANVAS_SHADES[slot][theme.scheme]) : own
    if (slot === "text") return color ? getTextShade(own, theme.scheme) : own
    if (slot !== "fill") return own
    return color
      ? mixColors(own, colors.surface, SHAPE_TINTS[theme.scheme])
      : colors.surface
  }

  const getFont = ({
    size = "base",
    font = "sans",
    weight = 400,
  }: Pick<CanvasSvgWords, "size" | "font" | "weight">) => ({
    ...theme.text[size],
    family: theme.fonts[font] ?? HAND_STACK,
    weight,
  })

  const words: CanvasSvgContext["words"] = (text, options) => {
    const { x, y, width, height, align = "start", place = "top" } = options
    const { color = colors.foreground, maxLines } = options
    const font = getFont(options)
    const measure = (line: string) => measureText(line, font)
    // A little over, so a line that just fits on screen fits here: headings
    // are set tighter there than they're measured.
    const wrapped = wrapText(text, width * 1.03 + 0.5, measure)
    const lines = wrapped.slice(0, maxLines)
    if (lines.length < wrapped.length) {
      let last = lines[lines.length - 1] ?? ""
      while (last && measure(`${last}…`) > width) last = last.slice(0, -1)
      lines[lines.length - 1] = `${last.trimEnd()}…`
    }
    if (lines.every((line) => line === "")) return ""
    const tall = lines.length * font.leading
    const top = place === "middle" ? y + (height - tall) / 2 : y
    const at =
      align === "center" ? x + width / 2 : align === "end" ? x + width : x
    // Where a line's letters stand in it: most type is a quarter below.
    const baseline = font.leading / 2 + font.size * 0.36
    const anchor = align === "center" ? "middle" : align
    const spans = lines
      .map((line, index) =>
        line
          ? `<tspan x="${n(at)}" y="${n(top + index * font.leading + baseline)}">${escapeXml(line)}</tspan>`
          : ""
      )
      .join("")
    return `<text font-family="${escapeXml(font.family)}" font-size="${n(font.size)}"${font.weight === 400 ? "" : ` font-weight="${font.weight}"`}${anchor === "start" ? "" : ` text-anchor="${anchor}"`} ${paint("fill", color)}>${spans}</text>`
  }

  const measure: CanvasSvgContext["measure"] = (text, options = {}) => {
    const font = getFont(options)
    const getWidth = (line: string) => measureText(line, font)
    const lines = options.width
      ? wrapText(text, options.width, getWidth)
      : text.split("\n")
    return {
      width: Math.max(0, ...lines.map(getWidth)),
      height: lines.length * font.leading,
    }
  }

  const box: CanvasSvgContext["box"] = (
    { x, y, width, height },
    { fill = "none", stroke, radius = theme.radius } = {}
  ) =>
    `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(Math.min(radius, width / 2, height / 2))}" ${paint("fill", fill)}${stroke ? ` ${paint("stroke", stroke)}` : ""}/>`

  const image: CanvasSvgContext["image"] = (source, rect, radius) => {
    const safe = getSafeImage(source)
    if (!safe) return box(rect, { fill: colors.wash, radius })
    used.add(safe)
    const id = `canvas-clip-${(clips += 1)}`
    return `<clipPath id="${id}">${box(rect, { radius })}</clipPath><image href="${escapeXml(images?.get(safe) ?? safe)}" x="${n(rect.x)}" y="${n(rect.y)}" width="${n(rect.width)}" height="${n(rect.height)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
  }

  const drawIcon = (
    icon: ReactNode,
    { x, y, width, height }: CanvasRect,
    color: string
  ) => {
    const markup = icon ? getIcon?.(icon) : ""
    if (!markup) return ""
    const root = /^<svg([^>]*)>([\s\S]*)<\/svg>$/.exec(markup)
    if (!root) return ""
    const [, attributes = "", shapes = ""] = root
    const [left = 0, top = 0, across = 24, down = 24] = (
      /viewBox="([^"]*)"/.exec(attributes)?.[1] ?? ""
    )
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number)
    // A group rather than an SVG in an SVG, which not every reader draws.
    const look = attributes.replace(/\s(?!fill|stroke)[\w:-]+="[^"]*"/g, "")
    const scale = Math.min(width / across, height / down)
    return `<g transform="translate(${n(x - left * scale)} ${n(y - top * scale)}) scale(${n(scale)})"${look}>${shapes}</g>`.replaceAll(
      "currentColor",
      color
    )
  }

  const createContext = (
    node: CanvasNode,
    definition: CanvasNodeDefinition | undefined,
    name: string,
    size: CanvasSize,
    edges: readonly CanvasEdge[]
  ): CanvasSvgContext => {
    const context: CanvasSvgContext = {
      size,
      name,
      scheme: theme.scheme,
      look,
      colors,
      getColor,
      unit: (length) => length * theme.scale,
      words,
      measure,
      box,
      card: ({ below = 0 } = {}) => drawCard(node, definition, context, below),
      image,
      icon: (rect, { icon, color } = {}) =>
        drawIcon(
          icon ?? definition?.getIcon?.(node.data) ?? definition?.icon,
          rect,
          color ?? getColor(node.color, node.color ? "line" : "text")
        ),
      isJoined: (kind, handleId) =>
        edges.some(
          (edge) =>
            edge[kind] === node.id &&
            (handleId === undefined ||
              edge[kind === "source" ? "sourceHandle" : "targetHandle"] ===
                handleId)
        ),
      escape: escapeXml,
    }
    return context
  }

  return {
    colors,
    theme,
    look,
    getColor,
    words,
    measure,
    box,
    createContext,
    used,
  }
}

type Painter = ReturnType<typeof createPainter>

/** A colour as attributes, its opacity apart: not every program reads #rrggbbaa. */
function paint(attribute: "fill" | "stroke", color: string) {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(color)
  if (!match) return `${attribute}="${escapeXml(color)}"`
  const opacity = parseInt(match[2] ?? "ff", 16) / 255
  return `${attribute}="#${match[1]}" ${attribute}-opacity="${n(opacity)}"`
}

// MARK: Nodes

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

function drawShape(
  node: CanvasNode,
  definition: CanvasNodeDefinition,
  context: CanvasSvgContext
) {
  const { size, unit, words, look } = context
  const shape = getNodeOutline(definition, node.data, size)?.outline
  if (!shape) return ""
  const text = getTextBox(size, definition.inset)
  const pad = { x: unit(12), y: unit(8) }
  return [
    look
      ? drawLookShape(node, shape, look, context)
      : drawPlainShape(node, shape, context),
    words(readText(node.data[definition.text ?? "text"]), {
      x: text.x + pad.x,
      y: text.y,
      width: Math.max(1, text.width - 2 * pad.x),
      height: text.height,
      font: look?.font,
      align: "center",
      place: "middle",
    }),
  ].join("")
}

function drawPlainShape(
  { color }: CanvasNode,
  shape: CanvasShapeOutline,
  { getColor }: CanvasSvgContext
) {
  const line = `${paint("stroke", getColor(color, "line"))} stroke-width="1.5" stroke-linejoin="round"`
  const detail = shape.detail
    ? `<path d="${shape.detail}" fill="none" ${line} stroke-linecap="round"/>`
    : ""
  return `<path d="${shape.path}" ${paint("fill", getColor(color, "fill"))} ${line}/>${detail}`
}

/** A shape in the canvas's own look: its tint, the lines in it, its edge. */
function drawLookShape(
  { id, data, color }: CanvasNode,
  shape: CanvasShapeOutline,
  look: CanvasLook,
  { getColor }: CanvasSvgContext
) {
  const drawn = look.drawShape(shape, { id, data })
  const ink = `fill="none" ${paint("stroke", getColor(color, color ? "line" : "text"))} stroke-linecap="round" stroke-linejoin="round"`
  return [
    drawn.isTinted &&
      `<path d="${shape.path}" ${paint("fill", color ? getColor(color, "paper") : getColor(color, "fill"))}/>`,
    drawn.hatch &&
      `<path d="${drawn.hatch}" ${ink} stroke-width="${drawn.hatchWidth}" opacity="${HATCH_OPACITY}"/>`,
    `<path d="${drawn.line}" ${ink} stroke-width="${drawn.lineWidth}"${drawn.dashes ? ` stroke-dasharray="${drawn.dashes}"` : ""}/>`,
  ]
    .filter(Boolean)
    .join("")
}

function drawArea(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined,
  { size, colors, getColor, unit, words, box, look }: CanvasSvgContext
) {
  const { width, height } = size
  return [
    box({ x: 0, y: 0, width, height }, { fill: colors.wash }),
    words(readText(node.data[definition?.text ?? "label"]), {
      x: unit(12),
      y: unit(8),
      width: width - unit(24),
      height: unit(18),
      size: "sm",
      font: look?.font,
      weight: 500,
      color: node.color ? getColor(node.color, "text") : colors.muted,
      maxLines: 1,
    }),
  ].join("")
}

function drawNote(
  node: CanvasNode,
  { size, colors, getColor, unit, words, box, look }: CanvasSvgContext
) {
  const { width, height } = size
  const pad = unit(12)
  return [
    box(
      { x: 0, y: 0, width, height },
      {
        fill: getColor(node.color, "paper"),
        stroke: colors.hairline,
      }
    ),
    words(readText(node.data.text), {
      x: pad,
      y: pad,
      width: width - 2 * pad,
      height: height - 2 * pad,
      font: look?.font,
    }),
  ].join("")
}

/** A run's states that a card shows, in the colour that says each. */
const STATUS_COLORS: Partial<
  Record<NonNullable<CanvasNode["status"]>, CanvasSvgColor>
> = {
  running: "info",
  success: "success",
  warning: "warning",
  error: "destructive",
}

/** What any kind looks like without a drawing of its own: icon, name, words. */
function drawCard(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined,
  context: CanvasSvgContext,
  below: number
) {
  const { size, name, colors, getColor, unit, words, box, icon, measure } =
    context
  const { width, height } = size
  const pad = unit(12)
  const tile = unit(28)
  const state = STATUS_COLORS[node.status ?? "idle"]
  const dot = state ? unit(8) : 0
  const glyph = unit(16)
  const picture = icon({
    x: pad + (tile - glyph) / 2,
    y: pad + (tile - glyph) / 2,
    width: glyph,
    height: glyph,
  })
  const start = pad + (picture ? tile + unit(8) : 0)
  const room = Math.max(1, width - start - pad - (dot ? dot + unit(8) : 0))
  const title = { size: "h4", font: "heading", weight: 600 } as const
  const description = getKindDescription(definition, node.data)
  // As many lines about it as fit, which may be none.
  const top = pad + tile + unit(8)
  const bottom = height - (below || pad)
  const lines = Math.min(
    3,
    Math.floor((bottom - top + 1) / measure("x", { size: "sm" }).height)
  )
  const titleTop = pad + (tile - measure("x", title).height) / 2
  const isAlone = !description && height < tile + 2 * pad + unit(8)
  return [
    box(
      { x: 0, y: 0, width, height },
      { fill: colors.surface, stroke: state ? colors[state] : colors.hairline }
    ),
    state &&
      box(
        {
          x: width - pad - dot,
          y: isAlone ? (height - dot) / 2 : pad + (tile - dot) / 2,
          width: dot,
          height: dot,
        },
        { fill: colors[state], radius: dot }
      ),
    picture &&
      box(
        { x: pad, y: pad, width: tile, height: tile },
        {
          fill: node.color ? getColor(node.color, "fill") : colors.wash,
          radius: unit(8),
        }
      ),
    picture,
    words(name, {
      ...title,
      x: start,
      y: isAlone ? 0 : titleTop,
      width: room,
      height: isAlone ? height : tile,
      place: isAlone ? "middle" : "top",
      maxLines: 1,
    }),
    lines > 0 &&
      words(description, {
        x: pad,
        y: top,
        width: width - 2 * pad,
        height: bottom - top,
        size: "sm",
        color: colors.muted,
        maxLines: lines,
      }),
  ].join("")
}

/** A node's size when nothing has measured it: its own, its kind's, its words'. */
function getExpectedSize(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined,
  measure: CanvasSvgContext["measure"] = createPainter({}).measure,
  font?: CanvasSvgFont
): CanvasSize {
  const size = getKindSize(definition, node.data)
  const width = node.measured?.width ?? node.width ?? size.width
  const height = node.measured?.height ?? node.height ?? size.height
  if (width && height) return { width, height }
  const text = readText(node.data[definition?.text ?? "text"])
  if (definition?.outline) {
    const inset = definition.inset
    const wrap = width ? Math.max(24, width - 24) : 216
    const content = measure(text, { width: wrap, font })
    const fitted = getFittedSize(
      { width: content.width + 24, height: content.height + 16 },
      inset
    )
    return {
      width: Math.ceil(width ?? Math.max(LEAST_SHAPE.width, fitted.width)),
      height: Math.ceil(height ?? Math.max(LEAST_SHAPE.height, fitted.height)),
    }
  }
  if (definition?.text && !definition.container) {
    const content = measure(text, {
      width: (width ?? CARD_WIDTH) - 24,
      font,
    })
    return {
      width: Math.ceil(width ?? content.width + 24),
      height: Math.ceil(height ?? content.height + 24),
    }
  }
  const description = getKindDescription(definition, node.data)
  return {
    width: width ?? CARD_WIDTH,
    height:
      height ??
      (description
        ? 60 +
          Math.min(
            3,
            measure(description, { size: "sm", width: 216 }).height / 18
          ) *
            18
        : 52),
  }
}

// MARK: Lines

/** Where a line meets a port nobody has measured: along its side, in order. */
function getPortPoint(
  node: CanvasNode,
  definition: CanvasNodeDefinition | undefined,
  rect: CanvasRect,
  kind: CanvasHandleKind,
  handleId: string | null
) {
  const ports = getKindPorts(definition, node.data)
  const own = ports.filter((port) => port.kind === kind)
  const port = own.find(({ id }) => (id ?? null) === handleId) ?? own[0]
  const side = port?.side ?? (kind === "source" ? "right" : "left")
  const beside = ports.filter((other) => other.side === side)
  const share =
    port && beside.length > 1
      ? (beside.indexOf(port) + 1) / (beside.length + 1)
      : 0.5
  const middle = getSideMiddle(rect, side)
  return side === "left" || side === "right"
    ? { x: middle.x, y: rect.y + rect.height * share, side }
    : { x: rect.x + rect.width * share, y: middle.y, side }
}

function getEdgeColor(edge: CanvasEdge, { colors, getColor, look }: Painter) {
  if (edge.line?.color) return getColor(edge.line.color, "line")
  if (edge.state === "flowing") return colors.info
  if (edge.state === "taken") return colors.success
  return look ? colors.foreground : colors.line
}

function drawMarker(
  marker: CanvasEdgeMarker,
  tip: CanvasEdgeTip,
  id: string,
  color: string,
  { colors, look }: Painter
) {
  return getLookMarker(look, marker, tip, id)
    .map(
      ({ path, fill }) =>
        `<path d="${path}" ${fill === "none" ? 'fill="none"' : paint("fill", fill === "line" ? color : colors.background)}/>`
    )
    .join("")
}

/** Words on a line: a small badge in the middle, plain text by the ends. */
function drawLabel(
  text: string,
  { x, y }: CanvasPosition,
  isBadge: boolean,
  { colors, words, measure, box, theme, look }: Painter
) {
  if (!text) return ""
  const font = look?.font
  const size = measure(text, { size: "sm", font })
  const pad = (isBadge ? 6 : 4) * theme.scale
  const height = isBadge ? 20 * theme.scale : size.height
  const rect = {
    x: x - size.width / 2 - pad,
    y: y - height / 2,
    width: size.width + 2 * pad,
    height,
  }
  return [
    box(rect, {
      radius: theme.radius / 2,
      ...(isBadge
        ? { fill: colors.surface, stroke: colors.hairline }
        : { fill: colors.background }),
    }),
    words(text, {
      ...rect,
      width: rect.width + 4,
      x: rect.x - 2,
      size: "sm",
      font,
      color: colors.muted,
      align: "center",
      place: "middle",
    }),
  ].join("")
}

/** Draws what's visible of a graph; `source` has every node's place and size. */
function writeCanvasSvg(
  source: CanvasFormatSource,
  options: CanvasSvgOptions = {}
): CanvasSvgDrawing {
  const { kit, title, getName, getRect, getHandlePoint } = source
  // As it's on screen: a folded group is one card.
  const { nodes, edges } = createVisibleGraph<CanvasNode, CanvasEdge>()(
    [...source.nodes],
    [...source.edges]
  )
  const { padding = 32, isTransparent = false, css } = options
  const painter = createPainter(options, kit.look)
  const { colors } = painter
  const notes: CanvasFormatNote[] = []
  const shown = nodes.filter((node) => !node.hidden)
  const byId = new Map(shown.map((node) => [node.id, node]))
  const rects = new Map(shown.map((node) => [node.id, getRect(node)]))
  const kindOf = (node: CanvasNode) => kit.nodes.get(node.type ?? "default")
  const areas = shown.filter((node) => isArea(node, kindOf(node)))
  const things = shown.filter((node) => !isArea(node, kindOf(node)))

  // The drawing's own edges, with what lines and words reach past the nodes.
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  const cover = ({
    x,
    y,
    width = 0,
    height = 0,
  }: CanvasPosition & Partial<CanvasSize>) => {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x + width)
    bottom = Math.max(bottom, y + height)
  }
  for (const rect of rects.values()) cover(rect)

  const drawNode = (node: CanvasNode) => {
    const definition = kindOf(node)
    const rect = rects.get(node.id)
    if (!rect || rect.width <= 0 || rect.height <= 0) return ""
    const name = getName(node)
    const { width, height } = rect
    const context = painter.createContext(
      node,
      definition,
      name,
      { width, height },
      edges
    )
    let drawing: string
    if (node.collapsed) drawing = context.card()
    else if (definition?.toSvg)
      drawing = definition.toSvg(node.data, context, node)
    else if (definition?.container)
      drawing = drawArea(node, definition, context)
    else if (definition?.outline) drawing = drawShape(node, definition, context)
    else if (definition?.type === "note") drawing = drawNote(node, context)
    else {
      drawing = context.card()
      if (definition?.component)
        notes.push({
          id: node.id,
          message: `${name} is drawn as a card with its name.`,
        })
    }
    const faded = node.status === "skipped" ? ' opacity="0.5"' : ""
    return `<g transform="translate(${n(rect.x)} ${n(rect.y)})"${faded}>${drawing}</g>`
  }

  const lanes = getEdgeLanes(edges)
  const obstacles = things.flatMap((node) => {
    const rect = rects.get(node.id)
    return rect ? [rect] : []
  })
  const labels: string[] = []
  const drawEdge = (edge: CanvasEdge) => {
    const getAnchor = (
      id: string,
      kind: CanvasHandleKind,
      handleId: string | null
    ) => {
      const node = byId.get(id)
      const rect = rects.get(id)
      if (!node || !rect) return null
      const definition = kindOf(node)
      return getEdgeAnchor(
        definition,
        node.data,
        rect,
        handleId,
        getHandlePoint(id, kind, handleId) ??
          getPortPoint(node, definition, rect, kind, handleId)
      )
    }
    const from = getAnchor(edge.source, "source", edge.sourceHandle ?? null)
    const to = getAnchor(edge.target, "target", edge.targetHandle ?? null)
    if (!from || !to) return ""
    const markers = getEdgeMarkers(edge)
    const drawing = getEdgeDrawing(from, to, {
      type: getEdgeRoute(kit, edge.type),
      waypoints: edge.waypoints,
      startMarker: markers.start,
      endMarker: markers.end,
      lane: lanes.get(edge.id) ?? 0,
      obstacles,
    })
    const color = getEdgeColor(edge, painter)
    const dashes =
      edge.animated || edge.state === "flowing"
        ? "6 4"
        : getEdgeDashes(edge.line)
    const said = getEdgeLabels(edge)
    labels.push(
      drawLabel(said.start, drawing.startLabel, false, painter),
      drawLabel(said.end, drawing.endLabel, false, painter),
      drawLabel(said.middle, drawing.label, true, painter)
    )
    for (const point of [drawing.start, drawing.end, ...drawing.points])
      cover(point)
    if (said.middle) {
      const { width } = painter.measure(said.middle, {
        size: "sm",
        font: kit.look?.font,
      })
      cover({
        x: drawing.label.x - width / 2 - 8,
        y: drawing.label.y - 12,
        width: width + 16,
        height: 24,
      })
    }
    const faded = edge.state === "skipped" ? ' opacity="0.35"' : ""
    return `<g fill="none" ${paint("stroke", color)} stroke-width="${getEdgeWidth(edge.line)}" stroke-linecap="round" stroke-linejoin="round"${faded}><path d="${getLookLine(kit.look, drawing.path, edge.id, Boolean(dashes))}"${dashes ? ` stroke-dasharray="${dashes}"` : ""}/>${drawMarker(markers.start, drawing.start, `${edge.id}-start`, color, painter)}${drawMarker(markers.end, drawing.end, `${edge.id}-end`, color, painter)}</g>`
  }

  const body = [
    ...areas.map(drawNode),
    ...edges.filter(({ hidden }) => !hidden).map(drawEdge),
    ...getPaintOrder(things).map(drawNode),
    ...labels,
  ].join("")
  if (shown.length === 0) cover({ x: 0, y: 0 })

  const images = [...painter.used]
  for (const node of shown) {
    const problem = getImageProblem(node.data.src)
    if (problem) notes.push({ id: node.id, message: problem })
  }
  const x = Math.floor(left - padding)
  const y = Math.floor(top - padding)
  const width = Math.ceil(right + padding) - x
  const height = Math.ceil(bottom + padding) - y
  const page = isTransparent
    ? ""
    : `<rect x="${x}" y="${y}" width="${width}" height="${height}" ${paint("fill", colors.background)}/>`
  const style = css ? `<style>${css.replace(/<\//g, "<\\/")}</style>` : ""
  return {
    content: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" role="img"><title>${escapeXml(title)}</title>${style}${page}${body}</svg>\n`,
    width,
    height,
    notes,
    images,
  }
}

export {
  escapeXml,
  getExpectedSize,
  guessTextWidth,
  HAND_FONT,
  HAND_STACK,
  HATCH_OPACITY,
  SVG_THEMES,
  wrapText,
  writeCanvasSvg,
  type CanvasMeasureText,
  type CanvasSvgDrawing,
  type CanvasSvgOptions,
  type CanvasSvgScheme,
  type CanvasSvgTheme,
}
