"use client"

import * as React from "react"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasHeader } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { getRoomConflict } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { type CalendarSource } from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  AppShellContent,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  EventCalendar,
  EventCalendarContent,
  EventCalendarCreateButton,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  useEventCalendar,
} from "@/registry/bases/__base__/ui/event-calendar"

const CALENDARS: CalendarSource[] = [
  { id: "mine", name: "Ada Lovelace", color: "blue" },
  { id: "team", name: "Product team", color: "green" },
  { id: "personal", name: "Personal", color: "orange" },
]

const SETTINGS = { weekStartsOn: 1 } as const
const GRID = { scrollTime: "07:45:00" }

export default function SaasCalendar() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("calendar")
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const events = React.useMemo(
    () =>
      isLoading
        ? []
        : state.events.filter(({ calendarId }) => calendarId !== "others"),
    [isLoading, state.events]
  )
  const calendar = useEventCalendar({
    events,
    calendars: CALENDARS,
    defaultView: isPhone ? "day" : "week",
    defaultSettings: SETTINGS,
    businessHours: true,
    onEventChange: (change) => {
      dispatch({ type: "events", change: change.apply })
      // The room is part of the event, so a new time can be one it lacks.
      const conflict = getRoomConflict(change.apply(state.events), change.event)
      if (conflict && change.reason !== "delete")
        notifySaas(`${change.event.location} is taken then`, {
          label: "See rooms",
          onClick: () => open("rooms"),
        })
    },
  })

  // A link from another app opens its event here.
  const linkedId = state.isDetail ? state.open.calendar : undefined
  const openLinked = React.useEffectEvent((id: string) => {
    const event = state.events.find((entry) => entry.id === id)
    if (event) {
      calendar.goTo(new Date(event.start))
      calendar.openEvent(event)
    }
    dispatch({ type: "back" })
  })
  React.useEffect(() => {
    if (linkedId && !isLoading) openLinked(linkedId)
  }, [isLoading, linkedId])

  return (
    <>
      <SaasHeader title="Calendar">
        <EventCalendarCreateButton calendar={calendar} size="sm">
          {saasIcons.add}
          New event
        </EventCalendarCreateButton>
      </SaasHeader>
      <AppShellContent className="flex overflow-hidden">
        {size === "desktop" && (
          <section
            aria-label="Calendars"
            className="flex w-68 shrink-0 flex-col gap-(--density-gap-24) overflow-y-auto px-(--density-16) pb-(--density-16)"
          >
            <EventCalendarMiniMonth calendar={calendar} />
            <EventCalendarSources calendar={calendar} />
          </section>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
            <EventCalendarToday calendar={calendar} size="sm" />
            {/* A phone swipes between days instead. */}
            {!isPhone && (
              <EventCalendarNavigation
                calendar={calendar}
                className="control-sm"
              />
            )}
            <EventCalendarTitle
              calendar={calendar}
              className="min-w-0 flex-1 truncate"
            />
            <EventCalendarViewSelect
              calendar={calendar}
              className="control-sm"
            />
          </div>
          <EventCalendar
            calendar={isLoading ? { ...calendar, isLoading } : calendar}
            aria-busy={isLoading || undefined}
            variant="flat"
            fullCalendar={GRID}
            className="min-h-0 flex-1"
          >
            <EventCalendarContent />
          </EventCalendar>
        </div>
      </AppShellContent>
    </>
  )
}
