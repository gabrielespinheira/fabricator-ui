import {
  type CalendarEvent,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"

// The workspace's records in one place, and every change to them. Each app
// reads what it needs from here, so two apps never disagree about a record:
// merging the fix in Files solves the case in Support and clears the customer
// in Customers in the same step. Replace the reducer with your API's queries
// and mutations; the selectors work on whatever it returns.

export const SAAS_APPS = [
  "home",
  "board",
  "docs",
  "files",
  "assets",
  "calendar",
  "rooms",
  "messages",
  "mail",
  "support",
  "customers",
  "videos",
  "automations",
  "analytics",
] as const

export type SaasApp = (typeof SAAS_APPS)[number]

/** Assist is the workspace's AI; it writes in Support and Messages. */
export type PersonId =
  "ada" | "maya" | "daniel" | "lucas" | "nora" | "sofia" | "assist"

/** Who is signed in. */
export const ME: PersonId = "ada"

export type SaasTone = "done" | "waiting" | "active" | "idle"

export type SaasStatus = { tone: SaasTone; label: string }

/** A way to a record in another app. */
export type SaasLink = {
  app: SaasApp
  recordId?: string
  title: string
  detail: string
}

/** Reports a change, with a way back when there is one. */
export type SaasNotify = (
  title: string,
  action?: { label: string; onClick: () => void }
) => void

export type SaasTicket = {
  id: string
  title: string
  status: string
  priority: string
  assignee: PersonId
  labels: string[]
  /** A day, as `YYYY-MM-DD`. */
  due: string
  description?: string
}

export type SaasHealth = "risk" | "watch" | "healthy"

export type SaasCustomer = {
  id: string
  name: string
  owner: PersonId
  plan: "Enterprise" | "Team" | "Starter"
  /** What they pay in a year, in dollars. */
  value: number
  health: SaasHealth
  /** A day, as `YYYY-MM-DD`. */
  renews: string
  since: number
}

export type SaasCaseMessage = {
  id: string
  /** A teammate or Assist; left out, the customer wrote it. */
  author?: PersonId
  time: string
  text: string
  /** What Assist looked at before it answered. */
  steps?: string[]
  link?: SaasLink
}

export type SaasCase = {
  id: string
  subject: string
  customer: string
  contact: string
  plan: string
  /** Links the case to a record in Customers. */
  customerId?: string
  owner: PersonId
  isSolved: boolean
  isPriority?: boolean
  /** Assist's draft, waiting for a person to send it. */
  suggestion?: string
  messages: SaasCaseMessage[]
}

export type SaasChatMessage = {
  id: string
  author: PersonId
  time: string
  text?: string
  /** A voice message's length in seconds. */
  voice?: number
  link?: SaasLink
  /** The message this one answers. */
  replyTo?: { author: PersonId; text: string }
  reactions?: { emoji: string; count: number; isMine?: boolean }[]
  /** Yours only. */
  receipt?: "sent" | "read"
}

export type SaasChat = {
  id: string
  name: string
  /** Left out, the chat is a group. */
  personId?: PersonId
  memberIds: PersonId[]
  isPinned?: boolean
  unread: number
  time: string
  messages: SaasChatMessage[]
}

export type SaasMail = {
  id: string
  from: string
  personId?: PersonId
  subject: string
  time: string
  paragraphs: string[]
  isUnread: boolean
  isArchived: boolean
  links?: SaasLink[]
  replies: string[]
}

export type SaasDocComment = {
  id: string
  author: PersonId
  time: string
  text: string
  /** The start of the block it is about. */
  block: string
}

export type SaasDoc = {
  id: string
  icon: string
  title: string
  section: "Private" | "Company"
  /** The page this one is inside. A page with none starts its section. */
  parentId?: string
  owner: PersonId
  status: SaasStatus
  edited: string
  /** Which cover it has: an index into the covers the app offers. */
  cover: number
  markdown: string
  comments: SaasDocComment[]
  links: SaasLink[]
  isFavorite: boolean
}

export type SaasFile = {
  /** From the repository's root, like `src/lib/db.ts`. */
  path: string
  /** What the main branch has. Null is a file it doesn't have yet. */
  main: string | null
  saved: string
  draft: string
}

export type SaasAssetKind = "doc" | "pdf" | "sheet" | "zip" | "image" | "video"

export type SaasAsset = {
  id: string
  name: string
  kind: SaasAssetKind
  /** The folder it is in. Null is the drive itself. */
  folderId: string | null
  owner: PersonId
  changed: string
  size?: string
  /** Its picture, for images and videos. */
  image?: string
  isStarred?: boolean
  isTrashed?: boolean
  link?: SaasLink
}

export type SaasFolder = {
  id: string
  name: string
  color: string
  parentId: string | null
  memberIds: PersonId[]
}

export type SaasRun = { id: string; kind: "merge" | "test"; steps: number }

export type SaasState = {
  /** The day the records count from, as `YYYY-MM-DD`. */
  today: string
  app: SaasApp
  /** The record each app has open, kept as people move between apps. */
  open: Partial<Record<SaasApp, string>>
  /** On a phone, an app with a list shows the open record instead of it. */
  isDetail: boolean
  isMerged: boolean
  tickets: SaasTicket[]
  customers: SaasCustomer[]
  cases: SaasCase[]
  chats: SaasChat[]
  mails: SaasMail[]
  /** Calendar shows yours and the team's; Rooms shows the ones in a room. */
  events: CalendarEvent[]
  docs: SaasDoc[]
  files: SaasFile[]
  folders: SaasFolder[]
  assets: SaasAsset[]
  runs: SaasRun[]
}

export type SaasAction =
  | { type: "open"; app: SaasApp; recordId?: string }
  | { type: "back" }
  | { type: "merge" }
  | { type: "test-run"; id: string }
  | { type: "tickets"; change: (tickets: SaasTicket[]) => SaasTicket[] }
  | { type: "customers"; change: (list: SaasCustomer[]) => SaasCustomer[] }
  | { type: "events"; change: (events: CalendarEvent[]) => CalendarEvent[] }
  | { type: "case-message"; id: string; message: SaasCaseMessage }
  | { type: "case-assign"; id: string; owner: PersonId }
  | { type: "case-solve"; id: string; isSolved: boolean }
  | { type: "chat-message"; id: string; message: SaasChatMessage }
  | { type: "chat-read"; id: string }
  | { type: "chat-react"; id: string; messageId: string; emoji: string }
  | { type: "mail-read"; id: string }
  | { type: "mail-archive"; id: string; isArchived: boolean }
  | { type: "mail-reply"; id: string; text: string }
  | { type: "mail-send"; mail: SaasMail }
  | { type: "doc"; id: string; patch: Partial<SaasDoc> }
  | { type: "doc-add"; doc: SaasDoc }
  | { type: "comment-resolve"; id: string; commentId: string }
  | { type: "file-draft"; path: string; draft: string }
  | { type: "file-save"; path: string }
  | { type: "file-add"; path: string }
  | { type: "folder-add"; folder: SaasFolder }
  | { type: "asset"; id: string; patch: Partial<SaasAsset> }

let lastId = 0

/** Names a record made here. Your server's own id takes its place. */
export function createId(kind: string) {
  lastId += 1
  return `${kind}-new-${lastId}`
}

/** The records of the Northwind story, the same ids in every app. */
export const NORTHWIND = {
  ticket: "ACME-482",
  case: "2214",
  customer: "northwind",
  chat: "northwind",
  doc: "northwind-brief",
  mail: "renewal",
  event: "renewal-call",
  file: "src/export/export.ts",
  asset: "renewal-2027",
  video: "exporting",
  folder: "northwind",
  task: "Merge the export fix",
} as const

function patchById<T extends { id: string }>(
  list: T[],
  id: string,
  patch: (entry: T) => T
): T[] {
  return list.map((entry) => (entry.id === id ? patch(entry) : entry))
}

/** Ticks the task whose text starts with `task`, wherever it is in the page. */
export function completeTask(markdown: string, task: string) {
  return markdown
    .split("\n")
    .map((line) =>
      line.trimStart().startsWith(`- [ ] ${task}`)
        ? line.replace("- [ ]", "- [x]")
        : line
    )
    .join("\n")
}

/**
 * What merging the fix sets off: the "Fix shipped" workflow moves the ticket,
 * answers the customer, tells the team and clears the renewal's risk.
 */
function mergeFix(state: SaasState): SaasState {
  if (state.isMerged) return state
  return {
    ...state,
    isMerged: true,
    files: state.files.map((file) => ({ ...file, main: file.saved })),
    tickets: patchById(state.tickets, NORTHWIND.ticket, (ticket) => ({
      ...ticket,
      status: "done",
    })),
    customers: patchById(state.customers, NORTHWIND.customer, (customer) => ({
      ...customer,
      health: "healthy",
    })),
    cases: patchById(state.cases, NORTHWIND.case, (entry) => ({
      ...entry,
      isSolved: true,
      suggestion: undefined,
      messages: [
        ...entry.messages,
        {
          id: "case-fixed",
          author: "assist",
          time: "Now",
          text: "The fix is live, Sofia. Exports of any size now finish. I ran yours again and all 212,480 rows are in your inbox.",
        },
      ],
    })),
    chats: patchById(state.chats, NORTHWIND.chat, (chat) => ({
      ...chat,
      time: "Now",
      unread: chat.unread + 1,
      messages: [
        ...chat.messages,
        {
          id: "chat-fixed",
          author: "assist",
          time: "Now",
          text: "The export fix is merged. ACME-482 is done and Sofia has been told.",
          link: {
            app: "automations",
            title: "Fix shipped",
            detail: "Automations, ran just now",
          },
        },
      ],
    })),
    docs: patchById(state.docs, NORTHWIND.doc, (doc) => ({
      ...doc,
      status: { tone: "done", label: "Ready" },
      markdown: completeTask(doc.markdown, NORTHWIND.task),
    })),
    assets: [
      {
        id: "export-rows",
        name: "export-212480-rows.csv",
        kind: "sheet",
        folderId: NORTHWIND.folder,
        owner: "assist",
        changed: "Now",
        size: "38 MB",
      },
      ...state.assets,
    ],
    runs: [{ id: "merge", kind: "merge", steps: 5 }, ...state.runs],
  }
}

function toggleReaction(
  reactions: NonNullable<SaasChatMessage["reactions"]>,
  emoji: string
) {
  const current = reactions.find((entry) => entry.emoji === emoji)
  if (!current) return [...reactions, { emoji, count: 1, isMine: true }]
  const count = current.count + (current.isMine ? -1 : 1)
  return reactions.flatMap((entry) => {
    if (entry !== current) return entry
    return count > 0 ? { ...entry, count, isMine: !entry.isMine } : []
  })
}

export function saasReducer(state: SaasState, action: SaasAction): SaasState {
  switch (action.type) {
    case "open": {
      const next = {
        ...state,
        app: action.app,
        isDetail: action.recordId !== undefined,
        open:
          action.recordId !== undefined
            ? { ...state.open, [action.app]: action.recordId }
            : state.open,
      }
      return next
    }
    case "back":
      return { ...state, isDetail: false }
    case "merge":
      return mergeFix(state)
    case "test-run":
      return {
        ...state,
        runs: [{ id: action.id, kind: "test", steps: 5 }, ...state.runs],
      }
    case "tickets":
      return { ...state, tickets: action.change(state.tickets) }
    case "customers":
      return { ...state, customers: action.change(state.customers) }
    case "events":
      return { ...state, events: action.change(state.events) }
    case "case-message":
      return {
        ...state,
        cases: patchById(state.cases, action.id, (entry) => ({
          ...entry,
          // Someone answered, so Assist's draft has done its job.
          suggestion:
            action.message.author === ME ? undefined : entry.suggestion,
          messages: [...entry.messages, action.message],
        })),
      }
    case "case-assign":
      return {
        ...state,
        cases: patchById(state.cases, action.id, (entry) => ({
          ...entry,
          owner: action.owner,
        })),
      }
    case "case-solve":
      return {
        ...state,
        cases: patchById(state.cases, action.id, (entry) => ({
          ...entry,
          isSolved: action.isSolved,
        })),
      }
    case "chat-message":
      return {
        ...state,
        chats: patchById(state.chats, action.id, (chat) => ({
          ...chat,
          time: action.message.time,
          // An answer means they saw what you wrote before it.
          messages: [
            ...chat.messages.map((message) =>
              action.message.author !== ME && message.receipt === "sent"
                ? { ...message, receipt: "read" as const }
                : message
            ),
            action.message,
          ],
        })),
      }
    case "chat-read": {
      const chat = state.chats.find(({ id }) => id === action.id)
      if (!chat || chat.unread === 0) return state
      return {
        ...state,
        chats: patchById(state.chats, action.id, (entry) => ({
          ...entry,
          unread: 0,
        })),
      }
    }
    case "chat-react":
      return {
        ...state,
        chats: patchById(state.chats, action.id, (chat) => ({
          ...chat,
          messages: patchById(chat.messages, action.messageId, (message) => ({
            ...message,
            reactions: toggleReaction(message.reactions ?? [], action.emoji),
          })),
        })),
      }
    case "mail-read":
      return {
        ...state,
        mails: patchById(state.mails, action.id, (mail) => ({
          ...mail,
          isUnread: false,
        })),
      }
    case "mail-archive":
      return {
        ...state,
        mails: patchById(state.mails, action.id, (mail) => ({
          ...mail,
          isArchived: action.isArchived,
        })),
      }
    case "mail-reply":
      return {
        ...state,
        mails: patchById(state.mails, action.id, (mail) => ({
          ...mail,
          isUnread: false,
          replies: [...mail.replies, action.text],
        })),
      }
    case "mail-send":
      return { ...state, mails: [action.mail, ...state.mails] }
    case "doc":
      return {
        ...state,
        docs: patchById(state.docs, action.id, (doc) => ({
          ...doc,
          ...action.patch,
        })),
      }
    case "doc-add":
      return {
        ...state,
        // The sidebar adds pages from any app, and a new page opens.
        app: "docs",
        docs: [...state.docs, action.doc],
        open: { ...state.open, docs: action.doc.id },
        isDetail: true,
      }
    case "comment-resolve":
      return {
        ...state,
        docs: patchById(state.docs, action.id, (doc) => ({
          ...doc,
          comments: doc.comments.filter(({ id }) => id !== action.commentId),
        })),
      }
    case "file-draft":
      return {
        ...state,
        files: state.files.map((file) =>
          file.path === action.path ? { ...file, draft: action.draft } : file
        ),
      }
    case "file-save":
      return {
        ...state,
        files: state.files.map((file) =>
          file.path === action.path ? { ...file, saved: file.draft } : file
        ),
      }
    case "file-add": {
      const open = { ...state.open, files: action.path }
      if (state.files.some(({ path }) => path === action.path))
        return { ...state, open, isDetail: true }
      return {
        ...state,
        files: [
          ...state.files,
          { path: action.path, main: null, saved: "", draft: "" },
        ],
        open,
        isDetail: true,
      }
    }
    case "folder-add":
      return { ...state, folders: [action.folder, ...state.folders] }
    case "asset":
      return {
        ...state,
        assets: patchById(state.assets, action.id, (asset) => ({
          ...asset,
          ...action.patch,
        })),
      }
  }
}

// MARK: What the apps show about each other's records

const TICKET_STATUS: Record<string, SaasStatus> = {
  planned: { tone: "idle", label: "Planned" },
  progress: { tone: "active", label: "In progress" },
  review: { tone: "active", label: "In review" },
  done: { tone: "done", label: "Done" },
}

const HEALTH_STATUS: Record<SaasHealth, SaasStatus> = {
  risk: { tone: "waiting", label: "At risk" },
  watch: { tone: "active", label: "Watch" },
  healthy: { tone: "done", label: "Healthy" },
}

export function getTicketStatus(ticket: SaasTicket | undefined): SaasStatus {
  return (
    (ticket && TICKET_STATUS[ticket.status]) ?? { tone: "idle", label: "None" }
  )
}

export function getHealthStatus(health: SaasHealth): SaasStatus {
  return HEALTH_STATUS[health]
}

export function getCaseStatus(entry: SaasCase | undefined): SaasStatus {
  if (!entry) return { tone: "idle", label: "None" }
  if (entry.isSolved) return { tone: "done", label: "Solved" }
  if (entry.owner === "assist") return { tone: "active", label: "With Assist" }
  return entry.messages.at(-1)?.author === ME
    ? { tone: "active", label: "Answered" }
    : { tone: "waiting", label: "Waiting on us" }
}

const findById = <T extends { id: string }>(list: T[], id: string) =>
  list.find((entry) => entry.id === id)

export function getNorthwind(state: SaasState) {
  const customer = findById(state.customers, NORTHWIND.customer)
  const doc = findById(state.docs, NORTHWIND.doc)
  const comments = doc?.comments.length ?? 0
  return {
    value: customer?.value ?? 0,
    health: getHealthStatus(customer?.health ?? "healthy"),
    ticket: getTicketStatus(findById(state.tickets, NORTHWIND.ticket)),
    case: getCaseStatus(findById(state.cases, NORTHWIND.case)),
    fix: (state.isMerged
      ? { tone: "done", label: "Merged" }
      : { tone: "waiting", label: "Review the fix" }) satisfies SaasStatus,
    doc: (comments > 0
      ? {
          tone: "active",
          label: comments === 1 ? "1 comment" : `${comments} comments`,
        }
      : (doc?.status ?? { tone: "idle", label: "Draft" })) satisfies SaasStatus,
    hasAnswered:
      (findById(state.mails, NORTHWIND.mail)?.replies.length ?? 0) > 0,
  }
}

export type SaasRecord = {
  app: SaasApp
  recordId?: string
  title: string
  status: SaasStatus
}

/** What stands between today and the renewal, in the order to do it. */
export function getRenewalSteps(state: SaasState): SaasRecord[] {
  const northwind = getNorthwind(state)
  return [
    {
      app: "support",
      recordId: NORTHWIND.case,
      title: "Case 2214",
      status: northwind.case,
    },
    {
      app: "board",
      recordId: NORTHWIND.ticket,
      title: NORTHWIND.ticket,
      status: northwind.ticket,
    },
    {
      app: "files",
      recordId: NORTHWIND.file,
      title: "export.ts",
      status: northwind.fix,
    },
    {
      app: "docs",
      recordId: NORTHWIND.doc,
      title: "Renewal brief",
      status: northwind.doc,
    },
    {
      app: "calendar",
      recordId: NORTHWIND.event,
      title: "Renewal call",
      status: { tone: "idle", label: "2:00 PM, Atlas" },
    },
  ]
}

/** The step to take now: the fix, then what is left on the brief, then the call. */
export function getNextStep(state: SaasState): SaasApp {
  if (!state.isMerged) return "files"
  const doc = findById(state.docs, NORTHWIND.doc)
  return doc && doc.comments.length > 0 ? "docs" : "calendar"
}

/** Everything linked to Northwind, from every app. */
export function getLinkedRecords(state: SaasState): SaasRecord[] {
  const northwind = getNorthwind(state)
  return [
    {
      app: "customers",
      recordId: NORTHWIND.customer,
      title: "$84,000 a year, Enterprise",
      status: northwind.health,
    },
    {
      app: "support",
      recordId: NORTHWIND.case,
      title: "Case 2214: export times out",
      status: northwind.case,
    },
    {
      app: "board",
      recordId: NORTHWIND.ticket,
      title: "ACME-482: CSV export times out",
      status: northwind.ticket,
    },
    {
      app: "files",
      recordId: NORTHWIND.file,
      title: "export.ts: stream rows in batches",
      status: northwind.fix,
    },
    {
      app: "automations",
      title: "Fix shipped",
      status: state.isMerged
        ? { tone: "done", label: "Ran just now" }
        : { tone: "idle", label: "Waits for the merge" },
    },
    {
      app: "docs",
      recordId: NORTHWIND.doc,
      title: "Northwind renewal brief",
      status: northwind.doc,
    },
    {
      app: "calendar",
      recordId: NORTHWIND.event,
      title: "Renewal call, 2:00 PM",
      status: { tone: "idle", label: "Today" },
    },
    {
      app: "rooms",
      title: "Atlas, 12 seats",
      status: { tone: "done", label: "Booked" },
    },
    {
      app: "mail",
      recordId: NORTHWIND.mail,
      title: "Contract renewal for 2027",
      status: northwind.hasAnswered
        ? { tone: "done", label: "Answered" }
        : { tone: "waiting", label: "Needs a reply" },
    },
    {
      app: "messages",
      recordId: NORTHWIND.chat,
      title: "Northwind team",
      status: {
        tone: "idle",
        label: state.isMerged ? "Assist, now" : "Daniel, 9:27",
      },
    },
    {
      app: "assets",
      recordId: NORTHWIND.asset,
      title: "renewal-2027.pdf",
      status: { tone: "idle", label: "1.8 MB" },
    },
    {
      app: "videos",
      recordId: NORTHWIND.video,
      title: "Exporting large tables",
      status: { tone: "idle", label: "4:12" },
    },
  ]
}

/** Open cases a person has to answer; the rest are Assist's. */
export function getWaitingCases(state: SaasState) {
  return state.cases.filter(
    ({ isSolved, owner }) => !isSolved && owner !== "assist"
  )
}

/** What you and your team do today, earliest first. */
export function getAgenda(state: SaasState) {
  return state.events
    .filter(
      ({ start, calendarId }) =>
        start.startsWith(state.today) &&
        (calendarId === "mine" || calendarId === "team")
    )
    .sort((a, b) => a.start.localeCompare(b.start))
}

/** Another booking of the same room at the same time. */
export function getRoomConflict(events: CalendarEvent[], event: CalendarEvent) {
  const { start, end } = getEventTimes(event, undefined)
  return events.find((other) => {
    if (other.id === event.id) return false
    if (!other.resourceIds?.some((id) => event.resourceIds?.includes(id)))
      return false
    const times = getEventTimes(other, undefined)
    return +times.start < +end && +start < +times.end
  })
}

const HOUR = 3_600_000

/** The soonest hour a room is free, on the half hour, between 8 and 6. */
export function findFreeRoom(
  rooms: readonly { id: string }[],
  events: CalendarEvent[],
  now: Date
) {
  let from = Math.ceil(+now / (HOUR / 2)) * (HOUR / 2)
  // A week of half hours: past that, the calendar is the better place to look.
  for (let step = 0; step < 336; step++, from += HOUR / 2) {
    const start = new Date(from)
    const end = new Date(from + HOUR)
    const closes = new Date(from).setHours(18, 0, 0, 0)
    if (start.getHours() < 8 || +end > closes) continue
    const room = rooms.find(
      ({ id }) =>
        !events.some((event) => {
          if (!event.resourceIds?.includes(id)) return false
          const times = getEventTimes(event, undefined)
          return +times.start < +end && from < +times.end
        })
    )
    if (room) return { roomId: room.id, start, end }
  }
  return undefined
}

/** The clock in an event's local time: `2:00 PM`. */
export function formatClock(value: string) {
  const [hours = 0, minutes = 0] = value.slice(11, 16).split(":").map(Number)
  const clock = `${((hours + 11) % 12) + 1}:${String(minutes).padStart(2, "0")}`
  return `${clock} ${hours < 12 ? "AM" : "PM"}`
}

/** The counts beside each app in the sidebar. Nothing to do shows nothing. */
export function getBadges(state: SaasState): Partial<Record<SaasApp, number>> {
  const counts: Partial<Record<SaasApp, number>> = {
    messages: state.chats.reduce((sum, chat) => sum + chat.unread, 0),
    mail: state.mails.filter((mail) => mail.isUnread && !mail.isArchived)
      .length,
    support: getWaitingCases(state).length,
  }
  return Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count > 0)
  )
}

