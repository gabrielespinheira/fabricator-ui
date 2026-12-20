"use client"

// An image being made, and a set of them. Its box is held at the image's
// aspect ratio from the first frame: a dot field breathes while it waits and
// works, a partial image shows blurred and sharpens, and the finished one
// fades in, so nothing around it moves. A set lays its slots out as one
// object (one image wide, two side by side, three or four in a 2×2); arrows
// move between them, ↵ opens one large with the rest as thumbs, Esc returns.
import * as React from "react"
import { cn } from "cn"

import {
  formatImageQueuePosition,
  formatImageSize,
  getImageFieldDot,
  getImageFieldPeriod,
  getImageFieldRevealRadius,
  getImageFileName,
  getImageGenerationLabel,
  getImageGridColumns,
  isImageGenerationWorking,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
  type ImageGenerationStatus as ImageGenerationStage,
} from "@/registry/bases/__base__/lib/image-generation-model"
import { AgentStatusIcon } from "@/registry/bases/__base__/ui/agent-status"
import {
  Attachment,
  AttachmentPreview,
  AttachmentTrigger,
} from "@/registry/bases/__base__/ui/attachment"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ImageGenerationContextValue = {
  status: ImageGenerationStage
  prompt?: string
  width?: number
  height?: number
  progress?: number
  src?: string
  alt: string
  setImage: (image: { src?: string; alt?: string }) => void
}

const ImageGenerationContext =
  React.createContext<ImageGenerationContextValue | null>(null)

function useImageGeneration(part: string) {
  const context = React.useContext(ImageGenerationContext)
  if (!context) throw new Error(`${part} must be used within ImageGeneration`)
  return context
}

