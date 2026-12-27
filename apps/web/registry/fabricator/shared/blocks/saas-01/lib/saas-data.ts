import {
  type PersonId,
  type SaasCustomer,
  type SaasDoc,
  type SaasLink,
  type SaasState,
  type SaasTicket,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { type CalendarEvent } from "@/registry/bases/__base__/lib/event-calendar-model"

// A day at Acme Inc. Dates count from the day the page opens, so the sample
// never goes stale: Home shows only times, which read the same on the server
// and in the browser. Replace createSaasState with your own records.

const DAY = 86_400_000

const portrait = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`

export const PEOPLE: Record<PersonId, { name: string; image?: string }> = {
  ada: { name: "Ada Lovelace", image: portrait("1580489944761-15a19d654956") },
  maya: { name: "Maya Chen", image: portrait("1534528741775-53994a69daeb") },
  daniel: {
    name: "Daniel Okafor",
    image: portrait("1507003211169-0a1dd7228f2d"),
  },
  lucas: {
    name: "Lucas Ferreira",
    image: portrait("1500648767791-00dcc994a43e"),
  },
  nora: { name: "Nora Ahmed", image: portrait("1544005313-94ddf0286df2") },
  sofia: {
    name: "Sofia Marques",
    image: portrait("1494790108377-be9c29b29330"),
  },
  assist: { name: "Assist" },
}

export const TEAM: PersonId[] = ["ada", "maya", "daniel", "lucas", "nora"]

const FIX_LINK: SaasLink = {
  app: "files",
  recordId: "src/export/export.ts",
  title: "export.ts",
  detail: "acme/web, 8 lines added",
}

const BRIEF = `> [!NOTE]
> Sofia signs for Northwind. The call is today at 2:00 PM in Atlas.

## What they want

- The same price as this year, **$84,000**
- Exports that finish, every Monday
- A second workspace for their finance team

## Before the call

- [x] Pull usage for the last quarter
- [ ] Merge the export fix
- [ ] Agree the discount limit with Maya

> Offer two years at the current price before offering a discount.

## Usage by quarter

| Quarter | Seats | Exports |
| --- | --- | --- |
| Q2 | 131 | 960 |
| Q3 | 142 | 1,204 |
| Q4 | 168 | 1,890 |
`

const doc = (entry: Partial<SaasDoc> & Pick<SaasDoc, "id" | "title">) => ({
  icon: "📄",
  section: "Company" as const,
  owner: "maya" as const,
  status: { tone: "done", label: "Published" } as const,
  edited: "Yesterday",
  cover: 1,
  markdown: "",
  comments: [],
  links: [],
  isFavorite: false,
  ...entry,
})

const DOCS: SaasDoc[] = [
  doc({
    id: "northwind-brief",
    icon: "🤝",
    title: "Northwind renewal brief",
    section: "Private",
    status: { tone: "active", label: "In progress" },
    edited: "9:13",
    cover: 0,
    markdown: BRIEF,
    comments: [
      {
        id: "limit",
        author: "maya",
        time: "9:13",
        text: "Is 10% our limit here?",
        block: "Offer two years at the current price",
      },
    ],
    links: [
      {
        app: "customers",
        recordId: "northwind",
        title: "Northwind",
        detail: "Customer",
      },
      {
        app: "board",
        recordId: "ACME-482",
        title: "ACME-482",
        detail: "Ticket",
      },
      { app: "support", recordId: "2214", title: "Case 2214", detail: "Case" },
    ],
  }),
  doc({
    id: "northwind-call",
    parentId: "northwind-brief",
    icon: "📞",
    title: "Call notes",
    section: "Private",
    status: { tone: "active", label: "Draft" },
    edited: "8:50",
    cover: 0,
    markdown: `For the renewal call today at 2:00 PM in Atlas.

## Ask

- Who runs the Monday export now?
- When does the finance team want its workspace?

## Decide

- [ ] One year or two
- [ ] Who signs
`,
  }),
  doc({
    id: "hartwell",
    icon: "🌱",
    title: "Hartwell onboarding",
    section: "Private",
    status: { tone: "active", label: "In progress" },
    cover: 2,
    markdown: `Hartwell starts with 40 people in one workspace.

## First week

- [x] Invite the admins
- [x] Import customers from their sheet
- [ ] Record a tour of saved filters

## Who to ask

Maya for the plan, Daniel for the import.
`,
  }),
  doc({
    id: "handbook",
    icon: "📘",
    title: "Handbook",
    markdown: `How we work, in one page.

## Every day

1. Standup at 9:30, ten minutes
2. Write decisions down where people look for them
3. Answer customers before each other

## Every release

> [!TIP]
> Ship before lunch, so the people who built it are still around.

- [ ] Tests pass
- [ ] Notes are written for customers
- [ ] Support knows what changed
`,
  }),
  doc({
    id: "releases",
    parentId: "handbook",
    icon: "🚢",
    title: "How we ship",
    owner: "daniel",
    cover: 1,
    markdown: `Small changes, every day, behind a flag when they are risky.

## From branch to customers

1. Open a pull request with a test
2. Merge once one person has read it
3. Watch the errors for ten minutes
`,
  }),
  doc({
    id: "release-checklist",
    parentId: "releases",
    icon: "✅",
    title: "Release checklist",
    owner: "daniel",
    cover: 3,
    markdown: `Copy this page for each release.

- [ ] Tests pass on main
- [ ] Notes say what changed for customers
- [ ] Support has read them
- [ ] Someone is watching the errors
`,
  }),
  doc({
    id: "time-off",
    parentId: "handbook",
    icon: "🌴",
    title: "Time off",
    owner: "nora",
    cover: 0,
    markdown: `Take 25 days a year, and your birthday.

- Put it in the team calendar two weeks ahead
- Name who answers for you in your status
- Leave your laptop at home
`,
  }),
  doc({
    id: "q1-plan",
    icon: "🎯",
    title: "Q1 plan",
    status: { tone: "active", label: "Draft" },
    cover: 2,
    markdown: `One goal: 40% of new workspaces finish setup in their first week.

## Bets

| Bet | Owner | Size |
| --- | --- | --- |
| Shorter setup | Maya | Large |
| Import from any sheet | Daniel | Medium |
| Templates for teams | Nora | Small |

## Not now

- A desktop app
- Custom roles
`,
  }),
  doc({
    id: "setup-research",
    parentId: "q1-plan",
    icon: "🔍",
    title: "Setup research",
    status: { tone: "active", label: "In progress" },
    cover: 2,
    markdown: `Eight new customers, watched through their first hour.

## What stopped them

- Six looked for the import before they had a workspace
- Three left to find a teammate’s email

## What to try

Ask for the sheet first, and invite people from its columns.
`,
  }),
  doc({
    id: "pricing",
    icon: "💸",
    title: "Pricing principles",
    markdown: `- The price is on the page.
- A customer never pays more without being told a month before.
- Discounts trade for time: two years, never “because they asked”.
`,
  }),
]

const EXPORT_MAIN = `import { db } from "#lib/db"
import { toCsvRow } from "#export/csv"

/** Streams a table as CSV, one batch at a time. */
export async function* exportTable(tableId: string) {
  const columns = await db.columns(tableId)
  yield toCsvRow(columns.map((column) => column.name))

  // Loading every row first timed out past 50,000.
  const rows = await db.rows(tableId).all()
  for (const row of rows) yield toCsvRow(row)
}
`

const EXPORT_FIX = `import { db } from "#lib/db"
import { toCsvRow } from "#export/csv"

const BATCH = 1_000

/** Streams a table as CSV, one batch at a time. */
export async function* exportTable(tableId: string) {
  const columns = await db.columns(tableId)
  yield toCsvRow(columns.map((column) => column.name))

  let cursor: string | undefined
  do {
    const page = await db.rows(tableId).page({ cursor, limit: BATCH })
    for (const row of page.rows) yield toCsvRow(row)
    cursor = page.next
  } while (cursor)
}
`

const file = (path: string, code: string, main: string | null = code) => ({
  path,
  main,
  saved: code,
  draft: code,
})

const FILES = [
  file(
    "src/export/csv.ts",
    `const NEEDS_QUOTES = /[",\\n]/

export function toCsvRow(values: readonly unknown[]) {
  return values.map(quote).join(",") + "\\n"
}

function quote(value: unknown) {
  const text = String(value ?? "")
  return NEEDS_QUOTES.test(text) ? \`"\${text.replaceAll('"', '""')}"\` : text
}
`
  ),
  file(
    "src/export/export.test.ts",
    `import { expect, test } from "bun:test"

import { exportTable } from "#export/export"

test("exports 200,000 rows without loading them at once", async () => {
  let rows = 0
  for await (const _ of exportTable("large")) rows++
  expect(rows).toBe(200_001)
})
`,
    null
  ),
  file("src/export/export.ts", EXPORT_FIX, EXPORT_MAIN),
  file(
    "src/lib/db.ts",
    `import { connect } from "#lib/connect"

export const db = connect(process.env.DATABASE_URL)
`
  ),
  file(
    "package.json",
    `{
  "name": "@acme/web",
  "type": "module",
  "scripts": {
    "dev": "bun --hot src/index.ts",
    "test": "bun test"
  }
}
`
  ),
  file(
    "README.md",
    `# Acme web

Run \`bun dev\`, then open http://localhost:3000.
`
  ),
]

/** The sample's records, dated from `today`. */
export function createSaasState(today: Date): SaasState {
  const midnight = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  )
  const day = (offset: number) =>
    new Date(midnight + offset * DAY).toISOString().slice(0, 10)
  const monday = 1 - (today.getDay() || 7)

  const event = (
    id: string,
    title: string,
    offset: number,
    [from, to]: [string, string],
    calendarId: "mine" | "team" | "personal" | "others",
    room?: string
  ): CalendarEvent => ({
    id,
    title,
    start: `${day(offset)}T${from}:00`,
    end: `${day(offset)}T${to}:00`,
    calendarId,
    resourceIds: room ? [room] : undefined,
    location: room ? ROOM_NAMES[room] : undefined,
    editable: calendarId !== "others",
  })
  // The rest of the week, around a full today.
  const week = (
    [
      ["all-hands", "All hands", 0, ["10:00", "11:00"], "team", "meridian"],
      ["budget", "Budget", 0, ["13:00", "14:00"], "mine"],
      ["critique", "Design review", 1, ["10:00", "11:30"], "team"],
      ["one-to-one", "1:1 with Daniel", 1, ["13:00", "13:45"], "mine"],
      ["council", "Customer council", 1, ["15:00", "16:00"], "team"],
      ["focus", "Focus: roadmap", 2, ["09:00", "12:00"], "mine"],
      ["interview", "Interview: support lead", 2, ["14:00", "15:00"], "mine"],
      ["record", "Record: exports", 3, ["10:30", "12:00"], "team", "studio"],
      ["lunch", "Lunch with Nora", 3, ["12:30", "13:30"], "personal"],
      ["swim", "Swim", 4, ["08:00", "09:00"], "personal"],
      ["retro", "Retro", 4, ["10:00", "11:00"], "team"],
      ["demo", "Demo day", 4, ["15:00", "16:30"], "team", "workshop"],
    ] satisfies [
      string,
      string,
      number,
      [string, string],
      "mine" | "team" | "personal",
      string?,
    ][]
  )
    .filter(([, , offset]) => monday + offset !== 0)
    .map(([id, title, offset, hours, calendar, room]) =>
      event(id, title, monday + offset, hours, calendar, room)
    )

  const ticket = (
    [id, title, status, priority, assignee]: [
      string,
      string,
      string,
      string,
      PersonId,
    ],
    labels: string[],
    due: number,
    description?: string
  ): SaasTicket => ({
    id,
    title,
    status,
    priority,
    assignee,
    labels,
    due: day(due),
    description,
  })
  const customer = (
    [name, owner, plan, value, health]: [
      string,
      PersonId,
      SaasCustomer["plan"],
      number,
      SaasCustomer["health"],
    ],
    renews: number,
    since: number
  ): SaasCustomer => ({
    id: name.split(" ")[0]?.toLowerCase() ?? name,
    name,
    owner,
    plan,
    value,
    health,
    renews: day(renews),
    since,
  })

  return {
    today: day(0),
    app: "home",
    open: {
      docs: "northwind-brief",
      files: "src/export/export.ts",
      messages: "northwind",
      mail: "renewal",
      support: "2214",
      videos: "exporting",
    },
    isDetail: false,
    isMerged: false,
    tickets: [
      ticket(
        [
          "ACME-482",
          "CSV export times out past 50,000 rows",
          "review",
          "urgent",
          "daniel",
        ],
        ["bug", "api"],
        0,
        "Northwind’s Monday export stops at 50,000 rows. The export loads every row before it writes the first one."
      ),
      ticket(
        [
          "ACME-478",
          "Show the plan limit before it is reached",
          "review",
          "medium",
          "maya",
        ],
        ["design"],
        2
      ),
      ticket(
        [
          "ACME-471",
          "Let admins resend an invite",
          "progress",
          "medium",
          "lucas",
        ],
        ["feature"],
        1
      ),
      ticket(
        [
          "ACME-469",
          "Saved filters on the customers table",
          "progress",
          "high",
          "nora",
        ],
        ["feature"],
        3
      ),
      ticket(
        ["ACME-460", "Rate limits per workspace", "progress", "high", "daniel"],
        ["api"],
        5
      ),
      ticket(
        ["ACME-486", "Empty states for shared views", "planned", "low", "maya"],
        ["design"],
        7
      ),
      ticket(
        ["ACME-487", "Bulk edit owners", "planned", "medium", "nora"],
        ["feature"],
        8
      ),
      ticket(
        [
          "ACME-490",
          "Webhook retries stop after one day",
          "planned",
          "high",
          "daniel",
        ],
        ["bug", "api"],
        4
      ),
      ticket(
        [
          "ACME-455",
          "Keyboard shortcuts for the inbox",
          "done",
          "low",
          "lucas",
        ],
        ["feature"],
        -2
      ),
      ticket(
        [
          "ACME-451",
          "Faster search in large workspaces",
          "done",
          "high",
          "nora",
        ],
        ["api"],
        -3
      ),
    ],
    customers: [
      customer(["Northwind", "ada", "Enterprise", 84_000, "risk"], 0, 2023),
      customer(["Hartwell", "maya", "Enterprise", 62_400, "healthy"], 21, 2024),
      customer(["Bluebird Labs", "lucas", "Team", 18_200, "healthy"], 40, 2025),
      customer(["Orchard", "nora", "Team", 14_800, "watch"], 58, 2024),
      customer(["Kite & Co", "daniel", "Team", 11_600, "risk"], 69, 2025),
      customer(
        ["Fern Logistics", "maya", "Enterprise", 96_000, "healthy"],
        114,
        2022
      ),
      customer(
        ["Studio Lumen", "lucas", "Starter", 2_400, "healthy"],
        133,
        2025
      ),
      customer(
        [
          "Pinecrest Medical and Dental Group",
          "nora",
          "Enterprise",
          71_250,
          "watch",
        ],
        168,
        2023
      ),
    ],
    cases: [
      {
        id: "2214",
        subject: "Export times out",
        customer: "Northwind",
        contact: "Sofia Marques",
        plan: "Enterprise, since 2023",
        customerId: "northwind",
        owner: "ada",
        isSolved: false,
        isPriority: true,
        suggestion:
          "Hi Sofia, our engineer has the fix ready and it is in final review. I will write as soon as it is live, before our call at 2.",
        messages: [
          {
            id: "2214-1",
            time: "8:41",
            text: "Our Monday export stopped at 50,000 rows again. Finance needs it before we sign.",
          },
          {
            id: "2214-2",
            author: "assist",
            time: "8:41",
            text: "This is a known bug and a fix is in review. Until it ships, you can export in two parts by date.",
            steps: [
              "Read the help center article on exports",
              "Checked the export logs: 4 timeouts this month",
              "Found ACME-482, the same bug",
            ],
            link: {
              app: "board",
              recordId: "ACME-482",
              title: "ACME-482",
              detail: "In review",
            },
          },
        ],
      },
      {
        id: "2211",
        subject: "Invoice shows the old address",
        customer: "Orchard",
        contact: "Theo Lang",
        plan: "Team, since 2024",
        customerId: "orchard",
        owner: "nora",
        isSolved: false,
        messages: [
          {
            id: "2211-1",
            time: "8:20",
            text: "We moved in October, and this month’s invoice still has the old address. Can you send a new one?",
          },
        ],
      },
      {
        id: "2209",
        subject: "SSO login loops",
        customer: "Kite & Co",
        contact: "Iris Vale",
        plan: "Team, since 2025",
        customerId: "kite",
        owner: "daniel",
        isSolved: false,
        messages: [
          {
            id: "2209-1",
            time: "Yesterday",
            text: "Signing in with Okta sends three of us back to the login page.",
          },
          {
            id: "2209-2",
            author: "daniel",
            time: "Yesterday",
            text: "Thank you, Iris. Which time zone are those three in? I think their clocks are ahead.",
          },
        ],
      },
      {
        id: "2213",
        subject: "Change the billing email",
        customer: "Bluebird Labs",
        contact: "Jun Park",
        plan: "Team, since 2025",
        customerId: "bluebird",
        owner: "assist",
        isSolved: false,
        messages: [
          {
            id: "2213-1",
            time: "9:02",
            text: "Hi, how do I send invoices to our accountant instead of me?",
          },
          {
            id: "2213-2",
            author: "assist",
            time: "9:02",
            text: "Open Settings, then Billing, and change the billing email. The next invoice goes to the new address. Shall I send the last one again too?",
            steps: ["Read the help center article on billing"],
          },
        ],
      },
      {
        id: "2212",
        subject: "Add a second workspace",
        customer: "Hartwell",
        contact: "Amara Cole",
        plan: "Enterprise, since 2024",
        customerId: "hartwell",
        owner: "assist",
        isSolved: false,
        messages: [
          {
            id: "2212-1",
            time: "8:55",
            text: "Can our finance team have its own workspace on the same plan?",
          },
          {
            id: "2212-2",
            author: "assist",
            time: "8:55",
            text: "Yes, your plan includes five. An owner can add one from the workspace menu, and people keep one login for both.",
            steps: [
              "Checked Hartwell’s plan: 5 workspaces, 1 used",
              "Read the help center article on workspaces",
            ],
          },
        ],
      },
    ],
    chats: [
      {
        id: "northwind",
        name: "Northwind team",
        memberIds: ["daniel", "maya", "nora"],
        isPinned: true,
        unread: 0,
        time: "9:27",
        messages: [
          {
            id: "n1",
            author: "maya",
            time: "9:12",
            text: "The renewal brief is ready. I left one question on pricing.",
            link: {
              app: "docs",
              recordId: "northwind-brief",
              title: "Northwind renewal brief",
              detail: "Docs, edited 9:13",
            },
          },
          {
            id: "n2",
            author: "ada",
            time: "9:15",
            text: "Reading it now, thank you",
            receipt: "read",
          },
          { id: "n3", author: "daniel", time: "9:22", voice: 24 },
          {
            id: "n4",
            author: "daniel",
            time: "9:26",
            text: "Found it: the export loads every row before it writes the first one. The fix streams them in batches of 1,000.",
            link: FIX_LINK,
            reactions: [{ emoji: "👏", count: 2 }],
          },
          {
            id: "n5",
            author: "ada",
            time: "9:26",
            text: "Will it hold for 200,000 rows?",
            receipt: "read",
          },
          {
            id: "n6",
            author: "daniel",
            time: "9:27",
            text: "Yes, there is a test for it. Can you review it before the call?",
            replyTo: { author: "ada", text: "Will it hold for 200,000 rows?" },
          },
        ],
      },
      {
        id: "daniel",
        name: "Daniel Okafor",
        personId: "daniel",
        memberIds: ["daniel"],
        unread: 0,
        time: "9:24",
        messages: [
          {
            id: "d1",
            author: "ada",
            time: "9:20",
            text: "Any luck with the export?",
            receipt: "read",
          },
          {
            id: "d2",
            author: "daniel",
            time: "9:24",
            text: "The fix is up. Can you look?",
            link: FIX_LINK,
          },
        ],
      },
      {
        id: "maya",
        name: "Maya Chen",
        personId: "maya",
        memberIds: ["maya"],
        unread: 0,
        time: "9:14",
        messages: [
          {
            id: "m1",
            author: "maya",
            time: "9:13",
            text: "Left a comment on the brief",
          },
          {
            id: "m2",
            author: "ada",
            time: "9:14",
            text: "On it 👀",
            receipt: "read",
          },
        ],
      },
      {
        id: "design",
        name: "Design crit",
        memberIds: ["lucas", "nora", "maya"],
        unread: 3,
        time: "8:20",
        messages: [
          {
            id: "c1",
            author: "lucas",
            time: "8:02",
            text: "Two options for the billing page",
          },
          {
            id: "c2",
            author: "lucas",
            time: "8:03",
            text: "I like the second one, it says the price first",
          },
          {
            id: "c3",
            author: "nora",
            time: "8:20",
            text: "Me too. I moved the review to 3 PM",
          },
        ],
      },
      {
        id: "lucas",
        name: "Lucas Ferreira",
        personId: "lucas",
        memberIds: ["lucas"],
        unread: 0,
        time: "Yesterday",
        messages: [
          {
            id: "l1",
            author: "lucas",
            time: "Yesterday",
            text: "v2.8.0 is ready",
          },
        ],
      },
      {
        id: "nora",
        name: "Nora Ahmed",
        personId: "nora",
        memberIds: ["nora"],
        unread: 0,
        time: "Yesterday",
        messages: [{ id: "a1", author: "nora", time: "Yesterday", voice: 12 }],
      },
    ],
    mails: [
      {
        id: "renewal",
        from: "Sofia Marques",
        personId: "sofia",
        subject: "Contract renewal for 2027",
        time: "9:31",
        isUnread: true,
        isArchived: false,
        paragraphs: [
          "Hi Ada,",
          "We are ready to renew for 2027. Two things before I sign: can you confirm the price stays at $84,000, and is the export fixed? Our finance team runs it every Monday.",
          "Talk at 2,\nSofia",
        ],
        links: [
          {
            app: "assets",
            recordId: "renewal-2027",
            title: "renewal-2027.pdf",
            detail: "1.8 MB",
          },
          {
            app: "customers",
            recordId: "northwind",
            title: "Northwind",
            detail: "Customer",
          },
          {
            app: "calendar",
            recordId: "renewal-call",
            title: "Today, 2:00 PM",
            detail: "Renewal call",
          },
        ],
        replies: [],
      },
      {
        id: "q1",
        from: "Maya Chen",
        personId: "maya",
        subject: "Q1 planning: draft for Thursday",
        time: "8:52",
        isUnread: true,
        isArchived: false,
        paragraphs: [
          "Hi Ada,",
          "The draft is ready. I set the goal at 40% of new workspaces finishing setup in their first week.",
          "Maya",
        ],
        links: [
          {
            app: "docs",
            recordId: "q1-plan",
            title: "Q1 plan",
            detail: "Docs",
          },
        ],
        replies: [],
      },
      {
        id: "payout",
        from: "Stripe",
        subject: "Your payout of $18,240.00 is on the way",
        time: "8:05",
        isUnread: false,
        isArchived: false,
        paragraphs: [
          "Your payout is on its way to the account ending 4821. It should arrive within two working days.",
        ],
        replies: [],
      },
      {
        id: "billing-design",
        from: "Figma",
        subject: "Lucas invited you to “Billing redesign”",
        time: "Yesterday",
        isUnread: false,
        isArchived: false,
        paragraphs: ["Lucas Ferreira invited you to edit “Billing redesign”."],
        replies: [],
      },
      {
        id: "release",
        from: "GitHub",
        subject: "Release v2.8.0 is ready for review",
        time: "Yesterday",
        isUnread: false,
        isArchived: false,
        paragraphs: ["Release v2.8.0 has 14 changes and is ready for review."],
        replies: [],
      },
    ],
    events: [
      event("standup", "Standup", 0, ["09:30", "10:00"], "team", "juniper"),
      event(
        "planning",
        "Sprint planning",
        0,
        ["11:00", "12:30"],
        "team",
        "atlas"
      ),
      event(
        "renewal-call",
        "Northwind renewal call",
        0,
        ["14:00", "15:00"],
        "mine",
        "atlas"
      ),
      event("pricing", "Pricing", 0, ["15:30", "16:30"], "mine", "juniper"),
      event("o1", "Design review", 0, ["09:00", "10:30"], "others", "atlas"),
      event("o2", "Interview", 0, ["13:00", "14:00"], "others", "juniper"),
      event("o3", "1:1", 0, ["10:00", "10:30"], "others", "cedar"),
      event("o4", "Copy edit", 0, ["14:00", "16:00"], "others", "cedar"),
      event("o5", "Board prep", 0, ["13:30", "16:00"], "others", "meridian"),
      event("o6", "Roadmap", 0, ["09:00", "11:00"], "others", "harbor"),
      event("o7", "Hiring", 0, ["15:00", "16:00"], "others", "harbor"),
      event("o8", "Budget", 0, ["12:00", "13:00"], "others", "quill"),
      event("o9", "Prototype day", 0, ["10:00", "17:00"], "others", "workshop"),
      event("o10", "Recording", 0, ["11:00", "13:00"], "others", "studio"),
      ...week,
    ],
    docs: DOCS,
    files: FILES,
    folders: [
      {
        id: "northwind",
        name: "Northwind",
        color: "teal",
        parentId: null,
        memberIds: ["maya", "daniel"],
      },
      {
        id: "brand",
        name: "Brand",
        color: "purple",
        parentId: null,
        memberIds: ["lucas"],
      },
      {
        id: "videos",
        name: "Product videos",
        color: "orange",
        parentId: null,
        memberIds: ["nora"],
      },
      {
        id: "contracts",
        name: "Contracts",
        color: "blue",
        parentId: null,
        memberIds: [],
      },
      {
        id: "calls",
        name: "Call recordings",
        color: "red",
        parentId: "northwind",
        memberIds: [],
      },
    ],
    assets: [
      {
        id: "brief",
        name: "Northwind renewal brief",
        kind: "doc",
        folderId: "northwind",
        owner: "maya",
        changed: "9:13",
        link: {
          app: "docs",
          recordId: "northwind-brief",
          title: "Northwind renewal brief",
          detail: "Docs",
        },
      },
      {
        id: "renewal-2027",
        name: "renewal-2027.pdf",
        kind: "pdf",
        folderId: "northwind",
        owner: "sofia",
        changed: "9:31",
        size: "1.8 MB",
      },
      {
        id: "usage",
        name: "Usage by quarter.xlsx",
        kind: "sheet",
        folderId: "northwind",
        owner: "ada",
        changed: "Tuesday",
        size: "212 KB",
      },
      {
        id: "kickoff",
        name: "Kickoff call.mp4",
        kind: "video",
        folderId: "calls",
        owner: "daniel",
        changed: "Nov 3",
        size: "310 MB",
        image: "/media/saas/kickoff.webp",
      },
      {
        id: "logo",
        name: "Logo.svg",
        kind: "image",
        folderId: "brand",
        owner: "lucas",
        changed: "Oct 2",
        size: "4 KB",
        image: "/media/saas/logo.svg",
      },
      {
        id: "pattern",
        name: "Pattern.png",
        kind: "image",
        folderId: "brand",
        owner: "lucas",
        changed: "Oct 12",
        size: "1.4 MB",
        image: "/media/saas/pattern.webp",
      },
      {
        id: "homepage",
        name: "Homepage light.png",
        kind: "image",
        folderId: "brand",
        owner: "lucas",
        changed: "Oct 16",
        size: "3.1 MB",
        image: "/media/saas/homepage.webp",
      },
      {
        id: "exporting-video",
        name: "Exporting large tables.mp4",
        kind: "video",
        folderId: "videos",
        owner: "nora",
        changed: "Yesterday",
        size: "84 MB",
        image: "/media/saas/exporting.webp",
        link: {
          app: "videos",
          recordId: "exporting",
          title: "Exporting large tables",
          detail: "Videos",
        },
      },
      {
        id: "release-video",
        name: "What is new in 2.8.mp4",
        kind: "video",
        folderId: "videos",
        owner: "nora",
        changed: "Friday",
        size: "120 MB",
        image: "/media/saas/release.webp",
      },
      {
        id: "terms",
        name: "Terms 2027.pdf",
        kind: "pdf",
        folderId: "contracts",
        owner: "ada",
        changed: "Nov 1",
        size: "640 KB",
      },
      {
        id: "dpa",
        name: "Data agreement.pdf",
        kind: "pdf",
        folderId: "contracts",
        owner: "ada",
        changed: "Sep 20",
        size: "410 KB",
      },
      {
        id: "hero",
        name: "Launch hero.png",
        kind: "image",
        folderId: null,
        owner: "lucas",
        changed: "Monday",
        size: "4.2 MB",
        image: "/media/saas/hero.webp",
        isStarred: true,
      },
      {
        id: "plan",
        name: "Q1 plan",
        kind: "doc",
        folderId: null,
        owner: "maya",
        changed: "8:52",
        link: {
          app: "docs",
          recordId: "q1-plan",
          title: "Q1 plan",
          detail: "Docs",
        },
      },
      {
        id: "forecast",
        name: "Forecast.xlsx",
        kind: "sheet",
        folderId: null,
        owner: "ada",
        changed: "Tuesday",
        size: "96 KB",
      },
      {
        id: "icons",
        name: "Icons v3.zip",
        kind: "zip",
        folderId: null,
        owner: "lucas",
        changed: "Oct 18",
        size: "11 MB",
      },
    ],
    runs: [],
  }
}

/** The rooms people book, shown with their events on the calendar. */
export const ROOMS = [
  { id: "atlas", name: "Atlas", seats: 12, floor: "First floor" },
  { id: "juniper", name: "Juniper", seats: 6, floor: "First floor" },
  { id: "cedar", name: "Cedar", seats: 4, floor: "First floor" },
  { id: "meridian", name: "Meridian", seats: 20, floor: "First floor" },
  { id: "harbor", name: "Harbor", seats: 8, floor: "Second floor" },
  { id: "quill", name: "Quill", seats: 4, floor: "Second floor" },
  { id: "workshop", name: "Workshop", seats: 16, floor: "Third floor" },
  { id: "studio", name: "Studio", seats: 6, floor: "Third floor" },
]

const ROOM_NAMES: Record<string, string> = Object.fromEntries(
  ROOMS.map(({ id, name }) => [id, name])
)
