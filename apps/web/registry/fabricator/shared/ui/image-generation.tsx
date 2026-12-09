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
  getImageFieldLight,
  getImageFieldPeriod,
  getImageFieldReach,
  getImageFieldRing,
  getImageGenerationLabel,
  getImageGridColumns,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
  type ImageGenerationStatus as ImageGenerationStage,
} from "@/registry/bases/__base__/lib/image-generation-model"
import { AgentStatusIcon } from "@/registry/bases/__base__/ui/agent-status"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import { ImageGenerationViewer } from "@/registry/bases/__base__/ui/image-generation-viewer"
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
  showSize?: boolean
  className?: string
  children?: React.ReactNode
}

/**
 * The dot field a working image shows, on a canvas: a grid of dots in the
 * foreground with a pulse travelling out from the centre along diamond rings,
 * lighting, growing and nudging out the dots it passes. Dimmer and slower
 * while queued, quieter over a preview. Still under Reduce Motion, with
 * motion off, once the image is done, and while off screen.
 */
function ImageGenerationField({
  stage,
  hasPreview,
}: {
  stage: ImageGenerationStage
  hasPreview: boolean
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const isPlaying = stage !== "complete" && stage !== "error"
  const strength =
    stage === "queued" ? 0.45 : hasPreview || stage === "refining" ? 0.7 : 1

  React.useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext("2d")
    if (!canvas || !context) return
    const style = getComputedStyle(canvas)
    // The density tokens are rem.
    const gapToken = style.getPropertyValue("--image-generation-dot-gap")
    const gap =
      Number.parseFloat(gapToken) *
      (gapToken.trim().endsWith("rem")
        ? Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
        : 1)
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const period =
      isReduced || !isPlaying
        ? 0
        : getImageFieldPeriod(
            style.getPropertyValue("--motion-reveal"),
            style.getPropertyValue("--motion-scale")
          ) * (stage === "queued" ? 1.4 : 1)
    const start = performance.now()
    let width = 0
    let height = 0
    let frame = 0
    let isVisible = true

    const draw = (now: number) => {
      if (width === 0 || !(gap > 0)) return
      const columns = Math.max(1, Math.floor(width / gap))
      const rows = Math.max(1, Math.floor(height / gap))
      const offsetX = (width - (columns - 1) * gap) / 2
      const offsetY = (height - (rows - 1) * gap) / 2
      const reach = getImageFieldReach(columns, rows)
      const phase = period > 0 ? ((now - start) % period) / period : 0.5
      context.clearRect(0, 0, width, height)
      context.fillStyle = style.color
      context.globalAlpha = 0.16
      context.beginPath()
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = offsetX + column * gap
          const y = offsetY + row * gap
          context.moveTo(x + 0.75, y)
          context.arc(x, y, 0.75, 0, Math.PI * 2)
        }
      }
      context.fill()
      const centerX = width / 2
      const centerY = height / 2
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const ring = getImageFieldRing(column, row, columns, rows)
          const glow = getImageFieldLight(ring, reach, phase) * strength
          if (glow < 0.02) continue
          const x = offsetX + column * gap
          const y = offsetY + row * gap
          const distance = Math.hypot(x - centerX, y - centerY) || 1
          const push = glow * 1.5
          context.globalAlpha = 0.16 + glow * 0.74
          context.beginPath()
          context.arc(
            x + ((x - centerX) / distance) * push,
            y + ((y - centerY) / distance) * push,
            0.75 + glow * 0.75,
            0,
            Math.PI * 2
          )
          context.fill()
        }
      }
    }

    const loop = (now: number) => {
      draw(now)
      if (period > 0 && isVisible) frame = requestAnimationFrame(loop)
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry) return
      const ratio = window.devicePixelRatio
      width = entry.contentRect.width
      height = entry.contentRect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw(performance.now())
    })
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      if (!entry) return
      isVisible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (isVisible && period > 0) frame = requestAnimationFrame(loop)
    })
    resizeObserver.observe(canvas)
    visibilityObserver.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
    }
  }, [stage, isPlaying, strength])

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
  showSize = true,
  className,
  children,
}: ImageMediaProps) {
  const isWorking = status !== "complete" && status !== "error"
  const isComplete = status === "complete" && src !== undefined
  const percent = progress === undefined ? null : Math.round(progress * 100)
  // The field and the preview stay under the finished image until it has
  // faded in, so it rises out of them rather than from an empty box.
  const [settledSrc, setSettledSrc] = React.useState<string>()
  const isSettled = isComplete && settledSrc === src
  const showsField = (isWorking || isComplete) && !isSettled
  return (
    <div
      data-slot="image-generation-media"
      data-status={status}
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
      {showsField && (
        <ImageGenerationField
          stage={status}
          hasPreview={preview !== undefined}
        />
      )}
      {isComplete && (
        <img
          src={src}
          alt={alt}
          data-slot="image-generation-image"
          className="cn-image-generation-image absolute inset-0 size-full object-cover"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setSettledSrc(src)
          }}
        />
      )}
      {status === "error" && (
        <div
          data-slot="image-generation-error"
          className="cn-image-generation-error absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          <IconPlaceholder
            lucide="CircleXIcon"
            tabler="IconCircleX"
            hugeicons="CancelCircleIcon"
            phosphor="XCircleIcon"
            remixicon="RiCloseCircleLine"
            aria-hidden
            className="cn-image-generation-error-icon"
          />
          {errorTitle && (
            <p className="cn-image-generation-error-title">{errorTitle}</p>
          )}
          {error && (
            <p className="cn-image-generation-error-description">{error}</p>
          )}
          {onRetry && (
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
              Try again
            </Button>
          )}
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
          className="cn-image-generation-progress absolute inset-x-0 bottom-0"
        >
          <div
            className="cn-image-generation-progress-indicator h-full"
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
      {isComplete && children}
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
  // The root keeps the image so its actions (full screen) can reach it.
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

/** Opens the finished image full screen. */
function ImageGenerationExpand({
  label = "Full screen",
  ...props
}: Omit<ImageGenerationActionProps, "label" | "onClick"> & {
  label?: string
}) {
  const { src, alt } = useImageGeneration("ImageGenerationExpand")
  const [isOpen, setOpen] = React.useState(false)
  return (
    <>
      <ImageGenerationAction
        label={label}
        onClick={() => setOpen(true)}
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
      {src && (
        <ImageGenerationViewer
          open={isOpen}
          onOpenChange={setOpen}
          src={src}
          alt={alt}
        />
      )}
    </>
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
}

/** The status line under the image, with the prompt in grey below it. */
function ImageGenerationStatus({
  position,
  duration,
  hidePrompt = false,
  className,
  ...props
}: ImageGenerationStatusProps) {
  const { status, prompt, progress } = useImageGeneration(
    "ImageGenerationStatus"
  )
  const label = getImageGenerationLabel(status, duration)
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
            (status === "generating" || status === "refining") && "shimmer"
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
      </div>
      {prompt && !hidePrompt && (
        <p
          data-slot="image-generation-prompt"
          className="cn-image-generation-prompt truncate"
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
  const [isFullScreen, setFullScreen] = React.useState(false)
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
      else if (image.status === "error") onRegenerate?.(current)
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
              <ImageGenerationAction
                label="Full screen"
                onClick={() => setFullScreen(true)}
                className="ms-auto"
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
          <ImageGenerationViewer
            open={isFullScreen}
            onOpenChange={setFullScreen}
            src={shown.src ?? ""}
            alt={altFor(opened)}
          />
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
                errorTitle="Couldn't make this one"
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
                role={image.status === "error" ? "group" : "img"}
                aria-label={`${index + 1} of ${images.length}: ${getImageGenerationLabel(image.status)}${image.status === "error" && onRegenerate ? ", press Enter to retry" : ""}`}
                {...shared}
              >
                {media}
                {image.status === "error" && onRegenerate && (
                  // For the pointer: the slot itself retries on Enter. A
                  // plain button, since React Aria's takes no tabIndex.
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onClick={() => onRegenerate(index)}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "xs" }),
                      "cn-image-generation-slot-retry absolute"
                    )}
                  >
                    Retry
                  </button>
                )}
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
  ImageGenerationExpand,
  ImageGenerationGrid,
  ImageGenerationMedia,
  ImageGenerationStatus,
  type ImageGenerationGridImage,
  type ImageGenerationStage,
}
