import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  FileIcon,
  FileTextIcon,
  ImageIcon,
  MusicIcon,
  PlayIcon,
  VideoIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@fabricator-ui/icons-react-native"
import * as DialogPrimitive from "@rn-primitives/dialog"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import {
  AccessibilityInfo,
  BackHandler,
  type GestureResponderEvent,
  Image,
  type LayoutChangeEvent,
  Linking,
  Pressable,
  ScrollView,
  View,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { SvgUri } from "react-native-svg"
import { useCSSVariable } from "uniwind"

import {
  ATTACHMENT_FIT,
  type AttachmentFile,
  type AttachmentKind,
  type AttachmentSize as AttachmentBox,
  type AttachmentView,
  clampAttachmentView,
  describeAttachment,
  formatAttachmentPosition,
  getAttachmentFitSize,
  getAttachmentKind,
  getAttachmentLabel,
  getAttachmentSwipe,
  isAttachmentThumbnail,
  isSameAttachmentFile,
  moveAttachmentIndex,
  stepAttachmentZoom,
  toggleAttachmentZoom,
  zoomAttachmentView,
} from "@/registry/fabricator/shared/lib/attachment-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  useMotion,
  usePressScale,
  useSurfaceAnimation,
} from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { PressWash } from "@/registry/native/lib/press-wash"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { AudioPlayer } from "@/registry/native/ui/audio-player"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogPortal,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Spinner } from "@/registry/native/ui/spinner"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

type AttachmentState = "idle" | "uploading" | "processing" | "error" | "done"

const attachmentVariants = cva(
  "cn-attachment relative max-w-full min-w-0 shrink-0 self-start border",
  {
    variants: {
      size: {
        default: "cn-attachment-size-default",
        sm: "cn-attachment-size-sm",
        xs: "cn-attachment-size-xs",
      },
      orientation: {
        horizontal:
          "cn-attachment-orientation-horizontal flex-row items-center",
        vertical: "cn-attachment-orientation-vertical flex-col",
      },
    },
  }
)

// A tile drawn from its file sizes itself by kind.
const attachmentDrawnVariants = cva("cn-attachment-drawn")

const attachmentTextVariants = cva("cn-attachment-text", {
  variants: {
    size: {
      default: "cn-attachment-text-size-default",
      sm: "cn-attachment-text-size-sm",
      xs: "cn-attachment-text-size-xs",
    },
  },
})

type AttachmentSize = NonNullable<
  VariantProps<typeof attachmentVariants>["size"]
>
type AttachmentOrientation = NonNullable<
  VariantProps<typeof attachmentVariants>["orientation"]
>

// React Native has no group-data-*: parts read these from here.
const AttachmentContext = React.createContext<{
  state: AttachmentState
  size: AttachmentSize
  orientation: AttachmentOrientation
  kind?: "image" | "file"
  /** Opens this attachment's file in the preview it's inside. */
  open?: () => void
}>({ state: "done", size: "default", orientation: "horizontal" })

/** For a tile drawn by hand: opens its file, inside an `AttachmentPreview`. */
function useAttachment() {
  const { open } = React.use(AttachmentContext)
  return { open }
}

function isPart(child: React.ReactNode, part: unknown) {
  return React.isValidElement(child) && child.type === part
}

