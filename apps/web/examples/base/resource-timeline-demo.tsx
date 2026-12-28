"use client"

import * as React from "react"

import {
  type CalendarEvent,
  type EventCalendarColor,
  ResourceTimeline,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

type Room = { building: string; seats: number }

const ROOMS: [building: string, name: string, seats: number][] = [
  ["460 Bryant", "Auditorium A", 120],
  ["460 Bryant", "Auditorium B", 80],
  ["460 Bryant", "Auditorium C", 80],
  ["460 Bryant", "Studio 1", 12],
  ["564 Pacific", "Atlas", 16],
  ["564 Pacific", "Juniper", 8],
  ["564 Pacific", "Meridian", 24],
  ["564 Pacific", "Workshop", 30],
  ["12 Harbor", "Harbor hall", 60],
  ["12 Harbor", "Quiet room", 4],
]

const rooms: TimelineResource<Room>[] = ROOMS.map(
  ([building, title, seats]) => ({
    id: title.toLowerCase().replaceAll(" ", "-"),
    title,
    data: { building, seats },
  })
)

const pad = (value: number) => String(value).padStart(2, "0")

/** A local wall time today, or `days` from it. */
function at(time: string, days = 0) {
  const day = new Date()
  day.setDate(day.getDate() + days)
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

const BOOKINGS: [
  title: string,
  room: string,
  start: string,
  end: string,
  color: EventCalendarColor,
][] = [
  ["Team all-hands", "auditorium-a", "09:00", "10:30", "blue"],
  ["Sound check", "auditorium-a", "13:00", "14:00", "orange"],
  ["Product launch", "auditorium-a", "14:00", "17:30", "purple"],
  ["Onboarding day", "auditorium-b", "08:30", "12:30", "green"],
  ["Board prep", "auditorium-b", "11:30", "13:00", "blue"],
  ["Customer panel", "auditorium-c", "10:00", "12:00", "purple"],
  ["Podcast recording", "studio-1", "11:00", "13:30", "orange"],
  ["Sprint planning", "atlas", "09:30", "11:00", "blue"],
  ["Design review", "atlas", "13:00", "14:30", "purple"],
  ["1:1 Ana and Noah", "juniper", "10:00", "10:30", "green"],
  ["Interview", "juniper", "15:00", "16:00", "orange"],
  ["Hiring sync", "meridian", "12:00", "13:00", "green"],
  ["Hack afternoon", "workshop", "13:00", "18:00", "blue"],
  ["Partner breakfast", "harbor-hall", "08:00", "10:00", "orange"],
  ["Focus time", "quiet-room", "09:00", "12:00", "green"],
]

function createEvents(): CalendarEvent[] {
  return BOOKINGS.map(([title, room, start, end, color], index) => ({
    id: `booking-${index}`,
    title,
    start: at(start),
    end: at(end),
    color,
    resourceIds: [room],
  }))
}

export default function ResourceTimelineDemo() {
  const [events, setEvents] = React.useState(createEvents)
  return (
    <ResourceTimeline
      className="h-[36rem] w-full"
      resources={rooms}
      resourceLabel="Room"
      columns={[
        { id: "room", header: "Room", value: (room) => room.title },
        {
          id: "seats",
          header: "Seats",
          value: (room) => room.data?.seats ?? "",
          width: 72,
        },
      ]}
      groupBy={(room) => room.data?.building ?? "Other"}
      businessHours={{ days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" }}
      events={events}
      onEventChange={(change) => setEvents(change.apply)}
    />
  )
}
