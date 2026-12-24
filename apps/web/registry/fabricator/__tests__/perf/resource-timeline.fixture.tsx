import * as React from "react"

import {
  type CalendarEvent,
  ResourceTimeline,
  useResourceTimeline,
} from "@/styles/base-fabricator/ui/resource-timeline"

import { mountFixture } from "./mount"

const RESOURCES = 1000
const GROUPS = 20
const EVENTS = 100_000
const HOUR = 3_600_000
const DAY = 24 * HOUR
const DATE = new Date("2026-06-15T10:00:00Z")
const COLORS = ["blue", "green", "purple", "orange", "teal"] as const

const resources = Array.from({ length: RESOURCES }, (_, index) => ({
  id: `r${index}`,
  title: `Resource ${index}`,
}))

/** The same sequence every run (mulberry32). */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

// 2,000 on the day shown and the rest over the year around it.
function createEvents() {
  const random = createRandom(7)
  const today = Date.UTC(2026, 5, 15)
  return Array.from({ length: EVENTS }, (_, index): CalendarEvent => {
    const day =
      index < 2000 ? today : today + Math.floor((random() - 0.5) * 365) * DAY
    const start = day + Math.floor(random() * 80) * 0.25 * HOUR
    return {
      id: `e${index}`,
      title: `Event ${index}`,
      start: new Date(start).toISOString(),
      end: new Date(
        start + (0.5 + Math.floor(random() * 10) * 0.25) * HOUR
      ).toISOString(),
      color: COLORS[index % COLORS.length],
      resourceIds: [
        `r${index < 2000 ? index % RESOURCES : Math.floor(random() * RESOURCES)}`,
      ],
    }
  })
}

const initialEvents = createEvents()
const getGroup = ({ id }: { id: string }) =>
  `Group ${Number(id.slice(1)) % GROUPS}`

function CountedBar({ event }: { event: CalendarEvent }) {
  window.__perf.renders += 1
  return <span>{event.title}</span>
}
const renderEvent = ({ event }: { event: CalendarEvent }) => (
  <CountedBar event={event} />
)

function Timeline() {
  const [events, setEvents] = React.useState(initialEvents)
  const timeline = useResourceTimeline({
    resources,
    groupBy: getGroup,
    events,
    defaultDate: DATE,
    timeZone: "UTC",
    onEventChange: (change) => setEvents(change.apply),
  })
  const latest = React.useRef(timeline)
  React.useLayoutEffect(() => {
    latest.current = timeline
  })
  React.useEffect(() => {
    Object.assign(window, { timeline: latest })
  }, [])
  return (
    <ResourceTimeline
      timeline={timeline}
      renderEvent={renderEvent}
      style={{ height: 800 }}
    />
  )
}

mountFixture({ timeline: () => <Timeline /> })
