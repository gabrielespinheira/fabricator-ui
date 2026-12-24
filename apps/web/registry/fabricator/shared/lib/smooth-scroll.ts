import {
  isMotionReduced,
  subscribeToMotionPolicy,
} from "@/registry/bases/__base__/lib/motion-policy"
import {
  getScrollDuration,
  getScrollTarget,
  stepScroll,
} from "@/registry/bases/__base__/lib/scroll-model"

// Leave native controls, nested scrollers and overscroll containment alone.
// The browser will chain at their boundaries if the nested region allows it.
function ownsWheel(event: WheelEvent, viewport: Element, horizontal: boolean) {
  for (const node of event.composedPath()) {
    if (node === viewport) break
    if (!(node instanceof HTMLElement)) continue
    if (
      node.matches(
        "input, select, textarea, [contenteditable], [data-scroll-native]"
      )
    )
      return false
    const overflow = horizontal
      ? node.scrollWidth > node.clientWidth
      : node.scrollHeight > node.clientHeight
    if (!overflow) continue
    const style = getComputedStyle(node)
    if (/^(auto|scroll)$/.test(horizontal ? style.overflowX : style.overflowY))
      return false
  }
  return true
}

// Only the opted-in surface gets a blocking listener. No ticker at rest,
// transforms, synthetic scroll events or per-frame React updates.
export function attachSmoothScroll(
  surface: HTMLElement,
  page: boolean,
  horizontal: boolean
) {
  const viewport = page
    ? (surface.ownerDocument.scrollingElement ??
      surface.ownerDocument.documentElement)
    : surface
  const controller = new AbortController()
  const { signal } = controller
  let frame = 0
  let time = 0
  let duration = 0
  let direction = 1
  let position = 0
  let target = 0
  const read = () =>
    horizontal ? viewport.scrollLeft * direction : viewport.scrollTop
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function tick(now: number) {
    frame = 0
    // Native scrolling, focus, history, scroll anchoring or a programmatic
    // jump can take over between frames. Allow device-pixel rounding.
    if (Math.abs(read() - position) > 1) return
    position = stepScroll(position, target, Math.max(0, now - time), duration)
    time = now
    viewport.scrollTo({
      ...(horizontal ? { left: position * direction } : { top: position }),
      behavior: "instant",
    })
    if (position !== target) frame = requestAnimationFrame(tick)
  }

  function wheel(event: WheelEvent) {
    if (
      event.defaultPrevented ||
      !event.cancelable ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      isMotionReduced()
    ) {
      stop()
      return
    }
    const mode = event.deltaMode
    const delta = horizontal ? event.deltaX : event.deltaY
    if (
      !delta ||
      Math.abs(delta) < Math.abs(horizontal ? event.deltaY : event.deltaX) ||
      !ownsWheel(event, viewport, horizontal)
    )
      return stop()
    const style = getComputedStyle(viewport)
    if (
      style.scrollSnapType !== "none" ||
      (page && /hidden|clip/.test(style.overflowY))
    )
      return stop()
    const motion = page ? getComputedStyle(surface) : style
    duration = getScrollDuration(
      motion.getPropertyValue("--motion-move"),
      motion.getPropertyValue("--motion-scale")
    )
    if (!(duration > 0)) return stop()

    direction = horizontal && style.direction === "rtl" ? -1 : 1
    const current = read()
    const size = horizontal ? viewport.clientWidth : viewport.clientHeight
    const limit =
      (horizontal ? viewport.scrollWidth : viewport.scrollHeight) - size
    const unit =
      mode === 2
        ? size
        : mode === 1
          ? parseFloat(style.lineHeight) || parseFloat(style.fontSize)
          : 1
    const distance = delta * unit * direction
    if (limit <= 0 || (distance < 0 ? current <= 0 : current >= limit))
      return stop()
    if (!frame || Math.abs(current - position) > 1) {
      position = target = current
      time = performance.now()
    }
    target = getScrollTarget(position, target, distance, limit)
    event.preventDefault()
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function syncMotion() {
    stop()
    if (isMotionReduced()) surface.removeEventListener("wheel", wheel)
    else surface.addEventListener("wheel", wheel, { passive: false, signal })
  }
  syncMotion()
  for (const event of ["pointerdown", "touchstart", "keydown", "focusin"]) {
    surface.addEventListener(event, stop, {
      passive: true,
      capture: true,
      signal,
    })
  }
  const unsubscribe = subscribeToMotionPolicy(syncMotion)
  return () => {
    stop()
    unsubscribe()
    controller.abort()
  }
}
