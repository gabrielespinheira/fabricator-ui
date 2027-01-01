"use client"

// Files for the web: what only a browser can do for lib/canvas-export-model.ts.
// It reads the theme's colours and type off the page, measures words with the
// fonts on it, turns the SVG into a PNG, and draws the pictures and links
// people paste. The formats themselves are shared with React Native.
import * as React from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import {
  type CanvasExport,
  type CanvasExportKitOptions as SharedKitOptions,
  type CanvasExportLabels,
  type CanvasExportOptions,
  type CanvasExportSource,
  type CanvasFormatId,
  type CanvasImport,
  type CanvasImportOptions,
  type CanvasMediaPort,
  type CanvasPictureFile,
  createExportKit as createKit,
  getHost,
  getLinkPlace,
  getUpload,
  importCanvas,
  JSON_CANVAS,
  JSON_FORMAT,
  MERMAID,
  writeCanvas,
} from "@/registry/bases/__base__/lib/canvas-export-model"
import {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatSource,
  type CanvasSvgFont,
  type CanvasSvgTextSize,
} from "@/registry/bases/__base__/lib/canvas-format"
import { type CanvasKit } from "@/registry/bases/__base__/lib/canvas-kit-model"
import {
  getSafeImage,
  getSafeLink,
} from "@/registry/bases/__base__/lib/canvas-safety"
import {
  type CanvasMeasureText,
  type CanvasSvgOptions,
  type CanvasSvgScheme,
  type CanvasSvgTheme,
  HAND_STACK,
  SVG_THEMES,
  writeCanvasSvg,
} from "@/registry/bases/__base__/lib/canvas-svg"
import { isInDark } from "@/registry/bases/__base__/lib/portal-scope"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  CanvasNode,
  CanvasNodeDescription,
  CanvasNodeHeader,
  CanvasNodeIcon,
  type CanvasNodeProps,
  CanvasNodeTitle,
  useCanvas,
  useCanvasNode,
} from "@/registry/bases/__base__/ui/canvas"
import { Progress } from "@/registry/bases/__base__/ui/progress"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// MARK: The theme on the page

const COLOR_TOKENS: Record<keyof CanvasSvgTheme["colors"], string> = {
  background: "var(--background)",
  surface: "var(--surface-3)",
  wash: "var(--hover)",
  note: "var(--warning-surface-1)",
  line: "color-mix(in oklab, var(--foreground) 50%, transparent)",
  hairline: "color-mix(in oklab, var(--foreground) 12%, transparent)",
  foreground: "var(--foreground)",
  muted: "var(--muted-foreground)",
  primary: "var(--primary)",
  onPrimary: "var(--primary-foreground)",
  secondary: "var(--secondary)",
  info: "var(--info-mark)",
  success: "var(--success-mark)",
  warning: "var(--warning-mark)",
  destructive: "var(--destructive-mark)",
}

const TEXT_SIZES: readonly CanvasSvgTextSize[] = [
  "xs",
  "sm",
  "base",
  "h4",
  "h3",
  "h1",
]

const FONT_TOKENS: Record<CanvasSvgFont, string> = {
  sans: "inherit",
  heading: "var(--font-heading, inherit)",
  mono: "var(--font-mono, ui-monospace, monospace)",
  hand: `var(--font-hand, ${HAND_STACK})`,
}

function getContext2d(width = 1, height = 1) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas.getContext("2d", { willReadFrequently: true })
}

/** Any CSS colour as `rgb()`: a browser says a mixed one in its own words. */
function createColorReader() {
  const context = getContext2d()
  return (color: string) => {
    if (!context) return color
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = "#000"
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0, a = 255] = context.getImageData(0, 0, 1, 1).data
    return `rgb(${r} ${g} ${b} / ${a / 255})`
  }
}

function getOwnScheme(frame: Element): CanvasSvgScheme {
  return isInDark(frame) ? "dark" : "light"
}

/**
 * The colours, type and density a canvas is drawn with. Asked for the scheme
 * that isn't on, it falls back to Fabricator's own colours for it.
 */
