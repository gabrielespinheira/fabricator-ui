import * as React from "react"
import { cn } from "cn"
import {
  Pressable,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native"
import { useCSSVariable } from "uniwind"

import { useFeedback } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Scroll } from "@/registry/native/ui/scroll-area"
import { Text } from "@/registry/native/ui/text"
import { Toggle } from "@/registry/native/ui/toggle"

// The look bar's controls: the website's (components/fabricator/look/
// look-choices.tsx), sized for a finger. A few options show at once, as tiles
// or a segmented control. More than fit on a line share a strip that scrolls.

/** A setting's name, its value when the control doesn't spell it out, then the control. */
export function LookField({
  label,
  value,
  children,
}: {
  label: string
  value?: string
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-8)">
      <View className="flex-row items-center justify-between gap-(--density-8)">
        <Text variant="sm" tone="muted">
          {label}
        </Text>
        {value ? <Text variant="sm">{value}</Text> : null}
      </View>
      {children}
    </View>
  )
}

/** A setting whose control fits beside its name. */
export function LookRow({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <View className="min-h-(--density-36) flex-row items-center justify-between gap-(--density-12)">
      <Text variant="sm" tone="muted">
        {label}
      </Text>
      {children}
    </View>
  )
}

/** Previews that show the result; the chosen one rises like the active tab. */
export function LookTiles<Value extends string>({
  label,
  options,
  value,
  onChange,
  preview,
}: {
  label: string
  options: readonly { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
  preview: (value: Value, isSelected: boolean) => React.ReactNode
}) {
  return (
    <LookField label={label}>
      <View
        className="flex-row gap-(--density-6)"
        role="group"
        accessibilityLabel={label}
      >
        {options.map((option) => {
          const isSelected = option.value === value
          return (
            <Toggle
              key={option.value}
              accessibilityLabel={`${label}: ${option.label}`}
              pressed={isSelected}
              paintsOwnFill={false}
              onPressedChange={() => onChange(option.value)}
              className="h-auto min-w-0 flex-1 flex-col gap-(--density-6) px-0"
            >
              <View
                className={cn(
                  "corner-curve h-(--density-48) items-center justify-center self-stretch rounded-(--radius-control)",
                  isSelected
                    ? "bg-surface-4 shadow-surface-4 dark:bg-foreground/14"
                    : "bg-foreground/5"
                )}
              >
                {preview(option.value, isSelected)}
              </View>
              <Text
                variant="xs"
                tone={isSelected ? "default" : "muted"}
                lines={1}
                adjustsFontSizeToFit
              >
                {option.label}
              </Text>
            </Toggle>
          )
        })}
      </View>
    </LookField>
  )
}

const STRIP_CELL = 44
// A 32pt swatch sits this far inside its cell.
const SWATCH_MARGIN = 6

function getCellsInView(offset: number, width: number): Reach {
  return {
    from: Math.floor(offset / STRIP_CELL) - 1,
    to: Math.ceil((offset + width) / STRIP_CELL),
  }
}

type Reach = { from: number; to: number }

/**
 * One line of 44pt cells, out to the bar's edges. The chosen one stays in view.
 * A function as children learns which cells have been in or near view, for
 * drawings too heavy to mount all at once.
 */
export function LookStrip({
  label,
  count,
  selectedIndex,
  hasFill = false,
  children,
}: {
  label: string
  count: number
  selectedIndex: number
  /** The chosen cell is filled edge to edge, rather than ringed inside. */
  hasFill?: boolean
  children:
    | React.ReactNode
    | ((isReached: (index: number) => boolean) => React.ReactNode)
}) {
  const window = useWindowDimensions()
  const scroll = React.useRef<ScrollViewInstance>(null)
  const viewport = React.useRef(0)
  const offset = React.useRef(0)
  // The panel's padding, so what's drawn in the first cell meets the label.
  const padding = parseNumber(useCSSVariable("--density-12"), 12)
  const inset = hasFill ? padding : padding - SWATCH_MARGIN

  /** Where the strip scrolls to, for the chosen cell to sit in the middle. */
  const getCentred = React.useCallback(
    (width: number) => {
      const end = count * STRIP_CELL + 2 * inset - width
      const start = inset + selectedIndex * STRIP_CELL
      return Math.max(0, Math.min(end, start + (STRIP_CELL - width) / 2))
    },
    [count, inset, selectedIndex]
  )
  const [reach, setReach] = React.useState<Reach>(() =>
    getCellsInView(getCentred(window.width), window.width)
  )

  const reveal = React.useCallback(
    (animated: boolean) => {
      const start = inset + selectedIndex * STRIP_CELL
      const isClear =
        start >= offset.current + STRIP_CELL / 2 &&
        start + STRIP_CELL <= offset.current + viewport.current - STRIP_CELL / 2
      if (selectedIndex < 0 || !viewport.current || isClear) return
      scroll.current?.scrollTo({ x: getCentred(viewport.current), animated })
    },
    [getCentred, inset, selectedIndex]
  )
  React.useEffect(() => reveal(true), [reveal])

  return (
    <Scroll
      ref={scroll}
      fade
      horizontal
      scrollbar={false}
      role="group"
      accessibilityLabel={label}
      // The fade paints in this colour, the bar's own.
      className={cn(
        "-mx-(--density-12) bg-surface-3",
        !hasFill && "-my-(--density-4)"
      )}
      contentContainerStyle={{ paddingHorizontal: inset }}
      onLayout={(event) => {
        viewport.current = event.nativeEvent.layout.width
        reveal(false)
      }}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.x
        const seen = getCellsInView(offset.current, viewport.current)
        if (seen.from >= reach.from && seen.to <= reach.to) return
        // A few ahead, so a drag doesn't render at every cell.
        setReach({
          from: Math.min(reach.from, seen.from - 4),
          to: Math.max(reach.to, seen.to + 4),
        })
      }}
    >
      {typeof children === "function"
        ? children((index) => index >= reach.from && index <= reach.to)
        : children}
    </Scroll>
  )
}

/** A strip's cell: a plain press target, as dozens mount with the panel. */
export function LookCell({
  label,
  isSelected,
  onPress,
  className,
  children,
}: {
  label: string
  isSelected: boolean
  onPress: () => void
  className?: string
  children?: React.ReactNode
}) {
  const feedback = useFeedback()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={() => {
        feedback("latch")
        onPress()
      }}
      className={cn(
        "corner-curve size-11 items-center justify-center rounded-(--radius-control) active:opacity-70",
        className
      )}
    >
      {children}
    </Pressable>
  )
}

/** A colour in a strip, ringed while it is chosen. */
export function LookSwatch({
  color,
  shape,
  children,
  ...props
}: Omit<React.ComponentProps<typeof LookCell>, "className"> & {
  color?: string
  shape: "circle" | "square"
}) {
  const isCircle = shape === "circle"
  return (
    <LookCell {...props}>
      {props.isSelected ? (
        <View
          className={cn(
            "absolute inset-0.5 border-2 border-foreground",
            isCircle
              ? "rounded-full"
              : "corner-curve rounded-(--radius-control)"
          )}
        />
      ) : null}
      {/* The hairline keeps an edge on a pale colour over a pale bar. */}
      <View
        className={cn(
          "size-8 items-center justify-center overflow-hidden border border-foreground/12",
          isCircle ? "rounded-full" : "corner-curve rounded-(--radius-inner)"
        )}
        style={{ backgroundColor: color }}
      >
        {children}
      </View>
    </LookCell>
  )
}