type ImageGenerationProps = React.ComponentProps<"div"> & {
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
  const [image, setImage] = React.useState<{ src?: string; alt?: string }>({})
  const alt = image.alt ?? prompt ?? "Generated image"
  const context = React.useMemo(
    () => ({
      status,
      prompt,
      width,
      height,
      progress,
      src: image.src,
      alt,
      setImage,
    }),
    [status, prompt, width, height, progress, image.src, alt]
  )
  return (
    <ImageGenerationContext.Provider value={context}>
      <div
        data-slot="image-generation"
        data-status={status}
        data-size={size}
        className={cn("cn-image-generation grid", className)}
        {...props}
      />
    </ImageGenerationContext.Provider>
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
  error?: React.ReactNode
  /** Heads the error where no status line names it: a grid slot. */
  errorTitle?: string
  onRetry?: () => void
  /** Replaces the Try again button: a grid slot's own Retry. */
  retry?: React.ReactNode
  showSize?: boolean
  /** Opens the finished image in Attachment's preview: a click on it, or Expand. */
  isPreviewable?: boolean
  className?: string
  children?: React.ReactNode
}

type FieldReveal = {
  image: HTMLImageElement
  /** "cut" once the field has drawn the whole image; "fade" when it can't animate. */
  onDone: (mode: "cut" | "fade") => void
}

function readPixels(value: string) {
  // The density tokens are rem.
  const amount = Number.parseFloat(value)
  if (!value.trim().endsWith("rem")) return amount
  return (
    amount *
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  )
}

/** Draws `image` cropped to cover a `width` by `height` box, grown by `scale` about its centre. */
function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  scale: number
) {
  const naturalWidth = image.naturalWidth || width
  const naturalHeight = image.naturalHeight || height
  const cover = Math.max(width / naturalWidth, height / naturalHeight) * scale
  const drawWidth = naturalWidth * cover
  const drawHeight = naturalHeight * cover
  context.drawImage(
    image,
    (width - drawWidth) / 2,
    (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  )
}

// Dots are batched by how lit they are, one path per step, so a frame is a
// few fills whatever the size.
const ALPHA_STEPS = 16

/**
 * The dot field a working image shows, on a canvas. Dots in the foreground
 * catch a slow drifting light; with progress, the rows the front has passed
 * stay lit and the front glows. The pointer bends the field: the dots under
 * it swell, light and part, easing after it and settling when it leaves.
 * A finished image opens out of the field in a soft circle from where the
 * pointer last was, its rim lit by the dots it passes.
 *
 * Dimmer and slower while queued, quieter over a preview, still and grey
 * once stopped. Reduce Motion and motion off hold the light still and let
 * the pointer only light dots; the image then fades in. It draws nothing
 * off screen or in a hidden tab, and reads no layout while it plays.
 */
function ImageGenerationField({
  stage,
  hasPreview,
  progress,
  reveal,
}: {
  stage: ImageGenerationStage
  hasPreview: boolean
  progress?: number
  reveal?: FieldReveal | null
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const isStopped = stage === "cancelled"
  const strength =
    stage === "queued"
      ? 0.45
      : isStopped
        ? 0.2
        : hasPreview || stage === "refining"
          ? 0.7
          : 1
  // Read by the running loop, so a new value doesn't restart it.
  const progressRef = React.useRef(progress)
  const revealRef = React.useRef(reveal)
  const wakeRef = React.useRef<(() => void) | null>(null)
  // Kept across stages, so a new stage carries on where the last left off.
  const stateRef = React.useRef({
    elapsed: 0,
    target: { x: 0, y: 0, presence: 0 },
    pointer: { x: 0, y: 0, presence: 0 },
  })

  React.useLayoutEffect(() => {
    progressRef.current = progress
    revealRef.current = reveal
    wakeRef.current?.()
  }, [progress, reveal])

  React.useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    const context = canvas?.getContext("2d")
    if (!canvas || !host || !context) return
    const style = getComputedStyle(canvas)
    const gap = readPixels(style.getPropertyValue("--image-generation-dot-gap"))
    const period = getImageFieldPeriod(
      style.getPropertyValue("--motion-reveal"),
      style.getPropertyValue("--motion-scale")
    )
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    // Still: Reduce Motion, motion off, or a stopped image.
    const isStill = isReduced || period === 0 || isStopped
    // The light drifts a full loop every few pulses: slower while queued.
    const loop = period * (stage === "queued" ? 6 : 4)
    // The reveal runs a little longer than one reveal timing.
    const revealMs = (period / 2.4) * 1.4
    let color = style.color
    let width = 0
    let height = 0
    let frame = 0
    let isVisible = true
    let isShown = document.visibilityState === "visible"
    let last = performance.now()
    const kept = stateRef.current
    let shownProgress = progressRef.current
    // Where the pointer is aiming, and the eased point the field follows.
    let rect: DOMRect | null = null
    const { target, pointer } = kept
    let revealStart: number | null = null
    // Once the image has taken over, the field draws no more.
    let isHandedOff = false
    let revealOrigin = { x: 0, y: 0 }
    const layer = document.createElement("canvas")
    const layerContext = layer.getContext("2d")

    const paths = Array.from({ length: ALPHA_STEPS }, () => new Path2D())

    const drawDots = (
      hole: { x: number; y: number; radius: number; feather: number } | null
    ) => {
      if (!(gap > 0)) return
      const columns = Math.max(1, Math.floor(width / gap))
      const rows = Math.max(1, Math.floor(height / gap))
      const offsetX = (width - (columns - 1) * gap) / 2
      const offsetY = (height - (rows - 1) * gap) / 2
      const reach = Math.min(
        Math.max(Math.min(width, height) * 0.32, gap * 6),
        gap * 14
      )
      const time = loop > 0 ? kept.elapsed / loop : 0
      const lens = pointer.presence > 0.01 && !isStopped ? pointer : null
      for (let index = 0; index < ALPHA_STEPS; index++)
        paths[index] = new Path2D()
      for (let row = 0; row < rows; row++) {
        const y = offsetY + row * gap
        for (let column = 0; column < columns; column++) {
          const x = offsetX + column * gap
          const dot = getImageFieldDot({
            x,
            y,
            time,
            strength,
            pointer: lens,
            reach,
            gap,
            height,
            progress: shownProgress,
            isStill: isReduced || period === 0,
          })
          let alpha = dot.alpha
          let radius = dot.radius
          if (hole) {
            // Gone inside the opening, lit along its rim.
            const distance = Math.hypot(x - hole.x, y - hole.y)
            const inside = Math.min(
              1,
              Math.max(0, (hole.radius - distance) / hole.feather)
            )
            const rim = Math.exp(
              -(((distance - hole.radius) / (hole.feather * 0.4)) ** 2)
            )
            alpha = Math.min(1, alpha + rim * 0.45) * (1 - inside)
            radius += rim * 0.8
          }
          if (alpha < 0.02) continue
          const step = Math.min(
            ALPHA_STEPS - 1,
            Math.round(alpha * (ALPHA_STEPS - 1))
          )
          const path = paths[step]!
          path.moveTo(dot.x + radius, dot.y)
          path.arc(dot.x, dot.y, radius, 0, Math.PI * 2)
        }
      }
      context.fillStyle = color
      for (let index = 1; index < ALPHA_STEPS; index++) {
        context.globalAlpha = index / (ALPHA_STEPS - 1)
        context.fill(paths[index]!)
      }
      context.globalAlpha = 1
    }

    const draw = (now: number) => {
      if (width === 0) return
      context.clearRect(0, 0, width, height)
      const opening = revealRef.current
      if (!opening || revealStart === null || !layerContext) {
        drawDots(null)
        return
      }
      const t = Math.min(1, (now - revealStart) / revealMs)
      // Ease in and out: it gathers, opens and settles.
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      const feather = Math.max(Math.min(width, height) * 0.3, gap * 4)
      const radius =
        eased *
        getImageFieldRevealRadius(
          revealOrigin.x,
          revealOrigin.y,
          width,
          height,
          feather
        )
      layerContext.setTransform(1, 0, 0, 1, 0, 0)
      layerContext.clearRect(0, 0, layer.width, layer.height)
      const ratio = canvas.width / width
      layerContext.setTransform(ratio, 0, 0, ratio, 0, 0)
      layerContext.globalCompositeOperation = "source-over"
      drawCover(
        layerContext,
        opening.image,
        width,
        height,
        1 + (1 - eased) * 0.04
      )
      layerContext.globalCompositeOperation = "destination-in"
      const mask = layerContext.createRadialGradient(
        revealOrigin.x,
        revealOrigin.y,
        Math.max(0, radius - feather),
        revealOrigin.x,
        revealOrigin.y,
        Math.max(radius, 0.01)
      )
      mask.addColorStop(0, "#000")
      mask.addColorStop(1, "rgba(0,0,0,0)")
      layerContext.fillStyle = mask
      layerContext.fillRect(0, 0, width, height)
      layerContext.globalCompositeOperation = "source-over"
      context.drawImage(layer, 0, 0, width, height)
      drawDots({ ...revealOrigin, radius, feather })
      if (t >= 1) {
        revealStart = null
        isHandedOff = true
        opening.onDone("cut")
      }
    }

    const isRunning = () => {
      if (isHandedOff || !isVisible || !isShown || width === 0) return false
      if (revealRef.current && revealStart !== null) return true
      if (isStill) return false
      return true
    }

    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      kept.elapsed += dt
      // The pointer and the front ease after their targets.
      const follow = 1 - Math.exp(-dt / 70)
      pointer.x += (target.x - pointer.x) * follow
      pointer.y += (target.y - pointer.y) * follow
      pointer.presence +=
        (target.presence - pointer.presence) * (1 - Math.exp(-dt / 160))
      const goal = progressRef.current
      shownProgress =
        goal === undefined
          ? undefined
          : (shownProgress ?? 0) +
            (goal - (shownProgress ?? 0)) * (1 - Math.exp(-dt / 220))
      draw(now)
      frame = isRunning() ? requestAnimationFrame(tick) : 0
    }

    const start = () => {
      if (frame !== 0 || !isRunning()) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }

    // A still field draws once per change, with the pointer where it is.
    const drawStill = () => {
      pointer.x = target.x
      pointer.y = target.y
      pointer.presence = target.presence
      shownProgress = progressRef.current
      if (frame === 0) draw(performance.now())
    }

    wakeRef.current = () => {
      const opening = revealRef.current
      if (opening && revealStart === null) {
        if (isReduced || period === 0 || !isVisible || !isShown) {
          isHandedOff = true
          opening.onDone("fade")
          return
        }
        revealOrigin =
          pointer.presence > 0.2 && !isStopped
            ? { x: pointer.x, y: pointer.y }
            : { x: width / 2, y: height / 2 }
        revealStart = performance.now()
      }
      if (isStill && revealStart === null) drawStill()
      else start()
    }

    const readColor = () => {
      color = getComputedStyle(canvas).color
      if (frame === 0) draw(performance.now())
    }

    const handleMove = (event: PointerEvent) => {
      if (isStopped) return
      rect ??= host.getBoundingClientRect()
      target.x = event.clientX - rect.left
      target.y = event.clientY - rect.top
      if (target.presence === 0) {
        // Arriving: start where it entered rather than sliding in.
        pointer.x = target.x
        pointer.y = target.y
      }
      target.presence = 1
      if (isStill) drawStill()
      else start()
    }
    const handleLeave = () => {
      target.presence = 0
      if (isStill) drawStill()
      else start()
    }
    // The box only moves under the pointer when the page scrolls or resizes.
    const forgetRect = () => {
      rect = null
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry) return
      const ratio = window.devicePixelRatio
      width = entry.contentRect.width
      height = entry.contentRect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      layer.width = canvas.width
      layer.height = canvas.height
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      rect = null
      draw(performance.now())
      start()
    })
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      if (!entry) return
      isVisible = entry.isIntersecting
      if (isVisible) start()
    })
    const handleVisibility = () => {
      isShown = document.visibilityState === "visible"
      if (isShown) start()
    }
    const themeObserver = new MutationObserver(readColor)

    resizeObserver.observe(canvas)
    visibilityObserver.observe(canvas)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    })
    document.addEventListener("visibilitychange", handleVisibility)
    host.addEventListener("pointermove", handleMove)
    host.addEventListener("pointerdown", handleMove)
    host.addEventListener("pointerleave", handleLeave)
    host.addEventListener("pointercancel", handleLeave)
    window.addEventListener("scroll", forgetRect, {
      capture: true,
      passive: true,
    })
    window.addEventListener("resize", forgetRect, { passive: true })
    if (revealRef.current) wakeRef.current()
    return () => {
      cancelAnimationFrame(frame)
      wakeRef.current = null
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      themeObserver.disconnect()
      document.removeEventListener("visibilitychange", handleVisibility)
      host.removeEventListener("pointermove", handleMove)
      host.removeEventListener("pointerdown", handleMove)
      host.removeEventListener("pointerleave", handleLeave)
      host.removeEventListener("pointercancel", handleLeave)
      window.removeEventListener("scroll", forgetRect, { capture: true })
      window.removeEventListener("resize", forgetRect)
    }
  }, [stage, strength, isStopped])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-slot="image-generation-field"
      className="cn-image-generation-field absolute inset-0 size-full"
    />
  )
}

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
  const isWorking = isImageGenerationWorking(status)
  const isComplete = status === "complete" && src !== undefined
  const isStopped = status === "cancelled"
  const percent = progress === undefined ? null : Math.round(progress * 100)
  const [imageNode, setImageNode] = React.useState<HTMLImageElement | null>(
    null
  )
  // A finished image that arrived while this box watched opens out of the
  // field; one already done when it mounted (history) just fades in.
  const [wasWorking, setWasWorking] = React.useState(isWorking)
  if (isWorking && !wasWorking) setWasWorking(true)
  const [loadedSrc, setLoadedSrc] = React.useState<string>()
  const [revealed, setRevealed] = React.useState<{
    src: string
    mode: "cut" | "fade"
  }>()
  // The field and the preview stay under the image until it shows, so it
  // rises out of them rather than from an empty box.
  const [settledSrc, setSettledSrc] = React.useState<string>()
  // Working again (a regenerate, maybe to the same URL): the next image
  // opens out of the field anew.
  if (isWorking && (revealed !== undefined || settledSrc !== undefined)) {
    setRevealed(undefined)
    setSettledSrc(undefined)
  }
  // The field keeps the stage it worked in while the image opens, so it
  // doesn't restart under it.
  const [fieldStage, setFieldStage] = React.useState(status)
  if (status !== "complete" && status !== fieldStage) setFieldStage(status)
  const isLoaded = isComplete && loadedSrc === src
  // From history there's no field to open out of: it fades in once loaded.
  const revealMode =
    revealed !== undefined && revealed.src === src
      ? revealed.mode
      : isLoaded && !wasWorking
        ? "fade"
        : undefined
  const isRevealed = isComplete && revealMode !== undefined
  const isSettled = isComplete && settledSrc === src
  const showsField = isWorking || isStopped || (isComplete && !isSettled)

  const handleImageRef = React.useCallback(
    (node: HTMLImageElement | null) => {
      setImageNode(node)
      // A cached image has loaded before React could listen.
      if (node?.complete && node.naturalWidth > 0) setLoadedSrc(src)
    },
    [src]
  )

  const reveal = React.useMemo<FieldReveal | null>(() => {
    if (!isLoaded || isRevealed || !src || !imageNode || !wasWorking)
      return null
    return {
      image: imageNode,
      onDone: (mode) => {
        setRevealed({ src, mode })
        if (mode === "cut") setSettledSrc(src)
      },
    }
  }, [isLoaded, isRevealed, src, wasWorking, imageNode])

  const image = isComplete ? (
    <img
      ref={handleImageRef}
      src={src}
      alt={alt}
      draggable={false}
      data-slot="image-generation-image"
      data-revealed={isRevealed ? revealMode : undefined}
      className="cn-image-generation-image absolute inset-0 size-full object-cover"
      onLoad={() => setLoadedSrc(src)}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && isRevealed)
          setSettledSrc(src)
      }}
    />
  ) : null

  return (
    <div
      data-slot="image-generation-media"
      data-status={status}
      data-settled={isSettled || undefined}
      style={
        width !== undefined && height !== undefined
          ? { aspectRatio: `${width} / ${height}` }
          : undefined
      }
      className={cn(
        "cn-image-generation-media group/image-generation-media relative overflow-hidden",
        className
      )}
    >
      {showsField && preview && (
        <img
          src={preview}
          alt=""
          data-slot="image-generation-preview"
          className="cn-image-generation-preview absolute inset-0 size-full object-cover"
        />
      )}
      {/* Under the image, which covers it as it fades in. */}
      {showsField && (
        <ImageGenerationField
          stage={fieldStage}
          hasPreview={preview !== undefined}
          progress={isWorking ? progress : undefined}
          reveal={reveal}
        />
      )}
      {isPreviewable && image && src ? (
        <AttachmentPreview>
          <Attachment
            file={{ name: alt, src, type: "image/*" }}
            className="cn-image-generation-attachment"
          >
            {image}
            {isRevealed && (
              <AttachmentTrigger
                aria-label={`Open ${alt}`}
                data-image-generation-open=""
                className="cn-image-generation-open"
              />
            )}
          </Attachment>
        </AttachmentPreview>
      ) : (
        image
      )}
      {(status === "error" || isStopped) && (
        <div
          data-slot="image-generation-error"
          className="cn-image-generation-error absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          {status === "error" && (
            <IconPlaceholder
              lucide="CircleXIcon"
              tabler="IconCircleX"
              hugeicons="CancelCircleIcon"
              phosphor="XCircleIcon"
              remixicon="RiCloseCircleLine"
              aria-hidden
              className="cn-image-generation-error-icon"
            />
          )}
          {errorTitle && (
            <p className="cn-image-generation-error-title">{errorTitle}</p>
          )}
          {error && (
            <p className="cn-image-generation-error-description">{error}</p>
          )}
          {retry ??
            (onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="cn-image-generation-retry"
              >
                <IconPlaceholder
                  lucide="RotateCcwIcon"
                  tabler="IconRotate"
                  hugeicons="RotateLeft01Icon"
                  phosphor="ArrowCounterClockwiseIcon"
                  remixicon="RiArrowGoBackLine"
                  data-icon="inline-start"
                />
                {isStopped ? "Generate again" : "Try again"}
              </Button>
            ))}
        </div>
      )}
      {showSize &&
        status !== "error" &&
        width !== undefined &&
        height !== undefined && (
          <span
            aria-hidden
            data-slot="image-generation-size"
            className="cn-image-generation-badge cn-image-generation-size absolute"
          >
            {formatImageSize(width, height)}
          </span>
        )}
      {isWorking && percent !== null && (
        <div
          role="progressbar"
          aria-label="Image progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          data-slot="image-generation-progress"
          className="cn-image-generation-progress absolute"
        >
          <div
            className="cn-image-generation-progress-indicator h-full"
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
      {isRevealed && children}
    </div>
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
  error?: React.ReactNode
  /** Adds "Try again" to a failed image. */
  onRetry?: () => void
  className?: string
  /** `ImageGenerationActions`, shown over a finished image on hover or focus. */
  children?: React.ReactNode
}

function ImageGenerationMedia({
  src,
  preview,
  alt,
  error,
  onRetry,
  className,
  children,
}: ImageGenerationMediaProps) {
  const {
    status,
    width,
    height,
    progress,
    alt: name,
    setImage,
  } = useImageGeneration("ImageGenerationMedia")
  // The root keeps the image so its actions (copy, download) can reach it.
  React.useEffect(() => setImage({ src, alt }), [src, alt, setImage])
  return (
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
  )
}

/** The buttons over a finished image, in its bottom corner. */
function ImageGenerationActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="image-generation-actions"
      className={cn(
        "cn-image-generation-actions absolute flex items-center",
        className
      )}
      {...props}
    />
  )
}

