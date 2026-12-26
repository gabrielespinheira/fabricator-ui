// What someone lets go of goes on at the speed it had, and lands on a spring.
// One that is sent somewhere else on its way bends towards it. The whole way is
// known as it sets off, so the browser draws it however busy the page is.
import {
  type Point,
  toHundredths,
  ZERO,
} from "@/registry/bases/__base__/lib/composite-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getCriticalSpring,
  isSpringAtRest,
  resolveSpring,
  type SpringConfig,
  type SpringState,
  stepSpring,
} from "@/registry/bases/__base__/lib/spring-model"

// Milliseconds.
const FRAME = 1000 / 60
// Only the last of a movement says how fast it goes.
const RECENT = 60
// Pixels a second. Thrown harder, a piece still lands near where it was let go.
const FASTEST = 2500

/**
 * Follows something that moves from here. Each call adds where it is now, and
 * returns how fast it goes, in pixels a second.
 */
export function createSpeedometer(start: Point) {
  let samples = [{ ...start, at: performance.now() }]
  return (point: Point): Point => {
    const at = performance.now()
    // On a slow page the one before may be older, and still says it.
    const first = samples.findLastIndex((sample) => at - sample.at >= RECENT)
    samples = [...samples.slice(Math.max(0, first)), { ...point, at }]
    const [from] = samples
    if (!from) return ZERO
    const x = point.x - from.x
    const y = point.y - from.y
    const seconds = Math.max(
      // A shorter movement took a frame to see.
      Math.max(at - from.at, FRAME) / 1000,
      Math.hypot(x, y) / FASTEST
    )
    return { x: x / seconds, y: y / seconds }
  }
}

/**
 * The page's spring by its name, or null where nothing should move. A piece
 * lands on "soft". What makes room for it moves on "fade", which is quicker.
 */
export function getSpring(element: Element, name: "soft" | "fade") {
  // Test environments can't animate.
  if (isMotionReduced() || !("animate" in element)) return null
  const styles = getComputedStyle(element)
  return resolveSpring(
    styles.getPropertyValue("--motion-spring-" + name),
    styles.getPropertyValue("--motion-scale")
  )
}

/** The quicker one, for content that belongs in its frame: it never goes past its end. */
export function getCalmSpring(element: Element) {
  const spring = getSpring(element, "fade")
  return spring && getCriticalSpring(spring)
}

type Step = { x: SpringState; y: SpringState }

// Milliseconds from one step of a glide to the next: a frame of a fast screen.
const STEP = 1000 / 120
// Ten seconds, for a spring that wouldn't come to rest.
const MAX_STEPS = 1200

/** Every step from here to there, setting off at this speed. */
function getSteps(
  from: Point,
  to: Point,
  velocity: Point,
  spring: SpringConfig
) {
  let x: SpringState = { value: from.x, velocity: velocity.x }
  let y: SpringState = { value: from.y, velocity: velocity.y }
  const steps: Step[] = [{ x, y }]
  while (
    steps.length < MAX_STEPS &&
    !(isSpringAtRest(x, to.x) && isSpringAtRest(y, to.y))
  ) {
    x = stepSpring(x, to.x, spring, STEP / 1000)
    y = stepSpring(y, to.y, spring, STEP / 1000)
    steps.push({ x, y })
  }
  steps.push({
    x: { value: to.x, velocity: 0 },
    y: { value: to.y, velocity: 0 },
  })
  return steps
}

const glides = new WeakMap<
  Element,
  { animation: Animation; steps: readonly Step[] }
>()

/** Where a glide has an element now, and how fast it goes there. */
export function readGlide(element: Element) {
  const { animation, steps } = glides.get(element) ?? {}
  if (animation?.playState !== "running" || !steps) return
  // Below zero until the next frame, where the last one was drawn long ago.
  const at = Math.max(0, Number(animation.currentTime)) / STEP
  const [last, next] = [steps[Math.floor(at)], steps[Math.floor(at) + 1]]
  if (!last || !next) return
  const { x, y } = last
  const share = at % 1
  return {
    point: {
      x: x.value + (next.x.value - x.value) * share,
      y: y.value + (next.y.value - y.value) * share,
    },
    velocity: { x: x.velocity, y: y.velocity },
  }
}

/** Stops a glide. Returns where it was and how fast it went, if it was on. */
export function stopGlide(element: Element) {
  const last = readGlide(element)
  glides.get(element)?.animation.cancel()
  glides.delete(element)
  return last
}

type GlideOptions = {
  from: Point
  to?: Point
  velocity?: Point
  spring?: SpringConfig | null
  /** What each step looks like. An offset, unless the points are a size. */
  draw?: (points: readonly Point[]) => PropertyIndexedKeyframes
}

function toOffsets(points: readonly Point[]) {
  return {
    translate: points.map(
      ({ x, y }) => toHundredths(x) + "px " + toHundredths(y) + "px"
    ),
  }
}

/**
 * Draws an element on its way from one offset to another, where its own
 * `translate` already has it. One that was gliding keeps its speed, unless it
 * is given another. Returns nothing where nothing should move.
 */
export function glide(
  element: HTMLElement,
  {
    from,
    to = ZERO,
    velocity,
    spring = getSpring(element, "soft"),
    draw = toOffsets,
  }: GlideOptions
) {
  const last = stopGlide(element)
  if (!spring) return
  const steps = getSteps(from, to, velocity ?? last?.velocity ?? ZERO, spring)
  const animation = element.animate(
    draw(steps.map(({ x, y }) => ({ x: x.value, y: y.value }))),
    // Safari's clock may stand still for as long as a change takes. Until it
    // gets to the start, this is where the first step holds the element.
    { duration: (steps.length - 1) * STEP, fill: "backwards" }
  )
  // It sets off from the last frame. An animation waits for the next one, so
  // each change of course would hold the element still for a frame.
  const { timeline, defaultView } = element.ownerDocument
  animation.startTime = Math.max(
    Number(timeline.currentTime),
    // A page at rest may have drawn its last frame long ago.
    (defaultView ?? window).performance.now() - 2 * FRAME
  )
  glides.set(element, { animation, steps })
  return animation
}
