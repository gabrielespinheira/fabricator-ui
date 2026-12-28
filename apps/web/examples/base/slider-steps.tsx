"use client"

import * as React from "react"

import { Slider } from "@/styles/base-fabricator/ui/slider"

export function SliderSteps() {
  return (
    <div className="mx-auto grid w-full max-w-xs gap-(--density-gap-24)">
      <SteppedSlider label="Quality" defaultValue={50} step={25} />
      <SteppedSlider label="Zoom" defaultValue={20} step={10} />
    </div>
  )
}

function SteppedSlider({
  label,
  defaultValue,
  step,
}: {
  label: string
  defaultValue: number
  step: number
}) {
  const [value, setValue] = React.useState([defaultValue])

  return (
    <div className="flex items-center gap-(--density-gap-16)">
      <span className="w-8 shrink-0 text-end type-sm text-muted-foreground tabular-nums">
        {value[0]}
      </span>
      <Slider
        aria-label={label}
        value={value}
        onValueChange={(next) => setValue(next as number[])}
        max={100}
        step={step}
        showSteps
      />
    </div>
  )
}
