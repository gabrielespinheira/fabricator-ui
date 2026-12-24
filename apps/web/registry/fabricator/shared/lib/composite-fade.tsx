"use client"

import * as React from "react"
import { cn } from "cn"

import type { ElementProps } from "@/registry/bases/__base__/lib/composite-frame"
import { resizeWithin } from "@/registry/bases/__base__/lib/composite-model"

export type FadeProps = ElementProps<"color"> & {
  /** How much tint, from 0 to 1, whatever the blur. */
  strength?: number
  color?: React.CSSProperties["backgroundColor"]
  /** Pixels of blur on what is behind. */
  blur?: number
  /** Fade in and out instead of appearing at once. Stays mounted. */
  visible?: boolean
  /** A gradient strongest at this edge, for legible text over a photo. */
  from?: "top" | "bottom" | "left" | "right"
  /** Make the backdrop pressable, for example to close a panel. */
  onPress?: () => void
  className?: string
}

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" }
// Eased, so neither end of the gradient shows as a line.
const ramp = [1, 0.96, 0.84, 0.68, 0.5, 0.32, 0.16, 0.04, 0]

/** A tint, a blur or a gradient between a background and what goes over it. */
export function Fade({
  strength = 0.35,
  color = "black",
  blur = 0,
  visible = true,
  from,
  onPress,
  className,
  style,
  ref,
  ...props
}: FadeProps) {
  function tint(share: number) {
    const percent = resizeWithin(strength, 0, 1) * share * 100
    return "color-mix(in srgb, " + color + " " + percent + "%, transparent)"
  }
  function gradient(stops: string[]) {
    return from
      ? "linear-gradient(to " + opposite[from] + ", " + stops.join(", ") + ")"
      : undefined
  }
  const filter = blur > 0 ? "blur(" + blur + "px)" : undefined
  // Chrome leaves out the blur of a part that paints nothing, such as one with
  // no tint, inside two corners that aren't circular. A clear gradient paints.
  const clear = filter && "linear-gradient(transparent, transparent)"
  return (
    <div
      data-slot="composite-fade"
      aria-hidden="true"
      {...props}
      ref={ref as React.Ref<HTMLDivElement>}
      data-state={visible ? "open" : "closed"}
      // So that a Float knows it shows nothing.
      inert={!visible || props.inert}
      onClick={(event) => {
        props.onClick?.(event)
        if (visible && !event.defaultPrevented) onPress?.()
      }}
      className={cn(
        "absolute inset-0 rounded-[inherit] transition-[opacity,visibility] motion-scrim [corner-shape:inherit] data-[state=closed]:invisible data-[state=closed]:opacity-0",
        // A backdrop arrives with what it is behind. A gradient is part of the
        // photo it is on.
        !from && "starting:opacity-0",
        onPress && visible ? "pointer-events-auto" : "pointer-events-none",
        className
      )}
      style={{
        backgroundColor: from ? undefined : tint(1),
        backgroundImage: gradient(ramp.map(tint)) ?? clear,
        backdropFilter: filter,
        WebkitBackdropFilter: filter,
        // A blur has no gradient of its own to follow.
        maskImage: filter && gradient(ramp.map((a) => `rgb(0 0 0 / ${a})`)),
        ...style,
      }}
    />
  )
}