type ImageGenerationActionProps = Omit<
  React.ComponentProps<"button">,
  "aria-label"
> & {
  /** Names the button: "Download", "Use in chat". */
  label: string
}

/** One icon button on the image's scrim. */
function ImageGenerationAction({
  label,
  className,
  type = "button",
  ...props
}: ImageGenerationActionProps) {
  return (
    <button
      type={type}
      aria-label={label}
      data-slot="image-generation-action"
      className={cn(
        "cn-image-generation-action flex items-center justify-center",
        className
      )}
      {...props}
    />
  )
}

type ImageGenerationPresetProps = Omit<
  ImageGenerationActionProps,
  "label" | "onClick" | "children"
> & {
  label?: string
}

/**
 * Opens the finished image in Attachment's preview, where it zooms and
 * pans. Clicking the image does the same.
 */
function ImageGenerationExpand({
  label = "Full screen",
  ...props
}: ImageGenerationPresetProps) {
  return (
    <ImageGenerationAction
      label={label}
      aria-haspopup="dialog"
      onClick={(event) => {
        // The image's own trigger opens the preview, so it flies from the
        // image and focus comes back to it.
        event.currentTarget
          .closest("[data-slot=image-generation-media]")
          ?.querySelector<HTMLElement>("[data-image-generation-open]")
          ?.click()
      }}
      {...props}
    >
      <IconPlaceholder
        lucide="MaximizeIcon"
        tabler="IconMaximize"
        hugeicons="MaximizeScreenIcon"
        phosphor="CornersOutIcon"
        remixicon="RiFullscreenLine"
        aria-hidden
      />
    </ImageGenerationAction>
  )
}

