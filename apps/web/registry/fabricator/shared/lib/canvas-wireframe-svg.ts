// A screen in an exported picture: its device's body and what it holds, laid
// out in the same order and close to the same sizes as the real components.
// An SVG can't hold those, so each element has a plain drawing of its own.

import { type ReactNode } from "react"

import { type CanvasSvgContext, type CanvasSvgWords } from "./canvas-format"
import { type CanvasData, type CanvasRect } from "./canvas-model"
import {
  type CanvasElementDefinition,
  readCells,
  readChoice,
  readLines,
  readString,
  readTabs,
  type WireframeIcon,
} from "./canvas-wireframe-elements"
import { type CanvasElement, readElements } from "./canvas-wireframe-tree"
import {
  type DeviceVariant,
  getHandheldGeometry,
  isHandheldVariant,
} from "./device-model"

type ElementArtist = CanvasSvgContext & {
  kinds: ReadonlyMap<string, CanvasElementDefinition>
  glyphs: Record<WireframeIcon, ReactNode>
}

/** Something to draw, at the height a width gives it. */
type Drawing = {
  height: number
  /** Takes the room the others leave, as a spacer does. */
  isFree?: boolean
  draw: (rect: CanvasRect) => string
}

const GAPS = { sm: 8, md: 16, lg: 24 }
const RATIOS = { wide: 9 / 16, square: 1, tall: 4 / 3 }
const BOXES = { sm: 80, md: 160, lg: 256 }
const BUTTONS = { sm: 32, md: 36, lg: 40 }
const HEADINGS = { sm: "h4", md: "h3", lg: "h1" } as const
const SIZES = ["sm", "md", "lg"] as const

const readSize = (value: unknown, fallback: "md" | "lg" = "md") =>
  readChoice(value, SIZES, fallback)

/** Words on one line, in the middle of the height they're given. */
function drawLine(
  { words }: ElementArtist,
  text: string,
  rect: CanvasRect,
  options: Partial<CanvasSvgWords> = {}
) {
  return text && rect.width > 1
    ? words(text, { ...rect, place: "middle", maxLines: 1, ...options })
    : ""
}

/** One under the other, the free ones sharing what's left of `height`. */
function stackDrawings(
  drawings: readonly Drawing[],
  { x, y, width }: Omit<CanvasRect, "height">,
  gap: number,
  height?: number
) {
  const tall =
    drawings.reduce((sum, drawing) => sum + drawing.height, 0) +
    gap * Math.max(0, drawings.length - 1)
  const free = drawings.filter(({ isFree }) => isFree).length
  const more = free > 0 ? Math.max(0, (height ?? tall) - tall) / free : 0
  let top = y
  const parts = drawings.map((drawing) => {
    const own = drawing.height + (drawing.isFree ? more : 0)
    const part = drawing.draw({ x, y: top, width, height: own })
    top += own + gap
    return part
  })
  return { height: tall, svg: parts.join("") }
}

/** A label over the frame of a control, with what the control says. */
function drawField(
  artist: ElementArtist,
  label: string,
  value: string,
  height: number,
  end = ""
): Drawing {
  const { unit, box, colors } = artist
  const top = label ? unit(26) : 0
  return {
    height: top + height,
    draw: ({ x, y, width }) =>
      [
        drawLine(
          artist,
          label,
          { x, y, width, height: unit(18) },
          { weight: 500 }
        ),
        box(
          { x, y: y + top, width, height },
          { fill: "none", stroke: colors.hairline, radius: unit(8) }
        ),
        drawLine(
          artist,
          value,
          {
            x: x + unit(10),
            y: y + top,
            width: width - unit(20),
            height: Math.min(height, unit(36)),
          },
          { color: colors.muted }
        ),
        drawLine(
          artist,
          end,
          { x, y: y + top, width: width - unit(10), height },
          { align: "end", color: colors.muted }
        ),
      ].join(""),
  }
}

