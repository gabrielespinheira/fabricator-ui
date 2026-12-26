"use client"

import * as React from "react"

import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { FramePreview } from "@/components/fabricator/frame-preview"
import {
  createShellOptionsMessage,
  getShellPreviewQuery,
  isShellPreviewReady,
  SHELL_PREVIEW_PATH,
} from "@/app/(app)/(create)/lib/shell-preview"
import type { PlaygroundOptions } from "@/app/(view)/app-shell/_lib/options"

/**
 * The web app the setup makes: the shell's preview app (the one /app-shell
 * runs, with the options the install writes) in an iframe, drawn at a desktop's
 * width and scaled into the column; a phone gets its phone layout, as a desktop
 * scaled that far is unreadable. It follows the site settings, so it wears the
 * look set above it. It's a picture here: inert, with no pointer events, so the
 * page scrolls past it and nothing inside takes a click or focus.
 */
export function ShellIllustration({
  options,
  hasShell,
}: {
  options: PlaygroundOptions
  /** Off shows the same page without the App Shell around it. */
  hasShell: boolean
}) {
  const query = getShellPreviewQuery(options, null, false, undefined, hasShell)
  const ref = React.useRef<HTMLDivElement>(null)
  // Read once: a new address would reload the frame. Later choices go to it as
  // messages, and once more when it says it's ready, for one made before that.
  const [src] = React.useState(`${SHELL_PREVIEW_PATH}${query}`)

  React.useEffect(() => {
    const getFrame = () => ref.current?.querySelector("iframe")?.contentWindow
    const send = () =>
      getFrame()?.postMessage(
        createShellOptionsMessage(query),
        window.location.origin
      )
    const onMessage = (event: MessageEvent) => {
      if (event.source === getFrame() && isShellPreviewReady(event.data)) send()
    }
    send()
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [query])

  return (
    <div
      role="img"
      aria-label={
        hasShell
          ? "Your look on a web app in the App Shell."
          : "Your look on a web app without the App Shell."
      }
      className="overflow-hidden rounded-2xl shadow-surface-2 ring-1 ring-border"
    >
      <div
        ref={ref}
        inert
        className="pointer-events-none aspect-[3/4] select-none sm:aspect-[16/10]"
      >
        <FramePreview
          src={src}
          title="Your web app"
          minWidth={1280}
          placeholder={<BlockSkeleton layout="app" />}
        />
      </div>
    </div>
  )
}
