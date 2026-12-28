"use client"

// One tooltip that travels between triggers: when a tooltip takes over from
// another, it starts where that one is drawn at that moment, mid-flight or
// not, and keeps its speed (tooltip-travel-model). A pointer crossing a
// toolbar is followed by one tooltip. Every tooltip on the page shares the
// last one shown. Reduce Motion, motion off and the keyboard open in place.
import * as React from "react"

import { isTooltipFromPointer } from "@/registry/bases/__base__/hooks/use-tooltip-scroll"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { resolveSpring } from "@/registry/bases/__base__/lib/spring-model"
import {
  didTooltipHandOver,
  getTooltipFlight,
  getTooltipFlightDuration,
  getTooltipPoint,
  readTooltipFlight,
  type TooltipFrame,
  type TooltipPoint,
} from "@/registry/bases/__base__/lib/tooltip-travel-model"

let last: {
  element: HTMLElement
  point: TooltipPoint
  flight: TooltipFrame[]
  startedAt: number
  removedAt: number | null
} | null = null

function getFlight(
  element: HTMLElement,
  point: TooltipPoint,
  style: CSSStyleDeclaration,
  now: number
) {
  if (!last || last.element === element) return []
  if (!isTooltipFromPointer() || isMotionReduced()) return []
  const hasHandedOver = didTooltipHandOver(
    {
      isClosed: last.element.hasAttribute("data-closed"),
      isInstant: last.element.hasAttribute("data-instant"),
      removedAt: last.removedAt,
    },
    now
  )
  if (!hasHandedOver) return []
  const spring = resolveSpring(
    style.getPropertyValue("--motion-spring-follow"),
    style.getPropertyValue("--motion-scale")
  )
  if (!spring) return []
  const drawn = readTooltipFlight(last.flight, now - last.startedAt)
  return getTooltipFlight(
    {
      x: { ...drawn.x, value: last.point.x + drawn.x.value - point.x },
      y: { ...drawn.y, value: last.point.y + drawn.y.value - point.y },
    },
    spring
  )
}

/** Ref callback for the tooltip's popup. */
export function useTooltipTravel() {
  return React.useCallback((element: HTMLElement | null) => {
    if (!element) return
    // The positioner places the popup after it mounts.
    const frame = requestAnimationFrame(() => {
      // The positioner flies, not the popup: a closing popup stays until its
      // own animations end, and would finish its flight first.
      const positioner = element.parentElement
      if (!positioner) return
      const style = getComputedStyle(element)
      const point = getTooltipPoint(
        positioner.getBoundingClientRect(),
        element.dataset.side,
        element.dataset.align,
        style.direction === "rtl"
      )
      const now = performance.now()
      const flight = getFlight(element, point, style, now)
      if (flight.length > 0) {
        positioner.animate(
          flight.map(({ x, y }) => ({
            translate: `${x.value}px ${y.value}px`,
          })),
          { duration: getTooltipFlightDuration(flight) }
        )
      }
      last = { element, point, flight, startedAt: now, removedAt: null }
    })
    return () => {
      cancelAnimationFrame(frame)
      if (last?.element === element) {
        last = { ...last, removedAt: performance.now() }
      }
    }
  }, [])
}
