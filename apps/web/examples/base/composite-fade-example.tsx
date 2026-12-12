"use client"

import * as React from "react"

import {
  Fade,
  Float,
  Button,
  Image,
  Surface,
} from "@/styles/base-fabricator/lib/composite"

export function PrivatePreview() {
  const [hidden, setHidden] = React.useState(true)
  return (
    <Surface className="relative h-48 w-full max-w-sm overflow-hidden">
      <Image
        src="/media/image-compare-after.webp"
        alt="Sunset over the village"
        className="size-full"
      />
      {hidden && <Fade blur={14} strength={0} />}
      <Float placement="center">
        <Button onPress={() => setHidden(!hidden)}>
          {hidden ? "Reveal photo" : "Blur photo"}
        </Button>
      </Float>
    </Surface>
  )
}
