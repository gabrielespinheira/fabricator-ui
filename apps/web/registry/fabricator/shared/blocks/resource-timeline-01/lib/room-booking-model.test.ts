import { describe, expect, it } from "bun:test"

import {
  describeRoomStatus,
  filterRooms,
  findNextOpening,
  fitsRoom,
  getOpenStart,
  getRoomSpans,
  getRoomStatus,
} from "@/registry/fabricator/shared/blocks/resource-timeline-01/lib/room-booking-model"
import {
  createRoomBookings,
  type RoomBooking,
  ROOMS,
} from "@/registry/fabricator/shared/blocks/resource-timeline-01/lib/room-bookings"

const at = (time: string) => new Date(`2026-11-16T${time}:00Z`)
const book = (room: string, from: string, to: string): RoomBooking => ({
  id: `${room}-${from}`,
  title: "Booking",
  start: `2026-11-16T${from}:00`,
  end: `2026-11-16T${to}:00`,
  resourceIds: [room],
})
const ALL_DAY = { start: 0, end: 24 }
const getSpans = (...bookings: RoomBooking[]) => getRoomSpans(bookings, "UTC")

describe("filterRooms", () => {
  it("keeps rooms with enough seats and every feature asked for", () => {
    const names = filterRooms(ROOMS, {
      seats: 8,
      features: ["video"],
    }).map(({ title }) => title)
    expect(names).toEqual(["Atlas", "Meridian"])
  })
})

describe("getRoomStatus", () => {
  it("is free until the next booking", () => {
    const spans = getSpans(book("atlas", "11:00", "12:00")).get("atlas")
    expect(getRoomStatus(spans, at("10:00"))).toEqual({
      isFree: true,
      until: at("11:00"),
    })
  })

  it("is busy through bookings that touch or overlap", () => {
    const spans = getSpans(
      book("atlas", "09:30", "10:30"),
      book("atlas", "10:30", "11:00"),
      book("atlas", "13:00", "14:00")
    ).get("atlas")
    expect(getRoomStatus(spans, at("10:00"))).toEqual({
      isFree: false,
      until: at("11:00"),
    })
  })

  it("is free for the day once its bookings are over", () => {
    const spans = getSpans(book("atlas", "09:00", "10:00")).get("atlas")
    expect(getRoomStatus(spans, at("10:00"))).toEqual({ isFree: true })
    expect(getRoomStatus(undefined, at("10:00"))).toEqual({ isFree: true })
  })
})

describe("getOpenStart", () => {
  const local = (day: number, hour: number, minute = 0) =>
    +new Date(2026, 10, day, hour, minute)
  const hours = { start: 7, end: 20 }
  const hour = 60 * 60_000

  it("waits for the rooms to open", () => {
    expect(getOpenStart(local(16, 5, 30), hours, hour)).toBe(local(16, 7))
    expect(getOpenStart(local(16, 12), hours, hour)).toBe(local(16, 12))
  })

  it("moves to the next morning when a booking would run past closing", () => {
    expect(getOpenStart(local(16, 19), hours, hour)).toBe(local(16, 19))
    expect(getOpenStart(local(16, 19, 15), hours, hour)).toBe(local(17, 7))
  })
})

describe("findNextOpening", () => {
  const rooms = ROOMS.filter(({ id }) => id === "atlas" || id === "juniper")

  it("takes the first room free on the next slot", () => {
    expect(
      findNextOpening({
        rooms,
        spans: getSpans(book("atlas", "10:00", "11:00")),
        now: at("10:07"),
        slotMinutes: 15,
        minutes: 60,
        hours: ALL_DAY,
      })
    ).toEqual({ roomId: "juniper", start: at("10:15"), end: at("11:15") })
  })

  it("skips a gap that is too short", () => {
    expect(
      findNextOpening({
        rooms: rooms.slice(0, 1),
        spans: getSpans(
          book("atlas", "10:30", "11:00"),
          book("atlas", "11:15", "12:00")
        ),
        now: at("10:00"),
        slotMinutes: 15,
        minutes: 60,
        hours: ALL_DAY,
      })?.start
    ).toEqual(at("12:00"))
  })

  it("finds nothing without a room", () => {
    expect(
      findNextOpening({
        rooms: [],
        spans: getSpans(),
        now: at("10:00"),
        slotMinutes: 15,
        minutes: 60,
        hours: ALL_DAY,
      })
    ).toBeUndefined()
  })
})

it("starts every sample booking in a room it fits, with no two at once", () => {
  const bookings = createRoomBookings(at("12:00"))
  for (const booking of bookings) {
    const room = ROOMS.find(({ id }) => id === booking.resourceIds?.[0])
    expect(room?.data?.seats).toBeGreaterThanOrEqual(booking.data?.people ?? 0)
  }
  for (const spans of getRoomSpans(bookings, "UTC").values()) {
    spans.forEach((span, index) => {
      const next = spans[index + 1]
      if (next) expect(next.start).toBeGreaterThanOrEqual(span.end)
    })
  }
})

describe("fitsRoom", () => {
  const room = ROOMS.find(({ id }) => id === "juniper")!
  const seats = room.data!.seats

  it("takes as many people as it has seats, and says why it can't", () => {
    const booking = book("juniper", "09:00", "10:00")
    const withPeople = (people: number) =>
      ({ ...booking, data: { people } }) as RoomBooking
    expect(fitsRoom({ event: withPeople(seats), resource: room })).toBe(true)
    expect(fitsRoom({ event: withPeople(seats + 1), resource: room })).toBe(
      `Juniper seats ${seats}`
    )
  })
})

describe("describeRoomStatus", () => {
  it("says until when, or only that it's free", () => {
    const spans = [{ start: +at("11:00"), end: +at("12:00") }]
    expect(describeRoomStatus(spans, at("10:00"))).toStartWith("Free until ")
    expect(describeRoomStatus(spans, at("11:30"))).toStartWith("Busy until ")
    expect(describeRoomStatus(undefined, at("10:00"))).toBe("Free")
  })
})
