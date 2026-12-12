"use client"
import * as React from "react"
import {
  autoUpdate,
  flip,
  hide,
  offset,
  shift,
  useFloating,
} from "@floating-ui/react-dom"
import { cn } from "cn"
import { createPortal } from "react-dom"

import {
  FloatFrame,
  TextEffect,
} from "@/registry/bases/__base__/lib/composite-primitives"

type Content = { children: React.ReactNode }
type Placement = "top" | "bottom" | "left" | "right"
type Alignment = "start" | "center" | "end"
type FloatProps = Content & {
  relativeTo?: "parent" | "viewport" | HTMLElement
  placement?: Placement | "center"
  align?: Alignment
  gap?: number
  className?: string
}
function Anchored({
  anchor,
  placement,
  align,
  gap,
  className,
  children,
}: Content & {
  anchor: HTMLElement
  placement: Placement
  align: Alignment
  gap: number
  className?: string
}) {
  const speed = React.useContext(MotionSpeed)
  const {
    refs,
    floatingStyles,
    middlewareData,
    isPositioned,
    placement: side,
  } = useFloating({
    placement: align === "center" ? placement : `${placement}-${align}`,
    elements: { reference: anchor },
    strategy: "fixed",
    middleware: [
      offset(gap),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      hide(),
    ],
    whileElementsMounted: autoUpdate,
  })
  return createPortal(
    <div
      ref={refs.setFloating}
      data-motion={speed}
      data-placement={side}
      className={cn("z-50 max-w-[calc(100vw-1rem)]", className)}
      style={{
        ...floatingStyles,
        visibility:
          !isPositioned || middlewareData.hide?.referenceHidden
            ? "hidden"
            : undefined,
      }}
    >
      <FloatFrame>{children}</FloatFrame>
    </div>,
    anchor.ownerDocument.body
  )
}
function subscribeToMount() {
  return () => {}
}
export function Float({
  relativeTo = "parent",
  placement = "bottom",
  align = "center",
  gap = 0,
  className,
  children,
}: FloatProps) {
  const speed = React.useContext(MotionSpeed)
  const mounted = React.useSyncExternalStore(
    subscribeToMount,
    () => true,
    () => false
  )
  if (typeof relativeTo !== "string")
    return (
      <Anchored
        anchor={relativeTo}
        placement={placement === "center" ? "bottom" : placement}
        align={align}
        gap={gap}
        className={className}
      >
        {children}
      </Anchored>
    )
  const viewport = relativeTo === "viewport"
  const horizontal = placement === "left" || placement === "right"
  const cross = { start: "flex-start", center: "center", end: "flex-end" }[
    align
  ]
  const layer = (
    <div
      data-motion={viewport ? speed : undefined}
      data-placement={placement}
      className={cn(
        "pointer-events-none inset-0 z-10 flex *:pointer-events-auto",
        viewport ? "fixed z-50" : "absolute",
        {
          top: "items-start justify-center",
          bottom: "items-end justify-center",
          left: "items-center justify-start",
          right: "items-center justify-end",
          center: "items-center justify-center",
        }[placement],
        className
      )}
      style={{
        padding: gap,
        alignItems: horizontal ? cross : undefined,
        justifyContent:
          !horizontal && placement !== "center" ? cross : undefined,
      }}
    >
      <FloatFrame
        offset={viewport ? undefined : placement === "center" ? 0 : gap}
      >
        {children}
      </FloatFrame>
    </div>
  )
  if (viewport) return mounted ? createPortal(layer, document.body) : null
  return layer
}

type FadeOptions = { edges: "both" | "start" | "end"; size?: number }
const FadeEdge = React.createContext<FadeOptions | null>(null)
const fadeClasses = {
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
export function Fade({
  backdrop = false,
  strength = 0.35,
  edges = "both",
  size,
  children,
}: Partial<FadeOptions> & {
  backdrop?: boolean
  strength?: number
  children?: React.ReactNode
}) {
  const mask = React.useMemo(() => ({ edges, size }), [edges, size])
  if (backdrop)
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black"
        style={{ opacity: Math.max(0, Math.min(1, strength)) }}
      />
    )
  return <FadeEdge.Provider value={mask}>{children}</FadeEdge.Provider>
}
export function Scroll({
  axis = "y",
  className,
  style,
  role,
  tabIndex,
  children,
  ...props
}: React.ComponentProps<"div"> & { axis?: "x" | "y" }) {
  const mask = React.useContext(FadeEdge)
  const named = Boolean(props["aria-label"] || props["aria-labelledby"])
  const fadeStyle =
    mask?.size === undefined
      ? {}
      : { "--scroll-fade-size": Math.max(0, mask.size) + "px" }
  return (
    <div
      {...props}
      tabIndex={tabIndex ?? (named ? 0 : undefined)}
      role={role ?? (named ? "region" : undefined)}
      style={{ ...fadeStyle, ...style }}
      className={cn(
        "min-h-0 min-w-0 scrollbar-thin overscroll-contain",
        axis === "x" ? "overflow-x-auto" : "overflow-y-auto",
        mask && fadeClasses[axis][mask.edges],
        className
      )}
    >
      {children}
    </div>
  )
}

type Speed = "smooth" | "default" | "snappy" | "instant"
export const MotionSpeed = React.createContext<Speed | undefined>(undefined)
const directions = {
  slide: cn("slide-in-from-bottom-4"),
  left: cn("slide-in-from-right-12"),
  right: cn("slide-in-from-left-12"),
  up: cn("slide-in-from-bottom-12"),
  down: cn("slide-in-from-top-12"),
}
type Movement = keyof typeof directions | "fade"
type MotionStyle = { className?: string }
type MotionProps = Content &
  MotionStyle &
  React.ContextType<typeof TextEffect> & {
    speed?: Speed
    enter?: Movement
    exit?: "slide" | "fade"
    visible?: boolean
  }
export function Motion({
  className,
  children,
  speed,
  enter,
  exit,
  visible = true,
  effect,
  by,
}: MotionProps) {
  const inherited = React.useContext(MotionSpeed)
  const text = React.useContext(TextEffect)
  const textEffect = React.useMemo(
    () => ({ effect: effect ?? text.effect, by: by ?? text.by }),
    [effect, by, text]
  )
  const [present, setPresent] = React.useState(visible)
  const ref = React.useRef<HTMLDivElement>(null)
  const resolved = speed ?? inherited
  if (visible && !present) setPresent(true)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (visible || !element || !present) return
    let active = true
    const animations =
      exit && resolved !== "instant"
        ? element
            .getAnimations()
            .filter(
              (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName === "exit"
            )
        : []
    void Promise.allSettled(
      animations.map((animation) => animation.finished)
    ).then(() => {
      if (active) setPresent(false)
    })
    return () => {
      active = false
    }
  }, [visible, present, resolved, exit])
  if (!visible && !present) return null
  const transition = visible ? enter : exit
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
            !enter && !exit && "contents",
            transition &&
              resolved !== "instant" &&
              (visible
                ? "animate-in duration-popup fade-in"
                : "animate-out duration-popup-exit fill-mode-forwards fade-out"),
            visible && enter && enter !== "fade" && directions[enter],
            !visible && exit === "slide" && "slide-out-to-bottom-4"
          )}
        >
          {children}
        </div>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}
