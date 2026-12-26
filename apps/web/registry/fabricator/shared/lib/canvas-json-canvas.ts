// JSON Canvas 1.0 (https://jsoncanvas.org/spec/1.0/), the open file Obsidian
// and others save. It holds text, files, links and groups, joined by lines
// from side to side, so a richer kind goes in as its words and the file says
// which. What it holds and the canvas can't show comes back out unchanged.

import {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatReader,
  type CanvasFormatReading,
  type CanvasFormatSource,
} from "./canvas-format"
import { type CanvasSide } from "./canvas-geometry"
import { getKindDescription } from "./canvas-kit-model"
import {
  type CanvasData,
  type CanvasEdge,
  type CanvasNode,
  type CanvasRect,
} from "./canvas-model"
import { getSafeColor, getSafeImage, getSafeLink } from "./canvas-safety"
import { isSideId } from "./canvas-validation"
import { formatHex, parseColor } from "./color-model"
import {
  getPaletteLiteral,
  isPaletteColorName,
  PALETTE_COLORS,
} from "./palette-model"

/** Its six numbered colours, by the palette's names for them. */
const COLORS: Record<string, string> = {
  "1": "red",
  "2": "orange",
  "3": "yellow",
  "4": "green",
  "5": "cyan",
  "6": "purple",
}

const NUMBERS = Object.fromEntries(
  Object.entries(COLORS).map(([number, name]) => [name, number])
)

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg)$/i

type Item = Record<string, unknown>

function isItem(value: unknown): value is Item {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readString(value: unknown) {
  return typeof value === "string" ? value : undefined
}

// MARK: Reading

function parseFile(
  text: string
): { nodes: unknown[]; edges: unknown[] } | null {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  if (!isItem(value)) return null
  const { nodes = [], edges = [] } = value
  if (!Array.isArray(nodes) || !Array.isArray(edges)) return null
  // Our own files keep a node's place in `position` and what it is in `data`.
  const isOwn = nodes.some((node) => isItem(node) && isItem(node.position))
  const isKnown = [...nodes, ...edges].some(
    (item) =>
      isItem(item) &&
      (["text", "file", "link", "group"].includes(String(item.type)) ||
        typeof item.fromNode === "string")
  )
  return isOwn || !isKnown ? null : { nodes, edges }
}

/** The smallest group a box is wholly inside. */
function findGroup(
  rect: CanvasRect,
  groups: readonly { id: string; rect: CanvasRect }[],
  own: string
) {
  const around = groups
    .filter(
      (group) =>
        group.id !== own &&
        group.rect.x <= rect.x &&
        group.rect.y <= rect.y &&
        group.rect.x + group.rect.width >= rect.x + rect.width &&
        group.rect.y + group.rect.height >= rect.y + rect.height &&
        group.rect.width * group.rect.height > rect.width * rect.height
    )
    .sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height)
  return around[0]
}

