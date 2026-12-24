"use client"

import {
  type Room,
  type RoomBookingData,
  type RoomData,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import {
  AppShellHeader,
  AppShellHeaderActions,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  type EventCalendarController,
  EventCalendarNavigation,
  EventCalendarToday,
} from "@/registry/bases/__base__/ui/event-calendar"
import {
  type ResourceTimelineController,
  ResourceTimelineNavigation,
  ResourceTimelineToday,
} from "@/registry/bases/__base__/ui/resource-timeline"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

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
  return (
    <AppShellHeader>
      <div className="flex min-w-0 flex-1 items-center gap-(--density-8)">
        <h1
          aria-live="polite"
          className="min-w-0 truncate text-(length:--type-h3-size) leading-(--type-h3-leading) weight-semibold"
        >
          {isRooms ? timeline.title : calendar.title}
        </h1>
        {isPhone ? null : isRooms ? (
          <>
            <ResourceTimelineToday timeline={timeline} size="sm" />
            <ResourceTimelineNavigation
              timeline={timeline}
              className="density-compact"
            />
          </>
        ) : (
          <>
            <EventCalendarToday calendar={calendar} size="sm" />
            <EventCalendarNavigation
              calendar={calendar}
              className="density-compact"
            />
          </>
        )}
        <ToggleGroup
          aria-label="Show"
          size="sm"
          spacing={0}
          value={[mode]}
          onValueChange={([next]) => {
            const option = MODES.find(({ value }) => value === next)
            if (option) onModeChange(option.value)
          }}
          className="ms-auto shrink-0 rounded-(--radius-control) bg-foreground/[0.05]"
        >
          {MODES.map(({ value, label }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="font-normal text-foreground"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <AppShellHeaderActions
        primaryAction={{
          id: "book",
          label: opening ? `Book ${opening.title}` : "Book a room",
          disabled: !opening,
          onSelect: onBook,
          icon: (
            <IconPlaceholder
              lucide="PlusIcon"
              tabler="IconPlus"
              hugeicons="PlusSignIcon"
              phosphor="PlusIcon"
              remixicon="RiAddLine"
            />
          ),
        }}
      />
    </AppShellHeader>
  )
}
