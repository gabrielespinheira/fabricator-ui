"use client"

import * as React from "react"
import { cn } from "cn"

import {
  FloatPlacement,
  MotionSpeed,
  type Speed,
  swiped,
  TextEffect,
  type TextEffects,
} from "@/registry/bases/__base__/lib/composite-context"
import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

// Transitions, which turn back from wherever they are: a keyframe animation
// would jump to its first frame. They move by `transform`, which leaves the
// app's own translate, scale and rotate classes alone.
const resting = cn("transition-[opacity,transform] duration-popup ease-enter")
const arriving = cn(resting, "starting:opacity-0")
const leaving = cn(
  "opacity-0 transition-[opacity,transform] duration-popup-exit ease-exit"
)

const entries = {
  slide: cn("starting:[transform:translateY(--spacing(4))]"),
  left: cn("starting:[transform:translateX(--spacing(12))]"),
  right: cn("starting:[transform:translateX(--spacing(-12))]"),
  up: cn("starting:[transform:translateY(--spacing(12))]"),
  down: cn("starting:[transform:translateY(--spacing(-12))]"),
  scale: cn("starting:[transform:scale(var(--motion-popup-scale))]"),
  fade: "",
}
const exits = {
  slide: cn("[transform:translateY(--spacing(4))]"),
  left: cn("[transform:translateX(--spacing(-12))]"),
  right: cn("[transform:translateX(--spacing(12))]"),
  up: cn("[transform:translateY(--spacing(-12))]"),
  down: cn("[transform:translateY(--spacing(12))]"),
  scale: cn("[transform:scale(var(--motion-popup-scale))]"),
  fade: "",
}
// Inside a Float, a slide travels from the layer's own edge of the parent, or
// a little way from the element it is anchored to.
const dockedEntries = {
  top: entries.down,
  bottom: entries.up,
  left: entries.right,
  right: entries.left,
  center: cn("starting:[transform:scale(var(--motion-dialog-scale))]"),
}
const dockedExits = {
  top: exits.up,
  bottom: exits.down,
  left: exits.left,
  right: exits.right,
  center: cn("[transform:scale(var(--motion-dialog-scale))]"),
}
const anchoredEntries = {
  top: cn("starting:[transform:translateY(--spacing(2))]"),
  bottom: cn("starting:[transform:translateY(--spacing(-2))]"),
  left: cn("starting:[transform:translateX(--spacing(2))]"),
  right: cn("starting:[transform:translateX(--spacing(-2))]"),
  center: entries.scale,
}
const anchoredExits = {
  top: cn("[transform:translateY(--spacing(2))]"),
  bottom: cn("[transform:translateY(--spacing(-2))]"),
  left: cn("[transform:translateX(--spacing(2))]"),
  right: cn("[transform:translateX(--spacing(-2))]"),
  center: exits.scale,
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

/** Where content comes from and goes to, which follows the Float around it. */
function getDirections(
  { enter, exit }: Pick<MotionProps, "enter" | "exit">,
  float: React.ContextType<typeof FloatPlacement>
) {
  return {
    entry:
      !enter || enter === "expand"
        ? ""
        : enter === "slide" && float
          ? (float.anchored ? anchoredEntries : dockedEntries)[float.side]
          : entries[enter],
    leave:
      !exit || exit === "collapse"
        ? ""
        : exit === "slide" && float
          ? (float.anchored ? anchoredExits : dockedExits)[float.side]
          : exits[exit],
  }
}

/**
 * A layer may turn out to open the other way once it has its size. Its entry
 * then starts again from that side, before anyone has seen it.
 */
function useRestart(
  node: React.RefObject<HTMLElement | null>,
  side: string | undefined
) {
  const last = React.useRef(side)
  React.useLayoutEffect(() => {
    const element = node.current
    if (side === last.current || !element) return
    last.current = side
    const isUnseen = [element, ...element.children].some((part) =>
      part.getAnimations?.().some(({ pending }) => pending)
    )
    if (!isUnseen) return
    const { display } = element.style
    element.style.display = "none"
    element.getBoundingClientRect()
    element.style.display = display
  }, [node, side])
}

/**
 * What someone swipes away leaves from where they let go of it, and turns back
 * from wherever it is. A slide stands for all that its Motion shows.
 */
function useSwipedAway(
  node: React.RefObject<HTMLElement | null>,
  isLeaving: boolean,
  isSlide = false
) {
  const bringBack = React.useRef<() => void>(undefined)
  React.useLayoutEffect(() => {
    const element = node.current
    if (!element) return
    const whole = isSlide ? element.parentElement : element
    if (isLeaving) {
      bringBack.current = swiped.leave?.(element, whole)
    } else if (bringBack.current) {
      bringBack.current()
      bringBack.current = undefined
    } else if (isSlide) {
      swiped.replace?.(whole)
    }
  }, [node, isLeaving, isSlide])
}

/** Calls back once the element's own transitions are over, not its content's. */
function afterTransitions(element: Element, onDone: () => void) {
  let isWaiting = true
  const animations = (element.getAnimations?.() ?? []).filter(
    (animation) =>
      // How far a swipe takes it is no part of its exit.
      ("transitionProperty" in animation || "animationName" in animation) &&
      // One that repeats forever has no end to wait for.
      animation.effect?.getComputedTiming().endTime !== Infinity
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
  const float = React.useContext(FloatPlacement)
  const { entry, leave } = getDirections({ enter, exit }, float)
  const own = speed ?? inheritedSpeed
  const isAnimated = own !== "instant"

  const node = React.useRef<HTMLDivElement>(null)
  useRestart(node, float?.side)
  const merged = useMergedRef<HTMLElement>(node, ref)
  const [presence, setPresence] = React.useState<"first" | "shown" | "gone">(
    visible ? "first" : "gone"
  )
  if (visible && presence === "gone") setPresence("shown")
  React.useLayoutEffect(() => {
    if (visible || presence === "gone" || !node.current) return
    if (!exit || !isAnimated) return setPresence("gone")
    return afterTransitions(node.current, () => setPresence("gone"))
  }, [visible, presence, isAnimated, exit])
  useSwipedAway(node, !visible)
  if (!visible && presence === "gone") return null

  const isSwap = swapKey !== undefined
  const isExpanding = enter === "expand" || exit === "collapse"
  const isStaggered = Boolean(stagger && enter && !isSwap && !isExpanding)
  // The first content of a swap is there from the start: nothing changed yet.
  const isArriving = enter && !isStaggered && !(isSwap && presence === "first")
  const waits =
    delay > 0 && visible && !isStaggered
      ? { transitionDelay: toDelay(delay) }
      : undefined
  let content = children
  if (isSwap)
    content = (
      <Swap
        swapKey={swapKey}
        enter={isAnimated ? cn(arriving, entry) : undefined}
        exit={isAnimated && exit ? cn(leaving, leave) : undefined}
      >
        {children}
      </Swap>
    )
  else if (isExpanding)
    content = (
      <div
        className={cn(
          "min-h-0 min-w-0",
          // It clips on the way only: open, a card keeps its shadow and a
          // field its focus ring.
          !visible && "overflow-hidden",
          isAnimated &&
            visible &&
            "transition-[overflow] transition-discrete duration-popup ease-[step-end]",
          isAnimated && enter === "expand" && "starting:overflow-hidden"
        )}
        style={waits}
      >
        {children}
      </div>
    )
  else if (isStaggered && stagger)
    // The wrappers stay for the exit, or the children would mount again.
    content = React.Children.toArray(children).map((child, index) => (
      <div
        key={React.isValidElement(child) ? child.key : index}
        className={isAnimated ? cn(arriving, entry) : undefined}
        style={{
          transitionDelay: toDelay(
            delay + Math.min(index, MAX_STAGGERED) * stagger
          ),
        }}
      >
        {child}
      </div>
    ))
  const rows =
    isExpanding && cn("transition-[grid-template-rows,opacity,transform]")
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
            isSwap && "grid *:[grid-area:1/1]",
            isExpanding && "grid grid-rows-[1fr]",
            isAnimated &&
              visible &&
              (enter || exit) &&
              cn(
                isArriving ? cn(arriving, entry) : resting,
                rows,
                enter === "expand" && "starting:grid-rows-[0fr]"
              ),
            className,
            // Last, so that an app's own opacity goes too.
            isAnimated &&
              !visible &&
              cn(leaving, leave, rows, exit === "collapse" && "grid-rows-[0fr]")
          )}
          style={{ ...style, ...waits }}
        >
          {content}
        </div>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}