function readJsonCanvas(
  text: string,
  { kit }: CanvasFormatReader
): CanvasFormatReading | null {
  const file = parseFile(text)
  if (!file) return null
  const notes: CanvasFormatNote[] = []
  const has = (type: string) => kit.nodes.has(type)
  // A canvas without the kit's notes joins lines only to its plain nodes.
  const isNote = kit.nodes.get("note")?.anchors === "outline"

  const readColor = (value: unknown, id: string) => {
    if (value === undefined) return {}
    const name = typeof value === "string" ? value : JSON.stringify(value)
    const color = COLORS[name] ?? getSafeColor(value)
    if (!color) {
      notes.push({ id, message: `"${name}" isn't a colour.` })
      return {}
    }
    return { color }
  }

  /** Words as a note, or as a plain node's name and description. */
  const getWords = (words: string): Pick<CanvasNode, "type" | "data"> => {
    if (isNote) return { type: "note", data: { text: words } }
    const [title = "", ...rest] = words.trim().split("\n")
    const description = rest.join("\n").trim()
    return { data: { title, ...(description ? { description } : {}) } }
  }

  const getContent = (
    item: Item,
    id: string
  ): Pick<CanvasNode, "type" | "data"> | null => {
    if (item.type === "group")
      return { type: "group", data: { label: readString(item.label) ?? "" } }
    if (item.type === "text") return getWords(readString(item.text) ?? "")
    if (item.type === "link") {
      const url = getSafeLink(item.url)
      if (!url) {
        notes.push({ id, message: "Its link isn't a web address." })
        return null
      }
      return has("link") ? { type: "link", data: { url } } : getWords(url)
    }
    if (item.type === "file") {
      const path = readString(item.file) ?? ""
      const name = path.split("/").pop() || path
      const image = IMAGE_FILE.test(path) ? getSafeImage(path) : undefined
      if (image && has("image"))
        return { type: "image", data: { src: image, alt: name } }
      notes.push({
        id,
        message: `"${name}" stays where it was saved. Its name is kept.`,
      })
      const subpath = readString(item.subpath)
      const kept = { file: path, ...(subpath ? { subpath } : {}) }
      if (has("link")) return { type: "link", data: { title: name, ...kept } }
      const { type, data } = getWords(name)
      return { type, data: { ...data, ...kept } }
    }
    notes.push({
      id,
      message: `It's a "${String(item.type)}", which isn't in JSON Canvas 1.0.`,
    })
    return null
  }

  const read: { node: CanvasNode; rect: CanvasRect }[] = []
  const ids = new Set<string>()
  file.nodes.forEach((item, index) => {
    const id = isItem(item) ? readString(item.id) : undefined
    const place = isItem(item) ? [item.x, item.y, item.width, item.height] : []
    if (!isItem(item) || !id || !place.every(Number.isFinite)) {
      notes.push({ message: `Item ${index + 1} has no id, place or size.` })
      return
    }
    if (ids.has(id)) {
      notes.push({ id, message: `Another item is already called "${id}".` })
      return
    }
    const content = getContent(item, id)
    if (!content) return
    ids.add(id)
    if (item.background !== undefined)
      notes.push({ id, message: "Its background picture is left out." })
    const [x = 0, y = 0, width = 0, height = 0] = place.map(Number)
    const rect = { x, y, width, height }
    read.push({
      node: {
        id,
        ...content,
        position: { x, y },
        width,
        height,
        ...readColor(item.color, id),
      },
      rect,
    })
  })

  // The file says only where things are; what's inside a group moves with it.
  const groups = read.flatMap(({ node, rect }) =>
    node.type === "group" ? [{ id: node.id, rect }] : []
  )
  const nodes = read.map(({ node, rect }): CanvasNode => {
    const group = findGroup(rect, groups, node.id)
    if (!group) return node
    return {
      ...node,
      parentId: group.id,
      position: { x: rect.x - group.rect.x, y: rect.y - group.rect.y },
    }
  })
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const takesSides = (id: string) =>
    kit.nodes.get(byId.get(id)?.type ?? "default")?.anchors === "outline"
  const takesLines = (id: string) =>
    takesSides(id) || (byId.get(id)?.type ?? "default") !== "group"

  const edges: CanvasEdge[] = []
  file.edges.forEach((item, index) => {
    const id = isItem(item) ? readString(item.id) : undefined
    const from = isItem(item) ? readString(item.fromNode) : undefined
    const to = isItem(item) ? readString(item.toNode) : undefined
    if (!isItem(item) || !id || !from || !to) {
      notes.push({ message: `Line ${index + 1} doesn't say what it joins.` })
      return
    }
    if (!byId.has(from) || !byId.has(to)) {
      notes.push({ id, message: "A line joins something that isn't here." })
      return
    }
    if (!takesLines(from) || !takesLines(to)) {
      notes.push({ id, message: "This canvas can't join a line to a group." })
      return
    }
    const getSide = (value: unknown, nodeId: string) => {
      const side = readString(value)
      return isSideId(side) && takesSides(nodeId) ? side : null
    }
    const { color } = readColor(item.color, id)
    const label = readString(item.label)
    edges.push({
      id,
      source: from,
      target: to,
      sourceHandle: getSide(item.fromSide, from),
      targetHandle: getSide(item.toSide, to),
      markers: {
        start: item.fromEnd === "arrow" ? "arrow" : "none",
        end: item.toEnd === "none" ? "none" : "arrow",
      },
      ...(label ? { label } : {}),
      ...(color ? { line: { color } } : {}),
    })
  })
  return { nodes, edges, notes }
}

// MARK: Writing

