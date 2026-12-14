import * as React from "react"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
} from "@/styles/base-fabricator/ui/carousel"

const PLACES = [
  {
    title: "Lisbon studio",
    description: "Two desks by the window, open Monday to Friday.",
    tag: "Studio",
    image: "photo-1497366754035-f200968a6e72",
  },
  {
    title: "Meeting room",
    description: "Seats eight, with a screen and a whiteboard wall.",
    tag: "Room",
    image: "photo-1497366811353-6870744d04b2",
  },
  {
    title: "Quiet floor",
    description: "No calls, no music: a floor for focused work.",
    tag: "Floor",
    image: "photo-1497215728101-856f4ea42174",
  },
  {
    title: "Rooftop",
    description: "Lunch and Friday demos, weather allowing.",
    tag: "Outdoor",
    image: "photo-1501785888041-af3ef285b470",
  },
]

export default function CarouselImages() {
  return (
    <Carousel
      opts={{ align: "start" }}
      className="w-full max-w-[16rem] sm:max-w-md"
    >
      <CarouselContent>
        {PLACES.map((place) => (
          <CarouselItem key={place.title} className="sm:basis-1/2">
            <div className="p-1">
              <Card className="pt-0">
                <img
                  src={`https://images.unsplash.com/${place.image}?w=600&auto=format&fit=crop&q=80`}
                  alt=""
                  draggable={false}
                  className="aspect-[4/3] w-full object-cover"
                />
                <CardHeader>
                  <CardAction>
                    <Badge variant="secondary">{place.tag}</Badge>
                  </CardAction>
                  <CardTitle>{place.title}</CardTitle>
                  <CardDescription>{place.description}</CardDescription>
                </CardHeader>
              </Card>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselDots />
    </Carousel>
  )
}
