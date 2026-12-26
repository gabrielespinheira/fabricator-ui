"use client"

import * as React from "react"
import {
  arrow as arrowMiddleware,
  autoUpdate,
  flip,
  hide,
  offset,
  shift,
  size,
  useFloating,
} from "@floating-ui/react-dom"
import { cn } from "cn"
import { createPortal } from "react-dom"

import {
  FloatPlacement,
  MotionSpeed,
  type Placement,
  warnOnce,
} from "@/registry/bases/__base__/lib/composite-context"
import {
  FOCUSABLE,
  isBefore,
  isElement,
  isVisible,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  corners,
  type ElementProps,
  type FloatArrow,
  FloatFrame,
  Frame,
  nestCorner,
  useFrameScope,
} from "@/registry/bases/__base__/lib/composite-frame"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { mergeProps } from "@/registry/bases/__base__/lib/use-render"
import { useDensity } from "@/registry/bases/__base__/ui/density"

type Side = Exclude<Placement, "center">
type Alignment = "start" | "center" | "end"
type Reference = HTMLElement | React.RefObject<HTMLElement | null>
type DismissReason = "escape" | "outside"

type LayerProps = ElementProps & {
  children: React.ReactNode
  placement?: Placement
  align?: Alignment
  /** Distance in pixels from the reference or the edge. */
  gap?: number
  className?: string
  /** Stacking order of the layer. */
  layer?: number
  /** Escape, or a press outside the layer and its reference. */
  onDismiss?: (reason: DismissReason) => void
  /** Keep Tab inside the layer, focus it on open and restore focus on close. */
  trapFocus?: boolean
}

type AnchoredProps = LayerProps & {
  /** A tip pointing at the reference, painted by the first Surface. */
  arrow?: boolean
  /** Be at least as wide as the reference. */
  matchWidth?: boolean
}

export type FloatProps = AnchoredProps & {
  relativeTo?: "parent" | "viewport" | Reference
}

/** Places a layer over its parent, at an edge of the window or beside an element. */
export function Float({
  relativeTo = "parent",
  arrow,
  matchWidth,
  ...layer
}: FloatProps) {
  if (relativeTo === "parent") return <Docked {...layer} />
  if (relativeTo === "viewport") return <ViewportLayer {...layer} />
  return (
    <AnchoredLayer
      {...layer}
      reference={relativeTo}
      arrow={arrow}
      matchWidth={matchWidth}
    />
  )
}

// The mounted layers that asked for keys or presses, the latest last.
type Layer = {
  element: HTMLElement
  trapsFocus: boolean
  /** The last press inside it, in the popups opened from it included. */
  pressed?: Event
}
const layers: Layer[] = []

/**
 * Whether a layer shows anything. A Motion inside can keep a closed one
 * mounted: it is empty then, or inert on its way out. A Fade beside it is too.
 */
function isOpen({ element }: Layer) {
  // Test environments without layout don't have the method.
  if (element.checkVisibility?.() === false || element.closest("[inert]"))
    return false
  return [...element.childNodes].some(
    (child) => !(isElement(child) && child.matches("[inert], [hidden]"))
  )
}

function getStops(element: HTMLElement) {
  return [...element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    // Text people can edit is a stop, whatever its tabIndex says.
    (stop) => (stop.tabIndex >= 0 || stop.isContentEditable) && isVisible(stop)
  )
}

// What can open over a layer and answer for itself, such as a Select's list.
const POPUP = '[role="menu"], [role="listbox"], [role="dialog"]'

/** Whether a popup around the element is on its way out. It keeps the focus to the end. */
function isClosing(element: Element) {
  return element.closest("[data-closed]") !== null
}

// The browser moves the focus to what a press lands on, or to nothing. A press
// that closes a layer from nowhere in particular leaves it where it went back to.
function keepFocus(page: Document) {
  const press = new AbortController()
  const options = { capture: true, signal: press.signal }
  page.addEventListener(
    "mousedown",
    (event) => {
      event.preventDefault()
      press.abort()
    },
    options
  )
  // A finger that scrolls instead never gets that far.
  page.addEventListener("pointerdown", () => press.abort(), options)
}