type Slide = { id: number; key: React.Key; node: React.ReactNode }
type LeavingSlide = Slide & { exit: string }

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
  const [{ id, key, newest, leaving }, setCurrent] = React.useState<{
    id: number
    key: React.Key
    newest: number
    leaving: readonly LeavingSlide[]
  }>({ id: 0, key: swapKey, newest: 0, leaving: [] })
  const shown = React.useRef(children)
  if (swapKey !== key) {
    // One that is still on its way out turns back, as it was.
    const back = leaving.find((slide) => slide.key === swapKey)
    setCurrent({
      id: back?.id ?? newest + 1,
      key: swapKey,
      newest: back ? newest : newest + 1,
      leaving:
        exit === undefined
          ? []
          : [
              ...leaving.filter((slide) => slide !== back),
              { id, key, node: shown.current, exit },
            ],
    })
  }
  React.useLayoutEffect(() => {
    shown.current = children
  })
  const remove = React.useCallback(
    (done: number) =>
      setCurrent((current) => ({
        ...current,
        leaving: current.leaving.filter((slide) => slide.id !== done),
      })),
    []
  )
  // In one list the same element plays both parts, so a video or a scroll
  // position that is on its way out carries on from where it was. The order
  // never changes, because an element that moves starts over.
  return [...leaving, { id, node: children, exit: undefined }]
    .sort((a, b) => a.id - b.id)
    .map((slide) => (
      <SwapItem
        key={slide.id}
        id={slide.id}
        look={slide.exit ?? (slide.id > 0 ? enter : enter && resting)}
        onGone={slide.exit === undefined ? undefined : remove}
      >
        {slide.node}
      </SwapItem>
    ))
}

function SwapItem({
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
      return afterTransitions(node.current, () => onGone(id))
  }, [id, onGone])
  useSwipedAway(node, isLeaving, true)
  return (
    <div
      ref={node}
      inert={isLeaving}
      aria-hidden={isLeaving || undefined}
      className={cn("min-w-0", isLeaving && "pointer-events-none", look)}
    >
      {children}
    </div>
  )
}
