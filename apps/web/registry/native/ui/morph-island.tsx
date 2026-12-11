import * as React from "react"
import { cn } from "cn"
import { View, type LayoutChangeEvent } from "react-native"
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  getIslandFrame,
  getIslandHeightSpring,
  isIslandGrowing,
  MORPH_ISLAND_SPRINGS,
  PRESS_KICK,
  PRESS_SCALE,
  SPEED_REFERENCE_STIFFNESS,
  type IslandSize,
} from "@/registry/fabricator/shared/lib/morph-island-model"
import {
  isSpringAtRest,
  retimeSpring,
  stepSpring,
  type SpringConfig,
  type SpringState,
} from "@/registry/fabricator/shared/lib/spring-model"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

// Morph Island: one pill that morphs between live activities: a timer, an
// upload, a call. Every state stays mounted; the island takes the size of
// the current one on springs (morph-island-model), stepped on the UI thread,
// so a change lands sideways first, drops into place and keeps its volume,
// while the contents cross-fade. React Native can't blur a view, so the
// website's blur is left out of the fade. A change or a touch gives it a
// small squash. Screen readers only reach the state that shows.

type Motion = {
  width: SpringState
  height: SpringState
  press: SpringState
  target: IslandSize
  pressTarget: number
  springs: { width: SpringConfig; height: SpringConfig; press: SpringConfig }
  isAtRest: boolean
}

/** How far each side a state's box reaches, so it measures at its own size. */
const ROOM = 2000

const MorphIslandContext = React.createContext<{
  value: string
  onSize: (value: string, size: IslandSize) => void
}>({ value: "", onSize: () => undefined })

function createMotion(size: IslandSize): Motion {
  return {
    width: { value: size.width, velocity: 0 },
    height: { value: size.height, velocity: 0 },
    press: { value: 1, velocity: 0 },
    target: size,
    pressTarget: 1,
    springs: {
      width: MORPH_ISLAND_SPRINGS.width,
      height: MORPH_ISLAND_SPRINGS.height,
      press: MORPH_ISLAND_SPRINGS.press,
    },
    isAtRest: true,
  }
}

function MorphIsland({
  value,
  className,
  children,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /** Which MorphIslandContent shows. */
  value: string
}) {
  const { springs } = useMotionSprings()
  // The island plays its springs as much faster or slower as the page's
  // settle spring, so a speed and the motion scale retime it too; null jumps
  // (motion off, Reduce Motion).
  const timeScale = springs
    ? Math.sqrt(SPEED_REFERENCE_STIFFNESS / springs.settle.stiffness)
    : null
  const maxRadius = parseNumber(useCSSVariable("--radius"), 10) * 3.2
  const sizes = React.useRef(new Map<string, IslandSize>())
  const motion = useSharedValue<Motion | null>(null)
  const latest = React.useRef({ value, timeScale })
  React.useEffect(() => {
    latest.current = { value, timeScale }
  })

  const clockRef = React.useRef<ReturnType<typeof useFrameCallback> | null>(
    null
  )
  const stopClock = React.useCallback(() => {
    if (motion.get()?.isAtRest) clockRef.current?.setActive(false)
  }, [motion])
  const clock = useFrameCallback((frame) => {
    const current = motion.get()
    if (!current || current.isAtRest) return
    const elapsed = (frame.timeSincePreviousFrame ?? 16) / 1000
    const width = stepSpring(
      current.width,
      current.target.width,
      current.springs.width,
      elapsed
    )
    const height = stepSpring(
      current.height,
      current.target.height,
      current.springs.height,
      elapsed
    )
    const press = stepSpring(
      current.press,
      current.pressTarget,
      current.springs.press,
      elapsed
    )
    const isAtRest =
      isSpringAtRest(width, current.target.width) &&
      isSpringAtRest(height, current.target.height) &&
      isSpringAtRest(press, current.pressTarget)
    motion.set(
      isAtRest
        ? {
            ...current,
            width: { value: current.target.width, velocity: 0 },
            height: { value: current.target.height, velocity: 0 },
            press: { value: current.pressTarget, velocity: 0 },
            isAtRest: true,
          }
        : { ...current, width, height, press }
    )
    if (isAtRest) runOnJS(stopClock)()
  }, false)

  React.useLayoutEffect(() => {
    clockRef.current = clock
    return () => {
      clock.setActive(false)
      clockRef.current = null
    }
  }, [clock])

  // Takes the current state's size: at once the first time, on the springs
  // after that.
  const morphTo = React.useCallback(
    (isNewState: boolean) => {
      const target = sizes.current.get(latest.current.value)
      if (!target) return
      const scale = latest.current.timeScale
      const current = motion.get()
      if (!current || scale === null) {
        motion.set(createMotion(target))
        clockRef.current?.setActive(false)
        return
      }
      const isSameSize =
        target.width === current.target.width &&
        target.height === current.target.height
      if (isSameSize && !isNewState) return
      const isGrowing = isIslandGrowing(current.target, target)
      const kick = isSameSize
        ? PRESS_KICK.same
        : isGrowing
          ? PRESS_KICK.grow
          : PRESS_KICK.shrink
      motion.set({
        ...current,
        press: {
          value: current.press.value,
          velocity: current.press.velocity + (isNewState ? kick : 0),
        },
        target,
        springs: {
          width: retimeSpring(MORPH_ISLAND_SPRINGS.width, scale),
          height: retimeSpring(getIslandHeightSpring(isGrowing), scale),
          press: retimeSpring(MORPH_ISLAND_SPRINGS.press, scale),
        },
        isAtRest: false,
      })
      clockRef.current?.setActive(true)
    },
    [motion]
  )

  const onSize = React.useCallback(
    (state: string, size: IslandSize) => {
      sizes.current.set(state, size)
      // A state's content can change size while it shows (a longer name, a
      // count that grows): the island follows.
      if (state === latest.current.value) morphTo(false)
    },
    [morphTo]
  )

  const isFirst = React.useRef(true)
  React.useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    morphTo(true)
  }, [morphTo, value])

  const islandStyle = useAnimatedStyle(() => {
    const current = motion.get()
    if (!current) return { opacity: 0 }
    const box = getIslandFrame(
      {
        width: current.width.value,
        height: current.height.value,
        heightVelocity: current.height.velocity,
      },
      maxRadius
    )
    return {
      opacity: 1,
      width: box.width,
      height: box.height,
      borderRadius: box.radius,
      transform: [{ scale: Math.round(current.press.value * 1000) / 1000 }],
    }
  })

  const press = (isDown: boolean) => {
    const current = motion.get()
    if (!current || latest.current.timeScale === null) return
    motion.set({
      ...current,
      pressTarget: isDown ? PRESS_SCALE : 1,
      isAtRest: false,
    })
    clockRef.current?.setActive(true)
  }

  const context = React.useMemo(() => ({ value, onSize }), [onSize, value])

  return (
    <MorphIslandContext.Provider value={context}>
      <Animated.View
        data-slot="morph-island"
        data-value={value}
        accessibilityLiveRegion="polite"
        className={cn(
          "cn-morph-island relative shrink-0 overflow-hidden",
          className
        )}
        style={islandStyle}
        onTouchStart={(event) => {
          onTouchStart?.(event)
          press(true)
        }}
        onTouchEnd={(event) => {
          onTouchEnd?.(event)
          press(false)
        }}
        onTouchCancel={(event) => {
          onTouchCancel?.(event)
          press(false)
        }}
        {...props}
      >
        <View
          pointerEvents="none"
          className="cn-morph-island-tint absolute inset-0"
        />
        {children}
      </Animated.View>
    </MorphIslandContext.Provider>
  )
}

