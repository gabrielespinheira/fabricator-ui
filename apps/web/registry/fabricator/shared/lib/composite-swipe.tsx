"use client"

import * as React from "react"
import { cn } from "cn"

import { isRtl, toTranslate } from "@/registry/bases/__base__/lib/composite-dom"
import {
  type ElementProps,
  getSetProps,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  type Axis,
  getSwipeDirection,
  rubberBand,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  FIELDS,
  Live,
  ownTouch,
  usePointer,
} from "@/registry/bases/__base__/lib/composite-pointer"
import { createTrackedStore } from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

type SwipeDirection = "left" | "right" | "up" | "down"
type SwipeState = { offset: number; swiping: boolean }

export type SwipeProps = ElementProps & {
  children: React.ReactNode | ((state: SwipeState) => React.ReactNode)
  axis?: Axis
  className?: string
  /** Travel in pixels that counts as a swipe. A fast flick counts sooner. */
  threshold?: number
  cursor?: React.CSSProperties["cursor"]
  disabled?: boolean
  onSwipe: (direction: SwipeDirection) => void
  /** Return false at an end. Travel that way resists and fires nothing. */
  canSwipe?: (direction: SwipeDirection) => boolean
  /** Move the content with the pointer and settle back on release. */
  follow?: boolean
  /** Arrow keys swipe while the region has focus. Name it with label. */
  keyboard?: boolean
  label?: string
  onSwipeStart?: () => void
  onSwipeMove?: (offset: number) => void
  onSwipeCancel?: () => void
  render?: React.ReactElement
}

const still: SwipeState = { offset: 0, swiping: false }

// Only the last of the movement says how fast the pointer let go.
const FLICK_WINDOW = 100

function getDirection(axis: Axis, distance: number): SwipeDirection {
  if (axis === "x") return distance < 0 ? "left" : "right"
  return distance < 0 ? "up" : "down"
}

// An arrow names where the content goes next, so it swipes the opposite way.
const keyDirections: Record<
  Axis,
  Record<string, SwipeDirection | undefined>
> = {
  x: { ArrowLeft: "right", ArrowRight: "left" },
  y: { ArrowUp: "down", ArrowDown: "up" },
}

/** Turns one directional gesture into one action. */
export function Swipe({
  children,
  className,
  axis = "x",
  threshold = 40,
  cursor,
  disabled = false,
  onSwipe,
  canSwipe,
  follow = false,
  keyboard = false,
  label,
  onSwipeStart,
  onSwipeMove,
  onSwipeCancel,
  render,
  ref,
  style,
  ...props
}: SwipeProps) {
  const node = React.useRef<HTMLElement>(null)
  const [store] = React.useState(() => createTrackedStore(still))
  const samples = React.useRef<{ at: number; distance: number }[]>([])

  function isBlocked(direction: SwipeDirection) {
    return canSwipe?.(direction) === false
  }
  function sample(distance: number) {
    const at = performance.now()
    samples.current = [
      ...samples.current.filter((past) => at - past.at < FLICK_WINDOW),
      { at, distance },
    ]
  }
  function getVelocity() {
    const first = samples.current[0]
    const last = samples.current.at(-1)
    if (!first || !last || last.at === first.at) return 0
    return (last.distance - first.distance) / (last.at - first.at)
  }
  function resist(distance: number) {
    const element = node.current
    if (!element || !distance || !isBlocked(getDirection(axis, distance)))
      return distance
    const length = axis === "x" ? element.clientWidth : element.clientHeight
    return rubberBand(distance, length / 2)
  }
  // The offset and the mark go straight to the element, so a swipe renders
  // nothing but content that reads them.
  function draw(offset: number, swiping: boolean) {
    const element = node.current
    if (!element) return
    element.toggleAttribute("data-swiping", swiping)
    if (follow)
      element.style.translate =
        toTranslate(axis === "x" ? { x: offset, y: 0 } : { x: 0, y: offset }) ||
        // At rest, the app's own is back.
        String(style?.translate ?? "")
    store.set({ offset, swiping })
  }
  React.useLayoutEffect(() => {
    const { offset, swiping } = store.get()
    if (swiping) draw(offset, swiping)
  })

  const onPointerDown = usePointer({
    axis,
    disabled,
    ignore: FIELDS,
    threshold: 4,
    onStart() {
      samples.current = []
      onSwipeStart?.()
    },
    onRead: ({ delta }) => sample(delta[axis]),
    onMove({ delta }) {
      const offset = resist(delta[axis])
      draw(offset, true)
      onSwipeMove?.(offset)
    },
    onEnd({ delta }) {
      sample(delta[axis])
      const direction = getSwipeDirection(delta, axis, threshold, getVelocity())
      draw(0, false)
      if (direction && !isBlocked(direction)) onSwipe(direction)
      else onSwipeCancel?.()
    },
    onCancel() {
      draw(0, false)
      onSwipeCancel?.()
    },
  })

  const own = {
    "data-slot": "composite-swipe",
    ...(!disabled && ownTouch(axis)),
    onPointerDown,
    "aria-label": label,
    role: keyboard || label ? "group" : undefined,
    tabIndex: keyboard && !disabled ? 0 : undefined,
    onKeyDown:
      keyboard && !disabled
        ? (event: React.KeyboardEvent<HTMLElement>) => {
            if (
              event.defaultPrevented ||
              event.target !== event.currentTarget ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey
            )
              return
            const pressed = keyDirections[axis][event.key]
            if (!pressed) return
            const direction =
              axis === "x" && isRtl(event.currentTarget)
                ? pressed === "left"
                  ? "right"
                  : "left"
                : pressed
            if (isBlocked(direction)) return
            event.preventDefault()
            onSwipe(direction)
          }
        : undefined,
    style: { cursor: disabled ? undefined : cursor, ...style },
    className: cn(
      !disabled && (axis === "x" ? "touch-pan-y" : "touch-pan-x"),
      // Drawn over the content, which usually fills the region to its edge.
      keyboard &&
        "relative rounded-[inherit] outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-10 focus-visible:after:rounded-[inherit] focus-visible:after:ring-1 focus-visible:after:ring-ring focus-visible:after:ring-inset",
      follow &&
        "transition-[translate] duration-move ease-move data-swiping:transition-none",
      className
    ),
    children:
      typeof children === "function" ? (
        <Live store={store}>
          {(state) =>
            children({
              get offset() {
                return state.offset
              },
              get swiping() {
                return state.swiping
              },
            })
          }
        </Live>
      ) : (
        children
      ),
  }
  return useRender({
    render,
    defaultTagName: "div",
    ref: [node, ref ?? null],
    props: mergeProps<"div">(own, getSetProps(props)),
  })
}
