"use client"

import * as React from "react"
import { cn } from "cn"

import {
  FloatPlacement,
  released,
} from "@/registry/bases/__base__/lib/composite-context"
import { finishChanges } from "@/registry/bases/__base__/lib/composite-motion-change"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"

// Transitions, which turn back from wherever they are: a keyframe animation
// would jump to its first frame. They move by `transform`, which leaves the
// app's own translate, scale and rotate classes alone.
const resting = cn("transition-[opacity,transform] duration-popup ease-enter")
const arriving = cn(resting, "starting:opacity-0")
const leaving = cn(
  "opacity-0 transition-[opacity,transform] duration-popup-exit ease-exit"
)
// Space opens and closes on the curve for layout, so that what is around it
// moves at an even pace. What is in it comes and goes as anything else does.
const unfolding = cn(
  "transition-[grid-template-rows,opacity,transform] duration-[calc(var(--motion-settle)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1))] ease-[var(--motion-ease-settle),var(--motion-ease-enter),var(--motion-ease-enter)]"
)
const folding = cn(
  "grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity,transform] duration-[calc(var(--motion-settle)*var(--motion-scale,1)),calc(var(--motion-popup-exit)*var(--motion-scale,1)),calc(var(--motion-popup-exit)*var(--motion-scale,1))] ease-[var(--motion-ease-settle),var(--motion-ease-exit),var(--motion-ease-exit)]"
)
// In a list, the others make the room, and what opens only shows as far as it
// has any. Its shadow reaches past its end.
const revealing = cn(
  "transition-[clip-path,opacity,transform] duration-[calc(var(--motion-settle)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1))] ease-[var(--motion-ease-settle),var(--motion-ease-enter),var(--motion-ease-enter)] [clip-path:inset(-100vmax_-100vmax_-1rem)] starting:opacity-0 starting:[clip-path:inset(-100vmax_-100vmax_100%)]"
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

export type Ways = {
  enter?: keyof typeof entries | "expand"
  exit?: keyof typeof exits | "collapse"
}

/** Where content comes from and goes to, which follows the Float around it. */
function getDirections(
  { enter, exit }: Ways,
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

/** The classes of content that comes in, is there or leaves. */
export function useLooks(ways: Ways) {
  const { entry, leave } = getDirections(ways, React.useContext(FloatPlacement))
  return {
    entering: cn(arriving, entry),
    resting,
    leaving: cn(leaving, leave),
  }
}

// Every wait follows the app's motion setting, as the durations do.
function toDelay(milliseconds: number) {
  return "calc(" + milliseconds + "ms * var(--motion-scale, 1))"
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
    const isUnseen = element.getAnimations?.().some(({ pending }) => pending)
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
export function useReleased(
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
      bringBack.current = released.leave?.(element, whole)
    } else if (bringBack.current) {
      bringBack.current()
      bringBack.current = undefined
    } else if (isSlide) {
      released.replace?.(whole)
    }
  }, [node, isLeaving, isSlide])
}

type Wait = { element: Element; onDone?: () => void }

const waits: Wait[] = []

/**
 * Finds what each element is waiting for. The page is asked once for all of
 * them: it goes through every animation it has to answer for one.
 */
function startWaits() {
  // It may take what is out of sight off the page, with nothing to wait for.
  finishChanges()
  const started = waits.splice(0)
  const own = new Map<Element | null, Promise<Animation>[]>(
    started.map(({ element }) => [element, []])
  )
  const roots = new Set(started.map(({ element }) => element.getRootNode()))
  for (const root of roots)
    for (const animation of (root as Document).getAnimations?.() ?? []) {
      // How far a swipe takes something is no part of its exit.
      if (!("transitionProperty" in animation || "animationName" in animation))
        continue
      const effect = animation.effect as KeyframeEffect
      // One that repeats forever has no end to wait for.
      if (effect.getComputedTiming().endTime === Infinity) continue
      if (!effect.pseudoElement)
        own.get(effect.target)?.push(animation.finished)
    }
  for (const wait of started)
    void Promise.allSettled(own.get(wait.element) ?? []).then(() =>
      wait.onDone?.()
    )
}

/** Calls back once the element's own transitions are over, not its content's. */
export function afterTransitions(element: Element, onDone: () => void) {
  const wait: Wait = { element, onDone }
  // Those of everything that changes together.
  if (waits.push(wait) === 1) queueMicrotask(startWaits)
  return () => {
    wait.onDone = undefined
  }
}

/** The gaps read for a change, so that a list is asked once for all its items. */
const gaps = new Map<Element | null, number>()

