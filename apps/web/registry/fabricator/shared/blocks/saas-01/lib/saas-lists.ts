import { PEOPLE } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  getLinkedRecords,
  ME,
  NORTHWIND,
  type SaasCase,
  type SaasChat,
  type SaasCustomer,
  type SaasLink,
  type SaasMail,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

// What the lists of chats, mail, cases and customers show, and in which tab.

export const getFirstName = (name: string) => name.split(" ")[0] ?? name

export const CHAT_FILTERS = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "groups", label: "Groups" },
] as const

export type ChatFilter = (typeof CHAT_FILTERS)[number]["value"]

/** The chats behind a filter, by name or by anything said in them. */
export function filterChats(
  chats: readonly SaasChat[],
  filter: ChatFilter,
  search: string
) {
  const query = search.trim().toLowerCase()
  return chats.filter(
    (chat) =>
      (filter === "all" ||
        (filter === "unread" ? chat.unread > 0 : !chat.personId)) &&
      (!query ||
        chat.name.toLowerCase().includes(query) ||
        chat.messages.some(({ text }) => text?.toLowerCase().includes(query)))
  )
}

/** The last thing said, with who said it in a group. */
export function getChatPreview(chat: SaasChat) {
  const last = chat.messages.at(-1)
  if (!last) return "No messages yet"
  const text = last.text ?? (last.voice ? "Voice message" : last.link?.title)
  const isNamed = !chat.personId && last.author !== ME
  return isNamed ? `${getFirstName(PEOPLE[last.author].name)}: ${text}` : text
}

/** Who is in a group: `Daniel, Maya and you`. */
export function describeMembers({ memberIds }: SaasChat) {
  return `${memberIds.map((id) => getFirstName(PEOPLE[id].name)).join(", ")} and you`
}

export type MailBox = "inbox" | "archive"

export function getMailBox(mails: readonly SaasMail[], box: MailBox) {
  return mails.filter(({ isArchived }) => isArchived === (box === "archive"))
}

export function searchMails(mails: readonly SaasMail[], search: string) {
  const query = search.trim().toLowerCase()
  return mails.filter(({ from, subject, paragraphs }) =>
    [from, subject, ...paragraphs].some((text) =>
      text.toLowerCase().includes(query)
    )
  )
}

/** Cases people answer, the ones Assist has, and the ones that are done. */
export const CASE_TABS = [
  { value: "team", label: "Needs you" },
  { value: "assist", label: "Assist" },
  { value: "solved", label: "Solved" },
] as const

export type CaseTab = (typeof CASE_TABS)[number]["value"]

export function getCaseTab(entry: SaasCase): CaseTab {
  if (entry.isSolved) return "solved"
  return entry.owner === "assist" ? "assist" : "team"
}

export const CUSTOMER_FILTERS = [
  { value: "all", label: "All", matches: () => true },
  {
    value: "risk",
    label: "At risk",
    matches: ({ health }: SaasCustomer) => health === "risk",
  },
  {
    value: "enterprise",
    label: "Enterprise",
    matches: ({ plan }: SaasCustomer) => plan === "Enterprise",
  },
]

/** A customer's records in the other apps: their cases, or the whole story. */
export function getCustomerLinks(
  state: SaasState,
  customerId: string | undefined
): SaasLink[] {
  if (customerId === NORTHWIND.customer)
    return getLinkedRecords(state)
      .filter(({ app }) => app !== "customers")
      .map((record) => ({ ...record, detail: record.status.label }))
  return state.cases
    .filter((entry) => entry.customerId === customerId)
    .map(({ id, subject }) => ({
      app: "support",
      recordId: id,
      title: subject,
      detail: `Case ${id}`,
    }))
}
