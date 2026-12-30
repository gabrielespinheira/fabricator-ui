import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  EventCalendar,
  EventCalendarAgenda,
  EventCalendarContent,
  EventCalendarCreateButton,
  EventCalendarDetails,
  EventCalendarEmpty,
  EventCalendarFormDialog,
  EventCalendarHeader,
  EventCalendarMessages,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarQuickCreate,
  EventCalendarRoot,
  EventCalendarScopeDialog,
  EventCalendarSettings,
  EventCalendarShortcuts,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
} from "@/registry/bases/base/ui/event-calendar"
import {
  ResourceTimeline,
  ResourceTimelineContent,
  ResourceTimelineCreateButton,
  ResourceTimelineEmpty,
  ResourceTimelineHeader,
  ResourceTimelineNavigation,
  ResourceTimelineRoot,
  ResourceTimelineSettings,
  ResourceTimelineTitle,
  ResourceTimelineToday,
  ResourceTimelineViewSelect,
} from "@/registry/bases/base/ui/resource-timeline"

const options = {
  calendars: [{ id: "team", name: "Team", color: "green" as const }],
  defaultDate: new Date(2026, 10, 16),
  defaultEvents: [
    {
      id: "planning",
      title: "Sprint planning",
      start: "2026-11-16T10:00:00",
      end: "2026-11-16T11:30:00",
      resourceIds: ["atlas"],
    },
  ],
}
const resources = [{ id: "atlas", title: "Atlas" }]

/** The markup, with the ids React makes from a part's place left out. */
const draw = (element: React.ReactElement) =>
  renderToStaticMarkup(element).replace(/_R_\w*_|«\w+»|:[rR]\w*:/g, "id")

const slotsOf = (html: string) =>
  [...html.matchAll(/data-slot="([^"]+)"/g)].map(([, slot]) => slot)

describe("our own calendars", () => {
  // The page prints these as where to start: whatever they need, an app has.
  it("are the parts an app can place", () => {
    expect(
      draw(
        <EventCalendarRoot {...options}>
          <EventCalendarHeader />
          <EventCalendarContent />
          <EventCalendarDetails />
          <EventCalendarQuickCreate />
          <EventCalendarFormDialog />
          <EventCalendarScopeDialog />
          <EventCalendarShortcuts />
          <EventCalendarMessages />
        </EventCalendarRoot>
      )
    ).toBe(draw(<EventCalendar {...options} />))
    expect(
      draw(
        <ResourceTimelineRoot {...options} resources={resources}>
          <ResourceTimelineHeader />
          <ResourceTimelineContent />
          <EventCalendarDetails />
          <EventCalendarQuickCreate />
          <EventCalendarFormDialog />
          <EventCalendarScopeDialog />
          <EventCalendarShortcuts />
          <EventCalendarMessages />
        </ResourceTimelineRoot>
      )
    ).toBe(draw(<ResourceTimeline {...options} resources={resources} />))
  })
})

const CALENDAR_PARTS: [string, React.ComponentType][] = [
  ["event-calendar-agenda", EventCalendarAgenda],
  ["event-calendar-content", EventCalendarContent],
  ["event-calendar-create", EventCalendarCreateButton],
  ["event-calendar-empty", EventCalendarEmpty],
  ["event-calendar-header", EventCalendarHeader],
  ["event-calendar-mini-month", EventCalendarMiniMonth],
  ["event-calendar-navigation", EventCalendarNavigation],
  ["popover-trigger", EventCalendarSettings],
  ["event-calendar-sources", EventCalendarSources],
  ["event-calendar-title", EventCalendarTitle],
  ["event-calendar-today", EventCalendarToday],
  ["event-calendar-view-select", EventCalendarViewSelect],
]

const TIMELINE_PARTS: [string, React.ComponentType][] = [
  ["resource-timeline-content", ResourceTimelineContent],
  ["resource-timeline-create", ResourceTimelineCreateButton],
  ["resource-timeline-empty", ResourceTimelineEmpty],
  ["resource-timeline-header", ResourceTimelineHeader],
  ["resource-timeline-navigation", ResourceTimelineNavigation],
  ["popover-trigger", ResourceTimelineSettings],
  ["resource-timeline-title", ResourceTimelineTitle],
  ["resource-timeline-today", ResourceTimelineToday],
  ["event-calendar-view-select", ResourceTimelineViewSelect],
]

describe("a root", () => {
  it("draws nothing by itself", () => {
    expect(slotsOf(draw(<EventCalendarRoot {...options} />))).toEqual([
      "event-calendar",
    ])
    expect(
      slotsOf(draw(<ResourceTimelineRoot {...options} resources={resources} />))
    ).toEqual(["resource-timeline"])
  })

  it.each(CALENDAR_PARTS)("draws only %s in a calendar", (slot, Part) => {
    const [root, first] = slotsOf(
      draw(
        <EventCalendarRoot {...options}>
          <Part />
        </EventCalendarRoot>
      )
    )
    expect([root, first]).toEqual(["event-calendar", slot])
  })

  it.each(TIMELINE_PARTS)("draws only %s in a timeline", (slot, Part) => {
    const [root, first] = slotsOf(
      draw(
        <ResourceTimelineRoot {...options} resources={resources}>
          <Part />
        </ResourceTimelineRoot>
      )
    )
    expect([root, first]).toEqual(["resource-timeline", slot])
  })
})
