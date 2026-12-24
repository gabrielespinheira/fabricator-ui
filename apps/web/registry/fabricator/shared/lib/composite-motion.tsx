"use client"

import * as React from "react"
import { cn } from "cn"

import {
  FloatPlacement,
  MotionSpeed,
  type Speed,
  TextEffect,
  type TextEffects,
} from "@/registry/bases/__base__/lib/composite-context"
import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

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
// Inside a Float, a slide travels from the layer's own edge of the parent, or
// a little way from the element it is anchored to.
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

export type MotionProps = ElementProps &
  TextEffects & {
    children: React.ReactNode
    className?: string
    speed?: Speed
    enter?: keyof typeof entries | "expand"
    exit?: keyof typeof exits | "collapse"
    visible?: boolean
    /** Milliseconds before the entry starts. */
    delay?: number
    /** Milliseconds between the entries of each child. */
    stagger?: number
    /** Changing this key plays the exit on the old content and the entry on the new. */
    swapKey?: React.Key
  }

// Every wait follows the app's motion setting, as the durations do.
function toDelay(milliseconds: number) {
  return "calc(" + milliseconds + "ms * var(--motion-scale, 1))"
}

// A long list is in before anyone waits for the end of it.
const MAX_STAGGERED = 12

/** The entry and exit classes, which follow the Float around them. */
function useDirections(enter: MotionProps["enter"], exit: MotionProps["exit"]) {
  const float = React.useContext(FloatPlacement)
  const isSlide = { enter: enter === "slide", exit: exit === "slide" }
  return {
    entry:
      !enter || enter === "expand"
        ? ""
        : isSlide.enter && float
          ? (float.anchored ? anchoredEntries : dockedEntries)[float.side]
          : entries[enter],
    leave:
      !exit || exit === "collapse"
        ? ""
        : isSlide.exit && float
          ? (float.anchored ? anchoredExits : dockedExits)[float.side]
          : exits[exit],
  }
}

/** Calls back once the element's own animations are over, not its content's. */
function afterAnimations(element: Element, onDone: () => void) {
  let isWaiting = true
  const animations = (element.getAnimations?.() ?? []).filter(
    // One that repeats forever has no end to wait for.
    ({ effect }) => effect?.getComputedTiming().endTime !== Infinity
  )
  void Promise.allSettled(animations.map(({ finished }) => finished)).then(
    () => {
      if (isWaiting) onDone()
    }
  )
  return () => {
    isWaiting = false
  }
}

