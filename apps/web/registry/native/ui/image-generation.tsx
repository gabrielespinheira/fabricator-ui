import * as React from "react"
import {
  CheckIcon,
  CircleXIcon,
  CopyIcon,
  DownloadIcon,
  HourglassIcon,
  MaximizeIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import {
  AccessibilityInfo,
  Image,
  Linking,
  Pressable,
  View,
} from "react-native"
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"
import Svg, {
  Circle,
  Defs,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  formatImageQueuePosition,
  formatImageSize,
  getImageGenerationLabel,
  getImageGridColumns,
  type ImageGenerationStatus as ImageGenerationStage,
  isImageGenerationWorking,
  isImageGridSettled,
  summarizeImageGrid,
  toImageAgentStatus,
} from "@/registry/fabricator/shared/lib/image-generation-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { NO_LAYOUT } from "@/registry/native/lib/overlay-model"
import {
  AgentStatusIcon,
  useAuxiliaryIconSize,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import {
  Attachment,
  AttachmentPreview,
  AttachmentTrigger,
} from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import { Pulse } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Image Generation: an image a model is making, in the space the finished
// image will take. A queued image says where it is in line, a dot field
// breathes while it works, a thin bar fills when the provider reports
// progress, a partial image shows blurred, and the result fades in. The grid
// lays out up to four options from one prompt; tap one to open it.

type ImageGenerationContextValue = {
  status: ImageGenerationStage
  prompt?: string
  width?: number
  height?: number
  progress?: number
}

const ImageGenerationContext =
  React.createContext<ImageGenerationContextValue | null>(null)

function useImageGeneration(part: string) {
  const context = React.useContext(ImageGenerationContext)
  if (!context) throw new Error(`${part} must be used within ImageGeneration`)
  return context
}

const isWorking = isImageGenerationWorking

type ImageGenerationProps = React.ComponentProps<typeof View> & {
  status: ImageGenerationStage
  /** What was asked for: the image's name for screen readers and the grey line under it. */
  prompt?: string
  /** The image's size in pixels. Reserves its aspect ratio and shows "1024 × 1024". */
  width?: number
  height?: number
  /** From 0 to 1, when the provider reports how far along it is. */
  progress?: number
  /** `compact` is a fixed width for a chat column; `fluid` fills its container. */
  size?: "compact" | "fluid"
}

function ImageGeneration({
  status,
  prompt,
  width,
  height,
  progress,
  size = "compact",
  className,
  ...props
}: ImageGenerationProps) {
  const context = React.useMemo(
    () => ({ status, prompt, width, height, progress }),
    [status, prompt, width, height, progress]
  )
  return (
    <ImageGenerationContext.Provider value={context}>
      <View
        data-slot="image-generation"
        data-status={status}
        data-size={size}
        className={cn("cn-image-generation", className)}
        {...props}
      />
    </ImageGenerationContext.Provider>
  )
}

// The dots' and the light's colour and strength live in the style map, so
// they follow the theme.
const fieldVariants = cva("cn-image-generation-field")
const fieldLightVariants = cva("cn-image-generation-field-light")

const AnimatedGradient = Animated.createAnimatedComponent(RadialGradient)

/** A dot's radius: the website's mask draws it solid to 0.8px, gone by 1.3px. */
const DOT_RADIUS = 1
/** One dot, from its left edge. */
const DOT = `a${DOT_RADIUS} ${DOT_RADIUS} 0 1 0 ${2 * DOT_RADIUS} 0a${DOT_RADIUS} ${DOT_RADIUS} 0 1 0 ${-2 * DOT_RADIUS} 0`

/**
 * The website's drift: where the light sits, as a share of its own box (the
 * field and 15% past each edge), and its scale, at each quarter of a loop.
 */
const LIGHT_DRIFT = [
  { x: -0.22, y: -0.18, scale: 1 },
  { x: 0.2, y: -0.24, scale: 0.85 },
  { x: 0.24, y: 0.2, scale: 1.1 },
  { x: -0.18, y: 0.24, scale: 0.9 },
  { x: -0.22, y: -0.18, scale: 1 },
]
/**
 * How often the light moves: every other frame. It's a soft glow, and each
 * move draws every dot again.
 */
const LIGHT_FRAME_MS = 1000 / 30
// CSS's ease-in-out, which eases each quarter on the website.
const easeInOut = Easing.bezierFn(0.42, 0, 0.58, 1)

/** How strongly the field shows: dimmer while queued, quieter over a preview. */
function getFieldStrength(stage: ImageGenerationStage, hasPreview: boolean) {
  if (stage === "queued") return 0.6
  if (stage === "cancelled") return 0.5
  return hasPreview || stage === "refining" ? 0.7 : 1
}

const LIGHT_LAYER = { position: "absolute", top: 0, left: 0 } as const

const readNumber = (value: unknown, fallback: number) =>
  typeof value === "number" ? value : fallback

/**
 * The dot field a working image shows, as on the website: a quiet dot texture
 * with a soft light drifting through it. The light is a second set of dots,
 * one path painted by a radial gradient that moves on the UI thread, in a
 * drawing of its own so the quiet dots aren't drawn again with it.
 *
 * Dimmer and slower while queued, quieter over a preview, unlit once
 * stopped. Reduce Motion and motion off hold the light still in the middle;
 * a finished image holds it where it was while it fades in.
 */
function DotField({
  stage,
  hasPreview,
}: {
  stage: ImageGenerationStage
  hasPreview: boolean
}) {
  const dotStyle = useResolveClassNames(fieldVariants())
  const lightStyle = useResolveClassNames(fieldLightVariants())
  const color = typeof dotStyle.color === "string" ? dotStyle.color : "#a3a3a3"
  const lightColor =
    typeof lightStyle.color === "string" ? lightStyle.color : color
  const gap = parseNumber(useCSSVariable("--density-10"), 10)
  const motion = useMotion("reveal")
  const [size, setSize] = React.useState({ width: 0, height: 0 })
  const phase = useSharedValue(0)
  const strength = getFieldStrength(stage, hasPreview)
  const glow = readNumber(lightStyle.opacity, 0.8) * strength
  const isStill = motion.isOff || motion.isReduced
  // A loop takes five reveals, eight while queued, as on the website.
  const period =
    isImageGenerationWorking(stage) && !isStill
      ? motion.enterMs * (stage === "queued" ? 8 : 5)
      : 0

  React.useEffect(() => {
    if (period === 0) {
      cancelAnimation(phase)
      return
    }
    // Carry on from where the light is, so a new pace doesn't jump it.
    const from = phase.value % 1
    phase.value = from
    phase.value = withRepeat(
      withTiming(from + 1, { duration: period, easing: Easing.linear }),
      -1,
      false
    )
    return () => cancelAnimation(phase)
  }, [period, phase])

  const { width, height } = size
  const steps = Math.round(period / LIGHT_FRAME_MS)
  // Held, it stays exactly where it stopped.
  const at = useDerivedValue(() => {
    const place = phase.value % 1
    return steps > 0 ? (Math.round(place * steps) / steps) % 1 : place
  })
  const lightProps = useAnimatedProps(() => {
    let x = 0
    let y = 0
    let scale = 1
    if (!isStill) {
      const quarter = at.value * 4
      const index = Math.min(3, Math.floor(quarter))
      const from = LIGHT_DRIFT[index]!
      const to = LIGHT_DRIFT[index + 1]!
      const eased = easeInOut(quarter - index)
      x = from.x + (to.x - from.x) * eased
      y = from.y + (to.y - from.y) * eased
      scale = from.scale + (to.scale - from.scale) * eased
    }
    const boxWidth = width * 1.3
    const boxHeight = height * 1.3
    const cx = width / 2 + x * boxWidth
    const cy = height / 2 + y * boxHeight
    return {
      cx,
      cy,
      // React takes the focus from the centre once, so it has to move here too.
      fx: cx,
      fy: cy,
      rx: (boxWidth / 2) * scale,
      ry: (boxHeight / 2) * scale,
    }
  })

  const columns = Math.max(1, Math.floor(width / gap))
  const rows = Math.max(1, Math.floor(height / gap))
  const offsetX = (width - (columns - 1) * gap) / 2
  const offsetY = (height - (rows - 1) * gap) / 2
  const dots = React.useMemo(() => {
    let path = ""
    if (width === 0) return path
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        path += `M${offsetX + column * gap - DOT_RADIUS} ${offsetY + row * gap}${DOT}`
      }
    }
    return path
  }, [width, columns, rows, offsetX, offsetY, gap])

  return (
    <View
      pointerEvents="none"
      data-slot="image-generation-field"
      className="absolute inset-0"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout
        setSize({ width, height })
      }}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            <Pattern
              id="image-generation-dots"
              x={offsetX - gap / 2}
              y={offsetY - gap / 2}
              width={gap}
              height={gap}
              patternUnits="userSpaceOnUse"
            >
              <Circle cx={gap / 2} cy={gap / 2} r={DOT_RADIUS} fill={color} />
            </Pattern>
          </Defs>
          <Rect
            width="100%"
            height="100%"
            fill="url(#image-generation-dots)"
            opacity={readNumber(dotStyle.opacity, 0.14) * strength}
          />
        </Svg>
      ) : null}
      {width > 0 && stage !== "cancelled" ? (
        <Svg width={width} height={height} style={LIGHT_LAYER}>
          <Defs>
            <AnimatedGradient
              id="image-generation-light"
              gradientUnits="userSpaceOnUse"
              animatedProps={lightProps}
            >
              {/* The strength is the light's own: an opacity on the dots
                  would draw them to an image of their own first. */}
              <Stop offset="0" stopColor={lightColor} stopOpacity={glow} />
              <Stop offset="1" stopColor={lightColor} stopOpacity={0} />
            </AnimatedGradient>
          </Defs>
          <Path d={dots} fill="url(#image-generation-light)" />
        </Svg>
      ) : null}
    </View>
  )
}

