"use client"

import * as React from "react"
import { cn } from "cn"

import {
  MotionSpeed,
  type Speed,
  TextEffect,
  type TextEffects,
} from "@/registry/bases/__base__/lib/composite-context"
import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import { List } from "@/registry/bases/__base__/lib/composite-motion-list"
import {
  Presence,
  type Ways,
} from "@/registry/bases/__base__/lib/composite-motion-presence"
import { Swap } from "@/registry/bases/__base__/lib/composite-motion-swap"
import { useMergedRef } from "@/registry/bases/__base__/lib/fluid-hover"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"

export type MotionProps = ElementProps &
  TextEffects &
  Ways & {
    children: React.ReactNode
    className?: string
    speed?: Speed
    visible?: boolean
    /** Milliseconds before the entry starts. */
    delay?: number
    /**
     * Each child comes, goes and changes places on its own, as the app adds,
     * drops or moves it. They make a column, unless className says otherwise.
     */
    each?: boolean
    /** Milliseconds between the entries of each, the first ones included. */
    stagger?: number
    /** Changing this key plays the exit on the old content and the entry on the new. */
    swapKey?: React.Key
  }

/** Whether an app has nothing left to show, as after `item && <Panel />`. */
function isEmpty(content: React.ReactNode) {
  return (
    content === undefined ||
    content === null ||
    typeof content === "boolean" ||
    content === "" ||
    (Array.isArray(content) && content.length === 0)
  )
}

/** Shares a speed and text effects, and plays its content's entry and exit. */
export function Motion({
  className,
  speed,
  enter,
  exit,
  visible = true,
  delay = 0,
  each,
  stagger,
  effect,
  by,
  trigger,
  ref,
  children,
  swapKey,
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
  const node = React.useRef<HTMLElement>(null)
  const merged = useMergedRef<HTMLElement>(node, ref)

  // An app may clear the content or go back to the first step as it hides it.
  // It leaves as it was.
  const now: Pick<MotionProps, "children" | "swapKey"> = { children, swapKey }
  const shown = React.useRef(now)
  React.useLayoutEffect(() => {
    if (visible) shown.current = now
  })
  const isCleared =
    !visible && (isEmpty(children) || swapKey !== shown.current.swapKey)
  const content = isCleared ? shown.current : now

  const isAnimated = own !== "instant"
  const isSwap = content.swapKey !== undefined
  const isList = !isSwap && (each || stagger !== undefined)
  const ways: Ways = { enter, exit }
  if (isList) {
    // Those of each child. The list as a whole fades where they fold, and one
    // that reveals its children has no entry of its own.
    if (stagger !== undefined) ways.enter = undefined
    else if (enter === "expand") ways.enter = "fade"
    if (exit === "collapse") ways.exit = "fade"
  }
  return (
    <MotionSpeed.Provider value={own}>
      <TextEffect.Provider value={text}>
        <Presence
          data-slot="composite-motion"
          {...props}
          {...ways}
          data-motion={own}
          ref={merged}
          visible={visible}
          delay={delay}
          isAnimated={isAnimated}
          // A swap or a list starts with its content there: nothing changed yet.
          isNew={!isSwap && !isList}
          className={cn(
            isSwap
              ? "grid *:[grid-area:1/1]"
              : isList
                ? "relative grid content-start"
                : // Only a speed or an effect to share: nothing to lay out.
                  !enter && !exit && "contents",
            className
          )}
        >
          {content.swapKey !== undefined ? (
            <Swap
              space={node}
              swapKey={content.swapKey}
              enter={enter}
              exit={exit}
              isAnimated={isAnimated}
            >
              {content.children}
            </Swap>
          ) : isList ? (
            <List
              list={node}
              enter={enter}
              exit={exit}
              delay={delay}
              stagger={stagger}
              isAnimated={isAnimated}
            >
              {content.children}
            </List>
          ) : (
            content.children
          )}
        </Presence>
      </TextEffect.Provider>
    </MotionSpeed.Provider>
  )
}
