"use client"

import {
  type CalendarEvent,
  ResourceTimeline,
  type ResourceTimelineRenderEventProps,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

type Shift = { filled: number; needed: number }

const teams: TimelineResource[] = [
  { id: "kitchen", title: "Kitchen" },
  { id: "floor", title: "Floor" },
  { id: "bar", title: "Bar" },
]

const pad = (value: number) => String(value).padStart(2, "0")

function at(time: string) {
  const day = new Date()
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

const createShift = (
  team: string,
  title: string,
  start: string,
  end: string,
  filled: number,
  needed: number
): CalendarEvent<Shift> => ({
  id: `${team}-${title}`,
  title,
  start: at(start),
  end: at(end),
  color: filled < needed ? "orange" : "green",
  resourceIds: [team],
  data: { filled, needed },
})

const shifts = [
  createShift("kitchen", "Prep", "08:00", "12:00", 3, 3),
  createShift("kitchen", "Lunch", "12:00", "16:00", 4, 5),
  createShift("floor", "Lunch", "11:30", "15:30", 6, 6),
  createShift("floor", "Dinner", "17:00", "23:00", 5, 8),
  createShift("bar", "Evening", "16:00", "23:30", 2, 2),
]

function ShiftBar({ event }: ResourceTimelineRenderEventProps<Shift>) {
  return (
    <>
      <span className="truncate font-medium">{event.title}</span>
      {event.data ? (
        <span className="shrink-0 tabular-nums">
          {event.data.filled} of {event.data.needed}
        </span>
      ) : null}
    </>
  )
}

const renderShift = (props: ResourceTimelineRenderEventProps<Shift>) => (
  <ShiftBar {...props} />
)

export default function ResourceTimelineCustomEvent() {
  return (
    <ResourceTimeline
      className="h-72 w-full"
      resources={teams}
      resourceLabel="Team"
      visibleHours={{ start: 7, end: 24 }}
      defaultEvents={shifts}
      renderEvent={renderShift}
    />
  )
}