/** A ticket with the next number, yours and due today until someone says so. */
export function createTicket(
  { tickets, today }: Pick<SaasState, "tickets" | "today">,
  title: string,
  status = "planned"
): SaasTicket {
  const last = Math.max(0, ...tickets.map(({ id }) => Number(id.split("-")[1])))
  return {
    id: `ACME-${last + 1}`,
    title,
    status,
    priority: "medium",
    assignee: ME,
    labels: [],
    due: today,
  }
}

/** A customer who starts today and renews in a year. */
export function createCustomer(name: string, today: string): SaasCustomer {
  const year = Number(today.slice(0, 4))
  return {
    id: createId("customer"),
    name,
    owner: ME,
    plan: "Starter",
    value: 0,
    health: "healthy",
    renews: `${year + 1}${today.slice(4)}`,
    since: year,
  }
}

export type SaasDocNode = { doc: SaasDoc; children: SaasDocNode[] }

/** The pages inside a page, each with its own, or the ones that start it all. */
export function getDocTree(docs: SaasDoc[], parentId?: string): SaasDocNode[] {
  return docs
    .filter((doc) => doc.parentId === parentId)
    .map((doc) => ({ doc, children: getDocTree(docs, doc.id) }))
}

/** The pages a page is inside, from the outermost. */
export function getDocPath(docs: SaasDoc[], doc: SaasDoc): SaasDoc[] {
  const parent = docs.find(({ id }) => id === doc.parentId)
  return parent ? [...getDocPath(docs, parent), parent] : []
}

