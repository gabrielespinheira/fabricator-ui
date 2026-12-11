"use client"

import * as React from "react"
import { cn } from "cn"
import useEmblaCarousel, {
  type UseEmblaCarouselType,
} from "embla-carousel-react"

import {
  getCarouselKeyAction,
  getCarouselStatus,
  getSlideLabel,
} from "@/registry/bases/__base__/lib/carousel-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream carousel. Same exports, props and
// data-slots; it adds:
// - Arrow keys only when they land on the carousel, a slide or its arrows,
//   so fields and links inside slides keep theirs; up and down for a
//   vertical carousel, mirrored in right-to-left text.
// - Each slide is named "n of m" (an author's aria-label wins).
// - A polite status names the slide in view after a scroll the person made.
//   Autoplay stays quiet.
// - When the focused arrow disables at either end, focus moves to the other
//   arrow instead of falling to the page.
const OWN_TARGET =
  '[data-slot="carousel-item"], [data-slot="carousel-previous"], [data-slot="carousel-next"]'
const SLIDE_LABEL = "data-carousel-label"
const ARROW = {
  previous: '[data-slot="carousel-previous"]',
  next: '[data-slot="carousel-next"]',
}

type CarouselApi = UseEmblaCarouselType[1]
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>
type CarouselOptions = UseCarouselParameters[0]
type CarouselPlugin = UseCarouselParameters[1]

type CarouselProps = {
  opts?: CarouselOptions
  plugins?: CarouselPlugin
  orientation?: "horizontal" | "vertical"
  setApi?: (api: CarouselApi) => void
}

type CarouselContextProps = {
  carouselRef: ReturnType<typeof useEmblaCarousel>[0]
  api: ReturnType<typeof useEmblaCarousel>[1]
  scrollPrev: () => void
  scrollNext: () => void
  canScrollPrev: boolean
  canScrollNext: boolean
} & CarouselProps

const CarouselContext = React.createContext<CarouselContextProps | null>(null)

// What the track and its slides read. It is its own context so a snap, which
// changes the buttons' state, renders none of the slides.
const CarouselLayoutContext = React.createContext<Pick<
  CarouselContextProps,
  "carouselRef" | "orientation"
> | null>(null)

function useCarouselLayout() {
  const context = React.useContext(CarouselLayoutContext)

  if (!context) {
    throw new Error("useCarousel must be used within a <Carousel />")
  }

  return context
}

function useCarousel() {
  const context = React.useContext(CarouselContext)

  if (!context) {
    throw new Error("useCarousel must be used within a <Carousel />")
  }

  return context
}

