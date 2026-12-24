import {
  type Room,
  type RoomBooking,
  type RoomFeature,
} from "@/registry/bases/__base__/blocks/resource-timeline-01/lib/room-bookings"
import { getEventTimes } from "@/registry/bases/__base__/lib/event-calendar-model"

// The booking page's rules, free of React and of the clock: which rooms fit,
// whether one is free now, and where the next booking can go.

const MINUTE = 60_000

export type RoomFilter = { seats: number; features: RoomFeature[] }

export function filterRooms(rooms: readonly Room[], filter: RoomFilter) {
  return rooms.filter(
    ({ data }) =>
      data !== undefined &&
      data.seats >= filter.seats &&
      filter.features.every((feature) => data.features.includes(feature))
  )
}

type Span = { start: number; end: number }

/** Each room's bookings as times, in order. */
export function getRoomSpans(
  bookings: readonly RoomBooking[],
  timeZone: string | undefined
): ReadonlyMap<string, Span[]> {
  const spans = new Map<string, Span[]>()
  for (const booking of bookings) {
    const { start, end } = getEventTimes(booking, timeZone)
    for (const id of booking.resourceIds ?? []) {
      const list = spans.get(id) ?? []
      list.push({ start: +start, end: +end })
      spans.set(id, list)
    }
  }
  for (const list of spans.values()) list.sort((a, b) => a.start - b.start)
  return spans
}

export type RoomStatus = { isFree: boolean; until?: Date }

/** Free until its next booking, or busy until a run of them ends. */
export function getRoomStatus(
  spans: readonly Span[] = [],
  now: Date
): RoomStatus {
  let busyUntil: number | undefined
  for (const { start, end } of spans) {
    if (end <= (busyUntil ?? +now)) continue
    if (start > (busyUntil ?? +now)) {
      return busyUntil === undefined
        ? { isFree: true, until: new Date(start) }
        : { isFree: false, until: new Date(busyUntil) }
    }
    busyUntil = end
  }
  return busyUntil === undefined
    ? { isFree: true }
    : { isFree: false, until: new Date(busyUntil) }
}

export type OpenHours = { start: number; end: number }

/** The first moment from `time` that leaves room for a booking before closing. */
export function getOpenStart(time: number, hours: OpenHours, length: number) {
  const day = new Date(time)
  const opens = new Date(time).setHours(hours.start, 0, 0, 0)
  if (time < opens) return opens
  if (time + length <= day.setHours(hours.end, 0, 0, 0)) return time
  const next = new Date(opens)
  return next.setDate(next.getDate() + 1)
}

/** The soonest a room that fits is free for long enough. */
export function findNextOpening({
  rooms,
  spans,
  now,
  slotMinutes,
  minutes,
  hours,
}: {
  rooms: readonly Room[]
  spans: ReadonlyMap<string, readonly Span[]>
  now: Date
  slotMinutes: number
  minutes: number
  hours: OpenHours
}): { roomId: string; start: Date; end: Date } | undefined {
  const slot = slotMinutes * MINUTE
  const length = minutes * MINUTE
  let best: { roomId: string; from: number } | undefined
  for (const room of rooms) {
    if (room.editable === false) continue
    let from = getOpenStart(Math.ceil(+now / slot) * slot, hours, length)
    for (const { start, end } of spans.get(room.id) ?? []) {
      if (end <= from) continue
      if (start >= from + length) break
      from = getOpenStart(Math.ceil(end / slot) * slot, hours, length)
    }
    if (!best || from < best.from) best = { roomId: room.id, from }
  }
  return (
    best && {
      roomId: best.roomId,
      start: new Date(best.from),
      end: new Date(best.from + length),
    }
  )
}
