// Raises a piece above everything that would clip it while it is dragged. It
// stays the same element, so its state, a playing video and focus survive: the
// browser draws it in the top layer, and a stand-in keeps its place.
import { cn } from "cn"

import {
  getCenter,
  getParentBox,
  getScale,
  toTranslate,
} from "@/registry/bases/__base__/lib/composite-dom"
import type { Point } from "@/registry/bases/__base__/lib/composite-model"

export type Lifted = {
  /** Keeps the piece's place in the layout. Moving it moves that place. */
  standIn: HTMLElement
  /** Draws the piece with its middle here, in the viewport. */
  center: (point: Point) => void
  /** Glides from here back to its place in the layout, and lowers it there. */
  settle: (from: Point) => void
  /** Puts everything back at once. */
  lower: () => void
}

const sides = ["top", "right", "bottom", "left"]
// What browsers style on every popover, besides its place and size.
const popoverStyles = [
  "color",
  "background-color",
  "overflow-x",
  "overflow-y",
  ...sides.flatMap((side) => [
    "padding-" + side,
    "border-" + side + "-width",
    "border-" + side + "-style",
    "border-" + side + "-color",
  ]),
]

/**
 * For a piece that will be lifted. A popover would replace these, and putting
 * one back inline keeps the browser off its fast path for every later move.
 */
export const liftable = cn("overflow-visible bg-transparent text-inherit")

const raised = new WeakMap<Element, Lifted>()

/** Whether a piece is up: held, or on its way back. */
export function isRaised(piece: Element) {
  return raised.has(piece)
}

/** Puts a piece back, if it is up. */
export function lower(piece: Element) {
  raised.get(piece)?.lower()
}

/**
 * How long a piece takes to move, and how. Its own classes carry the app's
 * motion setting, so nothing takes any time where nothing should move.
 */
function getTiming(piece: HTMLElement) {
  const { transitionDuration, transitionTimingFunction } =
    getComputedStyle(piece)
  return {
    // Test environments can't animate.
    duration: "animate" in piece ? parseFloat(transitionDuration) * 1000 : 0,
    // The first of a list, which only a transition can take.
    easing: /^[^(,]+(\([^)]*\))?/.exec(transitionTimingFunction)?.[0],
  }
}

export function lift(piece: HTMLElement): Lifted {
  lower(piece)
  const { style, ownerDocument } = piece
  const computed = getComputedStyle(piece)
  const { width, height, boxSizing } = computed
  const looks = popoverStyles.map(
    (name) => [name, computed.getPropertyValue(name)] as const
  )
  const scale = getScale(getParentBox(piece))
  const zoom = piece.currentCSSZoom ?? 1

  const standIn = ownerDocument.createElement(piece.localName)
  standIn.className = piece.className
  standIn.style.cssText = style.cssText
  Object.assign(standIn.style, {
    boxSizing,
    // Inline elements have no computed size.
    width: width === "auto" ? piece.offsetWidth + "px" : width,
    height: height === "auto" ? piece.offsetHeight + "px" : height,
    flex: "none",
    visibility: "hidden",
    translate: "none",
    rotate: "none",
    scale: "none",
  })

  const saved = new Map<string, string>()
  function write(name: string, value: string) {
    if (!saved.has(name)) saved.set(name, style.getPropertyValue(name))
    style.setProperty(name, value)
  }
  write("position", "fixed")
  write("top", "0px")
  write("left", "0px")
  write("right", "auto")
  write("bottom", "auto")
  for (const side of sides) write("margin-" + side, "0px")
  write("width", standIn.style.width)
  write("height", standIn.style.height)
  write("translate", "0px 0px")
  // The top layer leaves a scaled ancestor behind, but not a zoomed one.
  if (scale.x !== zoom || scale.y !== zoom)
    write("transform", "scale(" + scale.x / zoom + ", " + scale.y / zoom + ")")
  piece.before(standIn)
  if (piece.showPopover) {
    piece.popover = "manual"
    piece.showPopover()
    // Keep the piece's own look where the popover's would replace it.
    for (const [name, value] of looks)
      if (computed.getPropertyValue(name) !== value) write(name, value)
  } else {
    write("z-index", "50")
  }

  const base = getCenter(piece)
  function getOffset({ x, y }: Point) {
    return (x - base.x) / zoom + "px " + (y - base.y) / zoom + "px"
  }
  let glide: Animation | undefined
  const lifted: Lifted = {
    standIn,
    center(point) {
      // React puts a piece down when it moves it in the page.
      if (piece.popover && !piece.matches(":popover-open")) piece.showPopover()
      write("translate", getOffset(point))
    },
    settle(from) {
      const timing = getTiming(piece)
      if (!timing.duration) return lifted.lower()
      const translate = [getOffset(from), getOffset(getCenter(standIn))]
      glide = piece.animate({ translate }, { ...timing, fill: "forwards" })
      glide.finished.then(lifted.lower, () => undefined)
    },
    lower() {
      if (raised.get(piece) !== lifted) return
      raised.delete(piece)
      glide?.cancel()
      piece.removeAttribute("popover")
      for (const [name, value] of saved) style.setProperty(name, value)
      standIn.remove()
    },
  }
  raised.set(piece, lifted)
  return lifted
}

/** The mounted pieces by id, to find one again where a drop took it. */
export const pieces = new Map<string, HTMLElement>()

/** Glides the piece from where it was let go to its place in the layout. */
export function land(piece: HTMLElement | undefined, from: Point) {
  if (piece?.getClientRects().length && getTiming(piece).duration)
    lift(piece).settle(from)
}

const glides = new WeakMap<Element, Animation>()

/** Makes a change to a list, and glides what it moved from where that was drawn. */
export function rearrange(
  list: HTMLElement,
  rows: readonly HTMLElement[],
  change: () => void
) {
  const timing = rows[0] && getTiming(rows[0])
  if (!timing?.duration) return change()
  const scale = getScale(list)
  // In the list's own layout, so one that scrolls meanwhile moves nothing.
  function measure() {
    const { left, top } = list.getBoundingClientRect()
    const { scrollLeft, scrollTop } = list
    return rows.map((row) => {
      const box = row.getBoundingClientRect()
      return {
        x: (box.left - left) / scale.x + scrollLeft,
        y: (box.top - top) / scale.y + scrollTop,
      }
    })
  }
  const before = measure()
  change()
  for (const row of rows) glides.get(row)?.cancel()
  const after = measure()
  rows.forEach((row, index) => {
    const [from, to] = [before[index], after[index]]
    if (!from || !to || !row.isConnected) return
    const offset = { x: from.x - to.x, y: from.y - to.y }
    if (Math.abs(offset.x) < 1 && Math.abs(offset.y) < 1) return
    const translate = [toTranslate(offset), "0px 0px"]
    glides.set(row, row.animate({ translate }, timing))
  })
}
