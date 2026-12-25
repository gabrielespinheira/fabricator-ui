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
import { toHundredths } from "@/registry/bases/__base__/lib/composite-model"
import {
  getCalmSpring,
  glide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"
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
// Space opens and closes on the curve for layout, so that what is around it
// moves at an even pace. What is in it comes and goes as anything else does.
const unfolding = cn(
  "transition-[grid-template-rows,opacity,transform] duration-[calc(var(--motion-settle)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1)),calc(var(--motion-popup)*var(--motion-scale,1))] ease-[var(--motion-ease-settle),var(--motion-ease-enter),var(--motion-ease-enter)]"
)
const folding = cn(
  "grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity,transform] duration-[calc(var(--motion-settle)*var(--motion-scale,1)),calc(var(--motion-popup-exit)*var(--motion-scale,1)),calc(var(--motion-popup-exit)*var(--motion-scale,1))] ease-[var(--motion-ease-settle),var(--motion-ease-exit),var(--motion-ease-exit)]"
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

type Wait = { element: Element; onDone?: () => void }

const waits: Wait[] = []

/**
 * Finds what each element is waiting for. The page is asked once for all of
 * them: it goes through every animation it has to answer for one.
 */
function startWaits() {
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
function afterTransitions(element: Element, onDone: () => void) {
  const wait: Wait = { element, onDone }
  // Those of everything that changes together.
  if (waits.push(wait) === 1) queueMicrotask(startWaits)
  return () => {
    wait.onDone = undefined
  }
}

/** The gaps read for a change, so that a list is asked once for all its items. */
const gaps = new Map<Element | null, number>()

/** The space a list keeps between this item and the next one. */
function getListGap({ parentElement: parent }: Element) {
  const known = gaps.get(parent)
  if (known !== undefined) return known
  let list = parent
  while (list && getComputedStyle(list).display === "contents")
    list = list.parentElement
  let gap = 0
  if (list) {
    const { display, flexDirection, rowGap } = getComputedStyle(list)
    const isColumn =
      display === "grid" ||
      (display === "flex" && flexDirection.startsWith("column"))
    // It is "normal" where there is none.
    if (isColumn) gap = parseFloat(rowGap) || 0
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
  {
    visible,
    enter,
    isFolding,
  }: { isFolding: boolean } & Pick<MotionProps, "visible" | "enter">
) {
  const isNew = React.useRef(true)
  React.useLayoutEffect(() => {
    // Without an entry, an item is in its place from the start.
    const isStill = isNew.current && enter !== "expand"
    isNew.current = false
    const item = node.current
    if (!item || !isFolding || isStill) return
    const gap = getListGap(item)
    if (gap === 0) return
    item.style.setProperty("--composite-fold", gap + "px")
    if (visible)
      return afterTransitions(item, () =>
        item.style.removeProperty("--composite-fold")
      )
  }, [node, visible, enter, isFolding])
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
  const isExpanding = enter === "expand" || exit === "collapse"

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
  useFold(node, { visible, enter, isFolding: isExpanding && isAnimated })
  useSwipedAway(node, !visible)
  if (!visible && presence === "gone") return null

  const isSwap = swapKey !== undefined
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
        space={node}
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
          "min-h-0 min-w-0 before:block before:h-[var(--composite-fold,0px)] before:content-['']",
          // It clips on the way only: open, a card keeps its shadow and a
          // field its focus ring. What is swiped away leaves past its sides.
          !visible && "overflow-y-clip",
          isAnimated &&
            visible &&
            "transition-[overflow] transition-discrete duration-settle ease-[step-end]",
          isAnimated && enter === "expand" && "starting:overflow-y-clip"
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
            isExpanding &&
              "mt-[calc(var(--composite-fold,0px)*-1)] grid grid-rows-[1fr]",
            isAnimated &&
              visible &&
              (enter || exit) &&
              (isExpanding
                ? cn(
                    unfolding,
                    enter && "starting:opacity-0",
                    entry,
                    enter === "expand" && "starting:grid-rows-[0fr]"
                  )
                : isArriving
                  ? cn(arriving, entry)
                  : resting),
            className,
            // Last, so that an app's own opacity goes too.
            isAnimated &&
              !visible &&
              cn(exit === "collapse" ? folding : leaving, leave)
          )}
          style={{ ...style, ...waits }}
        >
          {content}
        </div>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}

type Size = { width: number; height: number }

/** The size a part is laid out at, whatever scales it. */
function getSize(part: Element): Size | null {
  const styles = getComputedStyle(part)
  const width = parseFloat(styles.width)
  const height = parseFloat(styles.height)
  return Number.isNaN(width + height) ? null : { width, height }
}

/** Has content keep a size without taking any space, or puts it back. */
function setAside(item: HTMLElement, size?: Size | null) {
  const { style } = item
  style.width = size ? size.width + "px" : ""
  style.height = size ? size.height + "px" : ""
  style.marginInlineEnd = size ? -size.width + "px" : ""
  style.marginBlockEnd = size ? -size.height + "px" : ""
}

function getContent(space: Element) {
  return [...space.children].find(
    (item): item is HTMLElement => !item.hasAttribute("inert")
  )
}

/** What a swap was like right before it: its space, and the content in it. */
type Swapped = {
  space: HTMLElement
  size: Size
  old: HTMLElement
  oldSize: Size | null
}

const swapped: Swapped[] = []

/**
 * Takes the space of each swap to the size of its new content. All of them
 * change first, then are read, then move, or a list with a swap in every row
 * would be laid out again for each.
 */
function resizeSwapped() {
  const changed = swapped.splice(0).flatMap(({ space, size, old, oldSize }) => {
    const content = getContent(space)
    if (!content) return []
    setAside(content)
    setAside(old, oldSize)
    const velocity = stopGlide(space)?.velocity
    return { space, content, old, from: size, velocity }
  })
  const moves = changed.map((change) => ({
    ...change,
    to: getSize(change.space),
    width: getSize(change.content)?.width + "px",
    spring: getCalmSpring(change.space),
  }))
  for (const { space, old, from, to, width, velocity, spring } of moves) {
    if (!to) continue
    // The ends of a page are out of sight, and its scroll position needs the
    // space at once.
    if (Math.max(from.height, to.height) > window.innerHeight) {
      setAside(old)
      continue
    }
    const isWidth = Math.abs(from.width - to.width) > 0.5
    const isHeight = Math.abs(from.height - to.height) > 0.5
    if (!isWidth && !isHeight) continue
    // Content that has no space yet would cover what is below it. A focus ring
    // may, and so may anything on its way to a side.
    const side = isWidth ? "-4px" : "-100vmax"
    const clip = `inset(-100vmax ${side} -4px ${side})`
    glide(space, {
      from: { x: from.width, y: from.height },
      to: { x: to.width, y: to.height },
      velocity,
      spring,
      draw: (sizes) => ({
        clipPath: [clip, clip],
        ...(isHeight && {
          height: sizes.map(({ y }) => toHundredths(y) + "px"),
        }),
        ...(isWidth && {
          width: sizes.map(({ x }) => toHundredths(x) + "px"),
          // Its lines break where they will in the end.
          gridTemplateColumns: [width, width],
        }),
      }),
    })
  }
}

type SwapSpaceProps = {
  /** Which content is in. */
  id: number
  space: React.RefObject<HTMLElement | null>
  isAnimated: boolean
  children: React.ReactNode
}

/** Only a class hears right before React changes the page, with the old size still there. */
class SwapSpace extends React.Component<SwapSpaceProps> {
  getSnapshotBeforeUpdate(last: SwapSpaceProps): Swapped | null {
    const { id, space, isAnimated } = this.props
    if (last.id === id || !isAnimated || !space.current) return null
    // Those of a change made just before this one.
    resizeSwapped()
    const size = getSize(space.current)
    const old = getContent(space.current)
    return size && old
      ? { space: space.current, size, old, oldSize: getSize(old) }
      : null
  }
  componentDidUpdate(_: SwapSpaceProps, __: unknown, swap: Swapped | null) {
    // Once the whole change is made, and before it is drawn.
    if (swap && swapped.push(swap) === 1) queueMicrotask(resizeSwapped)
  }
  render() {
    return this.props.children
  }
}

type Slide = { id: number; key: React.Key; node: React.ReactNode }
type LeavingSlide = Slide & { exit: string }

/** Keeps what was swapped out in the same grid cell until its exit ends. */
function Swap({
  space,
  swapKey,
  enter,
  exit,
  children,
}: {
  space: React.RefObject<HTMLElement | null>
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
  const slides = [...leaving, { id, node: children, exit: undefined }]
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
  return (
    <SwapSpace id={id} space={space} isAnimated={enter !== undefined}>
      {slides}
    </SwapSpace>
  )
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
