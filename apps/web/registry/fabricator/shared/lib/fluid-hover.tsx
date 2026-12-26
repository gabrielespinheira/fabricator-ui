"use client"

// Fluid hover: one highlight that glides to the item nearest the pointer, and
// a selection background that slides between selected items.
//
// Items are found by selector inside a positioned container, so a component
// only wires its container. The overlays fade in CSS and travel on two springs
// per axis: the edge facing the move is stiff and the one behind it soft, so
// they stretch toward the next item and gather as they land, and a new target
// mid-flight bends the motion instead of restarting it.
import * as React from "react"
import { cn } from "cn"

import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  createRectMotion,
  type EdgeRect,
  getRectEdgeSprings,
  isRectMotionAtRest,
  readRectMotion,
  type RectEdgeSprings,
  type RectMotion,
  resolveSpring,
  stepRectMotion,
} from "@/registry/bases/__base__/lib/spring-model"

type Rect = { top: number; left: number; width: number; height: number }

export type FluidHoverOptions = {
  /** Selector for the items, matched inside the container. */
  items: string
  /** Items matching this are never lit and never receive gap clicks. */
  disabled?: string
  /** Items matching this get the sliding selection background. */
  selected?: string
  /**
   * Items matching this are lit while the pointer is outside the container,
   * so keyboard navigation from the primitive moves the same highlight.
   */
  highlighted?: string
  /**
   * Which way the items run: y for lists, x for strips, xy for grids.
   * auto reads the container's aria-orientation, or data-orientation where
   * the primitive only sets that (Base UI), and is horizontal unless vertical.
   */
  axis?: "x" | "y" | "xy" | "auto"
  /** A click between items goes to the lit one. */
  gapClick?: boolean
}

const DEFAULT_DISABLED = '[data-disabled], [aria-disabled="true"], :disabled'
const ACTIVE_ATTR = "data-fluid-hover-active"

// What a container measures as it mounts, run together once the commit is in
// the page and before it paints: every read, then every write. Measured one by
// one, a page of tabs lays itself out again for each list.
type MountRead = () => (() => void) | void
let mountReads = new Set<MountRead>()

/** Queues a read whose returned write runs after every other queued read. */
export function measureOnMount(read: MountRead) {
  if (mountReads.size === 0) {
    queueMicrotask(() => {
      const reads = mountReads
      mountReads = new Set()
      const writes = Array.from(reads, (run) => run())
      for (const write of writes) write?.()
    })
  }
  mountReads.add(read)
  return () => {
    mountReads.delete(read)
  }
}

function sameRect(a: Rect | null, b: Rect | null) {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.top === b.top &&
      a.left === b.left &&
      a.width === b.width &&
      a.height === b.height)
  )
}

// Offsets, not bounding rects: CSS transforms on ancestors (a popup scaling
// in) don't distort them, and they match the space of absolute children.
function measure(element: HTMLElement, container: HTMLElement): Rect {
  let top = element.offsetTop
  let left = element.offsetLeft
  let ancestor = element.offsetParent as HTMLElement | null
  while (ancestor && ancestor !== container && container.contains(ancestor)) {
    top += ancestor.offsetTop + ancestor.clientTop
    left += ancestor.offsetLeft + ancestor.clientLeft
    ancestor = ancestor.offsetParent as HTMLElement | null
  }
  return { top, left, width: element.offsetWidth, height: element.offsetHeight }
}

// The layout rect to the subpixel. Offsets round to whole pixels, which
// leaves a sliver of fill beside an outlined item; the boxes carry the
// fraction. A box more than a pixel from its offset is under a transform (a
// row dropping in, a popup scaling), so that side keeps the offset.
export function refineRect(layout: Rect, fine: Rect | null): Rect {
  if (!fine) return layout
  const pick = (rough: number, exact: number) =>
    Math.abs(exact - rough) < 1 ? exact : rough
  return {
    top: pick(layout.top, fine.top),
    left: pick(layout.left, fine.left),
    width: pick(layout.width, fine.width),
    height: pick(layout.height, fine.height),
  }
}

