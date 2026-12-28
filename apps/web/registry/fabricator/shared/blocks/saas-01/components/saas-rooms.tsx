"use client"

import * as React from "react"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { ROOMS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import { findFreeRoom } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  type CalendarSource,
  createEventDraft,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ResourceTimeline,
  type ResourceTimelineColumn,
  ResourceTimelineContent,
  ResourceTimelineNavigation,
  ResourceTimelineTitle,
  ResourceTimelineToday,
  useResourceTimeline,
} from "@/registry/bases/__base__/ui/resource-timeline"

type RoomData = { seats: number; floor: string }

const RESOURCES = ROOMS.map(({ id, name, seats, floor }) => ({
  id,
  title: name,
  data: { seats, floor },
}))

const COLUMNS: ResourceTimelineColumn<RoomData>[] = [
  { id: "room", header: "Room", value: ({ title }) => title, width: 112 },
  {
    id: "seats",
    header: "Seats",
    value: ({ data }) => data?.seats ?? "",
    width: 64,
  },
]

/** Bookings by the people you work with move; everyone else's stay put. */
const CALENDARS: CalendarSource[] = [
  { id: "mine", name: "Yours", color: "blue" },
  { id: "team", name: "Product team", color: "green" },
  { id: "others", name: "Everyone else", color: "gray", editable: false },
]

const HOURS = { start: 8, end: 18 }

export default function SaasRooms() {
  const { state, dispatch } = useSaas()
  const { isLoading } = useSaasQuery("rooms")
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const bookings = React.useMemo(
    () => state.events.filter(({ resourceIds }) => resourceIds?.length),
    [state.events]
  )
  const timeline = useResourceTimeline<unknown, RoomData>({
    resources: isLoading ? undefined : RESOURCES,
    // A phone keeps its width for the day.
    columns: isPhone ? COLUMNS.slice(0, 1) : COLUMNS,
    groupBy: ({ data }) => data?.floor ?? "",
    resourceLabel: "Room",
    events: bookings,
    calendars: CALENDARS,
    visibleHours: HOURS,
    allowOverlap: false,
    onEventChange: ({ apply }) =>
      dispatch({
        type: "events",
        // Calendar shows the room by name, so the name follows the booking.
        change: (events) =>
          apply(events).map((event) => {
            const room = ROOMS.find(({ id }) => id === event.resourceIds?.[0])
            return room ? { ...event, location: room.name } : event
          }),
      }),
  })

  const bookNext = () => {
    const free = findFreeRoom(ROOMS, state.events, new Date())
    if (!free) {
      notifySaas("Every room is taken this week")
      return
    }
    timeline.goTo(free.start)
    timeline.startCreate({
      ...createEventDraft({
        id: timeline.createId(),
        start: free.start,
        end: free.end,
        allDay: false,
        calendarId: "mine",
        timeZone: timeline.timeZone,
      }),
      resourceIds: [free.roomId],
    })
  }

  return (
    <>
      <SaasHeader title="Rooms">
        <Button size="sm" onClick={bookNext}>
          {saasIcons.add}
          Book next free
        </Button>
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        <div className="flex items-center gap-(--density-gap-8) px-(--density-16) pb-(--density-8)">
          <ResourceTimelineToday timeline={timeline} size="sm" />
          <ResourceTimelineNavigation
            timeline={timeline}
            className="control-sm"
          />
          <ResourceTimelineTitle
            timeline={timeline}
            className="min-w-0 truncate"
          />
        </div>
        <ResourceTimeline
          timeline={timeline}
          variant="flat"
          aria-busy={isLoading || undefined}
          className="min-h-0 flex-1"
        >
          <ResourceTimelineContent />
        </ResourceTimeline>
      </AppShellContent>
    </>
  )
}
