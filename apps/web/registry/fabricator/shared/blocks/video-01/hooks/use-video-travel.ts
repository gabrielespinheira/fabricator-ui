"use client"

import * as React from "react"

import { getMotionScale } from "@/registry/bases/__base__/lib/motion-policy"

// The video is one picture that moves between its page and the corner. The
// place it leaves writes its box here, and the place it arrives in starts from
// that box, so nothing jumps while it plays on.
let departure: DOMRect | null = null

/** Marks the picture, in both of its places. */
export const VIDEO_PICTURE = { "data-video-picture": "" }

/** Call it before the change that moves the video. */
export function markVideoDeparture() {
  const picture = document.querySelector("[data-video-picture]")
  departure = picture?.getBoundingClientRect() ?? null
}

function toMilliseconds(value: string) {
  const amount = Number.parseFloat(value)
  if (!Number.isFinite(amount)) return 0
  return value.trim().endsWith("ms") ? amount : amount * 1000
}

/**
 * Carries the element from where the video was to where it is now. When what
 * had the keyboard went with the old place, `focus` hands it on.
 */
export function useVideoArrival(
  ref: React.RefObject<HTMLElement | null>,
  focus: () => void
) {
  const onArrive = React.useEffectEvent(focus)
  React.useLayoutEffect(() => {
    const from = departure
    departure = null
    const element = ref.current
    if (!element) return
    const active = document.activeElement
    if (!active || active === document.body || active.closest("[inert]"))
      onArrive()
    if (!from) return
    const style = getComputedStyle(element)
    const duration =
      toMilliseconds(style.getPropertyValue("--motion-sheet")) *
      getMotionScale(element)
    const to = element.getBoundingClientRect()
    if (duration <= 0 || to.width === 0 || from.width === 0) return
    element.animate(
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      {
        duration,
        easing:
          style.getPropertyValue("--motion-ease-drawer").trim() || "ease-out",
      }
    )
  }, [ref])
}
