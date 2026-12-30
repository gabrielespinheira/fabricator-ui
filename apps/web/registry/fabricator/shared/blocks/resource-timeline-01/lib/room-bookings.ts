import {
  type CalendarEvent,
  type CalendarSource,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { type TimelineResource } from "@/registry/bases/__base__/lib/resource-timeline-model"

// The rooms, who booked them today, and you. Replace with your own data: the
// page reads nothing else.

export type RoomFeature = "screen" | "video" | "whiteboard"

export type RoomData = {
  floor: string
  seats: number
  features: RoomFeature[]
}

export type Room = TimelineResource<RoomData>

export type RoomBookingData = { people: number; bookedBy: string }

export type RoomBooking = CalendarEvent<RoomBookingData>

export const ROOM_BOOKING_ACCOUNT = {
  name: "Ada Lindqvist",
  email: "ada@acme.com",
}

export const ROOM_FEATURES: { id: RoomFeature; label: string }[] = [
  { id: "screen", label: "Screen" },
  { id: "video", label: "Video call" },
  { id: "whiteboard", label: "Whiteboard" },
]

/** Your bookings can move; everyone else's are there to plan around. */
export const ROOM_CALENDARS: CalendarSource[] = [
  { id: "mine", name: "My bookings", color: "blue" },
  { id: "team", name: "Everyone else", color: "gray", editable: false },
]

const room = (
  id: string,
  title: string,
  floor: string,
  seats: number,
  features: RoomFeature[]
): Room => ({ id, title, data: { floor, seats, features } })

export const ROOMS: Room[] = [
  room("atlas", "Atlas", "First floor", 12, ["screen", "video", "whiteboard"]),
  room("juniper", "Juniper", "First floor", 6, ["screen", "video"]),
  room("cedar", "Cedar", "First floor", 4, ["whiteboard"]),
  room("booth", "Phone booth", "First floor", 1, ["video"]),
  room("meridian", "Meridian", "Second floor", 20, [
    "screen",
    "video",
    "whiteboard",
  ]),
  room("harbor", "Harbor", "Second floor", 8, ["screen", "whiteboard"]),
  room("quill", "Quill", "Second floor", 4, ["screen"]),
  room("workshop", "Workshop", "Third floor", 16, ["screen", "whiteboard"]),
  room("studio", "Studio", "Third floor", 6, ["screen", "video"]),
  room("nook", "Nook", "Third floor", 2, ["video"]),
]

type Row = [
  title: string,
  room: string,
  from: string,
  to: string,
  people: number,
  bookedBy?: string,
]

/** A booking with nobody named is yours. */
const TODAY: Row[] = [
  ["Design review", "atlas", "09:00", "10:30", 9, "Mateo Silva"],
  ["Sprint planning", "atlas", "11:00", "12:30", 10],
  ["Customer call", "atlas", "14:00", "15:00", 5, "Priya Nair"],
  ["Team standup", "juniper", "09:30", "10:00", 6],
  ["Interview", "juniper", "13:00", "14:00", 3, "Noah Kim"],
  ["Pricing", "juniper", "15:30", "16:30", 4, "Priya Nair"],
  ["1:1 with Noah", "cedar", "10:00", "10:30", 2],
  ["Copy edit", "cedar", "14:00", "16:00", 3, "Lena Fischer"],
  ["Support call", "booth", "11:00", "11:30", 1, "Omar Haddad"],
  ["All hands", "meridian", "10:00", "11:00", 18, "Lena Fischer"],
  ["Board prep", "meridian", "13:30", "16:00", 7, "Mateo Silva"],
  ["Roadmap", "harbor", "09:00", "11:00", 6, "Omar Haddad"],
  ["Hiring sync", "harbor", "15:00", "15:45", 4],
  ["Budget", "quill", "12:00", "13:00", 3, "Noah Kim"],
  ["Prototype day", "workshop", "10:00", "17:00", 12, "Priya Nair"],
  ["Podcast", "studio", "11:00", "13:00", 3, "Lena Fischer"],
  ["Focus time", "nook", "09:00", "12:00", 1, "Omar Haddad"],
]

const pad = (value: number) => String(value).padStart(2, "0")

export function createRoomBookings(today: Date): RoomBooking[] {
  const day = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  return TODAY.map(([title, roomId, from, to, people, bookedBy], index) => ({
    id: `booking-${index}`,
    title,
    start: `${day}T${from}:00`,
    end: `${day}T${to}:00`,
    calendarId: bookedBy ? "team" : "mine",
    resourceIds: [roomId],
    description: `${people} ${people === 1 ? "person" : "people"}, booked by ${bookedBy ?? ROOM_BOOKING_ACCOUNT.name}`,
    data: { people, bookedBy: bookedBy ?? ROOM_BOOKING_ACCOUNT.name },
  }))
}
