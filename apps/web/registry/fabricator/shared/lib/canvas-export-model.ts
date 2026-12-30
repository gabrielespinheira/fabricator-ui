// Taking a canvas out as a file and bringing one in. The formats are data, so
// a kit can add its own; each says what it couldn't hold, and what comes in
// is checked before it reaches a graph. The web and React Native give it what
// only they can do: measure text, make a PNG, read a file, save one.

import { type ReactNode } from "react"

import { BASE_KIT } from "./canvas-base-kinds"
import { copyCanvasSelection } from "./canvas-clipboard"
import {
  type CanvasCommandContext,
  defineCanvasCommand,
} from "./canvas-command-model"
import {
  type CanvasApi,
  type CanvasPasteHandler,
  getControllerHandle,
} from "./canvas-controller"
import { createCanvasDocument, parseCanvasDocument } from "./canvas-document"
import {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatReading,
  type CanvasFormatSource,
  type CanvasSvgContext,
} from "./canvas-format"
import { type CanvasGraph } from "./canvas-history"
import { JSON_CANVAS } from "./canvas-json-canvas"
import {
  type CanvasKit,
  type CanvasKitRegistry,
  type CanvasNodeComponent,
  createKindNode,
  defineCanvasKit,
  defineCanvasNode,
  getKindFields,
  getKindName,
  getNamedFields,
  resolveCanvasKits,
} from "./canvas-kit-model"
import { MERMAID } from "./canvas-mermaid"
import {
  type CanvasData,
  type CanvasNode,
  type CanvasPosition,
  type CanvasSize,
  createCanvasId,
  getAbsolutePosition,
  getNodeSize,
  indexNodes,
} from "./canvas-model"
import {
  getImageProblem,
  getSafeColor,
  getSafeImage,
  getSafeLink,
  isInlineImage,
  LARGEST_INLINE_IMAGE,
} from "./canvas-safety"
import {
  type CanvasSvgOptions,
  getExpectedSize,
  writeCanvasSvg,
} from "./canvas-svg"
import { type FileUploadHandler } from "./file-upload-model"

// MARK: The formats

type CanvasFormatId =
  "json" | "json-canvas" | "mermaid" | "svg" | "png" | (string & {})

/** The canvas's own file: everything, and it opens here again unchanged. */
const JSON_FORMAT: CanvasFormat = {
  id: "json",
  label: "Canvas file",
  description: "Everything, to open here again",
  extension: "json",
  mimeType: "application/json",
  write: ({ nodes, edges }) => ({
    content: `${JSON.stringify(createCanvasDocument(nodes, edges), null, 2)}\n`,
    notes: [],
  }),
  read: (text, { kit }) => {
    const result = parseCanvasDocument(text, { kits: kit.kits })
    if (!result.success) return null
    const { nodes, edges, viewport } = result.document
    return {
      nodes,
      edges,
      ...(viewport ? { viewport } : {}),
      notes: result.issues.map(({ id, message }) => ({
        ...(id === null ? {} : { id }),
        message,
      })),
    }
  },
}

function createSvgFormat(getOptions: () => CanvasSvgOptions): CanvasFormat {
  return {
    id: "svg",
    label: "SVG",
    description: "A drawing, sharp at any size",
    extension: "svg",
    mimeType: "image/svg+xml",
    write: (source) => writeCanvasSvg(source, getOptions()),
  }
}

/** The ones that read; a JSON Canvas is JSON too, so it's asked first. */
const READERS: readonly CanvasFormat[] = [JSON_CANVAS, JSON_FORMAT, MERMAID]

// MARK: Out

type CanvasExportOptions = {
  /** `json` unless it says otherwise. */
  format?: CanvasFormatId
  /** The kits of a graph that isn't on a canvas. */
  kits?: readonly CanvasKit[]
  /** Names the drawing and its file. */
  title?: string
  /** Only these nodes, what's inside them and the lines between them. */
  nodeIds?: readonly string[]
  /** For an SVG or a PNG: the app's own theme unless it says otherwise. */
  scheme?: "light" | "dark"
  /** For an SVG or a PNG: leaves the page's colour out. */
  isTransparent?: boolean
  /** For an SVG or a PNG: room round the drawing, in canvas units. */
  padding?: number
  /** For a PNG: pixels to a canvas unit; 2 unless it says otherwise. */
  scale?: number
}

