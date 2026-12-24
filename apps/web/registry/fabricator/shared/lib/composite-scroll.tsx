"use client"

import * as React from "react"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  FOCUSABLE,
  getScale,
  isRtl,
} from "@/registry/bases/__base__/lib/composite-dom"
import type { Axis } from "@/registry/bases/__base__/lib/composite-model"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"

type Edges = { start: boolean; end: boolean }

export type ScrollProps = React.ComponentProps<"div"> & {
  axis?: Axis
  /** Soften the edges with content past them. */
  fade?: boolean | "both" | "start" | "end"
  /** The longest fade in pixels, up to half the viewport. */
  fadeSize?: number
  /** Settle on children. Each child, or each child of a single wrapper, is a stop. */
  snap?: "mandatory" | "proximity"
  scrollbar?: keyof typeof scrollbars
  /**
   * Horizontal strips only. Scroll sideways with a vertical wheel: always,
   * never, or by default where nothing around the strip scrolls vertically and
   * it has no snap.
   */
  wheel?: boolean
  /** Reports whether content remains past the start and the end. */
  onEdgeChange?: (edges: Edges) => void
}

const fades = {
  x: {
    both: cn("scroll-fade-x"),
    start: cn("scroll-fade-s"),
    end: cn("scroll-fade-e"),
  },
  y: {
    both: cn("scroll-fade-y"),
    start: cn("scroll-fade-t"),
    end: cn("scroll-fade-b"),
  },
}
// A single wrapper passes its stop on with a variable. A rule for the children
// of an :only-child would have the browser restyle everything inside any part
// of the page that gains or loses its only sibling, such as a popup's.
const stops = cn(
  "[:where(&>*)]:snap-start [:where(&>*:not(:only-child))]:[--composite-stop:none] [:where(&>*:only-child)]:[--composite-stop:start] [:where(&>*>*)]:[scroll-snap-align:var(--composite-stop)]"
)
const snaps = {
  mandatory: cn("snap-mandatory", stops),
  proximity: cn("snap-proximity", stops),
}
const scrollbars = {
  auto: "",
  thin: cn("scrollbar-thin"),
  hidden: cn("[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"),
}

// One observer measures every region. All of them are read before any is
// written to, so a page full of them is laid out once.
type Measure = () => () => void
const measured = new Map<Element, Set<Measure>>()
let sizes: ResizeObserver | undefined

function onSizes(entries: ResizeObserverEntry[]) {
  const due = new Set(
    entries.flatMap(({ target }) => [...(measured.get(target) ?? [])])
  )
  const writes = [...due].map((measure) => measure())
  for (const write of writes) write()
}

function watchSize(element: Element, measure: Measure) {
  sizes ??= new ResizeObserver(onSizes)
  const watchers = measured.get(element) ?? new Set()
  watchers.add(measure)
  measured.set(element, watchers)
  sizes.observe(element)
  return () => {
    watchers.delete(measure)
    if (watchers.size > 0) return
    measured.delete(element)
    sizes?.unobserve(element)
  }
}

function hasScrollTimeline() {
  return CSS.supports("animation-timeline: scroll()")
}

// How far past an edge its fade is at full strength, as the CSS has it.
const REVEAL = 64

/** Whether anything around the strip scrolls vertically, so the wheel is its. */
function isWheelTaken(strip: Element) {
  const { scrollingElement } = strip.ownerDocument
  for (let node = strip.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight <= node.clientHeight + 1) continue
    const { overflowY } = getComputedStyle(node)
    // The page scrolls unless something, such as a dialog, has locked it.
    if (
      node === scrollingElement
        ? overflowY !== "hidden"
        : /auto|scroll/.test(overflowY)
    )
      return true
  }
  return false
}

// Which part of a stop meets the same part of the strip, from start to end.
const alignments: Record<string, number | undefined> = {
  start: 0,
  center: 0.5,
  end: 1,
}