/** The space a list keeps between this item and the next one below it. */
function getListGap({ parentElement: parent }: Element) {
  const known = gaps.get(parent)
  if (known !== undefined) return known
  let list = parent
  while (list && getComputedStyle(list).display === "contents")
    list = list.parentElement
  let gap = 0
  if (list) {
    const { display, flexDirection, rowGap } = getComputedStyle(list)
    // It is "normal" where there is none. A row of a grid has no less space
    // than none, so it can't take the gap along.
    if (display === "flex" && flexDirection.startsWith("column"))
      gap = parseFloat(rowGap) || 0
  }
  if (gaps.size === 0) queueMicrotask(() => gaps.clear())
  gaps.set(parent, gap)
  return gap
}

/**
 * An item that folds takes the gap of its list with it, or the list would jump
 * by that much as it goes. On the way, the gap is a part of its own space.
 */
function useFold(
  node: React.RefObject<HTMLElement | null>,
  isFolding: boolean
) {
  React.useLayoutEffect(() => {
    const item = node.current
    const gap = item && isFolding && getListGap(item)
    if (!gap) return
    item.style.setProperty("--composite-fold", gap + "px")
    return () => {
      item.style.removeProperty("--composite-fold")
    }
  }, [node, isFolding])
}

type Stage = "entering" | "in" | "leaving" | "returning" | "gone"

type PresenceProps = Omit<React.ComponentProps<"div">, "ref"> &
  Ways & {
    ref?: React.Ref<HTMLElement>
    visible: boolean
    isAnimated: boolean
    /** Whether what it starts with enters too, and isn't just there. */
    isNew?: boolean
    /** Milliseconds before the entry starts. */
    delay?: number
    /** The list that has this item, which hears once it is gone. */
    itemKey?: string
    onGone?: (itemKey: string) => void
  }

/** Plays the entry and the exit of its content, and keeps it until it is out. */
export function Presence({
  enter,
  exit,
  visible,
  isAnimated,
  isNew = true,
  delay = 0,
  itemKey = "",
  onGone,
  ref,
  inert,
  className,
  style,
  children,
  ...props
}: PresenceProps) {
  const node = React.useRef<HTMLDivElement>(null)
  const merged = useMergedRef<HTMLElement>(node, ref)
  const float = React.useContext(FloatPlacement)
  const hasEntry = isAnimated && enter !== undefined
  const hasExit = isAnimated && exit !== undefined

  const [stage, setStage] = React.useState<Stage>(() =>
    !visible ? "gone" : isNew && hasEntry ? "entering" : "in"
  )
  let next = stage
  if (!visible) next = stage === "gone" || !hasExit ? "gone" : "leaving"
  else if (stage === "gone") next = hasEntry ? "entering" : "in"
  else if (stage === "leaving") next = "returning"
  if (next !== stage) setStage(next)

  const isMoving = stage !== "in" && stage !== "gone"
  React.useLayoutEffect(() => {
    if (!isMoving || !node.current) return
    return afterTransitions(node.current, () => {
      const isGone = stage === "leaving"
      if (isGone && onGone) onGone(itemKey)
      else setStage(isGone ? "gone" : "in")
    })
  }, [stage, isMoving, onGone, itemKey])

  const isItem = onGone !== undefined
  const isFolding = !isItem && (enter === "expand" || exit === "collapse")
  useRestart(node, float?.side)
  useFold(node, isFolding && isAnimated && isMoving)
  useReleased(node, !visible)
  if (stage === "gone") return null

  const { entry, leave } = getDirections({ enter, exit }, float)
  // Only until it is in: an element that moves in the page starts over, and
  // an entry would play again.
  const isEntering = stage === "entering"
  const wait =
    isEntering && delay > 0 ? { transitionDelay: toDelay(delay) } : undefined
  return (
    <div
      {...props}
      ref={merged}
      inert={!visible || inert}
      className={cn(
        "min-w-0",
        isFolding &&
          "mt-[calc(var(--composite-fold,0px)*-1)] grid grid-rows-[1fr]",
        visible &&
          (hasEntry || hasExit) &&
          (isFolding
            ? unfolding
            : !isEntering
              ? resting
              : isItem && enter === "expand"
                ? revealing
                : arriving),
        isEntering && isFolding && "starting:opacity-0",
        isEntering &&
          isFolding &&
          enter === "expand" &&
          "starting:grid-rows-[0fr]",
        isEntering && entry,
        className,
        // Last, so that an app's own opacity goes too.
        !visible &&
          cn(isFolding && exit === "collapse" ? folding : leaving, leave)
      )}
      style={{ ...style, ...wait }}
    >
      {isFolding ? (
        <div
          className={cn(
            "min-h-0 min-w-0 before:block before:h-[var(--composite-fold,0px)] before:content-['']",
            // It clips on the way only: open, a card keeps its shadow and a
            // field its focus ring. What is swiped away leaves past its sides.
            !visible && "overflow-y-clip",
            isAnimated &&
              visible &&
              "transition-[overflow] transition-discrete duration-settle ease-[step-end]",
            isEntering && enter === "expand" && "starting:overflow-y-clip"
          )}
          style={wait}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  )
}