type AttachmentProps = React.ComponentProps<typeof View> &
  VariantProps<typeof attachmentVariants> & {
    state?: "idle" | "uploading" | "processing" | "error" | "done"
    /**
     * The file. With no children the attachment draws it: an image as a
     * picture tile, anything else as a chip with its icon, name and size.
     * Inside an `AttachmentPreview` it opens in the preview.
     */
    file?: AttachmentFile
    /** Shows a remove button on the tile's corner. */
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
  ...props
}: AttachmentProps) {
  const preview = React.use(AttachmentPreviewContext)
  const id = React.useId()
  const isRegistered = Boolean(preview && file)
  React.useLayoutEffect(() => {
    if (preview && file) preview.store.set(id, file)
  })
  React.useLayoutEffect(() => {
    if (!preview || !isRegistered) return
    return () => preview.store.remove(id)
  }, [preview, id, isRegistered])

  const isDrawn = file !== undefined && children === undefined
  const kind = isDrawn
    ? isAttachmentThumbnail(file)
      ? ("image" as const)
      : ("file" as const)
    : undefined
  const label = file ? getAttachmentLabel(file) : undefined
  const isBusy = state === "uploading" || state === "processing"
  const parts = isDrawn
    ? [
        <AttachmentDrawn
          key="drawn"
          file={file}
          label={label ?? file.name}
          state={state}
          orientation={orientation ?? "horizontal"}
        />,
      ]
    : React.Children.toArray(children)
  const resolvedSize = size ?? "default"
  const resolvedOrientation = orientation ?? "horizontal"
  const hasMedia =
    isDrawn || parts.some((part) => isPart(part, AttachmentMedia))
  const hasContent =
    kind === "file" || parts.some((part) => isPart(part, AttachmentContent))
  const open = React.useMemo(
    () => (preview && isRegistered ? () => preview.open(id) : undefined),
    [preview, isRegistered, id]
  )
  const context = React.useMemo(
    () => ({
      state,
      size: resolvedSize,
      orientation: resolvedOrientation,
      kind,
      open,
    }),
    [state, resolvedSize, resolvedOrientation, kind, open]
  )
  return (
    <AttachmentContext value={context}>
      <TextStyle className={attachmentTextVariants({ size })}>
        <View
          data-slot="attachment"
          data-state={state}
          data-size={size}
          data-orientation={orientation}
          data-kind={kind}
          data-media={hasMedia}
          data-content={hasContent}
          data-end-inset={resolvedOrientation === "horizontal" && hasContent}
          aria-busy={isBusy || undefined}
          className={cn(
            attachmentVariants({ size, orientation }),
            isDrawn && attachmentDrawnVariants(),
            className
          )}
          {...props}
        >
          {isDrawn ? parts : renderTextChildren(parts)}
          {isDrawn && open && (
            <AttachmentTrigger aria-label={`Open ${label}`} />
          )}
          {onRemove && !isBusy && (
            <AttachmentRemove
              aria-label={`Remove ${label ?? "attachment"}`}
              onPress={onRemove}
            />
          )}
        </View>
      </TextStyle>
    </AttachmentContext>
  )
}