// The fine rect `refineRect` reads: the item's centre from its box (a press
// scale keeps it), its size from the used width and height (which ignore
// transforms), in the container's padding box. Null when the container is
// scaled, or the size isn't a border-box length.
function measureFine(
  element: HTMLElement,
  container: HTMLElement
): Rect | null {
  const box = container.getBoundingClientRect()
  if (
    Math.abs(box.width - container.offsetWidth) >= 1 ||
    Math.abs(box.height - container.offsetHeight) >= 1
  ) {
    return null
  }
  const style = getComputedStyle(element)
  const width = parseFloat(style.width)
  const height = parseFloat(style.height)
  if (style.boxSizing !== "border-box" || !width || !height) return null
  const item = element.getBoundingClientRect()
  const centreX =
    item.left +
    item.width / 2 -
    box.left -
    container.clientLeft +
    container.scrollLeft
  const centreY =
    item.top +
    item.height / 2 -
    box.top -
    container.clientTop +
    container.scrollTop
  return {
    top: centreY - height / 2,
    left: centreX - width / 2,
    width,
    height,
  }
}

// Where an overlay draws over an item.
function measureOverlay(element: HTMLElement, container: HTMLElement): Rect {
  return refineRect(
    measure(element, container),
    measureFine(element, container)
  )
}

// How far a coordinate is outside a span; 0 inside it.
function getGap(start: number, size: number, at: number) {
  return Math.max(start - at, 0, at - (start + size))
}

/**
 * Whether a point is inside an item's box, by the geometry `pickNearest`
 * scores with.
 */
export function isUnderPoint(
  container: HTMLElement,
  element: HTMLElement,
  point: { x: number; y: number }
) {
  const box = container.getBoundingClientRect()
  const scaleX = container.offsetWidth ? box.width / container.offsetWidth : 1
  const scaleY = container.offsetHeight
    ? box.height / container.offsetHeight
    : 1
  const rect = measure(element, container)
  const left =
    box.left +
    (container.clientLeft + rect.left - container.scrollLeft) * scaleX
  const top =
    box.top + (container.clientTop + rect.top - container.scrollTop) * scaleY
  return (
    getGap(left, rect.width * scaleX, point.x) === 0 &&
    getGap(top, rect.height * scaleY, point.y) === 0
  )
}

// The item to light for a pointer position. Grids (xy) take the item under
// the pointer, else the nearest centre. Lists (y) and strips (x) measure along
// their axis so the gaps between items stay lit; when a strip wraps onto
// several rows (or a list into columns), the row under the pointer comes
// first, so items stacked in other rows never win.
function pickNearest(
  container: HTMLElement,
  elements: HTMLElement[],
  point: { x: number; y: number },
  axis: "x" | "y" | "xy"
) {
  const box = container.getBoundingClientRect()
  const scaleX = container.offsetWidth ? box.width / container.offsetWidth : 1
  const scaleY = container.offsetHeight
    ? box.height / container.offsetHeight
    : 1
  let best: HTMLElement | null = null
  // [distance to the item's row or column, 0 when the pointer is inside the
  // item along the axis else 1, distance to the item's centre]
  let bestScore: [number, number, number] = [Infinity, Infinity, Infinity]

  for (const element of elements) {
    const rect = measure(element, container)
    const left =
      box.left +
      (container.clientLeft + rect.left - container.scrollLeft) * scaleX
    const top =
      box.top + (container.clientTop + rect.top - container.scrollTop) * scaleY
    const width = rect.width * scaleX
    const height = rect.height * scaleY
    const gapX = getGap(left, width, point.x)
    const gapY = getGap(top, height, point.y)
    const toCentreX = Math.abs(point.x - (left + width / 2))
    const toCentreY = Math.abs(point.y - (top + height / 2))

    const score: [number, number, number] =
      axis === "xy"
        ? [
            0,
            gapX === 0 && gapY === 0 ? 0 : 1,
            Math.hypot(toCentreX, toCentreY),
          ]
        : axis === "x"
          ? [gapY, gapX === 0 ? 0 : 1, toCentreX]
          : [gapX, gapY === 0 ? 0 : 1, toCentreY]

    if (
      score[0] < bestScore[0] ||
      (score[0] === bestScore[0] &&
        (score[1] < bestScore[1] ||
          (score[1] === bestScore[1] && score[2] < bestScore[2])))
    ) {
      bestScore = score
      best = element
    }
  }
  return best
}

