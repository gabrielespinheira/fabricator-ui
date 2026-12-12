"use client"

import * as React from "react"
import { ArrowLeftIcon, ArrowRightIcon } from "@fabricator-ui/icons"

import {
  Surface,
  Swipe,
  Motion,
  Image,
  Button,
  Icon,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeCarousel({
  enter = "slide",
}: { enter?: "slide" | "fade" } = {}) {
  const images = [
    "/media/image-compare-after.webp",
    "/media/image-compare-before.webp",
    "/media/sintel-trailer-cover.jpg",
  ]
  const [index, setIndex] = React.useState(0)
  function move(by: number) {
    setIndex(Math.max(0, Math.min(index + by, images.length - 1)))
  }
  return (
    <Surface gap={3} className="w-full max-w-64">
      <Swipe onSwipe={(direction) => move(direction === "left" ? 1 : -1)}>
        <Motion key={index} enter={enter}>
          <Image
            draggable={false}
            src={images[index]}
            alt={
              ["Sunset at the harbor", "Harbor before editing", "Film still"][
                index
              ] ?? ""
            }
            ratio="16/9"
            className="w-full"
          />
        </Motion>
      </Swipe>
      <Surface direction="row" justify="space-between" align="center">
        <Button
          variant="outline"
          size="icon-sm"
          disabled={index === 0}
          aria-label="Previous image"
          onPress={() => move(-1)}
        >
          <Icon icon={ArrowLeftIcon} />
        </Button>
        <Text as="output">
          {index + 1} of {images.length}
        </Text>
        <Button
          variant="outline"
          size="icon-sm"
          disabled={index === images.length - 1}
          aria-label="Next image"
          onPress={() => move(1)}
        >
          <Icon icon={ArrowRightIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
