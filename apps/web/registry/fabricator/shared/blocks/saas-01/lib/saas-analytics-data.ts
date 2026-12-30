// The numbers behind Analytics, made from the day the page opens. Replace
// createAnalytics with a query for the period.

export const PERIODS = [7, 30, 90] as const

export type SaasPeriod = (typeof PERIODS)[number]

const DAY = 86_400_000

/** Seeded, so every visit draws the same charts. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16_807) % 2_147_483_647
    return state / 2_147_483_647
  }
}

export const CITIES = [
  { id: "lon", label: "London", lat: 51.5, lng: -0.1, value: 31 },
  { id: "nyc", label: "New York", lat: 40.7, lng: -74, value: 27 },
  { id: "sfo", label: "San Francisco", lat: 37.8, lng: -122.4, value: 24 },
  { id: "gru", label: "São Paulo", lat: -23.5, lng: -46.6, value: 18 },
  { id: "ber", label: "Berlin", lat: 52.5, lng: 13.4, value: 14 },
  { id: "sin", label: "Singapore", lat: 1.35, lng: 103.8, value: 12 },
  { id: "tyo", label: "Tokyo", lat: 35.7, lng: 139.7, value: 11 },
  { id: "blr", label: "Bengaluru", lat: 13, lng: 77.6, value: 10 },
  { id: "lis", label: "Lisbon", lat: 38.7, lng: -9.1, value: 9 },
  { id: "syd", label: "Sydney", lat: -33.9, lng: 151.2, value: 8 },
  { id: "los", label: "Lagos", lat: 6.5, lng: 3.4, value: 6 },
]

export const ROUTES = [
  ["nyc", "lon"],
  ["sfo", "nyc"],
  ["lon", "ber"],
  ["gru", "lis"],
  ["sin", "lon"],
  ["tyo", "sfo"],
  ["syd", "sin"],
  ["los", "lon"],
  ["blr", "sin"],
] as const

export const FLOW_NODES = [
  { id: "direct", label: "Direct" },
  { id: "partners", label: "Partners" },
  { id: "marketplace", label: "Marketplace" },
  { id: "enterprise", label: "Enterprise" },
  { id: "team", label: "Team" },
  { id: "starter", label: "Starter" },
  { id: "americas", label: "Americas", color: "muted-foreground" },
  { id: "europe", label: "Europe", color: "muted-foreground" },
  { id: "asia", label: "Asia Pacific", color: "muted-foreground" },
]

export const TRAFFIC_SOURCES = {
  search: { label: "Search" },
  direct: { label: "Direct" },
  referral: { label: "Referral" },
  social: { label: "Social" },
  email: { label: "Email" },
}

type TrafficSource = keyof typeof TRAFFIC_SOURCES

type Traffic = { date: string } & Record<TrafficSource, number>

/** A day a row, with a column for each source. */
export function getTrafficCsv(traffic: readonly Traffic[]) {
  const sources = Object.keys(TRAFFIC_SOURCES) as TrafficSource[]
  return [
    ["date", ...sources],
    ...traffic.map((day) => [
      day.date,
      ...sources.map((source) => day[source]),
    ]),
  ]
    .map((row) => row.join(","))
    .join("\n")
}

/** How far the quarter's goals are, in percent. */
export function getGoals(isMerged: boolean) {
  return [
    { goal: "Revenue", value: 92, target: 100 },
    { goal: "New customers", value: 78, target: 100 },
    // Northwind’s renewal is safe once its fix is live.
    { goal: "Renewals", value: isMerged ? 96 : 88, target: 100 },
  ]
}

/** Revenue in thousands of dollars over 30 days. */
const FLOWS: [string, string, number][] = [
  ["direct", "enterprise", 420],
  ["direct", "team", 160],
  ["direct", "starter", 70],
  ["partners", "enterprise", 210],
  ["partners", "team", 90],
  ["marketplace", "team", 120],
  ["marketplace", "starter", 40],
  ["enterprise", "americas", 330],
  ["enterprise", "europe", 210],
  ["enterprise", "asia", 90],
  ["team", "americas", 160],
  ["team", "europe", 140],
  ["team", "asia", 70],
  ["starter", "americas", 60],
  ["starter", "asia", 50],
]

function getTrend(seed: number, isRising: boolean) {
  const random = createRandom(seed)
  return Array.from({ length: 16 }, (_, index) => ({
    week: `Week ${index + 1}`,
    value: Math.round(40 + (isRising ? index : 16 - index) * 3 + random() * 16),
  }))
}

export function createAnalytics(
  /** As `YYYY-MM-DD`. */
  today: string,
  period: SaasPeriod
) {
  const end = Date.parse(`${today}T00:00:00Z`)
  const scale = { 7: 0.26, 30: 1, 90: 2.9 }[period]
  const count = (value: number) =>
    Math.round(value * scale).toLocaleString("en-US")

  const visits = createRandom(5)
  const days = Math.min(period, 60)
  const traffic = Array.from({ length: days }, (_, index) => {
    const date = new Date(end - (days - 1 - index) * DAY)
    const progress = index / days
    return {
      date: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      search: Math.round(3800 + progress * 1500 + visits() * 300),
      direct: Math.round(2500 + visits() * 250),
      referral: Math.round(1250 + progress * 500 + visits() * 150),
      social: Math.round(2500 - progress * 1300 + visits() * 200),
      email: Math.round(500 + (index % 7 === 2 ? 1100 : 0) + visits() * 90),
    }
  })

  const answers = createRandom(11)
  const cases = Array.from({ length: 364 }, (_, index) => {
    const date = new Date(end - (363 - index) * DAY)
    const isWeekend = date.getUTCDay() % 6 === 0
    const isBusy = answers() < (isWeekend ? 0.4 : 0.93)
    const peak = isWeekend ? 12 : 30 + index / 9
    return {
      date: date.toISOString().slice(0, 10),
      value: isBusy ? Math.round(peak * (0.3 + answers())) : 0,
    }
  })

  return {
    revenue: `$${count(1_284_310)}`,
    cities: CITIES.slice(0, 4).map((city) => ({
      ...city,
      revenue: `$${count(city.value * 8200)}`,
      share: city.value / (CITIES[0]?.value ?? 1),
    })),
    figures: [
      {
        label: "New customers",
        value: count(148),
        change: 8.1,
        color: "chart-series-1",
        trend: getTrend(3, true),
      },
      {
        label: "Net retention",
        value: "118%",
        change: 2.4,
        color: "chart-series-7",
        trend: getTrend(8, true),
      },
      {
        label: "Cases solved",
        value: count(2140),
        change: 21.6,
        color: "chart-series-3",
        trend: getTrend(15, true),
      },
      {
        label: "Churn",
        value: "1.8%",
        change: -0.4,
        isGoodWhenUp: false,
        color: "chart-series-2",
        trend: getTrend(22, false),
      },
    ],
    traffic,
    flows: FLOWS.map(([source, target, value]) => ({
      source,
      target,
      value: Math.round(value * 1000 * scale),
    })),
    cases,
  }
}