function readTheme(
  frame: Element,
  scheme: CanvasSvgScheme = getOwnScheme(frame)
): CanvasSvgTheme {
  const probe = document.createElement("span")
  probe.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none"
  frame.append(probe)
  const read = (property: string, value: string) => {
    probe.style.setProperty(property, value)
    return getComputedStyle(probe).getPropertyValue(property)
  }
  const readLength = (value: string) => parseFloat(read("width", value)) || 0
  const base = SVG_THEMES[scheme]
  const toRgb = createColorReader()
  const colors = { ...base.colors }
  if (scheme === getOwnScheme(frame))
    for (const [name, token] of Object.entries({
      ...COLOR_TOKENS,
      // A note is a step up the ramp in the dark, as it is on the canvas.
      ...(scheme === "dark" ? { note: "var(--warning-surface-3)" } : {}),
    }))
      Object.assign(colors, { [name]: toRgb(read("color", token)) })
  const fonts = { ...base.fonts }
  for (const [name, token] of Object.entries(FONT_TOKENS))
    Object.assign(fonts, { [name]: read("font-family", token) })
  const text = { ...base.text }
  for (const name of TEXT_SIZES) {
    const size = readLength(`var(--type-${name}-size)`)
    const leading =
      parseFloat(
        getComputedStyle(probe).getPropertyValue(`--type-${name}-leading`)
      ) * size
    if (size > 0 && leading > 0) text[name] = { size, leading }
  }
  const scale = readLength("var(--density-12)") / 12 || base.scale
  const radius = readLength("var(--radius-surface)") || base.radius
  probe.remove()
  return { scheme, colors, fonts, text, radius, scale }
}

/** Measures with the fonts on the page. */
function createMeasure(): CanvasMeasureText | undefined {
  const context = getContext2d()
  if (!context) return undefined
  return (text, { family, size, weight }) => {
    context.font = `${weight} ${size}px ${family}`
    return context.measureText(text).width
  }
}

const drawnIcons = new WeakMap<object, string>()

/** An icon's own SVG, drawn once out of sight. */
function getIconMarkup(icon: React.ReactNode): string {
  if (typeof icon !== "object" || icon === null) return ""
  const known = drawnIcons.get(icon)
  if (known !== undefined) return known
  const holder = document.createElement("div")
  const root = createRoot(holder)
  flushSync(() => root.render(icon))
  const svg = holder.querySelector("svg")
  svg?.setAttribute("xmlns", "http://www.w3.org/2000/svg")
  const markup = svg ? new XMLSerializer().serializeToString(svg) : ""
  root.unmount()
  drawnIcons.set(icon, markup)
  return markup
}

function getFrame(source: CanvasExportSource): Element {
  const frame = "api" in source ? source.api.getFrame() : null
  return frame instanceof Element ? frame : document.documentElement
}

// MARK: What a file carries with it

async function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      // `readAsDataURL` gives text; the type allows for the other readers.
      resolve(typeof reader.result === "string" ? reader.result : "")
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable file."))
    reader.readAsDataURL(blob)
  })
}

async function fetchDataUrl(address: string): Promise<string | null> {
  try {
    const answer = await fetch(address)
    return answer.ok ? await toDataUrl(await answer.blob()) : null
  } catch {
    return null
  }
}

/** Whether a face's `unicode-range` has any of the letters. */
function hasLetters(range: string, letters: readonly number[]) {
  if (!range) return true
  return range.split(",").some((part) => {
    const [from = "", to = from] = part.trim().replace(/^U\+/i, "").split("-")
    const low = parseInt(from.replace(/\?/g, "0"), 16)
    const high = parseInt(to.replace(/\?/g, "F"), 16)
    return letters.some((letter) => letter >= low && letter <= high)
  })
}

/**
 * The page's own font faces for what's drawn, their files inside. A picture
 * is drawn apart from the page, where its fonts don't reach.
 */
