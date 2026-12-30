// Files for React Native: what only a phone can do for
// lib/canvas-export-model.ts. It reads the theme's colours, turns the SVG into
// a PNG out of sight, hands files to the share sheet, and draws the pictures
// and links people paste. The formats themselves are shared with the website.
//
// Picking a file and saving to a folder need native modules, which stay the
// app's choice: give the kit `onPickFiles` and `onExport`.
import * as React from "react"
import {
  ArrowUpRightIcon,
  DownloadIcon,
  type IconData,
  ImageIcon,
  LinkIcon,
  RotateCcwIcon,
  UploadIcon,
} from "@fabricator-ui/icons-react-native"
import { Image, Linking, Platform, Share, View } from "react-native"
import { type Svg, SvgXml } from "react-native-svg"
import { useCSSVariable } from "uniwind"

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
} from "@/registry/fabricator/shared/lib/canvas-export-model"
import {
  type CanvasFormat,
  type CanvasFormatNote,
  type CanvasFormatSource,
} from "@/registry/fabricator/shared/lib/canvas-format"
import { type CanvasKit } from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  getSafeImage,
  getSafeLink,
} from "@/registry/fabricator/shared/lib/canvas-safety"
import {
  type CanvasSvgTheme,
  escapeXml,
  SVG_THEMES,
  writeCanvasSvg,
} from "@/registry/fabricator/shared/lib/canvas-svg"
import {
  useCanvasScheme,
  useClassColor,
} from "@/registry/native/lib/canvas-color"
import { useLookFont } from "@/registry/native/lib/canvas-look-font"
import { CanvasPicture } from "@/registry/native/lib/canvas-picture"
import { Button } from "@/registry/native/ui/button"
import {
  type CanvasApi,
  CanvasNode,
  CanvasNodeDescription,
  CanvasNodeHeader,
  CanvasNodeIcon,
  type CanvasNodeProps,
  CanvasNodeTitle,
  useCanvas,
  useCanvasNode,
} from "@/registry/native/ui/canvas"
import { Progress } from "@/registry/native/ui/progress"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** What a picker answers with, as expo-image-picker's and expo-document-picker's assets are. */
type CanvasPickedFile = {
  uri: string
  name?: string | null
  mimeType?: string | null
  width?: number
  height?: number
  /** The picture itself, for one that stays in the document. */
  base64?: string | null
}

type CanvasExportKitOptions = SharedKitOptions<CanvasPickedFile> & {
  /**
   * Opens the app's picker for files of a kind, such as `image/*`. Without it
   * there's no way to choose a picture, only to paste one's address.
   */
  onPickFiles?: (accept: string) => Promise<readonly CanvasPickedFile[]>
}

// MARK: The theme and the pictures of a canvas

type CanvasStage = {
  getTheme: () => CanvasSvgTheme
  toPng: (svg: string, width: number, height: number) => Promise<string>
}

/** What each canvas on screen is drawn with, while the kit is on it. */
const stages = new WeakMap<CanvasApi, CanvasStage>()

type Picture = {
  svg: string
  width: number
  height: number
  onDone: (data: string) => void
}

/** Reads the theme, and holds an SVG out of sight while it becomes a picture. */
function CanvasExportStage() {
  const { api } = useCanvas()
  const theme = useSvgTheme()
  const latest = React.useRef(theme)
  const [pictures, setPictures] = React.useState<readonly Picture[]>([])
  React.useLayoutEffect(() => {
    latest.current = theme
  })
  React.useLayoutEffect(() => {
    stages.set(api, {
      getTheme: () => latest.current,
      toPng: (svg, width, height) =>
        new Promise((resolve) => {
          const picture: Picture = {
            svg,
            width,
            height,
            onDone: (data) => {
              setPictures((all) => all.filter((item) => item !== picture))
              resolve(`data:image/png;base64,${data}`)
            },
          }
          setPictures((all) => [...all, picture])
        }),
    })
    return () => {
      stages.delete(api)
    }
  }, [api])
  const [picture] = pictures
  if (!picture) return null
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute top-0 left-0 size-px overflow-hidden opacity-0"
    >
      <CanvasDrawing key={picture.svg} picture={picture} />
    </View>
  )
}

