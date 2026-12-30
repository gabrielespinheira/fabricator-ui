import { LogOutIcon, UserIcon } from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"

import { type RoomFilter } from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-booking-model"
import {
  ROOM_BOOKING_ACCOUNT,
  ROOM_FEATURES,
  type RoomBookingData,
  type RoomFeature,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/native/ui/dropdown-menu"
import {
  type EventCalendarController,
  EventCalendarMiniMonth,
} from "@/registry/native/ui/event-calendar"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"
import { UserMenu } from "@/registry/native/ui/user-menu"

const SEATS = [
  { value: 1, label: "Any" },
  { value: 4, label: "4+" },
  { value: 8, label: "8+" },
  { value: 16, label: "16+" },
]

/** One piece of equipment. The whole row is the target, and one checkbox. */
function RoomFeatureRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <Pressable
      role="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onCheckedChange(!checked)}
      className="h-11 flex-row items-center gap-(--density-8) rounded-(--radius-control) px-(--density-8) active:bg-hover"
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Checkbox checked={checked} />
      </View>
      <Text tone="default" className="min-w-0 flex-1">
        {label}
      </Text>
    </Pressable>
  )
}

/** A day to look at, and what the room needs. */
export function RoomBookingSidebar({
  calendar,
  filter,
  onFilterChange,
  onSignOut,
}: {
  calendar: EventCalendarController<RoomBookingData>
  filter: RoomFilter
  onFilterChange: (filter: RoomFilter) => void
  onSignOut: () => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const toggleFeature = (id: RoomFeature, isNeeded: boolean) =>
    onFilterChange({
      ...filter,
      features: isNeeded
        ? [...filter.features, id]
        : filter.features.filter((item) => item !== id),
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
      <SidebarContent accessibilityLabel="Find a room">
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
        <SidebarGroup>
          <SidebarGroupLabel>Seats</SidebarGroupLabel>
          <SidebarGroupContent className="px-(--density-8)">
            <ToggleGroup
              accessibilityLabel="Seats"
              size="sm"
              spacing={0}
              value={[String(filter.seats)]}
              onValueChange={([next]) => {
                const option = SEATS.find(({ value }) => String(value) === next)
                if (option) onFilterChange({ ...filter, seats: option.value })
              }}
              className="self-stretch rounded-(--radius-control) bg-foreground/5"
            >
              {SEATS.map(({ value, label }) => (
                <ToggleGroupItem
                  key={value}
                  value={String(value)}
                  className="min-w-0 flex-1"
                >
                  <Text weight="regular" tone="default">
                    {label}
                  </Text>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Equipment</SidebarGroupLabel>
          <SidebarGroupContent role="group" accessibilityLabel="Equipment">
            {ROOM_FEATURES.map(({ id, label }) => (
              <RoomFeatureRow
                key={id}
                label={label}
                checked={filter.features.includes(id)}
                onCheckedChange={(isNeeded) => toggleFeature(id, isNeeded)}
              />
            ))}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={ROOM_BOOKING_ACCOUNT}>
          <DropdownMenuGroup>
            <DropdownMenuItem
              onPress={() => toast.add({ title: "Your account opens here." })}
            >
              <UserIcon />
              Account
            </DropdownMenuItem>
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
