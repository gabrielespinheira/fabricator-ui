// Carousel keys, slide positions and the status read after a scroll.

type CarouselKeyAction = "previous" | "next"

type CarouselKey = {
  key: string
  orientation: "horizontal" | "vertical"
  direction: "ltr" | "rtl"
  /** The key landed on the carousel, a slide or its own arrows, not on a
   * field, link or button inside a slide that needs the arrows itself. */
  isOwnTarget: boolean
}

/** Which way an arrow key moves the carousel, or null to leave the key alone. */
function getCarouselKeyAction({
  key,
  orientation,
  direction,
  isOwnTarget,
}: CarouselKey): CarouselKeyAction | null {
  if (!isOwnTarget) return null
  if (orientation === "vertical") {
    if (key === "ArrowUp") return "previous"
    if (key === "ArrowDown") return "next"
    return null
  }
  const isRtl = direction === "rtl"
  if (key === "ArrowLeft") return isRtl ? "next" : "previous"
  if (key === "ArrowRight") return isRtl ? "previous" : "next"
  return null
}

/** A slide's name for assistive tech, read with its "slide" role. */
function getSlideLabel(index: number, count: number) {
  return `${index + 1} of ${count}`
}

/** The polite status after a scroll settles: the slide or range in view. */
function getCarouselStatus(inView: readonly number[], count: number) {
  if (inView.length === 0) return ""
  const first = Math.min(...inView) + 1
  const last = Math.max(...inView) + 1
  if (first === last) return `Slide ${first} of ${count}`
  return `Slides ${first} to ${last} of ${count}`
}

export { getCarouselKeyAction, getCarouselStatus, getSlideLabel }
export type { CarouselKey, CarouselKeyAction }
