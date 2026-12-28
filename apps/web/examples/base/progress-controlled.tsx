"use client"

import * as React from "react"

import { Progress } from "@/styles/base-fabricator/ui/progress"
import { Slider } from "@/styles/base-fabricator/ui/slider"

export function ProgressControlled() {
  const [value, setValue] = React.useState(50)

  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-16)">
      <Progress value={value} className="w-full" />
      <Slider
        value={value}
        onValueChange={(value) => setValue(value as number)}
        min={0}
        max={100}
        step={1}
      />
    </div>
  )
}
