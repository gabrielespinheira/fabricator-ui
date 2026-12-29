import * as React from "react"
import {
  CalendarArrowUpIcon,
  CalendarDaysIcon,
  ClockIcon,
  HashIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { type CalendarAppEventData } from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import { getPeriodTitle } from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import { getViewLabel } from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  CalendarAppChoice,
  CalendarAppDateButton,
  CalendarAppViewOptions,
} from "@/registry/native/blocks/calendar-app-01/components/calendar-app-controls"
import { CALENDAR_APP_EVENT_PANEL } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-event-panel"
import { useContentWidth } from "@/registry/native/hooks/use-content-width"
import {
  AppShellHeader,
  AppShellHeaderActions,
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { DensityProvider } from "@/registry/native/ui/density"
import {
  type EventCalendarController,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarToday,
  EventCalendarViewSelect,
} from "@/registry/native/ui/event-calendar"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

/** The website's `@min-[36rem]`: from here the views are tabs, not a select. */
const TABS_FROM = 36 * 16

/**
 * The page's one row: the period as its heading, the ways through time, the
 * view, and Create. A narrow row swaps the view's tabs for a select; a phone
 * leaves moving between days to the week strip and swiping.
 */
export function CalendarAppHeader({
  calendar,
  now,
  onCreate,
}: {
  calendar: EventCalendarController<CalendarAppEventData>
  now: Date | undefined
  onCreate: () => void
}) {
  const { size } = useAppShell()
  const { state, isMobile } = useSidebar()
  const row = useContentWidth()
  const isPhone = size === "phone"
  // The sidebar's month is the date picker while it shows.
  const hasDateButton = isMobile || state === "collapsed"
  const hasTabs = row.width >= TABS_FROM
  const title = now
    ? getPeriodTitle({
        title: calendar.title,
        view: calendar.view,
        range: calendar.range,
        now,
        isPhone,
        locale: calendar.locale,
        timeZone: calendar.timeZone,
      })
    : ""
  const { settings, setSettings } = calendar

  return (
    // The sidebar's own header has its toggle while it shows.
    <AppShellHeader trigger={hasDateButton ? "auto" : "never"}>
      <View
        onLayout={row.onLayout}
        className="min-w-0 flex-1 flex-row items-center gap-(--density-8)"
      >
        <View
          role="heading"
          accessibilityLiveRegion="polite"
          className="min-w-0 shrink flex-row items-center"
        >
          {hasDateButton ? (
            <CalendarAppDateButton title={title}>
              {(close) => (
                <EventCalendarMiniMonth
                  calendar={calendar}
                  onDateSelect={close}
                />
              )}
            </CalendarAppDateButton>
          ) : (
            <Text variant="h3" weight="semibold" numberOfLines={1}>
              {title}
            </Text>
          )}
        </View>
        <EventCalendarToday
          calendar={calendar}
          size={isPhone ? "default" : "sm"}
          className={isPhone ? "ms-auto shrink-0" : "shrink-0"}
        />
        {isPhone ? null : (
          <DensityProvider density="compact">
            <EventCalendarNavigation
              calendar={calendar}
              className="me-auto shrink-0"
            />
          </DensityProvider>
        )}
        {hasTabs ? (
          <DensityProvider density="compact">
            <CalendarAppChoice
              label="View"
              options={calendar.views.map((view) => ({
                value: view,
                label: getViewLabel(view, calendar.days),
              }))}
              value={calendar.view}
              onValueChange={calendar.setView}
              className="shrink-0"
            />
          </DensityProvider>
        ) : isPhone ? (
          <EventCalendarViewSelect calendar={calendar} className="min-w-0" />
        ) : (
          <DensityProvider density="compact">
            <EventCalendarViewSelect calendar={calendar} className="min-w-0" />
          </DensityProvider>
        )}
      </View>
      <AppShellHeaderActions
        primaryAction={{
          id: "create",
          label: "Create event",
          onSelect: onCreate,
          icon: PlusIcon,
        }}
        menuLabel="Calendar options"
        menu={
          <CalendarAppViewOptions
            options={[
              {
                id: "weekends",
                label: "Show weekends",
                icon: CalendarDaysIcon,
                isOn: settings.showWeekends,
                onChange: (showWeekends) => setSettings({ showWeekends }),
              },
              {
                id: "week-numbers",
                label: "Show week numbers",
                icon: HashIcon,
                isOn: settings.showWeekNumbers,
                onChange: (showWeekNumbers) => setSettings({ showWeekNumbers }),
              },
              {
                id: "monday",
                label: "Start the week on Monday",
                icon: CalendarArrowUpIcon,
                isOn: settings.weekStartsOn === 1,
                onChange: (isMonday) =>
                  setSettings({ weekStartsOn: isMonday ? 1 : 0 }),
              },
              {
                id: "24-hour",
                label: "24-hour time",
                icon: ClockIcon,
                isOn: settings.hourCycle === "h23",
                onChange: (is24Hour) =>
                  setSettings({ hourCycle: is24Hour ? "h23" : "h12" }),
              },
            ]}
          />
        }
      />
      {/* On a phone an event opens its own drawer. */}
      {isPhone ? null : (
        <AppShellPanelTrigger panel={CALENDAR_APP_EVENT_PANEL} />
      )}
    </AppShellHeader>
  )
}
