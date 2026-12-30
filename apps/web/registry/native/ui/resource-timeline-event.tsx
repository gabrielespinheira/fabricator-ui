// An event as the Resource Timeline draws it: a bar from its start to its
// end, in the Event Calendar chip's colours. It takes its place in points,
// so a bar renders again only when it moves, zooms or changes state.
import * as React from "react"
import { cn } from "cn"
import { type AccessibilityActionEvent, Pressable, View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
} from "react-native-reanimated"

import { EVENT_CALENDAR_LABELS } from "@/registry/fabricator/shared/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarColor,
  type EventCalendarHourCycle,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { type EventAction } from "@/registry/native/lib/event-calendar-native-model"
import { type EventPanelAnchor } from "@/registry/native/ui/event-calendar-context"
import {
  ChipPaletteContext,
  getChipColorStyle,
} from "@/registry/native/ui/event-calendar-event"
import { Text } from "@/registry/native/ui/text"

/** What a bar shows of an event, and what `renderEvent` receives. */
type ResourceTimelineRenderEventProps<TData = unknown> = {
  event: CalendarEvent<TData>
  /** The row it's drawn on; `null` on the unassigned row. */
  resourceId: string | null
  timeText: string
  isPast: boolean
  isPending: boolean
  isSelected: boolean
}

type TimelineBarFormat = {
  locale: string
  timeZone?: string
  hourCycle: EventCalendarHourCycle
  /** What an all-day event says in place of its times. */
  allDayText?: string
}

type ResourceTimelineEventProps<TData = unknown> = {
  event: CalendarEvent<TData>
  color: EventCalendarColor
  /** What it lies on, so no line shows through its wash. */
  surface?: string
  format: TimelineBarFormat
  /** Where it sits, in points. */
  left: number
  top: number
  width: number
  height: number
  /** How far time has scrolled: a long bar's name stays in view. */
  scrollX?: SharedValue<number>
  resourceId?: string | null
  resourceTitle?: string
  calendarName?: string
  startsBefore?: boolean
  endsAfter?: boolean
  /** Whether a hold picks it up: to move it or to change its length. */
  isEditable?: boolean
  isPast?: boolean
  isPending?: boolean
  isSelected?: boolean
  /** Picked up: it stays as an outline while its copy moves. */
  isLifted?: boolean
  /** A new event, or the copy under the finger. */
  isDraft?: boolean
  isBlocked?: boolean
  /** What VoiceOver and TalkBack can do in place of a drag or a menu. */
  actions?: EventAction[]
  onAction?: (
    name: string,
    event: CalendarEvent<TData>,
    resourceId: string | null
  ) => void
  onOpen?: (event: CalendarEvent<TData>, anchor: EventPanelAnchor) => void
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
  className?: string
}

/** Narrower bars scroll away with their name; one style per bar adds up. */
const STICKY_WIDTH = 112
/** How much of a bar's end its name never slides past. */
const STICKY_END = 48
const ROOM_STEP = 16

/** Keeps what's inside at the edge of the view while its box is cut there. */
function StickyLabel({
  scrollX,
  left,
  width,
  className,
  children,
}: {
  scrollX: SharedValue<number>
  left: number
  width: number
  className?: string
  children?: React.ReactNode
}) {
  const shift = useDerivedValue(() =>
    Math.max(0, Math.min(scrollX.get() - left, width - STICKY_END))
  )
  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: shift.get() }],
  }))
  // The room left narrows in steps: a width lays out again, a move doesn't.
  const room = useAnimatedStyle(() => ({
    maxWidth: width - Math.ceil(shift.get() / ROOM_STEP) * ROOM_STEP,
  }))
  return (
    <Animated.View style={place}>
      <Animated.View className={className} style={room}>
        {children}
      </Animated.View>
    </Animated.View>
  )
}

