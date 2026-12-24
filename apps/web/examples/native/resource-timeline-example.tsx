import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"

import { EventCalendar } from "@/registry/native/ui/event-calendar"
import {
  type CalendarEvent,
  type EventCalendarColor,
  ResourceTimeline,
  type TimelineResource,
  useEventStore,
} from "@/registry/native/ui/resource-timeline"
import { Toaster } from "@/registry/native/ui/toast"

const pad = (value: number) => String(value).padStart(2, "0")

/** A local wall time today. */
function at(time: string) {
  const day = new Date()
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time}:00`
}

// --- Rooms -------------------------------------------------------------------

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

function createBookings(): CalendarEvent[] {
  return BOOKINGS.map(([title, room, start, end, color], index) => ({
    id: `booking-${index}`,
    title,
    start: at(start),
    end: at(end),
    color,
    resourceIds: [room],
  }))
}

// --- Phases ------------------------------------------------------------------

const phases: TimelineResource[] = [
  { id: "design", title: "Design", color: "purple" },
  { id: "research", title: "Research", parentId: "design", color: "purple" },
  { id: "interface", title: "Interface", parentId: "design", color: "purple" },
  { id: "build", title: "Build", color: "blue" },
  { id: "web", title: "Web", parentId: "build", color: "blue" },
  { id: "phone", title: "Phone", parentId: "build", color: "blue" },
  { id: "launch", title: "Launch", color: "green" },
]

/** A day of this month; past its end runs into the next. */
function on(day: number) {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth(), day)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const createPlan = (): CalendarEvent[] => [
  {
    id: "interviews",
    title: "Interviews",
    start: on(1),
    end: on(8),
    resourceIds: ["research"],
  },
  {
    id: "synthesis",
    title: "Synthesis",
    start: on(8),
    end: on(12),
    resourceIds: ["research"],
  },
  {
    id: "wireframes",
    title: "Wireframes",
    start: on(6),
    end: on(13),
    resourceIds: ["interface"],
  },
  {
    id: "visuals",
    title: "Visual design",
    start: on(11),
    end: on(20),
    resourceIds: ["interface"],
  },
  {
    id: "web-build",
    title: "Web app",
    start: on(13),
    end: on(27),
    resourceIds: ["web"],
  },
  {
    id: "phone-build",
    title: "Phone app",
    start: on(16),
    end: on(36),
    resourceIds: ["phone"],
  },
  {
    id: "beta",
    title: "Beta",
    start: on(24),
    end: on(28),
    resourceIds: ["launch"],
  },
]

// --- Rules -------------------------------------------------------------------

type Booking = { guests: number }

const halls: TimelineResource<Pick<Room, "seats">>[] = [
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

const createGuests = (): CalendarEvent<Booking>[] => [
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

// --- Vans --------------------------------------------------------------------

const COLORS: EventCalendarColor[] = [
  "blue",
  "green",
  "purple",
  "orange",
  "teal",
]
const JOBS = ["Delivery", "Pickup", "Service", "Inspection", "Transfer"]
const DEPOTS = ["Porto", "Lisbon", "Madrid", "Lyon", "Antwerp"]
const VANS = 1000
const HOUR = 3_600_000
const DAY = 24 * HOUR

const vans: TimelineResource<string>[] = Array.from(
  { length: VANS },
  (_, index) => ({
    id: `van-${index}`,
    title: `Van ${String(index + 1).padStart(4, "0")}`,
    data: DEPOTS[Math.floor(index / (VANS / DEPOTS.length))],
  })
)

/** The same number for the same seed, so a month loads alike each time. */
function random(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

// Stands in for a server: about four jobs a van each day.
async function loadJobs({
  start,
  end,
  signal,
}: {
  start: Date
  end: Date
  signal: AbortSignal
}) {
  await new Promise((resolve) => setTimeout(resolve, 300))
  signal.throwIfAborted()
  const jobs: CalendarEvent[] = []
  for (let day = +start; day < +end; day += DAY) {
    for (let van = 0; van < VANS; van += 1) {
      let time = day + (6 + random(day / DAY + van) * 2) * HOUR
      for (let job = 0; job < 4; job += 1) {
        const seed = day / DAY + van * 7 + job * 13
        const from = time + random(seed) * 2 * HOUR
        const to = from + (0.75 + random(seed + 1) * 2) * HOUR
        time = to
        jobs.push({
          id: `${van}/${day}/${job}`,
          title: `${JOBS[(van + job) % JOBS.length]} ${van}-${job + 1}`,
          start: new Date(from).toISOString(),
          end: new Date(to).toISOString(),
          color: COLORS[(van + job) % COLORS.length],
          resourceIds: [`van-${van}`],
        })
      }
    }
  }
  return jobs
}

const saveJobs = () => new Promise((resolve) => setTimeout(resolve, 400))

// --- Examples ----------------------------------------------------------------

export function ResourceTimelineExample() {
  return (
    <>
      <ExampleWrapper>
        <Rooms />
        <Phases />
        <Rules />
        <SharedStore />
        <Vans />
        <Loading />
      </ExampleWrapper>
      <Toaster />
    </>
  )
}

function Rooms() {
  const [events, setEvents] = React.useState(createBookings)
  return (
    <Example title="Rooms" framed={false}>
      <ResourceTimeline
        className="h-[560px]"
        resources={rooms}
        resourceLabel="Room"
        columns={[
          { id: "room", header: "Room", value: (room) => room.title },
          {
            id: "seats",
            header: "Seats",
            value: (room) => room.data?.seats ?? "",
          },
        ]}
        groupBy={(room) => room.data?.building ?? "Other"}
        businessHours={{ days: [1, 2, 3, 4, 5], start: "08:00", end: "18:00" }}
        events={events}
        onEventChange={(change) => setEvents(change.apply)}
      />
    </Example>
  )
}

function Phases() {
  const [events] = React.useState(createPlan)
  return (
    <Example title="Nested rows, coloured by row" framed={false}>
      <ResourceTimeline
        className="h-[440px]"
        resources={phases}
        resourceLabel="Phase"
        colorBy="resource"
        defaultView="month"
        defaultCollapsed={["build"]}
        defaultEvents={events}
      />
    </Example>
  )
}

function Rules() {
  const [events, setEvents] = React.useState(createGuests)
  return (
    <Example title="No overlaps, and rooms with a limit" framed={false}>
      <ResourceTimeline<Booking, Pick<Room, "seats">>
        className="h-[380px]"
        variant="flat"
        resources={halls}
        resourceLabel="Room"
        allowOverlap={false}
        businessHours
        canDrop={({ event, resource }) => {
          const guests = event.data?.guests ?? 0
          const seats = resource.data?.seats ?? 0
          return guests <= seats || `${resource.title} seats ${seats}`
        }}
        events={events}
        onEventChange={(change) => setEvents(change.apply)}
      />
    </Example>
  )
}

const people: TimelineResource[] = [
  { id: "ana", title: "Ana Ribeiro" },
  { id: "noah", title: "Noah Kim" },
]

function SharedStore() {
  const [events, setEvents] = React.useState<CalendarEvent[]>(() => [
    {
      id: "rounds",
      title: "Rounds",
      start: at("09:00"),
      end: at("10:00"),
      color: "blue",
      resourceIds: ["ana", "noah"],
    },
    {
      id: "handover",
      title: "Handover",
      start: at("09:15"),
      end: at("10:15"),
      color: "green",
      resourceIds: ["ana"],
    },
    {
      id: "briefing",
      title: "Briefing",
      start: at("09:30"),
      end: at("11:00"),
      color: "orange",
      resourceIds: ["ana"],
    },
    {
      id: "surgery",
      title: "Knee replacement",
      start: at("10:30"),
      end: at("13:00"),
      color: "purple",
      resourceIds: ["ana"],
    },
  ])
  const store = useEventStore({
    events,
    onEventChange: (change) => setEvents(change.apply),
  })
  return (
    <Example title="One store with an Event Calendar" framed={false}>
      <ResourceTimeline
        className="h-[280px]"
        store={store}
        resources={people}
        resourceLabel="Person"
        businessHours
        maxLanes={2}
        views={["day", "week"]}
      />
      <EventCalendar className="h-[440px]" store={store} defaultView="day" />
    </Example>
  )
}

function Vans() {
  return (
    <Example title="1,000 vans from a loader" framed={false}>
      <ResourceTimeline
        className="h-[560px]"
        size="sm"
        resources={vans}
        resourceLabel="Van"
        groupBy={(van) => van.data ?? "Other"}
        load={loadJobs}
        onEventChange={saveJobs}
      />
    </Example>
  )
}

function Loading() {
  return (
    <Example title="Loading, and no rows" framed={false}>
      <ResourceTimeline className="h-[320px]" resourceLabel="Room" />
      <ResourceTimeline
        className="h-[320px]"
        resources={[]}
        resourceLabel="Room"
      />
    </Example>
  )
}
