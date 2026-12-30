// Attachment's logic, shared by React web and React Native: what a file is,
// how it's described, and the preview's zoom, pan, keys and swipes. A view is
// the picture's scale over its fitted size (1 fits the stage) and its offset
// in pixels from the stage's centre.

/** A file to show as an attachment and in its preview. */
type AttachmentFile = {
  /** The file's name: the tile's text and tooltip, and the preview's title. */
  name: string
  /** Where the file is: the preview shows it, and an image's tile too. */
  src?: string
  /** The MIME type, which picks the preview. Guessed from the name when absent. */
  type?: string
  /** The size in bytes, shown as "2.4 MB". */
  size?: number
  /** A smaller picture for the tile, such as a video's poster or a PDF's first page. */
  thumbnail?: string
}

type AttachmentKind = "image" | "svg" | "video" | "audio" | "pdf" | "file"

type AttachmentSize = { width: number; height: number }
type AttachmentPoint = { x: number; y: number }
type AttachmentView = { scale: number; x: number; y: number }

type AttachmentKeyAction =
  "previous" | "next" | "first" | "last" | "zoom-in" | "zoom-out" | "reset"

type AttachmentMove = "previous" | "next" | "first" | "last"

const ATTACHMENT_FIT: AttachmentView = { scale: 1, x: 0, y: 0 }
const ATTACHMENT_MAX_ZOOM = 8
const ATTACHMENT_TOGGLE_ZOOM = 2
const ZOOM_STOPS = [1, 1.5, 2, 3, 4, 6, 8]

const EXTENSIONS: Record<string, AttachmentKind> = {
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  avif: "image",
  bmp: "image",
  heic: "image",
  svg: "svg",
  mp4: "video",
  m4v: "video",
  mov: "video",
  webm: "video",
  ogv: "video",
  mp3: "audio",
  m4a: "audio",
  wav: "audio",
  ogg: "audio",
  oga: "audio",
  aac: "audio",
  flac: "audio",
  opus: "audio",
  pdf: "pdf",
}

function getExtension(path: string | undefined) {
  if (!path) return undefined
  const clean = path.split(/[?#]/)[0] ?? ""
  const base = clean.slice(clean.lastIndexOf("/") + 1)
  const dot = base.lastIndexOf(".")
  if (dot <= 0 || dot === base.length - 1) return undefined
  return base.slice(dot + 1).toLowerCase()
}

function getKindFromType(type: string): AttachmentKind | undefined {
  const value = type.toLowerCase()
  if (value === "image/svg+xml") return "svg"
  if (value === "application/pdf") return "pdf"
  if (value.endsWith("/*")) return undefined
  if (value.startsWith("image/")) return "image"
  if (value.startsWith("video/")) return "video"
  if (value.startsWith("audio/")) return "audio"
  return "file"
}

/** Which preview a file gets: from its MIME type, then its extension. */
function getAttachmentKind(
  file: Pick<AttachmentFile, "name" | "src" | "type">
): AttachmentKind {
  const fromType = file.type ? getKindFromType(file.type) : undefined
  if (fromType) return fromType
  const extension = getExtension(file.name) ?? getExtension(file.src)
  const fromExtension = extension ? EXTENSIONS[extension] : undefined
  if (fromExtension) return fromExtension
  const generic = file.type?.toLowerCase()
  if (generic === "image/*") return "image"
  if (generic === "video/*") return "video"
  if (generic === "audio/*") return "audio"
  return "file"
}

/** Whether the tile is a picture (a square thumbnail) rather than a file chip. */
function isAttachmentThumbnail(file: AttachmentFile) {
  if (file.thumbnail) return true
  if (!file.src) return false
  const kind = getAttachmentKind(file)
  return kind === "image" || kind === "svg"
}

/** Whether two objects describe one file, such as one written inline again. */
function isSameAttachmentFile(a: AttachmentFile, b: AttachmentFile) {
  return (
    a.name === b.name &&
    a.src === b.src &&
    a.type === b.type &&
    a.size === b.size &&
    a.thumbnail === b.thumbnail
  )
}

/** The file's name, or a stand-in for one pasted without a name. */
function getAttachmentLabel(file: Pick<AttachmentFile, "name">) {
  return file.name.trim() || "Pasted file"
}

const UNITS = ["B", "KB", "MB", "GB", "TB"]

/** Bytes in decimal units, as Finder writes them: "820 KB", "1.1 MB". */
function formatAttachmentSize(bytes: number | undefined) {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0)
    return undefined
  let value = bytes
  let unit = 0
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000
    unit += 1
  }
  const rounded =
    unit === 0 || value >= 10 ? Math.round(value) : Math.round(value * 10) / 10
  return `${rounded} ${UNITS[unit]}`
}

