// The diagram kit's own drawings in an exported picture, for the kinds its
// components draw by hand. The measures here are the ones in the kit's CSS,
// at the default density.

import { type ReactNode } from "react"

import { type CanvasSvgTextSize, type CanvasSvgWords } from "./canvas-format"
import { type CanvasNodeDefinition } from "./canvas-kit-model"
import { type CanvasData } from "./canvas-model"

type CanvasSvgDraw = NonNullable<CanvasNodeDefinition["toSvg"]>

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

const TEXT_STYLES: Record<
  string,
  Pick<CanvasSvgWords, "font" | "weight"> & { size: CanvasSvgTextSize }
> = {
  sm: { size: "sm" },
  md: { size: "base" },
  lg: { size: "h3", font: "heading", weight: 600 },
  xl: { size: "h1", font: "heading", weight: 600 },
}

/** Words with nothing round them. */
const drawText: CanvasSvgDraw = (data, context, { color }) => {
  const { size, unit, words, colors, getColor, look, measure } = context
  const own = TEXT_STYLES[readText(data.size)] ?? { size: "base" }
  const style = { ...own, font: look?.font ?? own.font }
  const pad = unit(4)
  // One line on the canvas is one here, however wide it's guessed to be.
  const isLine = size.height - 2 * pad < 1.5 * measure("x", style).height
  return words(readText(data.text), {
    ...style,
    x: pad,
    y: pad,
    width: isLine ? Infinity : size.width - 2 * pad,
    height: size.height - 2 * pad,
    color: color
      ? getColor(color, "text")
      : style.size === "sm"
        ? colors.muted
        : colors.foreground,
  })
}

/** A wash with the lane's name in a band at its start. */
const drawLane: CanvasSvgDraw = (data, context, { color }) => {
  const { size, unit, words, box, colors, getColor } = context
  const { width, height } = size
  const band = unit(126)
  const radius = unit(12)
  return [
    box({ x: 0, y: 0, width, height }, { fill: colors.wash }),
    `<path d="M${radius} 0H${band}V${height}H${radius}Q0 ${height} 0 ${height - radius}V${radius}Q0 0 ${radius} 0Z" fill="${color ? getColor(color, "fill") : colors.foreground}"${color ? "" : ' fill-opacity="0.05"'}/>`,
    words(readText(data.label), {
      x: unit(12),
      y: 0,
      width: band - unit(24),
      height,
      weight: 500,
      align: "center",
      place: "middle",
      color: color ? getColor(color, "text") : colors.foreground,
    }),
  ].join("")
}

type TableRow = { name: string; type?: string; key?: string }

/** A title, a hairline, then a field per row with its key and type. */
function createTableDrawing(
  getRows: (data: CanvasData) => readonly TableRow[],
  icons: { primary: ReactNode; foreign: ReactNode },
  unnamed: string
): CanvasSvgDraw {
  return (data, context, { color }) => {
    const { size, unit, words, measure, box, icon, colors, getColor } = context
    const { width, height } = size
    const top = unit(40)
    const tall = unit(28)
    const glyph = unit(12)
    const rows = getRows(data).map((row, index) => {
      const y = top + 1 + unit(4) + index * tall
      const type = row.type ?? ""
      const room = type ? measure(type, { size: "xs", font: "mono" }).width : 0
      const start = unit(4 + 8 + 14 + 8)
      const end = width - unit(12)
      const picture =
        row.key === "primary"
          ? icons.primary
          : row.key === "foreign" || row.key === "unique"
            ? icons.foreign
            : null
      return [
        picture &&
          icon(
            {
              x: unit(12),
              y: y + (tall - glyph) / 2,
              width: glyph,
              height: glyph,
            },
            {
              icon: picture,
              color: row.key === "primary" ? colors.warning : colors.muted,
            }
          ),
        words(row.name || unnamed, {
          x: start,
          y,
          width: Math.max(1, end - start - (room ? room + unit(8) : 0)),
          height: tall,
          size: "sm",
          weight: row.name ? 500 : 400,
          color: row.name ? colors.foreground : colors.muted,
          place: "middle",
          maxLines: 1,
        }),
        type &&
          words(type, {
            x: end - room - 1,
            y,
            width: room + 1,
            height: tall,
            size: "xs",
            font: "mono",
            color: colors.muted,
            align: "end",
            place: "middle",
            maxLines: 1,
          }),
      ].join("")
    })
    return [
      box(
        { x: 0, y: 0, width, height },
        { fill: colors.surface, stroke: colors.hairline }
      ),
      words(readText(data.title), {
        x: unit(12),
        y: 0,
        width: width - unit(24),
        height: top,
        size: "h4",
        font: "heading",
        weight: 600,
        color: color ? getColor(color, "text") : colors.foreground,
        place: "middle",
        maxLines: 1,
      }),
      box(
        { x: 0, y: top, width, height: 1 },
        { fill: colors.hairline, radius: 0 }
      ),
      ...rows,
    ].join("")
  }
}

/** A tint of its branch's colour; the idea in the middle is filled. */
const drawTopic: CanvasSvgDraw = (data, context, { color }) => {
  const { size, unit, words, box, colors, getColor, isJoined } = context
  const isRoot = !isJoined("target")
  const pad = unit(isRoot ? 16 : 12)
  const { width, height } = size
  return [
    box(
      { x: 0, y: 0, width, height },
      {
        fill: isRoot
          ? colors.primary
          : color
            ? getColor(color, "fill")
            : colors.wash,
        radius: 12,
      }
    ),
    words(readText(data.text), {
      x: pad,
      y: 0,
      width: width - 2 * pad,
      height,
      align: "center",
      place: "middle",
      ...(isRoot
        ? { size: "h4", font: "heading", weight: 600, color: colors.onPrimary }
        : {}),
    }),
  ].join("")
}

/** Its picture on a tile, with its name under it. */
function createIconDrawing(tile: number): CanvasSvgDraw {
  return (data, context, { color }) => {
    const { size, unit, words, box, icon, colors, getColor } = context
    const x = (size.width - tile) / 2
    const pad = (tile - 24) / 2
    return [
      box(
        { x, y: 0, width: tile, height: tile },
        {
          fill: color ? getColor(color, "fill") : colors.surface,
          stroke: colors.hairline,
        }
      ),
      icon({ x: x + pad, y: pad, width: 24, height: 24 }),
      words(readText(data.label), {
        x: 0,
        y: tile + unit(6),
        width: size.width,
        height: size.height - tile - unit(6),
        size: "sm",
        weight: 500,
        align: "center",
      }),
    ].join("")
  }
}

export {
  createIconDrawing,
  createTableDrawing,
  drawLane,
  drawText,
  drawTopic,
  type CanvasSvgDraw,
}
