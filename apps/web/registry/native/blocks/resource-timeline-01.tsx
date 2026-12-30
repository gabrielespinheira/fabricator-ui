// For someone who needs a room: every room and its day in one grid, narrowed
// to the ones that fit, with the next free one a tap away. Your bookings
// move; everyone else's stay put. Each change reports itself in a toast with
// Undo: the timeline posts those to the Toast's own stack, so the screen
// mounts its Toaster.
//
// The bookings, the day, the filter and the draft being created live above
// the layout, so turning the device keeps them.
import * as React from "react"
import { View } from "react-native"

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
  RoomBookingHeader,
  type RoomBookingMode,
} from "@/registry/native/blocks/resource-timeline-01/components/room-booking-header"
import { RoomBookingSidebar } from "@/registry/native/blocks/resource-timeline-01/components/room-booking-sidebar"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  EventCalendar,
  EventCalendarContent,
  useEventCalendar,
} from "@/registry/native/ui/event-calendar"
import {
  ResourceTimeline,
  type ResourceTimelineColumn,
  ResourceTimelineContent,
  useResourceTimeline,
} from "@/registry/native/ui/resource-timeline"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Toaster } from "@/registry/native/ui/toast"

/** A docked sidebar leaves a tablet a phone's column, so it starts closed. */
function useTabletSidebar() {
  const { size } = useAppShell()
  const { setOpen } = useSidebar()
  React.useEffect(() => {
    if (size === "tablet") setOpen(false)
  }, [size, setOpen])
}

function RoomBookingApp({ onSignOut }: { onSignOut: () => void }) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const now = useRoomBookingNow()
  const [mode, setMode] = React.useState<RoomBookingMode>("rooms")
  const [filter, setFilter] = React.useState(NO_ROOM_FILTER)
  const [date, setDate] = React.useState(() => new Date())
  useTabletSidebar()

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
        onSignOut={onSignOut}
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
        <View className="min-h-0 flex-1">
          {mode === "mine" ? (
            <EventCalendar
              calendar={calendar}
              variant="flat"
              className="min-h-0 flex-1"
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
                  onPress={() => setFilter(NO_ROOM_FILTER)}
                >
                  Show every room
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ResourceTimeline
              timeline={timeline}
              variant="flat"
              className="min-h-0 flex-1"
            >
              <ResourceTimelineContent />
            </ResourceTimeline>
          )}
        </View>
      </AppShellMain>
    </>
  )
}

export function ResourceTimeline01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <Toaster>
      <AppShell storage={null} storageKey="resource-timeline-01">
        <RoomBookingApp onSignOut={() => onSignOut?.()} />
      </AppShell>
    </Toaster>
  )
}