// `instant` marks a placement that was already true when the container
// mounted: it shows without the fade, so nothing eases in on load.
type Overlay = {
  rect: Rect | null
  session: number
  animate: boolean
  instant: boolean
}

/**
 * Where an overlay is, held outside React. The container that owns it hands
 * the store to its highlight and never renders when the highlight moves: a
 * pointer crossing a list would otherwise render the list, and every item
 * that reads a context of it, once per item crossed.
 */
export type OverlayStore = {
  get: () => Overlay
  set: (update: (current: Overlay) => Overlay) => void
  subscribe: (listener: () => void) => () => void
}

export function createOverlayStore(): OverlayStore {
  let overlay: Overlay = {
    rect: null,
    session: 0,
    animate: false,
    instant: false,
  }
  const listeners = new Set<() => void>()
  return {
    get: () => overlay,
    set(update) {
      const next = update(overlay)
      if (next === overlay) return
      overlay = next
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

function useOverlay(store: OverlayStore) {
  return React.useSyncExternalStore(store.subscribe, store.get, store.get)
}

// React events bubble through portals, so a submenu's events reach its parent
// menu. Only events from inside the container's own DOM count.
function isOwnEvent(event: React.SyntheticEvent) {
  return (event.currentTarget as Node).contains(event.target as Node)
}

// A nested container's gaps are its own: the pointer there lights, and a click
// there reaches, nothing of the outer one's.
export function isOwnRegion(container: Element | null, target: Element) {
  return target.closest("[data-fluid-hover]") === container
}

export function useFluidHover<T extends HTMLElement = HTMLElement>({
  items,
  disabled = DEFAULT_DISABLED,
  selected,
  highlighted,
  axis = "y",
  gapClick = true,
}: FluidHoverOptions) {
  const containerRef = React.useRef<T | null>(null)
  const litRef = React.useRef<HTMLElement | null>(null)
  const pointerInside = React.useRef(false)
  const frame = React.useRef<number | null>(null)
  // The container's own items, kept between pointer frames: finding them is
  // a query plus a `closest` per item. Any change the observer sees, and each
  // new pointer session, drops the list.
  const itemList = React.useRef<HTMLElement[] | null>(null)
  // Items that belong to this container, not to a nested fluid container
  // (a submenu rendered inside it, or portalled content).
  const ownItems = React.useCallback((selector: string) => {
    const container = containerRef.current
    if (!container) return []
    return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
      (element) => element.closest("[data-fluid-hover]") === container
    )
  }, [])
  const [hover] = React.useState(createOverlayStore)
  const [selection] = React.useState(createOverlayStore)

  const getItems = React.useCallback(() => {
    itemList.current ??= ownItems(items)
    return itemList.current.filter(
      (element) => !element.matches(disabled) && element.offsetParent !== null
    )
  }, [items, disabled, ownItems])

  // The item to light for a pointer position. One hit test gives the items
  // under the pointer, whatever the length of the list, and when one of them
  // holds the point it is the answer the full search would give. Every item
  // is measured only in a gap, where the nearest one has to be found.
  const findItem = React.useCallback(
    (
      container: HTMLElement,
      point: { x: number; y: number },
      along: "x" | "y" | "xy"
    ) => {
      const under = new Set<HTMLElement>()
      for (const element of document.elementsFromPoint(point.x, point.y)) {
        // A table row is never hit itself: its cells are.
        const item = element.closest<HTMLElement>(items)
        if (
          item &&
          item.closest("[data-fluid-hover]") === container &&
          !item.matches(disabled) &&
          item.offsetParent !== null
        )
          under.add(item)
      }
      const hit = pickNearest(container, [...under], point, along)
      if (hit && isUnderPoint(container, hit, point)) return hit
      return pickNearest(container, getItems(), point, along)
    },
    [items, disabled, getItems]
  )

  const light = React.useCallback(
    (element: HTMLElement | null, instant = false) => {
      const container = containerRef.current
      if (litRef.current !== element) {
        litRef.current?.removeAttribute(ACTIVE_ATTR)
        element?.setAttribute(ACTIVE_ATTR, "")
        litRef.current = element
      }
      const rect =
        element && container ? measureOverlay(element, container) : null
      hover.set((current) => {
        if (sameRect(current.rect, rect)) return current
        // Appearing (from nothing) fades in place; moving glides.
        return {
          rect,
          session: current.session,
          animate: current.rect !== null,
          instant,
        }
      })
    },
    [hover]
  )

  // Reads where the selection is, and returns the write that shows it.
  const readSelection = React.useCallback(
    (instant = false) => {
      const container = containerRef.current
      if (!container || !selected) return
      const element = ownItems(selected)[0] ?? null
      const rect =
        element && element.offsetParent !== null
          ? measureOverlay(element, container)
          : null
      return () =>
        selection.set((current) => {
          if (sameRect(current.rect, rect)) return current
          return {
            rect,
            session: current.session,
            // Slide between selected items; snap when one first appears.
            animate: current.rect !== null && rect !== null,
            instant,
          }
        })
    },
    [selected, ownItems, selection]
  )

  const syncSelection = React.useCallback(
    () => readSelection()?.(),
    [readSelection]
  )

  const syncHighlighted = React.useCallback(
    (instant = false) => {
      if (!containerRef.current || !highlighted || pointerInside.current) return
      light(ownItems(highlighted)[0] ?? null, instant)
    },
    [highlighted, light, ownItems]
  )

  // Selection and keyboard highlight follow the primitive's attributes.
  // The container often mounts later than the component (popups render in a
  // portal only while open), so observers attach with its ref.
  const observe = React.useCallback(
    (container: T) => {
      const cancelRead = measureOnMount(() => {
        const showSelection = readSelection(true)
        return () => {
          showSelection?.()
          syncHighlighted(true)
        }
      })
      const observer = new MutationObserver(() => {
        itemList.current = null
        syncSelection()
        syncHighlighted()
        // A lit item that left, or turned disabled (an accordion item that
        // opened), goes dark.
        if (
          litRef.current &&
          (!litRef.current.isConnected || litRef.current.matches(disabled))
        )
          light(null)
      })
      observer.observe(container, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          "data-highlighted",
          "data-focused",
          "data-selected",
          "data-checked",
          "data-active",
          "data-state",
          "data-pressed",
          "aria-selected",
          "aria-checked",
          "aria-pressed",
          "aria-current",
          "data-disabled",
          "data-popup-open",
          "aria-expanded",
        ],
      })
      // Keyboard focus moves the highlight too (e.g. tabs, where arrow keys
      // move focus without changing any attribute), when the pointer is away.
      const onFocusIn = (event: FocusEvent) => {
        if (pointerInside.current) return
        const target = event.target as HTMLElement
        const item = target.closest<HTMLElement>(items)
        if (
          item &&
          item.closest("[data-fluid-hover]") === container &&
          !item.matches(disabled) &&
          target.matches(":focus-visible")
        ) {
          light(item)
        }
      }
      const onFocusOut = (event: FocusEvent) => {
        if (pointerInside.current) return
        if (container.contains(event.relatedTarget as Node | null)) return
        light(null)
        syncHighlighted()
      }
      container.addEventListener("focusin", onFocusIn)
      container.addEventListener("focusout", onFocusOut)
      // The first report is the size it mounted with, already measured.
      let isFirst = true
      const resize = new ResizeObserver(() => {
        if (isFirst) {
          isFirst = false
          return
        }
        syncSelection()
        if (!litRef.current) return
        light(litRef.current.matches(disabled) ? null : litRef.current)
      })
      resize.observe(container)
      return () => {
        cancelRead()
        observer.disconnect()
        resize.disconnect()
        container.removeEventListener("focusin", onFocusIn)
        container.removeEventListener("focusout", onFocusOut)
      }
    },
    [items, disabled, light, readSelection, syncSelection, syncHighlighted]
  )

  const detach = React.useRef<(() => void) | null>(null)
  const attach = React.useCallback(
    (element: T | null) => {
      detach.current?.()
      detach.current = null
      containerRef.current = element
      itemList.current = null
      if (element) {
        detach.current = observe(element)
        return
      }
      // The popup unmounted: a fresh open starts outside the pointer session.
      pointerInside.current = false
      litRef.current?.removeAttribute(ACTIVE_ATTR)
      litRef.current = null
    },
    [observe]
  )

  React.useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
      // Forget the lit item too: effects can re-run without a remount (React
      // StrictMode), and `light` skips an item it believes is already lit.
      litRef.current?.removeAttribute(ACTIVE_ATTR)
      litRef.current = null
    },
    []
  )

  const onPointerEnter = React.useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse" || !isOwnEvent(event)) return
      pointerInside.current = true
      itemList.current = null
      hover.set((current) => ({
        ...current,
        session: current.session + 1,
        instant: false,
      }))
    },
    [hover]
  )

  const onPointerMove = React.useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse" || !isOwnEvent(event)) return
      pointerInside.current = true
      const point = { x: event.clientX, y: event.clientY }
      const isNested =
        event.target instanceof Element &&
        !isOwnRegion(event.currentTarget, event.target)
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = null
        const container = containerRef.current
        if (!container) return
        if (isNested) {
          light(null)
          return
        }
        const along =
          axis === "auto"
            ? (container.getAttribute("aria-orientation") ??
                container.getAttribute("data-orientation")) === "vertical"
              ? "y"
              : "x"
            : axis
        light(findItem(container, point, along))
      })
    },
    [axis, findItem, light]
  )

  const onPointerLeave = React.useCallback(() => {
    pointerInside.current = false
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    light(null)
    syncHighlighted()
  }, [light, syncHighlighted])

  const onClick = React.useCallback(
    (event: React.MouseEvent) => {
      if (!gapClick || !isOwnEvent(event)) return
      const target = event.target as HTMLElement
      const lit = litRef.current
      if (!lit || lit.matches(disabled)) return
      if (!isOwnRegion(containerRef.current, target)) return
      // Even disabled or newly mounted items own their clicks. The list
      // used for hit testing excludes them and can lag a DOM change.
      const item = target.closest(items)
      if (item && event.currentTarget.contains(item)) return
      if (
        target.closest("input, textarea, select, button, a, [contenteditable]")
      )
        return
      lit.click()
    },
    [gapClick, disabled, items]
  )

  return {
    /** Ref callback for the container (pass it to `ref`, or merge it with
     *  `useMergedRef`). Not named `ref`, so the React Compiler doesn't treat
     *  the whole return value as a ref. */
    attach,
    /** Spread onto the container. `data-fluid-hover` lets styles switch off
     *  per-item hover backgrounds inside a fluid container. */
    props: {
      "data-fluid-hover": "",
      onPointerEnter,
      onPointerMove,
      onPointerLeave,
      onClick,
    },
    hover,
    selection,
  }
}