function toFileColor(color: string | undefined): { color?: string } {
  if (!color) return {}
  const number = NUMBERS[color]
  if (number) return { color: number }
  const css =
    isPaletteColorName(color) && color !== "gray"
      ? getPaletteLiteral("mark", "light", PALETTE_COLORS[color])
      : color
  const rgba = parseColor(css)
  return rgba ? { color: formatHex(rgba) } : {}
}

const OPPOSITE: Record<CanvasSide, CanvasSide> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
}

/** The sides two boxes turn to each other, for a line that names none. */
function getSides(a: CanvasRect, b: CanvasRect): [CanvasSide, CanvasSide] {
  const dx = b.x + b.width / 2 - (a.x + a.width / 2)
  const dy = b.y + b.height / 2 - (a.y + a.height / 2)
  const isAcross =
    Math.abs(dx) / (a.width + b.width || 1) >=
    Math.abs(dy) / (a.height + b.height || 1)
  const side: CanvasSide = isAcross
    ? dx >= 0
      ? "right"
      : "left"
    : dy >= 0
      ? "bottom"
      : "top"
  return [side, OPPOSITE[side]]
}

function writeJsonCanvas(source: CanvasFormatSource) {
  const { kit, nodes, edges, getName, getRect } = source
  const notes: CanvasFormatNote[] = []
  const shown = nodes.filter(({ hidden }) => !hidden)
  const rects = new Map(shown.map((node) => [node.id, getRect(node)]))

  const getContent = (node: CanvasNode): Item => {
    const type = node.type ?? "default"
    const definition = kit.nodes.get(type)
    const data: CanvasData = node.data
    const file = readString(data.file)
    if (file) {
      const subpath = readString(data.subpath)
      return { type: "file", file, ...(subpath ? { subpath } : {}) }
    }
    if (definition?.container) {
      const label = readString(data[definition.text ?? "label"])
      return { type: "group", ...(label ? { label } : {}) }
    }
    const url = getSafeLink(data.url)
    if (type === "link" && url) return { type: "link", url }
    const src = getSafeImage(data.src)
    if (type === "image" && src?.startsWith("https:"))
      return { type: "link", url: src }
    const name = getName(node)
    if (type === "note" || type === "text")
      return { type: "text", text: readString(data.text) ?? "" }
    notes.push({
      id: node.id,
      message: `${name} is written as text: the format has no ${(definition?.label || type).toLowerCase()}.`,
    })
    const description = getKindDescription(definition, data)
    return {
      type: "text",
      text: description ? `${name}\n${description}` : name,
    }
  }

  const content = {
    // Later in the list is drawn on top, so what holds others goes first.
    nodes: [...shown]
      .sort((a, b) => Number(isGroup(b, source)) - Number(isGroup(a, source)))
      .map((node) => {
        const { x, y, width, height } = rects.get(node.id) ?? getRect(node)
        return {
          id: node.id,
          ...getContent(node),
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(width),
          height: Math.round(height),
          ...toFileColor(node.color),
        }
      }),
    edges: edges.flatMap((edge) => {
      const from = rects.get(edge.source)
      const to = rects.get(edge.target)
      if (edge.hidden || !from || !to) return []
      const [fromSide, toSide] = getSides(from, to)
      const start = edge.markers?.start ?? "none"
      const end = edge.markers?.end ?? edge.marker ?? "none"
      const label = edge.labels?.middle ?? edge.label
      return [
        {
          id: edge.id,
          fromNode: edge.source,
          fromSide: isSideId(edge.sourceHandle) ? edge.sourceHandle : fromSide,
          ...(start === "none" ? {} : { fromEnd: "arrow" }),
          toNode: edge.target,
          toSide: isSideId(edge.targetHandle) ? edge.targetHandle : toSide,
          ...(end === "none" ? { toEnd: "none" } : {}),
          ...toFileColor(edge.line?.color),
          ...(label ? { label } : {}),
        },
      ]
    }),
  }
  return { content: `${JSON.stringify(content, null, 2)}\n`, notes }
}

function isGroup(node: CanvasNode, { kit }: CanvasFormatSource) {
  return Boolean(kit.nodes.get(node.type ?? "default")?.container)
}

const JSON_CANVAS: CanvasFormat = {
  id: "json-canvas",
  label: "JSON Canvas",
  description: "Opens in Obsidian and other apps",
  extension: "canvas",
  mimeType: "application/json",
  read: readJsonCanvas,
  write: writeJsonCanvas,
}

export { JSON_CANVAS }
