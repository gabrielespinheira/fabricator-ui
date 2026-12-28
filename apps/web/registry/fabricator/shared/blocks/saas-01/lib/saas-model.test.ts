import { describe, expect, it } from "vitest"

import {
  createSaasState,
  ROOMS,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-data"
import {
  completeTask,
  createDoc,
  findFreeRoom,
  getBadges,
  getDiffLines,
  getDocPath,
  getDocTree,
  getLinkedRecords,
  getNorthwind,
  getRenewalSteps,
  getRoomConflict,
  getSearchRecords,
  getWaitingCases,
  NORTHWIND,
  type SaasAction,
  type SaasDocNode,
  saasReducer,
  type SaasState,
} from "@/registry/fabricator/shared/blocks/saas-01/lib/saas-model"

// A Wednesday, so the week has days on both sides.
const start = () => createSaasState(new Date(2026, 10, 25, 9, 41))
const run = (state: SaasState, ...actions: SaasAction[]) =>
  actions.reduce(saasReducer, state)
const find = <T extends { id: string }>(list: T[], id: string) => {
  const entry = list.find((item) => item.id === id)
  if (!entry) throw new Error(`No record ${id}`)
  return entry
}

describe("the merge", () => {
  it("updates every linked app", () => {
    const before = start()
    const after = run(before, { type: "merge" })

    expect(find(after.tickets, NORTHWIND.ticket).status).toBe("done")
    expect(find(after.customers, NORTHWIND.customer).health).toBe("healthy")
    const solved = find(after.cases, NORTHWIND.case)
    expect(solved).toMatchObject({ isSolved: true, suggestion: undefined })
    expect(solved.messages.at(-1)?.author).toBe("assist")
    const chat = find(after.chats, NORTHWIND.chat)
    expect(chat.messages.at(-1)?.link?.app).toBe("automations")
    expect(chat.unread).toBe(1)
    expect(find(after.docs, NORTHWIND.doc).markdown).toContain(
      "- [x] Merge the export fix"
    )
    expect(after.files.every((file) => file.main === file.saved)).toBe(true)
    expect(after.runs).toHaveLength(1)

    expect(getNorthwind(before).health.label).toBe("At risk")
    expect(getNorthwind(after).health.label).toBe("Healthy")
    expect(getRenewalSteps(after).map(({ status }) => status.label)).toEqual([
      "Solved",
      "Done",
      "Merged",
      "1 comment",
      "2:00 PM, Atlas",
    ])
    expect(getWaitingCases(after)).toHaveLength(
      getWaitingCases(before).length - 1
    )
  })

  it("changes nothing the second time", () => {
    const merged = run(start(), { type: "merge" })
    expect(run(merged, { type: "merge" })).toBe(merged)
  })

  it("keeps an unsaved edit out of the main branch", () => {
    const state = run(
      start(),
      { type: "file-draft", path: "README.md", draft: "# Draft" },
      { type: "merge" }
    )
    const readme = state.files.find(({ path }) => path === "README.md")
    expect(readme?.draft).toBe("# Draft")
    expect(readme?.main).toBe(readme?.saved)
    expect(readme?.main).not.toBe("# Draft")
  })
})

describe("pages inside pages", () => {
  it("nests every page once, under the page it names", () => {
    const { docs } = start()
    const count = (nodes: SaasDocNode[]): number =>
      nodes.reduce((sum, { children }) => sum + 1 + count(children), 0)
    expect(count(getDocTree(docs))).toBe(docs.length)
    const checklist = find(docs, "release-checklist")
    expect(getDocPath(docs, checklist).map(({ id }) => id)).toEqual([
      "handbook",
      "releases",
    ])
  })

  it("opens a page added from another app, in its parent's section", () => {
    const before = run(start(), { type: "open", app: "board" })
    const parent = find(before.docs, "handbook")
    const after = run(before, {
      type: "doc-add",
      doc: createDoc("new", parent),
    })
    expect(after.app).toBe("docs")
    expect(after.open.docs).toBe("new")
    expect(find(after.docs, "new")).toMatchObject({
      parentId: "handbook",
      section: "Company",
    })
  })
})

describe("the records", () => {
  it("links only to records that exist", () => {
    const state = run(start(), { type: "merge" })
    const ids: Partial<Record<string, string[]>> = {
      board: state.tickets.map(({ id }) => id),
      docs: state.docs.map(({ id }) => id),
      files: state.files.map(({ path }) => path),
      assets: state.assets.map(({ id }) => id),
      calendar: state.events.map(({ id }) => id),
      messages: state.chats.map(({ id }) => id),
      mail: state.mails.map(({ id }) => id),
      support: state.cases.map(({ id }) => id),
      customers: state.customers.map(({ id }) => id),
    }
    const links = [
      ...getLinkedRecords(state),
      ...getRenewalSteps(state),
      ...getSearchRecords(state),
      ...state.docs.flatMap((doc) => doc.links),
      ...state.mails.flatMap((mail) => mail.links ?? []),
      ...state.assets.flatMap((asset) => asset.link ?? []),
      ...state.chats.flatMap((chat) =>
        chat.messages.flatMap((message) => message.link ?? [])
      ),
      ...state.cases.flatMap((entry) =>
        entry.messages.flatMap((message) => message.link ?? [])
      ),
    ]
    const broken = links.filter(
      ({ app, recordId }) =>
        recordId && ids[app] && !ids[app].includes(recordId)
    )
    expect(broken).toEqual([])
    for (const entry of state.cases)
      if (entry.customerId) find(state.customers, entry.customerId)
    for (const { comments, markdown } of state.docs)
      for (const { block } of comments) expect(markdown).toContain(block)
  })

  it.each([0, 1, 2, 3, 4, 5, 6])(
    "never books a room twice, opened on weekday %s",
    (weekday) => {
      const { events } = createSaasState(new Date(2026, 10, 22 + weekday, 9))
      expect(new Set(events.map(({ id }) => id)).size).toBe(events.length)
      for (const { id } of ROOMS) {
        const booked = events
          .filter(({ resourceIds }) => resourceIds?.includes(id))
          .toSorted((a, b) => a.start.localeCompare(b.start))
        for (const [index, event] of booked.entries()) {
          const next = booked[index + 1]
          if (next) expect(event.end <= next.start).toBe(true)
        }
      }
    }
  )
})

describe("moving around", () => {
  it("keeps what each app has open", () => {
    const state = run(
      start(),
      { type: "open", app: "mail", recordId: "q1" },
      { type: "open", app: "board" },
      { type: "open", app: "mail" }
    )
    expect(state.open.mail).toBe("q1")
    expect(state.isDetail).toBe(false)
  })

  it("counts only what waits", () => {
    const state = start()
    expect(getBadges(state)).toEqual({ messages: 3, mail: 2, support: 3 })
    const read = run(state, { type: "chat-read", id: "design" })
    expect(getBadges(read)).not.toHaveProperty("messages")
    expect(run(read, { type: "chat-read", id: "design" })).toBe(read)
  })
})

describe("talking", () => {
  it("retires Assist's draft once you answer", () => {
    const message = { id: "x", author: "ada" as const, time: "Now", text: "Hi" }
    const state = run(start(), { type: "case-message", id: "2214", message })
    expect(find(state.cases, "2214").suggestion).toBeUndefined()
    expect(getNorthwind(state).case.label).toBe("Answered")
  })

  it("marks what you wrote as read when they answer", () => {
    const state = run(
      start(),
      {
        type: "chat-message",
        id: "maya",
        message: { id: "1", author: "ada", time: "Now", receipt: "sent" },
      },
      {
        type: "chat-message",
        id: "maya",
        message: { id: "2", author: "maya", time: "Now", text: "Ok" },
      }
    )
    expect(find(state.chats, "maya").messages.at(-2)?.receipt).toBe("read")
  })

  it("takes a reaction back", () => {
    const react = {
      type: "chat-react",
      id: "northwind",
      messageId: "n4",
      emoji: "👏",
    } as const
    const reactions = (state: SaasState) =>
      find(find(state.chats, "northwind").messages, "n4").reactions
    const once = run(start(), react)
    expect(reactions(once)).toEqual([{ emoji: "👏", count: 3, isMine: true }])
    expect(reactions(run(once, react))?.[0]?.count).toBe(2)
  })
})

it("ticks one task and leaves the rest", () => {
  expect(completeTask("- [ ] Ship\n  - [ ] Test it\n- [ ] Tell", "Test")).toBe(
    "- [ ] Ship\n  - [x] Test it\n- [ ] Tell"
  )
})

it("opens a new file, and an existing one instead of a second", () => {
  const state = run(start(), { type: "file-add", path: "src/new.ts" })
  expect(state.files.at(-1)).toMatchObject({ main: null, draft: "" })
  const again = run(state, { type: "file-add", path: "src/new.ts" })
  expect(again.files).toHaveLength(state.files.length)
})

it("rebuilds both versions of a file from its diff", () => {
  const file = start().files.find(({ path }) => path === NORTHWIND.file)
  const [before, after] = [file?.main ?? "", file?.saved ?? ""]
  const lines = getDiffLines(before, after)
  const side = (kind: "added" | "removed") =>
    lines
      .filter((line) => line.kind === "context" || line.kind === kind)
      .map(({ content }) => content)
      .join("\n")
  expect(side("removed")).toBe(before)
  expect(side("added")).toBe(after)
  expect(lines.some(({ kind }) => kind === "removed")).toBe(true)
  expect(getDiffLines("a", "a")).toEqual([
    { kind: "context", content: "a", oldNumber: 1, newNumber: 1 },
  ])
})

describe("rooms", () => {
  const at = (hour: number, minutes = 0) =>
    new Date(2026, 10, 25, hour, minutes)
  const book = (id: string, room: string, from: Date, to: Date) => ({
    id,
    title: id,
    start: from.toISOString(),
    end: to.toISOString(),
    resourceIds: [room],
  })
  const planning = book("planning", "atlas", at(10), at(11))

  it("reports a clash only in the same room at the same time", () => {
    const events = [planning]
    expect(
      getRoomConflict(events, book("new", "atlas", at(10, 30), at(11, 30)))?.id
    ).toBe("planning")
    // Back to back, another room, and the booking being moved itself.
    expect(
      getRoomConflict(events, book("new", "atlas", at(11), at(12)))
    ).toBeUndefined()
    expect(
      getRoomConflict(events, book("new", "boreal", at(10), at(11)))
    ).toBeUndefined()
    expect(getRoomConflict(events, planning)).toBeUndefined()
  })

  it("finds the next free hour in opening hours", () => {
    const rooms = [{ id: "atlas" }]
    expect(findFreeRoom(rooms, [planning], at(9, 41))?.start).toEqual(at(11))
    // Too late today for a whole hour: tomorrow at 8.
    expect(findFreeRoom(rooms, [], at(17, 20))?.start).toEqual(
      new Date(2026, 10, 26, 8)
    )
  })
})

describe("the inboxes", () => {
  it("lowers the mail badge once a mail is read", () => {
    const before = start()
    const unread = before.mails.find((mail) => mail.isUnread)
    if (!unread) throw new Error("No unread mail")
    const after = run(before, { type: "mail-read", id: unread.id })
    expect(find(after.mails, unread.id).isUnread).toBe(false)
    expect(after.mails.filter((mail) => mail.isUnread)).toHaveLength(
      before.mails.filter((mail) => mail.isUnread).length - 1
    )
  })

  it("takes a solved case off the waiting list, and puts it back", () => {
    const before = start()
    const [waiting] = getWaitingCases(before)
    if (!waiting) throw new Error("No waiting case")
    const solved = run(before, {
      type: "case-solve",
      id: waiting.id,
      isSolved: true,
    })
    expect(getWaitingCases(solved).map(({ id }) => id)).not.toContain(
      waiting.id
    )
    const reopened = run(solved, {
      type: "case-solve",
      id: waiting.id,
      isSolved: false,
    })
    expect(getWaitingCases(reopened)).toEqual(getWaitingCases(before))
  })
})