function getTypeLabel(file: Pick<AttachmentFile, "name" | "src" | "type">) {
  const extension = getExtension(file.name) ?? getExtension(file.src)
  if (extension) return extension.toUpperCase()
  const subtype = file.type?.split("/")[1]
  if (!subtype || subtype === "*") return undefined
  return subtype.split(/[+.;]/)[0]?.toUpperCase()
}

/** "PDF · 2.4 MB": the type and size, or whichever is known. */
function describeAttachment(file: AttachmentFile) {
  const parts = [getTypeLabel(file), formatAttachmentSize(file.size)].filter(
    Boolean
  )
  return parts.length > 0 ? parts.join(" · ") : undefined
}

/** "2 of 5", for the preview's counter. */
function formatAttachmentPosition(index: number, count: number) {
  return `${index + 1} of ${count}`
}

/** The next index for a move, stopping at either end. */
function moveAttachmentIndex(
  index: number,
  count: number,
  move: AttachmentMove
) {
  if (count <= 0) return 0
  const last = count - 1
  const current = Math.min(Math.max(index, 0), last)
  if (move === "first") return 0
  if (move === "last") return last
  return Math.min(Math.max(current + (move === "next" ? 1 : -1), 0), last)
}

type AttachmentKey = {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
}

/**
 * What a key does in the preview. The arrows, Home and End move between
 * files; plus, minus and 0 zoom, with or without Cmd or Ctrl so the browser's
 * own page zoom never takes them.
 */
function getAttachmentKeyAction(
  event: AttachmentKey
): AttachmentKeyAction | null {
  if (event.altKey) return null
  const command = event.metaKey || event.ctrlKey
  switch (event.key) {
    case "+":
    case "=":
      return "zoom-in"
    case "-":
    case "_":
      return "zoom-out"
    case "0":
      return "reset"
  }
  if (command) return null
  switch (event.key) {
    case "ArrowLeft":
      return "previous"
    case "ArrowRight":
      return "next"
    case "Home":
      return "first"
    case "End":
      return "last"
  }
  return null
}

/**
 * The picture's size fitted inside the stage. A bitmap never grows past its
 * own pixels; a drawing (`upscale`) fills the stage.
 */
function getAttachmentFitSize(
  natural: AttachmentSize,
  stage: AttachmentSize,
  { upscale = false }: { upscale?: boolean } = {}
): AttachmentSize {
  if (
    natural.width <= 0 ||
    natural.height <= 0 ||
    stage.width <= 0 ||
    stage.height <= 0
  )
    return { width: 0, height: 0 }
  const ratio = Math.min(
    stage.width / natural.width,
    stage.height / natural.height
  )
  const scale = upscale ? ratio : Math.min(1, ratio)
  return {
    width: Math.round(natural.width * scale),
    height: Math.round(natural.height * scale),
  }
}

function clampScale(scale: number) {
  "worklet"
  if (!Number.isFinite(scale)) return 1
  return Math.min(Math.max(scale, 1), ATTACHMENT_MAX_ZOOM)
}

/** The next zoom stop in a direction. */
function stepAttachmentZoom(scale: number, direction: "in" | "out") {
  const epsilon = 0.001
  const stop =
    direction === "in"
      ? ZOOM_STOPS.find((value) => value > scale + epsilon)
      : [...ZOOM_STOPS].reverse().find((value) => value < scale - epsilon)
  return clampScale(stop ?? scale)
}

function clampAxis(offset: number, content: number, stage: number) {
  "worklet"
  const spare = Math.max(0, (content - stage) / 2)
  const value = Math.min(Math.max(offset, -spare), spare)
  return Object.is(value, -0) ? 0 : value
}

/**
 * Keeps a view in range: the scale between fit and the maximum, and the
 * picture's edges from coming inside the stage once it's larger than it.
 */
function clampAttachmentView(
  view: AttachmentView,
  content: AttachmentSize,
  stage: AttachmentSize
): AttachmentView {
  "worklet"
  const scale = clampScale(view.scale)
  if (scale <= 1) return ATTACHMENT_FIT
  return {
    scale,
    x: clampAxis(view.x, content.width * scale, stage.width),
    y: clampAxis(view.y, content.height * scale, stage.height),
  }
}