type OverlayProps = {
  overlay: Overlay
  className?: string
} & Omit<React.ComponentProps<"span">, "children">

const toEdges = (rect: Rect): EdgeRect => ({
  left: rect.left,
  top: rect.top,
  right: rect.left + rect.width,
  bottom: rect.top + rect.height,
})

function drawOverlay(element: HTMLElement, rect: Rect) {
  element.style.transform = `translate(${rect.left}px, ${rect.top}px)`
  element.style.width = `${rect.width}px`
  element.style.height = `${rect.height}px`
}

// The lead and trail springs as the region sets them; null jumps instead:
// motion off, or Reduce Motion, which keeps the fade and drops the travel.
function readEdgeSprings(element: HTMLElement) {
  if (isMotionReduced()) return null
  const style = getComputedStyle(element)
  const scale = style.getPropertyValue("--motion-scale")
  const lead = resolveSpring(
    style.getPropertyValue("--motion-spring-lead"),
    scale
  )
  const trail = resolveSpring(
    style.getPropertyValue("--motion-spring-trail"),
    scale
  )
  return lead && trail ? { lead, trail } : null
}

// Places the overlay on its rect: at once when it appears, on the edge springs
// when it moves. Geometry is written straight to the element, one frame at a
// time, so React renders only when the target changes.
function useOverlayMotion(
  element: React.RefObject<HTMLSpanElement | null>,
  { rect, animate }: Overlay
) {
  const motion = React.useRef<RectMotion | null>(null)
  const target = React.useRef<EdgeRect | null>(null)
  const springs = React.useRef<RectEdgeSprings | null>(null)
  const frame = React.useRef<number | null>(null)
  const lastTime = React.useRef(0)

  React.useLayoutEffect(() => {
    const node = element.current
    if (!node || !rect) return
    const to = toEdges(rect)
    const edgeSprings = animate && motion.current ? readEdgeSprings(node) : null
    if (!edgeSprings || !motion.current) {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
      motion.current = createRectMotion(to)
      drawOverlay(node, rect)
      return
    }
    const current = motion.current
    springs.current = getRectEdgeSprings(
      {
        left: current.left.value,
        top: current.top.value,
        right: current.right.value,
        bottom: current.bottom.value,
      },
      to,
      edgeSprings.lead,
      edgeSprings.trail
    )
    target.current = to
    if (frame.current !== null) return
    const tick = (time: number) => {
      const elapsed = (time - lastTime.current) / 1000
      lastTime.current = time
      if (!motion.current || !target.current || !springs.current) return
      motion.current = stepRectMotion(
        motion.current,
        target.current,
        springs.current,
        elapsed
      )
      if (isRectMotionAtRest(motion.current, target.current)) {
        motion.current = createRectMotion(target.current)
        frame.current = null
      } else {
        frame.current = requestAnimationFrame(tick)
      }
      drawOverlay(node, readRectMotion(motion.current))
    }
    lastTime.current = performance.now()
    frame.current = requestAnimationFrame(tick)
  }, [element, rect, animate])

  React.useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
      frame.current = null
    },
    []
  )
}