/** Escape, presses outside and the keyboard, for a layer that asked for them. */
function useLayer(
  node: React.RefObject<HTMLElement | null>,
  {
    anchor,
    isReady = true,
    onDismiss,
    trapFocus = false,
  }: Pick<LayerProps, "onDismiss" | "trapFocus"> & {
    anchor?: HTMLElement
    isReady?: boolean
  }
) {
  const current = React.useRef<Layer>(undefined)
  const dismiss = React.useRef(onDismiss)
  const answer = React.useRef<(event: KeyboardEvent) => boolean>(undefined)
  React.useLayoutEffect(() => {
    dismiss.current = onDismiss
  })
  const isActive = isReady && (trapFocus || onDismiss !== undefined)
  React.useLayoutEffect(() => {
    const element = node.current
    if (!isActive || !element) return
    const page = element.ownerDocument
    const opener = page.activeElement
    const origin = anchor ?? opener
    const layer: Layer = { element, trapsFocus: trapFocus }
    current.current = layer
    layers.push(layer)

    /** Whether the keys are for a popup that something else opened over it. */
    function isBehindPopup() {
      const popup = page.activeElement?.closest(POPUP)
      return (
        !!popup &&
        !isClosing(popup) &&
        !layer.element.contains(popup) &&
        !popup.contains(layer.element) &&
        !popup.contains(origin)
      )
    }
    function moveFocus(isBack: boolean) {
      const { activeElement: from } = page
      const stops = getStops(layer.element)
      const isPast = (stop: HTMLElement) =>
        from !== null && (isBack ? isBefore(stop, from) : isBefore(from, stop))
      // The browser finds the next one, until there is none.
      if (layer.element.contains(from) && stops.some(isPast)) return false
      stops.at(isBack ? -1 : 0)?.focus()
      return true
    }
    answer.current = (event) => {
      if (event.defaultPrevented || isImeComposing(event)) return false
      if (!isOpen(layer) || isBehindPopup()) return false
      const above = layers.slice(layers.indexOf(layer) + 1).filter(isOpen)
      if (event.key === "Escape" && dismiss.current && above.length === 0) {
        event.preventDefault()
        // A dialog around the layer stays open. It listens where React does.
        event.stopImmediatePropagation()
        dismiss.current("escape")
        return true
      }
      // Tab goes on inside a layer over this one, which may have its own trap.
      const isTaken = above.some(
        (other) =>
          other.trapsFocus || other.element.contains(page.activeElement)
      )
      if (event.key !== "Tab" || !trapFocus || isTaken) return false
      if (!moveFocus(event.shiftKey)) return false
      event.preventDefault()
      return true
    }
    function onKeyDown(event: KeyboardEvent) {
      // Inside, the content answers first, through the layer's own handler.
      if (isElement(event.target) && layer.element.contains(event.target))
        return
      answer.current?.(event)
    }
    function onPointerDown(event: PointerEvent) {
      const { target } = event
      // By the time the press reaches its target, React has told every layer
      // it is inside of.
      target?.addEventListener(
        "pointerdown",
        () => {
          const isInside = layers
            .slice(layers.indexOf(layer))
            .some(({ pressed }) => pressed === event)
          const at = isElement(target) ? target : null
          if (isInside || anchor?.contains(at) || !isOpen(layer)) return
          if (at && !at.closest(FOCUSABLE)) keepFocus(page)
          dismiss.current?.("outside")
        },
        { once: true }
      )
    }
    page.addEventListener("keydown", onKeyDown, true)
    page.addEventListener("pointerdown", onPointerDown, true)
    if (trapFocus && !element.contains(opener)) {
      const [first] = getStops(element)
      if (!first) element.tabIndex = -1
      ;(first ?? element).focus({ preventScroll: true })
    }
    return () => {
      answer.current = undefined
      layers.splice(layers.indexOf(layer), 1)
      page.removeEventListener("keydown", onKeyDown, true)
      page.removeEventListener("pointerdown", onPointerDown, true)
      // Focus would be lost with the layer, so it goes back to what opened it.
      const { activeElement, body } = page
      const back = (
        anchor?.matches(FOCUSABLE) ? anchor : opener
      ) as HTMLElement | null
      if (!back?.isConnected) return
      if (
        !activeElement ||
        activeElement === body ||
        element.contains(activeElement)
      )
        back.focus({ preventScroll: true })
      // It is in a popup that closes with the layer. React puts it back there
      // when this commit ends, so it has to move after that.
      else if (isClosing(activeElement))
        queueMicrotask(() => {
          if (page.activeElement && isClosing(page.activeElement))
            back.focus({ preventScroll: true })
        })
    }
  }, [node, anchor, isActive, trapFocus])
  return {
    onPointerDownCapture(event: React.PointerEvent) {
      if (current.current) current.current.pressed = event.nativeEvent
    },
    onKeyDown(event: React.KeyboardEvent) {
      if (answer.current?.(event.nativeEvent)) event.stopPropagation()
    },
  }
}

