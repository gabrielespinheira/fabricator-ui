"use client"

import * as React from "react"

import { type RoomFilter } from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-booking-model"
import {
  ROOM_BOOKING_ACCOUNT,
  ROOM_FEATURES,
  type RoomBookingData,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  type EventCalendarController,
  EventCalendarMiniMonth,
} from "@/registry/bases/__base__/ui/event-calendar"
import { Field, FieldLabel } from "@/registry/bases/__base__/ui/field"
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
} from "@/registry/bases/__base__/ui/sidebar"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"
import { UserMenu } from "@/registry/bases/__base__/ui/user-menu"

const SEATS = [
  { value: 1, label: "Any" },
  { value: 4, label: "4+" },
  { value: 8, label: "8+" },
  { value: 16, label: "16+" },
]

/** A day to look at, and what the room needs. */
export function RoomBookingSidebar({
  calendar,
  filter,
  onFilterChange,
}: {
  calendar: EventCalendarController<RoomBookingData>
  filter: RoomFilter
  onFilterChange: (filter: RoomFilter) => void
}) {
  const id = React.useId()
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <Sidebar variant="inset">
      <SidebarHeader
        role="banner"
        className="flex-row items-center gap-(--density-8) ps-(--density-16)"
      >
        <span
          aria-hidden
          className="flex size-(--density-24) shrink-0 items-center justify-center rounded-(--radius-control) bg-primary text-(length:--type-sm-size) leading-(--type-sm-leading) weight-semibold text-primary-foreground"
        >
          A
        </span>
        <span className="truncate text-(length:--type-lg-size) leading-(--type-lg-leading) weight-semibold">
          Acme Inc
        </span>
        <SidebarTrigger className="ms-auto" />
      </SidebarHeader>
      <SidebarContent role="complementary" aria-label="Find a room">
        <SidebarGroup>
          <SidebarGroupContent className="flex justify-center">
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
              aria-label="Seats"
              size="sm"
              spacing={0}
              value={[String(filter.seats)]}
              onValueChange={([next]) => {
                const option = SEATS.find(({ value }) => String(value) === next)
                if (option) onFilterChange({ ...filter, seats: option.value })
              }}
              className="w-full rounded-(--radius-control) bg-foreground/[0.05]"
            >
              {SEATS.map(({ value, label }) => (
                <ToggleGroupItem
                  key={value}
                  value={String(value)}
                  className="min-w-0 flex-1 font-normal text-foreground"
                >
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Equipment</SidebarGroupLabel>
          <SidebarGroupContent role="group" aria-label="Equipment">
            {ROOM_FEATURES.map((feature) => (
              <Field
                key={feature.id}
                orientation="horizontal"
                className="h-(--density-30) rounded-(--radius-control) px-(--density-8) hover:bg-hover pointer-coarse:h-11"
              >
                <Checkbox
                  id={`${id}-${feature.id}`}
                  checked={filter.features.includes(feature.id)}
                  onCheckedChange={(isChecked) =>
                    onFilterChange({
                      ...filter,
                      features: isChecked
                        ? [...filter.features, feature.id]
                        : filter.features.filter((item) => item !== feature.id),
                    })
                  }
                />
                <FieldLabel
                  htmlFor={`${id}-${feature.id}`}
                  className="my-0 flex-1 py-0 leading-(--density-30) font-normal pointer-coarse:leading-11"
                >
                  {feature.label}
                </FieldLabel>
              </Field>
            ))}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={ROOM_BOOKING_ACCOUNT}>
          <DropdownMenuGroup>
            <DropdownMenuItem>Account</DropdownMenuItem>
            <DropdownMenuItem>Sign out</DropdownMenuItem>
          </DropdownMenuGroup>
        </UserMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
