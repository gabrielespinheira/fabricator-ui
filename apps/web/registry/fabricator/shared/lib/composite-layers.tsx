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

import { warnOnce } from "@/registry/bases/__base__/lib/composite-context"
import {
  getScrollFade,
  resizeWithin,
  type ScrollFade,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  FloatFrame,
  TextEffect,
  useFrameScope,
  type FloatArrow,
} from "@/registry/bases/__base__/lib/composite-primitives"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"

type Content = { children: React.ReactNode }
type Placement = "top" | "bottom" | "left" | "right"
type Alignment = "start" | "center" | "end"
type Reference = HTMLElement | React.RefObject<HTMLElement | null>
type DismissReason = "escape" | "outside"
type FloatProps = Content & {
  relativeTo?: "parent" | "viewport" | Reference
  placement?: Placement | "center"
  align?: Alignment
  gap?: number
  className?: string
  /** Stacking order of the layer. */
  layer?: number
  /** Anchored layers only. A tip pointing at the reference, painted by the first Surface. */
  arrow?: boolean
  /** Anchored layers only. Be at least as wide as the reference. */
  matchWidth?: boolean
  /** Escape or a press outside the layer and its reference. */
  onDismiss?: (reason: DismissReason) => void
  /** Keep Tab inside the layer, focus it on open and restore focus on close. */
  trapFocus?: boolean
}

/** Where the nearest Float sits, so a slide can travel from the right side. */
export const FloatPlacement = React.createContext<{
  side: Placement | "center"
  anchored: boolean
} | null>(null)

const focusable =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

// Only the most recently opened layer answers Escape.
const layers: object[] = []

