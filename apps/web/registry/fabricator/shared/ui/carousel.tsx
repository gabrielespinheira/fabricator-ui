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
import {
  getCarouselDotKey,
  getCarouselDots,
  getCarouselDuration,
  getCarouselEdges,
  getCarouselFadeRoom,
} from "@/registry/bases/__base__/lib/carousel-nav-model"
import { isMotionStill } from "@/registry/bases/__base__/lib/motion-policy"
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
// - The viewport fades and blurs its edges where more slides wait
//   (data-fade-start, data-fade-end): one mask on the viewport and a blur
//   strip per edge (carousel-blur), nothing per slide.
// - CarouselDots, a tablist of the scroll positions under the slides.
// - The glide follows the region's motion speed; under reduced motion the
//   arrows, dots and keys jump.
const OWN_TARGET =
  '[data-slot="carousel-item"], [data-slot="carousel-previous"], [data-slot="carousel-next"]'
const SLIDE_LABEL = "data-carousel-label"
// Each blur strip's ten bands.
const BLUR_BANDS = Array.from({ length: 10 }, (_, index) => index)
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
  /** Moves to a scroll position, as the dots do. */
  scrollTo: (index: number) => void
  canScrollPrev: boolean
  canScrollNext: boolean
  /** The scroll position in view. */
  selectedIndex: number
  /** How many scroll positions there are: one per dot. */
  snapCount: number
} & CarouselProps

const CarouselContext = React.createContext<CarouselContextProps | null>(null)

// What the track and its slides read. It is its own context so a snap, which
// changes the buttons' state, renders none of the slides.
const CarouselLayoutContext = React.createContext<
  | (Pick<CarouselContextProps, "carouselRef" | "orientation"> & {
      isDraggable: boolean
    })
  | null