/**
 * Zooms to `scale` keeping the point under `focus` (from the stage's centre)
 * where it is, as a pinch or a wheel over the picture should.
 */
function zoomAttachmentView(
  view: AttachmentView,
  scale: number,
  focus: AttachmentPoint | undefined,
  content: AttachmentSize,
  stage: AttachmentSize
): AttachmentView {
  "worklet"
  const next = clampScale(scale)
  if (next <= 1) return ATTACHMENT_FIT
  const point = focus ?? { x: 0, y: 0 }
  const ratio = next / view.scale
  return clampAttachmentView(
    {
      scale: next,
      x: point.x - (point.x - view.x) * ratio,
      y: point.y - (point.y - view.y) * ratio,
    },
    content,
    stage
  )
}

/** A double click or tap: in to 2x at the point, or back to fit. */
function toggleAttachmentZoom(
  view: AttachmentView,
  focus: AttachmentPoint | undefined,
  content: AttachmentSize,
  stage: AttachmentSize,
  natural?: AttachmentSize
) {
  if (view.scale > 1) return ATTACHMENT_FIT
  return zoomAttachmentView(
    view,
    getAttachmentToggleScale(content, natural),
    focus,
    content,
    stage
  )
}

/**
 * How far a click or double tap zooms a fitted picture: to its own pixels
 * when that's closer than double, so a big photo opens at 100%, and never
 * less than double, so a small one still grows.
 */
function getAttachmentToggleScale(
  content: AttachmentSize,
  natural?: AttachmentSize
) {
  const actual =
    natural && content.width > 0 ? natural.width / content.width : 0
  return Math.min(ATTACHMENT_MAX_ZOOM, Math.max(ATTACHMENT_TOGGLE_ZOOM, actual))
}

/**
 * The zoom factor for one wheel event with Cmd or Ctrl held (a trackpad
 * pinch arrives that way). Exponential, so a pinch feels even at every
 * scale; capped so one notch of a mouse wheel never leaps.
 */
function getAttachmentWheelScale(deltaY: number) {
  const factor = Math.exp(-deltaY * 0.01)
  return Math.min(Math.max(factor, 1 / 1.5), 1.5)
}

/**
 * A finished drag at fit: a move when it's mostly sideways and passes a fifth
 * of the stage, or is a quick flick (`velocity` in px per ms).
 */
function getAttachmentSwipe({
  dx,
  dy,
  velocity,
  width,
}: {
  dx: number
  dy: number
  velocity: number
  width: number
}): "previous" | "next" | null {
  "worklet"
  if (Math.abs(dx) < Math.abs(dy) * 1.5) return null
  const far = Math.abs(dx) > width * 0.2
  const quick = Math.abs(velocity) > 0.5 && Math.abs(dx) > 30
  if (!far && !quick) return null
  return dx < 0 ? "next" : "previous"
}

/**
 * A motion token in milliseconds, from the value the page writes (`250ms`
 * or `.25s`) and `--motion-scale`, so a region's speed retimes the preview.
 */
function getAttachmentDuration(value: string, scale: string) {
  const match = value.trim().match(/^([\d.]+)(ms|s)$/)
  if (!match) return 0
  const milliseconds = Number(match[1]) * (match[2] === "s" ? 1000 : 1)
  const factor = scale.trim() === "" ? 1 : Number(scale)
  return Number.isFinite(factor) ? Math.max(0, milliseconds * factor) : 0
}

export {
  ATTACHMENT_FIT,
  ATTACHMENT_MAX_ZOOM,
  clampAttachmentView,
  describeAttachment,
  formatAttachmentPosition,
  formatAttachmentSize,
  getAttachmentDuration,
  getAttachmentFitSize,
  getAttachmentKeyAction,
  getAttachmentKind,
  getAttachmentLabel,
  getAttachmentSwipe,
  getAttachmentWheelScale,
  isAttachmentThumbnail,
  isSameAttachmentFile,
  moveAttachmentIndex,
  stepAttachmentZoom,
  toggleAttachmentZoom,
  zoomAttachmentView,
  type AttachmentFile,
  type AttachmentKeyAction,
  type AttachmentKind,
  type AttachmentMove,
  type AttachmentPoint,
  type AttachmentSize,
  type AttachmentView,
}
