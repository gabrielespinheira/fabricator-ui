import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
} from "@/styles/base-fabricator/ui/carousel"

const PHOTO = "https://images.unsplash.com"

const SLIDES = [
  {
    title: "Lago di Braies",
    place: "Dolomites, Italy",
    src: `${PHOTO}/photo-1501785888041-af3ef285b470?w=640&auto=format&fit=crop&q=80`,
  },
  {
    title: "Above the clouds",
    place: "Madeira, Portugal",
    src: `${PHOTO}/photo-1506905925346-21bda4d32df4?w=640&auto=format&fit=crop&q=80`,
  },
  {
    title: "The harbour",
    place: "Câmara de Lobos, Portugal",
    src: "/media/image-compare-after.webp",
  },
  {
    title: "Before the town",
    place: "Câmara de Lobos, Portugal",
    src: "/media/image-compare-before.webp",
  },
]

// Photo slides that show the next one at the edge, with dots under them. The
// card leaves room for a deeper fade, so the peeking slide dissolves whole.
export function CarouselShowcase() {
  return (
    <Carousel className="w-full max-w-xs [--carousel-fade-size:--spacing(10)]">
      <CarouselContent>
        {SLIDES.map((slide, index) => (
          <CarouselItem key={slide.title} className="basis-[88%]">
            <figure className="relative aspect-4/5 overflow-hidden rounded-2xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.src}
                alt={slide.title}
                loading={index === 0 ? "eager" : "lazy"}
                draggable={false}
                className="size-full object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex flex-col bg-linear-to-t from-black/60 to-transparent px-4 pt-10 pb-4 text-white">
                <span className="text-sm font-medium">{slide.title}</span>
                <span className="text-xs text-white/75">{slide.place}</span>
              </figcaption>
            </figure>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselDots />
    </Carousel>
  )
}
