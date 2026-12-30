import { describe, expect, it } from "vitest"

import { createSaasState } from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-data"
import {
  filterChats,
  getCaseTab,
  getChatPreview,
  getCustomerLinks,
  getMailBox,
  searchMails,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-lists"
import {
  getWaitingCases,
  NORTHWIND,
  saasReducer,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-model"

const state = createSaasState(new Date(2026, 11, 7, 9, 30))

describe("filterChats", () => {
  it("finds a chat by something said in it", () => {
    const chat = state.chats.find(({ messages }) => messages[0]?.text)
    const word = chat?.messages[0]?.text ?? ""
    expect(filterChats(state.chats, "all", word.toUpperCase())).toContain(
      chat as NonNullable<typeof chat>
    )
  })

  it("keeps only groups, and only what is unread", () => {
    expect(
      filterChats(state.chats, "groups", "").every(({ personId }) => !personId)
    ).toBe(true)
    expect(
      filterChats(state.chats, "unread", "").every(({ unread }) => unread > 0)
    ).toBe(true)
  })
})

describe("getChatPreview", () => {
  it("says who wrote last in a group", () => {
    const merged = saasReducer(state, { type: "merge" })
    const chat = merged.chats.find(({ id }) => id === NORTHWIND.chat)
    if (!chat) throw new Error("The sample has no Northwind chat")
    expect(getChatPreview(chat)).toMatch(/^Assist: The export fix is merged/)
  })
})

describe("the mail boxes", () => {
  it("moves an archived mail, and searches one box", () => {
    const { mails } = saasReducer(state, {
      type: "mail-archive",
      id: NORTHWIND.mail,
      isArchived: true,
    })
    const ids = (box: "inbox" | "archive") =>
      searchMails(getMailBox(mails, box), "renewal").map(({ id }) => id)
    expect(ids("inbox")).not.toContain(NORTHWIND.mail)
    expect(ids("archive")).toContain(NORTHWIND.mail)
  })
})

describe("getCaseTab", () => {
  it("puts under Needs you what the sidebar counts", () => {
    expect(state.cases.filter((entry) => getCaseTab(entry) === "team")).toEqual(
      getWaitingCases(state)
    )
  })
})

describe("getCustomerLinks", () => {
  it("links a customer to their own cases", () => {
    const entry = state.cases.find(
      ({ customerId }) => customerId && customerId !== NORTHWIND.customer
    )
    const links = getCustomerLinks(state, entry?.customerId)
    expect(links.map(({ recordId }) => recordId)).toContain(entry?.id)
    expect(getCustomerLinks(state, "nobody")).toEqual([])
  })
})
