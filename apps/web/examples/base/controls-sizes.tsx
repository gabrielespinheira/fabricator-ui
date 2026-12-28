"use client"

import * as React from "react"

import {
  ControlColor,
  ControlNumber,
  Controls,
  ControlSegmented,
  ControlSelect,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  width: 320,
  color: "#7c3aed",
  align: "Center",
  blend: "Normal",
}

const sizes = [
  { value: "sm", label: "Small" },
  { value: "default", label: "Default" },
  { value: "lg", label: "Large" },
] as const

export default function ControlsSizes() {
  const [size, setSize] = React.useState<string>("sm")
  const [variant, setVariant] = React.useState<string>("outline")
  return (
    <div className="flex w-full max-w-88 flex-col gap-(--density-gap-16)">
      <div className="flex gap-(--density-gap-8) control-sm">
        <ControlSegmented
          aria-label="Size"
          options={sizes}
          value={size}
          onValueChange={setSize}
        />
        <ControlSegmented
          aria-label="Variant"
          options={[
            { value: "filled", label: "Filled" },
            { value: "outline", label: "Outline" },
          ]}
          value={variant}
          onValueChange={setVariant}
        />
      </div>
      <Controls
        defaultValues={defaults}
        size={sizes.find(({ value }) => value === size)?.value}
        variant={variant === "outline" ? "outline" : "filled"}
        className="rounded-lg border bg-card"
      >
        <ControlNumber name="width" label="Width" unit="px" />
        <ControlColor name="color" label="Color" />
        <ControlSegmented
          name="align"
          label="Align"
          options={["Left", "Center", "Right"]}
        />
        <ControlSelect
          name="blend"
          label="Blend"
          options={["Normal", "Multiply", "Screen", "Overlay"]}
        />
      </Controls>
    </div>
  )
}
