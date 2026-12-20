// A time zone's distance from UTC, from the plain date and time Intl formats
// on every engine (lib/settings-format-model says why).

// "11/24/2026, 19:50", as en-US writes a 24-hour date and time.
const WALL_CLOCK = /(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+)/

/** Minutes the zone's clock is ahead of UTC at that moment: 330 in Kolkata. */
export function getZoneOffsetMinutes(timeZone: string, iso: string) {
  const date = new Date(iso)
  const text = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
  const match = WALL_CLOCK.exec(text)
  if (!match) return 0
  const [month = 1, day = 1, year = 1970, hour = 0, minute = 0] = match
    .slice(1)
    .map(Number)
  // Some engines write midnight as 24.
  const wall = Date.UTC(year, month - 1, day, hour % 24, minute)
  const utc = Math.floor(date.getTime() / 60_000) * 60_000
  return Math.round((wall - utc) / 60_000)
}

/** "+05:30" for 330, "-10:00" for -600. */
export function formatZoneOffset(minutes: number) {
  const size = Math.abs(minutes)
  const hours = String(Math.floor(size / 60)).padStart(2, "0")
  const rest = String(size % 60).padStart(2, "0")
  return `${minutes < 0 ? "-" : "+"}${hours}:${rest}`
}