async function downloadImage(src: string, fileName: string) {
  try {
    const response = await fetch(src)
    if (!response.ok) throw new Error(String(response.status))
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement("a")
    link.href = url
    link.download = fileName
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    // A host that doesn't allow reading the file: open it instead.
    window.open(src, "_blank", "noopener")
  }
}

/** Saves the finished image, named after the prompt, or runs `onDownload` instead. */
function ImageGenerationDownload({
  label = "Download",
  onDownload,
  ...props
}: ImageGenerationPresetProps & {
  /** Replaces the built-in download: a signed URL, a native save dialog. */
  onDownload?: () => void
}) {
  const { src, prompt } = useImageGeneration("ImageGenerationDownload")
  return (
    <ImageGenerationAction
      label={label}
      onClick={() => {
        if (onDownload) onDownload()
        else if (src) void downloadImage(src, getImageFileName(prompt, src))
      }}
      {...props}
    >
      <IconPlaceholder
        lucide="DownloadIcon"
        tabler="IconDownload"
        hugeicons="DownloadIcon"
        phosphor="DownloadIcon"
        remixicon="RiDownloadLine"
        aria-hidden
      />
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

// Clipboards take PNG, so the image is redrawn as one. The promise goes to
// the ClipboardItem as is, so Safari keeps the click's permission.
function toPng(src: string) {
  return new Promise<Blob>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = "anonymous"
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      canvas.getContext("2d")?.drawImage(image, 0, 0)
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("No PNG"))),
        "image/png"
      )
    }
    image.onerror = () => reject(new Error("Couldn't load the image"))
    image.src = src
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
  const { src } = useImageGeneration("ImageGenerationCopy")
  const [state, setState] = React.useState<CopyState>("idle")

  React.useEffect(() => {
    if (state === "idle") return
    const timeout = window.setTimeout(() => setState("idle"), COPY_FEEDBACK_MS)
    return () => window.clearTimeout(timeout)
  }, [state])

  async function copy() {
    if (!src) return
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": toPng(src) }),
      ])
    } catch {
      setState("failed")
      return
    }
    setState("copied")
    onCopied?.()
  }

  return (
    <>
      <ImageGenerationAction
        label={COPY_LABELS[state]}
        data-state={state}
        onClick={() => void copy()}
        {...props}
      >
        {state === "copied" ? (
          <IconPlaceholder
            lucide="CheckIcon"
            tabler="IconCheck"
            hugeicons="Tick02Icon"
            phosphor="CheckIcon"
            remixicon="RiCheckLine"
            aria-hidden
          />
        ) : state === "failed" ? (
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
            aria-hidden
          />
        ) : (
          <IconPlaceholder
            lucide="CopyIcon"
            tabler="IconCopy"
            hugeicons="Copy01Icon"
            phosphor="CopyIcon"
            remixicon="RiFileCopyLine"
            aria-hidden
          />
        )}
      </ImageGenerationAction>
      <span className="sr-only" aria-live="polite">
        {state === "copied"
          ? "Image copied to the clipboard"
          : state === "failed"
            ? "Couldn't copy the image"
            : ""}
      </span>
    </>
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
    <ImageGenerationAction label={label} onClick={onRegenerate} {...props}>
      <IconPlaceholder
        lucide="RefreshCwIcon"
        tabler="IconRefresh"
        hugeicons="RefreshIcon"
        phosphor="ArrowsClockwiseIcon"
        remixicon="RiRefreshLine"
        aria-hidden
      />
    </ImageGenerationAction>
  )
}

