"use client"

import {
  Fade,
  Image,
  Scroll,
  Surface,
} from "@/styles/base-fabricator/lib/composite"

export function PhotoStrip() {
  const photos = [
    { src: "/media/image-compare-before.webp", alt: "Coastal houses" },
    { src: "/media/image-compare-after.webp", alt: "Sunset over the village" },
    { src: "/media/sintel-trailer-cover.jpg", alt: "Film still" },
  ]
  return (
    <Fade edges="end" size={48}>
      <Scroll axis="x" aria-label="Photo strip" className="w-full max-w-sm">
        <Surface direction="row" gap={3}>
          {photos.map((photo) => (
            <Image
              key={photo.src}
              {...photo}
              width={176}
              height={132}
              className="shrink-0"
            />
          ))}
        </Surface>
      </Scroll>
    </Fade>
  )
}