function ResourceTimelineEventInner<TData>({
  event,
  color,
  surface,
  format,
  left,
  top,
  width,
  height,
  scrollX,
  resourceId = null,
  resourceTitle,
  calendarName,
  startsBefore = false,
  endsAfter = false,
  isEditable = false,
  isPast = false,
  isPending = false,
  isSelected = false,
  isLifted = false,
  isDraft = false,
  isBlocked = false,
  actions,
  onAction,
  onOpen,
  renderEvent,
  className,
}: ResourceTimelineEventProps<TData>) {
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const palette = React.use(ChipPaletteContext)?.(color)
  const times = getEventTimes(event, format.timeZone)
  const timeText = formatEventTimeRange(times, format)
  const labels = useLabels(EVENT_CALENDAR_LABELS)
  const title = event.title || labels.noTitle
  const colors =
    palette && !isBlocked
      ? getChipColorStyle(palette, {
          variant: "row",
          isPast,
          isSelected,
          isDraft,
          status: event.status,
        })
      : undefined
  const content = renderEvent ? (
    renderEvent({
      event,
      resourceId,
      timeText,
      isPast,
      isPending,
      isSelected,
    })
  ) : (
    // A time that doesn't fit beside the title wraps to a hidden line, so it
    // shows whole or not at all.
    <View className="cn-resource-timeline-event-label flex-row flex-wrap overflow-hidden">
      <Text
        data-slot="resource-timeline-event-title"
        data-blocked={isBlocked}
        numberOfLines={1}
        className="cn-resource-timeline-event-title max-w-full"
        style={colors?.text}
      >
        {title}
      </Text>
      {times.allDay ? null : (
        <Text
          data-slot="resource-timeline-event-time"
          data-blocked={isBlocked}
          numberOfLines={1}
          className="cn-resource-timeline-event-time"
          style={colors?.text}
        >
          {timeText}
        </Text>
      )}
    </View>
  )
  return (
    <Pressable
      ref={ref}
      data-slot="resource-timeline-event"
      data-draft={isDraft}
      data-selected={isSelected}
      data-pending={isPending}
      data-lifted={isLifted}
      data-blocked={isBlocked}
      data-before={startsBefore}
      data-after={endsAfter}
      data-status={event.status}
      accessibilityRole="button"
      accessibilityLabel={[
        `${title} ${timeText}`,
        resourceTitle,
        formatEventDay(times.start, format),
        calendarName,
        event.status === "tentative" ? labels.tentative : undefined,
        isPending ? labels.saving : undefined,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityHint={isEditable ? labels.holdToMove : undefined}
      accessibilityState={{ busy: isPending, selected: isSelected }}
      accessibilityActions={actions}
      onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) =>
        onAction?.(nativeEvent.actionName, event, resourceId)
      }
      onPress={() =>
        ref.current?.measureInWindow((x, y, measuredWidth, measuredHeight) =>
          onOpen?.(event, {
            x,
            y,
            width: measuredWidth,
            height: measuredHeight,
          })
        )
      }
      className={cn(
        "cn-resource-timeline-event absolute flex-row items-center overflow-hidden",
        className
      )}
      style={[
        { left, top, width, height },
        isBlocked ? undefined : { backgroundColor: surface },
      ]}
    >
      {colors ? (
        <View
          data-status={event.status}
          data-solid={isSelected || isDraft}
          className="cn-resource-timeline-event-fill absolute inset-0"
          style={colors.container}
        />
      ) : null}
      {scrollX && width > STICKY_WIDTH ? (
        <StickyLabel
          scrollX={scrollX}
          left={left}
          width={width}
          className="cn-resource-timeline-event-content min-w-0 flex-row items-center"
        >
          {content}
        </StickyLabel>
      ) : (
        <View
          data-slot="resource-timeline-event-content"
          className="cn-resource-timeline-event-content-still min-w-0 flex-1 flex-row items-center"
        >
          {content}
        </View>
      )}
    </Pressable>
  )
}

const ResourceTimelineEvent = React.memo(
  ResourceTimelineEventInner
) as typeof ResourceTimelineEventInner

export {
  ResourceTimelineEvent,
  StickyLabel,
  type ResourceTimelineEventProps,
  type ResourceTimelineRenderEventProps,
  type TimelineBarFormat,
}
