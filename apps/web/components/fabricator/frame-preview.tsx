"use client"

import * as React from "react"

import {
  getFrameLoadState,
  getFrameScale,
  isFrameReadyMessage,
} from "@/lib/frame-preview-model"

/** Sent by a demo in a fitted frame (FrameHeight) with its height. */
export const FRAME_HEIGHT_MESSAGE = "fabricator-frame-height"

const isFrameHeight = (data: unknown): data is { height: number } =>
  typeof data === "object" &&
  data !== null &&
  "type" in data &&
  data.type === FRAME_HEIGHT_MESSAGE &&
  "height" in data &&
  typeof data.height === "number"

// Until a fitted demo reports its height, when `fit` doesn't say.
const FIT_FALLBACK_HEIGHT = 900

// A page that never says it's ready (an error, an old build) still shows
// once it has loaded this long.
const READY_FALLBACK_MS = 3000

// A full-page demo in an iframe. Previews break out of the docs prose (see
// app/fabricator-site.css), so on a desktop the page renders at full size.
// Between `scaleFrom` and `minWidth` it renders at `minWidth` and is scaled
// down to fit, so app shells (Sidebar) keep their desktop layout; narrower
// than `scaleFrom` (a phone) it renders as is and shows the mobile layout.
//
// `fit` is for a responsive demo that needs a document of its own, as the
// Event Calendar does: every insert in the docs page restyles all of it, a
// frame restyles only the demo. It renders at the frame's width, unscaled,
// as tall as the demo says it is. A number is the height it opens at, so the
// page below keeps its place while the demo loads.
//
// `placeholder` covers the frame, in the same scaled box, until the page
// inside says it has hydrated (FrameReady), then fades out, so the preview
// never shows an empty frame or a layout that shifts as it settles.
export function FramePreview({
  src,
  title,
  minWidth = 820,
  scaleFrom = 560,
  fit = false,
  placeholder,
}: {
  src: string
  title: string
  minWidth?: number
  scaleFrom?: number
  fit?: boolean | number
  placeholder?: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const frameRef = React.useRef<HTMLIFrameElement>(null)
  const [scale, setScale] = React.useState(1)
  // The server can't know the frame's width, so it renders at scale 1, where
  // an app skeleton takes its narrow layout. Shown only once measured, the
  // placeholder appears in its final layout instead of reflowing (CLS).
  const [isMeasured, setMeasured] = React.useState(false)
  const [height, setHeight] = React.useState<number>()
  const [isReady, setReady] = React.useState(false)
  // A browser loads a hidden iframe at once, whatever its `loading`, so the
  // frame gets its page once it is laid out, and keeps it.
  const [isShown, setShown] = React.useState(false)
  // A new element each render; the effects only care whether there is one.
  const hasPlaceholder = placeholder != null

  React.useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const observer = new ResizeObserver(() => {
      if (frame.offsetWidth === 0) return
      setShown(true)
      observer.disconnect()
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    const frame = frameRef.current
    if (!hasPlaceholder || !frame) return
    let timer: number | undefined
    const handleMessage = (message: MessageEvent) => {
      if (message.origin !== window.location.origin) return
      if (message.source !== frame.contentWindow) return
      if (isFrameReadyMessage(message.data)) setReady(true)
    }
    const handleLoad = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setReady(true), READY_FALLBACK_MS)
    }
    window.addEventListener("message", handleMessage)
    frame.addEventListener("load", handleLoad)

    // A server-rendered frame may have loaded, and said it's ready, before
    // these listeners existed (FrameReady also marks its root for this).
    const page = frame.contentDocument
    if (page) {
      const state = getFrameLoadState({
        href: page.location.href,
        readyState: page.readyState,
        // A document still being replaced has no root element yet.
        isPreviewReady:
          page.querySelector(":root[data-preview-ready]") !== null,
      })
      if (state === "ready") setReady(true)
      if (state === "loaded") handleLoad()
    }

    return () => {
      window.removeEventListener("message", handleMessage)
      frame.removeEventListener("load", handleLoad)
      window.clearTimeout(timer)
    }
  }, [hasPlaceholder])

  React.useEffect(() => {
    if (!fit) return
    const handleMessage = (message: MessageEvent) => {
      if (message.origin !== window.location.origin) return
      if (message.source !== frameRef.current?.contentWindow) return
      const data: unknown = message.data
      if (isFrameHeight(data)) setHeight(data.height)
    }
    window.addEventListener("message", handleMessage)
    return () => window.removeEventListener("message", handleMessage)
  }, [fit])

  React.useEffect(() => {
    const element = ref.current
    if (!element || fit) return
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      setScale(getFrameScale(width, { minWidth, scaleFrom }))
      setMeasured(true)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [fit, minWidth, scaleFrom])

  if (fit) {
    return (
      <iframe
        ref={frameRef}
        src={isShown ? src : undefined}
        title={title}
        loading="lazy"
        className="block w-full bg-background"
        style={{
          height:
            height ?? (typeof fit === "number" ? fit : FIT_FALLBACK_HEIGHT),
        }}
      />
    )
  }

  return (
    <div ref={ref} className="relative size-full overflow-hidden">
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: `${100 / scale}%`,
          height: `${100 / scale}%`,
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      >
        <iframe
          ref={frameRef}
          src={isShown ? src : undefined}
          title={title}
          loading="lazy"
          className="block size-full bg-background"
        />
        {placeholder && (
          <div
            aria-hidden
            data-ready={isReady ? "" : undefined}
            style={isMeasured ? undefined : { visibility: "hidden" }}
            className="absolute inset-0 transition-opacity duration-move ease-move data-ready:pointer-events-none data-ready:opacity-0"
          >
            {placeholder}
          </div>
        )}
      </div>
    </div>
  )
}
