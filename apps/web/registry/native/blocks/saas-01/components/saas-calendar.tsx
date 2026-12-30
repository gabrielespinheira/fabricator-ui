import * as React from "react"
import { ScrollView, View } from "react-native"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { EVENT_CALENDARS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-calendar-data"
import { getRoomConflict } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  SaasHeader,
  SaasPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useAppShell } from "@/registry/native/ui/app-shell"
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
} from "@/registry/native/ui/event-calendar"

const SETTINGS = { weekStartsOn: 1 } as const

export function SaasCalendar() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("calendar")
  const { size } = useAppShell()
  const { width, onLayout } = useContentWidth()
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
    calendars: EVENT_CALENDARS,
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
      <SaasPage onLayout={onLayout} className="flex-row">
        {reaches(width, "4xl") ? (
          <ScrollView
            accessibilityLabel="Calendars"
            alwaysBounceVertical={false}
            // Seven days of the size a finger needs, and the padding.
            className="w-[calc(var(--density-40)*7+var(--density-16)*2)] shrink-0 grow-0"
            contentContainerClassName="gap-(--density-gap-24) px-(--density-16) pb-(--density-16)"
          >
            <EventCalendarMiniMonth calendar={calendar} />
            <EventCalendarSources calendar={calendar} />
          </ScrollView>
        ) : null}
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-(--density-gap-8) px-(--density-8) pb-(--density-8)">
            <EventCalendarToday calendar={calendar} size="sm" />
            {/* A phone swipes between days instead. */}
            {isPhone ? null : <EventCalendarNavigation calendar={calendar} />}
            <EventCalendarTitle
              calendar={calendar}
              className="min-w-0 flex-1"
            />
            <EventCalendarViewSelect calendar={calendar} />
          </View>
          <EventCalendar
            calendar={isLoading ? { ...calendar, isLoading } : calendar}
            variant="flat"
            className="min-h-0 flex-1"
          >
            <EventCalendarContent />
          </EventCalendar>
        </View>
      </SaasPage>
    </>
  )
}