type CanvasExport = {
  format: CanvasFormatId
  /** Its name with its extension: `order-fulfilment.svg`. */
  fileName: string
  mimeType: string
  /** The file's text, or a `data:` URL for a PNG. */
  content: string
  /** What the format couldn't hold. */
  notes: CanvasFormatNote[]
}

/** A canvas's controller, or a graph from anywhere else. */
type CanvasExportSource =
  | { api: CanvasApi }
  | { nodes: readonly CanvasNode[]; edges: CanvasGraph["edges"] }

class CanvasFormatError extends Error {
  constructor(format: string) {
    super(`This canvas can't be written as "${format}".`)
    this.name = "CanvasFormatError"
  }
}

function getRegistry(
  source: CanvasExportSource | undefined,
  kits: readonly CanvasKit[] | undefined
): CanvasKitRegistry {
  const store =
    source && "api" in source ? getControllerHandle(source.api)?.store : null
  return store && !kits
    ? store.get().kit
    : resolveCanvasKits([BASE_KIT, ...(kits ?? [])])
}

/** The graph with every node's name, place and size worked out. */
function createFormatSource(
  source: CanvasExportSource,
  { kits, title = "Canvas", nodeIds }: CanvasExportOptions
): CanvasFormatSource {
  const kit = getRegistry(source, kits)
  const api = "api" in source ? source.api : null
  const all: CanvasGraph =
    "api" in source
      ? { nodes: source.api.getNodes(), edges: source.api.getEdges() }
      : { nodes: [...source.nodes], edges: [...source.edges] }
  const own = nodeIds
    ? (copyCanvasSelection(all.nodes, all.edges, nodeIds) ?? {
        nodes: [],
        edges: [],
      })
    : all
  const getKind = (node: CanvasNode) => kit.nodes.get(node.type ?? "default")
  const nodesById = indexNodes(own.nodes)
  return {
    nodes: own.nodes,
    edges: own.edges,
    kit,
    title,
    getName: (node) => getKindName(node, getKind(node)),
    getRect: (node) => {
      const { width, height } = getNodeSize(node)
      const isOpenSize = node.collapsed && node.width && node.height
      return {
        ...getAbsolutePosition(node, nodesById),
        ...(isOpenSize
          ? { width: node.width ?? width, height: node.height ?? height }
          : width > 0 && height > 0
            ? { width, height }
            : getExpectedSize(node, getKind(node), undefined, kit.look?.font)),
      }
    },
    getHandlePoint: (nodeId, kind, handleId) =>
      api?.getHandlePoint(nodeId, kind, handleId) ?? null,
  }
}

/** A title as a file's name: `Order fulfilment` is `order-fulfilment`. */
function getFileName(title: string, extension: string) {
  const name = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
  return `${name || "canvas"}.${extension}`
}

/** Every format a canvas can be written in, its kits' own after the rest. */
function getWritableFormats(
  formats: readonly CanvasFormat[],
  kit: CanvasKitRegistry,
  graph: CanvasGraph
): CanvasFormat[] {
  const all = new Map(formats.map((format) => [format.id, format]))
  for (const format of kit.formats) all.set(format.id, format)
  return [...all.values()].filter(
    ({ write, fits }) => write && (fits?.(graph) ?? true)
  )
}

async function writeCanvas(
  source: CanvasExportSource,
  formats: readonly CanvasFormat[],
  options: CanvasExportOptions
): Promise<CanvasExport> {
  const { format: id = "json", title = "Canvas" } = options
  const drawn = createFormatSource(source, options)
  const format = getWritableFormats(formats, drawn.kit, drawn).find(
    (item) => item.id === id
  )
  if (!format?.write) throw new CanvasFormatError(id)
  const { content, notes } = await format.write(drawn)
  return {
    format: id,
    fileName: getFileName(title, format.extension),
    mimeType: format.mimeType,
    content,
    notes,
  }
}

// MARK: In

type CanvasImportOptions = {
  kits?: readonly CanvasKit[]
  /** The canvas it's for, in place of `kits`. */
  canvas?: { api: CanvasApi }
  /** Reads it only as this; the first that fits when unset. */
  format?: CanvasFormatId
  createId?: () => string
}

