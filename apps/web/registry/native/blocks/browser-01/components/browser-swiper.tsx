import * as React from "react"
import { useEffectEvent as useLatestCallback } from "@rn-primitives/hooks"
import { cn } from "cn"
import { I18nManager, Pressable, ScrollView, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"
import { ScopedVariables, useUniwind } from "uniwind"

import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getSpaceShades } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-color"
import type { BrowserSpace } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { BrowserIconButton } from "@/registry/native/blocks/browser-01/components/browser-controls"
import { browserIcons } from "@/registry/native/blocks/browser-01/components/browser-icons"
import { useMotionSprings } from "@/registry/native/lib/motion"

// Spaces side by side, a swipe apart. One number says where the window is
// between them, 1.5 being halfway from the second to the third, and everything
// that moves reads it on the UI thread: the tabs, the bar under a phone's page,
// the dots and the colour of the window.

type Swipe = {
  position: SharedValue<number>
  /** Lands on a space, at the speed the finger let go with. */
  land: (index: number, velocity: number) => void
  /** Where it last came to rest. */
  restedAt: number
  frames: string[]
  muted: string
}

const SwipeContext = React.createContext<Swipe | null>(null)

function useSwipe() {
  const swipe = React.use(SwipeContext)
  if (!swipe) throw new Error("Use this inside a BrowserWindow.")
  return swipe
}

/** Holds the colour everything inside is drawn on. */
export function BrowserWindow({ children }: { children: React.ReactNode }) {
  const { goToSpace, space, spaces } = useBrowserContext()
  const { theme } = useUniwind()
  const { springs } = useMotionSprings()
  const mode = theme === "dark" ? "dark" : "light"
  const shades = React.useMemo(
    () => spaces.map(({ color }) => getSpaceShades(color)[mode]),
    [mode, spaces]
  )
  const frames = React.useMemo(() => shades.map(({ frame }) => frame), [shades])
  const index = spaces.findIndex(({ id }) => id === space?.id)
  const shade = shades[index]
  const position = useSharedValue(Math.max(index, 0))
  const [restedAt, setRestedAt] = React.useState(index)
  /** Where it's on its way to, or is. */
  const goal = React.useRef<{ index: number; count: number } | null>(null)

  const moveTo = React.useCallback(
    (to: number, velocity: number, isInstant: boolean) => {
      if (!springs || isInstant) {
        position.set(to)
        setRestedAt(to)
        return
      }
      position.set(
        withSpring(to, { ...springs.settle, velocity }, (isDone) => {
          "worklet"
          if (isDone) scheduleOnRN(setRestedAt, to)
        })
      )
    },
    [position, springs]
  )
  const spaceId = space?.id
  const land = React.useCallback(
    (to: number, velocity: number) => {
      const landed = spaces[to]
      if (!landed) return
      goal.current = { index: to, count: spaces.length }
      moveTo(to, velocity, false)
      if (landed.id !== spaceId) goToSpace(landed.id)
    },
    [goToSpace, moveTo, spaceId, spaces]
  )
  // Going to a space another way swipes to it. One that was removed is gone at
  // once, and so is the way past it.
  const follow = React.useEffectEvent(() => {
    if (index === -1) return
    const last = goal.current
    goal.current = { index, count: spaces.length }
    if (last?.index !== index)
      moveTo(index, 0, !last || last.count > spaces.length)
  })
  React.useLayoutEffect(() => follow(), [index, spaces.length])

  const variables = React.useMemo(
    (): Record<string, string> =>
      shade
        ? {
            "--app-shell-frame": shade.frame,
            "--app-shell-frame-muted": shade.muted,
          }
        : {},
    [shade]
  )
  const muted = shade?.muted ?? "transparent"
  const swipe = React.useMemo(
    () => ({ position, land, restedAt, frames, muted }),
    [frames, land, muted, position, restedAt]
  )
  return (
    <SwipeContext value={swipe}>
      <ScopedVariables variables={variables}>
        <View className="bg-app-shell-frame flex-1">
          <WindowFill />
          {children}
        </View>
      </ScopedVariables>
    </SwipeContext>
  )
}