type ImageGenerationStatusProps = Omit<
  React.ComponentProps<"div">,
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
  const label = getImageGenerationLabel(status, duration)
  const isWorking = isImageGenerationWorking(status)
  const meta =
    status === "queued" && position !== undefined
      ? formatImageQueuePosition(position)
      : (status === "generating" || status === "refining") &&
          progress !== undefined
        ? `${Math.round(progress * 100)}%`
        : null
  return (
    <div
      data-slot="image-generation-status"
      className={cn("cn-image-generation-status grid", className)}
      {...props}
    >
      <div className="cn-image-generation-status-row flex items-center">
        {status === "queued" ? (
          <IconPlaceholder
            lucide="HourglassIcon"
            tabler="IconHourglass"
            hugeicons="HourglassIcon"
            phosphor="HourglassIcon"
            remixicon="RiHourglassLine"
            aria-hidden
            className="cn-image-generation-status-icon"
          />
        ) : status === "complete" ? null : (
          <AgentStatusIcon status={toImageAgentStatus(status)} label="" />
        )}
        {/* Announced once per stage: the percentage stays out of it. */}
        <span
          role="status"
          className={cn(
            "cn-image-generation-status-label min-w-0 truncate",
            (status === "generating" || status === "refining") &&
              "motion-shimmer"
          )}
        >
          {label}
        </span>
        {meta && (
          <span
            aria-hidden={status !== "queued"}
            className="cn-image-generation-status-meta ms-auto shrink-0 tabular-nums"
          >
            {meta}
          </span>
        )}
        {onCancel && isWorking && (
          <Button
            variant="ghost"
            size="xs"
            onClick={onCancel}
            className={cn("cn-image-generation-cancel", !meta && "ms-auto")}
          >
            Stop
          </Button>
        )}
      </div>
      {prompt && !hidePrompt && (
        <p
          data-slot="image-generation-prompt"
          className="cn-image-generation-prompt"
        >
          “{prompt}”
        </p>
      )}
    </div>
  )
}