function AttachmentKindIcon({
  kind,
  size,
}: {
  kind: AttachmentKind
  size?: number
}) {
  const Icon =
    kind === "image" || kind === "svg"
      ? ImageIcon
      : kind === "video"
        ? VideoIcon
        : kind === "audio"
          ? MusicIcon
          : kind === "pdf"
            ? FileTextIcon
            : FileIcon
  return <Icon aria-hidden size={size} />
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
  orientation: AttachmentOrientation
}) {
  const kind = getAttachmentKind(file)
  const isBusy = state === "uploading" || state === "processing"
  const [badgeIcon] = useCSSVariable(["--density-icon-12"])
  const spinner = (
    <Spinner
      aria-label={`${state === "processing" ? "Processing" : "Uploading"} ${label}`}
    />
  )
  if (isAttachmentThumbnail(file)) {
    const uri = file.thumbnail ?? file.src
    return (
      <>
        <AttachmentMedia variant="image">
          {kind === "svg" && !file.thumbnail && uri ? (
            <SvgUri uri={uri} width="100%" height="100%" />
          ) : (
            <Image
              source={{ uri }}
              accessibilityLabel={label}
              resizeMode="cover"
            />
          )}
        </AttachmentMedia>
        {(kind === "video" || kind === "audio") && (
          <View
            pointerEvents="none"
            className="absolute inset-0 items-center justify-center"
          >
            <TextStyle className="cn-attachment-badge-text">
              <View
                data-slot="attachment-badge"
                aria-hidden
                className="cn-attachment-badge items-center justify-center"
              >
                <PlayIcon
                  aria-hidden
                  size={parseNumber(badgeIcon, 12)}
                  fill="currentColor"
                />
              </View>
            </TextStyle>
          </View>
        )}
        {isBusy && (
          <View
            data-slot="attachment-progress"
            pointerEvents="none"
            className="cn-attachment-progress absolute inset-0 z-10 items-center justify-center"
          >
            {spinner}
          </View>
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
        <AttachmentTitle className="cn-attachment-drawn-title">
          {label}
        </AttachmentTitle>
        {description && orientation === "horizontal" ? (
          <AttachmentDescription className="cn-attachment-drawn-description">
            {description}
          </AttachmentDescription>
        ) : null}
      </AttachmentContent>
    </>
  )
}

/** A small round remove button on the tile's corner. */
function AttachmentRemove({
  className,
  children,
  onPress,
  ...props
}: React.ComponentProps<typeof Pressable> & {
  className?: string
  children?: React.ReactNode
}) {
  const feedback = useFeedback()
  const [removeIcon] = useCSSVariable(["--density-icon-14"])
  return (
    <Pressable
      role="button"
      data-slot="attachment-remove"
      hitSlop={12}
      onPress={(event) => {
        feedback("tap")
        onPress?.(event)
      }}
      className={cn(
        "cn-attachment-remove absolute z-20 items-center justify-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-attachment-remove-text">
        {children ?? <XIcon aria-hidden size={parseNumber(removeIcon, 14)} />}
      </TextStyle>
    </Pressable>
  )
}

const attachmentMediaVariants = cva(
  "cn-attachment-media relative aspect-square shrink-0 items-center justify-center overflow-hidden",
  {
    variants: {
      variant: {
        icon: "cn-attachment-media-variant-icon",
        image: "cn-attachment-media-variant-image",
      },
    },
    defaultVariants: {
      variant: "icon",
    },
  }
)

const attachmentMediaTextVariants = cva("cn-attachment-media-text", {
  variants: {
    state: {
      idle: "",
      uploading: "",
      processing: "",
      error: "cn-attachment-media-text-state-error",
      done: "",
    },
  },
})

// The website's `opacity-60` on an image still on its way.
const DIMMED = 0.6

const MEDIA_ICON_TOKEN: Record<AttachmentSize, string> = {
  default: "--density-icon-16",
  sm: "--density-icon-16",
  xs: "--density-icon-14",
}

function AttachmentMedia({
  className,
  variant = "icon",
  style,
  children,
  ...props
}: React.ComponentProps<typeof View> &
  VariantProps<typeof attachmentMediaVariants>) {
  const { state, size, orientation, kind } = React.use(AttachmentContext)
  const isVertical = orientation === "vertical"
  const iconSize = parseNumber(
    useCSSVariable(isVertical ? "--density-24" : MEDIA_ICON_TOKEN[size]),
    16
  )
  // An image is dimmed until it's up, and clears on the move timing. A fade:
  // Reduce Motion keeps it, and Reanimated would jump it to the end.
  const targetOpacity =
    variant !== "image" || state === "idle" || state === "done" ? 1 : DIMMED
  const motion = useMotion("move")
  const opacity = useSharedValue(targetOpacity)
  React.useEffect(() => {
    opacity.value = withTiming(targetOpacity, {
      duration: motion.enterMs,
      easing: motion.moveEasing,
      reduceMotion: ReduceMotion.Never,
    })
  }, [motion, opacity, targetOpacity])
  const opacityStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))
  // Icons and spinners take their size as a prop, and an image has no size of
  // its own: the website sets both from here with `[&_svg]` and `*:[img]`.
  const content = React.Children.map(children, (child) => {
    if (
      !React.isValidElement<{ className?: string; size?: number }>(child) ||
      child.type === React.Fragment
    ) {
      return child
    }
    return variant === "image"
      ? React.cloneElement(child, {
          className: cn("size-full", child.props.className),
        })
      : React.cloneElement(child, { size: child.props.size ?? iconSize })
  })
  return (
    <TextStyle className={attachmentMediaTextVariants({ state })}>
      <Animated.View
        data-slot="attachment-media"
        data-variant={variant}
        data-state={state}
        data-layout={isVertical ? "vertical" : size}
        data-kind={kind}
        className={cn(attachmentMediaVariants({ variant }), className)}
        style={[opacityStyle, style]}
        {...props}
      >
        {renderTextChildren(content)}
      </Animated.View>
    </TextStyle>
  )
}

function AttachmentContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { orientation } = React.use(AttachmentContext)
  return (
    <View
      data-slot="attachment-content"
      data-orientation={orientation}
      className={cn(
        "cn-attachment-content max-w-full min-w-0 shrink grow",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function AttachmentTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { state } = React.use(AttachmentContext)
  const isBusy = state === "uploading" || state === "processing"
  const pulseStyle = usePulse(isBusy)
  return (
    <Animated.View style={pulseStyle}>
      <Text
        data-slot="attachment-title"
        numberOfLines={1}
        className={cn("cn-attachment-title", className)}
        {...props}
      />
    </Animated.View>
  )
}

function AttachmentDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { state } = React.use(AttachmentContext)
  return (
    <Text
      data-slot="attachment-description"
      data-state={state}
      numberOfLines={1}
      className={cn("cn-attachment-description", className)}
      {...props}
    />
  )
}

function AttachmentActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { orientation } = React.use(AttachmentContext)
  return (
    <View
      data-slot="attachment-actions"
      data-orientation={orientation}
      className={cn(
        "cn-attachment-actions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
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

// The pressed wash follows the tile's corners, which are larger when vertical.
const attachmentTriggerWashVariants = cva("cn-attachment-trigger-wash", {
  variants: {
    orientation: {
      horizontal: "",
      vertical: "cn-attachment-trigger-wash-vertical",
    },
  },
})

// What a row reaches past its own height to make a full touch target. A vertical
// attachment is taller than one at every size.
const TRIGGER_SLOP: Record<AttachmentSize, number> = {
  default: 2,
  sm: 5,
  xs: 9,
}

function AttachmentTrigger({
  className,
  render,
  asChild,
  children,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: React.ComponentProps<typeof Pressable> &
  RenderProps & { className?: string; children?: React.ReactNode }) {
  const { orientation, size, open } = React.use(AttachmentContext)
  const feedback = useFeedback()
  const press = usePressScale()
  const slop = orientation === "horizontal" ? TRIGGER_SLOP[size] : 0
  const shared = {
    "data-slot": "attachment-trigger",
    role: "button" as const,
    hitSlop: { top: slop, bottom: slop },
    className: cn("cn-attachment-trigger absolute inset-0 z-10", className),
    // Inside an AttachmentPreview it opens the attachment's file there.
    onPress: (event: GestureResponderEvent) => {
      feedback("tap")
      onPress?.(event)
      if (open && !render && !event.isDefaultPrevented()) open()
    },
    ...props,
  }
  const slotted = renderSlot(
    { render, asChild },
    shared,
    render ? renderTextChildren(children ?? render.props.children) : children
  )
  return (
    slotted ?? (
      <Pressable
        {...shared}
        onPressIn={(event) => {
          press.onPressIn()
          onPressIn?.(event)
        }}
        onPressOut={(event) => {
          press.onPressOut()
          onPressOut?.(event)
        }}
      >
        <PressWash
          press={press}
          className={attachmentTriggerWashVariants({ orientation })}
        />
        {renderTextChildren(children)}
      </Pressable>
    )
  )
}

const attachmentGroupVariants = cva("cn-attachment-group flex-row")

function AttachmentGroup({
  className,
  contentContainerClassName,
  children,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  return (
    <ScrollView
      data-slot="attachment-group"
      horizontal
      showsHorizontalScrollIndicator={false}
      className={cn("min-w-0 grow-0", className)}
      contentContainerClassName={attachmentGroupVariants({
        className: contentContainerClassName,
      })}
      {...props}
    >
      {renderTextChildren(children)}
    </ScrollView>
  )
}

// MARK: Preview

type PreviewEntry = { id: string; file: AttachmentFile; order: number }

const NO_ENTRIES: PreviewEntry[] = []

// The attachments inside one preview, in the order they first rendered:
// React mounts siblings in order, which is the order they read on screen.
function createPreviewStore() {
  let entries = NO_ENTRIES
  let next = 0
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => entries,
    set(id: string, file: AttachmentFile) {
      const existing = entries.find((entry) => entry.id === id)
      if (existing && isSameAttachmentFile(existing.file, file)) return
      if (existing) {
        entries = entries.map((entry) =>
          entry.id === id ? { ...entry, file } : entry
        )
      } else {
        next += 1
        entries = [...entries, { id, file, order: next }].sort(
          (a, b) => a.order - b.order
        )
      }
      emit()
    },
    remove(id: string) {
      if (!entries.some((entry) => entry.id === id)) return
      entries = entries.filter((entry) => entry.id !== id)
      emit()
    },
  }
}

const AttachmentPreviewContext = React.createContext<{
  store: ReturnType<typeof createPreviewStore>
  open: (id: string) => void
} | null>(null)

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
  /** Which attachment shows, counted in the order they render. */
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
    store.getSnapshot
  )
  const [open, setOpen] = useControlled(openProp, defaultOpen, onOpenChange)
  const [index, setIndex] = useControlled(
    indexProp,
    defaultIndex,
    onIndexChange
  )
  const context = React.useMemo(
    () => ({
      store,
      open: (id: string) => {
        const position = store.getSnapshot().findIndex((e) => e.id === id)
        if (position < 0) return
        setIndex(position)
        setOpen(true)
      },
    }),
    [store, setIndex, setOpen]
  )
  const count = entries.length
  const current = Math.min(Math.max(index, 0), Math.max(count - 1, 0))
  const isOpen = open && count > 0

  return (
    <AttachmentPreviewContext value={context}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        {isOpen && (
          <AttachmentPreviewBody
            entries={entries}
            index={current}
            onIndexChange={setIndex}
            onClose={() => setOpen(false)}
          />
        )}
      </Dialog>
    </AttachmentPreviewContext>
  )
}

function AttachmentPreviewBody({
  entries,
  index,
  onIndexChange,
  onClose,
}: {
  entries: PreviewEntry[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const [gutterToken] = useCSSVariable(["--density-16"])
  const gutter = parseNumber(gutterToken, 16)
  // The whole screen fades in; the file grows from a little smaller.
  const surface = useSurfaceAnimation("dialog", { scale: 1 })
  const media = useSurfaceAnimation("dialog")
  const feedback = useFeedback()
  const entry = entries[index]
  const file = entry?.file
  const count = entries.length
  const label = file ? getAttachmentLabel(file) : ""
  const kind = file ? getAttachmentKind(file) : "file"
  const isZoomable = Boolean(file?.src) && (kind === "image" || kind === "svg")
  const [view, setView] = React.useState<AttachmentView>(ATTACHMENT_FIT)
  const [natural, setNatural] = React.useState<AttachmentBox | null>(null)
  const [stage, setStage] = React.useState<AttachmentBox>({
    width: 0,
    height: 0,
  })
  const [hasFailed, setHasFailed] = React.useState(false)
  const position = formatAttachmentPosition(index, count)
  const description = file ? describeAttachment(file) : ""

  // Each file starts at fit.
  const [shownId, setShownId] = React.useState(entry?.id)
  if (shownId !== entry?.id) {
    setShownId(entry?.id)
    setView(ATTACHMENT_FIT)
    setNatural(null)
    setHasFailed(false)
  }

  React.useEffect(() => {
    if (kind !== "image" || !file?.src) return
    let isCurrent = true
    Image.getSize(
      file.src,
      (width, height) => {
        if (isCurrent) setNatural({ width, height })
      },
      () => {
        if (isCurrent) setHasFailed(true)
      }
    )
    return () => {
      isCurrent = false
    }
  }, [file?.src, kind])

  // Screen readers hear which file shows as it changes.
  React.useEffect(() => {
    if (label)
      AccessibilityInfo.announceForAccessibility(`${label}, ${position}`)
  }, [label, position])

  React.useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onClose()
        return true
      }
    )
    return () => subscription.remove()
  }, [onClose])

  const content =
    kind === "svg"
      ? getAttachmentFitSize({ width: 1, height: 1 }, stage, { upscale: true })
      : natural
        ? getAttachmentFitSize(natural, stage)
        : { width: 0, height: 0 }

  const go = (move: "previous" | "next") => {
    const next = moveAttachmentIndex(index, count, move)
    if (next === index) return
    feedback("tap")
    onIndexChange(next)
  }

  // The view lives in shared values so a pinch or pan follows the hand on
  // the UI thread; state keeps the settled view for the buttons and label.
  const motion = useMotion("move")
  const scale = useSharedValue(1)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const swipe = useSharedValue(0)
  const timing = React.useMemo(
    () => ({
      duration: motion.isOff ? 0 : motion.enterMs,
      easing: motion.moveEasing,
      reduceMotion: ReduceMotion.Never,
    }),
    [motion]
  )
  const settle = React.useCallback(
    (next: AttachmentView, animate = true) => {
      setView(next)
      scale.value = animate ? withTiming(next.scale, timing) : next.scale
      x.value = animate ? withTiming(next.x, timing) : next.x
      y.value = animate ? withTiming(next.y, timing) : next.y
    },
    [scale, x, y, timing]
  )
  React.useEffect(() => {
    scale.value = 1
    x.value = 0
    y.value = 0
    swipe.value = 0
  }, [entry?.id, scale, x, y, swipe])

  const startView = useSharedValue(ATTACHMENT_FIT)
  const startFocus = useSharedValue({ x: 0, y: 0 })
  const toCentre = (point: { x: number; y: number }) => {
    "worklet"
    return {
      x: point.x - gutter - stage.width / 2,
      y: point.y - gutter - stage.height / 2,
    }
  }
  // Letting go settles here too, so nothing waits for React; the state behind
  // the buttons and the label follows.
  const settleHere = () => {
    "worklet"
    const next = clampAttachmentView(
      { scale: scale.get(), x: x.get(), y: y.get() },
      content,
      stage
    )
    scale.set(withTiming(next.scale, timing))
    x.set(withTiming(next.x, timing))
    y.set(withTiming(next.y, timing))
    runOnJS(setView)(next)
  }

  const pinch = Gesture.Pinch()
    .enabled(isZoomable)
    .onStart((event) => {
      startView.set({ scale: scale.get(), x: x.get(), y: y.get() })
      startFocus.set(toCentre({ x: event.focalX, y: event.focalY }))
    })
    .onUpdate((event) => {
      const from = startView.get()
      const next = zoomAttachmentView(
        from,
        from.scale * event.scale,
        startFocus.get(),
        content,
        stage
      )
      scale.set(Math.max(from.scale * event.scale, 0.8))
      x.set(next.x)
      y.set(next.y)
    })
    .onEnd(settleHere)

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(8)
    .onStart(() => {
      startView.set({ scale: scale.get(), x: x.get(), y: y.get() })
    })
    .onUpdate((event) => {
      const from = startView.get()
      if (from.scale > 1) {
        x.set(from.x + event.translationX)
        y.set(from.y + event.translationY)
        return
      }
      // At fit a sideways drag pages, resisting past either end.
      const isEnd =
        (event.translationX > 0 && index === 0) ||
        (event.translationX < 0 && index === count - 1)
      swipe.set(isEnd ? event.translationX / 3 : event.translationX)
    })
    .onEnd((event) => {
      if (startView.get().scale > 1) {
        settleHere()
        return
      }
      const move = getAttachmentSwipe({
        dx: event.translationX,
        dy: event.translationY,
        velocity: event.velocityX / 1000,
        width: stage.width,
      })
      swipe.set(withTiming(0, timing))
      if (move) runOnJS(go)(move)
    })

  const doubleTap = Gesture.Tap()
    .runOnJS(true)
    .numberOfTaps(2)
    .maxDistance(24)
    .enabled(isZoomable)
    .onEnd((event) => {
      settle(
        toggleAttachmentZoom(
          view,
          toCentre({ x: event.x, y: event.y }),
          content,
          stage,
          kind === "svg" ? undefined : (natural ?? undefined)
        )
      )
    })

  // A tap on the empty stage around a picture closes the preview, as on
  // the website; a tap on the picture waits for its double tap.
  const backdropTap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(10)
    .enabled(isZoomable)
    .onEnd((event) => {
      const point = toCentre({ x: event.x, y: event.y })
      const isOutside =
        Math.abs(point.x - view.x) > (content.width * view.scale) / 2 ||
        Math.abs(point.y - view.y) > (content.height * view.scale) / 2
      if (isOutside) onClose()
    })

  const gesture = Gesture.Simultaneous(
    pinch,
    Gesture.Race(pan, Gesture.Exclusive(doubleTap, backdropTap))
  )

  const mediaStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipe.value }],
  }))
  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
  }))

  const percent = Math.round(
    (kind === "svg" || !natural || natural.width === 0
      ? view.scale
      : (content.width * view.scale) / natural.width) * 100
  )
  const isZoomed = view.scale > 1

  return (
    <DialogPortal>
      <DialogPrimitive.Overlay
        aria-modal
        className="absolute inset-0"
        closeOnPress={false}
      >
        <Animated.View
          entering={surface.entering}
          exiting={surface.exiting}
          className="absolute inset-0"
        >
          <TextStyle className="cn-attachment-preview-text">
            <DialogPrimitive.Content
              data-slot="attachment-preview"
              className="cn-attachment-preview flex-1"
              style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
            >
              <View data-slot="attachment-preview-body" className="flex-1">
                <View
                  data-slot="attachment-preview-header"
                  className="cn-attachment-preview-header flex-row items-center"
                >
                  <View className="min-w-0 flex-1">
                    <DialogTitle
                      numberOfLines={1}
                      className="cn-attachment-preview-title"
                    >
                      {label}
                    </DialogTitle>
                    <DialogDescription
                      numberOfLines={1}
                      className="cn-attachment-preview-description"
                    >
                      {count > 1
                        ? [position, description].filter(Boolean).join(" · ")
                        : description}
                    </DialogDescription>
                  </View>
                  <View
                    data-slot="attachment-preview-actions"
                    className="cn-attachment-preview-actions flex-row items-center"
                  >
                    {isZoomable && (
                      <View
                        data-slot="attachment-preview-zoom"
                        role="group"
                        aria-label="Zoom"
                        className="cn-attachment-preview-zoom flex-row items-center"
                      >
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Zoom out"
                          disabled={!isZoomed}
                          onPress={() =>
                            settle(
                              zoomAttachmentView(
                                view,
                                stepAttachmentZoom(view.scale, "out"),
                                undefined,
                                content,
                                stage
                              )
                            )
                          }
                        >
                          <ZoomOutIcon />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Reset zoom, ${percent}%`}
                          disabled={!isZoomed}
                          className="cn-attachment-preview-zoom-level"
                          onPress={() => settle(ATTACHMENT_FIT)}
                        >
                          {`${percent}%`}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Zoom in"
                          disabled={view.scale >= 8}
                          onPress={() =>
                            settle(
                              zoomAttachmentView(
                                view,
                                stepAttachmentZoom(view.scale, "in"),
                                undefined,
                                content,
                                stage
                              )
                            )
                          }
                        >
                          <ZoomInIcon />
                        </Button>
                      </View>
                    )}
                    {file?.src ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Open ${label}`}
                        onPress={() => void Linking.openURL(file.src ?? "")}
                      >
                        <ExternalLinkIcon />
                      </Button>
                    ) : null}
                    <DialogClose
                      aria-label="Close"
                      render={<Button variant="ghost" size="icon-sm" />}
                    >
                      <XIcon />
                    </DialogClose>
                  </View>
                </View>
                <GestureDetector gesture={gesture}>
                  <View
                    data-slot="attachment-preview-stage"
                    data-kind={kind}
                    className="cn-attachment-preview-stage relative flex-1 overflow-hidden"
                    onLayout={(event: LayoutChangeEvent) => {
                      // The file fits inside the stage's gutter.
                      const { width, height } = event.nativeEvent.layout
                      setStage({
                        width: Math.max(0, width - gutter * 2),
                        height: Math.max(0, height - gutter * 2),
                      })
                    }}
                  >
                    <Animated.View
                      key={entry?.id}
                      data-slot="attachment-preview-media"
                      entering={media.entering}
                      className="cn-attachment-preview-media absolute inset-0 items-center justify-center"
                      style={mediaStyle}
                    >
                      {file && (
                        <AttachmentPreviewFile
                          file={file}
                          kind={kind}
                          label={label}
                          content={content}
                          isLoaded={kind === "svg" || natural !== null}
                          hasFailed={hasFailed}
                          imageStyle={imageStyle}
                          onError={() => setHasFailed(true)}
                        />
                      )}
                    </Animated.View>
                    {count > 1 && (
                      <View
                        pointerEvents="box-none"
                        className="absolute inset-0 flex-row items-center justify-between px-(--density-8)"
                      >
                        {index > 0 ? (
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label="Previous attachment"
                            onPress={() => go("previous")}
                            className="cn-attachment-preview-previous"
                          >
                            <ChevronLeftIcon />
                          </Button>
                        ) : (
                          <View />
                        )}
                        {index < count - 1 ? (
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label="Next attachment"
                            onPress={() => go("next")}
                            className="cn-attachment-preview-next"
                          >
                            <ChevronRightIcon />
                          </Button>
                        ) : null}
                      </View>
                    )}
                  </View>
                </GestureDetector>
                {count > 1 && (
                  <AttachmentPreviewStrip
                    entries={entries}
                    index={index}
                    onSelect={(next) => {
                      feedback("tap")
                      onIndexChange(next)
                    }}
                  />
                )}
              </View>
            </DialogPrimitive.Content>
          </TextStyle>
        </Animated.View>
      </DialogPrimitive.Overlay>
    </DialogPortal>
  )
}

