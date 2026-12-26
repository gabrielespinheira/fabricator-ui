"use client"

import * as React from "react"

import { EventCalendar } from "@/styles/base-fabricator/ui/event-calendar"
import {
  type CalendarEvent,
  type CalendarSource,
  ResourceTimeline,
  type TimelineResource,
  useEventStore,
} from "@/styles/base-fabricator/ui/resource-timeline"

const calendars: CalendarSource[] = [
  { id: "clinic", name: "Clinic", color: "blue" },
  { id: "surgery", name: "Surgery", color: "purple" },
]

const people: TimelineResource[] = [
  { id: "ana", title: "Ana Ribeiro" },
  { id: "noah", title: "Noah Kim" },
  { id: "maya", title: "Maya Patel" },
]

const pad = (value: number) => String(value).padStart(2, "0")

function at(time: string) {
  const day = new Date()
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

function createEvents(): CalendarEvent[] {
  return [
    {
      id: "rounds",
      title: "Rounds",
      start: at("09:00"),
      end: at("10:00"),
      calendarId: "clinic",
      resourceIds: ["ana", "noah"],
    },
    {
      id: "knee",
      title: "Knee replacement",
      start: at("10:30"),
      end: at("13:00"),
      calendarId: "surgery",
      resourceIds: ["ana"],
    },
    {
      id: "consults",
      title: "Consults",
      start: at("11:00"),
      end: at("12:30"),
      calendarId: "clinic",
      resourceIds: ["maya"],
    },
    {
      id: "follow-ups",
      title: "Follow-ups",
      start: at("14:00"),
      end: at("16:00"),
      calendarId: "clinic",
      resourceIds: ["noah"],
    },
  ]
}

export default function ResourceTimelineCalendar() {
  const [events, setEvents] = React.useState(createEvents)
  const store = useEventStore({
    events,
    calendars,
    onEventChange: (change) => setEvents(change.apply),
  })
  return (
    <div className="flex w-full flex-col gap-(--density-gap-32)">
      <ResourceTimeline
        className="h-72"
        store={store}
        resources={people}
        resourceLabel="Person"
        views={["day", "week"]}
      />
      <EventCalendar className="h-[32rem]" store={store} defaultView="day" />
    </div>
  )
}
