"use client"

import * as React from "react"
import { cn } from "cn"

import {
  ControlColor,
  ControlNumber,
  Controls,
  ControlSegmented,
  ControlSwitch,
  mergeControlValues,
} from "@/styles/base-fabricator/ui/controls"

type Shape = {
  id: string
  color: string
  size: number
  corners: string
  hasShadow: boolean
}

const initialShapes: Shape[] = [
  { id: "a", color: "#f97316", size: 64, corners: "Round", hasShadow: true },
  { id: "b", color: "#0ea5e9", size: 64, corners: "Soft", hasShadow: false },
  { id: "c", color: "#22c55e", size: 48, corners: "Soft", hasShadow: false },
]

const radius: Record<string, string> = {
  Sharp: "0px",
  Soft: "14px",
  Round: "999px",
}

export default function ControlsMixed() {
  const [shapes, setShapes] = React.useState(initialShapes)
  const [selectedIds, setSelectedIds] = React.useState<readonly string[]>([
    "a",
    "b",
  ])
  const selected = shapes.filter(({ id }) => selectedIds.includes(id))
  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-(--density-gap-24) sm:flex-row">
      <div className="flex flex-1 items-center justify-center gap-(--density-gap-16)">
        {shapes.map((shape) => (
          <button
            key={shape.id}
            type="button"
            aria-label={`Shape ${shape.id.toUpperCase()}`}
            aria-pressed={selectedIds.includes(shape.id)}
            className={cn(
              "outline-2 outline-offset-4 outline-transparent transition-[outline-color] focus-visible:outline-ring",
              selectedIds.includes(shape.id) && "outline-primary-mark",
              shape.hasShadow && "shadow-lg"
            )}
            style={{
              width: shape.size,
              height: shape.size,
              background: shape.color,
              borderRadius: radius[shape.corners],
            }}
            onClick={() =>
              setSelectedIds((ids) =>
                ids.includes(shape.id)
                  ? ids.filter((id) => id !== shape.id)
                  : [...ids, shape.id]
              )
            }
          />
        ))}
      </div>
      <Controls
        values={mergeControlValues(selected)}
        onValuesChange={(_values, { name, value }) =>
          setShapes((all) =>
            all.map((shape) =>
              selectedIds.includes(shape.id)
                ? { ...shape, [name]: value }
                : shape
            )
          )
        }
        disabled={selected.length === 0}
        className="w-full max-w-72 rounded-lg border bg-card"
      >
        <ControlColor name="color" label="Color" hideAlpha />
        <ControlNumber name="size" label="Size" min={24} max={96} unit="px" />
        <ControlSegmented
          name="corners"
          label="Corners"
          options={["Sharp", "Soft", "Round"]}
        />
        <ControlSwitch name="hasShadow" label="Shadow" />
      </Controls>
    </div>
  )
}
