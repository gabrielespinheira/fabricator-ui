"use client"

import * as React from "react"
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
} from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Image,
  Motion,
  Surface,
  Swipe,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeSwipe({
  axis = "x",
  threshold = 40,
  cursor = "grab",
  disabled = false,
}: {
  axis?: "x" | "y"
  threshold?: number
  cursor?: "grab" | "move" | "pointer"
  disabled?: boolean
} = {}) {
  const photos = [
    { id: "1501785888041-af3ef285b470", title: "Lake Braies" },
    { id: "1506905925346-21bda4d32df4", title: "Above the clouds" },
    { id: "1519681393784-d120267933ba", title: "Milky Way" },
  ]
  const [{ index, direction }, setSlide] = React.useState({
    index: 0,
    direction: 0,
  })
  const horizontal = axis === "x"
  function move(delta: number) {
    setSlide((current) => ({
      index: (current.index + delta + photos.length) % photos.length,
      direction: delta,
    }))
  }
  const forward = horizontal ? "left" : "up"
  const back = horizontal ? "right" : "down"
  return (
    <Surface gap={3} className="size-full max-w-md">
      <Surface clip grow className="min-h-0">
        <Swipe
          className="size-full"
          keyboard
          label="Photos"
          axis={axis}
          cursor={cursor}
          threshold={threshold}
          disabled={disabled}
          onSwipe={(gesture) => move(gesture === forward ? 1 : -1)}
        >
          <Motion
            swapKey={index}
            speed="smooth"
            className="size-full"
            enter={direction === 0 ? "fade" : direction > 0 ? forward : back}
            exit={direction > 0 ? forward : back}
          >
            <Image
              alt={photos[index].title}
              src={
                "https://images.unsplash.com/photo-" +
                photos[index].id +
                "?w=960&auto=format&fit=crop&q=85"
              }
              className="size-full select-none"
            />
          </Motion>
        </Swipe>
      </Surface>
      <Surface direction="row" align="center" gap={2}>
        <Text weight="medium" aria-live="polite">
          {photos[index].title}
        </Text>
        <Text variant="sm" tone="muted" tabular className="ms-auto shrink-0">
          {index + 1} / {photos.length}
        </Text>
        <Button
          size="icon-sm"
          className="pointer-coarse:size-11"
          variant="outline"
          aria-label="Previous photo"
          onPress={() => move(-1)}
        >
          <Icon icon={horizontal ? ArrowLeftIcon : ArrowUpIcon} />
        </Button>
        <Button
          size="icon-sm"
          className="pointer-coarse:size-11"
          variant="outline"
          aria-label="Next photo"
          onPress={() => move(1)}
        >
          <Icon icon={horizontal ? ArrowRightIcon : ArrowDownIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
