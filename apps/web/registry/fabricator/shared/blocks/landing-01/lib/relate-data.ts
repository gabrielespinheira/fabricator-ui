// The page's sample content: one customer, Harbor & Pine, and the people who
// look after them. Replace it with your product's own story.

function portrait(id: string) {
  return `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`
}

export const PEOPLE = {
  priya: {
    name: "Priya Nair",
    role: "Operations lead, Harbor & Pine",
    image: portrait("1580489944761-15a19d654956"),
  },
  maya: {
    name: "Maya Chen",
    role: "Account executive",
    image: portrait("1494790108377-be9c29b29330"),
  },
  daniel: {
    name: "Daniel Okafor",
    role: "Support lead",
    image: portrait("1507003211169-0a1dd7228f2d"),
  },
  hana: {
    name: "Hana Sato",
    role: "Customer success",
    image: portrait("1438761681033-6461ffad8d80"),
  },
} as const

export type PersonId = keyof typeof PEOPLE

export const NAV_LINKS = [
  { label: "Pipeline", href: "#pipeline" },
  { label: "AI support", href: "#support" },
  { label: "Messaging", href: "#messaging" },
  { label: "Pricing", href: "#pricing" },
]

export const STORY_STEPS = [
  { id: "ask", label: "A question arrives" },
  { id: "answer", label: "AI answers it" },
  { id: "team", label: "The team weighs in" },
  { id: "won", label: "The deal closes" },
] as const

export type StoryStep = (typeof STORY_STEPS)[number]["id"]

/** How the customer's record reads at each step of the story. */
export const STORY_RECORD: Record<
  StoryStep,
  { plan: string; seats: string; deal: string; note: string; isNew: string[] }
> = {
  ask: {
    plan: "Team",
    seats: "28 of 40",
    deal: "None open",
    note: "Chat opened by Priya",
    isNew: [],
  },
  answer: {
    plan: "Team",
    seats: "28 of 40",
    deal: "Upgrade signal",
    note: "Answered in 9 seconds",
    isNew: ["deal"],
  },
  team: {
    plan: "Team",
    seats: "40 of 40",
    deal: "Proposal, $8,640",
    note: "Maya took the deal",
    isNew: ["seats", "deal"],
  },
  won: {
    plan: "Scale",
    seats: "40 of 40",
    deal: "Won, $8,640",
    note: "Signed by Priya",
    isNew: ["plan", "deal"],
  },
}

export type ChannelMessage = {
  id: string
  from: PersonId | "ai"
  time: string
  text: string
  reaction?: { emoji: string; count: number }
}

export const STORY_CHANNEL: ChannelMessage[] = [
  {
    id: "signal",
    from: "ai",
    time: "14:06",
    text: "Priya asked about an inbox per store. That's on Scale, worth $8,640 a year at 40 seats.",
  },
  {
    id: "maya",
    from: "maya",
    time: "14:08",
    text: "Mine. They asked for this in October too, so I'll send the proposal today.",
    reaction: { emoji: "👀", count: 2 },
  },
  {
    id: "daniel",
    from: "daniel",
    time: "14:09",
    text: "No open tickets, and she rated us 5 last month. Good moment to ask.",
  },
  {
    id: "hana",
    from: "hana",
    time: "14:11",
    text: "I can onboard both new stores in the first week of March.",
    reaction: { emoji: "🎉", count: 3 },
  },
]

export type SupportAnswer = {
  id: string
  question: string
  answer: string
  sources: string[]
  handoff?: boolean
}

export const SUPPORT_ANSWERS: [SupportAnswer, ...SupportAnswer[]] = [
  {
    id: "seats",
    question: "Can we add 12 people before Monday?",
    answer:
      "Yes. Your plan covers **40 seats** and you use 28, so all 12 fit today at no extra cost.\n\nSend invites from **Settings → Members**, or paste the addresses here and I'll do it.",
    sources: ["Harbor & Pine record", "Seats and billing"],
  },
  {
    id: "export",
    question: "How do I export last quarter's orders?",
    answer:
      "Open **Reports → Orders**, set the period to *Last quarter* and choose **Export CSV**.\n\nYours has 3,214 rows, so it arrives by email in about a minute.",
    sources: ["Exporting reports"],
  },
  {
    id: "refund",
    question: "I was charged twice this month",
    answer:
      "You're right: there are two charges of **$1,560** on 3 December. I've flagged the second one.\n\nA refund needs a person to approve it, so I'm bringing in Daniel with everything we've covered.",
    sources: ["Invoice INV-2207", "Refund policy"],
    handoff: true,
  },
]

export type DealStage = "qualified" | "proposal" | "negotiation" | "won"

export type Deal = {
  id: string
  company: string
  value: number
  owner: PersonId
  close: string
  stage: DealStage
}

export const DEAL_STAGES: {
  id: DealStage
  name: string
  icon: string
  color: string
  /** The share of a deal's value the forecast counts. */
  odds: number
}[] = [
  {
    id: "qualified",
    name: "Qualified",
    icon: "status-todo",
    color: "gray",
    odds: 0.2,
  },
  {
    id: "proposal",
    name: "Proposal",
    icon: "status-progress",
    color: "yellow",
    odds: 0.5,
  },
  {
    id: "negotiation",
    name: "Negotiation",
    icon: "status-review",
    color: "blue",
    odds: 0.8,
  },
  { id: "won", name: "Won", icon: "status-done", color: "green", odds: 1 },
]

