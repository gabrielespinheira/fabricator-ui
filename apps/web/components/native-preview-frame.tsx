"use client"

import * as React from "react"
import { useTheme } from "next-themes"

type PreviewProps = { name: string; title: string; fallback: React.ReactNode }

function LivePreview({
  url,
  fallback,
  title,
}: Omit<PreviewProps, "name"> & { url: string }) {
  const frame = React.useRef<HTMLIFrameElement>(null)
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  React.useLayoutEffect(() => {
    let observer: ResizeObserver | undefined
    function receive(event: MessageEvent<unknown>) {
      if (
        event.origin !== location.origin ||
        event.source !== frame.current?.contentWindow
      )
        return
      if (event.data === "native-preview-ready") {
        const iframe = frame.current
        const showcase =
          iframe?.contentDocument?.querySelector("[data-showcase]")
        if (iframe && showcase) {
          observer = new ResizeObserver(() => {
            iframe.style.height =
              Math.ceil(
                Math.max(
                  showcase.getBoundingClientRect().height,
                  showcase.scrollHeight
                )
              ) + "px"
          })
          observer.observe(showcase)
        } else if (iframe) {
          iframe.style.height = "min(70svh, 40rem)"
        }
        setStatus("ready")
      }
      if (event.data === "native-preview-error") setStatus("error")
    }
    window.addEventListener("message", receive)
    const timeout = window.setTimeout(
      () => setStatus((current) => (current === "loading" ? "error" : current)),
      20000
    )
    return () => {
      observer?.disconnect()
      window.clearTimeout(timeout)
      window.removeEventListener("message", receive)
    }
  }, [])
  if (status === "error") return fallback
  return (
    <div className="relative">
      {status === "loading" && (
        <output className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
          Loading preview…
        </output>
      )}
      <iframe
        ref={frame}
        title={`${title} React Native preview`}
        src={url}
        className="block h-72 w-full border-0 aria-busy:invisible"
        aria-busy={status === "loading"}
      />
    </div>
  )
}

export function NativePreviewFrame({ name, fallback, title }: PreviewProps) {
  const figure = React.useRef<HTMLElement>(null)
  const [isVisible, setIsVisible] = React.useState(false)
  const { resolvedTheme } = useTheme()
  React.useEffect(() => {
    const element = figure.current
    if (!element) return
    // Both platform sections are server rendered. Only load the visible one.
    const observer = new ResizeObserver(() =>
      setIsVisible(element.offsetWidth > 0)
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const url = `/native-preview/index.html?example=${name}&theme=${resolvedTheme}`
  return (
    <figure ref={figure} className="w-full bg-background">
      {isVisible && resolvedTheme && (
        <LivePreview key={url} url={url} fallback={fallback} title={title} />
      )}
    </figure>
  )
}
