"use client"

// One press and move for every gesture: Drag, Resize, Swipe and a textarea's
// grip. It listens to the page only while something is held, draws at most
// once a frame, and renders nothing: the Trait writes to its own element.
import * as React from "react"

import {
  getParentBox,
  getScale,
  isElement,
  isMac,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  type Axis,
  type Point,
  toHundredths,
} from "@/registry/bases/__base__/lib/composite-model"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import {
  type TrackedStore,
  useTracked,
} from "@/registry/bases/__base__/lib/tracked-store"

export type PointerMove = {
  /** Where the press was, and where the pointer is, in the viewport. */
  origin: Point
  point: Point
  /**
   * Travel since the press, in the parent's own pixels: a scaled or zoomed
   * page keeps the piece under the pointer, and so does one that scrolls.
   */
  delta: Point
}

export type PointerOptions = {
  disabled?: boolean
  /** Count only this axis towards the threshold. */
  axis?: Axis
  /** Travel that turns the press into a gesture. Below it, a tap stays a tap. */
  threshold?: number
  /**
   * Milliseconds a finger rests first, so a page of pieces still scrolls. A
   * part with `touch-action: none` has nothing to scroll and starts at once.
   */
  hold?: number
  /** Only a press inside a part that matches starts. */
  handle?: string
  /** Parts that keep their own press. */
  ignore?: string
  /** Counts travel in the part's own pixels, for one that changes size. */
  isSizing?: boolean
  /** Also given the element that was pressed. */
  onStart?: (move: PointerMove, target: Element) => void
  /** Measures, before anything on the page draws this frame. */
  onRead?: (move: PointerMove) => void
  onMove: (move: PointerMove) => void
  onEnd: (move: PointerMove) => void
  onCancel?: () => void
}

/** Parts where a press already moves something: a caret, a thumb, a scrubber. */
export const FIELDS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], video[controls], audio[controls]'
/**
 * Fields, and the controls a press activates. A pressable Surface isn't one:
 * a tap presses the card and travel moves it.
 */
export const CONTROLS =
  FIELDS +
  ', summary, [role="separator"], :is(button, a[href], [role="button"]):not([data-slot="composite-surface"])'

// A finger never rests on one pixel. Past this, it was scrolling.
const HOLD_TOLERANCE = 5

type Press = {
  id: number
  element: HTMLElement
  target: Element
  /** The part that was grabbed. It keeps the pointer, and shows its cursor. */
  grip: Element
  origin: Point
  point: Point
  /** How much larger than its layout the parent is drawn. */
  scale: Point
  scrollers: Scroller[]
  /** How far they have scrolled since the press, as it is drawn. */
  scrolled: Point
  isStarted: boolean
  hasMoved: boolean
  hasScrolled: boolean
  listeners: AbortController
  stopFrame?: () => void
  /** Set while a finger has yet to rest long enough. */
  holding?: ReturnType<typeof setTimeout>
}

export const ZERO: Point = { x: 0, y: 0 }

