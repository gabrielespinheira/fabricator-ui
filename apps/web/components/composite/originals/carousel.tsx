"use client"

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from "@/styles/base-fabricator/ui/carousel"
export function OriginalCarousel() {
  return (
    <Carousel className="w-[65%] max-w-64">
      <CarouselContent>
        {[
          "image-compare-after.webp",
          "image-compare-before.webp",
          "sintel-trailer-cover.jpg",
        ].map((file, index) => (
          <CarouselItem key={file}>
            <img
              src={"/media/" + file}
              alt={
                ["Sunset at the harbor", "Harbor before editing", "Film still"][
                  index
                ]
              }
              className="aspect-video w-full rounded-xl object-cover"
            />
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  )
}