/** Where the strip can settle, as values of its scrollLeft. */
function getStops(strip: HTMLElement) {
  const [only] = strip.children
  const parts = strip.children.length === 1 ? only.children : strip.children
  const view = strip.getBoundingClientRect()
  const { scrollPaddingLeft, scrollPaddingRight } = getComputedStyle(strip)
  const before = parseFloat(scrollPaddingLeft) || 0
  const after = parseFloat(scrollPaddingRight) || 0
  const scale = getScale(strip).x
  const isMirrored = isRtl(strip)
  return Array.from(parts).flatMap((part) => {
    // Two values name the block axis, then the inline one.
    const align = getComputedStyle(part).scrollSnapAlign.split(" ").at(-1)
    const at = alignments[align ?? ""]
    if (at === undefined) return []
    const edge = isMirrored ? 1 - at : at
    const box = part.getBoundingClientRect()
    const travel =
      (box.left - view.left + (box.width - view.width) * edge) / scale
    return strip.scrollLeft + travel - before * (1 - edge) + after * edge
  })
}

/** Turns a vertical wheel sideways until the strip's end. */
function watchWheel(
  strip: HTMLElement,
  { isForced, snap }: { isForced: boolean; snap: ScrollProps["snap"] }
) {
  // One spin of the wheel keeps its owner and its target from start to end.
  let last = -Infinity
  let isOurs = false
  let target = 0
  // The stop a strip with mandatory ones is on its way to.
  let stop: number | undefined
  function onWheel(event: WheelEvent) {
    // Firefox counts a mouse's notch in lines only if the mode is read first.
    const { deltaMode, deltaX, deltaY, timeStamp } = event
    if (event.shiftKey || event.ctrlKey || event.defaultPrevented) return
    if (Math.abs(deltaY) <= Math.abs(deltaX)) return
    const pause = timeStamp - last
    last = timeStamp
    if (pause > 200) {
      isOurs = isForced || !isWheelTaken(strip)
      // A glide can outlast the pause between two notches.
      if (pause > 600) stop = undefined
      target = stop ?? strip.scrollLeft
    }
    if (!isOurs) return
    const isMirrored = isRtl(strip)
    const way = deltaY > 0 === isMirrored ? -1 : 1
    const limit = strip.scrollWidth - strip.clientWidth
    const range = isMirrored ? [-limit, 0] : [0, limit]
    const stops =
      snap === "mandatory"
        ? getStops(strip).map((left) =>
            Math.max(range[0], Math.min(range[1], left))
          )
        : []
    const ends = stops.length > 0 ? stops : range
    const end = way > 0 ? Math.max(...ends) : Math.min(...ends)
    const room = (end - target) * way
    // At an end, the wheel goes back to whatever is around.
    if (room < 1) return
    event.preventDefault()
    const unit = [1, 16, strip.clientWidth][deltaMode]
    target += Math.min(room, Math.abs(deltaY) * unit) * way
    // A mouse wheel jumps a notch at a time and a trackpad glides on its own.
    // The older property counts a notch as 120, however the page is zoomed.
    const { wheelDeltaY } = event as WheelEvent & { wheelDeltaY?: number }
    const isNotch =
      deltaMode !== 0 || (!!wheelDeltaY && wheelDeltaY % 120 === 0)
    if (stops.length > 0) {
      // A notch reaches the next stop, a trackpad the one it is nearest to.
      const next = stops
        .filter((left) => !isNotch || (left - target) * way > -1)
        .reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a))
      if (stop !== undefined && Math.abs(next - stop) < 1) return
      stop = next
    }
    const behavior =
      isNotch || stop !== undefined ? getScrollBehavior(strip) : "instant"
    // Sent to a place, it would settle on the stop nearby that a short notch
    // is leaving. Moved by a distance, it never goes back.
    if (snap === "proximity")
      strip.scrollBy({ left: target - strip.scrollLeft, behavior })
    else strip.scrollTo({ left: stop ?? target, behavior })
  }
  strip.addEventListener("wheel", onWheel, { passive: false })
  return () => strip.removeEventListener("wheel", onWheel)
}

