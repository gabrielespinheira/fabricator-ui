// How Detour replans a day. Times are minutes since midnight.

export type Stop = {
  id: string
  minutes: number
  /** When it can start, and when it has to be over. */
  opens: number
  closes: number
  isOutdoors?: boolean
  isMeal?: boolean
  /** A booking or a sunset: it happens then, or not at all. */
  startsAt?: number
}

export type PlannedStop = { id: string; startsAt: number | null }

const TRAVEL = 30
const STEP = 15

/**
 * Walk through the day and take the first stop that fits: open, dry when it
 * is outdoors, and over in time for the next booking. A meal goes first once
 * its place is open. What fits nowhere waits for tomorrow, with no time.
 */
export function planDay(
  stops: readonly Stop[],
  { leavesAt, rainUntil = 0 }: { leavesAt: number; rainUntil?: number }
): PlannedStop[] {
  const waiting = stops.filter(({ startsAt }) => startsAt === undefined)
  const booked = stops.filter(({ startsAt }) => startsAt !== undefined)
  const firstBooking = Math.min(
    ...booked.map(({ startsAt }) => startsAt ?? Infinity)
  )
  const planned: { id: string; startsAt: number }[] = booked.map(
    ({ id, startsAt = 0 }) => ({ id, startsAt })
  )

  let now = leavesAt
  while (waiting.length > 0 && now < firstBooking) {
    const fits = waiting.filter(
      ({ minutes, opens, closes, isOutdoors }) =>
        now >= opens &&
        now + minutes <= closes &&
        now + minutes + TRAVEL <= firstBooking &&
        (!isOutdoors || now >= rainUntil)
    )
    const next = fits.find(({ isMeal }) => isMeal) ?? fits[0]
    if (!next) {
      now += STEP
      continue
    }
    planned.push({ id: next.id, startsAt: now })
    waiting.splice(waiting.indexOf(next), 1)
    now += next.minutes + TRAVEL
  }

  return [
    ...planned.sort((a, b) => a.startsAt - b.startsAt),
    ...waiting.map(({ id }) => ({ id, startsAt: null })),
  ]
}

export function formatTime(minutes: number) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0")
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`
}
