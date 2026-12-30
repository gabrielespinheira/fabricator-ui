import * as React from "react"
import { type View } from "react-native"
import {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { useMotion } from "@/registry/native/lib/motion"

// The video is one picture that moves between its page and the corner. The
// place it leaves writes its box here, and the place it arrives in starts from
// that box, so nothing jumps while it plays on.

type Box = { x: number; y: number; width: number; height: number }

type Place = {
  view: React.ComponentRef<typeof View>
  /** Where a drag has pulled it, which its layout doesn't know. */
  getPull: () => { distance: number; scale: number }
}

let place: Place | null = null
let departure: Box | null = null

function measure(view: React.ComponentRef<typeof View>): Box | null {
  let box: Box | null = null
  // Answers at once in the new architecture.
  view.measureInWindow((x, y, width, height) => {
    if (width > 0) box = { x, y, width, height }
  })
  return box
}

/** Call it before the change that moves the video. */
export function markVideoDeparture() {
  departure = null
  const box = place && measure(place.view)
  if (!place || !box) return
  const { distance, scale } = place.getPull()
  departure = {
    x: box.x + (box.width * (1 - scale)) / 2,
    y: box.y + distance + (box.height * (1 - scale)) / 2,
    width: box.width * scale,
    height: box.height * scale,
  }
}

const AT_REST = () => ({ distance: 0, scale: 1 })

/**
 * Carries a view from where the video was to where it is now: give it `ref`
 * and `style`.
 */
export function useVideoArrival(getPull = AT_REST): {
  ref: React.RefObject<React.ComponentRef<typeof View> | null>
  style: ReturnType<typeof useAnimatedStyle>
  flight: SharedValue<number>
} {
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const motion = useMotion("sheet")
  const flight = useSharedValue(0)
  // Not at its new place for a frame before it flies there.
  const [isExpected] = React.useState(() => departure !== null)
  const opacity = useSharedValue(isExpected ? 0 : 1)
  const from = useSharedValue({ x: 0, y: 0, scale: 1 })
  const arrive = React.useEffectEvent(() => {
    const view = ref.current
    if (!view) return
    place = { view, getPull }
    const start = departure
    departure = null
    const end = start && measure(view)
    opacity.set(1)
    if (!start || !end || motion.isOff || motion.isReduced) return
    from.set({
      x: start.x + start.width / 2 - (end.x + end.width / 2),
      y: start.y + start.height / 2 - (end.y + end.height / 2),
      scale: start.width / end.width,
    })
    flight.set(1)
    flight.set(
      withTiming(0, { duration: motion.enterMs, easing: motion.drawerEasing })
    )
  })
  React.useLayoutEffect(() => {
    arrive()
    const view = ref.current
    return () => {
      if (place?.view === view) place = null
    }
  }, [])
  const style = useAnimatedStyle(() => {
    const { x, y, scale } = from.value
    return {
      opacity: opacity.value,
      transform: [
        { translateX: x * flight.value },
        { translateY: y * flight.value },
        { scale: 1 + (scale - 1) * flight.value },
      ],
    }
  })
  return { ref, style, flight }
}