/** A viewport over content longer than its space. */
export function Scroll({
  axis = "y",
  fade = false,
  fadeSize,
  snap,
  scrollbar = "thin",
  wheel,
  onEdgeChange,
  ref,
  role,
  tabIndex,
  className,
  style,
  children,
  ...props
}: ScrollProps) {
  const viewport = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef(viewport, ref)
  usePointerFocus()
  const isNamed = Boolean(props["aria-label"] || props["aria-labelledby"])
  const hasOwnStop = tabIndex !== undefined
  const reportsEdges = onEdgeChange !== undefined
  const report = React.useRef(onEdgeChange)
  React.useEffect(() => {
    report.current = onEdgeChange
  })

  React.useEffect(() => {
    const node = viewport.current
    if (!node) return
    const drawsFade = Boolean(fade) && !hasScrollTimeline()
    const watchesEdges = reportsEdges || drawsFade
    if (hasOwnStop && !watchesEdges) return
    let edges: Edges | undefined
    function measure() {
      const isRow = axis === "x"
      const size = node ? (isRow ? node.clientWidth : node.clientHeight) : 0
      const length = node ? (isRow ? node.scrollWidth : node.scrollHeight) : 0
      // Negative from the start of a row that runs right to left.
      const before = node
        ? Math.abs(isRow ? node.scrollLeft : node.scrollTop)
        : 0
      const after = length - size - before
      // The keyboard needs a way to scroll only while there is more to see,
      // and what can take focus inside brings itself into view.
      const isStop =
        length > size + 1 && (isNamed || !node?.querySelector(FOCUSABLE))
      return () => {
        if (!node) return
        if (!hasOwnStop) {
          if (isStop) node.tabIndex = 0
          else node.removeAttribute("tabindex")
        }
        if (drawsFade) {
          const [start, end] = isRow ? ["s", "e"] : ["t", "b"]
          node.style.setProperty(
            "--scroll-fade-" + start + "-strength",
            String(Math.min(1, before / REVEAL))
          )
          node.style.setProperty(
            "--scroll-fade-" + end + "-strength",
            String(Math.min(1, Math.max(0, after) / REVEAL))
          )
        }
        const next = { start: before > 1, end: after > 1 }
        if (edges?.start === next.start && edges.end === next.end) return
        edges = next
        report.current?.(next)
      }
    }
    // Content added later changes the length as much as content that grows.
    const watching = new Map<Element, () => void>()
    function watch() {
      if (!node) return
      const parts = new Set<Element>([node, ...node.children])
      for (const [element, stop] of watching)
        if (!parts.has(element)) {
          stop()
          watching.delete(element)
        }
      for (const element of parts)
        if (!watching.has(element))
          watching.set(element, watchSize(element, measure))
    }
    const changes = new MutationObserver(() => {
      watch()
      measure()()
    })
    changes.observe(node, { childList: true })
    watch()
    function onScroll() {
      measure()()
    }
    if (watchesEdges)
      node.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      node.removeEventListener("scroll", onScroll)
      changes.disconnect()
      for (const stop of watching.values()) stop()
    }
  }, [axis, fade, reportsEdges, hasOwnStop, isNamed])

  const turnsWheel = axis === "x" && (wheel ?? snap === undefined)
  React.useEffect(() => {
    if (viewport.current && turnsWheel)
      return watchWheel(viewport.current, { isForced: wheel === true, snap })
  }, [turnsWheel, wheel, snap])

  const size =
    fadeSize === undefined ? undefined : "min(50%, " + fadeSize + "px)"
  const variables = { "--scroll-fade-size": size }
  const faded = fade === true ? "both" : fade
  return (
    <div
      data-slot="composite-scroll"
      data-axis={axis}
      {...props}
      ref={merged}
      tabIndex={tabIndex}
      role={role ?? (isNamed ? "region" : undefined)}
      className={cn(
        "min-h-0 min-w-0 outline-none focus-visible:ring-ring focus-visible:ring-inset focus-visible:not-data-pointer-focus:ring-1",
        axis === "x"
          ? // What is in the strip keeps its width, unless a class lets it go.
            "overflow-x-auto overscroll-x-contain [:where(&>*,&>*>*)]:shrink-0"
          : "overflow-y-auto overscroll-y-contain",
        scrollbars[scrollbar],
        // The ring needs the edges the fade takes.
        faded &&
          cn(
            fades[axis][faded],
            "focus-visible:not-data-pointer-focus:scroll-fade-none"
          ),
        snap && cn(axis === "x" ? "snap-x" : "snap-y", snaps[snap]),
        className
      )}
      style={{ ...variables, ...style }}
    >
      {children}
    </div>
  )
}
