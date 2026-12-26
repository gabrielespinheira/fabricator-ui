"use client"

import * as React from "react"
import { cn } from "cn"

import {
  Frame,
  type ShapeName,
  toElement,
} from "@/registry/bases/__base__/lib/composite-frame"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"

const fits = {
  cover: "object-cover",
  contain: "object-contain",
  fill: "object-fill",
  none: "object-none",
  "scale-down": "object-scale-down",
}

export type ImageProps = React.ComponentProps<"img"> & {
  alt: string
  shape?: ShapeName
  ratio?: React.CSSProperties["aspectRatio"]
  fit?: keyof typeof fits
  position?: React.CSSProperties["objectPosition"]
  /** Shown in the image's own box when the source is missing or fails. */
  fallback?: React.ReactNode
}

// An image that arrives sooner than this shows at once: a fade would only
// make a cached page look slow.
const LATE = 100

// A frame up to this wide, such as an avatar, fits any page. A cap in percent
// would have a row count it as nothing and squeeze it beside long words, in a
// link or a Trait too. The columns of a grid can be narrower still.
const SMALL = 96

/** A `width` or `height` as CSS reads it: a plain number counts pixels. */
function toLength(size: number | string | undefined) {
  return Number.isNaN(Number(size)) ? size : `${Number(size)}px`
}

export function Image(props: ImageProps) {
  const { src, srcSet, sizes } = props
  const source = typeof src === "string" ? src : undefined
  // A new candidate list gets a fresh attempt, including a return to a failed URL.
  return <Source key={[source, srcSet, sizes].join(" ")} {...props} />
}

function Source({
  alt,
  src,
  shape,
  fit = "cover",
  position,
  ratio,
  fallback,
  className,
  style,
  onError,
  onLoad,
  ref,
  ...props
}: ImageProps) {
  const surface = React.useContext(Frame)
  const curve = shape ?? surface.shape
  const [hasFailed, setFailed] = React.useState(false)
  // Loading is drawn on the element, so a page of images settles without a
  // render each. React writes `data-loading` once and never again.
  const requested = React.useRef(0)
  const watch = React.useCallback((node: HTMLImageElement | null) => {
    if (!node) return
    requested.current = performance.now()
    if (!node.complete) return
    // Loaded before hydration, or straight from the cache.
    if (node.naturalWidth) return node.removeAttribute("data-loading")
    // It may also have failed before React could hear about it.
    if (node.loading !== "lazy" && node.currentSrc)
      node.decode().catch(() => setFailed(true))
  }, [])
  const merged = useMergedRef(ref, watch)
  // The frame an app asks for holds, whatever the shape of the photo in it. Its
  // height follows its width, so a narrow page shrinks it in proportion.
  const { width, height } = props
  const frame =
    ratio ??
    (Number(width) && Number(height) ? `${width} / ${height}` : undefined)
  const measures: Record<string, number | string | undefined> = {
    "--composite-width": toLength(width),
    "--composite-height": toLength(height),
    "--composite-ratio": frame,
  }
  const box = cn(
    // Hidden, or the words for a photo that failed would stretch its box.
    "overflow-hidden",
    Number(width) <= SMALL && !surface.hasColumns ? "max-w-none" : "max-w-full",
    // As classes, so that the app's own win. A row neither squeezes a photo
    // with a width nor, thanks to `fit`, stretches its height.
    width !== undefined && "w-(--composite-width) shrink-0",
    frame !== undefined && "aspect-(--composite-ratio)",
    frame !== undefined && (width !== undefined || height === undefined)
      ? "h-fit"
      : height !== undefined && "h-(--composite-height)",
    curve === "pill"
      ? "rounded-full"
      : "rounded-[var(--composite-inner,var(--radius-card))]",
    className
  )
  const ownShape = shape === undefined ? undefined : curve
  if ((hasFailed || !(src || props.srcSet)) && fallback !== undefined) {
    // What only a photo has. The rest, such as an id, stays on the box.
    const {
      width: _width,
      height: _height,
      srcSet,
      sizes,
      loading,
      decoding,
      crossOrigin,
      fetchPriority,
      referrerPolicy,
      useMap,
      ...own
    } = props
    const Box = toElement("span")
    return (
      <Box
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        data-slot="composite-image"
        {...own}
        data-shape={ownShape}
        className={cn(
          "inline-grid place-items-center bg-muted text-muted-foreground",
          box
        )}
        style={{ ...measures, ...style }}
      >
        {fallback}
      </Box>
    )
  }
  return (
    <img
      data-slot="composite-image"
      decoding="async"
      {...props}
      ref={merged}
      alt={alt}
      data-shape={ownShape}
      data-loading=""
      src={src}
      style={{ ...measures, objectPosition: position, ...style }}
      className={cn(
        "data-loading:bg-muted data-revealed:animate-in data-revealed:duration-popup data-revealed:fade-in-60",
        fits[fit],
        box
      )}
      onLoad={(event) => {
        const node = event.currentTarget
        node.removeAttribute("data-loading")
        if (performance.now() - requested.current > LATE)
          node.setAttribute("data-revealed", "")
        onLoad?.(event)
      }}
      onError={(event) => {
        setFailed(true)
        onError?.(event)
      }}
    />
  )
}
