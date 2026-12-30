"use client"

import * as React from "react"

import {
  getMinimizeProgress,
  shouldMinimize,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"

/** A press that moves less than this is still a tap on the player. */
const START = 8

/** What a drag shouldn't take over. */
const CONTROLS =
  'button, input, [role="slider"], [role="menu"], [data-slot="video-player-seek"]'

/**
 * Pulls a phone's player down to make it small. The page follows the finger
 * through two CSS variables on `pageRef`, `--video-drag` (pixels) and
 * `--video-small` (0 to 1), and `data-settling` lets it ease back.
 */
export function useVideoDrag(
  pageRef: React.RefObject<HTMLElement | null>,
  onMinimize: () => void
) {
  const drag = React.useRef<{
    id: number
    x: number
    y: number
    isMoving: boolean
    last: { y: number; at: number }
    speed: number
  } | null>(null)
  const hasMoved = React.useRef(false)

  function move(distance: number) {
    const style = pageRef.current?.style
    style?.setProperty("--video-drag", `${distance}px`)
    style?.setProperty("--video-small", String(getMinimizeProgress(distance)))
  }

  function end(event: React.PointerEvent, isCancelled: boolean) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null
    if (!current.isMoving) return
    const distance = Math.max(0, event.clientY - current.y)
    // Held still before letting go, it isn't a flick anymore.
    const speed = event.timeStamp - current.last.at > 80 ? 0 : current.speed
    if (!isCancelled && shouldMinimize(distance, speed)) {
      onMinimize()
      return
    }
    if (pageRef.current) pageRef.current.dataset.settling = ""
    move(0)
  }

  return {
    onPointerDown: (event: React.PointerEvent) => {
      hasMoved.current = false
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        (event.target instanceof Element && event.target.closest(CONTROLS))
      )
        return
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        isMoving: false,
        last: { y: event.clientY, at: event.timeStamp },
        speed: 0,
      }
    },
    onPointerMove: (event: React.PointerEvent) => {
      const current = drag.current
      if (!current || current.id !== event.pointerId) return
      const distance = event.clientY - current.y
      if (!current.isMoving) {
        if (Math.hypot(distance, event.clientX - current.x) < START) return
        // Sideways or up isn't this gesture.
        if (distance < Math.abs(event.clientX - current.x)) {
          drag.current = null
          return
        }
        current.isMoving = true
        hasMoved.current = true
        event.currentTarget.setPointerCapture(event.pointerId)
        delete pageRef.current?.dataset.settling
      }
      const elapsed = event.timeStamp - current.last.at
      if (elapsed > 0)
        current.speed = ((event.clientY - current.last.y) / elapsed) * 1000
      current.last = { y: event.clientY, at: event.timeStamp }
      move(Math.max(0, distance))
    },
    onPointerUp: (event: React.PointerEvent) => end(event, false),
    onPointerCancel: (event: React.PointerEvent) => end(event, true),
    // The press that dragged doesn't pause the video too.
    onClickCapture: (event: React.MouseEvent) => {
      if (!hasMoved.current) return
      hasMoved.current = false
      event.stopPropagation()
    },
  }
}
