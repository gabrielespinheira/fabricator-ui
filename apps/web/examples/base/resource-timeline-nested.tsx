"use client"

import {
  type CalendarEvent,
  ResourceTimeline,
  type TimelineResource,
} from "@/styles/base-fabricator/ui/resource-timeline"

const phases: TimelineResource[] = [
  { id: "design", title: "Design", color: "purple" },
  { id: "research", title: "Research", parentId: "design", color: "purple" },
  { id: "interface", title: "Interface", parentId: "design", color: "purple" },
  { id: "build", title: "Build", color: "blue" },
  { id: "web", title: "Web", parentId: "build", color: "blue" },
  { id: "phone", title: "Phone", parentId: "build", color: "blue" },
  { id: "launch", title: "Launch", color: "green" },
]

const pad = (value: number) => String(value).padStart(2, "0")

/** A day of this month; past its end runs into the next. */
function on(day: number) {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth(), day)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const createEvents = (): CalendarEvent[] => [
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

const events = createEvents()

export default function ResourceTimelineNested() {
  return (
    <ResourceTimeline
      className="h-96 w-full"
      resources={phases}
      resourceLabel="Phase"
      colorBy="resource"
      defaultView="month"
      defaultCollapsed={["build"]}
      defaultEvents={events}
    />
  )
}
