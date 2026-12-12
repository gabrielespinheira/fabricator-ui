"use client"

import * as React from "react"

import {
  Button,
  Float,
  Image,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function PhotoCredit() {
  const [end, setEnd] = React.useState(true)
  return (
    <Surface className="relative w-full max-w-sm">
      <Image
        src="/media/image-compare-after.webp"
        alt="Hillside at sunset"
        className="h-44 w-full"
      />
      <Float placement="top" align="end" gap={12}>
        <Button size="xs" onPress={() => setEnd(!end)}>
          Move credit
        </Button>
      </Float>
      <Float placement="bottom" align={end ? "end" : "start"} gap={12}>
        <Surface level={5} padding={2}>
          <Text variant="label">Photo by Ana Martins</Text>
        </Surface>
      </Float>
    </Surface>
  )
}