/** The finished image, fading in on the move timing. */
function FadeInImage({
  src,
  alt,
  onSettled,
}: {
  src: string
  alt: string
  /** Once it has faded in, so what's under it can go. */
  onSettled: () => void
}) {
  const motion = useMotion("move")
  const opacity = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return (
    <Animated.View className="absolute inset-0" style={style}>
      <Image
        source={{ uri: src }}
        alt={alt}
        accessibilityLabel={alt}
        resizeMode="cover"
        // Explicit, so a native view reused from a blurred preview drops it.
        blurRadius={0}
        data-slot="image-generation-image"
        onLoad={() => {
          opacity.value = withTiming(
            1,
            {
              duration: motion.isReduced ? 0 : motion.enterMs,
              easing: motion.moveEasing,
            },
            (isFinished) => {
              if (isFinished) runOnJS(onSettled)()
            }
          )
        }}
        className="cn-image-generation-image"
      />
    </Animated.View>
  )
}

type ImageMediaProps = {
  status: ImageGenerationStage
  src?: string
  preview?: string
  alt: string
  width?: number
  height?: number
  progress?: number
  error?: string
  /** Heads the error where no status line names it: a grid slot. */
  errorTitle?: string
  onRetry?: () => void
  /** Replaces the Try again button: a grid slot's own Retry. */
  retry?: React.ReactNode
  showSize?: boolean
  /** Opens the finished image in Attachment's preview: a tap on it, or Expand. */
  isPreviewable?: boolean
  className?: string
  children?: React.ReactNode
}

