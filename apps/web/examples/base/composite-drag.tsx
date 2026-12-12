"use client"

import * as React from "react"

import { Surface, Drag, Text } from "@/styles/base-fabricator/lib/composite"

export function CompositeDrag({
  axis = "both",
  disabled = false,
}: { axis?: "both" | "x" | "y"; disabled?: boolean } = {}) {
  const [point, setPoint] = React.useState({ x: 0, y: 0 })
  return (
    <Surface style={{ width: "min(24rem, 100%)" }} gap={2}>
      <Surface
        level={1}
        align="center"
        justify="center"
        style={{ position: "relative", height: "11rem" }}
      >
        <Drag
          label="Studio note"
          axis={axis === "both" ? undefined : axis}
          disabled={disabled}
          onMove={setPoint}
        >
          <Surface level={4} padding={4} gap={1}>
            <Text variant="caption">Studio note</Text>
            <Text variant="label">Review photo edits</Text>
          </Surface>
        </Drag>
      </Surface>
      <Surface direction="row" justify="space-between" gap={2}>
        <Text variant="caption">
          {disabled ? "Locked" : "Drag or use arrow keys"}
        </Text>
        <Text
          as="output"
          variant="caption"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          X {Math.round(point.x)} · Y {Math.round(point.y)} px
        </Text>
      </Surface>
    </Surface>
  )
}
