"use client"

import * as React from "react"

import { getSiteSettings, useSiteSetting } from "@/lib/site-settings"
import { cn } from "@/lib/utils"

import {
  copyLook,
  getSnapshotDocument,
  getSnapshotFile,
  type SnapshotDevice,
} from "../_lib/snapshot"

// The hero's screen as a still page: real markup in the site's own styles, so
// it takes every look the bar can set, with no app running behind it. It has a
// document of its own, so the App Shell sees the device's width. The page
// around it copies its look in and keeps it in step.
//
// `children` holds its place until it has loaded in the current look.
export function DeviceSnapshot({
  device,
  css,
  children,
}: {
  device: SnapshotDevice
  /** The device's own rules for the page, as the running app gets them. */
  css?: string
  children: React.ReactNode
}) {
  const ref = React.useRef<HTMLIFrameElement>(null)
  const [iconLibrary] = useSiteSetting("iconLibrary")
  const [html, setHtml] = React.useState<string>()
  const [isLoaded, setIsLoaded] = React.useState(false)

  React.useEffect(() => {
    // Hydration starts from the default pack; the stored one follows at once.
    if (iconLibrary !== getSiteSettings().iconLibrary) return
    const controller = new AbortController()
    fetch(`/hero/${getSnapshotFile(device, iconLibrary)}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (response.ok) return response.text()
        throw new Error(`No snapshot for ${device}: ${response.status}`)
      })
      .then((markup) => {
        // Another icon pack goes into the page already there, so it changes
        // without a reload.
        const page = ref.current?.contentDocument
        if (page) page.body.innerHTML = markup
        else setHtml(getSnapshotDocument(document, markup, css))
      })
      .catch((error: unknown) => {
        // The placeholder stays, and pointing at it still loads the app.
        if (!controller.signal.aborted) console.error(error)
      })
    return () => controller.abort()
  }, [device, iconLibrary, css])

  const sync = React.useCallback(() => {
    const page = ref.current?.contentDocument
    if (page) copyLook(document.documentElement, page.documentElement)
  }, [])

  React.useEffect(() => {
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true })
    return () => observer.disconnect()
  }, [sync])

  return (
    <>
      {/* Covered once the still shows, so its pulse stops. */}
      <div
        className={cn(
          "absolute inset-0",
          isLoaded &&
            "[--loader-animation:none] [--loader-control-animation:none] [--loader-trace:none]"
        )}
      >
        {children}
      </div>
      {html !== undefined && (
        <iframe
          ref={ref}
          srcDoc={html}
          title="A still of the screen"
          sandbox="allow-same-origin"
          tabIndex={-1}
          aria-hidden
          onLoad={() => {
            sync()
            setIsLoaded(true)
          }}
          className={cn(
            "pointer-events-none absolute inset-0 block size-full bg-background transition-opacity duration-move ease-move",
            !isLoaded && "opacity-0"
          )}
        />
      )}
    </>
  )
}
