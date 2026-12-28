// The automation kit's cards in an exported picture: the canvas's own card
// with the branches, the last run's output and what a step uses added to it.
// The measures are the ones in the kit's CSS, at the default density.

import { type CanvasStepLayout } from "./canvas-automation-model"
import { type CanvasSvgContext } from "./canvas-format"
import { type CanvasNodeDefinition, type CanvasPort } from "./canvas-kit-model"
import { type CanvasData, type CanvasNode } from "./canvas-model"

/** Named ports in a row along the card, under a hairline. */
function drawColumns(
  ports: readonly CanvasPort[],
  top: number,
  { size, unit, words, box, colors }: CanvasSvgContext
) {
  const width = size.width / ports.length
  return [
    box(
      { x: 0, y: top, width: size.width, height: 1 },
      { fill: colors.hairline, radius: 0 }
    ),
    ...ports.flatMap(({ label = "" }, index) => [
      index > 0
        ? box(
            { x: index * width, y: top, width: 1, height: size.height - top },
            { fill: colors.hairline, radius: 0 }
          )
        : "",
      words(label, {
        x: index * width + unit(8),
        y: top,
        width: width - unit(16),
        height: size.height - top,
        size: "sm",
        color: colors.muted,
        align: "center",
        place: "middle",
        maxLines: 1,
      }),
    ]),
  ].join("")
}

/** A step: the card, its branches, and what its last run returned. */
function drawStep(
  { direction, branches, uses }: CanvasStepLayout,
  footer: string,
  formatDuration: (ms: number) => string,
  context: CanvasSvgContext,
  { status, result }: CanvasNode
) {
  const { size, unit, words, measure, box, colors } = context
  const { width, height } = size
  const pad = unit(12)
  const line = unit(18)
  const isAcross = direction === "right"
  const columns = isAcross ? uses : branches
  const columnsTop = height - unit(30)
  const bottom = columns.length > 0 ? columnsTop - unit(8) : height - pad
  const rows = isAcross ? branches : []
  const row = unit(26)
  const rowsTop =
    bottom -
    line -
    unit(8) -
    (rows.length > 0 ? rows.length * row + unit(4) + 1 : 0)
  const drawing = [
    context.card({ below: height - rowsTop }),
    columns.length > 0 ? drawColumns(columns, columnsTop, context) : "",
  ]
  const { output, durationMs } = result ?? {}
  const time = durationMs === undefined ? "" : formatDuration(durationMs)
  const room = time ? measure(time, { size: "sm" }).width + unit(6) : 0
  const hasRun = output !== undefined || time !== ""
  const place = {
    y: bottom - line,
    height: line,
    size: "sm",
    maxLines: 1,
  } as const
  drawing.push(
    words(hasRun ? (output ?? "") : footer, {
      ...place,
      x: pad,
      width: width - 2 * pad - room,
      color: !hasRun
        ? colors.muted
        : status === "error"
          ? colors.destructive
          : colors.foreground,
    }),
    words(time, {
      ...place,
      x: pad,
      width: width - 2 * pad,
      color: colors.muted,
      align: "end",
    })
  )

  if (rows.length > 0)
    drawing.push(
      box(
        { x: 0, y: rowsTop, width, height: 1 },
        { fill: colors.hairline, radius: 0 }
      ),
      ...rows.map(({ label = "" }, index) =>
        words(label, {
          x: pad,
          y: rowsTop + 1 + unit(4) + index * row,
          width: width - 2 * pad,
          height: row,
          size: "sm",
          color: colors.muted,
          align: "end",
          place: "middle",
          maxLines: 1,
        })
      )
    )
  return drawing.join("")
}

/** Something a step uses, as a pill. */
function drawResource(context: CanvasSvgContext, { color }: CanvasNode) {
  const { size, name, unit, words, box, icon, colors, getColor } = context
  const { width, height } = size
  const tile = unit(28)
  const glyph = unit(16)
  const pad = unit(8)
  const inset = pad + (tile - glyph) / 2
  const picture = icon({ x: inset, y: inset, width: glyph, height: glyph })
  const start = pad + (picture ? tile + unit(8) : unit(4))
  return [
    box(
      { x: 0, y: 0, width, height },
      { fill: colors.surface, stroke: colors.hairline, radius: height / 2 }
    ),
    picture &&
      box(
        { x: pad, y: pad, width: tile, height: tile },
        {
          fill: color ? getColor(color, "fill") : colors.wash,
          radius: tile / 2,
        }
      ),
    picture,
    words(name, {
      x: start,
      y: 0,
      width: width - start - unit(16),
      height,
      font: "heading",
      weight: 600,
      place: "middle",
      maxLines: 1,
    }),
  ].join("")
}

/** How a kind of step is drawn: a pill beside the flow, a card in it. */
function createStepDrawing({
  label,
  isResource,
  getLayout,
  formatDuration,
}: {
  label: string
  isResource: boolean
  getLayout: (data: CanvasData) => CanvasStepLayout
  formatDuration: (ms: number) => string
}): NonNullable<CanvasNodeDefinition["toSvg"]> {
  return (data, context, node) =>
    isResource
      ? drawResource(context, node)
      : drawStep(
          getLayout(data),
          typeof data.app === "string" && data.app ? data.app : label,
          formatDuration,
          context,
          node
        )
}

export { createStepDrawing }