type CanvasImport =
  | (CanvasFormatReading & { success: true; format: CanvasFormatId })
  | { success: false; error: string }

/** An address that runs something instead of opening it. */
const UNSAFE_ADDRESS = /^\s*(?:javascript|vbscript|data:(?!image\/)|file):?/i

/** A node with the addresses and colours a stranger shouldn't choose taken out. */
function cleanNode(
  node: CanvasNode,
  kit: CanvasKitRegistry,
  notes: CanvasFormatNote[]
): CanvasNode {
  const definition = kit.nodes.get(node.type ?? "default")
  const images = new Set(
    getNamedFields(getKindFields(definition, node.data)).flatMap((field) =>
      field.type === "image" ? [field.name] : []
    )
  )
  const clean = (value: unknown, key: string, depth: number): unknown => {
    if (Array.isArray(value))
      return depth > 24 ? [] : value.map((item) => clean(item, key, depth + 1))
    if (typeof value === "object" && value !== null)
      return depth > 24 ? {} : cleanRecord(value as CanvasData, depth + 1)
    if (typeof value !== "string") return value
    const isImage = images.has(key) || key === "src" || isInlineImage(value)
    if (isImage) {
      const problem = getImageProblem(value)
      if (!problem) return value
      notes.push({ id: node.id, message: problem })
      return ""
    }
    if (!UNSAFE_ADDRESS.test(value)) return value
    notes.push({ id: node.id, message: "Its link isn't a web address." })
    return ""
  }
  const cleanRecord = (data: CanvasData, depth = 0): CanvasData =>
    Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        clean(value, key, depth),
      ])
    )
  const { color, ...rest } = node
  const isColor = color === undefined || getSafeColor(color) !== undefined
  if (!isColor)
    notes.push({ id: node.id, message: `"${String(color)}" isn't a colour.` })
  return {
    ...rest,
    ...(isColor && color !== undefined ? { color } : {}),
    data: cleanRecord(node.data),
  }
}

function cleanEdge(
  edge: CanvasGraph["edges"][number],
  notes: CanvasFormatNote[]
) {
  const color = edge.line?.color
  if (color === undefined || getSafeColor(color)) return edge
  notes.push({ id: edge.id, message: `"${String(color)}" isn't a colour.` })
  const { color: _color, ...line } = edge.line ?? {}
  return { ...edge, line }
}

/**
 * Reads a file or some pasted text: this canvas's own JSON, JSON Canvas, a
 * Mermaid diagram, or a format of a kit's. What can't be read or isn't safe
 * is left out and listed in `notes`.
 */
function importCanvas(
  text: string,
  { kits, canvas, format, createId = createCanvasId }: CanvasImportOptions = {}
): CanvasImport {
  const kit = getRegistry(canvas, kits)
  const readers = [
    ...kit.formats.filter(({ read }) => read),
    ...READERS,
  ].filter(({ id }) => !format || id === format)
  for (const reader of readers) {
    const reading = reader.read?.(text, { kit, createId })
    if (!reading) continue
    const notes = [...reading.notes]
    const nodes = reading.nodes.map((node) => cleanNode(node, kit, notes))
    const edges = reading.edges.map((edge) => cleanEdge(edge, notes))
    return { ...reading, nodes, edges, notes, success: true, format: reader.id }
  }
  return {
    success: false,
    error: "This isn't a file the canvas can read.",
  }
}

// MARK: Images on their way

/** A picture someone pasted, as the platform could read it. */
type CanvasPictureFile = CanvasSize & {
  /** The file, for `onUpload`. */
  file: unknown
  name: string
  /** What to show until it's stored: a `blob:` or `file:` address. */
  preview: string
  /** The picture itself, when it's small enough to keep in the document. */
  getInline: () => Promise<string>
}

type CanvasUpload = {
  preview: string
  /** 0 to 100. */
  progress: number
  error: string | null
  /** Where it's kept, once it is. */
  url: string | null
}

type CanvasUploads = {
  get: (nodeId: string) => CanvasUpload | undefined
  subscribe: (listener: () => void) => () => void
  start: (api: CanvasApi, nodeId: string, picture: CanvasPictureFile) => void
  retry: (nodeId: string) => void
}