/** Shares a speed and text effects, and plays its content's entry and exit. */
export function Motion({
  className,
  children,
  speed,
  enter,
  exit,
  visible = true,
  delay = 0,
  stagger,
  swapKey,
  effect,
  by,
  trigger,
  ref,
  style,
  ...props
}: MotionProps) {
  const inheritedSpeed = React.useContext(MotionSpeed)
  const inheritedText = React.useContext(TextEffect)
  const text = React.useMemo(() => {
    const next = {
      effect: effect ?? inheritedText?.effect,
      by: by ?? inheritedText?.by,
      trigger: trigger ?? inheritedText?.trigger,
    }
    return next.effect ? { ...next, Player: TextMotion } : null
  }, [effect, by, trigger, inheritedText])
  const own = speed ?? inheritedSpeed
  const isAnimated = own !== "instant"
  const { entry, leave } = useDirections(enter, exit)

  const node = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef<HTMLElement>(node, ref)
  const [isPresent, setPresent] = React.useState(visible)
  if (visible && !isPresent) setPresent(true)
  React.useLayoutEffect(() => {
    if (visible || !isPresent || !node.current) return
    if (!exit || !isAnimated) return setPresent(false)
    return afterAnimations(node.current, () => setPresent(false))
  }, [visible, isPresent, isAnimated, exit])
  if (!visible && !isPresent) return null

  const isSwap = swapKey !== undefined
  const isExpanding = enter === "expand" || exit === "collapse"
  const isStaggered = Boolean(stagger && enter && !isSwap && !isExpanding)
  let content = children
  let look = ""
  if (isSwap) {
    look = cn("grid *:[grid-area:1/1]")
    content = (
      <Swap
        swapKey={swapKey}
        enter={isAnimated ? entry : undefined}
        exit={isAnimated && exit ? leave : undefined}
      >
        {children}
      </Swap>
    )
  } else if (isExpanding) {
    look = cn(
      "grid transition-[grid-template-rows,opacity]",
      visible
        ? "grid-rows-[1fr] duration-popup ease-enter starting:grid-rows-[0fr] starting:opacity-0"
        : "grid-rows-[0fr] opacity-0 duration-popup-exit ease-exit",
      !isAnimated && "transition-none"
    )
    content = <div className="min-h-0 overflow-hidden">{children}</div>
  } else {
    const entering = cn(
      "animate-in duration-popup ease-enter fill-mode-backwards fade-in",
      entry
    )
    if (isStaggered && stagger)
      // The wrappers stay for the exit, or the children would mount again.
      content = React.Children.toArray(children).map((child, index) => (
        <div
          key={React.isValidElement(child) ? child.key : index}
          className={isAnimated && visible ? entering : undefined}
          style={{
            animationDelay: toDelay(
              delay + Math.min(index, MAX_STAGGERED) * stagger
            ),
          }}
        >
          {child}
        </div>
      ))
    if (isAnimated && visible && enter && !isStaggered) look = entering
    if (isAnimated && !visible && exit)
      look = cn(
        "animate-out duration-popup-exit ease-exit fill-mode-forwards fade-out",
        leave
      )
  }
  const waits =
    delay > 0 && visible && !isStaggered ? toDelay(delay) : undefined
  return (
    <MotionSpeed.Provider value={own}>
      <TextEffect.Provider value={text}>
        <div
          data-slot="composite-motion"
          {...props}
          ref={merged}
          data-motion={own}
          inert={!visible || props.inert}
          className={cn(
            "min-w-0",
            // Only a speed or an effect to share: nothing to lay out.
            !enter && !exit && !isSwap && "contents",
            look,
            className
          )}
          style={{
            ...style,
            ...(waits &&
              (isExpanding
                ? { transitionDelay: waits }
                : { animationDelay: waits })),
          }}
        >
          {content}
        </div>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}

type Leaving = { id: number; node: React.ReactNode }

/** Keeps what was swapped out in the same grid cell until its exit ends. */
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
  const [{ id, key, leaving }, setCurrent] = React.useState<{
    id: number
    key: React.Key
    leaving: readonly Leaving[]
  }>({ id: 0, key: swapKey, leaving: [] })
  const shown = React.useRef(children)
  if (swapKey !== key)
    setCurrent({
      id: id + 1,
      key: swapKey,
      leaving:
        exit === undefined ? [] : [...leaving, { id, node: shown.current }],
    })
  React.useLayoutEffect(() => {
    shown.current = children
  })
  const remove = React.useCallback(
    (done: number) =>
      setCurrent((current) => ({
        ...current,
        leaving: current.leaving.filter((item) => item.id !== done),
      })),
    []
  )
  // In one list the same element plays both parts, so a video or a scroll
  // position that is on its way out carries on from where it was.
  return [...leaving, { id, node: children }].map((slide) => (
    <Slide
      key={slide.id}
      id={slide.id}
      look={slide.id === id ? enter : exit}
      onGone={slide.id === id ? undefined : remove}
    >
      {slide.node}
    </Slide>
  ))
}

function Slide({
  id,
  look,
  onGone,
  children,
}: {
  id: number
  look?: string
  /** Set once another took its place. */
  onGone?: (id: number) => void
  children: React.ReactNode
}) {
  const node = React.useRef<HTMLDivElement>(null)
  const isLeaving = onGone !== undefined
  React.useLayoutEffect(() => {
    if (node.current && onGone)
      return afterAnimations(node.current, () => onGone(id))
  }, [id, onGone])
  return (
    <div
      ref={node}
      inert={isLeaving}
      aria-hidden={isLeaving || undefined}
      className={cn(
        "min-w-0",
        look !== undefined &&
          cn(
            isLeaving
              ? "pointer-events-none animate-out duration-popup-exit ease-exit fill-mode-forwards fade-out"
              : "animate-in duration-popup ease-enter fade-in",
            look
          )
      )}
    >
      {children}
    </div>
  )
}
