// What a file format, and a kind's own drawing in an exported picture, look
// like to the canvas. The formats themselves come with `canvas-export` and
// with kits, so a canvas that saves only its own JSON carries none of them.

import { type ReactNode } from "react"

import { type CanvasPoint, type CanvasSide } from "./canvas-geometry"
import { type CanvasGraph } from "./canvas-history"
import { type CanvasKitRegistry } from "./canvas-kit-model"
import { type CanvasLook } from "./canvas-look"
import {
  type CanvasHandleKind,
  type CanvasNode,
  type CanvasRect,
  type CanvasSize,
  type CanvasViewport,
} from "./canvas-model"

// MARK: Formats

/** Something a file couldn't hold, or that couldn't be read from one. */
type CanvasFormatNote = {
  message: string
  /** The line of the file it's about, from 1. */
  line?: number
  /** The node or edge it's about. */
  id?: string
}

/** A graph on its way to a file. */
type CanvasFormatSource = CanvasGraph & {
  kit: CanvasKitRegistry
  /** What the drawing is called. */
  title: string
  getName: (node: CanvasNode) => string
  /** Where a node is on the canvas, whatever it's inside. */
  getRect: (node: CanvasNode) => CanvasRect
  /** Where a drawn handle is; null when nothing has measured it. */
  getHandlePoint: (
    nodeId: string,
    kind: CanvasHandleKind,
    handleId: string | null
  ) => (CanvasPoint & { side: CanvasSide }) | null
}

type CanvasFormatWriting = { content: string; notes: CanvasFormatNote[] }

/** A graph as a file gave it, before it's on any canvas. */
type CanvasFormatReading = CanvasGraph & {
  viewport?: CanvasViewport
  notes: CanvasFormatNote[]
}

type CanvasFormatReader = {
  kit: CanvasKitRegistry
  createId: () => string
}

type CanvasFormat = {
  id: string
  label: string
  description?: string
  icon?: ReactNode
  /** Without the dot. */
  extension: string
  mimeType: string
  /** Whether a graph has something to say in this format; any does when unset. */
  fits?: (graph: CanvasGraph) => boolean
  /** The file's text, or a `data:` URL for a picture. */
  write?: (
    source: CanvasFormatSource
  ) => CanvasFormatWriting | Promise<CanvasFormatWriting>
  /** What text in this format holds; null when it's in some other one. */
  read?: (
    text: string,
    reader: CanvasFormatReader
  ) => CanvasFormatReading | null
}

// MARK: Pictures

type CanvasSvgColor =
  | "background"
  | "surface"
  | "wash"
  | "note"
  | "line"
  | "hairline"
  | "foreground"
  | "muted"
  | "primary"
  | "onPrimary"
  | "info"
  | "success"
  | "warning"
  | "destructive"

/** `hand` is the handwriting of a canvas drawn by hand. */
type CanvasSvgFont = "sans" | "heading" | "mono" | "hand"
type CanvasSvgTextSize = "xs" | "sm" | "base" | "h4" | "h3" | "h1"

type CanvasSvgWords = CanvasRect & {
  size?: CanvasSvgTextSize
  font?: CanvasSvgFont
  /** 400 unless it says otherwise. */
  weight?: number
  /** As `getColor` or `colors` gives it; the foreground when unset. */
  color?: string
  align?: "start" | "center" | "end"
  /** Where the lines sit in the box when they don't fill it. */
  place?: "top" | "middle"
  maxLines?: number
}

/** What a kind's own drawing is made with. Coordinates are its own box's. */
type CanvasSvgContext = {
  size: CanvasSize
  /** What the node is called on the canvas. */
  name: string
  /** Whether it's drawn for a light page or a dark one. */
  scheme: "light" | "dark"
  /** How the canvas draws its shapes and lines, when a kit says otherwise. */
  look?: CanvasLook
  /** The theme's colours, as this drawing writes them. */
  colors: Record<CanvasSvgColor, string>
  /**
   * A palette name or CSS colour as a line, a tint to fill with, text, the
   * paper of a note or a highlighter's ink.
   */
  getColor: (
    color: CanvasNode["color"],
    slot: "line" | "fill" | "text" | "paper" | "marker"
  ) => string
  /** Pixels at the app's density for a length at the default one. */
  unit: (length: number) => number
  /** Words wrapped to a box, as `<text>` elements. */
  words: (text: string, options: CanvasSvgWords) => string
  /** How much room words take, wrapped to a width when it's given. */
  measure: (
    text: string,
    options?: Pick<CanvasSvgWords, "size" | "font" | "weight"> & {
      width?: number
    }
  ) => CanvasSize
  /** A rectangle with the corners of a card, or a radius of its own. */
  box: (
    rect: CanvasRect,
    options?: { fill?: string; stroke?: string; radius?: number }
  ) => string
  /**
   * The card a kind gets without a drawing of its own: its icon, name, state
   * and the line about it, on a surface the node's size. `below` is room to
   * keep at the bottom for a drawing of its own.
   */
  card: (options?: { below?: number }) => string
  /** An image, cropped to fill its box; an empty box when it can't be shown. */
  image: (source: string, rect: CanvasRect, radius?: number) => string
  /** The kind's icon, or another one, in a square box; "" when it can't be drawn. */
  icon: (
    rect: CanvasRect,
    options?: { icon?: ReactNode; color?: string }
  ) => string
  /** Whether a line meets the node at a port, or at any of one kind. */
  isJoined: (kind: CanvasHandleKind, handleId?: string) => boolean
  escape: (text: string) => string
}

export {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatReader,
  type CanvasFormatReading,
  type CanvasFormatSource,
  type CanvasFormatWriting,
  type CanvasSvgColor,
  type CanvasSvgContext,
  type CanvasSvgFont,
  type CanvasSvgTextSize,
  type CanvasSvgWords,
}
