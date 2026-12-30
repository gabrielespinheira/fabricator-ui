import { ROOMS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type CalendarEvent,
  type CalendarSource,
} from "@/registry/bases/__base__/lib/event-calendar-model"

// The calendars Calendar and Rooms show, over the same events.

export const EVENT_CALENDARS: CalendarSource[] = [
  { id: "mine", name: "Ada Lovelace", color: "blue" },
  { id: "team", name: "Product team", color: "green" },
  { id: "personal", name: "Personal", color: "orange" },
]

/** Bookings by the people you work with move; everyone else's stay put. */
export const ROOM_CALENDARS: CalendarSource[] = [
  { id: "mine", name: "Yours", color: "blue" },
  { id: "team", name: "Product team", color: "green" },
  { id: "others", name: "Everyone else", color: "gray", editable: false },
]

export const ROOM_HOURS = { start: 8, end: 18 }

export type RoomData = { seats: number; floor: string }

export const ROOM_RESOURCES = ROOMS.map(({ id, name, seats, floor }) => ({
  id,
  title: name,
  data: { seats, floor },
}))

/** Calendar shows the room by name, so the name follows the booking. */
export function nameRooms(events: CalendarEvent[]): CalendarEvent[] {
  return events.map((event) => {
    const room = ROOMS.find(({ id }) => id === event.resourceIds?.[0])
    return room ? { ...event, location: room.name } : event
  })
}
