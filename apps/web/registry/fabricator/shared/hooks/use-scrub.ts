"use client"

// Dragging a label or a prefix to change the number beside it, as design tools
// do. The pointer is locked while a mouse drags, so a panel at the screen's
// edge never runs out of room. Moves are gathered and handed over once a
// frame, however fast the mouse reports them.
import * as React from "react"

import type { ControlScrub } from "@/registry/bases/__base__/hooks/use-controls"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"

/** Travel before a press counts as a drag, so a click still focuses the field. */
const DRAG_THRESHOLD = 3

// Safari shows a banner that pushes the page down when a pointer is locked.
function canLockPointer(event: React.PointerEvent) {
  return (
    event.pointerType === "mouse" &&
    "requestPointerLock" in Element.prototype &&
    !/^((?!chrome|android).)*safari/i.test(navigator.userAgent)
  )
}

/** The click that ends a drag isn't a click on the label. */
function swallowNextClick() {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation()
    event.preventDefault()
  }
  window.addEventListener("click", swallow, { capture: true, once: true })
  window.setTimeout(() => window.removeEventListener("click", swallow, true))
}

/**
 * The pointer handler of a scrub area. The ref is empty while there is nothing
 * to drag. Escape during a drag puts back the value it started from.
 */
function useScrub(target: React.RefObject<ControlScrub | null>) {
  const stop = React.useRef<(() => void) | null>(null)
  React.useEffect(() => () => stop.current?.(), [])

  return React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const scrub = target.current
      if (!scrub || event.button !== 0 || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest("button"))
        return
      const element = event.currentTarget
      const { pointerId } = event
      const locks = canLockPointer(event)
      let lastX = event.clientX
      let travel = 0
      let keys = { shiftKey: event.shiftKey, altKey: event.altKey }
      let isDragging = false
      let isLocked = false
      let stopFrame: (() => void) | null = null

      const flush = () => {
        stopFrame = null
        scrub.move(travel, keys)
        return false
      }
      const onMove = (moved: PointerEvent) => {
        if (moved.pointerId !== pointerId) return
        travel += isLocked ? moved.movementX : moved.clientX - lastX
        lastX = moved.clientX
        keys = { shiftKey: moved.shiftKey, altKey: moved.altKey }
        if (!isDragging) {
          if (Math.abs(travel) < DRAG_THRESHOLD) return
          isDragging = true
          travel = 0
          element.setPointerCapture(pointerId)
          element.setAttribute("data-scrubbing", "")
          // Refused locks (a second one too soon) leave the plain drag.
          if (locks)
            Promise.resolve(element.requestPointerLock()).catch(() => {})
          scrub.start()
          return
        }
        stopFrame ??= startFrames({ write: flush })
      }
      const finish = (isKept: boolean) => {
        const wasDragging = isDragging
        remove()
        if (!wasDragging) return
        if (isKept) {
          scrub.move(travel, keys)
          scrub.end()
          swallowNextClick()
        } else scrub.cancel()
      }
      const onUp = (released: PointerEvent) => {
        if (released.pointerId === pointerId) finish(true)
      }
      const onCancel = (cancelled: PointerEvent) => {
        if (cancelled.pointerId === pointerId) finish(false)
      }
      // The browser takes Escape for itself to unlock the pointer, so losing a
      // lock nobody gave back is an Escape too.
      const onLockChange = () => {
        const wasLocked = isLocked
        isLocked = document.pointerLockElement === element
        if (wasLocked && !isLocked) finish(false)
      }
      const onKeyDown = (pressed: KeyboardEvent) => {
        if (pressed.key !== "Escape" || !isDragging) return
        pressed.preventDefault()
        pressed.stopPropagation()
        finish(false)
      }
      const remove = () => {
        stop.current = null
        isDragging = false
        stopFrame?.()
        stopFrame = null
        element.removeAttribute("data-scrubbing")
        window.removeEventListener("pointermove", onMove)
        window.removeEventListener("pointerup", onUp)
        window.removeEventListener("pointercancel", onCancel)
        window.removeEventListener("keydown", onKeyDown, true)
        document.removeEventListener("pointerlockchange", onLockChange)
        if (document.pointerLockElement === element) document.exitPointerLock()
      }

      stop.current?.()
      stop.current = remove
      window.addEventListener("pointermove", onMove)
      window.addEventListener("pointerup", onUp)
      window.addEventListener("pointercancel", onCancel)
      window.addEventListener("keydown", onKeyDown, true)
      document.addEventListener("pointerlockchange", onLockChange)
    },
    [target]
  )
}

export { useScrub }
