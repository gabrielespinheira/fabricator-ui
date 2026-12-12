"use client"

import * as React from "react"

import {
  Surface,
  Button,
  Float,
  Motion,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeTooltip({
  placement = "top",
}: { placement?: "top" | "right" | "bottom" | "left" } = {}) {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
  const id = React.useId()
  return (
    <Surface
      onMouseEnter={(event) => setAnchor(event.currentTarget)}
      onMouseLeave={() => setAnchor(null)}
      onFocus={(event) => setAnchor(event.currentTarget)}
      onBlur={() => setAnchor(null)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setAnchor(null)
      }}
    >
      <Button
        variant="outline"
        aria-describedby={anchor ? id : undefined}
        onPress={() => setAnchor(null)}
      >
        Save
      </Button>
      {anchor && (
        <Float relativeTo={anchor} placement={placement} gap={6}>
          <Motion enter="fade">
            <Surface id={id} role="tooltip" level={5} padding={2}>
              <Text variant="label">Keep a local copy</Text>
            </Surface>
          </Motion>
        </Float>
      )}
    </Surface>
  )
}