/** Opens the finished image's preview, for Expand. */
const ImagePreviewContext = React.createContext<(() => void) | null>(null)

/** The box every stage draws in: the field, the blurred preview, the image or the error. */
function ImageMedia({
  status,
  src,
  preview,
  alt,
  width,
  height,
  progress,
  error,
  errorTitle,
  onRetry,
  retry,
  showSize = true,
  isPreviewable = false,
  className,
  children,
}: ImageMediaProps) {
  const iconSize = useIconSize()
  const working = isWorking(status)
  const isStopped = status === "cancelled"
  const [isPreviewOpen, setPreviewOpen] = React.useState(false)
  const openPreview = React.useCallback(() => setPreviewOpen(true), [])
  const isComplete = status === "complete" && src !== undefined
  const percent = progress === undefined ? null : Math.round(progress * 100)
  // The field and the preview stay under the finished image until it has
  // faded in, so it rises out of them rather than from an empty box.
  const [settledSrc, setSettledSrc] = React.useState<string>()
  // Working again (a regenerate, maybe to the same URL) fades the next one in.
  if (working && settledSrc !== undefined) setSettledSrc(undefined)
  const isSettled = isComplete && settledSrc === src
  const showsField = working || isStopped || (isComplete && !isSettled)
  return (
    <View
      data-slot="image-generation-media"
      data-status={status}
      style={
        width !== undefined && height !== undefined
          ? { aspectRatio: width / height }
          : undefined
      }
      className={cn("cn-image-generation-media overflow-hidden", className)}
    >
      {showsField && preview ? (
        <Image
          source={{ uri: preview }}
          alt=""
          accessibilityElementsHidden
          importantForAccessibility="no"
          blurRadius={24}
          resizeMode="cover"
          data-slot="image-generation-preview"
          className="cn-image-generation-preview absolute inset-0"
        />
      ) : null}
      {showsField ? (
        <DotField stage={status} hasPreview={preview !== undefined} />
      ) : null}
      {isComplete && isPreviewable ? (
        <AttachmentPreview open={isPreviewOpen} onOpenChange={setPreviewOpen}>
          {/* An Attachment without a box of its own: the image is the tile. */}
          <Attachment
            file={{ name: alt, src, type: "image/*" }}
            style={NO_LAYOUT}
            className="cn-image-generation-attachment"
          >
            <FadeInImage
              src={src}
              alt={alt}
              onSettled={() => setSettledSrc(src)}
            />
            <AttachmentTrigger
              aria-label={`Open ${alt}`}
              className="cn-image-generation-open"
            />
          </Attachment>
        </AttachmentPreview>
      ) : isComplete ? (
        <FadeInImage src={src} alt={alt} onSettled={() => setSettledSrc(src)} />
      ) : null}
      {status === "error" || isStopped ? (
        <View
          data-slot="image-generation-error"
          className="cn-image-generation-error absolute inset-0 items-center justify-center"
        >
          {status === "error" ? (
            <TextStyle className="cn-image-generation-error-icon">
              <CircleXIcon size={iconSize} />
            </TextStyle>
          ) : null}
          {errorTitle ? (
            <Text className="cn-image-generation-error-title">
              {errorTitle}
            </Text>
          ) : null}
          {error ? (
            <Text className="cn-image-generation-error-description">
              {error}
            </Text>
          ) : null}
          {retry ??
            (onRetry ? (
              <Button
                variant="outline"
                size="sm"
                onPress={onRetry}
                className="cn-image-generation-retry"
              >
                <RotateCcwIcon />
                {isStopped ? "Generate again" : "Try again"}
              </Button>
            ) : null)}
        </View>
      ) : null}
      {showSize &&
      (working || isStopped) &&
      width !== undefined &&
      height !== undefined ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          data-slot="image-generation-size"
          className="cn-image-generation-badge cn-image-generation-size absolute"
        >
          <Text className="cn-image-generation-badge-text cn-image-generation-size-text">
            {formatImageSize(width, height)}
          </Text>
        </View>
      ) : null}
      {working && percent !== null ? (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Image progress"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          data-slot="image-generation-progress"
          className="cn-image-generation-progress absolute"
        >
          <View
            className="cn-image-generation-progress-indicator h-full"
            style={{ width: `${percent}%` }}
          />
        </View>
      ) : null}
      {isComplete ? (
        <ImagePreviewContext value={isPreviewable ? openPreview : null}>
          {children}
        </ImagePreviewContext>
      ) : null}
    </View>
  )
}

