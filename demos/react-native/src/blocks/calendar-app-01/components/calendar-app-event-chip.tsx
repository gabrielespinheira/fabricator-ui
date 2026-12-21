// The week's events in this app's colours: your answer is the chip's fill,
// solid when you go, hatched for a maybe, outlined until you answer, and
// struck with a faint wash when you decline. The selected chip keeps the
// calendar's solid fill in all four. A phone's month draws each event as a
// bar, since its days have no room for words.
import * as React from "react"
import { cn } from "cn"
import { type LayoutChangeEvent, View, type ViewStyle } from "react-native"
import Svg, { Defs, Line, Pattern, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  CALENDAR_APP_CALENDARS,
  CALENDAR_APP_COLLEAGUES,
  type CalendarAppEventData,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import {
  type CalendarAppResponses,
  getChipResponse,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import {
  type EventCalendarHourCycle,
  formatEventTime,
  getEventTimes,
  resolveEventColor,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { withAlpha } from "@/registry/native/lib/event-calendar-native-model"
import { type EventCalendarRenderEventProps } from "@/registry/native/ui/event-calendar"
import {
  ChipPaletteContext,
  EventCalendarEvent,
  getChipColorStyle,
} from "@/registry/native/ui/event-calendar-event"
import { Text } from "@/registry/native/ui/text"

type CalendarAppChipState = {
  /** The event open in the panel: drawn as the calendar draws its own. */
  selectedId: string | undefined
  responses: CalendarAppResponses
  /** A phone's month has no room for words: each event is a bar. */
  isBars: boolean
  locale: string
  timeZone: string | undefined
  hourCycle: EventCalendarHourCycle
}

const CalendarAppChipContext = React.createContext<CalendarAppChipState>({
  selectedId: undefined,
  responses: {},
  isBars: false,
  locale: "en-US",
  timeZone: undefined,
  hourCycle: "h12",
})

/** The page's colour behind an outlined chip, read once for every chip. */
const ChipSurfaceContext = React.createContext<string | undefined>(undefined)

export function CalendarAppChipProvider({
  children,
  ...state
}: CalendarAppChipState & { children: React.ReactNode }) {
  const { selectedId, responses, isBars, locale, timeZone, hourCycle } = state
  // A new value redraws every chip.
  const value = React.useMemo(
    () => ({ selectedId, responses, isBars, locale, timeZone, hourCycle }),
    [hourCycle, isBars, locale, responses, selectedId, timeZone]
  )
  // The flat calendar's surface is the page's, as on the website.
  const { backgroundColor } = useResolveClassNames("bg-background")
  return (
    <ChipSurfaceContext
      value={typeof backgroundColor === "string" ? backgroundColor : undefined}
    >
      <CalendarAppChipContext value={value}>{children}</CalendarAppChipContext>
    </ChipSurfaceContext>
  )
}

const CALENDARS = [...CALENDAR_APP_CALENDARS, ...CALENDAR_APP_COLLEAGUES]

// The website's container queries on the chip: a narrow column has room for
// the start alone, a wide one for the range and the place.
const START_FROM = 3.5 * 16
const RANGE_FROM = 8 * 16

/** The hatching behind a maybe: the website's 135° stripes, 4 on and 4 off. */
function MaybeHatch({ color }: { color: string }) {
  // An SVG url() reads React's colons as part of the reference.
  const id = `maybe${React.useId().replace(/\W/g, "")}`
  return (
    <View pointerEvents="none" className="absolute inset-0">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id={id}
            width={8}
            height={8}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <Line x1={2} y1={0} x2={2} y2={8} stroke={color} strokeWidth={4} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}

function CalendarAppEventChip(
  props: EventCalendarRenderEventProps<CalendarAppEventData>
) {
  const { selectedId, responses, isBars, ...formats } = React.use(
    CalendarAppChipContext
  )
  const surface = React.use(ChipSurfaceContext)
  const resolve = React.use(ChipPaletteContext)
  const [size, setSize] = React.useState({ width: 0, height: 0 })
  // Where the title's first line sits and how tall a line is: the block fits
  // as many whole lines as its height holds, as the website's chip does.
  const [titleTop, setTitleTop] = React.useState(0)
  const [lineHeight, setLineHeight] = React.useState(0)
  // The time and place drop out rather than show half a line.
  const [bottoms, setBottoms] = React.useState({ time: 0, place: 0 })
  const { width } = size
  const { event, variant, timeText, isShort, isDraft, isPast, isDragging } =
    props
  const response = isDraft ? "yes" : getChipResponse(event, responses)
  const title = event.title || "(No title)"
  const color = resolveEventColor(event, CALENDARS)
  const palette = resolve?.(color)
  const isSelected = props.isSelected || (!isDraft && event.id === selectedId)

  if (isBars) {
    return (
      <View
        aria-hidden
        className={cn("h-1.5 w-full rounded-full", isPast && "opacity-40")}
        style={palette ? { backgroundColor: palette.fill } : undefined}
      />
    )
  }

  const base = palette
    ? getChipColorStyle(palette, {
        variant,
        isPast,
        isSelected,
        isDragging,
        isDraft,
        status: event.status,
      })
    : undefined
  const isSolid = isSelected || isDragging || isDraft
  const isOutlined = response === "maybe" || response === "awaiting"
  const isDeclined = response === "no"
  const fill = palette?.fill
  let container: ViewStyle | undefined = base?.container
  if (!isSolid && fill && variant !== "dot") {
    if (isOutlined) {
      container = {
        backgroundColor: surface,
        borderColor: withAlpha(fill, 0.5),
        // The block's leading edge keeps the calendar's colour.
        ...(variant === "block" ? { borderStartColor: fill } : {}),
      }
    } else if (isDeclined) {
      container = {
        backgroundColor: withAlpha(fill, 0.06),
        borderColor: withAlpha(fill, 0.4),
      }
    }
  }
  const textStyle =
    isDeclined && !isSolid ? undefined : (base?.text ?? undefined)
  const textClass = cn(
    isDeclined && !isSolid && "text-foreground/70",
    isDeclined && "line-through"
  )
  const chip = {
    ...props,
    isSelected,
    color,
    // The calendar's own press wraps the chip: this one only draws.
    pointerEvents: "none" as const,
    accessible: false,
    style: container,
  }

  if (variant !== "block") {
    const isDot = variant === "dot"
    return (
      <EventCalendarEvent
        {...chip}
        className={cn(
          "size-full",
          !isDot && !isSolid && (isOutlined || isDeclined) && "border",
          isDot && isDeclined && "opacity-70"
        )}
      >
        {isDot ? (
          <View
            aria-hidden
            className={cn(
              "size-2 shrink-0 rounded-full",
              response !== "yes" && "border-[1.5px]"
            )}
            style={
              fill
                ? response === "yes"
                  ? { backgroundColor: fill }
                  : { borderColor: fill }
                : undefined
            }
          />
        ) : null}
        <Text
          variant="sm"
          weight="medium"
          numberOfLines={1}
          // The engine holds a bar to 18pt (its flex-1 wrapper keeps the
          // lane's minimum), shorter than a line of small text.
          className={cn("min-w-0 flex-1", !isDot && "leading-none", textClass)}
          style={isDot ? undefined : textStyle}
        >
          {title}
        </Text>
        {isDot ? (
          <Text variant="sm" tone="muted" tabular className="shrink-0">
            {timeText}
          </Text>
        ) : null}
      </EventCalendarEvent>
    )
  }

  const times = getEventTimes(event, formats.timeZone)
  const startText = formatEventTime(times.start, formats)
  const time =
    width >= RANGE_FROM ? timeText : width >= START_FROM ? startText : ""
  // A short block centres its lines with no padding: half an hour holds two.
  const titleLines =
    lineHeight > 0
      ? Math.max(
          1,
          Math.floor((size.height - (isShort ? 0 : titleTop)) / lineHeight)
        )
      : 1
  const fits = (bottom: number) => bottom <= size.height + 0.5
  const setBottom = (key: "time" | "place") => (layout: LayoutChangeEvent) => {
    const { y, height } = layout.nativeEvent.layout
    const next = y + height
    setBottoms((current) =>
      Math.abs(current[key] - next) < 0.5
        ? current
        : { ...current, [key]: next }
    )
  }
  return (
    <EventCalendarEvent
      {...chip}
      onLayout={(layout: LayoutChangeEvent) => {
        const next = layout.nativeEvent.layout
        setSize((current) =>
          Math.abs(current.width - next.width) < 0.5 &&
          Math.abs(current.height - next.height) < 0.5
            ? current
            : { width: next.width, height: next.height }
        )
      }}
      className={cn(
        "size-full",
        !isSolid && (isOutlined || isDeclined) && "border-y border-e"
      )}
    >
      {response === "maybe" && !isSolid && fill ? (
        <MaybeHatch color={withAlpha(fill, 0.12)} />
      ) : null}
      <Text
        variant="sm"
        weight="medium"
        numberOfLines={titleLines}
        onTextLayout={(layout) => {
          const first = layout.nativeEvent.lines[0]
          if (first) setLineHeight(first.height)
        }}
        onLayout={(layout: LayoutChangeEvent) =>
          setTitleTop(layout.nativeEvent.layout.y)
        }
        className={cn("min-w-0", isShort && "shrink", textClass)}
        style={textStyle}
      >
        {title}
      </Text>
      {isShort ? null : (
        <>
          {time ? (
            <Text
              variant="sm"
              tabular
              numberOfLines={1}
              onLayout={setBottom("time")}
              className={textClass}
              style={[textStyle, fits(bottoms.time) ? null : { opacity: 0 }]}
            >
              {time}
            </Text>
          ) : null}
          {!isDraft && event.location && width >= RANGE_FROM ? (
            <Text
              variant="sm"
              numberOfLines={1}
              onLayout={setBottom("place")}
              className={textClass}
              style={[textStyle, fits(bottoms.place) ? null : { opacity: 0 }]}
            >
              {event.location}
            </Text>
          ) : null}
        </>
      )}
    </EventCalendarEvent>
  )
}

/** Stable, as the calendar asks: the engine redraws events when it changes. */
export function renderCalendarAppEvent(
  props: EventCalendarRenderEventProps<CalendarAppEventData>
) {
  return <CalendarAppEventChip {...props} />
}
