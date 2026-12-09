"use client"

// Marks focus that arrives without keyboard navigation with
// data-pointer-focus (pointer-focus-model), so a focusable region draws its
// ring only for Tab and F6: `focus-visible:not-data-pointer-focus:ring-1`.
// One set of document listeners serves every region on the page.
import * as React from "react"

import { createPointerFocusTracker } from "@/registry/bases/__base__/lib/pointer-focus-model"

let users = 0
let removeListeners: (() => void) | null = null

function listenForPointerFocus() {
  const tracker = createPointerFocusTracker()
  const onPointerDown = (event: PointerEvent) => {
    const active = document.activeElement
    const isInsideFocused =
      active instanceof HTMLElement &&
      active !== document.body &&
      event.target instanceof Node &&
      active.contains(event.target)
    tracker.press(isInsideFocused ? active : null)
  }
  const onKeyDown = (event: KeyboardEvent) => tracker.key(event)
  const onFocusIn = (event: FocusEvent) => {
    if (event.target instanceof Element) tracker.focus(event.target)
  }
  const onFocusOut = (event: FocusEvent) => {
    if (event.target instanceof Element) tracker.blur(event.target)
  }
  // Capture runs before the App Shell's F6 handler moves focus.
  document.addEventListener("pointerdown", onPointerDown, true)
  document.addEventListener("keydown", onKeyDown, true)
  document.addEventListener("focusin", onFocusIn, true)
  document.addEventListener("focusout", onFocusOut, true)
  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true)
    document.removeEventListener("keydown", onKeyDown, true)
    document.removeEventListener("focusin", onFocusIn, true)
    document.removeEventListener("focusout", onFocusOut, true)
  }
}

export function usePointerFocus() {
  React.useEffect(() => {
    users += 1
    removeListeners ??= listenForPointerFocus()
    return () => {
      users -= 1
      if (users > 0) return
      removeListeners?.()
      removeListeners = null
    }
  }, [])
}
