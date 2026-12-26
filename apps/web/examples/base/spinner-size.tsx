"use client"

import * as React from "react"

import { SPINNERS } from "@/styles/base-fabricator/lib/spinner-model"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

export function SpinnerSize() {
  const [size, setSize] = React.useState("16")
  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-(--density-gap-24)">
      <ToggleGroup
        aria-label="Spinner size"
        value={[size]}
        onValueChange={([next]) => {
          if (next) setSize(next)
        }}
        variant="outline"
        spacing={0}
        size="sm"
      >
        {["12", "16", "24", "32", "48"].map((value) => (
          <ToggleGroupItem key={value} value={value}>
            {value}px
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="grid w-full grid-cols-3 gap-y-(--density-gap-20) sm:grid-cols-4 lg:grid-cols-6">
        {SPINNERS.map(({ value, label }) => (
          <div
            key={value}
            className="flex flex-col items-center gap-(--density-gap-4)"
          >
            <div className="grid size-12 place-items-center">
              <Spinner
                variant={value}
                style={{ width: Number(size), height: Number(size) }}
                aria-hidden="true"
              />
            </div>
            <span className="type-sm text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
