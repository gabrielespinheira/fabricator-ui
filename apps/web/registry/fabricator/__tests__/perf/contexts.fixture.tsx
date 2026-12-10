import * as React from "react"

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/registry/bases/__base__/ui/carousel"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

import { Counted, mountFixture } from "./mount"

const items = Array.from({ length: 12 }, (_, index) => String(index))

// The children are made once, the way a parent that doesn't re-render keeps
// them: only the group's own context can reach them.
const toggles = items.map((item) => (
  <Counted key={item}>
    <ToggleGroupItem value={item} aria-label={`Option ${item}`}>
      {item}
    </ToggleGroupItem>
  </Counted>
))

const slides = items.map((item) => (
  <Counted key={item}>
    <CarouselItem style={{ flex: "0 0 100%", minWidth: 0 }}>
      Slide {item}
    </CarouselItem>
  </Counted>
))

// Radix names the same choice with `type`.
const many =
  window.__perf.base === "radix" ? { type: "multiple" } : { multiple: true }

mountFixture({
  toggles: () => (
    <ToggleGroup id="toggles" defaultValue={["3"]} {...many}>
      {toggles}
    </ToggleGroup>
  ),
  carousel: () => (
    <Carousel id="carousel" style={{ width: 300 }}>
      <CarouselContent style={{ display: "flex" }}>{slides}</CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  ),
})
