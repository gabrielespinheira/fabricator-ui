"use client"

import * as React from "react"

import {
  Drag,
  Image,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function PhotoCaption() {
  const [offset, setOffset] = React.useState(0)
  return (
    <Surface
      className="relative h-44 w-full max-w-sm"
      align="center"
      justify="center"
    >
      <Image
        src="/media/image-compare-after.webp"
        alt="Sunset over the village"
        draggable={false}
        className="absolute inset-0 size-full"
      />
      <Drag
        axis="y"
        label="Caption"
        onValueChange={({ y }) => setOffset(Math.round(y))}
      >
        <Surface level={4} padding={2} gap={1} align="center">
          <Text weight="medium">Evening light</Text>
          <Text variant="sm" tone="muted" as="output">
            {offset} px from center
          </Text>
        </Surface>
      </Drag>
    </Surface>
  )
}