function getPoint(event: MouseEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

type Scroller = Point & { node: HTMLElement }

/** What can scroll the element away, and where each of them is now. */
function getScrollers(element: HTMLElement) {
  const scrollers: Scroller[] = []
  let node: HTMLElement | null = element
  // What is fixed or sticks stays where it is while the page scrolls.
  while (node && !/fixed|sticky/.test(getComputedStyle(node).position)) {
    node = node.parentElement
    if (node) scrollers.push({ node, x: node.scrollLeft, y: node.scrollTop })
  }
  return scrollers
}

function getScrolled(scrollers: readonly Scroller[]): Point {
  const total = { x: 0, y: 0 }
  for (const { node, x, y } of scrollers) {
    const by = { x: node.scrollLeft - x, y: node.scrollTop - y }
    if (!by.x && !by.y) continue
    const scale = getScale(node)
    total.x += by.x * scale.x
    total.y += by.y * scale.y
  }
  return total
}

// A press belongs to the innermost gesture that takes it.
const claimed = new WeakSet<Event>()

function createPointer() {
  let options: PointerOptions | undefined
  let press: Press | undefined

  function getMove({ point, origin, scrolled, scale }: Press): PointerMove {
    return {
      origin,
      point,
      delta: {
        x: toHundredths((point.x - origin.x + scrolled.x) / scale.x),
        y: toHundredths((point.y - origin.y + scrolled.y) / scale.y),
      },
    }
  }

  /** Lets go. Returns the press if it had become a gesture. */
  function release() {
    const current = press
    if (!current) return
    press = undefined
    clearTimeout(current.holding)
    current.stopFrame?.()
    current.listeners.abort()
    if (current.grip.hasPointerCapture?.(current.id))
      current.grip.releasePointerCapture(current.id)
    return current.isStarted ? current : undefined
  }

  function cancel() {
    if (release()) options?.onCancel?.()
  }

  function measure(current: Press) {
    if (!current.hasScrolled) return
    current.hasScrolled = false
    current.scrolled = getScrolled(current.scrollers)
  }

  function schedule(current: Press) {
    if (current.stopFrame) return
    current.stopFrame = startFrames({
      read() {
        measure(current)
        options?.onRead?.(getMove(current))
      },
      write() {
        current.stopFrame = undefined
        options?.onMove(getMove(current))
        return false
      },
    })
  }

  function start(current: Press) {
    current.isStarted = true
    // The pointer stays with the piece past the edge of the window.
    current.grip.setPointerCapture?.(current.id)
    options?.onStart?.(getMove(current), current.target)
    schedule(current)
  }

  function move(event: PointerEvent) {
    const current = press
    if (!current || !options || event.pointerId !== current.id) return
    current.point = getPoint(event)
    if (current.isStarted) {
      current.hasMoved = true
      return schedule(current)
    }
    const { delta } = getMove(current)
    const { axis, threshold = 1 } = options
    if (current.holding !== undefined) {
      if (Math.hypot(delta.x, delta.y) > HOLD_TOLERANCE) release()
      return
    }
    const travel = axis ? Math.abs(delta[axis]) : Math.hypot(delta.x, delta.y)
    if (travel < threshold) return
    current.hasMoved = true
    start(current)
  }

  function up(event: PointerEvent) {
    if (event.pointerId !== press?.id) return
    press.point = getPoint(event)
    measure(press)
    const current = release()
    if (!current) return
    suppressClick(getView(current.element))
    options?.onEnd(getMove(current))
  }

  return {
    cancel,
    update(next: PointerOptions) {
      options = next
      if (next.disabled) cancel()
    },
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      const { currentTarget: element, nativeEvent, target } = event
      if (
        !options ||
        options.disabled ||
        event.defaultPrevented ||
        !event.isPrimary ||
        event.button !== 0 ||
        (event.ctrlKey && isMac()) ||
        claimed.has(nativeEvent) ||
        // React also passes on a press in a layer this part opened elsewhere.
        !isElement(target) ||
        !element.contains(target)
      )
        return
      const { handle, ignore, hold, isSizing } = options
      const grip = handle ? target.closest(handle) : element
      if (!grip || !element.contains(grip)) return
      const part = ignore ? target.closest(ignore) : null
      if (part && part !== grip && grip.contains(part)) return
      claimed.add(nativeEvent)
      // A release can go missing, as when the page freezes mid-press.
      cancel()
      const listeners = new AbortController()
      const current: Press = {
        id: event.pointerId,
        element,
        target,
        grip,
        origin: getPoint(nativeEvent),
        point: getPoint(nativeEvent),
        scale: getScale(isSizing ? element : getParentBox(element)),
        scrollers: getScrollers(element),
        scrolled: ZERO,
        isStarted: false,
        hasMoved: false,
        hasScrolled: false,
        listeners,
      }
      press = current
      if (
        hold &&
        event.pointerType === "touch" &&
        getComputedStyle(grip).touchAction !== "none"
      )
        current.holding = setTimeout(() => {
          current.holding = undefined
          start(current)
        }, hold)
      const view = getView(element)
      const listen = <Type extends keyof WindowEventMap>(
        type: Type,
        listener: (event: WindowEventMap[Type]) => void
      ) =>
        view.addEventListener(type, listener, {
          capture: true,
          signal: listeners.signal,
        })
      listen("pointermove", move)
      listen("pointerup", up)
      listen("pointercancel", (event) => {
        if (event.pointerId === current.id) cancel()
      })
      listen("lostpointercapture", (event) => {
        // A finger starts out captured by the part it touched, which loses it
        // to the grip. A grip that React moved takes it back; one that left
        // the page has lost it for good.
        const isOurs = event.target === grip || event.target === view.document
        if (event.pointerId !== current.id || !current.isStarted || !isOurs)
          return
        if (grip.isConnected) grip.setPointerCapture(current.id)
        else cancel()
      })
      listen("blur", (event) => {
        if (event.target === view) cancel()
      })
      listen("scroll", () => {
        current.hasScrolled = true
        if (current.isStarted) schedule(current)
      })
      listen("keydown", (event) => {
        if (event.key !== "Escape") return
        if (current.isStarted) stopEvent(event)
        cancel()
      })
      // A menu that opens takes the press, and none opens over a gesture. A
      // finger that picked a piece up and then stayed put wanted the menu.
      listen("contextmenu", (event) => {
        const isAsked = !event.isTrusted && !current.hasMoved
        if (current.isStarted && !isAsked) stopEvent(event)
        else cancel()
      })
      // Links, images and text would start a drag or a selection of their own.
      listen("dragstart", stopEvent)
      listen("selectstart", stopEvent)
    },
  }
}