// The margins keep a layer that a class of yours makes smaller, as in
// `max-w-md`, on the side it belongs to.
const mains = {
  top: cn("mb-auto items-start"),
  bottom: cn("mt-auto items-end"),
  // Sides of the screen, whatever the text direction.
  left: cn("mr-auto [justify-content:left]"),
  right: cn("ml-auto [justify-content:right]"),
}
const crosses = {
  row: {
    start: cn("me-auto justify-start"),
    center: cn("mx-auto justify-center"),
    end: cn("ms-auto justify-end"),
  },
  column: {
    start: cn("mb-auto items-start"),
    center: cn("my-auto items-center"),
    end: cn("mt-auto items-end"),
  },
}

/** A layer over the whole parent, or the window, with its content at one edge. */
function Docked({
  placement = "bottom",
  align = "center",
  gap = 0,
  className,
  layer,
  onDismiss,
  trapFocus,
  children,
  isViewport = false,
  ref,
  style,
  ...props
}: LayerProps & { isViewport?: boolean }) {
  const node = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef<HTMLElement>(node, ref)
  const events = useLayer(node, { onDismiss, trapFocus })
  const position = React.useMemo(
    () => ({ side: placement, anchored: false }),
    [placement]
  )
  React.useEffect(() => {
    if (!isViewport)
      warnOnce(
        "float-parent",
        'Float relativeTo="parent" needs a positioned parent. A Surface is positioned by default.',
        () => {
          const parent = node.current?.parentElement
          return !!parent && getComputedStyle(parent).position === "static"
        }
      )
  }, [isViewport])
  const cross = placement === "top" || placement === "bottom" ? "row" : "column"
  const { corner } = React.useContext(Frame)
  const edge = React.useMemo(
    () =>
      isViewport || placement === "center" || !corner
        ? undefined
        : // From the parent's edge, not its padding.
          { corner, inset: 0, offset: gap },
    [isViewport, placement, corner, gap]
  )
  // Controls and images set straight on the layer follow the parent's corner
  // from the gap, as a Surface here does.
  const inner = edge ? nestCorner(edge, corners.control) : "initial"
  const variables = {
    "--composite-float-gap": gap + "px",
    "--composite-inner": inner,
    "--composite-control": inner,
  }
  return (
    <div
      ref={merged}
      data-slot="composite-float"
      data-placement={placement}
      {...mergeProps<"div">(events, props)}
      className={cn(
        "pointer-events-none inset-0 flex outline-none *:pointer-events-auto",
        placement === "center"
          ? "m-auto items-center justify-center"
          : cn(mains[placement], crosses[cross][align]),
        isViewport
          ? // Clear of a phone's notch and home indicator.
            "fixed z-50 pt-[max(var(--composite-float-gap),env(safe-area-inset-top))] pr-[max(var(--composite-float-gap),env(safe-area-inset-right))] pb-[max(var(--composite-float-gap),env(safe-area-inset-bottom))] pl-[max(var(--composite-float-gap),env(safe-area-inset-left))] [--float-available-height:calc(100dvh-max(var(--composite-float-gap),env(safe-area-inset-top))-max(var(--composite-float-gap),env(safe-area-inset-bottom)))]"
          : "absolute z-10 p-(--composite-float-gap)",
        className
      )}
      style={{ ...variables, zIndex: layer, ...style }}
    >
      <FloatPlacement.Provider value={position}>
        <FloatFrame edge={edge}>{children}</FloatFrame>
      </FloatPlacement.Provider>
    </div>
  )
}