type ImageGenerationMediaProps = {
  /** The finished image. */
  src?: string
  /** A partial image while it refines: shown blurred until `src` arrives. */
  preview?: string
  /** Names the finished image. Default: the prompt. */
  alt?: string
  /** Why it failed. The status line says that it did. */
  error?: string
  /** Adds "Try again" to a failed image. */
  onRetry?: () => void
  className?: string
  /** `ImageGenerationActions`, shown over a finished image. */
  children?: React.ReactNode
}

const ImageGenerationImageContext = React.createContext<{
  src?: string
  alt: string
}>({ alt: "" })

function ImageGenerationMedia({
  src,
  preview,
  alt,
  error,
  onRetry,
  className,
  children,
}: ImageGenerationMediaProps) {
  const { status, width, height, progress, prompt } = useImageGeneration(
    "ImageGenerationMedia"
  )
  const name = alt ?? prompt ?? "Generated image"
  const image = React.useMemo(() => ({ src, alt: name }), [src, name])
  return (
    <ImageGenerationImageContext.Provider value={image}>
      <ImageMedia
        status={status}
        src={src}
        preview={preview}
        alt={name}
        width={width}
        height={height}
        progress={progress}
        error={error}
        onRetry={onRetry}
        isPreviewable
        className={className}
      >
        {children}
      </ImageMedia>
    </ImageGenerationImageContext.Provider>
  )
}

