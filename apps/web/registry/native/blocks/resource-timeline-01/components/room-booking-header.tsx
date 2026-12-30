import { PlusIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type Room,
  type RoomBookingData,
  type RoomData,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import {
  AppShellHeader,
  AppShellHeaderActions,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { DensityProvider } from "@/registry/native/ui/density"
import {
  type EventCalendarController,
  EventCalendarNavigation,
  EventCalendarToday,
} from "@/registry/native/ui/event-calendar"
import {
  type ResourceTimelineController,
  ResourceTimelineNavigation,
  ResourceTimelineToday,
} from "@/registry/native/ui/resource-timeline"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

/** Every room for a day, or your own bookings through the week. */
export type RoomBookingMode = "rooms" | "mine"

const MODES: { value: RoomBookingMode; label: string }[] = [
  { value: "rooms", label: "Rooms" },
  { value: "mine", label: "My week" },
]

export type RoomTimeline = ResourceTimelineController<RoomBookingData, RoomData>

/** The page's one row: the period, the ways through time, and Book a room. */
export function RoomBookingHeader({
  timeline,
  calendar,
  mode,
  opening,
  onModeChange,
  onBook,
}: {
  timeline: RoomTimeline
  calendar: EventCalendarController<RoomBookingData>
  mode: RoomBookingMode
  /** The room Book a room starts with. */
  opening: Room | undefined
  onModeChange: (mode: RoomBookingMode) => void
  onBook: () => void
}) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const isRooms = mode === "rooms"
  const { open, isMobile } = useSidebar()
  return (
    // An open sidebar has the toggle in its own header.
    <AppShellHeader trigger={open && !isMobile ? "never" : "auto"}>
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        <View
          role="heading"
          accessibilityLiveRegion="polite"
          className="min-w-0 shrink"
        >
          <Text variant="h3" weight="semibold" numberOfLines={1}>
            {isRooms ? timeline.title : calendar.title}
          </Text>
        </View>
        {isPhone ? null : (
          <DensityProvider density="compact">
            {isRooms ? (
              <>
                <ResourceTimelineToday
                  timeline={timeline}
                  size="sm"
                  className="shrink-0"
                />
                <ResourceTimelineNavigation
                  timeline={timeline}
                  className="shrink-0"
                />
              </>
            ) : (
              <>
                <EventCalendarToday
                  calendar={calendar}
                  size="sm"
                  className="shrink-0"
                />
                <EventCalendarNavigation
                  calendar={calendar}
                  className="shrink-0"
                />
              </>
            )}
          </DensityProvider>
        )}
        <ToggleGroup
          accessibilityLabel="Show"
          size="sm"
          spacing={0}
          value={[mode]}
          onValueChange={([next]) => {
            const option = MODES.find(({ value }) => value === next)
            if (option) onModeChange(option.value)
          }}
          className="ms-auto shrink-0 rounded-(--radius-control) bg-foreground/5"
        >
          {MODES.map(({ value, label }) => (
            <ToggleGroupItem key={value} value={value}>
              <Text weight="regular" tone="default">
                {label}
              </Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </View>
      <AppShellHeaderActions
        primaryAction={{
          id: "book",
          label: opening ? `Book ${opening.title}` : "Book a room",
          disabled: !opening,
          onSelect: onBook,
          icon: PlusIcon,
        }}
      />
    </AppShellHeader>
  )
}
