"use client"

import {
  type CalendarEvent,
  type EventCalendarColor,
  ResourceTimeline,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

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

export default function ResourceTimelineLoader() {
  return (
    <ResourceTimeline
      className="h-[36rem] w-full"
      resources={vans}
      resourceLabel="Van"
      groupBy={(van) => van.data ?? "Other"}
      load={loadJobs}
      onEventChange={saveJobs}
    />
  )
}