/** The window's colour, between two spaces while it's between them. */
export function WindowFill() {
  const { frames, position } = useSwipe()
  const style = useAnimatedStyle(() => {
    const [first, ...rest] = frames
    if (!first) return {}
    return {
      backgroundColor: rest.length
        ? interpolateColor(
            position.get(),
            frames.map((_, at) => at),
            frames
          )
        : first,
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute inset-0"
      style={style}
    />
  )
}

/** Quiet text on the window, outside the sidebar, which has it already. */
export function OnWindow({ children }: { children: React.ReactNode }) {
  const { muted } = useSwipe()
  const variables = React.useMemo(
    () => ({ "--muted-foreground": muted }),
    [muted]
  )
  return <ScopedVariables variables={variables}>{children}</ScopedVariables>
}

/** The space on screen has stopped moving: what opens from it can measure it. */
export function useIsAtRest(spaceId: string) {
  const { spaces } = useBrowserContext()
  return spaces[useSwipe().restedAt]?.id === spaceId
}

/** How far a finger goes before it's a swipe. Less than the sidebar's own drag
 * needs, so between two spaces the swipe is the one that starts. */
const SLOP = 6
/** How much of a second a flick is carried on for. */
const CARRY = 0.2
const NEVER = 10_000

/** One page for each space, as wide as this is. */
export function SpaceSwiper({
  className,
  children,
}: {
  className?: string
  children: (space: BrowserSpace) => React.ReactNode
}) {
  const { space, spaces } = useBrowserContext()
  const { land, position } = useSwipe()
  const [width, setWidth] = React.useState(0)
  const start = useSharedValue(0)
  const index = spaces.findIndex(({ id }) => id === space?.id)
  const last = spaces.length - 1
  const direction = I18nManager.isRTL ? 1 : -1
  const release = useLatestCallback(land)
  const gesture = React.useMemo(() => {
    // Past either end there is nothing to swipe to, so the drag is left for
    // whatever is around this: the sidebar closes, or opens.
    const back = index > 0 ? SLOP : NEVER
    const ahead = index < last ? SLOP : NEVER
    return Gesture.Pan()
      .activeOffsetX(direction === -1 ? [-ahead, back] : [-back, ahead])
      .failOffsetY([-12, 12])
      .onStart(() => {
        start.set(position.get())
      })
      .onUpdate(({ translationX }) => {
        if (!width) return
        const to = start.get() + (translationX * direction) / width
        position.set(Math.min(Math.max(to, 0), last))
      })
      .onEnd(({ velocityX }) => {
        const velocity = width ? (velocityX * direction) / width : 0
        const aim = Math.round(position.get() + velocity * CARRY)
        const from = Math.round(start.get())
        const to = Math.min(Math.max(aim, from - 1, 0), from + 1, last)
        scheduleOnRN(release, to, velocity)
      })
  }, [direction, index, last, position, release, start, width])
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * width * direction }],
  }))
  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        className={cn("overflow-hidden", className)}
        onLayout={(event) => {
          // A closed sidebar has no width, and keeps the one it had.
          const next = event.nativeEvent.layout.width
          if (next) setWidth(next)
        }}
      >
        {width ? (
          <Animated.View className="min-h-0 shrink grow flex-row" style={style}>
            {spaces.map((entry) => {
              const isCurrent = entry.id === space?.id
              return (
                <View
                  key={entry.id}
                  aria-label={entry.name}
                  // The ones beside it are for the eye until they're here.
                  pointerEvents={isCurrent ? "auto" : "none"}
                  accessibilityElementsHidden={!isCurrent}
                  importantForAccessibility={
                    isCurrent ? "auto" : "no-hide-descendants"
                  }
                  className="min-h-0 shrink-0"
                  style={{ width }}
                >
                  {children(entry)}
                </View>
              )
            })}
          </Animated.View>
        ) : null}
      </View>
    </GestureDetector>
  )
}

/** The spaces by colour, and with `onAdd` a way to a new one. */
export function SpaceDots({ onAdd }: { onAdd?: () => void }) {
  const { goToSpace, space, spaces } = useBrowserContext()
  return (
    <View className="min-w-0 shrink flex-row items-center">
      <ScrollView
        horizontal
        accessibilityLabel="Spaces"
        showsHorizontalScrollIndicator={false}
        className="min-w-0 grow-0"
        contentContainerClassName="items-center"
      >
        {spaces.map((entry, index) => (
          <Pressable
            key={entry.id}
            role="button"
            accessibilityLabel={entry.name}
            accessibilityState={{ selected: entry.id === space?.id }}
            className="h-11 min-w-9 items-center justify-center px-1.5"
            onPress={() => goToSpace(entry.id)}
          >
            <SpaceDot color={entry.color} index={index} />
          </Pressable>
        ))}
      </ScrollView>
      {onAdd ? (
        <BrowserIconButton isQuiet label="New space" onPress={onAdd}>
          {browserIcons.add}
        </BrowserIconButton>
      ) : null}
    </View>
  )
}

/** Longer the nearer the window is to its space. */
function SpaceDot({ color, index }: { color: string; index: number }) {
  const { position } = useSwipe()
  const style = useAnimatedStyle(() => {
    const nearness = Math.max(1 - Math.abs(position.get() - index), 0)
    return { width: 8 + 12 * nearness, opacity: 0.55 + 0.45 * nearness }
  })
  return (
    <Animated.View
      className="h-2 rounded-full"
      style={[{ backgroundColor: color }, style]}
    />
  )
}
