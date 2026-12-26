"use client"

import * as React from "react"

import { Label } from "@/styles/base-fabricator/ui/label"
import { Slider } from "@/styles/base-fabricator/ui/slider"

export function SliderControlled() {
  const [value, setValue] = React.useState([0.3, 0.7])

  return (
    <div className="mx-auto grid w-full max-w-xs gap-(--density-gap-12)">
      <div className="flex items-center justify-between gap-(--density-gap-8)">
        <Label htmlFor="slider-demo-temperature">Temperature</Label>
        <span className="type-sm text-muted-foreground">
          {value.join(", ")}
        </span>
      </div>
      <Slider
        id="slider-demo-temperature"
        value={value}
        onValueChange={(value) => setValue(value as number[])}
        min={0}
        max={1}
        step={0.1}
      />
    </div>
  )
}