function AttachmentPreviewFile({
  file,
  kind,
  label,
  content,
  isLoaded,
  hasFailed,
  imageStyle,
  onError,
}: {
  file: AttachmentFile
  kind: AttachmentKind
  label: string
  content: AttachmentBox
  isLoaded: boolean
  hasFailed: boolean
  imageStyle: ReturnType<typeof useAnimatedStyle>
  onError: () => void
}) {
  if (hasFailed || !file.src)
    return (
      <AttachmentPreviewCard
        file={file}
        kind={kind}
        label={label}
        message={
          hasFailed
            ? "This preview couldn't load."
            : "No preview for this file."
        }
      />
    )
  if (kind === "image" || kind === "svg") {
    if (!isLoaded || content.width === 0)
      return <Spinner className="cn-attachment-preview-spinner" />
    return (
      <Animated.View
        data-slot="attachment-preview-image"
        data-kind={kind}
        className="cn-attachment-preview-image overflow-hidden"
        style={[{ width: content.width, height: content.height }, imageStyle]}
      >
        {kind === "svg" ? (
          <SvgUri uri={file.src} width="100%" height="100%" onError={onError} />
        ) : (
          <Image
            source={{ uri: file.src }}
            accessibilityLabel={label}
            resizeMode="contain"
            className="size-full"
            onError={onError}
          />
        )}
      </Animated.View>
    )
  }
  if (kind === "video")
    return (
      <VideoPlayer
        src={file.src}
        poster={file.thumbnail}
        title={label}
        className="cn-attachment-preview-video"
      />
    )
  if (kind === "audio")
    return (
      <AudioPlayer
        src={file.src}
        title={label}
        artwork={file.thumbnail}
        variant={file.thumbnail ? "cover" : undefined}
        className="cn-attachment-preview-audio"
      />
    )
  return (
    <AttachmentPreviewCard
      file={file}
      kind={kind}
      label={label}
      message="No preview for this file."
    />
  )
}