function useLayerBehavior(
  layer: React.RefObject<HTMLElement | null>,
  reference: HTMLElement | null,
  { onDismiss, trapFocus }: Pick<FloatProps, "onDismiss" | "trapFocus">
) {
  const dismiss = React.useRef(onDismiss)
  React.useEffect(() => {
    dismiss.current = onDismiss
  })
  const active = Boolean(onDismiss || trapFocus)
  React.useEffect(() => {
    const node = layer.current
    if (!active || !node) return
    const doc = node.ownerDocument
    const token = {}
    layers.push(token)
    const previous = doc.activeElement
    function contents() {
      return Array.from(node?.querySelectorAll<HTMLElement>(focusable) ?? [])
    }
    if (trapFocus && !node.contains(doc.activeElement)) {
      const first = contents()[0]
      if (first) first.focus({ preventScroll: true })
    }
    function onKeyDown(event: KeyboardEvent) {
      if (layers.at(-1) !== token || !node) return
      if (
        event.key === "Escape" &&
        dismiss.current &&
        !event.defaultPrevented
      ) {
        event.preventDefault()
        dismiss.current("escape")
      }
      if (event.key === "Tab" && trapFocus) {
        const items = contents()
        const first = items[0]
        const last = items.at(-1)
        if (!first || !last) return
        if (!node.contains(doc.activeElement)) {
          event.preventDefault()
          first.focus()
        } else if (event.shiftKey && doc.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && doc.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (layers.at(-1) !== token || !dismiss.current) return
      const target = event.target
      if (!(target instanceof Node)) return
      if (node?.contains(target) || reference?.contains(target)) return
      dismiss.current("outside")
    }
    doc.addEventListener("keydown", onKeyDown)
    doc.addEventListener("pointerdown", onPointerDown, true)
    return () => {
      layers.splice(layers.indexOf(token), 1)
      doc.removeEventListener("keydown", onKeyDown)
      doc.removeEventListener("pointerdown", onPointerDown, true)
      // Return focus when it would otherwise be lost with the layer.
      const lost =
        !doc.activeElement ||
        doc.activeElement === doc.body ||
        node.contains(doc.activeElement)
      const back = reference ?? previous
      if (lost && back instanceof HTMLElement && back.isConnected)
        back.focus({ preventScroll: true })
    }
  }, [active, trapFocus, layer, reference])
}

function Anchored({
  anchor,
  placement,
  align,
  gap,
  className,
  layer,
  arrow,
  matchWidth,
  onDismiss,
  trapFocus,
  children,
}: Content & {
  anchor: HTMLElement
  placement: Placement
  align: Alignment
  gap: number
  className?: string
  layer?: number
  arrow?: boolean
  matchWidth?: boolean
  onDismiss?: FloatProps["onDismiss"]
  trapFocus?: boolean
}) {
  const speed = React.useContext(MotionSpeed)
  const { shape, inverted } = useFrameScope()
  const [tip, setTip] = React.useState<HTMLElement | null>(null)
  const node = React.useRef<HTMLDivElement>(null)
  const {
    refs,
    floatingStyles,
    middlewareData,
    isPositioned,
    placement: resolved,
  } = useFloating({
    placement: align === "center" ? placement : `${placement}-${align}`,
    elements: { reference: anchor },
    strategy: "fixed",
    middleware: [
      offset(gap + (arrow ? 5 : 0)),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ availableWidth, availableHeight, rects, elements }) {
          const style = elements.floating.style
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
  const merged = useMergedRef(refs.setFloating, node)
  useLayerBehavior(node, anchor, { onDismiss, trapFocus })
  const side = resolved.split("-")[0]
  const settled: Placement =
    side === "top" || side === "left" || side === "right" ? side : "bottom"
  const tipData = middlewareData.arrow
  const pointer = React.useMemo<FloatArrow | undefined>(
    () =>
      arrow
        ? {
            ref: setTip,
            side: settled,
            style: {
              left: tipData?.x,
              top: tipData?.y,
            },
          }
        : undefined,
    [arrow, settled, tipData?.x, tipData?.y]
  )
  const placementContext = React.useMemo(
    () => ({ side: settled, anchored: true }),
    [settled]
  )
  return createPortal(
    <div
      ref={merged}
      data-motion={speed}
      data-placement={settled}
      data-composite-shape={shape}
      data-composite-theme={inverted ? "inverse" : undefined}
      className={cn(
        "max-h-(--float-available-height) max-w-[min(calc(100vw-1rem),var(--float-available-width))]",
        matchWidth && "min-w-(--float-anchor-width)",
        className
      )}
      style={{
        ...floatingStyles,
        zIndex: layer ?? 50,
        visibility:
          !isPositioned || middlewareData.hide?.referenceHidden
            ? "hidden"
            : undefined,
      }}
    >
      <FloatPlacement.Provider value={placementContext}>
        <FloatFrame arrow={pointer}>{children}</FloatFrame>
      </FloatPlacement.Provider>
    </div>,
    anchor.ownerDocument.body
  )
}
function subscribeToMount() {
  return () => {}
}
// The server has no HTMLElement global, so tell the two apart by shape.
function isRef(
  reference: Reference
): reference is React.RefObject<HTMLElement | null> {
  return "current" in reference
}
function useReference(reference: Reference | undefined) {
  const [element, setElement] = React.useState<HTMLElement | null>(
    reference === undefined || isRef(reference) ? null : reference
  )
  React.useLayoutEffect(() => {
    const next =
      reference === undefined
        ? null
        : isRef(reference)
          ? reference.current
          : reference
    if (next !== element) setElement(next)
  })
  return element
}
export function Float({
  relativeTo = "parent",
  placement = "bottom",
  align = "center",
  gap = 0,
  className,
  layer: zIndex,
  arrow,
  matchWidth,
  onDismiss,
  trapFocus,
  children,
}: FloatProps) {
  const speed = React.useContext(MotionSpeed)
  const { shape, inverted } = useFrameScope()
  const layer = React.useRef<HTMLDivElement>(null)
  const mounted = React.useSyncExternalStore(
    subscribeToMount,
    () => true,
    () => false
  )
  const anchored = typeof relativeTo !== "string"
  const reference = useReference(anchored ? relativeTo : undefined)
  useLayerBehavior(layer, null, {
    onDismiss: anchored ? undefined : onDismiss,
    trapFocus: anchored ? undefined : trapFocus,
  })
  const placementContext = React.useMemo(
    () => ({ side: placement, anchored: false }),
    [placement]
  )
  React.useEffect(() => {
    const parent = layer.current?.parentElement
    if (
      relativeTo === "parent" &&
      parent &&
      getComputedStyle(parent).position === "static"
    )
      warnOnce(
        "float-parent",
        'Float relativeTo="parent" needs a positioned parent. A Surface is positioned by default.'
      )
  }, [relativeTo])
  if (anchored) {
    if (!reference) return null
    return (
      <Anchored
        anchor={reference}
        placement={placement === "center" ? "bottom" : placement}
        align={align}
        gap={gap}
        className={className}
        layer={zIndex}
        arrow={arrow}
        matchWidth={matchWidth}
        onDismiss={onDismiss}
        trapFocus={trapFocus}
      >
        {children}
      </Anchored>
    )
  }
  const viewport = relativeTo === "viewport"
  const horizontal = placement === "left" || placement === "right"
  const cross = { start: "flex-start", center: "center", end: "flex-end" }[
    align
  ]
  const content = (
    <div
      ref={layer}
      data-motion={viewport ? speed : undefined}
      data-placement={placement}
      data-composite-shape={viewport ? shape : undefined}
      data-composite-theme={viewport && inverted ? "inverse" : undefined}
      className={cn(
        "pointer-events-none inset-0 flex *:pointer-events-auto",
        viewport ? "fixed" : "absolute",
        {
          top: cn("items-start justify-center"),
          bottom: cn("items-end justify-center"),
          left: cn("items-center justify-start"),
          right: cn("items-center justify-end"),
          center: cn("items-center justify-center"),
        }[placement],
        className
      )}
      style={{
        zIndex: zIndex ?? (viewport ? 50 : 10),
        padding: gap,
        alignItems: horizontal ? cross : undefined,
        justifyContent:
          !horizontal && placement !== "center" ? cross : undefined,
      }}
    >
      <FloatPlacement.Provider value={placementContext}>
        <FloatFrame
          offset={viewport ? undefined : placement === "center" ? 0 : gap}
        >
          {children}
        </FloatFrame>
      </FloatPlacement.Provider>
    </div>
  )
  if (viewport) return mounted ? createPortal(content, document.body) : null
  return content
}

export function Fade({
  strength = 0.35,
  color = "black",
  blur = 0,
  visible = true,
  from,
  onPress,
  className,
}: {
  /** @deprecated A standalone Fade is already a backdrop. */
  backdrop?: boolean
  strength?: number
  color?: React.CSSProperties["backgroundColor"]
  blur?: number
  /** Fade in and out instead of appearing at once. Stays mounted. */
  visible?: boolean
  /** A gradient strongest at this edge, for legible text over a photo. */
  from?: "top" | "bottom" | "left" | "right"
  /** Make the backdrop pressable, for example to close a panel. */
  onPress?: () => void
  className?: string
}) {
  const filter = blur > 0 ? "blur(" + blur + "px)" : undefined
  const mask = from
    ? "linear-gradient(to " +
      { top: "bottom", bottom: "top", left: "right", right: "left" }[from] +
      ", black, transparent)"
    : undefined
  return (
    <div
      data-composite-fade=""
      data-state={visible ? "visible" : "hidden"}
      aria-hidden="true"
      onClick={visible ? onPress : undefined}
      className={cn(
        "absolute inset-0 rounded-[inherit] transition-opacity duration-popup ease-out [corner-shape:inherit] motion-reduce:transition-none starting:opacity-0",
        onPress && visible ? "pointer-events-auto" : "pointer-events-none",
        className
      )}
      style={{
        opacity: visible ? 1 : 0,
        backgroundColor:
          "color-mix(in srgb, " +
          color +
          " " +
          resizeWithin(strength, 0, 1) * 100 +
          "%, transparent)",
        backdropFilter: filter,
        WebkitBackdropFilter: filter,
        maskImage: mask,
      }}
    />
  )
}

// Only the first and last few pixels change as the viewport reaches an edge.
// The middle of a long scroll needs no React updates or mask rewrites.
function scrollMask(axis: "x" | "y", start: number, end: number) {
  const stops = [
    "transparent",
    "rgb(0 0 0 / 8%)",
    "rgb(0 0 0 / 30%)",
    "rgb(0 0 0 / 70%)",
    "rgb(0 0 0 / 92%)",
    "black",
  ]
  const leading = start
    ? stops.map((color, i) => color + " " + (start * i) / 5 + "px")
    : ["black"]
  const trailing = end
    ? stops
        .map((color, i) => color + " calc(100% - " + (end * i) / 5 + "px)")
        .reverse()
    : ["black"]
  return (
    "linear-gradient(to " +
    (axis === "x" ? "right" : "bottom") +
    ", " +
    [...leading, ...trailing].join(", ") +
    ")"
  )
}

const snapTypes = {
  x: {
    mandatory: cn("snap-x snap-mandatory"),
    proximity: cn("snap-x snap-proximity"),
  },
  y: {
    mandatory: cn("snap-y snap-mandatory"),
    proximity: cn("snap-y snap-proximity"),
  },
}
const scrollbars = {
  auto: "",
  thin: cn("scrollbar-thin"),
  hidden: cn("[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"),
}

export function Scroll({
  axis = "y",
  fade = false,
  fadeSize = 40,
  snap,
  scrollbar = "thin",
  wheel = axis === "x",
  onEdgeChange,
  ref,
  className,
  role,
  tabIndex,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  axis?: "x" | "y"
  fade?: ScrollFade
  fadeSize?: number
  /** Settle on children. Each child, or each child of a single wrapper, is a stop. */
  snap?: "mandatory" | "proximity"
  scrollbar?: "auto" | "thin" | "hidden"
  /** Horizontal strips only. A vertical wheel scrolls sideways until an end. */
  wheel?: boolean
  /** Reports whether content remains hidden before and after the viewport. */
  onEdgeChange?: (edges: { start: boolean; end: boolean }) => void
}) {
  const viewport = React.useRef<HTMLDivElement>(null)
  const mergedRef = useMergedRef(viewport, ref)
  const named = Boolean(props["aria-label"] || props["aria-labelledby"])
  const edges = React.useRef(onEdgeChange)
  React.useEffect(() => {
    edges.current = onEdgeChange
  })
  const managesFocus = tabIndex === undefined && !named
  React.useEffect(() => {
    const node = viewport.current
    if (!node) return
    const horizontal = axis === "x"
    let last = ""
    let lastEdges = ""
    const update = () => {
      const rtl = horizontal && getComputedStyle(node).direction === "rtl"
      const length = horizontal ? node.scrollWidth : node.scrollHeight
      const size = horizontal ? node.clientWidth : node.clientHeight
      const [start, end] = getScrollFade(
        horizontal ? node.scrollLeft : node.scrollTop,
        length,
        size,
        Math.max(fadeSize, 1),
        true,
        rtl
      )
      const [maskStart, maskEnd] = fade
        ? getScrollFade(
            horizontal ? node.scrollLeft : node.scrollTop,
            length,
            size,
            fadeSize,
            fade,
            rtl
          )
        : [0, 0]
      // Without a name or a focusable child, the keyboard still needs a way in.
      if (managesFocus) {
        const reachable = length > size + 1 && !node.querySelector(focusable)
        if (reachable) node.setAttribute("tabindex", "0")
        else node.removeAttribute("tabindex")
      }
      const [before, after] = rtl ? [end, start] : [start, end]
      const edgeKey = String(before > 0) + String(after > 0)
      if (edgeKey !== lastEdges) {
        lastEdges = edgeKey
        edges.current?.({ start: before > 0, end: after > 0 })
      }
      const key = [maskStart, maskEnd, rtl].join("/")
      if (key === last) return
      last = key
      node.toggleAttribute(
        "data-fade-start",
        Boolean(rtl ? maskEnd : maskStart)
      )
      node.toggleAttribute("data-fade-end", Boolean(rtl ? maskStart : maskEnd))
      node.style.maskImage =
        maskStart || maskEnd ? scrollMask(axis, maskStart, maskEnd) : ""
    }
    const observer = new ResizeObserver(update)
    function observe() {
      if (!node) return
      observer.disconnect()
      observer.observe(node)
      for (const child of node.children) observer.observe(child)
      update()
    }
    function onWheel(event: WheelEvent) {
      if (!node || event.shiftKey || event.ctrlKey) return
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
      const max = node.scrollWidth - node.clientWidth
      const position = Math.abs(node.scrollLeft)
      // At an end, let the page take the wheel.
      if ((delta < 0 && position <= 0) || (delta > 0 && position >= max - 1))
        return
      event.preventDefault()
      const rtl = getComputedStyle(node).direction === "rtl"
      node.scrollLeft += rtl ? -delta : delta
    }
    const changes = new MutationObserver(observe)
    changes.observe(node, { childList: true })
    observe()
    node.addEventListener("scroll", update, { passive: true })
    if (horizontal && wheel)
      node.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      node.removeEventListener("scroll", update)
      node.removeEventListener("wheel", onWheel)
      observer.disconnect()
      changes.disconnect()
      node.style.removeProperty("mask-image")
      node.removeAttribute("data-fade-start")
      node.removeAttribute("data-fade-end")
    }
  }, [axis, fade, fadeSize, wheel, managesFocus])
  return (
    <div
      {...props}
      ref={mergedRef}
      tabIndex={tabIndex ?? (named ? 0 : undefined)}
      role={role ?? (named ? "region" : undefined)}
      className={cn(
        "min-h-0 min-w-0 overscroll-contain",
        scrollbars[scrollbar],
        axis === "x" ? "overflow-x-auto" : "overflow-y-auto",
        snap && snapTypes[axis][snap],
        snap && "*:snap-start [&>*:only-child>*]:snap-start",
        className
      )}
    >
      {children}
    </div>
  )
}

type Speed = "smooth" | "default" | "snappy" | "instant"
export const MotionSpeed = React.createContext<Speed | undefined>(undefined)
const entries = {
  slide: cn("slide-in-from-bottom-4"),
  left: cn("slide-in-from-right-12"),
  right: cn("slide-in-from-left-12"),
  up: cn("slide-in-from-bottom-12"),
  down: cn("slide-in-from-top-12"),
  scale: cn("zoom-in-(--motion-popup-scale)"),
  fade: "",
}
const exits = {
  slide: cn("slide-out-to-bottom-4"),
  left: cn("slide-out-to-left-12"),
  right: cn("slide-out-to-right-12"),
  up: cn("slide-out-to-top-12"),
  down: cn("slide-out-to-bottom-12"),
  scale: cn("zoom-out-(--motion-popup-scale)"),
  fade: "",
}
// A docked layer arrives from its own edge. An anchored one moves a little
// away from its reference.
const dockedEntries = {
  top: cn("slide-in-from-top-12"),
  bottom: cn("slide-in-from-bottom-12"),
  left: cn("slide-in-from-left-12"),
  right: cn("slide-in-from-right-12"),
  center: cn("zoom-in-(--motion-dialog-scale)"),
}
const dockedExits = {
  top: cn("slide-out-to-top-12"),
  bottom: cn("slide-out-to-bottom-12"),
  left: cn("slide-out-to-left-12"),
  right: cn("slide-out-to-right-12"),
  center: cn("zoom-out-(--motion-dialog-scale)"),
}
const anchoredEntries = {
  top: cn("slide-in-from-bottom-2"),
  bottom: cn("slide-in-from-top-2"),
  left: cn("slide-in-from-right-2"),
  right: cn("slide-in-from-left-2"),
  center: cn("zoom-in-(--motion-popup-scale)"),
}
const anchoredExits = {
  top: cn("slide-out-to-bottom-2"),
  bottom: cn("slide-out-to-top-2"),
  left: cn("slide-out-to-right-2"),
  right: cn("slide-out-to-left-2"),
  center: cn("zoom-out-(--motion-popup-scale)"),
}
type Entry = keyof typeof entries | "expand"
type Exit = keyof typeof exits | "collapse"
type MotionStyle = { className?: string }
type MotionProps = Content &
  MotionStyle &
  React.ContextType<typeof TextEffect> & {
    speed?: Speed
    enter?: Entry
    exit?: Exit
    visible?: boolean
    /** Milliseconds before the entry starts. */
    delay?: number
    /** Milliseconds between the entries of each child. */
    stagger?: number
    /** Changing this key plays the exit on the old content and the entry on the new. */
    swapKey?: React.Key
  }

function useTransitionClasses(enter?: Entry, exit?: Exit) {
  const float = React.useContext(FloatPlacement)
  function entryClass(movement?: Entry) {
    if (!movement || movement === "expand") return ""
    if (movement === "slide" && float)
      return (float.anchored ? anchoredEntries : dockedEntries)[float.side]
    return entries[movement]
  }
  function exitClass(movement?: Exit) {
    if (!movement || movement === "collapse") return ""
    if (movement === "slide" && float)
      return (float.anchored ? anchoredExits : dockedExits)[float.side]
    return exits[movement]
  }
  return { entry: entryClass(enter), exit: exitClass(exit) }
}

function waitForOwnAnimations(element: Element) {
  // Only this element's animations and transitions decide the unmount.
  return Promise.allSettled(
    element.getAnimations().map((animation) => animation.finished)
  )
}

export function Motion({
  className,
  children,
  speed,
  enter,
  exit,
  visible = true,
  delay,
  stagger,
  swapKey,
  effect,
  by,
  trigger,
}: MotionProps) {
  const inherited = React.useContext(MotionSpeed)
  const text = React.useContext(TextEffect)
  const textEffect = React.useMemo(
    () => ({
      effect: effect ?? text.effect,
      by: by ?? text.by,
      trigger: trigger ?? text.trigger,
    }),
    [effect, by, trigger, text]
  )
  const [present, setPresent] = React.useState(visible)
  const ref = React.useRef<HTMLDivElement>(null)
  const resolved = speed ?? inherited
  const animated = resolved !== "instant"
  const classes = useTransitionClasses(enter, exit)
  if (visible && !present) setPresent(true)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (visible || !element || !present) return
    let active = true
    const wait =
      exit && animated ? waitForOwnAnimations(element) : Promise.resolve()
    void wait.then(() => {
      if (active) setPresent(false)
    })
    return () => {
      active = false
    }
  }, [visible, present, animated, exit])
  if (!visible && !present) return null
  const expand = enter === "expand" || exit === "collapse"
  const transition = visible ? enter : exit
  const animation = cn(
    transition &&
      transition !== "expand" &&
      transition !== "collapse" &&
      animated &&
      (visible
        ? cn("animate-in duration-popup fade-in", classes.entry)
        : cn(
            "animate-out duration-popup-exit fill-mode-forwards fade-out",
            classes.exit
          ))
  )
  const body =
    swapKey !== undefined ? (
      <Swap
        swapKey={swapKey}
        enter={animated ? classes.entry : undefined}
        exit={animated && exit ? classes.exit : undefined}
      >
        {children}
      </Swap>
    ) : stagger && enter && animated && visible ? (
      React.Children.toArray(children).map((child, index) => (
        <div
          key={React.isValidElement(child) ? child.key : index}
          className={cn(
            "animate-in duration-popup fill-mode-backwards fade-in motion-reduce:animate-none",
            classes.entry
          )}
          style={{ animationDelay: (delay ?? 0) + index * stagger + "ms" }}
        >
          {child}
        </div>
      ))
    ) : expand ? (
      <div className="min-h-0 overflow-hidden">{children}</div>
    ) : (
      children
    )
  return (
    <MotionSpeed.Provider value={resolved}>
      <TextEffect.Provider value={textEffect}>
        <div
          ref={ref}
          data-motion={resolved}
          inert={!visible}
          className={cn(
            "min-w-0 motion-reduce:animate-none",
            className,
            !enter && !exit && swapKey === undefined && "contents",
            !stagger && animation,
            swapKey !== undefined && "grid *:[grid-area:1/1]",
            expand &&
              cn(
                "grid transition-[grid-template-rows,opacity] ease-out motion-reduce:transition-none",
                visible
                  ? "grid-rows-[1fr] opacity-100 duration-popup starting:grid-rows-[0fr] starting:opacity-0"
                  : "grid-rows-[0fr] opacity-0 duration-popup-exit",
                !animated && "transition-none"
              )
          )}
          style={
            delay && !stagger && visible
              ? { animationDelay: delay + "ms" }
              : undefined
          }
        >
          {body}
        </div>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}

// Keeps the outgoing content in the same grid cell until its exit ends.
function Swap({
  swapKey,
  enter,
  exit,
  children,
}: {
  swapKey: React.Key
  enter?: string
  exit?: string
  children: React.ReactNode
}) {
  const [current, setCurrent] = React.useState(swapKey)
  const [leaving, setLeaving] = React.useState<
    { key: React.Key; node: React.ReactNode }[]
  >([])
  const shown = React.useRef(children)
  if (swapKey !== current) {
    setCurrent(swapKey)
    if (exit !== undefined)
      setLeaving((items) => [...items, { key: current, node: shown.current }])
  }
  React.useLayoutEffect(() => {
    shown.current = children
  })
  return (
    <>
      {leaving.map((item) => (
        <Leaving
          key={"leaving-" + String(item.key)}
          className={exit}
          onDone={() =>
            setLeaving((items) =>
              items.filter((entry) => entry.key !== item.key)
            )
          }
        >
          {item.node}
        </Leaving>
      ))}
      <div
        key={"current-" + String(current)}
        className={cn(
          enter !== undefined &&
            cn(
              "animate-in duration-popup fade-in motion-reduce:animate-none",
              enter
            )
        )}
      >
        {children}
      </div>
    </>
  )
}

function Leaving({
  className,
  onDone,
  children,
}: {
  className?: string
  onDone: () => void
  children: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const done = React.useRef(onDone)
  React.useLayoutEffect(() => {
    done.current = onDone
  })
  React.useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    let active = true
    // Reduced motion removes the animation, so nothing would ever end.
    void waitForOwnAnimations(node).then(() => {
      if (active) done.current()
    })
    return () => {
      active = false
    }
  }, [])
  return (
    <div
      ref={ref}
      inert
      aria-hidden="true"
      className={cn(
        "pointer-events-none animate-out duration-popup-exit fill-mode-forwards fade-out motion-reduce:animate-none",
        className
      )}
    >
      {children}
    </div>
  )
}