async function getFontCss(families: readonly string[], text: string) {
  const names = new Set(
    families.flatMap((family) =>
      family.split(",").map((name) => name.trim().replace(/^["']|["']$/g, ""))
    )
  )
  const letters = [...new Set(text)].map((letter) => letter.codePointAt(0) ?? 0)
  const faces: { rule: CSSFontFaceRule; base: string }[] = []
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      // Another site's sheet can't be read.
      continue
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) continue
      const family = rule.style
        .getPropertyValue("font-family")
        .replace(/^["']|["']$/g, "")
      const range = rule.style.getPropertyValue("unicode-range")
      if (names.has(family) && hasLetters(range, letters))
        faces.push({ rule, base: sheet.href ?? document.baseURI })
    }
  }
  const css = await Promise.all(
    faces.map(async ({ rule, base }) => {
      const address = /url\(["']?([^"')]+)["']?\)/.exec(
        rule.style.getPropertyValue("src")
      )?.[1]
      const file = address
        ? address.startsWith("data:")
          ? address
          : await fetchDataUrl(new URL(address, base).href)
        : null
      return file
        ? rule.cssText.replace(/src:[^;}]*/, `src: url("${file}")`)
        : ""
    })
  )
  return css.join("")
}

type DrawOptions = Pick<
  CanvasExportOptions,
  "scheme" | "isTransparent" | "padding" | "scale"
>

/**
 * The drawing with its images inside it. A picture has its fonts too, and any
 * file has the look's handwriting, which no other computer would have.
 */
async function draw(
  source: CanvasFormatSource,
  frame: Element,
  { scheme, isTransparent, padding }: DrawOptions,
  isPicture: boolean
) {
  // Words are measured with the page's fonts, so they have to be there.
  await document.fonts?.ready
  const theme = readTheme(frame, scheme)
  const options: CanvasSvgOptions = {
    theme,
    isTransparent,
    padding,
    measureText: createMeasure(),
    getIcon: getIconMarkup,
  }
  const first = writeCanvasSvg(source, options)
  const notes: CanvasFormatNote[] = [...first.notes]
  const images = new Map<string, string>()
  await Promise.all(
    first.images.map(async (address) => {
      if (address.startsWith("data:")) return
      const image = await fetchDataUrl(address)
      if (image) images.set(address, image)
      else
        notes.push({
          message: `A picture from ${getHost(address)} isn't in the file: its site doesn't allow it.`,
        })
    })
  )
  const { sans, heading, mono, hand } = theme.fonts
  const families = [
    ...(isPicture ? [sans, heading, mono] : []),
    ...(source.kit.look?.font && hand ? [hand] : []),
  ]
  const css =
    families.length > 0
      ? await getFontCss(families, first.content.replace(/<[^>]+>/g, ""))
      : ""
  if (images.size === 0 && !css) return { ...first, notes }
  return { ...writeCanvasSvg(source, { ...options, images, css }), notes }
}

/** The most pixels a side or a whole picture may have before browsers give up. */
const LARGEST_SIDE = 8192
const LARGEST_AREA = 64_000_000

async function toPng(
  svg: { content: string; width: number; height: number },
  scale: number
) {
  const { width, height } = svg
  const share = Math.min(
    scale,
    LARGEST_SIDE / Math.max(width, height),
    Math.sqrt(LARGEST_AREA / (width * height))
  )
  const image = new Image()
  const address = URL.createObjectURL(
    new Blob([svg.content], { type: "image/svg+xml" })
  )
  try {
    image.src = address
    await image.decode()
    const context = getContext2d(
      Math.round(width * share),
      Math.round(height * share)
    )
    if (!context) throw new Error("This browser can't draw the picture.")
    const { canvas } = context
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/png")
  } finally {
    URL.revokeObjectURL(address)
  }
}

// MARK: Out and in

function getFormats(
  frame: () => Element,
  options: DrawOptions
): readonly CanvasFormat[] {
  const { scale = 2 } = options
  return [
    {
      id: "png",
      label: "PNG",
      description: "A picture",
      extension: "png",
      mimeType: "image/png",
      write: async (source) => {
        const svg = await draw(source, frame(), options, true)
        return { content: await toPng(svg, scale), notes: svg.notes }
      },
    },
    {
      id: "svg",
      label: "SVG",
      description: "A drawing, sharp at any size",
      extension: "svg",
      mimeType: "image/svg+xml",
      write: (source) => draw(source, frame(), options, false),
    },
    MERMAID,
    JSON_CANVAS,
    JSON_FORMAT,
  ]
}

/**
 * A canvas as a file: its own JSON, JSON Canvas, Mermaid, SVG, PNG, or a
 * format one of its kits adds. `notes` lists what the format couldn't hold.
 */
function exportCanvas(
  source: CanvasExportSource,
  options: CanvasExportOptions = {}
): Promise<CanvasExport> {
  return writeCanvas(
    source,
    getFormats(() => getFrame(source), options),
    options
  )
}

/** Saves an exported file to the person's downloads. */
async function saveCanvasFile({ content, fileName, mimeType }: CanvasExport) {
  const blob = content.startsWith("data:")
    ? await (await fetch(content)).blob()
    : new Blob([content], { type: mimeType })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  // The download has its own hold on the file by then.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

// MARK: Files people bring

const TEXT_FILE = /\.(json|canvas|mmd|mermaid|md|txt)$/i
const LARGEST_TEXT = 10 * 1024 * 1024

async function readPicture(file: File): Promise<CanvasPictureFile | null> {
  const preview = URL.createObjectURL(file)
  const image = new Image()
  image.src = preview
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(preview)
    return null
  }
  return {
    file,
    name: file.name.replace(/\.\w+$/, ""),
    width: image.naturalWidth,
    height: image.naturalHeight,
    preview,
    getInline: () => toDataUrl(file),
  }
}

async function readFile(file: unknown) {
  if (!(file instanceof File)) return null
  if (file.type.startsWith("image/")) {
    const picture = await readPicture(file)
    return picture && { picture }
  }
  const isText = file.type.startsWith("text/") || TEXT_FILE.test(file.name)
  if (!isText || file.size > LARGEST_TEXT) return null
  return { text: await file.text() }
}

function pickFiles(accept: string): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = accept
    input.multiple = accept !== "image/*"
    // On the page while it's open: a browser may drop one nothing holds.
    input.hidden = true
    const finish = () => {
      resolve([...(input.files ?? [])])
      input.remove()
    }
    input.addEventListener("change", finish)
    input.addEventListener("cancel", finish)
    document.body.append(input)
    input.click()
  })
}

