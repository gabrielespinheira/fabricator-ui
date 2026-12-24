import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { LinearGradient } from "expo-linear-gradient"
import { ScrollView, View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollOffset,
  useSharedValue,
} from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  getEdgeFade,
  getFadeOpacity,
  getIndicatorStyle,
  pickFadeColor,
} from "@/registry/native/lib/scroll-fade-model"
import { useSurfaceColor } from "@/registry/native/lib/surface-color"
import { renderTextChildren } from "@/registry/native/ui/text"

// Native scrolling, with the edges faded where there is more to scroll. Touch
// keeps the platform's own scroll indicators, so `ScrollBar` draws nothing: it's
// here so the website's markup works, and a horizontal one sets the axis.

const fadeColorVariants = cva("cn-scroll-area-fade-color")

function ScrollBar(_props: {
  className?: string
  orientation?: "vertical" | "horizontal"
}) {
  return null
}

function EdgeFade({
  edge,
  isHorizontal,
  color,
  offset,
  viewport,
  content,
  reveal,
}: {
  edge: "start" | "end"
  isHorizontal: boolean
  color: string
  offset: SharedValue<number>
  viewport: SharedValue<number>
  content: SharedValue<number>
  reveal: number
}) {
  const style = useAnimatedStyle(() => {
    const limit = Math.max(0, content.get() - viewport.get())
    const position = Math.min(limit, Math.max(0, offset.get()))
    const distance = edge === "start" ? position : limit - position
    return { opacity: getFadeOpacity(distance, reveal) }
  })
  const towards = isHorizontal ? { x: 1, y: 0 } : { x: 0, y: 1 }
  return (
    <Animated.View
      pointerEvents="none"
      data-horizontal={isHorizontal}
      data-edge={edge}
      className="cn-scroll-area-fade absolute"
      style={style}
    >
      <LinearGradient
        {...getEdgeFade({ color, edge })}
        start={{ x: 0, y: 0 }}
        end={towards}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

function ScrollArea(
  props: React.ComponentProps<typeof ScrollView> & {
    fadeColor?: string
  }
) {
  return <Scroll {...props} fade />
}

function Scroll({
  ref,
  fade = false,
  smooth = false,
  page = false,
  scrollbar = true,
  className,
  children,
  horizontal,
  fadeColor,
  onLayout,
  onContentSizeChange,
  ...props
}: React.ComponentProps<typeof ScrollView> & {
  /** Scroll along the inline axis. */
  horizontal?: boolean
  /** Use the available screen height. */
  page?: boolean
  /** Native momentum handles touch even when wheel easing is requested. */
  smooth?: boolean
  /** Native paints both fade choices with a surface gradient. */
  fade?: boolean | "blur"
  /** Show the platform scroll indicator. */
  scrollbar?: boolean
  /** What's behind the area: the fade paints over the content in this colour. Defaults to the surface it sits on (a Card's), then the page. */
  fadeColor?: string
}) {
  const parts = React.Children.toArray(children)
  const isScrollBar = (part: React.ReactNode) =>
    React.isValidElement(part) && part.type === ScrollBar
  const hasHorizontalBar = parts.some(
    (part) =>
      isScrollBar(part) &&
      React.isValidElement<{ orientation?: string }>(part) &&
      part.props.orientation === "horizontal"
  )
  const isHorizontal = Boolean(horizontal ?? hasHorizontalBar)

  const { color: themeColor } = useResolveClassNames(fadeColorVariants())
  const { backgroundColor } = useResolveClassNames(className ?? "")
  const surface = useSurfaceColor()
  const color = pickFadeColor({
    explicit: fadeColor,
    surface: typeof backgroundColor === "string" ? backgroundColor : surface,
    theme: themeColor,
  })
  const fadeReveal = parseNumber(useCSSVariable("--density-24"), 24)

  // Observe the native offset directly so onScroll remains available and
  // toggling a fade never needs a synchronous read from the UI thread.
  const scrollRef = useAnimatedRef<ScrollView>()
  React.useImperativeHandle(ref, () => scrollRef.current!, [scrollRef])
  const offset = useScrollOffset(scrollRef)
  const viewport = useSharedValue(0)
  const content = useSharedValue(0)

  return (
    <View
      data-slot="scroll-area"
      className={cn(
        "cn-scroll-area relative overflow-hidden",
        page && "flex-1",
        className
      )}
    >
      <Animated.ScrollView
        data-slot="scroll-area-viewport"
        horizontal={isHorizontal}
        scrollEventThrottle={16}
        nestedScrollEnabled
        indicatorStyle={getIndicatorStyle(color)}
        showsVerticalScrollIndicator={scrollbar}
        showsHorizontalScrollIndicator={scrollbar}
        decelerationRate={smooth ? "normal" : undefined}
        ref={scrollRef}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout
          viewport.set(isHorizontal ? width : height)
          onLayout?.(event)
        }}
        onContentSizeChange={(width, height) => {
          content.set(isHorizontal ? width : height)
          onContentSizeChange?.(width, height)
        }}
        // A height of 100% of nothing lets a sideways area run away down the page.
        className={cn(
          "cn-scroll-area-viewport",
          isHorizontal ? "w-full" : "size-full"
        )}
        {...props}
      >
        {renderTextChildren(parts.filter((part) => !isScrollBar(part)))}
      </Animated.ScrollView>
      {fade &&
        (["start", "end"] as const).map((edge) => (
          <EdgeFade
            key={edge}
            edge={edge}
            isHorizontal={isHorizontal}
            color={color}
            offset={offset}
            viewport={viewport}
            content={content}
            reveal={fadeReveal}
          />
        ))}
    </View>
  )
}

export { Scroll, ScrollArea, ScrollBar }