/** What each element looks like, given its data, what it holds and a width. */
const DRAWINGS: Record<
  string,
  (
    data: CanvasData,
    artist: ElementArtist,
    width: number,
    children: readonly CanvasElement[]
  ) => Drawing
> = {
  stack: ({ gap }, artist, width, children) => {
    const space = artist.unit(GAPS[readSize(gap)])
    const inside = children.map((child) => getDrawing(child, artist, width))
    return {
      height: stackDrawings(inside, { x: 0, y: 0, width }, space).height,
      draw: (rect) => stackDrawings(inside, rect, space).svg,
    }
  },
  row: ({ gap }, artist, width, children) => {
    const space = artist.unit(GAPS[readSize(gap)])
    const each =
      (width - space * Math.max(0, children.length - 1)) /
      Math.max(1, children.length)
    const inside = children.map((child) => getDrawing(child, artist, each))
    const height = Math.max(0, ...inside.map((drawing) => drawing.height))
    return {
      height,
      draw: ({ x, y }) =>
        inside
          .map((drawing, index) =>
            drawing.draw({
              x: x + index * (each + space),
              y: y + (height - drawing.height) / 2,
              width: each,
              height: drawing.height,
            })
          )
          .join(""),
    }
  },
  card: ({ title, description }, artist, width, children) => {
    const { unit, box, colors } = artist
    const pad = unit(16)
    const head = [readString(title), readString(description)].filter(Boolean)
    const top = head.length * unit(22)
    const inside = children.map((child) =>
      getDrawing(child, artist, width - 2 * pad)
    )
    const held = stackDrawings(inside, { x: 0, y: 0, width }, unit(12)).height
    const between = top > 0 && inside.length > 0 ? unit(12) : 0
    return {
      height: 2 * pad + top + between + held,
      draw: ({ x, y, height }) =>
        [
          box(
            { x, y, width, height },
            { fill: colors.surface, stroke: colors.hairline }
          ),
          ...head.map((text, index) =>
            drawLine(
              artist,
              text,
              {
                x: x + pad,
                y: y + pad + index * unit(22),
                width: width - 2 * pad,
                height: unit(20),
              },
              text === title ? { weight: 600 } : { color: colors.muted }
            )
          ),
          stackDrawings(
            inside,
            { x: x + pad, y: y + pad + top + between, width: width - 2 * pad },
            unit(12)
          ).svg,
        ].join(""),
    }
  },
  separator: (_, { box, colors }) => ({
    height: 1,
    draw: (rect) => box(rect, { fill: colors.hairline, radius: 0 }),
  }),
  spacer: (_, { unit }) => ({ height: unit(8), isFree: true, draw: () => "" }),
  heading: ({ text, size }, artist, width) => {
    const style = {
      size: HEADINGS[readSize(size, "lg")],
      font: "heading",
      weight: 600,
    } as const
    const { height } = artist.measure(readString(text), { ...style, width })
    return {
      height,
      draw: (rect) => artist.words(readString(text), { ...rect, ...style }),
    }
  },
  text: ({ text, isMuted }, { measure, words, colors }, width) => ({
    height: measure(readString(text), { width }).height,
    draw: (rect) =>
      words(readString(text), {
        ...rect,
        color: isMuted === true ? colors.muted : colors.foreground,
      }),
  }),
  item: ({ icon, title, detail, value }, artist) => {
    const { unit, box, colors, measure } = artist
    const glyph = getGlyph(artist, icon)
    const about = readString(detail)
    const amount = readString(value)
    return {
      height: unit(about ? 62 : 44),
      draw: ({ x, y, width, height }) => {
        const start = x + unit(glyph ? 38 : 12)
        const end = amount ? measure(amount, { weight: 500 }).width : 0
        const room = x + width - unit(12) - start - (end ? end + unit(8) : 0)
        const line = unit(20)
        return [
          box(
            { x, y, width, height },
            { fill: "none", stroke: colors.hairline, radius: unit(8) }
          ),
          glyph &&
            artist.icon(
              {
                x: x + unit(12),
                y: y + unit(13),
                width: unit(16),
                height: unit(16),
              },
              { icon: glyph, color: colors.foreground }
            ),
          drawLine(
            artist,
            readString(title),
            { x: start, y: y + unit(11), width: room, height: line },
            { weight: 500 }
          ),
          drawLine(
            artist,
            about,
            { x: start, y: y + unit(31), width: room, height: line },
            { color: colors.muted }
          ),
          drawLine(
            artist,
            amount,
            { x, y, width: width - unit(12), height },
            { weight: 500, align: "end" }
          ),
        ].join("")
      },
    }
  },
  total: ({ text, value }, artist) => ({
    height: artist.unit(20),
    draw: (rect) =>
      drawLine(artist, readString(text), rect, { weight: 500 }) +
      drawLine(artist, readString(value), rect, { weight: 500, align: "end" }),
  }),
  person: ({ title, detail }, artist) => {
    const { unit, colors } = artist
    return {
      height: unit(40),
      draw: ({ x, y, width }) => {
        const start = x + unit(48)
        const room = { x: start, width: width - unit(48), height: unit(20) }
        return [
          `<circle cx="${x + unit(18)}" cy="${y + unit(20)}" r="${unit(18)}" fill="${colors.wash}"/>`,
          drawLine(artist, readString(title), { ...room, y }, { weight: 500 }),
          drawLine(
            artist,
            readString(detail),
            { ...room, y: y + unit(20) },
            { size: "sm", color: colors.muted }
          ),
        ].join("")
      },
    }
  },
  badge: ({ text, tone }, artist) => {
    const { unit, measure } = artist
    const words = readString(text)
    return {
      height: unit(22),
      draw: ({ x, y, height }) => {
        const width = measure(words, { size: "sm", weight: 500 }).width
        const box = { x, y, width: width + unit(16), height }
        return (
          drawTone(artist, box, tone, unit(6)) +
          drawLine(artist, words, box, {
            size: "sm",
            weight: 500,
            align: "center",
            color: getToneColor(artist, tone),
          })
        )
      },
    }
  },
  image: ({ src, shape }, artist, width) => {
    const { unit, box, colors, image, icon, glyphs } = artist
    const ratio = RATIOS[readChoice(shape, ["wide", "square", "tall"], "wide")]
    const glyph = unit(20)
    return {
      height: width * ratio,
      draw: (rect) =>
        readString(src)
          ? image(readString(src), rect, unit(12))
          : box(rect, { fill: colors.wash, radius: unit(12) }) +
            icon(
              {
                x: rect.x + (rect.width - glyph) / 2,
                y: rect.y + (rect.height - glyph) / 2,
                width: glyph,
                height: glyph,
              },
              { icon: glyphs.image, color: colors.muted }
            ),
    }
  },
  alert: ({ title, description, tone }, artist) => {
    const { unit, colors } = artist
    const about = readString(description)
    return {
      height: unit(about ? 64 : 44),
      draw: (rect) => {
        const inside = {
          x: rect.x + unit(14),
          width: rect.width - unit(28),
          height: unit(20),
        }
        return [
          drawTone(artist, rect, tone, unit(12)),
          drawLine(
            artist,
            readString(title),
            { ...inside, y: rect.y + unit(12) },
            { weight: 600, color: getToneColor(artist, tone) }
          ),
          drawLine(
            artist,
            about,
            { ...inside, y: rect.y + unit(32) },
            { color: colors.muted }
          ),
        ].join("")
      },
    }
  },
  table: ({ columns, rows }, artist) => {
    const { unit, colors, box } = artist
    const heads = readCells(readString(columns))
    const lines = [heads, ...readLines(rows).map(readCells)]
    const tall = unit(38)
    return {
      height: lines.length * tall,
      draw: ({ x, y, width }) =>
        lines
          .map((cells, row) => {
            const top = y + row * tall
            const each = width / heads.length
            return (
              (row % 2 === 1
                ? box(
                    { x, y: top, width, height: tall },
                    { fill: colors.wash, radius: unit(8) }
                  )
                : "") +
              heads
                .map((_, index) =>
                  drawLine(
                    artist,
                    cells[index] ?? "",
                    {
                      x: x + index * each + unit(8),
                      y: top,
                      width: each - unit(16),
                      height: tall,
                    },
                    {
                      weight: row === 0 ? 500 : 400,
                      color: row === 0 ? colors.foreground : colors.muted,
                      align:
                        index > 0 && index === heads.length - 1
                          ? "end"
                          : "start",
                    }
                  )
                )
                .join("")
            )
          })
          .join(""),
    }
  },
  progress: ({ text, value }, artist) => {
    const { unit, colors, box } = artist
    const share = Math.min(100, Math.max(0, Number(value) || 0))
    return {
      height: unit(32),
      draw: ({ x, y, width }) => {
        const line = { x, y, width, height: unit(20) }
        const track = { x, y: y + unit(28), width, height: unit(4) }
        return [
          drawLine(artist, readString(text), line, { weight: 500 }),
          drawLine(artist, `${share}%`, line, {
            align: "end",
            color: colors.muted,
          }),
          box(track, { fill: colors.wash, radius: unit(2) }),
          share > 0
            ? box(
                { ...track, width: (width * share) / 100 },
                { fill: colors.primary, radius: unit(2) }
              )
            : "",
        ].join("")
      },
    }
  },
  placeholder: ({ text, size }, artist) => ({
    height: artist.unit(BOXES[readSize(size)]),
    draw: (rect) => drawPlace(artist, readString(text), rect),
  }),
  button: ({ text, look, size, icon }, artist) => {
    const { unit, colors, box, measure } = artist
    const glyph = getGlyph(artist, icon)
    const words = readString(text)
    const isFilled = !look || look === "default"
    const color = isFilled
      ? colors.onPrimary
      : look === "destructive"
        ? colors.destructive
        : look === "ghost"
          ? colors.muted
          : colors.foreground
    return {
      height: unit(BUTTONS[readSize(size, "lg")]),
      draw: (rect) => {
        const width = measure(words, { weight: 500 }).width
        const own = unit(16)
        return [
          look === "ghost"
            ? ""
            : box(rect, {
                fill: isFilled
                  ? colors.primary
                  : look === "outline"
                    ? "none"
                    : colors.wash,
                ...(look === "outline" ? { stroke: colors.hairline } : {}),
                radius: unit(8),
              }),
          drawLine(
            artist,
            words,
            { ...rect, x: rect.x + (glyph ? own * 0.75 : 0) },
            { align: "center", weight: 500, color }
          ),
          glyph &&
            artist.icon(
              {
                x: rect.x + (rect.width - width) / 2 - own * 0.75,
                y: rect.y + (rect.height - own) / 2,
                width: own,
                height: own,
              },
              { icon: glyph, color }
            ),
        ].join("")
      },
    }
  },
  input: ({ text, placeholder, kind }, artist) =>
    drawField(
      artist,
      readString(text),
      readString(placeholder),
      artist.unit(kind === "multiline" ? 72 : 36)
    ),
  select: ({ text, options }, artist) =>
    drawField(
      artist,
      readString(text),
      readLines(options)[0] ?? "",
      artist.unit(36),
      "⌄"
    ),
  checkbox: ({ text, isOn }, artist) => {
    const { unit, box, colors } = artist
    return {
      height: unit(20),
      draw: ({ x, y, width, height }) => {
        const size = unit(16)
        const top = y + (height - size) / 2
        return [
          box(
            { x, y: top, width: size, height: size },
            isOn === true
              ? { fill: colors.primary, radius: unit(4) }
              : { fill: "none", stroke: colors.line, radius: unit(4) }
          ),
          isOn === true
            ? `<path d="M${x + unit(4)} ${top + unit(8)}l${unit(3)} ${unit(3)}l${unit(5)} -${unit(6)}" fill="none" stroke="${colors.onPrimary}" stroke-width="${unit(1.5)}"/>`
            : "",
          drawLine(artist, readString(text), {
            x: x + unit(24),
            y,
            width: width - unit(24),
            height,
          }),
        ].join("")
      },
    }
  },
  switch: ({ text, description, isOn }, artist) => {
    const { unit, box, colors } = artist
    const about = readString(description)
    return {
      height: unit(about ? 42 : 20),
      draw: ({ x, y, width }) => {
        const track = {
          x: x + width - unit(32),
          y: y + unit(1),
          width: unit(32),
          height: unit(18),
        }
        const knob = isOn === true ? unit(23) : unit(9)
        const line = { x, width: width - unit(44), height: unit(20) }
        return [
          drawLine(artist, readString(text), { ...line, y }, { weight: 500 }),
          drawLine(
            artist,
            about,
            { ...line, y: y + unit(22) },
            { color: colors.muted }
          ),
          box(track, {
            fill: isOn === true ? colors.primary : colors.line,
            radius: unit(9),
          }),
          `<circle cx="${track.x + knob}" cy="${track.y + unit(9)}" r="${unit(7)}" fill="${colors.background}"/>`,
        ].join("")
      },
    }
  },
  tabs: ({ items }, artist) => {
    const { unit, box, colors } = artist
    const tabs = readTabs(items)
    return {
      height: unit(36),
      draw: (rect) => {
        const pad = unit(3)
        const each = (rect.width - 2 * pad) / Math.max(1, tabs.length)
        return [
          box(rect, { fill: colors.wash, radius: unit(10) }),
          ...tabs.map(({ label }, index) => {
            const tab = {
              x: rect.x + pad + index * each,
              y: rect.y + pad,
              width: each,
              height: rect.height - 2 * pad,
            }
            return (
              (index === 0
                ? box(tab, { fill: colors.surface, radius: unit(7) })
                : "") +
              drawLine(artist, label, tab, {
                align: "center",
                weight: 500,
                color: index === 0 ? colors.foreground : colors.muted,
              })
            )
          }),
        ].join("")
      },
    }
  },
  "top-bar": ({ title, hasBack, action }, artist) => {
    const { unit, glyphs, colors } = artist
    const size = unit(18)
    const glyph = getGlyph(artist, action)
    return {
      height: unit(48),
      draw: ({ x, y, width, height }) => {
        const top = y + (height - size) / 2
        const icon = (at: number, drawn: ReactNode) =>
          artist.icon(
            { x: at, y: top, width: size, height: size },
            { icon: drawn, color: colors.foreground }
          )
        const start = x + unit(hasBack === true ? 52 : 16)
        return [
          hasBack === true ? icon(x + unit(17), glyphs["arrow-left"]) : "",
          drawLine(
            artist,
            readString(title),
            { x: start, y, width: x + width - unit(52) - start, height },
            { size: "h4", font: "heading", weight: 600 }
          ),
          glyph ? icon(x + width - unit(17) - size, glyph) : "",
        ].join("")
      },
    }
  },
  "bottom-nav": ({ items, selected }, artist) => {
    const { unit, box, colors, measure, glyphs } = artist
    const size = unit(18)
    const tabs = readTabs(items).map((tab) => ({
      ...tab,
      isOn: tab.id === selected,
      width:
        tab.id === selected
          ? unit(42) + measure(tab.label, { weight: 500 }).width
          : unit(42),
    }))
    const wide = tabs.reduce((sum, tab) => sum + tab.width, 0) + unit(8)
    return {
      height: unit(56),
      draw: ({ x, y, width }) => {
        const bar = {
          x: x + (width - wide) / 2,
          y,
          width: wide,
          height: unit(48),
        }
        let at = bar.x + unit(4)
        return [
          box(bar, {
            fill: colors.surface,
            stroke: colors.hairline,
            radius: unit(16),
          }),
          ...tabs.map(({ label, icon, isOn, width: own }) => {
            const tab = {
              x: at,
              y: y + unit(4),
              width: own,
              height: unit(40),
            }
            at += own
            return [
              isOn ? box(tab, { fill: colors.wash, radius: unit(12) }) : "",
              artist.icon(
                {
                  x: tab.x + unit(12),
                  y: tab.y + unit(11),
                  width: size,
                  height: size,
                },
                {
                  icon: getGlyph(artist, icon) || glyphs.star,
                  color: isOn ? colors.foreground : colors.muted,
                }
              ),
              isOn
                ? drawLine(
                    artist,
                    label,
                    {
                      ...tab,
                      x: tab.x + unit(36),
                      width: own - unit(40),
                    },
                    { weight: 500 }
                  )
                : "",
            ].join("")
          }),
        ].join("")
      },
    }
  },
}

