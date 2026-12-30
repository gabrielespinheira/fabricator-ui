import {
  formatClock,
  getAgenda,
  getDiffLines,
  NORTHWIND,
  type SaasApp,
  type SaasFile,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

// What Home shows that no app keeps: today's revenue, and what Assist did
// overnight. Replace createDay and NIGHT with your own queries.

/** The hours the day is drawn between. */
export const DAY_START = 6
export const DAY_END = 18

/** The hours written under it. */
export const DAY_HOURS = [6, 9, 12, 15, 18]

export function formatHour(hour: number) {
  return `${((hour + 11) % 12) + 1} ${hour < 12 ? "AM" : "PM"}`
}

/** The sample's clock. Use the time in your app, and move it every minute. */
export const NOW = "09:45"

/** The sample's clock without its half of the day: `9:45`. */
export function formatNow() {
  return dropHalf(formatClock(`0000-00-00T${NOW}`))
}

const dropHalf = (clock: string) => clock.replace(/ [AP]M/, "")

const MONEY = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

export const formatMoney = (value: number) => MONEY.format(value)

const STEP = 15

const toMinutes = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number)
  return hours * 60 + minutes
}

/** Where a time like `14:30` falls across the day, from 0 to 1. */
export function getDayPosition(clock: string) {
  const position =
    (toMinutes(clock) - DAY_START * 60) / ((DAY_END - DAY_START) * 60)
  return Math.min(1, Math.max(0, position))
}

/** How far off a time is: `in 1 h 15 min`. */
export function formatUntil(clock: string, now = NOW) {
  const minutes = toMinutes(clock) - toMinutes(now)
  if (minutes <= 0) return "now"
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `in ${[hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ")}`
}

/** A morning and an afternoon peak, in dollars every quarter of an hour. */
const getUsual = (hour: number) =>
  120 +
  620 * Math.exp(-((hour - 10.6) ** 2) / 3.4) +
  540 * Math.exp(-((hour - 15.2) ** 2) / 3)

export type DayPoint = { time: string; usual: number; today?: number }

/** Revenue through the day: today's up to now, and a usual day's to the end. */
export function createDay(now = NOW) {
  const end = toMinutes(now)
  const points = Array.from(
    { length: ((DAY_END - DAY_START) * 60) / STEP + 1 },
    (_, index): DayPoint => {
      const at = DAY_START * 60 + index * STEP
      const hour = at / 60
      const usual = Math.round(getUsual(hour))
      const lift =
        1.17 + 0.14 * Math.sin(hour * 2.6) + 0.05 * Math.sin(hour * 9)
      return {
        time: `${((Math.floor(hour) + 11) % 12) + 1}:${String(at % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`,
        usual,
        today: at <= end ? Math.round(usual * lift) : undefined,
      }
    }
  )
  const past = points.filter(({ today }) => today !== undefined)
  const total = past.reduce((sum, { today = 0 }) => sum + today, 0)
  const usual = past.reduce((sum, point) => sum + point.usual, 0)
  return { points, total, change: ((total - usual) / usual) * 100 }
}

/** Cases that came in while the team slept, hour by hour. */
export const NIGHT = [
  ["10 PM", 6, 0],
  ["11 PM", 8, 1],
  ["12 AM", 11, 0],
  ["1 AM", 9, 0],
  ["2 AM", 14, 2],
  ["3 AM", 17, 0],
  ["4 AM", 13, 1],
  ["5 AM", 10, 0],
  ["6 AM", 12, 1],
  ["7 AM", 15, 0],
  ["8 AM", 11, 3],
].map(([hour, assist, handed]) => ({
  hour: String(hour),
  assist: Number(assist),
  handed: Number(handed),
}))

export const NIGHT_ANSWERED = NIGHT.reduce((sum, { assist }) => sum + assist, 0)
export const NIGHT_HANDED = NIGHT.reduce((sum, { handed }) => sum + handed, 0)

/** What happened before now, on the same line as the day's meetings. */
export const EARLIER: {
  at: string
  title: string
  detail: string
  app: SaasApp
}[] = [
  {
    at: "06:00",
    title: `${NIGHT_ANSWERED} cases answered`,
    detail: "Assist, overnight",
    app: "support",
  },
]

export type SaasMoment = {
  id: string
  from: string
  to?: string
  title: string
  detail: string
  app: SaasApp
  recordId?: string
  state: "past" | "now" | "next" | "later"
}

/** The day so far and the meetings left in it, on one clock. */
export function getMoments(state: SaasState): SaasMoment[] {
  const agenda = getAgenda(state)
  const clock = (value: string) => value.slice(11, 16)
  const next = agenda.find(({ start }) => clock(start) > NOW)
  return [
    ...EARLIER.map(({ at, ...entry }): SaasMoment => ({
      ...entry,
      id: entry.title,
      from: at,
      state: "past",
    })),
    ...agenda.map((event): SaasMoment => {
      const from = clock(event.start)
      const to = clock(event.end ?? event.start)
      const isNow = from <= NOW && to > NOW
      const time = isNow ? "Now" : dropHalf(formatClock(event.start))
      return {
        id: event.id,
        from,
        to,
        // Short enough for the hour and a half it has.
        title: event.id === NORTHWIND.event ? "Renewal call" : event.title,
        detail: [time, event.location].filter(Boolean).join(", "),
        app: "calendar",
        recordId: event.id,
        state:
          to <= NOW
            ? "past"
            : isNow
              ? "now"
              : event === next
                ? "next"
                : "later",
      }
    }),
  ]
}

/**
 * A few lines of what a file changes, for its preview. Once its fix is merged
 * nothing differs, so the file itself shows.
 */
export function getFilePreview(file: SaasFile | undefined) {
  if (!file) return { lines: [], added: 0 }
  const all = getDiffLines(file.main ?? "", file.saved)
  const changed = all.filter(({ kind }) => kind !== "context")
  return {
    added: changed.filter(({ kind }) => kind === "added").length,
    lines: (changed.length ? changed : all)
      .filter(({ content }) => content.trim() !== "")
      .slice(0, 6),
  }
}
