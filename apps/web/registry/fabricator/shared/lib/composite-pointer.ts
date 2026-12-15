"use client"
import * as React from "react"

import type { Point } from "@/registry/bases/__base__/lib/composite-model"

type Pointer = { id: number; origin: Point; target: Element }

function getPoint(event: React.PointerEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

export function usePointer({
  disabled,
  onMove,
  onEnd,
  onCancel,
  preserveTarget = false,
  handle,
}: {
  disabled?: boolean
  onMove?: (delta: Point, event: React.PointerEvent) => void
  onEnd: (delta: Point, event: React.PointerEvent) => boolean
  onCancel?: () => void
  preserveTarget?: boolean
  /** A selector. When set, only a press inside a matching part starts. */
  handle?: string
}) {
  const pointer = React.useRef<Pointer | null>(null)
  const suppressClick = React.useRef(false)
  const [active, setActive] = React.useState(false)
  const cancel = React.useCallback(() => {
    const current = pointer.current
    if (!current) return
    pointer.current = null
    if (current.target.hasPointerCapture(current.id))
      current.target.releasePointerCapture(current.id)
    suppressClick.current = true
    setActive(false)
    onCancel?.()
  }, [onCancel])

  React.useEffect(() => {
    if (!active) return
    if (disabled) {
      cancel()
      return
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      cancel()
    }
    window.addEventListener("keydown", escape, true)
    window.addEventListener("blur", cancel)
    return () => {
      window.removeEventListener("keydown", escape, true)
      window.removeEventListener("blur", cancel)
    }
  }, [active, disabled, cancel])

  function difference(event: React.PointerEvent) {
    const current = pointer.current
    if (disabled || current?.id !== event.pointerId) return
    return {
      x: event.clientX - current.origin.x,
      y: event.clientY - current.origin.y,
    }
  }
  function abort(event: React.PointerEvent) {
    if (pointer.current?.id === event.pointerId) cancel()
  }

  return {
    onPointerDown(event: React.PointerEvent) {
      if (
        disabled ||
        event.defaultPrevented ||
        !event.isPrimary ||
        event.button !== 0 ||
        pointer.current
      )
        return
      if (!(event.target instanceof Element)) return
      if (
        event.target.closest(
          'input, textarea, select, [contenteditable="true"]'
        )
      )
        return
      const grip = handle ? event.target.closest(handle) : null
      if (handle && !grip) return
      if (!preserveTarget && !grip && event.target.closest("button, a[href]"))
        return
      // Capture on the pressed child for Swipe, so a plain tap can still activate it.
      const target = preserveTarget ? event.target : event.currentTarget
      target.setPointerCapture(event.pointerId)
      pointer.current = { id: event.pointerId, origin: getPoint(event), target }
      suppressClick.current = false
      setActive(true)
      event.stopPropagation()
    },
    onPointerMove(event: React.PointerEvent) {
      const delta = difference(event)
      if (delta) onMove?.(delta, event)
    },
    onPointerUp(event: React.PointerEvent) {
      const delta = difference(event)
      if (!delta) return
      pointer.current = null
      setActive(false)
      suppressClick.current = onEnd(delta, event)
    },
    onClickCapture(event: React.MouseEvent) {
      if (!suppressClick.current || event.detail === 0) return
      suppressClick.current = false
      event.preventDefault()
      event.stopPropagation()
    },
    onLostPointerCapture: abort,
    onPointerCancel: abort,
  }
}