// MARK: Pictures and links on the canvas

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

function createComponents({ labels, uploads, choosePicture }: CanvasMediaPort) {
  function useUpload(id: string) {
    const read = () => uploads.get(id)
    return React.useSyncExternalStore(uploads.subscribe, read, read)
  }

  /** A picture, or the way to one: choosing it, its upload, or trying again. */
  function CanvasImageNode({ id, data }: CanvasNodeProps) {
    const { api, isEditable } = useCanvas()
    const upload = useUpload(id)
    const source = getSafeImage(data.src)
    const [failed, setFailed] = React.useState<string | null>(null)
    const url = upload?.url
    // Put back by an undo or a redo, it's the node from before its picture came.
    React.useEffect(() => {
      if (!data.src && url)
        api.updateNodeData(id, { src: url }, { history: false })
    }, [api, id, data.src, url])
    const shown = source ?? upload?.url ?? upload?.preview
    const isWaiting = !source && upload !== undefined && !upload.url
    const isBroken = shown !== undefined && failed === shown
    return (
      <CanvasNode className="cn-canvas-image @container/canvas-image">
        {shown && !isBroken && (
          <img
            src={shown}
            alt={readText(data.alt)}
            draggable={false}
            data-waiting={isWaiting || undefined}
            onError={() => setFailed(shown)}
            className="cn-canvas-image-picture pointer-events-none size-full object-cover"
          />
        )}
        {(!shown || isBroken) && (
          <span className="cn-canvas-image-empty flex size-full flex-col items-center justify-center">
            {isEditable && choosePicture ? (
              <Button
                variant="outline"
                size="sm"
                className="nodrag nopan"
                onClick={() => void choosePicture(api, id)}
              >
                {ICONS.image}
                <span className="cn-canvas-image-words">{labels.choose}</span>
              </Button>
            ) : (
              <>
                {ICONS.image}
                <span className="cn-canvas-image-words">
                  {readText(data.alt) || labels.image}
                </span>
              </>
            )}
          </span>
        )}
        {isWaiting && (
          <span
            role={upload.error ? "alert" : undefined}
            className="cn-canvas-image-status absolute inset-x-0 bottom-0 flex items-center"
          >
            {upload.error ? (
              <>
                <span className="cn-canvas-image-words flex-1">
                  {upload.error}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="nodrag nopan"
                  onClick={() => uploads.retry(id)}
                >
                  {ICONS.retry}
                  <span className="cn-canvas-image-words">{labels.retry}</span>
                </Button>
              </>
            ) : (
              <Progress
                value={upload.progress}
                aria-label={labels.uploading}
                className="w-full"
              />
            )}
          </span>
        )}
      </CanvasNode>
    )
  }

  /** An address someone pasted: its name, its site and a way to open it. */
  function CanvasLinkNode({ data }: CanvasNodeProps) {
    const node = useCanvasNode()
    const url = getSafeLink(data.url)
    return (
      <CanvasNode className="cn-canvas-link">
        <CanvasNodeHeader>
          <CanvasNodeIcon>{ICONS.link}</CanvasNodeIcon>
          <span className="flex min-w-0 flex-1 flex-col">
            <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
            <CanvasNodeDescription className="cn-canvas-link-site truncate">
              {getLinkPlace(data) || labels.address}
            </CanvasNodeDescription>
          </span>
          {url && (
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={
                <a href={url} target="_blank" rel="noopener noreferrer" />
              }
              aria-label={`${labels.open}: ${node.name}`}
              className="nodrag nopan pointer-events-auto"
            >
              {ICONS.open}
            </Button>
          )}
        </CanvasNodeHeader>
      </CanvasNode>
    )
  }

  return { image: CanvasImageNode, link: CanvasLinkNode }
}

