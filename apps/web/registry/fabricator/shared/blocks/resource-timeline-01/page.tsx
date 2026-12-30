"use client"

import * as React from "react"

import {
  RoomBookingHeader,
  type RoomBookingMode,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/components/room-booking-header"
import { RoomBookingSidebar } from "@/registry/bases/__base__/blocks/resource-timeline-01/components/room-booking-sidebar"
import { useRoomBookingNow } from "@/registry/bases/__base__/blocks/resource-timeline-01/hooks/use-room-booking-now"
import {
  describeRoomStatus,
  filterRooms,
  findNextOpening,
  fitsRoom,
  getRoomFloor,
  getRoomSpans,
  NO_ROOM_FILTER,
  ROOM_HOURS,
  ROOM_WORK_HOURS,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-booking-model"
import {
  createRoomBookings,
  ROOM_CALENDARS,
  type RoomBooking,
  type RoomBookingData,
  type RoomData,
  ROOMS,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import { createEventDraft } from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  EventCalendar,
  EventCalendarContent,
  useEventCalendar,
} from "@/registry/bases/__base__/ui/event-calendar"
import {
  ResourceTimeline,
  type ResourceTimelineColumn,
  ResourceTimelineContent,
  useResourceTimeline,
} from "@/registry/bases/__base__/ui/resource-timeline"

// For someone who needs a room: every room and its day in one grid, narrowed
// to the ones that fit, with the next free one a click away. Your bookings
// move; everyone else's stay put. Each change reports itself in a toast with
// Undo: mount your Toaster once in the app's layout.

export default function RoomBookingPage() {
  return (
    <AppShell storageKey="resource-timeline-01">
      <RoomBookingApp />
    </AppShell>
  )
}

function RoomBookingApp() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const now = useRoomBookingNow()
  const [mode, setMode] = React.useState<RoomBookingMode>("rooms")
  const [filter, setFilter] = React.useState(NO_ROOM_FILTER)
  const [date, setDate] = React.useState(() => new Date())

  // Replace with your bookings, or pass `load` to fetch them by month.
  const [bookings, setBookings] = React.useState<RoomBooking[]>(() =>
    createRoomBookings(new Date())
  )
  const mine = React.useMemo(
    () => bookings.filter(({ calendarId }) => calendarId === "mine"),
    [bookings]
  )
  const rooms = React.useMemo(() => filterRooms(ROOMS, filter), [filter])

  // The timeline is where rooms are booked, so its rules hold every change;
  // your week only reads.
  const calendar = useEventCalendar<RoomBookingData>({
    events: mine,
    calendars: ROOM_CALENDARS,
    defaultView: isPhone ? "day" : "week",
    date,
    onDateChange: setDate,
    businessHours: true,
  })
  const spans = React.useMemo(
    () => getRoomSpans(bookings, calendar.timeZone),
    [bookings, calendar.timeZone]
  )
  const columns = React.useMemo<ResourceTimelineColumn<RoomData>[]>(
    () => [
      { id: "room", header: "Room", value: (room) => room.title, width: 132 },
      {
        id: "seats",
        header: "Seats",
        value: (room) => room.data?.seats ?? "",
        width: 64,
      },
      {
        id: "now",
        header: "Now",
        width: 152,
        value: (room) =>
          now ? describeRoomStatus(spans.get(room.id), now) : "",
      },
    ],
    [now, spans]
  )
  const timeline = useResourceTimeline<RoomBookingData, RoomData>({
    resources: rooms,
    columns,
    groupBy: getRoomFloor,
    resourceLabel: "Room",
    events: bookings,
    calendars: ROOM_CALENDARS,
    onEventChange: (change) => setBookings(change.apply),
    date,
    onDateChange: setDate,
    visibleHours: ROOM_HOURS,
    // Half an hour is wide enough to read.
    defaultZoom: 1.5,
    businessHours: ROOM_WORK_HOURS,
    allowOverlap: false,
    canDrop: fitsRoom,
  })

  const opening =
    now &&
    findNextOpening({
      rooms,
      spans,
      now,
      slotMinutes: timeline.settings.slotMinutes,
      minutes: timeline.settings.eventMinutes,
      hours: ROOM_HOURS,
    })
  const openRoom = ROOMS.find(({ id }) => id === opening?.roomId)

  const bookOpening = () => {
    if (!opening) return
    setMode("rooms")
    setDate(opening.start)
    timeline.startCreate({
      ...createEventDraft({
        id: timeline.createId(),
        start: opening.start,
        end: opening.end,
        allDay: false,
        calendarId: "mine",
        timeZone: timeline.timeZone,
      }),
      resourceIds: [opening.roomId],
    })
  }

  return (
    <>
      <RoomBookingSidebar
        calendar={calendar}
        filter={filter}
        onFilterChange={setFilter}
      />
      <AppShellMain>
        <RoomBookingHeader
          timeline={timeline}
          calendar={calendar}
          mode={mode}
          opening={openRoom}
          onModeChange={setMode}
          onBook={bookOpening}
        />
        <AppShellContent className="flex flex-col overflow-hidden">
          {mode === "mine" ? (
            <EventCalendar
              calendar={calendar}
              variant="flat"
              className="h-full min-h-0 flex-1"
            >
              <EventCalendarContent />
            </EventCalendar>
          ) : rooms.length === 0 ? (
            <Empty className="flex-1">
              <EmptyHeader>
                <EmptyTitle>No room fits</EmptyTitle>
                <EmptyDescription>
                  Ask for fewer seats or less equipment.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  variant="outline"
                  onClick={() => setFilter(NO_ROOM_FILTER)}
                >
                  Show every room
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ResourceTimeline
              timeline={timeline}
              variant="flat"
              className="h-full min-h-0 flex-1"
            >
              <ResourceTimelineContent />
            </ResourceTimeline>
          )}
        </AppShellContent>
      </AppShellMain>
    </>
  )
}
