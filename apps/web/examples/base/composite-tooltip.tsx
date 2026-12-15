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
  const anchor = React.useRef<HTMLButtonElement>(null)
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  return (
    <Surface>
      <Button
        ref={anchor}
        variant="outline"
        aria-describedby={open ? id : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onPress={() => setOpen(false)}
      >
        Save
      </Button>
      <Float
        relativeTo={anchor}
        placement={placement}
        gap={6}
        arrow
        onDismiss={open ? () => setOpen(false) : undefined}
      >
        <Motion visible={open} enter="fade" exit="fade">
          <Surface
            id={id}
            role="tooltip"
            level={5}
            paddingX={2}
            paddingY={1}
            className="pointer-events-none"
          >
            <Text variant="label">Keep a local copy</Text>
          </Surface>
        </Motion>
      </Float>
    </Surface>
  )
}
