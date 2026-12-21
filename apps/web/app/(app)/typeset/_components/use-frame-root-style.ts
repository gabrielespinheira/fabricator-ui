"use client"

import * as React from "react"

/**
 * Sets custom properties on the root of every same-origin frame inside
 * `ref`, again whenever a frame loads a page or posts that it's ready
 * (FrameReady), so a block draws in the playground's fonts. An inline style
 * on <html> outranks the site's own font rules (`:root[data-font]`).
 */
export function useFrameRootStyle(
  ref: React.RefObject<HTMLElement | null>,
  style: Record<string, string>
) {
  const key = JSON.stringify(style)

  React.useEffect(() => {
    const container = ref.current
    if (!container) return
    const properties = Object.entries(JSON.parse(key) as Record<string, string>)

    const apply = () => {
      for (const frame of container.querySelectorAll("iframe")) {
        const root = frame.contentDocument?.documentElement
        if (!root) continue
        for (const [name, value] of properties) {
          root.style.setProperty(name, value)
        }
      }
    }
    const handleMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin) apply()
    }

    apply()
    // `load` doesn't bubble, but it does pass the container while capturing.
    container.addEventListener("load", apply, true)
    window.addEventListener("message", handleMessage)
    return () => {
      container.removeEventListener("load", apply, true)
      window.removeEventListener("message", handleMessage)
    }
  }, [ref, key])
}
