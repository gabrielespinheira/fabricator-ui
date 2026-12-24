"use client"

import * as React from "react"
import { ArrowLeftIcon, ArrowRightIcon } from "@fabricator-ui/icons"

import {
  Button,
  Icon,
  Image,
  Motion,
  Surface,
  Swipe,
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
  const [{ index, by }, setSlide] = React.useState({ index: 0, by: 1 })
  const last = images.length - 1
  function move(by: number) {
    setSlide({ index: Math.max(0, Math.min(index + by, last)), by })
  }
  const motion = enter === "fade" ? "fade" : by > 0 ? "left" : "right"
  return (
    <Surface gap={3} className="w-full max-w-64">
      <Surface clip>
        <Swipe
          canSwipe={(direction) =>
            direction === "left" ? index < last : index > 0
          }
          onSwipe={(direction) => move(direction === "left" ? 1 : -1)}
        >
          <Motion swapKey={index} enter={motion} exit={motion}>
            <Image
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
      </Surface>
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
          disabled={index === last}
          aria-label="Next image"
          onPress={() => move(1)}
        >
          <Icon icon={ArrowRightIcon} />
        </Button>
      </Surface>
    </Surface>
  )
}
