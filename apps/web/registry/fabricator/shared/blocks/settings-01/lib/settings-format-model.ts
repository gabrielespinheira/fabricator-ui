// How dates, times and money read for a workspace, for the examples beside
// the settings that change them.

export type NumberStyle = "comma" | "period" | "space" | "apostrophe"

// The locale that writes numbers this way.
const NUMBER_LOCALES: Record<NumberStyle, string> = {
  comma: "en-US",
  period: "de-DE",
  space: "fr-FR",
  apostrophe: "de-CH",
}

export const NUMBER_STYLES: { value: NumberStyle; label: string }[] = [
  { value: "comma", label: "1,234.56" },
  { value: "period", label: "1.234,56" },
  { value: "space", label: "1 234,56" },
  { value: "apostrophe", label: "1’234.56" },
]

export function isNumberStyle(value: unknown): value is NumberStyle {
  return NUMBER_STYLES.some((style) => style.value === value)
}

export function formatAmount(
  amount: number,
  { currency, numberStyle }: { currency: string; numberStyle: NumberStyle }
) {
  return new Intl.NumberFormat(NUMBER_LOCALES[numberStyle], {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(amount)
}

export function formatLongDate(
  iso: string,
  language: string,
  timeZone: string
) {
  return new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(new Date(iso))
}

export function formatTimeIn(timeZone: string, iso: string, language = "en") {
  return new Intl.DateTimeFormat(language, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso))
}

/** "Lisbon" for "Europe/Lisbon", "New York" for "America/New_York". */
export function getZoneCity(timeZone: string) {
  return (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ")
}

// "11/24/2026, 19:50", as en-US writes a 24-hour date and time.
const WALL_CLOCK = /(\d+)\/(\d+)\/(\d+),?\s+(\d+):(\d+)/

/**
 * Minutes the zone's clock is ahead of UTC at that moment: 330 in Kolkata.
 * React Native has no "longOffset" time zone names, so it compares the clocks.
 */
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

/** "+05:30", for a list that sorts by distance from UTC. */
export function getZoneOffset(timeZone: string, iso: string) {
  const minutes = getZoneOffsetMinutes(timeZone, iso)
  const size = Math.abs(minutes)
  const hours = String(Math.floor(size / 60)).padStart(2, "0")
  const rest = String(size % 60).padStart(2, "0")
  return `${minutes < 0 ? "-" : "+"}${hours}:${rest}`
}

export type ZoneOption = { value: string; label: string; detail: string }

export function getZoneOptions(
  zones: readonly string[],
  iso: string
): ZoneOption[] {
  const minutes = new Map(
    zones.map((zone) => [zone, getZoneOffsetMinutes(zone, iso)])
  )
  return [...zones]
    .sort(
      (a, b) =>
        (minutes.get(a) ?? 0) - (minutes.get(b) ?? 0) || a.localeCompare(b)
    )
    .map((zone) => ({
      value: zone,
      label: getZoneCity(zone),
      detail: formatTimeIn(zone, iso),
    }))
}
