"use client"

import * as React from "react"

import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { FramePreview } from "@/components/fabricator/frame-preview"
import {
  createShellOptionsMessage,
  getLookPreviewQuery,
  isShellPreviewReady,
  SHELL_PREVIEW_PATH,
} from "@/app/(app)/(create)/lib/shell-preview"
import type { PlaygroundOptions } from "@/app/(view)/app-shell/_lib/options"

/**
 * The web app the setup makes: the SaaS block in an iframe (getLookPreviewQuery),
 * for people to use while they set its look. It draws at its real size, so its
 * buttons are easy to press: a phone and a tablet get their own layouts, and
 * from 1280px the frame grows past the wizard's column to hold the desktop one.
 * It follows the site settings, so it wears the look set above it, and its
 * shortcuts and menus stay inside the frame.
 */
export function LookPreview({
  options,
  hasShell,
}: {
  options: PlaygroundOptions
  /** Off shows the same page without the App Shell around it. */
  hasShell: boolean
}) {
  const query = getLookPreviewQuery(options, hasShell)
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
      ref={ref}
      className="aspect-[3/4] overflow-hidden rounded-2xl shadow-surface-2 ring-1 ring-border sm:aspect-[4/3] xl:relative xl:left-1/2 xl:aspect-auto xl:h-[max(34rem,calc(100svh-22rem))] xl:w-[min(80rem,100vw-5rem)] xl:-translate-x-1/2"
    >
      <FramePreview
        src={src}
        title={
          hasShell
            ? "Your look on a web app in the App Shell"
            : "Your look on a web app without the App Shell"
        }
        placeholder={<BlockSkeleton layout="app" />}
      />
    </div>
  )
}
