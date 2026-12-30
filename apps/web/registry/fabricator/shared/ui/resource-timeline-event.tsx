"use client"

// An event as the Resource Timeline draws it: a bar from its start to its
// end, in the same colours as the Event Calendar's chip. Plain markup placed
// by CSS variables, so zooming moves every bar without rendering one.
import * as React from "react"
import { cn } from "cn"

import { EVENT_CALENDAR_LABELS } from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarColor,
  type EventCalendarHourCycle,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"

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
  /** Day slots carry no hours, so a timed event says when it starts. */
  isDaySlots: boolean
}

type ResourceTimelineEventProps<TData = unknown> = Omit<
  React.ComponentProps<"div">,
  "color"
> & {
  event: CalendarEvent<TData>
  color: EventCalendarColor
  format: TimelineBarFormat
  /** Where it sits, in slots and lanes. */
  from: number
  to: number
  lane?: number
  resourceId?: string | null
  /** Read after the title: "Auditorium A". */
  resourceTitle?: string
  calendarName?: string
  startsBefore?: boolean
  endsAfter?: boolean
  /** Whether it can be dragged: moved, copied or resized. */
  isEditable?: boolean
  /** Whether its edges can; the same as `isEditable` when unset. */
  isResizable?: boolean
  isPast?: boolean
  isPending?: boolean
  isSelected?: boolean
  /** Picked up: it stays as an outline while its copy moves. */
  isLifted?: boolean
  /** A new event, or where the keyboard is moving one. */
  isDraft?: boolean
  isBlocked?: boolean
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
}

function getBarStyle(from: number, to: number, lane: number) {
  return {
    insetInlineStart: `calc(var(--resource-timeline-slot) * ${from})`,
    // A hair short of its end, so back-to-back events stay two.
    width: `calc(var(--resource-timeline-slot) * ${to - from} - 2px)`,
    top: `calc(var(--resource-timeline-lane) * ${lane})`,
  }
}

function ResourceTimelineEventInner<TData>({
  event,
  color,
  format,
  from,
  to,
  lane = 0,
  resourceId = null,
  resourceTitle,
  calendarName,
  startsBefore = false,
  endsAfter = false,
  isEditable = false,
  isResizable = isEditable,
  isPast = false,
  isPending = false,
  isSelected = false,
  isLifted = false,
  isDraft = false,
  isBlocked = false,
  renderEvent,
  className,
  style,
  ...props
}: ResourceTimelineEventProps<TData>) {
  const times = getEventTimes(event, format.timeZone)
  const timeText = formatEventTimeRange(times, format)
  const labels = useLabels(EVENT_CALENDAR_LABELS)
  const title = event.title || labels.noTitle
  const canResize = isResizable && !isPending
  return (
    <div
      role="button"
      tabIndex={-1}
      data-slot="resource-timeline-event"
      data-event-id={event.id}
      data-resource-id={resourceId ?? undefined}
      data-editable={(isEditable && !isPending) || undefined}
      data-past={isPast || undefined}
      data-pending={isPending || undefined}
      data-selected={isSelected || undefined}
      data-lifted={isLifted || undefined}
      data-draft={isDraft || undefined}
      data-solid={isSelected || isDraft || undefined}
      data-blocked={isBlocked || undefined}
      data-status={event.status}
      data-starts-before={startsBefore || undefined}
      data-ends-after={endsAfter || undefined}
      // What it shows, in the same words, then what its place says.
      aria-label={[
        `${title} ${timeText}`,
        resourceTitle,
        formatEventDay(times.start, format),
        calendarName,
        event.status === "tentative" ? labels.tentative : undefined,
        isPending ? labels.saving : undefined,
      ]
        .filter(Boolean)
        .join(", ")}
      style={{
        ...getChipColorStyle(color),
        ...getBarStyle(from, to, lane),
        ...style,
      }}
      className={cn(
        "cn-resource-timeline-event group/timeline-event absolute flex items-center overflow-clip select-none",
        className
      )}
      {...props}
    >
      <span
        data-slot="resource-timeline-event-content"
        className="cn-resource-timeline-event-content sticky flex min-w-0 items-center"
      >
        {renderEvent ? (
          renderEvent({
            event,
            resourceId,
            timeText,
            isPast,
            isPending,
            isSelected,
          })
        ) : (
          <span className="cn-resource-timeline-event-label flex flex-wrap">
            <span
              data-slot="resource-timeline-event-title"
              className="cn-resource-timeline-event-title truncate"
            >
              {title}
            </span>
            {/* Apart for a screen reader; the row ignores it. */}{" "}
            {times.allDay ? null : (
              <span
                data-slot="resource-timeline-event-time"
                className="cn-resource-timeline-event-time"
              >
                {timeText}
              </span>
            )}
          </span>
        )}
      </span>
      {canResize && !startsBefore ? (
        <span
          aria-hidden
          data-edge="start"
          className="cn-resource-timeline-event-edge absolute inset-y-0 start-0"
        />
      ) : null}
      {canResize && !endsAfter ? (
        <span
          aria-hidden
          data-edge="end"
          className="cn-resource-timeline-event-edge absolute inset-y-0 end-0"
        />
      ) : null}
    </div>
  )
}

const ResourceTimelineEvent = React.memo(
  ResourceTimelineEventInner
) as typeof ResourceTimelineEventInner

export {
  ResourceTimelineEvent,
  type ResourceTimelineEventProps,
  type ResourceTimelineRenderEventProps,
  type TimelineBarFormat,
}