/** What an upload handler resolves with: an address, or something holding one. */
function getUploadedUrl(result: unknown): string | undefined {
  const url =
    typeof result === "object" && result !== null
      ? Reflect.get(result, "url")
      : result
  return getSafeImage(url)
}

/**
 * The uploads under way, by node. They aren't part of the graph, so saving
 * mid-way keeps no half-sent file, and undoing a paste and putting it back
 * finds its picture again.
 */
function createUploads(
  onUpload: FileUploadHandler<unknown> | undefined,
  labels: CanvasExportLabels
): CanvasUploads {
  const uploads = new Map<string, CanvasUpload>()
  const runs = new Map<string, () => void>()
  const listeners = new Set<() => void>()
  const set = (nodeId: string, change: Partial<CanvasUpload>) => {
    const before = uploads.get(nodeId)
    if (!before) return
    uploads.set(nodeId, { ...before, ...change })
    for (const listener of [...listeners]) listener()
  }

  return {
    get: (nodeId) => uploads.get(nodeId),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    retry: (nodeId) => runs.get(nodeId)?.(),
    start: (api, nodeId, { file, preview, getInline }) => {
      uploads.set(nodeId, { preview, progress: 0, error: null, url: null })
      const run = async () => {
        set(nodeId, { progress: 0, error: null })
        try {
          const result = onUpload
            ? await onUpload(file, {
                signal: new AbortController().signal,
                onProgress: (progress) => set(nodeId, { progress }),
              })
            : await getInline()
          const url = getUploadedUrl(result)
          if (!url) throw new Error(labels.uploadFailed)
          set(nodeId, { url, progress: 100 })
          // The paste is the undo step; its picture arriving isn't another.
          if (api.getNode(nodeId))
            api.updateNodeData(nodeId, { src: url }, { history: false })
        } catch (error) {
          set(nodeId, {
            error: error instanceof Error ? error.message : labels.uploadFailed,
          })
        }
      }
      runs.set(nodeId, () => void run())
      void run()
    },
  }
}

// MARK: The kit

type CanvasExportLabels = {
  export: string
  import: string
  media: string
  image: string
  address: string
  description: string
  link: string
  title: string
  choose: string
  uploading: string
  uploadFailed: string
  retry: string
  open: string
  leftOut: string
  tooLarge: string
  unreadable: string
}

const EXPORT_LABELS: CanvasExportLabels = {
  export: "Export",
  import: "Open a file",
  media: "Media",
  image: "Image",
  address: "Address",
  description: "Description",
  link: "Link",
  title: "Title",
  choose: "Choose a picture",
  uploading: "Uploading",
  uploadFailed: "The upload didn't finish.",
  retry: "Try again",
  open: "Open the link",
  leftOut: "Some of it was left out",
  tooLarge: "This picture is over 1 MB.",
  unreadable: "This isn't a file the canvas can read.",
}

type CanvasExportKitOptions<TFile = unknown> = {
  /**
   * Stores a pasted or dropped picture, as File Upload's does, and resolves
   * with its address or `{ url }`. Without it, one up to 1 MB stays in the
   * document.
   */
  onUpload?: FileUploadHandler<TFile>
  /** What to do with a finished file, instead of saving it. */
  onExport?: (file: CanvasExport) => void
  /** The formats the Export menu offers, by id; every one that fits when unset. */
  formats?: readonly CanvasFormatId[]
  /** Names the file. */
  title?: string
  labels?: Partial<CanvasExportLabels>
}

/** The app's upload, given only the files its platform has. */
function getUpload<TFile>(
  onUpload: FileUploadHandler<TFile> | undefined,
  isFile: (file: unknown) => file is TFile
): FileUploadHandler<unknown> | undefined {
  if (!onUpload) return undefined
  return async (file, helpers) =>
    isFile(file) ? onUpload(file, helpers) : undefined
}

/** What a kind's component needs from the kit it came with. */
type CanvasMediaPort = {
  labels: CanvasExportLabels
  uploads: CanvasUploads
  /** Asks for a picture and puts it in a node; unset where nothing can. */
  choosePicture?: (api: CanvasApi, nodeId: string) => Promise<void>
}