/** The buttons over a finished image, in its bottom corner. Always shown: touch has no hover. */
function ImageGenerationActions({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="image-generation-actions"
      className={cn(
        "cn-image-generation-actions absolute flex-row items-center",
        className
      )}
      {...props}
    />
  )
}

type ImageGenerationActionProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "accessibilityLabel" | "children"
> & {
  /** Names the button: "Download", "Use in chat". */
  label: string
  children?: React.ReactNode
}

/** One icon button on the image's scrim. */
function ImageGenerationAction({
  label,
  className,
  children,
  ...props
}: ImageGenerationActionProps) {
  const iconSize = useAuxiliaryIconSize(14)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      data-slot="image-generation-action"
      className={cn(
        "cn-image-generation-action items-center justify-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-image-generation-action-icon">
        {React.isValidElement<{ size?: number }>(children)
          ? React.cloneElement(children, {
              size: children.props.size ?? iconSize,
            })
          : children}
      </TextStyle>
    </Pressable>
  )
}

type ImageGenerationPresetProps = Omit<
  ImageGenerationActionProps,
  "label" | "onPress" | "children"
> & {
  label?: string
}

/**
 * Opens the finished image in Attachment's preview, where it pinches and
 * pans. Tapping the image does the same.
 */
function ImageGenerationExpand({
  label = "Full screen",
  ...props
}: ImageGenerationPresetProps) {
  const openPreview = React.use(ImagePreviewContext)
  return (
    <ImageGenerationAction
      label={label}
      onPress={() => openPreview?.()}
      {...props}
    >
      <MaximizeIcon />
    </ImageGenerationAction>
  )
}

/**
 * Hands the finished image to `onDownload`, or opens it, where the system
 * offers to save it.
 */
function ImageGenerationDownload({
  label = "Download",
  onDownload,
  ...props
}: ImageGenerationPresetProps & {
  /** Replaces opening the image: a save to Photos, a share sheet. */
  onDownload?: () => void
}) {
  const { src } = React.useContext(ImageGenerationImageContext)
  return (
    <ImageGenerationAction
      label={label}
      onPress={() => {
        if (onDownload) onDownload()
        else if (src) void Linking.openURL(src)
      }}
      {...props}
    >
      <DownloadIcon />
    </ImageGenerationAction>
  )
}

const COPY_FEEDBACK_MS = 2000

type CopyState = "idle" | "copied" | "failed"

const COPY_LABELS: Record<CopyState, string> = {
  idle: "Copy image",
  copied: "Copied",
  failed: "Couldn't copy",
}

async function readBase64(src: string) {
  const blob = await (await fetch(src)).blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error("Couldn't read the image"))
    reader.readAsDataURL(blob)
  })
}

