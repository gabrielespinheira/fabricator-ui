"use client"

import { cn } from "cn"

import {
  Control,
  ControlNumber,
  Controls,
  useControl,
} from "@/styles/base-fabricator/ui/controls"

const pens = [2, 4, 8, 14]

function PenControl({ name }: { name?: string }) {
  const { value, choose, isDisabled, labelProps } = useControl<number>({ name })
  return (
    <div
      role="radiogroup"
      {...labelProps}
      className="flex flex-1 gap-(--density-gap-4)"
    >
      {pens.map((pen) => (
        <button
          key={pen}
          type="button"
          role="radio"
          aria-checked={value === pen}
          aria-label={`${pen} px`}
          disabled={isDisabled}
          onClick={() => choose(pen)}
          className={cn(
            "flex h-7 flex-1 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === pen ? "bg-secondary" : "hover:bg-muted"
          )}
        >
          <span
            className="rounded-full bg-foreground"
            style={{ width: pen, height: pen }}
          />
        </button>
      ))}
    </div>
  )
}

export default function ControlsCustom() {
  return (
    <Controls
      defaultValues={{ pen: 4, smoothing: 40 }}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <Control name="pen" label="Pen">
        <PenControl />
      </Control>
      <ControlNumber name="pen" label="Exact" min={1} max={14} unit="px" />
      <ControlNumber
        name="smoothing"
        label="Smoothing"
        min={0}
        max={100}
        slider
      />
    </Controls>
  )
}