>(null)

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
  const resolvedOrientation =
    orientation || (opts?.axis === "y" ? "vertical" : "horizontal")

  // The glide for the region's motion speed, read once the carousel mounts.
  const [duration, setDuration] = React.useState(() => getCarouselDuration(1))
  const [carouselRef, api] = useEmblaCarousel(
    {
      duration,
      ...opts,
      axis: orientation === "horizontal" ? "x" : "y",
    },
    plugins
  )
  const [canScrollPrev, setCanScrollPrev] = React.useState(false)
  const [canScrollNext, setCanScrollNext] = React.useState(false)
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [snapCount, setSnapCount] = React.useState(0)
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
    setSelectedIndex(api.selectedScrollSnap())
    setSnapCount(api.scrollSnapList().length)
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
    api?.scrollPrev(isMotionStill(api.rootNode()))
  }, [api])

  const scrollNext = React.useCallback(() => {
    isUserScroll.current = true
    api?.scrollNext(isMotionStill(api.rootNode()))
  }, [api])

  // The dots name the position themselves, so the status stays quiet.
  const scrollTo = React.useCallback(
    (index: number) => {
      api?.scrollTo(index, isMotionStill(api.rootNode()))
    },
    [api]
  )

  React.useEffect(() => {
    if (!api) return
    const scale = Number.parseFloat(
      getComputedStyle(api.rootNode()).getPropertyValue("--motion-scale")
    )
    if (Number.isFinite(scale) && scale > 0) {
      setDuration(getCarouselDuration(scale))
    }
  }, [api])

  // The edge fades and the drag state, written to the viewport as it moves,
  // so a frame of motion renders nothing.
  React.useEffect(() => {
    if (!api) return
    const viewport = api.rootNode()
    const setFlag = (name: string, isOn: boolean) => {
      if (viewport.hasAttribute(name) !== isOn) {
        viewport.toggleAttribute(name, isOn)
      }
    }
    const updateEdges = () => {
      const edges = getCarouselEdges({
        progress: api.scrollProgress(),
        canScrollPrev: api.canScrollPrev(),
        canScrollNext: api.canScrollNext(),
        loop: api.internalEngine().options.loop,
      })
      setFlag("data-fade-start", edges.start)
      setFlag("data-fade-end", edges.end)
    }
    const startDrag = () => setFlag("data-dragging", true)
    const endDrag = () => setFlag("data-dragging", false)
    // A sideways gutter narrows to the room left before the window's edge.
    const fitGutter = () => {
      const box = viewport.parentElement?.getBoundingClientRect()
      if (!box || resolvedOrientation === "vertical") {
        viewport.style.removeProperty("--carousel-fade-room")
        return
      }
      const room = getCarouselFadeRoom({
        left: box.left,
        right: box.right,
        width: document.documentElement.clientWidth,
      })
      viewport.style.setProperty("--carousel-fade-room", `${room}px`)
    }
    // The first edges land at once: content waiting past an edge on load
    // was always there, so its fade and blur don't ease in (data-instant,
    // held two frames so the first frame's style pass sees it).
    viewport.setAttribute("data-instant", "")
    updateEdges()
    fitGutter()
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() =>
        viewport.removeAttribute("data-instant")
      )
    })
    api.on("scroll", updateEdges)
    api.on("select", updateEdges)
    api.on("reInit", updateEdges)
    api.on("resize", fitGutter)
    api.on("pointerDown", startDrag)
    api.on("pointerUp", endDrag)
    window.addEventListener("resize", fitGutter)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeAttribute("data-instant")
      api.off("scroll", updateEdges)
      api.off("select", updateEdges)
      api.off("reInit", updateEdges)
      api.off("resize", fitGutter)
      api.off("pointerDown", startDrag)
      api.off("pointerUp", endDrag)
      window.removeEventListener("resize", fitGutter)
    }
  }, [api, resolvedOrientation])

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
      scrollTo,
      canScrollPrev,
      canScrollNext,
      selectedIndex,
      snapCount,
    }),
    [
      carouselRef,
      api,
      opts,
      resolvedOrientation,
      scrollPrev,
      scrollNext,
      scrollTo,
      canScrollPrev,
      canScrollNext,
      selectedIndex,
      snapCount,
    ]
  )
  const isDraggable = opts?.watchDrag !== false
  const layout = React.useMemo(
    () => ({ carouselRef, orientation: resolvedOrientation, isDraggable }),
    [carouselRef, resolvedOrientation, isDraggable]
  )

  return (
    <CarouselContext.Provider value={context}>
      <CarouselLayoutContext.Provider value={layout}>
        <div
          className={cn("cn-carousel relative", className)}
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
  const { carouselRef, orientation, isDraggable } = useCarouselLayout()

  return (
    <div
      ref={carouselRef}
      className={cn(
        "cn-carousel-content overflow-hidden",
        // The page keeps the other axis and pinch zoom; the carousel takes
        // its own, so a swipe never scrolls the page sideways too.
        orientation === "horizontal"
          ? "touch-pan-y touch-pinch-zoom"
          : "touch-pan-x touch-pinch-zoom"
      )}
      data-slot="carousel-content"
      data-orientation={orientation}
      data-draggable={isDraggable ? "" : undefined}
    >
      <div
        className={cn(
          "flex",
          orientation === "horizontal" ? "-ml-4" : "-mt-4 flex-col",
          className
        )}
        {...props}
      />
      {/* Blur strips at the edges, still while the track moves under them. */}
      {(orientation === "horizontal"
        ? (["start", "end"] as const)
        : (["top", "bottom"] as const)
      ).map((edge) => (
        <span
          key={edge}
          aria-hidden
          data-slot="carousel-blur"
          data-edge={edge}
          className="cn-carousel-blur"
        >
          {BLUR_BANDS.map((band) => (
            <span key={band} />
          ))}
        </span>
      ))}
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
          ? "top-0 bottom-(--carousel-dots-space,0px) -left-12 my-auto"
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
          ? "top-0 -right-12 bottom-(--carousel-dots-space,0px) my-auto"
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

/**
 * One dot per scroll position, under the slides (beside a vertical carousel).
 * A tablist: Tab reaches the selected dot, the arrows, Home and End move.
 * Many positions window around the selected dot, shrinking at an edge with
 * more beyond it.
 */
function CarouselDots({
  className,
  style,
  onKeyDown,
  "aria-label": ariaLabel = "Slides",
  ...props
}: React.ComponentProps<"div">) {
  const { api, opts, orientation, scrollTo, selectedIndex, snapCount } =
    useCarousel()
  const dots = React.useRef<(HTMLButtonElement | null)[]>([])
  const { offset, visible, scales } = getCarouselDots({
    count: snapCount,
    selected: selectedIndex,
  })
  const hasDots = snapCount > 1
  const slideCount = api?.slideNodes().length ?? 0
  const registry = api?.internalEngine().slideRegistry

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented) return
    const target = getCarouselDotKey({
      key: event.key,
      index: selectedIndex,
      count: snapCount,
      orientation: orientation ?? "horizontal",
      direction: opts?.direction ?? "ltr",
      loop: opts?.loop,
    })
    if (target === null) return
    event.preventDefault()
    scrollTo(target)
    dots.current[target]?.focus()
  }

  return (
    <div
      data-slot="carousel-dots"
      data-orientation={orientation}
      role={hasDots ? "tablist" : undefined}
      aria-label={hasDots ? ariaLabel : undefined}
      aria-orientation={hasDots ? orientation : undefined}
      className={cn(
        "cn-carousel-dots group/carousel-dots flex overflow-clip",
        orientation === "vertical" && "flex-col",
        className
      )}
      style={
        {
          "--carousel-dots-offset": offset,
          "--carousel-dots-visible": visible,
          ...style,
        } as React.CSSProperties
      }
      onKeyDown={handleKeyDown}
      {...props}
    >
      {hasDots &&
        scales.map((scale, index) => {
          const isSelected = index === selectedIndex
          return (
            <button
              key={index}
              ref={(node) => {
                dots.current[index] = node
              }}
              type="button"
              role="tab"
              data-slot="carousel-dot"
              aria-selected={isSelected}
              aria-label={
                getCarouselStatus(registry?.[index] ?? [index], slideCount) ||
                `Slide ${index + 1}`
              }
              tabIndex={isSelected ? 0 : -1}
              className="cn-carousel-dot shrink-0 touch-manipulation outline-none"
              style={{ "--carousel-dot-scale": scale } as React.CSSProperties}
              onClick={() => scrollTo(index)}
            />
          )
        })}
    </div>
  )
}

export {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
  useCarousel,
}