function CanvasDrawing({ picture }: { picture: Picture }) {
  const { svg, width, height, onDone } = picture
  const drawing = React.useRef<Svg | null>(null)
  // Drawn once it's laid out, and its pictures get a moment to come in.
  const read = () =>
    setTimeout(
      () =>
        drawing.current?.toDataURL((data) => onDone(data), { width, height }),
      svg.includes("<image") ? PICTURE_WAIT : 32
    )
  // `override` is how a prop reaches the drawing itself, a ref too.
  return (
    <SvgXml
      xml={svg}
      override={{ ref: drawing, width, height, onLayout: read }}
    />
  )
}

/** How long pictures inside a drawing take to be decoded, in milliseconds. */
const PICTURE_WAIT = 400

function useSvgTheme(): CanvasSvgTheme {
  const scheme = useCanvasScheme()
  const base = SVG_THEMES[scheme]
  const own = base.colors
  const colors = {
    background: useClassColor("text-background", own.background),
    surface: useClassColor("text-surface-3", own.surface),
    wash: useClassColor("text-hover", own.wash),
    note: useClassColor(
      "text-warning-surface-1 dark:text-warning-surface-3",
      own.note
    ),
    line: useClassColor("text-foreground/50", own.line),
    hairline: useClassColor("text-foreground/12", own.hairline),
    foreground: useClassColor("text-foreground", own.foreground),
    muted: useClassColor("text-muted-foreground", own.muted),
    primary: useClassColor("text-primary", own.primary),
    onPrimary: useClassColor("text-primary-foreground", own.onPrimary),
    secondary: useClassColor("text-secondary", own.secondary),
    info: useClassColor("text-info-mark", own.info),
    success: useClassColor("text-success-mark", own.success),
    warning: useClassColor("text-warning-mark", own.warning),
    destructive: useClassColor("text-destructive-mark", own.destructive),
  }
  const [sans, heading] = useCSSVariable(["--font-sans", "--font-heading"])
  // The one family React Native has for it, without the web's stand-ins.
  const hand = useLookFont(useCanvas().kit.look)
  const fonts = {
    ...base.fonts,
    hand: hand ?? (typeof sans === "string" ? sans : base.fonts.sans),
    ...(typeof sans === "string" ? { sans } : {}),
    ...(typeof heading === "string" ? { heading } : {}),
  }
  return { ...base, colors, fonts }
}

function getStage(source: CanvasExportSource) {
  return "api" in source ? stages.get(source.api) : undefined
}

// MARK: Out

type DrawOptions = Pick<
  CanvasExportOptions,
  "scheme" | "isTransparent" | "padding" | "scale"
>

function isIconData(data: unknown): data is IconData {
  return (
    typeof data === "object" &&
    data !== null &&
    Array.isArray(Reflect.get(data, "node"))
  )
}

/**
 * An icon as SVG text. Fabricator's icons carry the data they're drawn from;
 * another library's can't be read outside a view, so its tile stays empty.
 */
function getIconMarkup(icon: React.ReactNode): string {
  if (!React.isValidElement<{ data?: unknown }>(icon)) return ""
  const { type, props } = icon
  const data =
    props.data ??
    (typeof type === "function" ? Reflect.get(type, "data") : undefined)
  if (!isIconData(data)) return ""
  const paint =
    data.paint === "fill"
      ? `fill="currentColor"`
      : `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`
  const shapes = data.node.map(([tag, attributes]) => {
    const written = Object.entries(attributes).map(
      ([name, value]) =>
        ` ${name.replace(/[A-Z]/g, "-$&").toLowerCase()}="${escapeXml(value)}"`
    )
    return `<${tag}${written.join("")}/>`
  })
  return `<svg viewBox="0 0 24 24" ${paint}>${shapes.join("")}</svg>`
}