/** Puts the finished image on the clipboard, with a check once it's there. */
function ImageGenerationCopy({
  onCopied,
  ...props
}: Omit<ImageGenerationPresetProps, "label"> & {
  /** Called once the image is on the clipboard. */
  onCopied?: () => void
}) {
  const { src } = React.useContext(ImageGenerationImageContext)
  const [state, setState] = React.useState<CopyState>("idle")

  React.useEffect(() => {
    if (state === "idle") return
    const timeout = setTimeout(() => setState("idle"), COPY_FEEDBACK_MS)
    return () => clearTimeout(timeout)
  }, [state])

  async function copy() {
    if (!src) return
    try {
      await Clipboard.setImageAsync(await readBase64(src))
    } catch {
      setState("failed")
      AccessibilityInfo.announceForAccessibility("Couldn't copy the image")
      return
    }
    setState("copied")
    AccessibilityInfo.announceForAccessibility("Image copied")
    onCopied?.()
  }

  return (
    <ImageGenerationAction
      label={COPY_LABELS[state]}
      onPress={() => void copy()}
      {...props}
    >
      {state === "copied" ? (
        <CheckIcon />
      ) : state === "failed" ? (
        <XIcon />
      ) : (
        <CopyIcon />
      )}
    </ImageGenerationAction>
  )
}

/** Asks for another take on the same prompt. */
function ImageGenerationRegenerate({
  label = "Regenerate",
  onRegenerate,
  ...props
}: ImageGenerationPresetProps & {
  onRegenerate: () => void
}) {
  return (
    <ImageGenerationAction label={label} onPress={onRegenerate} {...props}>
      <RefreshCwIcon />
    </ImageGenerationAction>
  )
}

/** Announces a stage once when it changes; the percentage stays out of it. */
function useAnnounce(message: string) {
  const isFirst = React.useRef(true)
  React.useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    AccessibilityInfo.announceForAccessibility(message)
  }, [message])
}

type ImageGenerationStatusProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** Where a queued image is in line: 2 reads "2nd in line". */
  position?: number
  /** How long a finished image took, in milliseconds: "Done in 14s". */
  duration?: number
  /** Hides the prompt under the status. */
  hidePrompt?: boolean
  /** Adds Stop while the image waits or works. */
  onCancel?: () => void
}

/** The status line under the image, with the prompt in grey below it. */
function ImageGenerationStatus({
  position,
  duration,
  hidePrompt = false,
  onCancel,
  className,
  ...props
}: ImageGenerationStatusProps) {
  const { status, prompt, progress } = useImageGeneration(
    "ImageGenerationStatus"
  )
  const iconSize = useIconSize()
  const label = getImageGenerationLabel(status, duration)
  const isGenerating = status === "generating" || status === "refining"
  useAnnounce(label)
  const meta =
    status === "queued" && position !== undefined
      ? formatImageQueuePosition(position)
      : isGenerating && progress !== undefined
        ? `${Math.round(progress * 100)}%`
        : null
  return (
    <View
      data-slot="image-generation-status"
      className={cn("cn-image-generation-status", className)}
      {...props}
    >
      <View
        data-cancelable={onCancel !== undefined}
        className="cn-image-generation-status-row flex-row items-center"
      >
        {status === "queued" ? (
          <TextStyle className="cn-image-generation-status-icon">
            <HourglassIcon size={iconSize} />
          </TextStyle>
        ) : (
          <AgentStatusIcon status={toImageAgentStatus(status)} label="" />
        )}
        <Pulse className="min-w-0 shrink" isActive={isGenerating}>
          <Text numberOfLines={1} className="cn-image-generation-status-label">
            {label}
          </Text>
        </Pulse>
        {meta ? (
          <Text className="cn-image-generation-status-meta ms-auto shrink-0">
            {meta}
          </Text>
        ) : null}
        {onCancel && isWorking(status) ? (
          <Button
            variant="ghost"
            size="xs"
            onPress={onCancel}
            className={cn("cn-image-generation-cancel", !meta && "ms-auto")}
          >
            Stop
          </Button>
        ) : null}
      </View>
      {prompt && !hidePrompt ? (
        <Text
          numberOfLines={2}
          data-slot="image-generation-prompt"
          className="cn-image-generation-prompt"
        >
          “{prompt}”
        </Text>
      ) : null}
    </View>
  )
}