/** An empty page, inside another when there is one. */
export function createDoc(id: string, parent?: SaasDoc): SaasDoc {
  return {
    id,
    parentId: parent?.id,
    icon: "📄",
    title: "",
    section: parent?.section ?? "Private",
    owner: ME,
    status: { tone: "active", label: "Draft" },
    edited: "Now",
    cover: 1,
    markdown: "",
    comments: [],
    links: [],
    isFavorite: false,
  }
}

/** The records the command palette finds, beside the apps themselves. */
export function getSearchRecords(state: SaasState): SaasLink[] {
  return [
    ...state.customers.map(({ id, name, plan }) => ({
      app: "customers" as const,
      recordId: id,
      title: name,
      detail: plan,
    })),
    ...state.tickets.map(({ id, title }) => ({
      app: "board" as const,
      recordId: id,
      title,
      detail: id,
    })),
    ...state.docs.map(({ id, title, section }) => ({
      app: "docs" as const,
      recordId: id,
      title,
      detail: section,
    })),
    ...state.files.map(({ path }) => ({
      app: "files" as const,
      recordId: path,
      title: getFileName(path),
      detail: path,
    })),
    ...state.cases.map(({ id, subject, customer }) => ({
      app: "support" as const,
      recordId: id,
      title: subject,
      detail: customer,
    })),
    ...state.mails
      .filter(({ isArchived }) => !isArchived)
      .map(({ id, subject, from }) => ({
        app: "mail" as const,
        recordId: id,
        title: subject,
        detail: from,
      })),
    ...state.chats.map(({ id, name }) => ({
      app: "messages" as const,
      recordId: id,
      title: name,
      detail: "Chat",
    })),
  ]
}