function getGlyph({ glyphs }: ElementArtist, name: unknown): ReactNode {
  return Object.entries(glyphs).find(([glyph]) => glyph === name)?.[1] ?? ""
}

function getToneColor({ colors }: ElementArtist, tone: unknown) {
  const name = readChoice(
    tone,
    ["info", "success", "warning", "destructive", "default"],
    "default"
  )
  return name === "default" ? colors.foreground : colors[name]
}

/** A tint of a tone behind what says it. */
function drawTone(
  artist: ElementArtist,
  { x, y, width, height }: CanvasRect,
  tone: unknown,
  radius: number
) {
  const color = getToneColor(artist, tone)
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${color}" fill-opacity="0.1"/>`
}

/** A dashed box that says what goes there. */
function drawPlace(artist: ElementArtist, text: string, rect: CanvasRect) {
  const { x, y, width, height } = rect
  const { unit, colors } = artist
  return (
    `<rect x="${x + 0.5}" y="${y + 0.5}" width="${width - 1}" height="${height - 1}" rx="${unit(12)}" fill="none" stroke="${colors.line}" stroke-dasharray="4 4"/>` +
    drawLine(artist, text, rect, {
      align: "center",
      size: "sm",
      color: colors.muted,
    })
  )
}

function getDrawing(
  element: CanvasElement,
  artist: ElementArtist,
  width: number
): Drawing {
  const definition = artist.kinds.get(element.type)
  const data = { ...definition?.data, ...element.data }
  // An app's own component can't be drawn here: a box says what it is.
  const draw = definition?.component ? undefined : DRAWINGS[element.type]
  return (
    draw?.(data, artist, width, element.children ?? []) ?? {
      height: artist.unit(BOXES.sm),
      draw: (rect) =>
        drawPlace(artist, definition?.label ?? element.type, rect),
    }
  )
}