/** The drawing with its pictures inside it. */
async function draw(
  source: CanvasFormatSource,
  stage: CanvasStage | undefined,
  { scheme, isTransparent, padding }: DrawOptions
) {
  const shown = stage?.getTheme() ?? SVG_THEMES.light
  // The scheme that isn't on is drawn in Fabricator's own colours for it.
  const theme = scheme && scheme !== shown.scheme ? SVG_THEMES[scheme] : shown
  const options = {
    theme,
    isTransparent,
    padding,
    getIcon: getIconMarkup,
  }
  const first = writeCanvasSvg(source, options)
  const notes: CanvasFormatNote[] = [...first.notes]
  const images = new Map<string, string>()
  await Promise.all(
    first.images.map(async (address) => {
      if (address.startsWith("data:")) return
      const image = await toDataUrl(address).catch(() => "")
      if (image) images.set(address, image)
      else
        notes.push({
          message: `A picture from ${getHost(address)} isn't in the file: it couldn't be loaded.`,
        })
    })
  )
  return images.size === 0
    ? { ...first, notes }
    : { ...writeCanvasSvg(source, { ...options, images }), notes }
}

/** The most pixels a side of a picture may have before a phone gives up. */
const LARGEST_SIDE = 4096

function getFormats(
  stage: CanvasStage | undefined,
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
        if (!stage)
          throw new Error(
            "A picture is drawn by a canvas on screen: export from its controller, with the export kit in its kits."
          )
        const { content, notes, width, height } = await draw(
          source,
          stage,
          options
        )
        const share = Math.min(scale, LARGEST_SIDE / Math.max(width, height))
        return {
          content: await stage.toPng(
            content,
            Math.round(width * share),
            Math.round(height * share)
          ),
          notes,
        }
      },
    },
    {
      id: "svg",
      label: "SVG",
      description: "A drawing, sharp at any size",
      extension: "svg",
      mimeType: "image/svg+xml",
      write: (source) => draw(source, stage, options),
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
  return writeCanvas(source, getFormats(getStage(source), options), options)
}

/**
 * Opens the share sheet with an exported file. Android shares text only, so a
 * picture there needs `onExport` and a file of the app's own.
 */
async function saveCanvasFile({ content, fileName }: CanvasExport) {
  const isPicture = content.startsWith("data:")
  if (isPicture && Platform.OS === "android")
    throw new Error(
      "Android's share sheet takes text only. Write the picture to a file in onExport and share that."
    )
  await Share.share(
    isPicture
      ? { url: content, title: fileName }
      : { message: content, title: fileName },
    { subject: fileName }
  )
}

// MARK: Files people bring

async function toDataUrl(uri: string): Promise<string> {
  const answer = await fetch(uri)
  if (!answer.ok && !uri.startsWith("file:")) throw new Error("Not found.")
  const blob = await answer.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "")
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable file."))
    reader.readAsDataURL(blob)
  })
}

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|heic|avif)$/i

function isPickedFile(file: unknown): file is CanvasPickedFile {
  return (
    typeof file === "object" &&
    file !== null &&
    typeof Reflect.get(file, "uri") === "string"
  )
}

/** A picture's own size, for one whose picker didn't say. */
function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) =>
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve({ width: 0, height: 0 })
    )
  )
}

async function readFile(
  file: unknown
): Promise<{ picture: CanvasPictureFile } | { text: string } | null> {
  if (!isPickedFile(file)) return null
  const { uri, mimeType, base64 } = file
  const name = file.name ?? uri.split("/").at(-1) ?? ""
  const isImage = mimeType
    ? mimeType.startsWith("image/")
    : IMAGE_FILE.test(name)
  if (!isImage) return { text: await (await fetch(uri)).text() }
  const { width, height } =
    file.width && file.height
      ? { width: file.width, height: file.height }
      : await getImageSize(uri)
  return {
    picture: {
      file,
      name: name.replace(/\.\w+$/, ""),
      width,
      height,
      preview: uri,
      getInline: async () =>
        base64
          ? `data:${mimeType ?? "image/jpeg"};base64,${base64}`
          : toDataUrl(uri),
    },
  }
}

// MARK: Pictures and links on the canvas

function readText(value: unknown) {
  return typeof value === "string" ? value : ""
}

/** Narrower than this, a picture's buttons show their icon alone. */
const NARROW_PICTURE = 160