// MARK: The kit

const ICONS = {
  export: (
    <IconPlaceholder
      lucide="DownloadIcon"
      tabler="IconDownload"
      hugeicons="Download01Icon"
      phosphor="DownloadIcon"
      remixicon="RiDownloadLine"
      aria-hidden
    />
  ),
  import: (
    <IconPlaceholder
      lucide="UploadIcon"
      tabler="IconUpload"
      hugeicons="Upload01Icon"
      phosphor="UploadIcon"
      remixicon="RiUploadLine"
      aria-hidden
    />
  ),
  image: (
    <IconPlaceholder
      lucide="ImageIcon"
      tabler="IconPhoto"
      hugeicons="Image01Icon"
      phosphor="ImageIcon"
      remixicon="RiImageLine"
      aria-hidden
    />
  ),
  link: (
    <IconPlaceholder
      lucide="LinkIcon"
      tabler="IconLink"
      hugeicons="Link01Icon"
      phosphor="LinkIcon"
      remixicon="RiLinkM"
      aria-hidden
    />
  ),
  retry: (
    <IconPlaceholder
      lucide="RotateCcwIcon"
      tabler="IconRotate"
      hugeicons="Rotate01Icon"
      phosphor="ArrowCounterClockwiseIcon"
      remixicon="RiRestartLine"
      aria-hidden
    />
  ),
  open: (
    <IconPlaceholder
      lucide="ArrowUpRightIcon"
      tabler="IconArrowUpRight"
      hugeicons="ArrowUpRight01Icon"
      phosphor="ArrowUpRightIcon"
      remixicon="RiArrowRightUpLine"
      aria-hidden
    />
  ),
} satisfies Record<string, React.ReactNode>

type CanvasExportKitOptions = SharedKitOptions<File>

const isFile = (file: unknown) => file instanceof File

/**
 * Export and import for a canvas, with somewhere to keep pasted pictures:
 * `createExportKit({ onUpload })`.
 */
function createExportKit({
  onUpload,
  ...options
}: CanvasExportKitOptions = {}): CanvasKit {
  return createKit(
    {
      createComponents,
      icons: ICONS,
      formats: getFormats(() => document.documentElement, {}),
      exportCanvas,
      save: saveCanvasFile,
      readFile,
      pickFiles,
    },
    { ...options, onUpload: getUpload(onUpload, isFile) }
  )
}

/**
 * An Export menu, pasted and dropped files, pictures and links:
 * `<Canvas kits={[diagramKit, exportKit]} />`.
 */
const exportKit = createExportKit()

export {
  createExportKit,
  exportCanvas,
  exportKit,
  importCanvas,
  saveCanvasFile,
  type CanvasExport,
  type CanvasExportKitOptions,
  type CanvasExportLabels,
  type CanvasExportOptions,
  type CanvasFormat,
  type CanvasFormatId,
  type CanvasFormatNote,
  type CanvasImport,
  type CanvasImportOptions,
}