/** The device's body and the area of its screen. */
function drawDevice(device: DeviceVariant, context: CanvasSvgContext) {
  const { size, box, colors, unit, words } = context
  const { width, height } = size
  if (isHandheldVariant(device)) {
    const body = getHandheldGeometry(device, width)
    const { bezel, camera, statusBar, homeIndicator } = body
    const { insetTop, insetBottom } = body
    const inner = {
      x: bezel,
      y: bezel,
      width: width - 2 * bezel,
      height: height - 2 * bezel,
    }
    const mark = {
      width: homeIndicator.width,
      height: homeIndicator.height,
      x: (width - homeIndicator.width) / 2,
      y: height - bezel - homeIndicator.bottom - homeIndicator.height,
    }
    return {
      svg: [
        box(
          { x: 0, y: 0, width, height },
          { fill: "#101012", stroke: colors.hairline, radius: body.radius }
        ),
        box(inner, { fill: colors.background, radius: body.screenRadius }),
        // The clock is centred beside an island, and at the start without one.
        words("9:41", {
          x: bezel + (statusBar.gap > 0 ? 0 : statusBar.inset),
          y: bezel,
          width: (inner.width - statusBar.gap) / 2,
          height: statusBar.height,
          size: statusBar.gap > 0 ? "base" : "sm",
          weight: 600,
          align: statusBar.gap > 0 ? "center" : "start",
          place: "middle",
        }),
        box(
          {
            x: (width - camera.width) / 2,
            y: camera.top,
            width: camera.width,
            height: camera.height,
          },
          { fill: "#000", radius: camera.height / 2 }
        ),
        box(mark, {
          fill: colors.foreground,
          radius: homeIndicator.height / 2,
        }),
      ].join(""),
      page: {
        x: inner.x,
        y: inner.y + insetTop,
        width: inner.width,
        height: inner.height - insetTop - insetBottom,
      },
    }
  }
  const bar = unit(device === "chrome" ? 84 : device === "safari" ? 52 : 36)
  return {
    svg: [
      box(
        { x: 0, y: 0, width, height },
        { fill: colors.background, stroke: colors.hairline, radius: unit(10) }
      ),
      `<path d="M0 ${bar}H${width}" stroke="${colors.hairline}"/>`,
      ...["#ff5f57", "#febc2e", "#28c840"].map(
        (color, index) =>
          `<circle cx="${unit(26 + index * 20)}" cy="${unit(device === "chrome" ? 21 : bar / 2)}" r="${unit(6)}" fill="${color}"/>`
      ),
    ].join(""),
    page: { x: 0, y: bar, width, height: height - bar },
  }
}