/** What a layer portalled out of its place takes with it. */
function useScope() {
  const speed = React.useContext(MotionSpeed)
  const density = useDensity()
  const { shape, inverted } = useFrameScope()
  return {
    "data-motion": speed,
    "data-density": density,
    "data-shape": shape,
    "data-composite-theme": inverted ? "inverse" : undefined,
  }
}

const subscribeToNothing = () => () => {}

function ViewportLayer(props: LayerProps) {
  const scope = useScope()
  // The server has no page to draw in.
  const isMounted = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )
  return isMounted
    ? createPortal(<Docked {...scope} {...props} isViewport />, document.body)
    : null
}

// The server has no HTMLElement to compare with.
function isRef(
  reference: Reference
): reference is React.RefObject<HTMLElement | null> {
  return "current" in reference
}

function AnchoredLayer({
  reference,
  ...props
}: AnchoredProps & { reference: Reference }) {
  // A ref is only filled once the page is drawn, which React checks again for.
  const anchor = React.useSyncExternalStore(
    subscribeToNothing,
    () => (isRef(reference) ? reference.current : reference),
    () => null
  )
  return anchor ? <Anchored {...props} anchor={anchor} /> : null
}

function Anchored({
  anchor,
  placement = "bottom",
  align = "center",
  gap = 0,
  className,
  layer,
  arrow = false,
  matchWidth,
  onDismiss,
  trapFocus,
  children,
  ref,
  style,
  ...props
}: AnchoredProps & { anchor: HTMLElement }) {
  const scope = useScope()
  const node = React.useRef<HTMLDivElement>(null)
  const [tip, setTip] = React.useState<HTMLElement | null>(null)
  const wanted: Side = placement === "center" ? "bottom" : placement
  const {
    refs,
    floatingStyles,
    middlewareData,
    isPositioned,
    placement: resolved,
  } = useFloating({
    placement: align === "center" ? wanted : `${wanted}-${align}`,
    elements: { reference: anchor },
    strategy: "fixed",
    middleware: [
      offset(gap + (arrow ? 5 : 0)),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableWidth, availableHeight, rects, elements }) {
          const { style } = elements.floating
          style.setProperty("--float-available-width", availableWidth + "px")
          style.setProperty("--float-available-height", availableHeight + "px")
          style.setProperty(
            "--float-anchor-width",
            rects.reference.width + "px"
          )
        },
      }),
      arrow && arrowMiddleware({ element: tip, padding: 12 }),
      hide(),
    ],
    whileElementsMounted: autoUpdate,
  })
  const merged = useMergedRef<HTMLElement>(refs.setFloating, node, ref)
  const events = useLayer(node, {
    anchor,
    // Nothing takes focus while it waits, hidden, for its place.
    isReady: isPositioned,
    onDismiss,
    trapFocus,
  })
  const side: Side =
    (["top", "left", "right"] as const).find((name) =>
      resolved.startsWith(name)
    ) ?? "bottom"
  const { x: left, y: top } = middlewareData.arrow ?? {}
  const pointer = React.useMemo<FloatArrow | undefined>(
    () => (arrow ? { ref: setTip, side, style: { left, top } } : undefined),
    [arrow, side, left, top]
  )
  const position = React.useMemo(() => ({ side, anchored: true }), [side])
  const isHidden = !isPositioned || middlewareData.hide?.referenceHidden
  return createPortal(
    <div
      ref={merged}
      data-slot="composite-float"
      data-placement={side}
      {...scope}
      {...mergeProps<"div">(events, props)}
      className={cn(
        "z-50 max-h-(--float-available-height) max-w-[min(calc(100vw-1rem),var(--float-available-width))] outline-none",
        matchWidth && "min-w-(--float-anchor-width)",
        className
      )}
      style={{
        zIndex: layer,
        ...style,
        ...floatingStyles,
        ...(isHidden && { visibility: "hidden" }),
      }}
    >
      <FloatPlacement.Provider value={position}>
        <FloatFrame arrow={pointer}>{children}</FloatFrame>
      </FloatPlacement.Provider>
    </div>,
    anchor.ownerDocument.body
  )
}
