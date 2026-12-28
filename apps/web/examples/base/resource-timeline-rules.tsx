"use client"

import * as React from "react"

import {
  type CalendarEvent,
  ResourceTimeline,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

type Room = { seats: number }
type Booking = { guests: number }

const rooms: TimelineResource<Room>[] = [
  { id: "large", title: "Large hall", data: { seats: 60 } },
  { id: "medium", title: "Medium room", data: { seats: 20 } },
  { id: "small", title: "Small room", data: { seats: 6 } },
  {
    id: "closed",
    title: "Under repair",
    data: { seats: 12 },
    editable: false,
  },
]

const pad = (value: number) => String(value).padStart(2, "0")

function at(time: string) {
  const day = new Date()
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

const createEvents = (): CalendarEvent<Booking>[] => [
  {
    id: "talk",
    title: "Talk, 45 guests",
    start: at("10:00"),
    end: at("12:00"),
    color: "purple",
    resourceIds: ["large"],
    data: { guests: 45 },
  },
  {
    id: "class",
    title: "Class, 15 guests",
    start: at("11:00"),
    end: at("13:00"),
    color: "blue",
    resourceIds: ["medium"],
    data: { guests: 15 },
  },
  {
    id: "interview",
    title: "Interview, 3 guests",
    start: at("09:00"),
    end: at("10:30"),
    color: "green",
    resourceIds: ["small"],
    data: { guests: 3 },
  },
]

export default function ResourceTimelineRules() {
  const [events, setEvents] = React.useState(createEvents)
  return (
    <ResourceTimeline<Booking, Room>
      className="h-80 w-full"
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
      allowOverlap={false}
      canDrop={({ event, resource }) => {
        const guests = event.data?.guests ?? 0
        const seats = resource.data?.seats ?? 0
        return guests <= seats || `${resource.title} seats ${seats}`
      }}
      events={events}
      onEventChange={(change) => setEvents(change.apply)}
    />
  )
}