/** Drawings of screens, for the kit's elements and icons. */
function createScreenDrawing(
  kinds: ElementArtist["kinds"],
  glyphs: ElementArtist["glyphs"],
  readDevice: (value: unknown) => DeviceVariant
) {
  return (data: CanvasData, context: CanvasSvgContext): string => {
    const artist: ElementArtist = { ...context, kinds, glyphs }
    const { unit } = context
    const device = readDevice(data.device)
    const { svg, page } = drawDevice(device, context)
    const isHandheld = isHandheldVariant(device)
    const elements = readElements(data.content)
    const getPinned = (side: "top" | "bottom") =>
      elements
        .filter(({ type }) => kinds.get(type)?.pinned === side)
        .map((element) => getDrawing(element, artist, page.width))
    const top = stackDrawings(getPinned("top"), page, 0)
    const bars = getPinned("bottom")
    const foot = bars.reduce((sum, { height }) => sum + height, 0)
    const pad = unit(isHandheld ? 16 : 32)
    const width = Math.min(page.width, isHandheld ? page.width : 1024) - 2 * pad
    const body = stackDrawings(
      elements
        .filter(({ type }) => !kinds.get(type)?.pinned)
        .map((element) => getDrawing(element, artist, width)),
      {
        x: page.x + (page.width - width) / 2,
        y: page.y + top.height + pad,
        width,
      },
      unit(isHandheld ? 16 : 24),
      page.height - top.height - foot - 2 * pad
    )
    const bottom = stackDrawings(
      bars,
      { ...page, y: page.y + page.height - foot },
      0
    )
    // What's past the end of the device isn't on its screen.
    const { x, y, width: wide, height } = page
    return [
      drawLine(
        artist,
        context.name,
        { x: 0, y: -unit(28), width: context.size.width, height: unit(24) },
        { size: "sm", color: context.colors.muted }
      ),
      svg,
      `<svg x="${x}" y="${y}" width="${wide}" height="${height}" viewBox="${x} ${y} ${wide} ${height}">`,
      top.svg,
      body.svg,
      bottom.svg,
      "</svg>",
    ].join("")
  }
}

export { createScreenDrawing }