/** The last part of a path: `export.ts`. */
export function getFileName(path: string) {
  return path.slice(path.lastIndexOf("/") + 1)
}

export type DiffLine = {
  kind: "context" | "added" | "removed"
  content: string
  oldNumber?: number
  newNumber?: number
}

/** The lines two versions of a file share, and the ones only one has. */
export function getDiffLines(before: string, after: string): DiffLine[] {
  const old = before.split("\n")
  const next = after.split("\n")
  // How many lines the rest of both files share, from each pair of lines on.
  const shared = Array.from({ length: old.length + 1 }, () =>
    new Array<number>(next.length + 1).fill(0)
  )
  const at = (row: number, column: number) => shared[row]?.[column] ?? 0
  for (let row = old.length - 1; row >= 0; row--)
    for (let column = next.length - 1; column >= 0; column--)
      shared[row]![column] =
        old[row] === next[column]
          ? at(row + 1, column + 1) + 1
          : Math.max(at(row + 1, column), at(row, column + 1))

  const lines: DiffLine[] = []
  let row = 0
  let column = 0
  while (row < old.length || column < next.length) {
    const content = next[column]
    if (row < old.length && column < next.length && old[row] === content) {
      lines.push({
        kind: "context",
        content: content ?? "",
        oldNumber: ++row,
        newNumber: ++column,
      })
    } else if (
      row < old.length &&
      (column >= next.length || at(row + 1, column) >= at(row, column + 1))
    ) {
      lines.push({
        kind: "removed",
        content: old[row] ?? "",
        oldNumber: ++row,
      })
    } else {
      lines.push({
        kind: "added",
        content: content ?? "",
        newNumber: ++column,
      })
    }
  }
  return lines
}