/** A file the device can't show here: its icon, name and an open button. */
function AttachmentPreviewCard({
  file,
  kind,
  label,
  message,
}: {
  file: AttachmentFile
  kind: AttachmentKind
  label: string
  message: string
}) {
  const [iconSize] = useCSSVariable(["--density-24"])
  const description = describeAttachment(file)
  return (
    <View
      data-slot="attachment-preview-card"
      className="cn-attachment-preview-card items-center"
    >
      <TextStyle className="cn-attachment-preview-card-icon-text">
        <View
          data-slot="attachment-preview-card-icon"
          className="cn-attachment-preview-card-icon items-center justify-center"
        >
          <AttachmentKindIcon kind={kind} size={parseNumber(iconSize, 24)} />
        </View>
      </TextStyle>
      <View className="items-center">
        <Text
          numberOfLines={2}
          className="cn-attachment-preview-card-title text-center"
        >
          {label}
        </Text>
        <Text className="cn-attachment-preview-card-description text-center">
          {[description, message].filter(Boolean).join(" · ")}
        </Text>
      </View>
      {file.src ? (
        <View className="cn-attachment-preview-card-actions flex-row">
          <Button
            variant="secondary"
            onPress={() => void Linking.openURL(file.src ?? "")}
          >
            <ExternalLinkIcon />
            Open
          </Button>
        </View>
      ) : null}
    </View>
  )
}