export const QUARTER_TARGET = 150_000

export const DEALS: Deal[] = [
  {
    id: "orrery",
    company: "Orrery, 60 seats",
    value: 41_040,
    owner: "maya",
    close: "2027-03-12",
    stage: "qualified",
  },
  {
    id: "strata",
    company: "Strata, support add-on",
    value: 12_600,
    owner: "hana",
    close: "2027-03-20",
    stage: "qualified",
  },
  {
    id: "harbor",
    company: "Harbor & Pine, Scale upgrade",
    value: 8_640,
    owner: "maya",
    close: "2027-01-15",
    stage: "proposal",
  },
  {
    id: "kiln",
    company: "Kiln & Co, 25 seats",
    value: 17_100,
    owner: "daniel",
    close: "2027-02-02",
    stage: "proposal",
  },
  {
    id: "halfturn",
    company: "Halfturn, yearly renewal",
    value: 54_720,
    owner: "maya",
    close: "2027-01-29",
    stage: "negotiation",
  },
  {
    id: "lumen",
    company: "Lumen Labs, 18 seats",
    value: 12_312,
    owner: "hana",
    close: "2027-01-08",
    stage: "won",
  },
  {
    id: "northcote",
    company: "Northcote, 48 seats",
    value: 32_832,
    owner: "daniel",
    close: "2027-01-05",
    stage: "won",
  },
]

/** What the open deals are worth once each stage's odds are counted. */
export function getForecast(deals: readonly Deal[]) {
  return Math.round(
    deals.reduce((total, deal) => {
      const stage = DEAL_STAGES.find(({ id }) => id === deal.stage)
      return total + deal.value * (stage?.odds ?? 0)
    }, 0)
  )
}

export type TimelineKind = "email" | "call" | "ticket" | "deal"

export const TIMELINE_KINDS: { id: TimelineKind; label: string }[] = [
  { id: "email", label: "Emails" },
  { id: "call", label: "Calls" },
  { id: "ticket", label: "Tickets" },
  { id: "deal", label: "Deals" },
]

export const TIMELINE: {
  id: string
  kind: TimelineKind
  title: string
  detail: string
  when: string
  who: PersonId
}[] = [
  {
    id: "signed",
    kind: "deal",
    title: "Scale upgrade signed",
    detail: "$8,640 a year, 40 seats, starting 1 January.",
    when: "Today",
    who: "maya",
  },
  {
    id: "chat",
    kind: "ticket",
    title: "Asked about inboxes per store",
    detail: "Answered by Relate AI in 9 seconds. Rated 5 of 5.",
    when: "Today",
    who: "daniel",
  },
  {
    id: "call",
    kind: "call",
    title: "Quarterly review, 32 minutes",
    detail: "Two stores open in March. Wants shift handovers in the app.",
    when: "9 Dec",
    who: "hana",
  },
  {
    id: "email",
    kind: "email",
    title: "Re: Planning for the new stores",
    detail: "“Send me whatever you need from us by Friday.”",
    when: "4 Dec",
    who: "maya",
  },
  {
    id: "refund",
    kind: "ticket",
    title: "Duplicate charge refunded",
    detail: "$1,560 back on their card within the hour.",
    when: "3 Dec",
    who: "daniel",
  },
  {
    id: "renewal",
    kind: "deal",
    title: "Team plan renewed",
    detail: "$18,720 for the year, third year in a row.",
    when: "14 Mar",
    who: "maya",
  },
]

export const PLANS = [
  {
    id: "starter",
    name: "Starter",
    description: "For a first pipeline and a shared inbox",
    monthly: 19,
    yearly: 15,
    features: [
      "Contacts, companies and deals",
      "One shared inbox",
      "Team channels",
      "100 AI answers a month",
    ],
  },
  {
    id: "team",
    name: "Team",
    description: "For sales and support",
    monthly: 49,
    yearly: 39,
    isPopular: true,
    features: [
      "Everything in Starter",
      "Unlimited AI answers with sources",
      "Automations and reports",
      "Calls, recorded and summarised",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    description: "For many teams, stores or brands",
    monthly: 72,
    yearly: 57,
    features: [
      "Everything in Team",
      "An inbox per store or brand",
      "Single sign-on and audit log",
      "A named success manager",
    ],
  },
]

export const QUESTIONS = [
  {
    id: "import",
    question: "Can I bring my data from another CRM?",
    answer:
      "Yes. Connect your old CRM or upload a CSV, check how the fields match, and import. Contacts, deals, notes and email history come across, and nothing changes in the old system.",
  },
  {
    id: "ai",
    question: "What does the AI answer from?",
    answer:
      "Your help articles, past replies you approve, and the customer's own record. Every answer lists its sources, and it brings in a person when it isn't sure.",
  },
  {
    id: "slack",
    question: "Do we have to leave our current chat app?",
    answer:
      "No. Relate's channels sit beside your customers, and you can mirror any of them to the chat app you use today.",
  },
  {
    id: "trial",
    question: "What happens after the 14-day trial?",
    answer:
      "You pick a plan or move to read-only. Your data stays for 90 days, and you can export all of it at any time.",
  },
]

export function formatMoney(value: number) {
  return `$${Math.round(value).toLocaleString("en-US")}`
}