function FluidHoverOverlay({
  overlay,
  className,
  ref,
  ...props
}: OverlayProps) {
  const element = React.useRef<HTMLSpanElement | null>(null)
  const mergedRef = useMergedRef(element, ref)
  useOverlayMotion(element, overlay)
  return (
    <span
      ref={mergedRef}
      aria-hidden
      data-visible={overlay.rect ? "" : undefined}
      data-animate={overlay.animate ? "" : undefined}
      data-instant={overlay.instant ? "" : undefined}
      className={cn(
        "pointer-events-none absolute top-0 left-0 -z-10 opacity-0 data-visible:opacity-100",
        className
      )}
      {...props}
    />
  )
}

/** The hover highlight. Render it as the first child of the container. */
function FluidHoverHighlight({
  hover,
  className,
  ...props
}: { hover: OverlayStore } & Omit<OverlayProps, "overlay">) {
  const overlay = useOverlay(hover)
  return (
    <FluidHoverOverlay
      key={overlay.session}
      overlay={overlay}
      data-slot="fluid-hover-highlight"
      className={cn("cn-fluid-hover-highlight", className)}
      {...props}
    />
  )
}

/** The selection background. Render it before the highlight. */
function FluidHoverSelection({
  selection,
  className,
  ...props
}: { selection: OverlayStore } & Omit<OverlayProps, "overlay">) {
  const overlay = useOverlay(selection)
  return (
    <FluidHoverOverlay
      overlay={overlay}
      data-slot="fluid-hover-selection"
      className={cn("cn-fluid-hover-selection", className)}
      {...props}
    />
  )
}

function setRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") return ref(value)
  if (ref) ref.current = value
}

/**
 * Attaches every ref to `node`. The disposer detaches them all: a callback
 * through the disposer it returned, or else with null like an object ref.
 */
function attachRefs<T>(refs: Array<React.Ref<T> | undefined>, node: T | null) {
  const cleanups = refs.map((ref) => setRef(ref, node))
  if (node === null) return
  return () => {
    cleanups.forEach((cleanup, index) => {
      if (typeof cleanup === "function") cleanup()
      else setRef(refs[index], null)
    })
  }
}

/** Merge up to three refs, with one disposer even for callbacks that use null to detach. */
function useMergedRef<T>(
  first?: React.Ref<T>,
  second?: React.Ref<T>,
  third?: React.Ref<T>
): React.RefCallback<T> {
  return React.useCallback(
    (node: T | null) => attachRefs([first, second, third], node),
    [first, second, third]
  )
}

export { FluidHoverHighlight, FluidHoverSelection, pickNearest, useMergedRef }