const attachmentPreviewStripVariants = cva(
  "cn-attachment-preview-strip grow justify-center"
)

function AttachmentPreviewStrip({
  entries,
  index,
  onSelect,
}: {
  entries: PreviewEntry[]
  index: number
  onSelect: (index: number) => void
}) {
  const [iconSize] = useCSSVariable(["--density-icon-16"])
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="grow-0"
      contentContainerClassName={attachmentPreviewStripVariants()}
    >
      <View
        data-slot="attachment-preview-strip"
        role="group"
        aria-label="Attachments"
        className="flex-row gap-(--density-6)"
      >
        {entries.map((entry, position) => {
          const label = getAttachmentLabel(entry.file)
          const isCurrent = position === index
          const uri = entry.file.thumbnail ?? entry.file.src
          const kind = getAttachmentKind(entry.file)
          return (
            <Pressable
              key={entry.id}
              role="button"
              data-slot="attachment-preview-thumbnail"
              data-current={isCurrent}
              aria-label={`${label}, ${formatAttachmentPosition(position, entries.length)}`}
              aria-current={isCurrent || undefined}
              onPress={() => onSelect(position)}
              className="cn-attachment-preview-thumbnail items-center justify-center overflow-hidden"
            >
              {isAttachmentThumbnail(entry.file) && uri && kind !== "svg" ? (
                <Image
                  source={{ uri }}
                  resizeMode="cover"
                  className="size-full"
                />
              ) : (
                <TextStyle className="cn-attachment-preview-thumbnail-text">
                  <AttachmentKindIcon
                    kind={kind}
                    size={parseNumber(iconSize, 16)}
                  />
                </TextStyle>
              )}
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}

export {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentPreview,
  AttachmentRemove,
  AttachmentTitle,
  AttachmentTrigger,
  useAttachment,
  type AttachmentFile,
  type AttachmentPreviewProps,
}