function Carousel({
  orientation = "horizontal",
  opts,
  setApi,
  plugins,
  className,
  children,
  onKeyDown,
  ...props
}: React.ComponentProps<"div"> & CarouselProps) {
  const [carouselRef, api] = useEmblaCarousel(
    {
      ...opts,
      axis: orientation === "horizontal" ? "x" : "y",
    },
    plugins
  )
  const [canScrollPrev, setCanScrollPrev] = React.useState(false)
  const [canScrollNext, setCanScrollNext] = React.useState(false)
  const [status, setStatus] = React.useState("")
  // The arrow to focus once the focused one has disabled.
  const focusAfterSelect = React.useRef<"previous" | "next" | null>(null)
  // Only scrolls the person made are announced.
  const isUserScroll = React.useRef(false)

  const onSelect = React.useCallback((api: CarouselApi) => {
    if (!api) return
    const active = document.activeElement
    const root = api.rootNode().closest('[data-slot="carousel"]')
    if (active && root?.contains(active)) {
      if (active.closest(ARROW.next) && !api.canScrollNext()) {
        focusAfterSelect.current = "previous"
      } else if (active.closest(ARROW.previous) && !api.canScrollPrev()) {
        focusAfterSelect.current = "next"
      }
    }
    setCanScrollPrev(api.canScrollPrev())
    setCanScrollNext(api.canScrollNext())
  }, [])

  React.useLayoutEffect(() => {
    const target = focusAfterSelect.current
    if (!target) return
    focusAfterSelect.current = null
    api
      ?.rootNode()
      .closest('[data-slot="carousel"]')
      ?.querySelector<HTMLElement>(ARROW[target])
      ?.focus()
  }, [api, canScrollPrev, canScrollNext])

  const scrollPrev = React.useCallback(() => {
    isUserScroll.current = true
    api?.scrollPrev()
  }, [api])

  const scrollNext = React.useCallback(() => {
    isUserScroll.current = true
    api?.scrollNext()
  }, [api])

  const resolvedOrientation =
    orientation || (opts?.axis === "y" ? "vertical" : "horizontal")

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event)
      if (event.defaultPrevented) return
      const target = event.target
      const action = getCarouselKeyAction({
        key: event.key,
        orientation: resolvedOrientation,
        direction: opts?.direction ?? "ltr",
        isOwnTarget:
          target === event.currentTarget ||
          (target instanceof Element && target.matches(OWN_TARGET)),
      })
      if (!action) return
      event.preventDefault()
      if (action === "previous") scrollPrev()
      else scrollNext()
    },
    [onKeyDown, resolvedOrientation, opts?.direction, scrollPrev, scrollNext]
  )

  React.useEffect(() => {
    if (!api || !setApi) return
    setApi(api)
  }, [api, setApi])

  React.useEffect(() => {
    if (!api) return
    onSelect(api)
    api.on("reInit", onSelect)
    api.on("select", onSelect)

    return () => {
      api?.off("reInit", onSelect)
      api?.off("select", onSelect)
    }
  }, [api, onSelect])

  // Slide positions, set on the slides Embla tracks so wrapped or mapped
  // items count right. An author's own aria-label is left alone.
  React.useEffect(() => {
    if (!api) return
    const labelSlides = () => {
      const slides = api.slideNodes()
      slides.forEach((slide, index) => {
        if (
          slide.hasAttribute("aria-label") &&
          !slide.hasAttribute(SLIDE_LABEL)
        )
          return
        slide.setAttribute("aria-label", getSlideLabel(index, slides.length))
        slide.setAttribute(SLIDE_LABEL, "")
      })
    }
    const markUserScroll = () => {
      isUserScroll.current = true
    }
    const announce = () => {
      if (!isUserScroll.current) return
      isUserScroll.current = false
      // The slides the new snap shows, known as soon as it is selected.
      const inView =
        api.internalEngine().slideRegistry[api.selectedScrollSnap()] ?? []
      const next = getCarouselStatus(inView, api.slideNodes().length)
      if (next) setStatus(next)
    }
    labelSlides()
    api.on("reInit", labelSlides)
    api.on("pointerDown", markUserScroll)
    api.on("select", announce)
    return () => {
      api.off("reInit", labelSlides)
      api.off("pointerDown", markUserScroll)
      api.off("select", announce)
    }
  }, [api])

  const context = React.useMemo(
    () => ({
      carouselRef,
      api,
      opts,
      orientation: resolvedOrientation,
      scrollPrev,
      scrollNext,
      canScrollPrev,
      canScrollNext,
    }),
    [
      carouselRef,
      api,
      opts,
      resolvedOrientation,
      scrollPrev,
      scrollNext,
      canScrollPrev,
      canScrollNext,
    ]
  )
  const layout = React.useMemo(
    () => ({ carouselRef, orientation: resolvedOrientation }),
    [carouselRef, resolvedOrientation]
  )

  return (
    <CarouselContext.Provider value={context}>
      <CarouselLayoutContext.Provider value={layout}>
        <div
          className={cn("relative", className)}
          role="region"
          aria-roledescription="carousel"
          data-slot="carousel"
          {...props}
          onKeyDown={handleKeyDown}
        >
          {children}
          <div role="status" className="sr-only">
            {status}
          </div>
        </div>
      </CarouselLayoutContext.Provider>
    </CarouselContext.Provider>
  )
}

function CarouselContent({ className, ...props }: React.ComponentProps<"div">) {
  const { carouselRef, orientation } = useCarouselLayout()

  return (
    <div
      ref={carouselRef}
      className="overflow-hidden"
      data-slot="carousel-content"
    >
      <div
        className={cn(
          "flex",
          orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col",
          className
        )}
        {...props}
      />
    </div>
  )
}

function CarouselItem({ className, ...props }: React.ComponentProps<"div">) {
  const { orientation } = useCarouselLayout()

  return (
    <div
      role="group"
      aria-roledescription="slide"
      data-slot="carousel-item"
      className={cn(
        "min-w-0 shrink-0 grow-0 basis-full",
        orientation === "horizontal" ? "pl-4" : "pt-4",
        className
      )}
      {...props}
    />
  )
}

function CarouselPrevious({
  className,
  variant = "outline",
  size = "icon-sm",
  ...props
}: React.ComponentProps<typeof Button>) {
  const { orientation, scrollPrev, canScrollPrev } = useCarousel()

  return (
    <Button
      data-slot="carousel-previous"
      variant={variant}
      size={size}
      className={cn(
        "cn-carousel-previous absolute touch-manipulation",
        orientation === "horizontal"
          ? "inset-y-0 -left-12 my-auto"
          : "-top-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      disabled={!canScrollPrev}
      onClick={scrollPrev}
      {...props}
    >
      <IconPlaceholder
        lucide="ChevronLeftIcon"
        tabler="IconChevronLeft"
        hugeicons="ArrowLeft01Icon"
        phosphor="CaretLeftIcon"
        remixicon="RiArrowLeftSLine"
        className="cn-rtl-flip"
      />
      <span className="sr-only">Previous slide</span>
    </Button>
  )
}

function CarouselNext({
  className,
  variant = "outline",
  size = "icon-sm",
  ...props
}: React.ComponentProps<typeof Button>) {
  const { orientation, scrollNext, canScrollNext } = useCarousel()

  return (
    <Button
      data-slot="carousel-next"
      variant={variant}
      size={size}
      className={cn(
        "cn-carousel-next absolute touch-manipulation",
        orientation === "horizontal"
          ? "inset-y-0 -right-12 my-auto"
          : "-bottom-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      disabled={!canScrollNext}
      onClick={scrollNext}
      {...props}
    >
      <IconPlaceholder
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRight01Icon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
        className="cn-rtl-flip"
      />
      <span className="sr-only">Next slide</span>
    </Button>
  )
}

export {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  useCarousel,
}
