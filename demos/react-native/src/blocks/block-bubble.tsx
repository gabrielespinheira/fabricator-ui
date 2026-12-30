// The way out of a block. A block brings its own header, sidebar and bottom
// bar, so a fixed control would sit on one of them: the bubble floats, and a
// drag moves it off whatever it covers. It snaps to the nearer side, keeps that
// side and its height through a rotation, and rests at half opacity.
import * as React from "react"
import {
  ChevronLeftIcon,
  LayoutTemplateIcon,
  MoonIcon,
  PaletteIcon,
  RotateCcwIcon,
  SunIcon,
} from "@fabricator-ui/icons-react-native"
import { useWindowDimensions, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { MenuSheet } from "@/registry/native/lib/menu-sheet"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { TextStyle } from "@/registry/native/ui/text"

import { useTheme, useThemeSettings } from "../theme"
import {
  type BubbleSpot,
  getBubbleFrame,
  getBubbleSpot,
  placeBubble,
} from "./bubble-model"

/** Its size until it's measured: the density setting scales it. */
const BUBBLE_SIZE = 48
const IDLE_OPACITY = 0.5

/** Starts on the trailing side, above where a bottom bar sits. */
const START_SPOT: BubbleSpot = { side: "right", ratio: 0.78 }

export function BlockBubble({
  title,
  onBack,
  onRestart,
  suggestedTheme,
}: {
  title: string
  onBack: () => void
  onRestart: () => void
  /** Draws the block in its own theme or in yours. Left out without one. */
  suggestedTheme?: { isOn: boolean; onChange: (isOn: boolean) => void }
}) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { isDark } = useTheme()
  const { setThemeChoice } = useThemeSettings()
  const { springs } = useMotionSprings()
  const feedback = useMotion("feedback")
  const [isMenuOpen, setIsMenuOpen] = React.useState(false)
  const [size, setSize] = React.useState(BUBBLE_SIZE)

  const frame = React.useMemo(
    () => getBubbleFrame({ width, height, insets, size }),
    [width, height, insets, size]
  )
  const spot = React.useRef(START_SPOT)
  const start = placeBubble(frame, spot.current)
  const x = useSharedValue(start.x)
  const y = useSharedValue(start.y)
  const origin = useSharedValue({ x: 0, y: 0 })
  const isDragging = useSharedValue(false)

  // A rotation or a resized window: the same side, at the same height.
  React.useEffect(() => {
    const next = placeBubble(frame, spot.current)
    x.set(next.x)
    y.set(next.y)
  }, [frame, x, y])

  const settle = springs ? { ...springs.settle, mass: 1 } : null
  const land = React.useCallback(
    (endX: number, endY: number) => {
      spot.current = getBubbleSpot(frame, { x: endX, y: endY })
      const next = placeBubble(frame, spot.current)
      x.set(settle ? withSpring(next.x, settle) : next.x)
      y.set(settle ? withSpring(next.y, settle) : next.y)
    },
    [frame, settle, x, y]
  )
  const openMenu = React.useCallback(() => setIsMenuOpen(true), [])

  const gesture = React.useMemo(() => {
    const pan = Gesture.Pan()
      .minDistance(4)
      .onStart(() => {
        origin.set({ x: x.get(), y: y.get() })
        isDragging.set(true)
      })
      .onUpdate((event) => {
        x.set(origin.get().x + event.translationX)
        y.set(origin.get().y + event.translationY)
      })
      .onEnd(() => {
        isDragging.set(false)
        runOnJS(land)(x.get(), y.get())
      })
    const tap = Gesture.Tap().onEnd(() => {
      runOnJS(openMenu)()
    })
    return Gesture.Exclusive(pan, tap)
  }, [isDragging, land, openMenu, origin, x, y])

  const fadeMs = feedback.isOff ? 0 : feedback.enterMs
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(isDragging.get() ? 1 : IDLE_OPACITY, {
      duration: fadeMs,
    }),
    // Placed by position, not a transform, so VoiceOver's frame follows it.
    left: x.get(),
    top: y.get(),
  }))

  return (
    <>
      <GestureDetector gesture={gesture}>
        <Animated.View
          role="button"
          accessible
          accessibilityLabel="Block menu"
          accessibilityHint="Back to Blocks, the theme, or start the block over"
          accessibilityActions={[{ name: "activate" }]}
          onAccessibilityAction={openMenu}
          style={[{ position: "absolute" }, style]}
          onLayout={({ nativeEvent }) => setSize(nativeEvent.layout.width)}
          className="size-(--density-48) items-center justify-center rounded-full bg-surface-6 shadow-surface-6"
        >
          <View pointerEvents="none">
            <TextStyle className="text-foreground">
              <LayoutTemplateIcon />
            </TextStyle>
          </View>
        </Animated.View>
      </GestureDetector>
      <MenuSheet
        open={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        label={`${title} menu`}
      >
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem onPress={onBack}>
            <ChevronLeftIcon />
            Back to Blocks
          </DropdownMenuItem>
          <DropdownMenuItem
            onPress={() => setThemeChoice(isDark ? "light" : "dark")}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
            {isDark ? "Light theme" : "Dark theme"}
          </DropdownMenuItem>
          {suggestedTheme ? (
            <DropdownMenuCheckboxItem
              checked={suggestedTheme.isOn}
              onCheckedChange={suggestedTheme.onChange}
            >
              <PaletteIcon />
              Suggested theme
            </DropdownMenuCheckboxItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onPress={onRestart}>
          <RotateCcwIcon />
          Restart block
        </DropdownMenuItem>
      </MenuSheet>
    </>
  )
}