type ImageGenerationGridImage = {
  status: ImageGenerationStage
  src?: string
  /** A partial image while it refines. */
  preview?: string
  alt?: string
  /** Why this one failed. */
  error?: string
}

type ImageGenerationGridProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** One to four images from one prompt. */
  images: readonly ImageGenerationGridImage[]
  prompt?: string
  /** Each image's size in pixels; sets the slots' aspect ratio. Default 4:5. */
  width?: number
  height?: number
  /** How long the set took, in milliseconds, for "4 images · 18s". */
  duration?: number
  /** Adds "Use in chat" to an opened image. */
  onUse?: (index: number) => void
  /** Adds Download to an opened image. */
  onDownload?: (index: number) => void
  /** Regenerates one image (an opened one, or a failed slot's Retry), or the set. */
  onRegenerate?: (index?: number) => void
}

const SLOT_ASPECT = { width: 4, height: 5 }

/** The slots' indexes in rows of `columns`: Uniwind can't take half the width less a gap. */
const getImageGridRows = (count: number, columns: number) =>
  Array.from({ length: Math.ceil(count / columns) }, (_, row) =>
    Array.from(
      { length: Math.min(columns, count - row * columns) },
      (_, column) => row * columns + column
    )
  )

function ImageGenerationGrid({
  images,
  prompt,
  width = SLOT_ASPECT.width,
  height = SLOT_ASPECT.height,
  duration,
  onUse,
  onDownload,
  onRegenerate,
  className,
  ...props
}: ImageGenerationGridProps) {
  const [opened, setOpened] = React.useState<number | null>(null)
  const statuses = images.map((image) => image.status)
  const isSettled = isImageGridSettled(statuses)
  const columns = getImageGridColumns(images.length)
  const summary = summarizeImageGrid(statuses, duration)
  const openedImage = opened === null ? undefined : images[opened]
  const shown =
    openedImage?.status === "complete" && openedImage.src
      ? { ...openedImage, src: openedImage.src }
      : null
  const altFor = (index: number) =>
    images[index]?.alt ?? `Image ${index + 1} of ${images.length}`
  useAnnounce(summary)

  const renderSlot = (index: number) => {
    const image = images[index]
    if (!image) return null
    const isOff = image.status === "error" || image.status === "cancelled"
    const media = (
      <ImageMedia
        status={image.status}
        src={image.src}
        preview={image.preview}
        alt={altFor(index)}
        width={width}
        height={height}
        error={image.error}
        errorTitle={
          image.status === "cancelled" ? "Stopped" : "Couldn't make this one"
        }
        retry={
          isOff && onRegenerate ? (
            <Button
              variant="outline"
              size="xs"
              accessibilityLabel={`Retry image ${index + 1}`}
              onPress={() => onRegenerate(index)}
              className="cn-image-generation-slot-retry"
            >
              Retry
            </Button>
          ) : null
        }
        showSize={false}
        className="cn-image-generation-slot-media"
      />
    )
    if (image.status === "complete" && image.src) {
      return (
        <Pressable
          key={index}
          accessibilityRole="button"
          accessibilityLabel={`Open ${altFor(index)}`}
          onPress={() => setOpened(index)}
          data-slot="image-generation-slot"
          className="cn-image-generation-slot flex-1"
        >
          {media}
        </Pressable>
      )
    }
    return (
      <View
        key={index}
        accessible={!isOff}
        accessibilityRole={isOff ? undefined : "image"}
        accessibilityLabel={`${index + 1} of ${images.length}: ${getImageGenerationLabel(image.status)}`}
        data-slot="image-generation-slot"
        className="cn-image-generation-slot flex-1"
      >
        {media}
      </View>
    )
  }

  return (
    <View
      data-slot="image-generation-grid"
      className={cn("cn-image-generation-grid", className)}
      {...props}
    >
      {shown && opened !== null ? (
        <View
          data-slot="image-generation-grid-opened"
          className="cn-image-generation-grid-opened"
        >
          <ImageMedia
            status="complete"
            src={shown.src}
            alt={altFor(opened)}
            width={width}
            height={height}
            showSize={false}
            isPreviewable
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              className="cn-image-generation-badge cn-image-generation-count absolute"
            >
              <Text className="cn-image-generation-badge-text cn-image-generation-count-text">
                {opened + 1} of {images.length}
              </Text>
            </View>
            <View className="cn-image-generation-grid-actions absolute flex-row items-center">
              {onUse ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onUse(opened)}
                  className="cn-image-generation-use items-center justify-center"
                >
                  <Text className="cn-image-generation-use-text">
                    Use in chat
                  </Text>
                </Pressable>
              ) : null}
              {onDownload ? (
                <ImageGenerationAction
                  label="Download"
                  onPress={() => onDownload(opened)}
                >
                  <DownloadIcon />
                </ImageGenerationAction>
              ) : null}
              {onRegenerate ? (
                <ImageGenerationAction
                  label="Regenerate this one"
                  onPress={() => onRegenerate(opened)}
                >
                  <RefreshCwIcon />
                </ImageGenerationAction>
              ) : null}
              <ImageGenerationExpand className="ms-auto" />
            </View>
          </ImageMedia>
          <View
            data-slot="image-generation-thumbs"
            className="cn-image-generation-thumbs flex-row items-center"
          >
            {images.map((image, index) => {
              const isReady = image.status === "complete" && image.src
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${index + 1} of ${images.length}`}
                  accessibilityState={{
                    selected: index === opened,
                    disabled: !isReady,
                  }}
                  disabled={!isReady}
                  onPress={() => setOpened(index)}
                  data-slot="image-generation-thumb"
                  data-current={index === opened}
                  className="cn-image-generation-thumb overflow-hidden"
                >
                  {isReady ? (
                    <Image
                      source={{ uri: image.src }}
                      alt=""
                      resizeMode="cover"
                      className="size-full"
                    />
                  ) : null}
                </Pressable>
              )
            })}
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setOpened(null)}
              className="cn-image-generation-back"
            >
              All images
            </Button>
          </View>
        </View>
      ) : (
        <View
          accessibilityLabel={prompt ?? "Generated image"}
          data-slot="image-generation-grid-slots"
          className="cn-image-generation-grid-slots overflow-hidden"
        >
          {getImageGridRows(images.length, columns).map((row) => (
            <View
              key={row[0]}
              className="cn-image-generation-grid-row flex-row"
            >
              {row.map((index) => renderSlot(index))}
              {/* A short last row keeps its slot at a column's width. */}
              {row.length < columns ? <View className="flex-1" /> : null}
            </View>
          ))}
        </View>
      )}
      {prompt ? (
        <Text
          numberOfLines={2}
          data-slot="image-generation-prompt"
          className="cn-image-generation-grid-prompt"
        >
          {prompt}
        </Text>
      ) : null}
      <View
        data-slot="image-generation-grid-footer"
        className="cn-image-generation-grid-footer flex-row items-center"
      >
        <Text className="cn-image-generation-grid-summary">{summary}</Text>
        {onRegenerate ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={!isSettled}
            onPress={() => onRegenerate()}
            className="ms-auto"
          >
            <RefreshCwIcon />
            Regenerate
          </Button>
        ) : null}
      </View>
    </View>
  )
}

export {
  ImageGeneration,
  ImageGenerationAction,
  ImageGenerationActions,
  ImageGenerationCopy,
  ImageGenerationDownload,
  ImageGenerationExpand,
  ImageGenerationGrid,
  ImageGenerationRegenerate,
  ImageGenerationMedia,
  ImageGenerationStatus,
  type ImageGenerationGridImage,
  type ImageGenerationStage,
}
