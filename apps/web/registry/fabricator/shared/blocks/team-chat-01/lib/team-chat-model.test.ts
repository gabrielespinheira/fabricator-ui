import { describe, expect, it } from "bun:test"

import {
  PEOPLE,
  ROOMS,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/fabricator/shared/blocks/team-chat-01/lib/team-chat-data"
import {
  countNewActivity,
  countNewReplies,
  createTeamChatState,
  describePeople,
  describeReaction,
  getActivity,
  getAdjacentRoom,
  getAttention,
  getBadge,
  getNextUnread,
  getSaved,
  getThreads,
  getThreadSummary,
  getTranscriptRows,
  getUnread,
  isInThread,
  ME,
  mentions,
  type Room,
  searchRooms,
  type TeamChatAction,
  teamChatReducer,
  type TeamChatState,
  type TeamMessage,
  toPlainText,
} from "@/registry/fabricator/shared/blocks/team-chat-01/lib/team-chat-model"

const say = (
  id: string,
  authorId: string,
  sentAt: number,
  extra: Partial<TeamMessage> = {}
): TeamMessage => ({ id, authorId, sentAt, text: id, ...extra })

const channel = (messages: TeamMessage[], extra: Partial<Room> = {}): Room => ({
  id: "team",
  kind: "channel",
  name: "team",
  memberIds: ["maya"],
  lastReadAt: 10,
  messages,
  ...extra,
})

const run = (state: TeamChatState, ...actions: TeamChatAction[]) =>
  actions.reduce(teamChatReducer, state)

const start = (...rooms: Room[]) =>
  run(createTeamChatState({ kind: "home" }), { type: "load", rooms })

const show = (id: string): TeamChatAction => ({
  type: "show",
  view: { kind: "room", id },
  at: 100,
})

const getRoom = (state: TeamChatState, id = "team") =>
  state.rooms.find((room) => room.id === id)!

describe("catching up", () => {
  const room = channel([
    say("old", "maya", 5),
    say("mine", ME, 11),
    say("first", "maya", 12),
    say("second", "maya", 13),
  ])

  it("keeps the New line while the count falls as you read", () => {
    const opened = run(start(room), show("team"))
    expect(opened.newFrom.team).toBe(10)
    expect(getUnread(getRoom(opened))).toHaveLength(2)

    const read = run(opened, { type: "read", roomId: "team", at: 12 })
    expect(getUnread(getRoom(read)).map(({ id }) => id)).toEqual(["second"])
    expect(read.newFrom.team).toBe(10)
  })

  it("never unreads by scrolling back up", () => {
    const read = run(
      start(room),
      { type: "read", roomId: "team", at: 13 },
      { type: "read", roomId: "team", at: 5 }
    )
    expect(getUnread(getRoom(read))).toHaveLength(0)
  })

  it("drops the line the next time the room opens with nothing new", () => {
    const state = run(
      start(room),
      show("team"),
      { type: "read", roomId: "team", at: 13 },
      { type: "show", view: { kind: "home" }, at: 100 },
      show("team")
    )
    expect(state.newFrom.team).toBeUndefined()
  })

  it("puts the line above a message marked unread", () => {
    const state = run(
      start(room),
      { type: "read", roomId: "team", at: 13 },
      { type: "unread", roomId: "team", messageId: "second" }
    )
    expect(getUnread(getRoom(state)).map(({ id }) => id)).toEqual(["second"])
    expect(state.newFrom.team).toBe(12)
  })

  it("counts what I send as having read what's above", () => {
    const state = run(start(room), {
      type: "add",
      roomId: "team",
      message: say("answer", ME, 20),
    })
    expect(getUnread(getRoom(state))).toHaveLength(0)
  })
})

describe("what a row says", () => {
  it("counts mentions in a channel, and every message in a direct one", () => {
    const messages = [
      say("a", "maya", 11),
      say("b", "maya", 12, { text: "@me ready?" }),
    ]
    expect(getBadge(channel(messages))).toBe(1)
    expect(getBadge(channel(messages, { kind: "direct" }))).toBe(2)
    expect(getAttention(channel([say("a", "maya", 11)]))).toBe("unread")
  })

  it("stays quiet when muted", () => {
    const muted = channel([say("b", "maya", 12, { text: "@me" })], {
      isMuted: true,
    })
    expect(getAttention(muted)).toBe("quiet")
  })

  it("finds mentions, not addresses", () => {
    expect(mentions("ask @maya, please", "maya")).toBe(true)
    expect(mentions("@channel lunch", "maya")).toBe(true)
    expect(mentions("ada@maya.com", "maya")).toBe(false)
    expect(mentions("@mayaland", "maya")).toBe(false)
  })
})

describe("getTranscriptRows", () => {
  const timeFormat = SAMPLE_TIME_FORMAT
  const noon = Date.UTC(2026, 10, 24, 12)
  const minute = 60_000
  const getKinds = (messages: TeamMessage[], newFrom?: number) =>
    getTranscriptRows(messages, { now: noon, timeFormat, newFrom }).map(
      (row) =>
        row.type === "message" ? `${row.id}${row.isFirst ? "*" : ""}` : row.type
    )

  it("joins one person's messages within five minutes", () => {
    expect(
      getKinds([
        say("a", "maya", noon),
        say("b", "maya", noon + 4 * minute),
        say("c", "maya", noon + 10 * minute),
        say("d", ME, noon + 11 * minute),
      ])
    ).toEqual(["day", "a*", "b", "c*", "d*"])
  })

  it("puts one New line above the first unread, and starts a run there", () => {
    expect(
      getKinds(
        [
          say("a", "maya", noon),
          say("mine", ME, noon + minute),
          say("b", "maya", noon + 2 * minute),
          say("c", "maya", noon + 3 * minute),
        ],
        noon
      )
    ).toEqual(["day", "a*", "mine*", "new", "b*", "c"])
  })

  it("labels each day", () => {
    const rows = getTranscriptRows(
      [say("a", "maya", noon - 24 * 60 * minute), say("b", "maya", noon)],
      { now: noon, timeFormat }
    )
    expect(
      rows.flatMap((row) => (row.type === "day" ? row.label : []))
    ).toEqual(["Yesterday", "Today"])
  })
})

describe("threads", () => {
  const root = say("root", "maya", 5, {
    replies: [
      say("r1", ME, 11),
      say("r2", "daniel", 12),
      say("r3", "maya", 13),
    ],
    threadReadAt: 11,
  })

  it("counts new replies in the threads I'm in, until I open them", () => {
    const state = start(channel([root]))
    expect(countNewReplies(state.rooms)).toBe(2)
    const opened = run(state, {
      type: "open-thread",
      thread: { roomId: "team", messageId: "root" },
      at: 100,
    })
    expect(countNewReplies(opened.rooms)).toBe(0)
  })

  it("lists who answered, the latest first", () => {
    expect(getThreadSummary(root)).toEqual({
      count: 3,
      lastAt: 13,
      personIds: ["maya", "daniel", ME],
      newCount: 2,
    })
  })

  it("leaves out threads I'm not in", () => {
    const other = say("other", "maya", 6, { replies: [say("x", "daniel", 7)] })
    expect(getThreads([channel([other, root])])).toHaveLength(1)
    expect(getThreadSummary(other)?.newCount).toBe(0)
  })

  it("adds a reply under its message, and reads an open thread", () => {
    const thread = { roomId: "team", messageId: "root" }
    const state = run(
      start(channel([root])),
      { type: "open-thread", thread, at: 13 },
      {
        type: "add",
        roomId: "team",
        threadId: "root",
        message: say("r4", "maya", 200),
      }
    )
    expect(getRoom(state).messages).toHaveLength(1)
    expect(getThreadSummary(getRoom(state).messages[0]!)).toMatchObject({
      count: 4,
      newCount: 0,
    })
  })
})

describe("activity", () => {
  it("holds mentions, answers and reactions to me, the latest first", () => {
    const rooms = [
      channel([
        say("ping", "maya", 20, { text: "@me ready?" }),
        say("mine", ME, 11, {
          reactions: [
            { emoji: "👀", personIds: ["maya", ME] },
            { emoji: "✅", personIds: [ME] },
          ],
          replies: [say("answer", "daniel", 30)],
        }),
      ]),
    ]
    expect(getActivity(rooms).map(({ kind }) => kind)).toEqual([
      "reply",
      "mention",
      "reaction",
    ])
    expect(countNewActivity(rooms, 20)).toBe(1)
  })
})

describe("changes to a message", () => {
  const base = start(
    channel([say("a", "maya", 5, { replies: [say("r", ME, 6)] })])
  )
  const react: TeamChatAction = {
    type: "react",
    roomId: "team",
    messageId: "r",
    emoji: "🎉",
  }

  it("adds my reaction, and takes it back", () => {
    const reacted = run(base, react)
    const getReply = (state: TeamChatState) =>
      getRoom(state).messages[0]!.replies![0]!
    expect(getReply(reacted).reactions).toEqual([
      { emoji: "🎉", personIds: [ME] },
    ])
    expect(getReply(run(reacted, react)).reactions).toEqual([])
  })

  it("fails, retries and lands", () => {
    const ids = { roomId: "team", messageId: "r" }
    const failed = run(base, { type: "status", ...ids, status: "failed" })
    expect(getRoom(failed).messages[0]!.replies![0]!.status).toBe("failed")
    const landed = run(
      failed,
      { type: "retry", ...ids, at: 50 },
      { type: "status", ...ids }
    )
    expect(getRoom(landed).messages[0]!.replies![0]).toEqual(say("r", ME, 50))
  })

  it("saves the last first, from threads too, and forgets a deleted one", () => {
    const saved = run(
      base,
      { type: "save", messageId: "a" },
      { type: "save", messageId: "r" }
    )
    const getIds = (state: TeamChatState) =>
      getSaved(state.rooms, state.savedIds).map(({ message }) => message.id)
    expect(getIds(saved)).toEqual(["r", "a"])
    expect(
      getIds(run(saved, { type: "delete", roomId: "team", messageId: "r" }))
    ).toEqual(["a"])
  })
})

describe("getting around", () => {
  const rooms = [
    channel([], { id: "a", name: "alpha" }),
    channel([say("x", "maya", 11)], { id: "b", name: "beta" }),
    channel([say("y", "maya", 12, { text: "@me" })], { id: "c", name: "alps" }),
  ]

  it("goes to the next room with news, round the end", () => {
    expect(getNextUnread(rooms, "a")?.id).toBe("b")
    expect(getNextUnread(rooms, "c")?.id).toBe("b")
    expect(getNextUnread([rooms[0]!], "a")).toBeUndefined()
  })

  it("stops at either end of the list", () => {
    expect(getAdjacentRoom(rooms, "a", -1)?.id).toBe("a")
    expect(getAdjacentRoom(rooms, "a", 1)?.id).toBe("b")
    expect(getAdjacentRoom(rooms, "c", 1)?.id).toBe("c")
  })

  it("searches by name with what needs me first", () => {
    const search = (query: string) =>
      searchRooms(rooms, [], query).map(({ id }) => id)
    expect(search("")).toEqual(["c", "b", "a"])
    expect(search("#al")).toEqual(["c", "a"])
    expect(search("nothing")).toEqual([])
  })
})

describe("catching up at once", () => {
  const load = () =>
    teamChatReducer(createTeamChatState({ kind: "home" }), {
      type: "load",
      rooms: ROOMS,
    })

  it("reads every channel and leaves the direct messages", () => {
    const { rooms } = teamChatReducer(load(), {
      type: "read-all",
      kind: "channel",
      at: SAMPLE_NOW,
    })
    const count = (kind: Room["kind"]) =>
      rooms
        .filter((room) => room.kind === kind)
        .reduce((total, room) => total + getUnread(room).length, 0)
    expect(count("channel")).toBe(0)
    expect(count("direct")).toBeGreaterThan(0)
  })

  it("reads activity when it opens, and keeps what was new marked", () => {
    const first = teamChatReducer(load(), {
      type: "show",
      view: { kind: "activity" },
      at: 100,
    })
    expect(first.activityReadAt).toBe(100)
    expect(first.activityNewFrom).toBe(0)
    const second = teamChatReducer(first, {
      type: "show",
      view: { kind: "activity" },
      at: 200,
    })
    expect(second.activityNewFrom).toBe(100)
  })

  it("counts answers again once a thread is closed", () => {
    const thread = { roomId: "launch", messageId: "" }
    const root = ROOMS.find(({ id }) => id === "launch")!.messages.find(
      (message) => (message.replies?.length ?? 0) > 0 && isInThread(message)
    )!
    thread.messageId = root.id
    const reply = { id: "late", authorId: "nora", text: "Done." }
    const open = teamChatReducer(load(), {
      type: "open-thread",
      thread,
      at: SAMPLE_NOW,
    })
    const add = (state: typeof open) =>
      countNewReplies(
        teamChatReducer(state, {
          type: "add",
          roomId: "launch",
          threadId: root.id,
          message: { ...reply, sentAt: SAMPLE_NOW + 1 },
        }).rooms
      )
    expect(add(open)).toBe(0)
    expect(add(teamChatReducer(open, { type: "close-thread" }))).toBe(1)
  })
})

describe("words", () => {
  it("writes names in place of ids", () => {
    expect(toPlainText({ text: "Ask @maya or @ghost" }, PEOPLE)).toBe(
      "Ask @Maya Chen or @ghost"
    )
    const files = [
      { id: "1", name: "a.png", size: "1 KB" },
      { id: "2", name: "b.png", size: "1 KB" },
    ]
    expect(toPlainText({ text: "", files }, PEOPLE)).toBe("a.png and 1 more")
  })

  it("says who reacted, and who a line is about", () => {
    expect(
      describeReaction({ emoji: "👀", personIds: ["maya", ME] }, PEOPLE)
    ).toBe("Maya Chen and You reacted with 👀")
    expect(describePeople(["maya", "emma", "tom"], PEOPLE)).toBe(
      "Maya Chen and 2 others"
    )
  })
})

describe("the sample", () => {
  it("starts with something to catch up on", () => {
    const launch = ROOMS.find(({ id }) => id === "launch")!
    expect(getUnread(launch).length).toBeGreaterThan(6)
    expect(getBadge(launch)).toBe(1)
    expect(countNewReplies(ROOMS)).toBe(2)
  })

  it("is in order, by people who exist, before now", () => {
    const ids = new Set(PEOPLE.map(({ id }) => id))
    for (const { messages } of ROOMS) {
      const all = messages.flatMap((message) => [
        message,
        ...(message.replies ?? []),
      ])
      expect(all.every(({ authorId }) => ids.has(authorId))).toBe(true)
      expect(all.every(({ sentAt }) => sentAt <= SAMPLE_NOW)).toBe(true)
      const times = messages.map(({ sentAt }) => sentAt)
      expect(times).toEqual(times.toSorted((a, b) => a - b))
    }
  })
})
