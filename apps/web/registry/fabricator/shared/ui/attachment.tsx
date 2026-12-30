"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import {
  ATTACHMENT_FIT,
  ATTACHMENT_MAX_ZOOM,
  type AttachmentFile,
  type AttachmentKind,
  type AttachmentPoint,
  type AttachmentSize,
  type AttachmentView,
  clampAttachmentView,
  describeAttachment,
  formatAttachmentPosition,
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
} from "@/registry/bases/__base__/lib/attachment-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import { AudioPlayer } from "@/registry/bases/__base__/ui/audio-player"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// A file riding along with a message: a picture tile or a file chip (the
// look Chat Input's attachments share), or a row composed from its parts.
// Inside an AttachmentPreview each tile opens a full-screen dialog that
// pages through the group's files with the arrows and swipes, and zooms
// pictures with buttons, keys, the wheel, pinches and double clicks.

type AttachmentState = "idle" | "uploading" | "processing" | "error" | "done"

const attachmentVariants = cva(
  "cn-attachment cn-attachment-drawn group/attachment relative flex max-w-full min-w-0 shrink-0 flex-wrap border",
  {
    variants: {
      size: {
        default: "cn-attachment-size-default",
        sm: "cn-attachment-size-sm",
        xs: "cn-attachment-size-xs",
      },
      orientation: {
        horizontal: "cn-attachment-orientation-horizontal items-center",
        vertical: "cn-attachment-orientation-vertical flex-col",
      },
    },
  }
)

type PreviewEntry = {
  id: string
  file: AttachmentFile
  element: HTMLElement | null
}

type PreviewStore = ReturnType<typeof createPreviewStore>

const NO_ENTRIES: PreviewEntry[] = []

// The tiles inside a preview, in document order. Tiles write themselves in
// on every render; only a change the preview shows wakes it.
function createPreviewStore() {
  const entries = new Map<string, PreviewEntry>()
  const listeners = new Set<() => void>()
  let snapshot = NO_ENTRIES
  const emit = () => {
    snapshot = [...entries.values()].sort((a, b) => {
      if (!a.element || !b.element) return 0
      return a.element.compareDocumentPosition(b.element) &
        Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1
    })
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
    set(entry: PreviewEntry) {
      const previous = entries.get(entry.id)
      entries.set(entry.id, entry)
      if (
        !previous ||
        previous.element !== entry.element ||
        !isSameAttachmentFile(previous.file, entry.file)
      )
        emit()
    },
    remove(id: string) {
      if (entries.delete(id)) emit()
    },
  }
}

const AttachmentPreviewContext = React.createContext<{
  store: PreviewStore
  open: (id: string) => void
} | null>(null)

// What a tile's parts need from it: the file, and how to open it.
const AttachmentItemContext = React.createContext<{
  label: string | undefined
  open: (() => void) | undefined
}>({ label: undefined, open: undefined })

/** For a tile drawn by hand: opens its file, inside an `AttachmentPreview`. */
function useAttachment() {
  const { open } = React.use(AttachmentItemContext)
  return { open }
}

function useMergedRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return React.useCallback(
    (node: T | null) => {
      for (const ref of refs) {
        if (typeof ref === "function") ref(node)
        else if (ref) ref.current = node
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    refs
  )
}

type AttachmentProps = React.ComponentProps<"div"> &
  VariantProps<typeof attachmentVariants> & {
    state?: AttachmentState
    /**
     * The file. With no children the attachment draws it: an image as a
     * picture tile, anything else as a chip with its icon, name and size.
     * Inside an `AttachmentPreview` it opens in the preview.
     */
    file?: AttachmentFile
    /** Shows a remove button on the tile's corner, on hover, focus and touch. */
    onRemove?: () => void
  }

function Attachment({
  className,
  state = "done",
  size = "default",
  orientation = "horizontal",
  file,
  onRemove,
  children,
  ref,
  ...props
}: AttachmentProps) {
  const preview = React.use(AttachmentPreviewContext)
  const id = React.useId()
  const element = React.useRef<HTMLDivElement | null>(null)
  const mergedRef = useMergedRefs(ref, element)
  const isRegistered = Boolean(preview && file)

  React.useLayoutEffect(() => {
    if (!preview || !file) return
    preview.store.set({ id, file, element: element.current })
  })
  React.useLayoutEffect(() => {
    if (!preview || !isRegistered) return
    return () => preview.store.remove(id)
  }, [preview, id, isRegistered])

  const label = file ? getAttachmentLabel(file) : undefined
  const item = React.useMemo(
    () => ({
      label,
      open: preview && isRegistered ? () => preview.open(id) : undefined,
    }),
    [label, preview, isRegistered, id]
  )
  const isDrawn = file !== undefined && children === undefined
  const kind = isDrawn
    ? isAttachmentThumbnail(file)
      ? "image"
      : "file"
    : undefined
  const isBusy = state === "uploading" || state === "processing"

  return (
    <AttachmentItemContext value={item}>
      <div
        ref={mergedRef}
        data-slot="attachment"
        data-state={state}
        data-size={size}
        data-orientation={orientation}
        data-kind={kind}
        data-preview={item.open ? "" : undefined}
        title={isDrawn ? label : undefined}
        aria-busy={isBusy || undefined}
        className={cn(attachmentVariants({ size, orientation }), className)}
        {...props}
      >
        {isDrawn ? (
          <AttachmentDrawn
            file={file}
            label={label ?? file.name}
            state={state}
            orientation={orientation ?? "horizontal"}
          />
        ) : (
          children
        )}
        {isDrawn && item.open && (
          <AttachmentTrigger aria-label={`Open ${label}`} />
        )}
        {onRemove && !isBusy && (
          <AttachmentRemove
            aria-label={`Remove ${label ?? "attachment"}`}
            onClick={onRemove}
          />
        )}
      </div>
    </AttachmentItemContext>
  )
}

function AttachmentKindIcon({ kind }: { kind: AttachmentKind }) {
  switch (kind) {
    case "image":
    case "svg":
      return (
        <IconPlaceholder
          lucide="ImageIcon"
          tabler="IconPhoto"
          hugeicons="ImageIcon"
          phosphor="ImageIcon"
          remixicon="RiImageLine"
          aria-hidden
        />
      )
    case "video":
      return (
        <IconPlaceholder
          lucide="VideoIcon"
          tabler="IconVideo"
          hugeicons="Video01Icon"
          phosphor="VideoCameraIcon"
          remixicon="RiVidiconLine"
          aria-hidden
        />
      )
    case "audio":
      return (
        <IconPlaceholder
          lucide="MusicIcon"
          tabler="IconMusic"
          hugeicons="MusicNote01Icon"
          phosphor="MusicNoteIcon"
          remixicon="RiMusic2Line"
          aria-hidden
        />
      )
    case "pdf":
      return (
        <IconPlaceholder
          lucide="FileTextIcon"
          tabler="IconFileDescription"
          hugeicons="File01Icon"
          phosphor="FileTextIcon"
          remixicon="RiFileTextLine"
          aria-hidden
        />
      )
    default:
      return (
        <IconPlaceholder
          lucide="FileIcon"
          tabler="IconFile"
          hugeicons="File01Icon"
          phosphor="FileIcon"
          remixicon="RiFileLine"
          aria-hidden
        />
      )
  }
}

// The tile drawn from `file`: a picture, or a chip with its icon, name and
// what it is. A busy picture dims under a spinner; a busy chip spins in its
// icon's place and shimmers its name.
function AttachmentDrawn({
  file,
  label,
  state,
  orientation,
}: {
  file: AttachmentFile
  label: string
  state: AttachmentState
  orientation: "horizontal" | "vertical"
}) {
  const kind = getAttachmentKind(file)
  const isBusy = state === "uploading" || state === "processing"
  const spinner = (
    <Spinner
      aria-label={`${state === "processing" ? "Processing" : "Uploading"} ${label}`}
    />
  )
  if (isAttachmentThumbnail(file)) {
    return (
      <>
        <AttachmentMedia variant="image">
          <img
            src={file.thumbnail ?? file.src}
            alt={label}
            draggable={false}
            loading="lazy"
            decoding="async"
          />
        </AttachmentMedia>
        {(kind === "video" || kind === "audio") && (
          <span
            data-slot="attachment-badge"
            aria-hidden
            className="cn-attachment-badge pointer-events-none absolute inset-0 m-auto flex items-center justify-center"
          >
            <IconPlaceholder
              lucide="PlayIcon"
              tabler="IconPlayerPlay"
              hugeicons="PlayIcon"
              phosphor="PlayIcon"
              remixicon="RiPlayFill"
            />
          </span>
        )}
        {isBusy && (
          <span
            data-slot="attachment-progress"
            className="cn-attachment-progress pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
          >
            {spinner}
          </span>
        )}
      </>
    )
  }
  const description = describeAttachment(file)
  return (
    <>
      <AttachmentMedia>
        {isBusy ? spinner : <AttachmentKindIcon kind={kind} />}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{label}</AttachmentTitle>
        {description && orientation === "horizontal" && (
          <AttachmentDescription>{description}</AttachmentDescription>
        )}
      </AttachmentContent>
    </>
  )
}

const attachmentMediaVariants = cva(
  "cn-attachment-media relative flex aspect-square shrink-0 items-center justify-center overflow-hidden [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        icon: "cn-attachment-media-variant-icon",
        image:
          "cn-attachment-media-variant-image *:[img]:aspect-square *:[img]:w-full *:[img]:object-cover",
      },
    },
    defaultVariants: {
      variant: "icon",
    },
  }
)

function AttachmentMedia({
  className,
  variant = "icon",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof attachmentMediaVariants>) {
  return (
    <div
      data-slot="attachment-media"
      data-variant={variant}
      className={cn(attachmentMediaVariants({ variant }), className)}
      {...props}
    />
  )
}

function AttachmentContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-content"
      className={cn(
        "cn-attachment-content max-w-full min-w-0 flex-1",
        className
      )}
      {...props}
    />
  )
}

function AttachmentTitle({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="attachment-title"
      className={cn(
        "cn-attachment-title block max-w-full min-w-0 truncate group-data-[state=processing]/attachment:motion-shimmer group-data-[state=uploading]/attachment:motion-shimmer",
        className
      )}
      {...props}
    />
  )
}

function AttachmentDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="attachment-description"
      className={cn(
        "cn-attachment-description block max-w-full min-w-0 truncate",
        className
      )}
      {...props}
    />
  )
}

function AttachmentActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-actions"
      className={cn(
        "cn-attachment-actions flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

function AttachmentAction({
  className,
  variant,
  size = "icon-xs",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="attachment-action"
      variant={variant ?? "ghost"}
      size={size}
      className={cn("cn-attachment-action", className)}
      {...props}
    />
  )
}

/** A small round remove button on the tile's corner. Name it after the file. */
function AttachmentRemove({
  className,
  children,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="attachment-remove"
      className={cn(
        "cn-attachment-remove absolute z-20 flex items-center justify-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
          aria-hidden
        />
      )}
    </button>
  )
}

function AttachmentTrigger({
  className,
  render,
  type,
  onClick,
  ...props
}: useRender.ComponentProps<"button">) {
  const item = React.use(AttachmentItemContext)
  // Inside a preview it opens the tile's file; a trigger rendered as a link
  // or given a click handler of its own keeps it.
  const opensPreview = item.open !== undefined && !render
  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        type: render ? type : (type ?? "button"),
        "aria-haspopup": opensPreview ? "dialog" : undefined,
        onClick: (event) => {
          onClick?.(event)
          if (opensPreview && !event.defaultPrevented) item.open?.()
        },
        className: cn(
          "cn-attachment-trigger absolute inset-0 z-10 outline-none",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "attachment-trigger",
    },
  })
}

function AttachmentGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="attachment-group"
      className={cn(
        "cn-attachment-group flex min-w-0 scroll-fade-x snap-x snap-mandatory scrollbar-none overflow-x-auto overscroll-x-contain *:data-[slot=attachment]:flex-none *:data-[slot=attachment]:snap-start",
        className
      )}
      {...props}
    />
  )
}

function useControlled<T>(
  value: T | undefined,
  initial: T,
  onChange: ((value: T) => void) | undefined
) {
  const [inner, setInner] = React.useState(initial)
  const isControlled = value !== undefined
  const set = React.useCallback(
    (next: T) => {
      if (!isControlled) setInner(next)
      onChange?.(next)
    },
    [isControlled, onChange]
  )
  return [isControlled ? value : inner, set] as const
}

type AttachmentPreviewProps = {
  children?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Which attachment shows, counted in document order. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
}

/**
 * Makes every `Attachment` with a `file` inside it open a full-screen
 * preview that pages through them all.
 */
