// The month to jump from, the calendars to show and hide, what is up next and
// the person's menu. A phone opens it from the header; a tablet starts it
// closed, as the website does, so the week keeps the width.
import * as React from "react"
import {
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  CALENDAR_APP_ACCOUNT,
  type CalendarAppCalendar,
  type CalendarAppEventData,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import {
  CalendarAppAddCalendar,
  notifyCalendarApp,
} from "@/registry/native/blocks/calendar-app-01/components/calendar-app-controls"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import {
  type EventCalendarController,
  EventCalendarMiniMonth,
  EventCalendarSources,
} from "@/registry/native/ui/event-calendar"
import {
  ChipPaletteContext,
  ChipPaletteProvider,
} from "@/registry/native/ui/event-calendar-event"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { UserMenu } from "@/registry/native/ui/user-menu"

const GROUPS: { id: CalendarAppCalendar["group"]; label: string }[] = [
  { id: "mine", label: "My calendars" },
  { id: "other", label: "Other calendars" },
]

/**
 * A calendar's colour as a dot, in the scheme's fill. It reads the colour
 * from the nearest ChipPaletteProvider: every surface that shows dots has one.
 */
export function CalendarAppDot({
  color,
}: {
  color: CalendarAppCalendar["color"]
}) {
  const resolve = React.use(ChipPaletteContext)
  const fill = resolve?.(color).fill
  return (
    <View
      aria-hidden
      className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
      style={fill ? { backgroundColor: fill } : undefined}
    />
  )
}

export type CalendarAppUpNext = {
  title: string
  startsIn: string
  color: CalendarAppCalendar["color"]
  onOpen: () => void
}

export function CalendarAppSidebar({
  calendar,
  calendars,
  colleagues,
  upNext,
  onAddCalendar,
  onSignOut,
}: {
  calendar: EventCalendarController<CalendarAppEventData>
  calendars: CalendarAppCalendar[]
  /** Calendars that can still be added. */
  colleagues: CalendarAppCalendar[]
  /** Left out while the panel beside the week already shows it. */
  upNext: CalendarAppUpNext | undefined
  onAddCalendar: (id: string) => void
  onSignOut: () => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  // Each group is the calendar's own source list over some of its
  // calendars: the checkboxes show and hide their events in the grid.
  const groups = GROUPS.map((group) => {
    const ids = new Set(
      calendars.filter((item) => item.group === group.id).map((item) => item.id)
    )
    return {
      ...group,
      calendar: {
        ...calendar,
        calendars: calendar.calendars.filter((item) => ids.has(item.id)),
      },
    }
  })

  return (
    <Sidebar variant="inset">
      <SidebarHeader className="flex-row items-center gap-(--density-8) ps-(--density-16)">
        <View
          aria-hidden
          className="size-(--density-24) shrink-0 items-center justify-center rounded-(--radius-control) bg-primary"
        >
          <Text
            variant="sm"
            weight="semibold"
            className="text-primary-foreground"
          >
            A
          </Text>
        </View>
        <Text
          variant="lg"
          weight="semibold"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          Acme Inc
        </Text>
        {/* A phone's sheet closes by its own handle and the page behind it. */}
        {isMobile ? null : <SidebarTrigger className="shrink-0" />}
      </SidebarHeader>
      <SidebarContent accessibilityLabel="Calendars">
        <ChipPaletteProvider>
          <SidebarGroup>
            <SidebarGroupContent className="items-center">
              <EventCalendarMiniMonth
                calendar={calendar}
                onDateSelect={() => {
                  if (isMobile) setOpenMobile(false)
                }}
              />
            </SidebarGroupContent>
          </SidebarGroup>
          {groups.map((group) => (
            <SidebarGroup key={group.id}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <EventCalendarSources
                  calendar={group.calendar}
                  accessibilityLabel={group.label}
                  className="px-(--density-8)"
                />
                {group.id === "other" && colleagues.length > 0 ? (
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <CalendarAppAddCalendar
                        options={colleagues.map(({ id, name, color }) => ({
                          id,
                          name,
                          media: <CalendarAppDot color={color} />,
                        }))}
                        onAdd={onAddCalendar}
                      />
                    </SidebarMenuItem>
                  </SidebarMenu>
                ) : null}
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </ChipPaletteProvider>
      </SidebarContent>
      <SidebarFooter>
        {upNext ? (
          <ChipPaletteProvider>
            <SidebarMenu accessibilityLabel="Up next">
              <SidebarMenuItem>
                <SidebarMenuButton
                  accessibilityLabel={`${upNext.title}, up next, ${upNext.startsIn}`}
                  className="h-auto items-start py-(--density-8)"
                  onPress={() => {
                    if (isMobile) setOpenMobile(false)
                    upNext.onOpen()
                  }}
                >
                  <View className="h-(--density-20) w-(--density-16) shrink-0 items-center justify-center">
                    <CalendarAppDot color={upNext.color} />
                  </View>
                  <View className="min-w-0 flex-1 gap-(--density-4)">
                    <Text weight="medium" tone="default" numberOfLines={1}>
                      {upNext.title}
                    </Text>
                    <Text variant="sm" tone="muted" tabular numberOfLines={1}>
                      {`Up next, ${upNext.startsIn}`}
                    </Text>
                  </View>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </ChipPaletteProvider>
        ) : null}
        <UserMenu user={CALENDAR_APP_ACCOUNT}>
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() => notifyCalendarApp("Your account opens here.")}
            >
              <UserIcon />
              Account
            </DropdownMenuItem>
            <DropdownMenuItem
              onPress={() => notifyCalendarApp("Calendar settings open here.")}
            >
              <SettingsIcon />
              Calendar settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onPress={onSignOut}>
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