/** One state of the island, shown while the island's `value` is its own. */
function MorphIslandContent({
  value,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  value: string
}) {
  const island = React.useContext(MorphIslandContext)
  const isActive = island.value === value
  const popup = useMotion("popup")
  const toast = useMotion("toast")
  const reveal = useMotion("reveal")
  const feedback = useMotion("feedback")
  // Leaving, a state fades and shrinks to 90% on the popup's exit timing.
  // Arriving, a beat later, it fades in on the toast's entrance time and
  // grows back on the reveal timing, so it settles while the island lands.
  // Reduce Motion keeps the fades only.
  const shown = useSharedValue(isActive ? 1 : 0)
  const grown = useSharedValue(isActive ? 1 : 0)
  React.useEffect(() => {
    if (!isActive) {
      const leave = { duration: popup.exitMs, easing: popup.exitEasing }
      shown.set(withTiming(0, leave))
      grown.set(withTiming(0, leave))
      return
    }
    shown.set(
      withDelay(
        feedback.exitMs,
        withTiming(1, { duration: toast.enterMs, easing: toast.enterEasing })
      )
    )
    grown.set(
      withDelay(
        feedback.exitMs,
        withTiming(1, { duration: reveal.enterMs, easing: reveal.enterEasing })
      )
    )
  }, [feedback, grown, isActive, popup, reveal, shown, toast])
  const shrink = popup.isReduced ? 0 : 0.1
  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ scale: 1 - shrink + shrink * grown.value }],
  }))
  const { onSize } = island
  return (
    <View
      pointerEvents="box-none"
      className="absolute items-center justify-center"
      style={{ top: -ROOM, bottom: -ROOM, left: -ROOM, right: -ROOM }}
    >
      <Animated.View
        data-slot="morph-island-content"
        data-value={value}
        data-active={isActive}
        pointerEvents={isActive ? "box-none" : "none"}
        importantForAccessibility={isActive ? "auto" : "no-hide-descendants"}
        accessibilityElementsHidden={!isActive}
        className={cn(
          "cn-morph-island-content flex-row items-center",
          className
        )}
        style={style}
        onLayout={(event: LayoutChangeEvent) => {
          const { width, height } = event.nativeEvent.layout
          onSize(value, { width, height })
        }}
        {...props}
      >
        <TextStyle className="cn-morph-island-content-text">
          {renderTextChildren(children)}
        </TextStyle>
      </Animated.View>
    </View>
  )
}

export { MorphIsland, MorphIslandContent }
