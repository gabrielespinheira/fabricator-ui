"use client"

// The whole file in miniature beside the code, drawn on a canvas from the
// engine's lines and colours, for the part of it that fits.

import * as React from "react"
import { cn } from "cn"

import {
  getCodeColumns,
  getMinimapLayout,
  MAP_CHARACTER,
  MAP_INSET,
  MAP_LINE,
} from "@/registry/bases/__base__/lib/code-editor-model"
import { useCodeEditor } from "@/registry/bases/__base__/ui/code-editor-context"
import { SyntaxHighlightTokens } from "@/registry/bases/__base__/ui/syntax-highlight-tokens"

const LEGEND_KINDS = [
  "plain",
  "comment",
  "keyword",
  "string",
  "constant",
  "function",
  "type",
  "tag",
  "attribute",
  "property",
  "variable",
  "regex",
  "operator",
  "punctuation",
  "heading",
  "link",
  "inserted",
  "deleted",
] as const

/** Columns that fit; the rest of a long line isn't read. */
const MAP_COLUMNS = 200

/**
 * The whole file in miniature beside the code. Press or drag to scroll. It
 * repeats what the code says, so it's hidden from screen readers.
 */
function CodeEditorMinimap({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { engine, settings } = useCodeEditor()
  const { tabSize } = settings
  const mapRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const sliderRef = React.useRef<HTMLDivElement>(null)
  const legendRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const map = mapRef.current
    const canvas = canvasRef.current
    if (!map || !canvas || !engine) return
    let frame = 0
    // The theme's own colours, read from tokens drawn off screen.
    let colors: Map<string, string> | null = null
    const readColors = () => {
      const tokens = legendRef.current?.children ?? []
      return new Map(
        Array.from(tokens, (token) => [
          token.getAttribute("data-kind") ?? "",
          getComputedStyle(token.firstElementChild ?? token).color,
        ])
      )
    }
    /** The lines between two heights of the map, which starts `offset` down the file's. */
    const paintLines = (
      pen: CanvasRenderingContext2D,
      offset: number,
      top: number,
      bottom: number
    ) => {
      const count = engine.document.lineCount
      const first = Math.max(
        1,
        Math.floor((offset + top - MAP_INSET) / MAP_LINE) + 1
      )
      const last = Math.min(count, Math.ceil((offset + bottom) / MAP_LINE))
      if (last < first) return
      pen.globalAlpha = 0.55
      const { from, text, tokens } = engine.readLines(first, last)
      let index = 0
      let start = from
      text.split("\n").forEach((line, row) => {
        const y = (first - 1 + row) * MAP_LINE + MAP_INSET - offset
        const end = start + Math.min(line.length, MAP_COLUMNS)
        let column = 0
        const paint = (words: string, kind: string) => {
          pen.fillStyle = colors?.get(kind) ?? colors?.get("plain") ?? ""
          // Words apart, so a line keeps its shape.
          for (const word of words.split(/([\t ]+)/)) {
            const columns = getCodeColumns(word, tabSize)
            if (word.trim() !== "") {
              pen.fillRect(
                MAP_INSET + column * MAP_CHARACTER,
                y,
                columns * MAP_CHARACTER,
                MAP_LINE - 1
              )
            }
            column += columns
          }
        }
        let at = start
        while (index < tokens.length && (tokens[index]?.to ?? 0) <= start) {
          index += 1
        }
        for (let next = index; next < tokens.length; next += 1) {
          const token = tokens[next]
          if (!token || token.from >= end) break
          if (token.from > at) {
            paint(line.slice(at - start, token.from - start), "plain")
          }
          const until = Math.min(end, token.to)
          const since = Math.max(at, token.from)
          paint(line.slice(since - start, until - start), token.kind)
          at = until
        }
        if (at < end) paint(line.slice(at - start, end - start), "plain")
        start += line.length + 1
      })
    }
    /** What the canvas shows: how far down in its own pixels, of which text. */
    let painted: { shift: number; version: number } | null = null
    const draw = () => {
      const width = map.clientWidth
      const height = map.clientHeight
      const ratio = window.devicePixelRatio || 1
      const pen = canvas.getContext("2d")
      if (!pen || width === 0) return
      const size = [Math.round(width * ratio), Math.round(height * ratio)]
      if (canvas.width !== size[0] || canvas.height !== size[1]) {
        canvas.width = size[0] ?? 0
        canvas.height = size[1] ?? 0
        painted = null
      }
      if (!colors) {
        colors = readColors()
        painted = null
      }
      const version = engine.getTokenVersion()
      if (painted?.version !== version) painted = null
      const layout = getMinimapLayout(
        engine.getScroll(),
        height,
        engine.document.lineCount
      )
      // By whole pixels, so what's drawn can move with the scroll. Only the
      // lines that come in are drawn then.
      const shift = Math.round(layout.offset * ratio)
      const moved = painted ? shift - painted.shift : canvas.height
      if (moved !== 0) {
        const isKept = Math.abs(moved) < canvas.height
        const top = isKept && moved > 0 ? canvas.height - moved : 0
        const bottom = isKept && moved < 0 ? -moved : canvas.height
        pen.save()
        pen.resetTransform()
        if (isKept) {
          pen.globalCompositeOperation = "copy"
          pen.drawImage(canvas, 0, -moved)
          pen.globalCompositeOperation = "source-over"
        } else {
          pen.clearRect(0, 0, canvas.width, canvas.height)
        }
        pen.beginPath()
        pen.rect(0, top, canvas.width, bottom - top)
        pen.clip()
        pen.scale(ratio, ratio)
        paintLines(pen, shift / ratio, top / ratio, bottom / ratio)
        pen.restore()
        painted = { shift, version }
      }
      const slider = sliderRef.current
      if (slider) {
        slider.style.translate = `0 ${layout.top}px`
        slider.style.height = `${layout.size}px`
      }
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }
    const recolor = () => {
      colors = null
      schedule()
    }
    schedule()
    const resize = new ResizeObserver(schedule)
    resize.observe(map)
    const theme = new MutationObserver(recolor)
    theme.observe(document.documentElement, { attributes: true })
    const stopScroll = engine.onScroll(schedule)
    const stopPaint = engine.subscribe(schedule)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      theme.disconnect()
      stopScroll()
      stopPaint()
    }
  }, [engine, tabSize])

  const scrollTo = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!engine) return
    const box = event.currentTarget.getBoundingClientRect()
    const scroll = engine.getScroll()
    const layout = getMinimapLayout(
      scroll,
      box.height,
      engine.document.lineCount
    )
    const at = event.clientY - box.top - MAP_INSET + layout.offset
    engine.scrollTo(at / layout.perPixel - scroll.visible / 2)
  }

  return (
    <div
      ref={mapRef}
      aria-hidden
      data-slot="code-editor-minimap"
      className={cn(
        "cn-code-editor-minimap relative shrink-0 touch-none overflow-hidden select-none",
        className
      )}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        scrollTo(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          scrollTo(event)
        }
      }}
      {...props}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div
        ref={sliderRef}
        data-slot="code-editor-minimap-slider"
        className="cn-code-editor-minimap-slider absolute inset-x-0 top-0"
      />
      <span ref={legendRef} className="hidden">
        {LEGEND_KINDS.map((kind) => (
          <span key={kind} data-kind={kind}>
            <SyntaxHighlightTokens
              tokens={[
                { content: "a", kind, isStrong: false, isEmphasis: false },
              ]}
            />
          </span>
        ))}
      </span>
    </div>
  )
}

export { CodeEditorMinimap }
