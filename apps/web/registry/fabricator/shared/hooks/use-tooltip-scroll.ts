"use client"

// A tooltip the pointer opened closes once a scroll carries its trigger away:
// the pointer is over something else by then. Until the scroll rests, the
// triggers passing under the pointer open nothing; the first move after that
// opens the one the pointer is on. A trigger that stays put
// (a sticky header over a page that scrolls) keeps its tooltip, and so does
// one opened with the keyboard, which follows its trigger.
import * as React from "react"
import type { Tooltip } from "@base-ui/react/tooltip"

const MOVED_PX = 4
const REST_MS = 150

type Actions = NonNullable<Tooltip.Root.Props["actionsRef"]>

type Watched = { trigger: Element; x: number; y: number; actions: Actions }

let watched: Watched | null = null

/** Whether the pointer opened the tooltip that shows, rather than focus. */
export function isTooltipFromPointer() {
  return watched !== null
}

let held: Element | null = null
let scrollingUntil = 0

// Base UI opens on entering a trigger, and the pointer entered this one while
// the page scrolled: enter it again.
function handleMove(event: MouseEvent) {
  if (performance.now() < scrollingUntil) return
  document.removeEventListener("mousemove", handleMove, true)
  const trigger = held
  held = null
  if (!(event.target instanceof Node) || !trigger?.contains(event.target))
    return
  const { clientX, clientY } = event
  trigger.dispatchEvent(new MouseEvent("mouseenter", { clientX, clientY }))
}

function hold(trigger: Element) {
  held = trigger
  document.addEventListener("mousemove", handleMove, true)
}

// Closes the tooltip if its trigger has moved since it opened.
function letGo() {
  if (!watched) return
  const { trigger, actions } = watched
  const { x, y } = trigger.getBoundingClientRect()
  if (Math.hypot(x - watched.x, y - watched.y) < MOVED_PX) return
  watched = null
  scrollingUntil = performance.now() + REST_MS
  hold(trigger)
  actions.current?.close()
}

function handleScroll() {
  if (watched) {
    letGo()
  } else if (performance.now() < scrollingUntil) {
    scrollingUntil = performance.now() + REST_MS
  } else {
    document.removeEventListener("scroll", handleScroll, true)
  }
}

function watch(trigger: Element, actions: Actions) {
  const { x, y } = trigger.getBoundingClientRect()
  watched = { trigger, x, y, actions }
  // Scrolls don't bubble; the capture phase sees every scroller's.
  document.addEventListener("scroll", handleScroll, {
    capture: true,
    passive: true,
  })
}

/** The root's `actionsRef` and `onOpenChange`, with scrolling handled. */
export function useTooltipScroll({
  actionsRef,
  onOpenChange,
}: Pick<Tooltip.Root.Props, "actionsRef" | "onOpenChange">) {
  const ownActionsRef = React.useRef<Tooltip.Root.Actions | null>(null)
  const actions = actionsRef ?? ownActionsRef

  const handleOpenChange = (
    open: boolean,
    details: Tooltip.Root.ChangeEventDetails
  ) => {
    const isHover = details.reason === "trigger-hover"
    if (open && details.reason === "trigger-hover") {
      // The browser enters what a scroll brings under a resting pointer
      // before it reports the scroll.
      const { movementX, movementY } = details.event
      if (movementX === 0 && movementY === 0) letGo()
      if (performance.now() < scrollingUntil) {
        details.cancel()
        if (details.trigger) hold(details.trigger)
        return
      }
    }
    onOpenChange?.(open, details)
    if (details.isCanceled) return
    if (open && isHover && details.trigger) {
      watch(details.trigger, actions)
    } else if (!open && watched?.actions === actions) {
      watched = null
    }
  }

  return { actionsRef: actions, onOpenChange: handleOpenChange }
}