type CanvasExportPlatform = {
  createComponents: (port: CanvasMediaPort) => {
    image: CanvasNodeComponent
    link: CanvasNodeComponent
  }
  icons: Record<"export" | "import" | "image" | "link", ReactNode>
  formats: readonly CanvasFormat[]
  exportCanvas: (
    source: { api: CanvasApi },
    options: CanvasExportOptions
  ) => Promise<CanvasExport>
  save: (file: CanvasExport) => void | Promise<void>
  /** Reads pictures and text out of what was pasted or picked. */
  readFile: (
    file: unknown
  ) => Promise<{ picture: CanvasPictureFile } | { text: string } | null>
  /** Asks for files; unset where the platform has no picker. */
  pickFiles?: (accept: string) => Promise<readonly unknown[]>
}

const LARGEST_SIDE = 360
const LEAST_SIDE = 48
const IMAGE_ADDRESS = /\.(png|jpe?g|gif|webp|avif|svg)(\?[^#]*)?(#.*)?$/i

/** A picture's size on the canvas: its own, no larger than a card reads at. */
function getPictureSize({ width, height }: CanvasSize): CanvasSize {
  if (width <= 0 || height <= 0) return { width: 240, height: 160 }
  // A tiny one grows until it can be taken hold of, still in proportion.
  const share = Math.min(
    LARGEST_SIDE / Math.max(width, height),
    Math.max(1, LEAST_SIDE / Math.min(width, height))
  )
  return {
    width: Math.max(LEAST_SIDE, Math.round(width * share)),
    height: Math.max(LEAST_SIDE, Math.round(height * share)),
  }
}

/** Up to three of what was left out, then how many more. */
function getNotesText(notes: readonly CanvasFormatNote[]) {
  const said = notes
    .slice(0, 3)
    .map(({ line, message }) => (line ? `Line ${line}: ${message}` : message))
  const more = notes.length - said.length
  return [...said, ...(more > 0 ? [`${more} more.`] : [])].join(" ")
}

function getHost(url: string) {
  return /^[a-z]+:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1] ?? url
}

/** Where a link goes, beside its name: its site, or the page of it. */
function getLinkPlace({ url, title }: CanvasData): string {
  const safe = getSafeLink(url)
  if (!safe) return ""
  if (title) return getHost(safe)
  return /^[a-z]+:\/\/[^/?#]+(\/[^?#]+)/i.exec(safe)?.[1] ?? ""
}

function drawLink(data: CanvasData, context: CanvasSvgContext) {
  const { size, name, colors, unit, words, box, icon } = context
  const { width, height } = size
  const pad = unit(12)
  const tile = unit(28)
  const inset = pad + (tile - unit(16)) / 2
  const rect = {
    x: pad + tile + unit(8),
    width: width - 2 * pad - tile - unit(8),
    maxLines: 1,
  }
  const place = getLinkPlace(data)
  const top = (height - unit(place ? 42 : 24)) / 2
  return [
    box(
      { x: 0, y: 0, width, height },
      { fill: colors.surface, stroke: colors.hairline }
    ),
    box(
      { x: pad, y: (height - tile) / 2, width: tile, height: tile },
      { fill: colors.wash, radius: unit(8) }
    ),
    icon({
      x: inset,
      y: (height - unit(16)) / 2,
      width: unit(16),
      height: unit(16),
    }),
    words(name, {
      ...rect,
      y: top,
      height: unit(24),
      size: "h4",
      font: "heading",
      weight: 600,
    }),
    words(place, {
      ...rect,
      y: top + unit(24),
      height: unit(18),
      size: "sm",
      color: colors.muted,
    }),
  ].join("")
}

function createExportKit(
  platform: CanvasExportPlatform,
  options: CanvasExportKitOptions = {}
): CanvasKit {
  const labels = { ...EXPORT_LABELS, ...options.labels }
  const { icons, readFile, pickFiles } = platform
  const uploads = createUploads(options.onUpload, labels)

  const refuse = (api: CanvasApi, message: string) =>
    api.notify({ kind: "refused", error: null, message })

  /** Fits a picture into a node that waits for one, or a new one. */
  const addPicture = async (
    api: CanvasApi,
    picture: CanvasPictureFile,
    { nodeId, at }: { nodeId?: string; at?: CanvasPosition } = {}
  ) => {
    if (!options.onUpload) {
      const inline = await picture.getInline().catch(() => "")
      if (!getSafeImage(inline)) {
        refuse(api, isInlineImage(inline) ? labels.tooLarge : labels.unreadable)
        return
      }
      if (nodeId) {
        api.updateNodeData(nodeId, { src: inline, alt: picture.name })
        return
      }
      add(
        api,
        "image",
        { src: inline, alt: picture.name },
        { at, size: getPictureSize(picture) }
      )
      return
    }
    if (nodeId) api.updateNodeData(nodeId, { alt: picture.name })
    const id =
      nodeId ??
      add(
        api,
        "image",
        { src: "", alt: picture.name },
        { at, size: getPictureSize(picture) }
      )
    if (id) uploads.start(api, id, picture)
  }

  const add = (
    api: CanvasApi,
    type: string,
    data: CanvasData,
    { at, size }: { at?: CanvasPosition; size?: CanvasSize } = {}
  ): string | null => {
    const definition = api.getKind(type)
    if (!definition) return null
    const room = size ?? { width: 240, height: 60 }
    const id = api.createId()
    const position = at ?? api.getFreePosition(room)
    const node = {
      ...createKindNode(definition, id, position, data),
      ...size,
    }
    return api.addNodes([node]) ? id : null
  }

  /** Adds a drawing that came as text, and says what it left out. */
  const addDrawing = (api: CanvasApi, text: string, at?: CanvasPosition) => {
    const drawing = importCanvas(text, { canvas: { api } })
    if (!drawing.success) return false
    if (drawing.nodes.length > 0 && !api.addElements(drawing, at)) return true
    if (drawing.notes.length > 0 || drawing.nodes.length === 0)
      api.notify({
        kind: "left-out",
        error: null,
        message: getNotesText(drawing.notes) || labels.unreadable,
      })
    return true
  }

  const addFiles = async (
    api: CanvasApi,
    files: readonly unknown[],
    at?: CanvasPosition
  ) => {
    let isTaken = false
    let step = 0
    for (const file of files) {
      const found = await readFile(file)
      if (!found) continue
      isTaken = true
      const place = at && { x: at.x + step, y: at.y + step }
      step += 24
      if ("picture" in found)
        await addPicture(api, found.picture, { at: place })
      else if (!addDrawing(api, found.text, place))
        refuse(api, labels.unreadable)
    }
    return isTaken
  }

  const onPaste: CanvasPasteHandler = async ({ text, files, at }, api) => {
    if (files.length > 0 && (await addFiles(api, files, at))) return true
    const words = text.trim()
    if (words === "") return false
    if (addDrawing(api, words, at)) return true
    const isAddress = !/\s/.test(words)
    if (isInlineImage(words) || (isAddress && IMAGE_ADDRESS.test(words))) {
      const src = getSafeImage(words)
      if (src) return add(api, "image", { src, alt: "" }, { at }) !== null
    }
    const url = isAddress ? getSafeLink(words) : undefined
    if (url) return add(api, "link", { url }, { at }) !== null
    const type = ["text", "note"].find((name) => api.getKind(name))
    return type ? add(api, type, { text: words }, { at }) !== null : false
  }

  const components = platform.createComponents({
    labels,
    uploads,
    ...(pickFiles
      ? {
          choosePicture: async (api: CanvasApi, nodeId: string) => {
            const [file] = await pickFiles("image/*")
            const found = file ? await readFile(file) : null
            if (found && "picture" in found)
              await addPicture(api, found.picture, { nodeId })
            else if (file) refuse(api, labels.unreadable)
          },
        }
      : {}),
  })

  const runExport = async (
    { api, state }: CanvasCommandContext,
    format: string
  ) => {
    const { selection } = state
    try {
      const file = await platform.exportCanvas(
        { api },
        {
          format,
          title: options.title,
          ...(selection.nodeIds.length > 0
            ? { nodeIds: selection.nodeIds }
            : {}),
        }
      )
      if (options.onExport) options.onExport(file)
      else await platform.save(file)
    } catch (error) {
      api.notify({ kind: "change-failed", error })
    }
  }

  return defineCanvasKit({
    name: "export",
    onPaste,
    nodes: [
      defineCanvasNode<CanvasData>({
        type: "image",
        label: labels.image,
        icon: icons.image,
        group: labels.media,
        keywords: ["picture", "photo", "screenshot"],
        data: { src: "", alt: "" },
        size: { width: 240, height: 160 },
        anchors: "outline",
        resize: {
          minWidth: LEAST_SIDE,
          minHeight: LEAST_SIDE,
          keepAspectRatio: true,
        },
        component: components.image,
        getName: (data) =>
          (typeof data.alt === "string" && data.alt) || labels.image,
        fields: [
          { type: "image", name: "src", label: labels.image },
          { type: "text", name: "alt", label: labels.description },
        ],
        validate: (data) => getImageProblem(data.src) ?? true,
        toSvg: (data, { size, colors, image, box }) => {
          const rect = { x: 0, y: 0, ...size }
          return getSafeImage(data.src)
            ? image(String(data.src), rect)
            : box(rect, { fill: colors.wash })
        },
      }),
      defineCanvasNode<CanvasData>({
        type: "link",
        label: labels.link,
        icon: icons.link,
        group: labels.media,
        keywords: ["url", "website", "bookmark"],
        data: { url: "", title: "" },
        size: { width: 240 },
        anchors: "outline",
        resize: { minWidth: 160 },
        component: components.link,
        toSvg: drawLink,
        getName: (data) =>
          (typeof data.title === "string" && data.title) ||
          (typeof data.url === "string" && getHost(data.url)) ||
          labels.link,
        getDescription: getLinkPlace,
        fields: [
          { type: "text", name: "url", label: labels.address },
          { type: "text", name: "title", label: labels.title },
        ],
        validate: (data) =>
          !data.url || getSafeLink(data.url)
            ? true
            : "Enter a web address, such as https://example.com.",
      }),
    ],
    commands: [
      defineCanvasCommand({
        id: "export",
        label: labels.export,
        icon: icons.export,
        group: "file",
        mode: "any",
        keywords: ["download", "save", "share"],
        surfaces: ["pane-menu", "node-menu", "search"],
        canRun: ({ api }) => api.getNodes().length > 0,
        items: ({ api, state }) =>
          getWritableFormats(platform.formats, state.kit, {
            nodes: api.getNodes(),
            edges: api.getEdges(),
          })
            .filter(({ id }) => options.formats?.includes(id) ?? true)
            .map(({ id, label, description }) =>
              defineCanvasCommand({
                id: `export-${id}`,
                label,
                mode: "any",
                keywords: [
                  labels.export,
                  ...(description ? [description] : []),
                ],
                run: (context) => runExport(context, id),
              })
            ),
      }),
      ...(pickFiles
        ? [
            defineCanvasCommand({
              id: "import",
              label: labels.import,
              icon: icons.import,
              group: "file",
              keywords: ["import", "upload", "mermaid", "obsidian"],
              surfaces: ["pane-menu", "search"],
              run: async ({ api, target }) => {
                const files = await pickFiles(
                  "image/*,.json,.canvas,.mmd,.mermaid,.md,.txt"
                )
                await addFiles(
                  api,
                  files,
                  target?.kind === "pane" ? target.at : undefined
                )
              },
            }),
          ]
        : []),
    ],
  })
}

export {
  CanvasFormatError,
  createExportKit,
  createFormatSource,
  createSvgFormat,
  EXPORT_LABELS,
  getFileName,
  getHost,
  getLinkPlace,
  getPictureSize,
  getUpload,
  getWritableFormats,
  importCanvas,
  JSON_CANVAS,
  JSON_FORMAT,
  LARGEST_INLINE_IMAGE,
  MERMAID,
  writeCanvas,
  type CanvasExport,
  type CanvasExportKitOptions,
  type CanvasExportLabels,
  type CanvasExportOptions,
  type CanvasExportPlatform,
  type CanvasExportSource,
  type CanvasFormatId,
  type CanvasImport,
  type CanvasImportOptions,
  type CanvasMediaPort,
  type CanvasPictureFile,
  type CanvasUpload,
  type CanvasUploads,
}
