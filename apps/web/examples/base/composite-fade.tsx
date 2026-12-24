"use client"

import * as React from "react"

import {
  Button,
  Fade,
  Float,
  Image,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeFade({
  strength = 0.5,
  blur = 6,
  color = "black",
}: {
  strength?: number
  blur?: number
  color?: "black" | "navy" | "plum"
} = {}) {
  const [open, setOpen] = React.useState(true)
  return (
    <Surface className="relative size-full overflow-hidden">
      <Image
        src="https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=960&auto=format&fit=crop&q=85"
        alt="A road winding through green hills"
        className="size-full"
      />
      {open && <Fade color={color} blur={blur} strength={strength} />}
      <Float placement="center" gap={12}>
        {open ? (
          <Surface
            level={6}
            gap={3}
            padding={5}
            className="w-full max-w-64 text-center"
            align="center"
          >
            <Text as="h2" variant="h4">
              Photo details
            </Text>
            <Text variant="sm" tone="muted">
              First light · Landscape
            </Text>
            <Button size="sm" onPress={() => setOpen(false)}>
              Close
            </Button>
          </Surface>
        ) : (
          <Button onPress={() => setOpen(true)}>Show details</Button>
        )}
      </Float>
    </Surface>
  )
}
