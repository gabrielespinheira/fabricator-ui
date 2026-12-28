"use client"

import * as React from "react"

import {
  ControlButton,
  ControlEasing,
  Controls,
  ControlSpring,
  ControlTransition,
  useControlsStore,
  useControlValue,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  easing: [0.34, 1.56, 0.64, 1] as [number, number, number, number],
  spring: { stiffness: 320, damping: 26, mass: 1 },
  transition: {
    type: "ease" as const,
    ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    duration: 0.6,
    delay: 0,
  },
}

export default function ControlsMotion() {
  const store = useControlsStore(defaults)
  const easing = useControlValue("easing", store)
  const ball = React.useRef<HTMLDivElement>(null)
  const track = React.useRef<HTMLDivElement>(null)
  const isAtEnd = React.useRef(false)

  const play = () => {
    const travel =
      (track.current?.clientWidth ?? 0) - (ball.current?.clientWidth ?? 0)
    const from = isAtEnd.current ? travel : 0
    isAtEnd.current = !isAtEnd.current
    const to = isAtEnd.current ? travel : 0
    ball.current?.animate(
      { translate: [`${from}px 0`, `${to}px 0`] },
      {
        duration: 700,
        easing: `cubic-bezier(${easing.join(", ")})`,
        fill: "forwards",
      }
    )
  }

  return (
    <div className="flex w-full max-w-80 flex-col gap-(--density-gap-24)">
      <div ref={track} className="rounded-full bg-muted/60">
        <div ref={ball} className="size-10 rounded-full bg-primary-mark" />
      </div>
      <Controls store={store} className="rounded-lg border bg-card">
        <ControlEasing name="easing" label="Easing" />
        <ControlSpring name="spring" label="Spring" />
        <ControlTransition name="transition" label="Transition" />
        <ControlButton onClick={play}>Play</ControlButton>
      </Controls>
    </div>
  )
}