type ImageGenerationGridImage = {
  status: ImageGenerationStage
  src?: string
  /** A partial image while it refines. */
  preview?: string
  alt?: string
  /** Why this one failed. */
  error?: React.ReactNode
}

type ImageGenerationGridProps = Omit<
  React.ComponentProps<"div">,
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
  /** Adds Download to an opened image, and D. */
  onDownload?: (index: number) => void
  /** Regenerates one image (an opened one, or a failed slot's Retry), or the set. */
  onRegenerate?: (index?: number) => void
}

const SLOT_ASPECT = { width: 4, height: 5 }

// Plain D only: Cmd+D and Ctrl+D stay the browser's.
const isDownloadKey = (event: React.KeyboardEvent) =>
  event.key.toLowerCase() === "d" &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey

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
  const [active, setActive] = React.useState(0)
  const [opened, setOpened] = React.useState<number | null>(null)
  const slotRefs = React.useRef<(HTMLElement | null)[]>([])
  const thumbRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const returnTo = React.useRef<number | null>(null)
  const statuses = images.map((image) => image.status)
  const isSettled = isImageGridSettled(statuses)
  const columns = getImageGridColumns(images.length)
  const name = prompt ?? "Generated image"
  const openedImage = opened === null ? undefined : images[opened]
  const shown =
    openedImage?.status === "complete" && openedImage.src ? openedImage : null
  const current = Math.min(active, Math.max(0, images.length - 1))

  // Opening swaps the slots out from under focus, so focus moves to the
  // opened image's thumb; closing hands it back to the slot it came from.
  const wasOpen = React.useRef(false)
  React.useLayoutEffect(() => {
    const isOpen = opened !== null
    if (isOpen && !wasOpen.current) thumbRefs.current[opened]?.focus()
    wasOpen.current = isOpen
    if (isOpen || returnTo.current === null) return
    slotRefs.current[returnTo.current]?.focus()
    returnTo.current = null
  }, [opened])

  const open = (index: number) => {
    setActive(index)
    setOpened(index)
  }
  const close = () => {
    returnTo.current = opened
    setOpened(null)
  }
  // The group already carries the prompt, so a slot names only its place.
  const altFor = (index: number) =>
    images[index]?.alt ?? `Image ${index + 1} of ${images.length}`

  const handleGridKey = (event: React.KeyboardEvent) => {
    const direction = getComputedStyle(event.currentTarget).direction
    const next = moveImageGridIndex(
      current,
      event.key,
      images.length,
      direction === "rtl" ? "rtl" : "ltr"
    )
    if (next !== current) {
      event.preventDefault()
      setActive(next)
      slotRefs.current[next]?.focus()
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      const image = images[current]
      if (event.target !== slotRefs.current[current] || !image) return
      event.preventDefault()
      if (image.status === "complete") open(current)
      else if (image.status === "error" || image.status === "cancelled")
        onRegenerate?.(current)
      return
    }
    if (isDownloadKey(event) && onDownload) {
      if (images[current]?.status !== "complete") return
      event.preventDefault()
      onDownload(current)
    }
  }

  const handleOpenedKey = (event: React.KeyboardEvent) => {
    if (opened === null) return
    if (event.key === "Escape") {
      event.preventDefault()
      close()
      return
    }
    if (isDownloadKey(event) && onDownload) {
      event.preventDefault()
      onDownload(opened)
      return
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl"
    const step = (event.key === "ArrowRight") !== rtl ? 1 : -1
    for (
      let index = opened + step;
      index >= 0 && index < images.length;
      index += step
    ) {
      if (images[index]?.status !== "complete") continue
      event.preventDefault()
      open(index)
      thumbRefs.current[index]?.focus()
      return
    }
  }

  return (
    <div
      data-slot="image-generation-grid"
      data-opened={opened !== null || undefined}
      className={cn("cn-image-generation-grid grid", className)}
      {...props}
    >
      {shown && opened !== null ? (
        <div
          role="group"
          aria-label={`${opened + 1} of ${images.length}`}
          onKeyDown={handleOpenedKey}
          data-slot="image-generation-grid-opened"
          className="cn-image-generation-grid-opened grid"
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
            <span
              aria-hidden
              className="cn-image-generation-badge cn-image-generation-count absolute"
            >
              {opened + 1} of {images.length}
            </span>
            <div className="cn-image-generation-grid-actions absolute flex items-center">
              {onUse && (
                <button
                  type="button"
                  onClick={() => onUse(opened)}
                  className="cn-image-generation-use"
                >
                  Use in chat
                </button>
              )}
              {onDownload && (
                <ImageGenerationAction
                  label="Download"
                  onClick={() => onDownload(opened)}
                >
                  <IconPlaceholder
                    lucide="DownloadIcon"
                    tabler="IconDownload"
                    hugeicons="DownloadIcon"
                    phosphor="DownloadIcon"
                    remixicon="RiDownloadLine"
                    aria-hidden
                  />
                </ImageGenerationAction>
              )}
              {onRegenerate && (
                <ImageGenerationAction
                  label="Regenerate this one"
                  onClick={() => onRegenerate(opened)}
                >
                  <IconPlaceholder
                    lucide="RefreshCwIcon"
                    tabler="IconRefresh"
                    hugeicons="RefreshIcon"
                    phosphor="ArrowsClockwiseIcon"
                    remixicon="RiRefreshLine"
                    aria-hidden
                  />
                </ImageGenerationAction>
              )}
              <ImageGenerationExpand className="ms-auto" />
            </div>
          </ImageMedia>
          <div
            data-slot="image-generation-thumbs"
            className="cn-image-generation-thumbs flex"
          >
            {images.map((image, index) => (
              <button
                key={index}
                ref={(node) => {
                  thumbRefs.current[index] = node
                }}
                type="button"
                tabIndex={index === opened ? 0 : -1}
                aria-current={index === opened || undefined}
                aria-label={`Show ${index + 1} of ${images.length}`}
                disabled={image.status !== "complete" || !image.src}
                onClick={() => open(index)}
                data-slot="image-generation-thumb"
                className="cn-image-generation-thumb relative overflow-hidden"
              >
                {image.status === "complete" && image.src ? (
                  <img
                    src={image.src}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : null}
              </button>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={close}
              className="cn-image-generation-back"
            >
              All images
            </Button>
          </div>
        </div>
      ) : (
        <div
          role="group"
          aria-label={name}
          onKeyDown={handleGridKey}
          data-slot="image-generation-grid-slots"
          data-columns={columns}
          className="cn-image-generation-grid-slots grid"
        >
          {images.map((image, index) => {
            const isComplete = image.status === "complete" && image.src
            const shared = {
              ref: (node: HTMLElement | null) => {
                slotRefs.current[index] = node
              },
              tabIndex: index === current ? 0 : -1,
              onFocus: () => setActive(index),
              "data-slot": "image-generation-slot",
              "data-status": image.status,
              className: "cn-image-generation-slot relative",
            }
            const isSettledOff =
              image.status === "error" || image.status === "cancelled"
            const media = (
              <ImageMedia
                status={image.status}
                src={image.src}
                preview={image.preview}
                alt=""
                width={width}
                height={height}
                showSize={false}
                error={image.error}
                errorTitle={
                  image.status === "cancelled"
                    ? "Stopped"
                    : "Couldn't make this one"
                }
                retry={
                  isSettledOff && onRegenerate ? (
                    // For the pointer: the slot itself retries on Enter. A
                    // plain button, so it can leave the tab order.
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      onClick={() => onRegenerate(index)}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "cn-image-generation-slot-retry"
                      )}
                    >
                      Retry
                    </button>
                  ) : null
                }
                className="cn-image-generation-slot-media"
              />
            )
            if (isComplete)
              return (
                <button
                  key={index}
                  type="button"
                  aria-label={`Open ${altFor(index)}`}
                  onClick={() => open(index)}
                  {...shared}
                >
                  {media}
                </button>
              )
            return (
              <div
                key={index}
                // A failed slot holds its Retry, so it's a group, not an image.
                role={isSettledOff ? "group" : "img"}
                aria-label={`${index + 1} of ${images.length}: ${getImageGenerationLabel(image.status)}${isSettledOff && onRegenerate ? ", press Enter to retry" : ""}`}
                {...shared}
              >
                {media}
              </div>
            )
          })}
        </div>
      )}
      {prompt && (
        <p
          data-slot="image-generation-prompt"
          className="cn-image-generation-grid-prompt"
        >
          {prompt}
        </p>
      )}
      <div
        data-slot="image-generation-grid-footer"
        className="cn-image-generation-grid-footer flex items-center"
      >
        <span
          role="status"
          className="cn-image-generation-grid-summary tabular-nums"
        >
          {summarizeImageGrid(statuses, duration)}
        </span>
        {onRegenerate && (
          <button
            type="button"
            disabled={!isSettled}
            onClick={() => onRegenerate()}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "ms-auto"
            )}
          >
            <IconPlaceholder
              lucide="RefreshCwIcon"
              tabler="IconRefresh"
              hugeicons="RefreshIcon"
              phosphor="ArrowsClockwiseIcon"
              remixicon="RiRefreshLine"
              data-icon="inline-start"
            />
            Regenerate
          </button>
        )}
      </div>
    </div>
  )
}

export {
  ImageGeneration,
  ImageGenerationAction,
  ImageGenerationActions,
  ImageGenerationCopy,
  ImageGenerationDownload,
  ImageGenerationExpand,
  ImageGenerationRegenerate,
  ImageGenerationGrid,
  ImageGenerationMedia,
  ImageGenerationStatus,
  type ImageGenerationGridImage,
  type ImageGenerationStage,
}