function AttachmentPreview({
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
}: AttachmentPreviewProps) {
  const [store] = React.useState(createPreviewStore)
  const entries = React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => NO_ENTRIES
  )
  const [open, setOpen] = useControlled(openProp, defaultOpen, onOpenChange)
  const [index, setIndex] = useControlled(
    indexProp,
    defaultIndex,
    onIndexChange
  )
  const [origin, setOrigin] = React.useState<string | null>(null)

  const context = React.useMemo(
    () => ({
      store,
      open: (id: string) => {
        const position = store.getSnapshot().findIndex((e) => e.id === id)
        if (position < 0) return
        setOrigin(id)
        setIndex(position)
        setOpen(true)
      },
    }),
    [store, setIndex, setOpen]
  )

  const count = entries.length
  const current = Math.min(Math.max(index, 0), Math.max(count - 1, 0))
  const popupRef = React.useRef<HTMLDivElement | null>(null)
  const bodyRef = React.useRef<HTMLDivElement | null>(null)
  // The file showing (focus returns to its tile) and how to fly it home,
  // kept by the body, which mounts with each opening.
  const shown = React.useRef<PreviewEntry | undefined>(undefined)
  const flyBack = React.useRef<(() => void) | null>(null)

  return (
    <AttachmentPreviewContext value={context}>
      {children}
      <Dialog
        open={open && count > 0}
        onOpenChange={(next) => {
          if (!next) {
            flyBack.current?.()
            setOrigin(null)
          }
          setOpen(next)
        }}
      >
        <DialogContent
          ref={popupRef}
          showCloseButton={false}
          data-slot="attachment-preview"
          initialFocus={bodyRef}
          finalFocus={() => getTileFocus(shown.current) ?? true}
          className="cn-attachment-preview flex flex-col overflow-hidden"
        >
          {count > 0 && (
            <AttachmentPreviewBody
              ref={bodyRef}
              popupRef={popupRef}
              shownRef={shown}
              flyBackRef={flyBack}
              entries={entries}
              index={current}
              origin={origin}
              onIndexChange={setIndex}
              onClose={() => {
                flyBack.current?.()
                setOrigin(null)
                setOpen(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </AttachmentPreviewContext>
  )
}

/** The element focus returns to and the picture flies back into. */
function getTile(entry: PreviewEntry | undefined) {
  const element = entry?.element
  if (!element?.isConnected) return null
  return element
}

function getTileFocus(entry: PreviewEntry | undefined) {
  const tile = getTile(entry)
  return (
    tile?.querySelector<HTMLElement>("[data-slot=attachment-trigger]") ?? tile
  )
}

function getTilePicture(entry: PreviewEntry | undefined) {
  const tile = getTile(entry)
  return tile?.querySelector<HTMLElement>("img") ?? null
}

function isOnScreen(rect: DOMRect) {
  return (
    rect.width > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  )
}

function readMotion(element: Element, token: "enter" | "exit") {
  if (isMotionReduced()) return null
  const style = getComputedStyle(element)
  const duration = getAttachmentDuration(
    style.getPropertyValue(
      token === "enter" ? "--motion-dialog" : "--motion-dialog-exit"
    ),
    style.getPropertyValue("--motion-scale")
  )
  if (duration <= 0) return null
  const easing = style
    .getPropertyValue(
      token === "enter" ? "--motion-ease-enter" : "--motion-ease-exit"
    )
    .trim()
  return { duration, easing: easing || "ease-out" }
}

/**
 * Keyframes that carry a picture between a tile's crop and its own box: a
 * uniform scale so it never stretches, clipped to the tile's square and
 * corner.
 */
function getFlight(tile: HTMLElement, picture: HTMLElement) {
  const from = tile.getBoundingClientRect()
  const to = picture.getBoundingClientRect()
  if (!isOnScreen(from) || to.width === 0 || to.height === 0) return null
  const scale = Math.max(from.width / to.width, from.height / to.height)
  const insetX = Math.max(0, (to.width - from.width / scale) / 2)
  const insetY = Math.max(0, (to.height - from.height / scale) / 2)
  const radius =
    Number.parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0
  const dx = from.left + from.width / 2 - (to.left + to.width / 2)
  const dy = from.top + from.height / 2 - (to.top + to.height / 2)
  return {
    tile: {
      opacity: 1,
      transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
      clipPath: `inset(${insetY}px ${insetX}px round ${radius / scale}px)`,
    },
    open: {
      opacity: 1,
      transform: "translate(0px, 0px) scale(1)",
      clipPath: `inset(0px 0px round ${
        Number.parseFloat(getComputedStyle(picture).borderTopLeftRadius) || 0
      }px)`,
    },
  }
}

type Gesture =
  | { type: "pan"; start: AttachmentPoint; view: AttachmentView }
  | {
      type: "pinch"
      distance: number
      middle: AttachmentPoint
      view: AttachmentView
    }
  | { type: "swipe"; start: AttachmentPoint; time: number }

const ZOOMABLE = new Set<AttachmentKind>(["image", "svg"])

function AttachmentPreviewBody({
  ref,
  popupRef,
  shownRef,
  flyBackRef,
  entries,
  index,
  origin,
  onIndexChange,
  onClose,
}: {
  ref: React.Ref<HTMLDivElement>
  popupRef: React.RefObject<HTMLDivElement | null>
  shownRef: React.RefObject<PreviewEntry | undefined>
  flyBackRef: React.RefObject<(() => void) | null>
  entries: PreviewEntry[]
  index: number
  origin: string | null
  onIndexChange: (index: number) => void
  /** Closes the preview, as Escape does. */
  onClose: () => void
}) {
  const entry = entries[index]
  shownRef.current = entry
  const count = entries.length
  const file = entry?.file ?? { name: "" }
  const label = getAttachmentLabel(file)
  const kind = getAttachmentKind(file)
  const isZoomable = ZOOMABLE.has(kind) && Boolean(file.src)
  const description = describeAttachment(file)
  const position = formatAttachmentPosition(index, count)

  const stageRef = React.useRef<HTMLDivElement | null>(null)
  const mediaRef = React.useRef<HTMLDivElement | null>(null)
  const pictureRef = React.useRef<HTMLImageElement | null>(null)

  const [view, setView] = React.useState<AttachmentView>(ATTACHMENT_FIT)
  const [natural, setNatural] = React.useState<AttachmentSize | null>(null)
  const [stage, setStage] = React.useState<{
    outer: AttachmentSize
    inner: AttachmentSize
  }>({ outer: { width: 0, height: 0 }, inner: { width: 0, height: 0 } })
  const [isGesturing, setIsGesturing] = React.useState(false)
  const [swipeX, setSwipeX] = React.useState(0)
  const [direction, setDirection] = React.useState<"next" | "previous">("next")
  const [hasFailed, setHasFailed] = React.useState(false)

  // A new file starts fitted, loading and unfailed.
  const [shownId, setShownId] = React.useState(entry?.id)
  if (shownId !== entry?.id) {
    setShownId(entry?.id)
    setView(ATTACHMENT_FIT)
    setNatural(null)
    setHasFailed(false)
    setSwipeX(0)
  }

  const content = React.useMemo(
    () =>
      natural
        ? getAttachmentFitSize(natural, stage.inner, {
            upscale: kind === "svg",
          })
        : { width: 0, height: 0 },
    [natural, stage.inner, kind]
  )

  // The latest geometry for listeners that outlive a render.
  const latest = React.useRef({ view, content, stage: stage.outer })
  latest.current = { view, content, stage: stage.outer }

  React.useLayoutEffect(() => {
    const element = stageRef.current
    if (!element) return
    const measure = () => {
      const style = getComputedStyle(element)
      const padX =
        Number.parseFloat(style.paddingLeft) +
        Number.parseFloat(style.paddingRight)
      const padY =
        Number.parseFloat(style.paddingTop) +
        Number.parseFloat(style.paddingBottom)
      const outer = { width: element.clientWidth, height: element.clientHeight }
      setStage({
        outer,
        inner: {
          width: Math.max(0, outer.width - padX),
          height: Math.max(0, outer.height - padY),
        },
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const go = React.useCallback(
    (move: "previous" | "next" | "first" | "last") => {
      const next = moveAttachmentIndex(index, count, move)
      if (next === index) return
      setDirection(next > index ? "next" : "previous")
      onIndexChange(next)
    },
    [index, count, onIndexChange]
  )

  const zoomTo = React.useCallback((scale: number, focus?: AttachmentPoint) => {
    setView((current) =>
      zoomAttachmentView(
        current,
        scale,
        focus,
        latest.current.content,
        latest.current.stage
      )
    )
  }, [])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || isImeComposing(event.nativeEvent)) return
    const target = event.target as HTMLElement
    // The players seek with the arrows and fields take their own keys.
    if (
      target.closest(
        "input, textarea, select, [contenteditable], [role=slider], [data-slot=video-player], [data-slot=audio-player]"
      )
    )
      return
    const action = getAttachmentKeyAction(event)
    if (!action) return
    if (action === "zoom-in" || action === "zoom-out" || action === "reset") {
      event.preventDefault()
      if (!isZoomable) return
      if (action === "reset") setView(ATTACHMENT_FIT)
      else
        zoomTo(
          stepAttachmentZoom(view.scale, action === "zoom-in" ? "in" : "out")
        )
      return
    }
    event.preventDefault()
    go(action)
  }

  // Cmd or Ctrl with the wheel (a trackpad pinch) zooms at the pointer; the
  // wheel alone pans a zoomed picture. Not passive, so the page never zooms.
  React.useEffect(() => {
    const element = stageRef.current
    if (!element || !isZoomable) return
    let settle = 0
    const toStage = (x: number, y: number) => {
      const rect = element.getBoundingClientRect()
      return {
        x: x - (rect.left + rect.width / 2),
        y: y - (rect.top + rect.height / 2),
      }
    }
    const handleWheel = (event: WheelEvent) => {
      const { view: current, content: box, stage: room } = latest.current
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        setView(
          zoomAttachmentView(
            current,
            current.scale * getAttachmentWheelScale(event.deltaY),
            toStage(event.clientX, event.clientY),
            box,
            room
          )
        )
      } else if (current.scale > 1) {
        event.preventDefault()
        setView(
          clampAttachmentView(
            {
              ...current,
              x: current.x - event.deltaX,
              y: current.y - event.deltaY,
            },
            box,
            room
          )
        )
      } else return
      setIsGesturing(true)
      window.clearTimeout(settle)
      settle = window.setTimeout(() => setIsGesturing(false), 120)
    }
    // Safari pinches a trackpad through gesture events instead.
    let gestureStart = 1
    const handleGestureStart = (event: Event) => {
      event.preventDefault()
      gestureStart = latest.current.view.scale
    }
    const handleGestureChange = (event: Event) => {
      event.preventDefault()
      const gesture = event as Event & {
        scale: number
        clientX: number
        clientY: number
      }
      const { view: current, content: box, stage: room } = latest.current
      setView(
        zoomAttachmentView(
          current,
          gestureStart * gesture.scale,
          toStage(gesture.clientX, gesture.clientY),
          box,
          room
        )
      )
    }
    element.addEventListener("wheel", handleWheel, { passive: false })
    element.addEventListener("gesturestart", handleGestureStart)
    element.addEventListener("gesturechange", handleGestureChange)
    return () => {
      window.clearTimeout(settle)
      element.removeEventListener("wheel", handleWheel)
      element.removeEventListener("gesturestart", handleGestureStart)
      element.removeEventListener("gesturechange", handleGestureChange)
    }
  }, [isZoomable])

  const pointers = React.useRef(new Map<number, AttachmentPoint>())
  const gesture = React.useRef<Gesture | null>(null)
  const lastTap = React.useRef<{ time: number; point: AttachmentPoint } | null>(
    null
  )
  // What the press started on: the picture zooms, the empty stage around
  // the file closes, anything else (a card, a player) keeps the click.
  const pressed = React.useRef<"picture" | "backdrop" | null>(null)

  /** Whether a target is the empty stage around the file. */
  const isBackdrop = (target: EventTarget) =>
    target === stageRef.current || target === mediaRef.current

  const toStagePoint = (event: { clientX: number; clientY: number }) => {
    const rect = stageRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: event.clientX - (rect.left + rect.width / 2),
      y: event.clientY - (rect.top + rect.height / 2),
    }
  }

  const startGesture = () => {
    const points = [...pointers.current.values()]
    if (points.length >= 2 && isZoomable) {
      const [a, b] = points as [AttachmentPoint, AttachmentPoint]
      gesture.current = {
        type: "pinch",
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view,
      }
      setSwipeX(0)
    } else if (points.length === 1) {
      const start = points[0]!
      gesture.current =
        view.scale > 1
          ? { type: "pan", start, view }
          : { type: "swipe", start, time: performance.now() }
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      event.button !== 0 ||
      (event.target as HTMLElement).closest("button, a")
    )
      return
    if (pointers.current.size === 0) {
      pressed.current =
        event.target === pictureRef.current
          ? "picture"
          : isBackdrop(event.target)
            ? "backdrop"
            : null
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, toStagePoint(event))
    startGesture()
    setIsGesturing(true)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    const point = toStagePoint(event)
    pointers.current.set(event.pointerId, point)
    const current = gesture.current
    if (!current) return
    if (current.type === "pan") {
      setView(
        clampAttachmentView(
          {
            ...current.view,
            x: current.view.x + point.x - current.start.x,
            y: current.view.y + point.y - current.start.y,
          },
          content,
          stage.outer
        )
      )
    } else if (current.type === "pinch") {
      const [a, b] = [...pointers.current.values()] as [
        AttachmentPoint,
        AttachmentPoint,
      ]
      if (!a || !b) return
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const zoomed = zoomAttachmentView(
        current.view,
        current.view.scale * (distance / current.distance),
        current.middle,
        content,
        stage.outer
      )
      setView(
        clampAttachmentView(
          {
            ...zoomed,
            x: zoomed.x + middle.x - current.middle.x,
            y: zoomed.y + middle.y - current.middle.y,
          },
          content,
          stage.outer
        )
      )
    } else if (count > 1) {
      // The picture follows a sideways drag, resisting past either end.
      const dx = point.x - current.start.x
      const atEnd = (dx > 0 && index === 0) || (dx < 0 && index === count - 1)
      setSwipeX(atEnd ? dx / 3 : dx)
    }
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointers.current.get(event.pointerId)
    if (!start) return
    const point = toStagePoint(event)
    pointers.current.delete(event.pointerId)
    const current = gesture.current
    if (current?.type === "swipe") {
      const dx = point.x - current.start.x
      const dy = point.y - current.start.y
      const elapsed = Math.max(1, performance.now() - current.time)
      const move =
        count > 1
          ? getAttachmentSwipe({
              dx,
              dy,
              velocity: Math.abs(dx) / elapsed,
              width: stage.outer.width,
            })
          : null
      setSwipeX(0)
      // A cancelled press (a scroll or the system taking it) never clicks.
      const isTap = event.type !== "pointercancel" && Math.hypot(dx, dy) < 6
      if (move) go(move)
      else if (isTap && pressed.current === "backdrop") onClose()
      else if (isTap && pressed.current === "picture" && isZoomable) {
        // A click zooms in at the point at once; a finger double-taps, so
        // a single tap stays free for the controls.
        const toggle = () =>
          setView((value) =>
            toggleAttachmentZoom(
              value,
              point,
              content,
              stage.outer,
              natural ?? undefined
            )
          )
        const now = performance.now()
        const previous = lastTap.current
        if (event.pointerType === "mouse") {
          lastTap.current = null
          toggle()
        } else if (
          previous &&
          now - previous.time < 320 &&
          Math.hypot(point.x - previous.point.x, point.y - previous.point.y) <
            24
        ) {
          lastTap.current = null
          toggle()
        } else lastTap.current = { time: now, point }
      }
    } else if (current?.type === "pan") {
      const moved = Math.hypot(
        point.x - current.start.x,
        point.y - current.start.y
      )
      if (moved < 6 && event.type !== "pointercancel") {
        // Zoomed, a click anywhere fits the picture again; a finger
        // double-taps.
        const now = performance.now()
        const previous = lastTap.current
        if (
          event.pointerType === "mouse" ||
          (previous && now - previous.time < 320)
        ) {
          lastTap.current = null
          setView(ATTACHMENT_FIT)
        } else lastTap.current = { time: now, point }
      }
    }
    gesture.current = null
    if (pointers.current.size === 0) pressed.current = null
    if (pointers.current.size > 0) startGesture()
    else setIsGesturing(false)
  }

  // The picture grows out of the tile it opened from, and shrinks back into
  // whichever tile is showing when it closes. Reduced motion only fades.
  const hasFlown = React.useRef(false)
  React.useLayoutEffect(() => {
    if (hasFlown.current || !natural || content.width === 0) return
    hasFlown.current = true
    const picture = pictureRef.current
    const popup = popupRef.current
    if (!picture || !popup || entry?.id !== origin) return
    const tile = getTilePicture(entry) ?? getTile(entry)
    const motion = readMotion(popup, "enter")
    if (!tile || !motion) return
    const flight = getFlight(tile, picture)
    if (!flight) return
    picture.animate([flight.tile, flight.open], {
      duration: motion.duration,
      easing: motion.easing,
    })
  }, [natural, content.width, entry, origin, popupRef])

  const flyBack = () => {
    const picture = pictureRef.current
    const popup = popupRef.current
    if (!picture || !popup) return
    const tile = getTilePicture(entry)
    const motion = readMotion(popup, "exit")
    if (!tile || !motion) return
    const flight = getFlight(tile, picture)
    if (!flight) return
    // Its wrapper stays opaque while the surface fades around it.
    if (picture.parentElement) picture.parentElement.dataset.flying = ""
    picture.animate(
      [
        { opacity: 1, transform: getComputedStyle(picture).transform },
        flight.tile,
      ],
      { duration: motion.duration, easing: motion.easing, fill: "forwards" }
    )
  }

  flyBackRef.current = flyBack

  // A bitmap's level is against its own pixels; a drawing has none, so its
  // level is against the fitted size.
  const percent =
    kind !== "svg" && natural && natural.width > 0
      ? Math.round(((content.width * view.scale) / natural.width) * 100)
      : Math.round(view.scale * 100)
  const isZoomed = view.scale > 1

  return (
    <div
      ref={ref}
      tabIndex={-1}
      data-slot="attachment-preview-body"
      onKeyDown={handleKeyDown}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      <div
        data-slot="attachment-preview-header"
        className="cn-attachment-preview-header flex min-w-0 shrink-0 items-center"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <DialogTitle className="cn-attachment-preview-title truncate">
            {label}
          </DialogTitle>
          <DialogDescription className="cn-attachment-preview-description truncate">
            {count > 1
              ? `${position}${description ? ` · ${description}` : ""}`
              : (description ?? "Attachment")}
          </DialogDescription>
        </div>
        <div
          data-slot="attachment-preview-actions"
          className="cn-attachment-preview-actions flex shrink-0 items-center"
        >
          {isZoomable && (
            <div
              role="group"
              aria-label="Zoom"
              data-slot="attachment-preview-zoom"
              className="cn-attachment-preview-zoom flex items-center"
            >
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Zoom out"
                disabled={!isZoomed}
                onClick={() => zoomTo(stepAttachmentZoom(view.scale, "out"))}
              >
                <IconPlaceholder
                  lucide="ZoomOutIcon"
                  tabler="IconZoomOut"
                  hugeicons="ZoomOutAreaIcon"
                  phosphor="MagnifyingGlassMinusIcon"
                  remixicon="RiZoomOutLine"
                />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Reset zoom, ${percent}%`}
                disabled={!isZoomed}
                onClick={() => setView(ATTACHMENT_FIT)}
                className="cn-attachment-preview-zoom-level"
              >
                {percent}%
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Zoom in"
                disabled={view.scale >= ATTACHMENT_MAX_ZOOM}
                onClick={() => zoomTo(stepAttachmentZoom(view.scale, "in"))}
              >
                <IconPlaceholder
                  lucide="ZoomInIcon"
                  tabler="IconZoomIn"
                  hugeicons="ZoomInAreaIcon"
                  phosphor="MagnifyingGlassPlusIcon"
                  remixicon="RiZoomInLine"
                />
              </Button>
            </div>
          )}
          {file.src && (
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<a href={file.src} download={file.name || true} />}
              aria-label={`Download ${label}`}
            >
              <IconPlaceholder
                lucide="DownloadIcon"
                tabler="IconDownload"
                hugeicons="DownloadIcon"
                phosphor="DownloadIcon"
                remixicon="RiDownloadLine"
              />
            </Button>
          )}
          <DialogClose
            render={<Button variant="ghost" size="icon-sm" />}
            aria-label="Close"
          >
            <IconPlaceholder
              lucide="XIcon"
              tabler="IconX"
              hugeicons="Cancel01Icon"
              phosphor="XIcon"
              remixicon="RiCloseLine"
            />
          </DialogClose>
        </div>
      </div>
      <div
        ref={stageRef}
        data-slot="attachment-preview-stage"
        data-kind={kind}
        data-zoomable={isZoomable || undefined}
        data-zoomed={isZoomed || undefined}
        data-gesturing={isGesturing || undefined}
        className="cn-attachment-preview-stage relative min-h-0 flex-1 overflow-hidden select-none"
        onPointerDown={
          isZoomable || kind === "pdf" || kind === "file"
            ? handlePointerDown
            : undefined
        }
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        // Players keep their own presses; a click beside one closes.
        onClick={
          isZoomable || kind === "pdf" || kind === "file"
            ? undefined
            : (event) => {
                if (isBackdrop(event.target)) onClose()
              }
        }
      >
        <div
          ref={mediaRef}
          key={entry?.id}
          data-slot="attachment-preview-media"
          data-direction={entry?.id === origin ? undefined : direction}
          data-origin={entry?.id === origin && isZoomable ? "" : undefined}
          className="cn-attachment-preview-media absolute inset-0 flex items-center justify-center"
          style={{
            transform: swipeX ? `translateX(${swipeX}px)` : undefined,
          }}
        >
          {isZoomable && !hasFailed ? (
            <>
              <img
                ref={pictureRef}
                src={file.src}
                alt={label}
                draggable={false}
                data-slot="attachment-preview-image"
                data-kind={kind}
                data-loaded={natural ? "" : undefined}
                onLoad={(event) => {
                  const image = event.currentTarget
                  setNatural({
                    width: image.naturalWidth || 1000,
                    height: image.naturalHeight || 1000,
                  })
                }}
                onError={() => setHasFailed(true)}
                className="cn-attachment-preview-image absolute inset-0 m-auto max-w-none"
                style={{
                  width: content.width || undefined,
                  height: content.height || undefined,
                  transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
                }}
              />
              {!natural && (
                <Spinner
                  aria-label={`Loading ${label}`}
                  className="cn-attachment-preview-spinner"
                />
              )}
            </>
          ) : kind === "video" && file.src ? (
            <VideoPlayer
              src={file.src}
              poster={file.thumbnail}
              title={label}
              className="cn-attachment-preview-video"
            />
          ) : kind === "audio" && file.src ? (
            <AudioPlayer
              src={file.src}
              title={label}
              artwork={file.thumbnail}
              className="cn-attachment-preview-audio"
            />
          ) : (
            <AttachmentPreviewCard
              file={file}
              kind={kind}
              label={label}
              description={description}
              hasFailed={hasFailed}
            />
          )}
        </div>
        {count > 1 && (
          <>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous attachment"
              disabled={index === 0}
              onClick={() => go("previous")}
              className="cn-attachment-preview-previous absolute inset-y-0 my-auto"
            >
              <IconPlaceholder
                lucide="ChevronLeftIcon"
                tabler="IconChevronLeft"
                hugeicons="ArrowLeft01Icon"
                phosphor="CaretLeftIcon"
                remixicon="RiArrowLeftSLine"
              />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next attachment"
              disabled={index === count - 1}
              onClick={() => go("next")}
              className="cn-attachment-preview-next absolute inset-y-0 my-auto"
            >
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
              />
            </Button>
          </>
        )}
      </div>
      {count > 1 && (
        <AttachmentPreviewStrip
          entries={entries}
          index={index}
          onSelect={(next) => {
            setDirection(next > index ? "next" : "previous")
            onIndexChange(next)
          }}
        />
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {count > 1 ? `${label}, ${position}` : ""}
      </p>
    </div>
  )
}

function AttachmentPreviewCard({
  file,
  kind,
  label,
  description,
  hasFailed,
}: {
  file: AttachmentFile
  kind: AttachmentKind
  label: string
  description: string | undefined
  hasFailed: boolean
}) {
  return (
    <div
      data-slot="attachment-preview-card"
      className="cn-attachment-preview-card flex flex-col items-center text-center"
    >
      <div
        data-slot="attachment-preview-card-icon"
        className="cn-attachment-preview-card-icon flex items-center justify-center"
      >
        <AttachmentKindIcon kind={kind} />
      </div>
      <div className="flex max-w-full min-w-0 flex-col">
        <p className="cn-attachment-preview-card-title truncate">{label}</p>
        <p className="cn-attachment-preview-card-description">
          {hasFailed
            ? "This preview couldn't load."
            : file.src
              ? (description ?? "No preview for this file.")
              : "No preview for this file."}
        </p>
      </div>
      {file.src && (
        <div className="cn-attachment-preview-card-actions flex flex-wrap items-center justify-center">
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href={file.src} target="_blank" rel="noreferrer" />}
          >
            <IconPlaceholder
              lucide="ExternalLinkIcon"
              tabler="IconExternalLink"
              hugeicons="LinkSquare02Icon"
              phosphor="ArrowSquareOutIcon"
              remixicon="RiExternalLinkLine"
              data-icon="inline-start"
            />
            Open
          </Button>
          <Button
            nativeButton={false}
            render={<a href={file.src} download={file.name || true} />}
          >
            <IconPlaceholder
              lucide="DownloadIcon"
              tabler="IconDownload"
              hugeicons="DownloadIcon"
              phosphor="DownloadIcon"
              remixicon="RiDownloadLine"
              data-icon="inline-start"
            />
            Download
          </Button>
        </div>
      )}
    </div>
  )
}

function AttachmentPreviewStrip({
  entries,
  index,
  onSelect,
}: {
  entries: PreviewEntry[]
  index: number
  onSelect: (index: number) => void
}) {
  const strip = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [index])
  return (
    <div
      ref={strip}
      role="group"
      aria-label="Attachments"
      data-slot="attachment-preview-strip"
      className="cn-attachment-preview-strip flex shrink-0 scroll-fade-x scrollbar-none overflow-x-auto"
    >
      {entries.map((item, position) => {
        const picture = isAttachmentThumbnail(item.file)
          ? (item.file.thumbnail ?? item.file.src)
          : undefined
        const name = getAttachmentLabel(item.file)
        return (
          <button
            key={item.id}
            type="button"
            data-slot="attachment-preview-thumbnail"
            aria-label={name}
            aria-current={position === index ? "true" : undefined}
            onClick={() => onSelect(position)}
            className="cn-attachment-preview-thumbnail relative flex shrink-0 items-center justify-center overflow-hidden"
          >
            {picture ? (
              <img
                src={picture}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="size-full object-cover"
              />
            ) : (
              <AttachmentKindIcon kind={getAttachmentKind(item.file)} />
            )}
          </button>
        )
      })}
    </div>
  )
}

export {
  Attachment,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
  AttachmentTrigger,
  AttachmentRemove,
  AttachmentPreview,
  useAttachment,
  type AttachmentFile,
  type AttachmentPreviewProps,
}
