// Raises a piece above everything that would clip it while it is dragged. It
// stays the same element, so its state, a playing video and focus survive: the
// browser draws it in the top layer, and a stand-in keeps its place.
import { cn } from "cn"

import {
  getCenter,
  getParentBox,
  getScale,
} from "@/registry/bases/__base__/lib/composite-dom"
import type { Point } from "@/registry/bases/__base__/lib/composite-model"
import {
  getSpring,
  glide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"

export type Lifted = {
  /** Keeps the piece's place in the layout. Moving it moves that place. */
  standIn: HTMLElement
  /** Draws the piece with its middle here, in the viewport. */
  center: (point: Point) => void
  /**
   * Lets go of it here, at this speed. It lands in its place in the layout,
   * and is lowered there.
   */
  settle: (from: Point, velocity?: Point) => void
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

export function lift(piece: HTMLElement): Lifted {
  lower(piece)
  stopGlide(piece)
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
    return { x: (x - base.x) / zoom, y: (y - base.y) / zoom }
  }
  function draw(point: Point) {
    const { x, y } = getOffset(point)
    write("translate", x + "px " + y + "px")
  }
  let landing: AbortController | undefined
  const lifted: Lifted = {
    standIn,
    center(point) {
      // React puts a piece down when it moves it in the page.
      if (piece.popover && !piece.matches(":popover-open")) piece.showPopover()
      draw(point)
    },
    settle(from, velocity) {
      landing?.abort()
      const place = getCenter(standIn)
      draw(place)
      const animation = glide(piece, {
        from: getOffset(from),
        to: getOffset(place),
        velocity: velocity && {
          x: velocity.x / zoom,
          y: velocity.y / zoom,
        },
      })
      if (!animation) return lifted.lower()
      animation.finished.then(lifted.lower, () => undefined)
      // Its place scrolls away with the page meanwhile, and it goes there.
      landing = new AbortController()
      ownerDocument.addEventListener(
        "scroll",
        () => lifted.settle(getCenter(piece)),
        { capture: true, once: true, passive: true, signal: landing.signal }
      )
    },
    lower() {
      if (raised.get(piece) !== lifted) return
      raised.delete(piece)
      landing?.abort()
      stopGlide(piece)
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

/** Lets go of the piece here, at this speed, and it lands in its place. */
export function land(
  piece: HTMLElement | undefined,
  from: Point,
  velocity?: Point
) {
  if (piece?.getClientRects().length && getSpring(piece, "soft"))
    lift(piece).settle(from, velocity)
}

/** Makes a change to a list, and glides what it moved from where that was drawn. */
export function rearrange(
  list: HTMLElement,
  rows: readonly HTMLElement[],
  change: () => void
) {
  const spring = getSpring(list, "fade")
  if (!spring) return change()
  const scale = getScale(list)
  const { innerWidth, innerHeight } = list.ownerDocument.defaultView ?? window
  // In the list's own layout, so one that scrolls meanwhile moves nothing.
  function measure() {
    const { left, top } = list.getBoundingClientRect()
    const { scrollLeft, scrollTop } = list
    return rows.map((row) => {
      const box = row.getBoundingClientRect()
      return {
        x: (box.left - left) / scale.x + scrollLeft,
        y: (box.top - top) / scale.y + scrollTop,
        isSeen:
          box.bottom > 0 &&
          box.right > 0 &&
          box.top < innerHeight &&
          box.left < innerWidth,
      }
    })
  }
  const before = measure()
  change()
  // One that was still on its way turns towards its new place.
  const last = rows.map(stopGlide)
  const after = measure()
  rows.forEach((row, index) => {
    const [from, to] = [before[index], after[index]]
    // A long list moves by the hundred, mostly out of sight.
    if (!from || !to || !(from.isSeen || to.isSeen)) return
    const offset = { x: from.x - to.x, y: from.y - to.y }
    if (Math.abs(offset.x) < 1 && Math.abs(offset.y) < 1) return
    glide(row, { from: offset, velocity: last[index]?.velocity, spring })
  })
}
