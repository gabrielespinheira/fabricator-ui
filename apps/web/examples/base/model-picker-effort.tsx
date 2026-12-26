"use client"

import * as React from "react"

import {
  modelPickerContentVariants,
  ModelPickerEffort,
  ModelPickerEffortMeter,
} from "@/styles/base-fabricator/ui/model-picker"

const LEVELS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" },
]

export function ModelPickerEffortDemo() {
  const [effort, setEffort] = React.useState<string | null>("high")

  return (
    <div className="mx-auto grid w-full max-w-xs gap-(--density-gap-12)">
      <div
        className={modelPickerContentVariants({
          className: "bg-popover shadow-surface-3",
        })}
      >
        <ModelPickerEffort
          levels={LEVELS}
          value={effort}
          onValueChange={setEffort}
        >
          <span className="type-sm text-foreground">Reasoning</span>
        </ModelPickerEffort>
      </div>
      <p className="flex items-center justify-center gap-(--density-gap-8) type-sm text-muted-foreground">
        In the trigger
        <ModelPickerEffortMeter levels={LEVELS} value={effort} showLabel />
      </p>
    </div>
  )
}