function createComponents({ labels, uploads, choosePicture }: CanvasMediaPort) {
  function useUpload(id: string) {
    const read = () => uploads.get(id)
    return React.useSyncExternalStore(uploads.subscribe, read, read)
  }

  /** A picture, or the way to one: choosing it, its upload, or trying again. */
  function CanvasImageNode({ id, data, width = 0 }: CanvasNodeProps) {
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
    const isNarrow = width > 0 && width < NARROW_PICTURE
    return (
      <CanvasNode className="cn-canvas-image">
        {/* The node's own shadow needs its overflow, so the picture is cut here. */}
        <View className="cn-canvas-image-frame grow overflow-hidden">
          {shown && !isBroken && (
            <CanvasPicture
              source={shown}
              label={readText(data.alt)}
              data-waiting={isWaiting}
              onError={() => setFailed(shown)}
              className="cn-canvas-image-picture absolute inset-0 size-full"
            />
          )}
          {(!shown || isBroken) && (
            <View className="cn-canvas-image-empty grow items-center justify-center">
              {isEditable && choosePicture ? (
                <Button
                  variant="outline"
                  size={isNarrow ? "icon-sm" : "sm"}
                  accessibilityLabel={labels.choose}
                  onPress={() => void choosePicture(api, id)}
                >
                  {ICONS.image}
                  {isNarrow ? null : labels.choose}
                </Button>
              ) : (
                <TextStyle className="cn-canvas-image-text">
                  {ICONS.image}
                  {!isNarrow && (
                    <Text numberOfLines={2} className="text-center">
                      {readText(data.alt) || labels.image}
                    </Text>
                  )}
                </TextStyle>
              )}
            </View>
          )}
          {isWaiting && (
            <View className="cn-canvas-image-status absolute inset-x-0 bottom-0 flex-row items-center justify-center">
              {upload.error ? (
                <>
                  {!isNarrow && (
                    <Text
                      accessibilityLiveRegion="assertive"
                      className="cn-canvas-image-error min-w-0 flex-1"
                    >
                      {upload.error}
                    </Text>
                  )}
                  <Button
                    variant="outline"
                    size={isNarrow ? "icon-sm" : "sm"}
                    accessibilityLabel={labels.retry}
                    onPress={() => uploads.retry(id)}
                  >
                    {ICONS.retry}
                    {isNarrow ? null : labels.retry}
                  </Button>
                </>
              ) : (
                <Progress
                  value={upload.progress}
                  accessibilityLabel={labels.uploading}
                  className="flex-1"
                />
              )}
            </View>
          )}
        </View>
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
          <View className="min-w-0 flex-1">
            <CanvasNodeTitle>{node.name}</CanvasNodeTitle>
            <CanvasNodeDescription numberOfLines={1}>
              {getLinkPlace(data) || labels.address}
            </CanvasNodeDescription>
          </View>
          {url && (
            <Button
              variant="ghost"
              size="icon-sm"
              role="link"
              accessibilityLabel={`${labels.open}: ${node.name}`}
              onPress={() => void Linking.openURL(url)}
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
  export: <DownloadIcon />,
  import: <UploadIcon />,
  image: <ImageIcon />,
  link: <LinkIcon />,
  retry: <RotateCcwIcon />,
  open: <ArrowUpRightIcon />,
}

/**
 * Export and import for a canvas, with the app's own picker and somewhere to
 * keep its pictures: `createExportKit({ onPickFiles, onUpload })`.
 */
function createExportKit({
  onPickFiles,
  onUpload,
  ...options
}: CanvasExportKitOptions = {}): CanvasKit {
  const formats = getFormats(undefined, {})
  // Android's share sheet takes no picture without a file.
  const isTextOnly = Platform.OS === "android" && !options.onExport
  return {
    ...createKit(
      {
        createComponents,
        icons: ICONS,
        formats: isTextOnly
          ? formats.filter(({ id }) => id !== "png")
          : formats,
        exportCanvas,
        save: saveCanvasFile,
        readFile,
        pickFiles: onPickFiles,
      },
      { ...options, onUpload: getUpload(onUpload, isPickedFile) }
    ),
    component: CanvasExportStage,
  }
}

/**
 * An Export menu, pasted pictures and links:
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
  type CanvasPickedFile,
}