function getView(element: Element) {
  return element.ownerDocument.defaultView ?? window
}

function stopEvent(event: Event) {
  event.preventDefault()
  event.stopPropagation()
}

// The browser follows a gesture's release with a click on what is under it: a
// mouse at once, a finger that barely moved some time after its touch ends.
function suppressClick(view: Window) {
  const listeners = new AbortController()
  const options = {
    capture: true,
    once: true,
    passive: false,
    signal: listeners.signal,
  }
  view.addEventListener("click", stopEvent, options)
  view.addEventListener(
    "touchend",
    (event) => {
      if (event.cancelable) event.preventDefault()
    },
    options
  )
  setTimeout(() => listeners.abort())
}

/**
 * Marks where a finger moves something, so a Drawer around it stays put. With
 * an axis, travel along the other one is still the Drawer's.
 */
export function ownTouch(axis?: Axis) {
  return { "data-base-ui-swipe-ignore": axis ?? "" }
}

/** The pointerdown handler of a gesture. Every render may pass new options. */
export function usePointer(options: PointerOptions) {
  const [pointer] = React.useState(createPointer)
  React.useLayoutEffect(() => pointer.update(options))
  React.useLayoutEffect(() => pointer.cancel, [pointer])
  return pointer.onPointerDown
}

/**
 * Once a finger holds a piece, the page stops scrolling under it. iOS only
 * honours a listener that was there before the touch.
 */
export function useStillPage(
  node: React.RefObject<HTMLElement | null>,
  held: React.RefObject<unknown>,
  isOn = true
) {
  React.useEffect(() => {
    const element = node.current
    if (!element || !isOn) return
    function onTouchMove(event: TouchEvent) {
      if (held.current && event.cancelable) event.preventDefault()
    }
    element.addEventListener("touchmove", onTouchMove, { passive: false })
    return () => element.removeEventListener("touchmove", onTouchMove)
  }, [node, held, isOn])
}

/** Renders what a gesture's content asked for, and only when a part it read changes. */
export function Live<T extends object>({
  store,
  children,
}: {
  store: TrackedStore<T>
  children: (state: T) => React.ReactNode
}) {
  return children(useTracked(store))
}
