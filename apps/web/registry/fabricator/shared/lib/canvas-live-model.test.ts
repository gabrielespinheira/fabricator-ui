import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createCanvasController } from "./canvas-controller"
import { getSharedFields } from "./canvas-live-doc"
import { getCommentPlace } from "./canvas-live-kit"
import {
  type CanvasLiveMessage,
  type CanvasLivePort,
  type CanvasRoomOptions,
  createCanvasRoom,
} from "./canvas-live-model"
import { type CanvasEdge, type CanvasNode } from "./canvas-model"

const node = (
  id: string,
  x = 0,
  extra: Partial<CanvasNode> = {}
): CanvasNode => ({
  id,
  position: { x, y: 0 },
  data: { title: id },
  ...extra,
})
const line = (source: string, target: string): CanvasEdge => ({
  id: `${source}-${target}`,
  source,
  target,
})

const NODES = [node("a"), node("b", 200), node("c", 400)]
const EDGES = [line("a", "b"), line("b", "c")]

type Listener = Parameters<CanvasLivePort["subscribe"]>[0]

/** A room's wires: messages wait in one queue per pair until they're let through. */
function createHub() {
  const members = new Map<string, Listener>()
  const queues = new Map<string, string[]>()
  const down = new Set<string>()
  const sent: { from: string; message: CanvasLiveMessage }[] = []
  let isHeld = false
  const deliver = (key: string) => {
    const [, to = ""] = key.split(">")
    const text = queues.get(key)?.shift()
    if (text !== undefined && !down.has(to))
      members.get(to)?.message(JSON.parse(text))
  }
  return {
    sent,
    port: (name: string): CanvasLivePort => ({
      send: (message) => {
        if (down.has(name)) return
        sent.push({ from: name, message })
        for (const other of members.keys()) {
          if (other === name) continue
          const key = `${name}>${other}`
          queues.set(key, [...(queues.get(key) ?? []), JSON.stringify(message)])
          if (!isHeld) deliver(key)
        }
      },
      subscribe: (listener) => {
        members.set(name, listener)
        listener.status("open")
        return () => members.delete(name)
      },
    }),
    hold: () => {
      isHeld = true
    },
    /** One message from a pair that has any, in an order `pick` chooses. */
    letOne: (pick: (count: number) => number) => {
      const waiting = [...queues].filter(([, queue]) => queue.length > 0)
      const [key] = waiting[pick(waiting.length)] ?? []
      if (key === undefined) return false
      deliver(key)
      return true
    },
    /** Sends one that's waiting twice, or moves it to the back. */
    muddle: (pick: (count: number) => number) => {
      const waiting = [...queues].filter(([, queue]) => queue.length > 1)
      const [, queue] = waiting[pick(waiting.length)] ?? []
      if (!queue) return
      const at = pick(queue.length)
      const [text] = pick(2) === 0 ? queue.slice(at) : queue.splice(at, 1)
      if (text !== undefined) queue.push(text)
    },
    release: () => {
      isHeld = false
    },
    /** Loses everything that's on its way. */
    drop: () => queues.clear(),
    cut: (name: string) => {
      down.add(name)
      members.get(name)?.status("closed")
    },
    mend: (name: string) => {
      down.delete(name)
      members.get(name)?.status("open")
    },
  }
}

type Hub = ReturnType<typeof createHub>

function join(
  hub: Hub,
  name: string,
  {
    nodes = NODES,
    edges = EDGES,
    ...options
  }: Partial<CanvasRoomOptions> & {
    nodes?: CanvasNode[]
    edges?: CanvasEdge[]
  } = {}
) {
  let count = 0
  const canvas = createCanvasController({
    defaultNodes: nodes,
    defaultEdges: edges,
    // Ids start with the name, so who comes first by id is the test's choice.
    createId: () => `${name}${(count += 1)}`,
  })
  const room = createCanvasRoom(canvas, {
    port: hub.port(name),
    person: { name },
    ...options,
  })
  const leave = room.connect()
  return { ...canvas, room, leave }
}

type Member = ReturnType<typeof join>

/** What everyone should agree on. */
function read({ api }: Pick<Member, "api">) {
  const byId = (
    [a]: readonly [string, unknown],
    [b]: readonly [string, unknown]
  ) => (a < b ? -1 : 1)
  const list = (elements: readonly (CanvasNode | CanvasEdge)[]) =>
    elements
      .map(
        (element) =>
          [
            element.id,
            Object.fromEntries([...getSharedFields(element)].sort(byId)),
          ] as const
      )
      .sort(byId)
  return { nodes: list(api.getNodes()), edges: list(api.getEdges()) }
}

const settle = (time = 400) => vi.advanceTimersByTime(time)

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function setup() {
  const hub = createHub()
  const a = join(hub, "a")
  settle(1500)
  const b = join(hub, "b")
  settle()
  return { hub, a, b }
}

describe("editing together", () => {
  it("shows each one's edits to the others", () => {
    const { a, b } = setup()
    a.api.updateNodeData("a", { title: "Start" })
    b.api.moveNodes(["b"], { x: 10, y: 5 })
    b.api.addNodes([node("d", 600)])
    a.api.deleteElements({ edgeIds: ["a-b"] })
    settle()
    expect(a.api.getNode("b")?.position).toEqual({ x: 210, y: 5 })
    expect(b.api.getNode("a")?.data.title).toBe("Start")
    expect(a.api.getNodes().map(({ id }) => id)).toEqual(["a", "b", "c", "d"])
    expect(b.api.getEdges().map(({ id }) => id)).toEqual(["b-c"])
    expect(read(a)).toEqual(read(b))
  })

  it("keeps two values of one node that two people changed at once", () => {
    const { hub, a, b } = setup()
    hub.hold()
    a.api.updateNodeData("a", { title: "Mine" })
    b.api.updateNodeData("a", { note: "Theirs" })
    b.api.updateNode("a", { color: "green" })
    settle()
    while (hub.letOne(() => 0)) settle(60)
    expect(a.api.getNode("a")).toMatchObject({
      color: "green",
      data: { title: "Mine", note: "Theirs" },
    })
    expect(read(a)).toEqual(read(b))
  })

  it("sends a drag as a few messages and not one per frame", () => {
    const { hub, a, b } = setup()
    hub.sent.length = 0
    for (let frame = 0; frame < 60; frame++) {
      a.api.commit(
        [{ id: "a", type: "position", position: { x: frame, y: 0 } }],
        [],
        { key: "drag" }
      )
      vi.advanceTimersByTime(16)
    }
    settle()
    const changes = hub.sent.filter(({ message }) => message.type === "change")
    expect(changes.length).toBeLessThan(25)
    expect(changes.length).toBeGreaterThan(10)
    expect(b.api.getNode("a")?.position.x).toBe(59)
  })

  it("sends nothing for a selection, a measure or what came from others", () => {
    const { hub, a, b } = setup()
    hub.sent.length = 0
    a.api.select({ nodeIds: ["a"] })
    a.api.applyNodeChanges([
      { id: "a", type: "dimensions", dimensions: { width: 100, height: 40 } },
    ])
    b.api.updateNodeData("b", { title: "B" })
    settle()
    expect(
      hub.sent.flatMap(({ from, message }) =>
        message.type === "change" ? [from] : []
      )
    ).toEqual(["b"])
    expect(b.api.getNode("a")?.selected).toBeFalsy()
  })

  it("keeps icons and callbacks at home", () => {
    const { a, b } = setup()
    const icon = { $$typeof: Symbol.for("react.element"), type: "svg" }
    a.api.addNodes([
      node("d", 600, { data: { title: "D", icon, onPress: () => {} } }),
    ])
    settle()
    expect(b.api.getNode("d")?.data).toEqual({ title: "D" })
    expect(a.api.getNode("d")?.data.icon).toBe(icon)
  })

  it("lets a delete win, and takes what hung on it along everywhere", () => {
    const { hub, a, b } = setup()
    hub.hold()
    a.api.deleteElements({ nodeIds: ["c"] })
    b.api.updateNodeData("c", { title: "Still here" })
    b.api.connect({
      source: "a",
      target: "c",
      sourceHandle: null,
      targetHandle: null,
    })
    b.api.addNodes([node("child", 5, { parentId: "c" })])
    settle()
    while (hub.letOne(() => 0)) settle(60)
    settle()
    while (hub.letOne(() => 0)) settle(60)
    for (const { api } of [a, b]) {
      expect(api.getNode("c")).toBeUndefined()
      expect(api.getEdges().map(({ id }) => id)).toEqual(["a-b"])
      // What was put in a group that went stays where it was seen.
      expect(api.getNode("child")).toMatchObject({ position: { x: 405, y: 0 } })
      expect(api.getNode("child")?.parentId).toBeUndefined()
    }
    expect(read(a)).toEqual(read(b))
  })
})

describe("undo", () => {
  it("takes back only what this person did", () => {
    const { a, b } = setup()
    a.api.updateNodeData("a", { title: "One" })
    settle()
    b.api.updateNodeData("a", { note: "Two" })
    settle()
    expect(b.api.getCommandContext().state.canUndo).toBe(true)
    a.api.undo()
    settle()
    for (const { api } of [a, b])
      expect(api.getNode("a")?.data).toEqual({ title: "a", note: "Two" })
    a.api.undo()
    settle()
    expect(b.api.getNode("a")?.data.note).toBe("Two")
  })

  it("leaves a value someone else has changed since", () => {
    const { a, b } = setup()
    a.api.updateNodeData("a", { title: "One" })
    settle()
    b.api.updateNodeData("a", { title: "Two" })
    settle()
    a.api.undo()
    settle()
    expect(a.api.getNode("a")?.data.title).toBe("Two")
    expect(read(a)).toEqual(read(b))
  })

  it("brings a deleted node back for everyone, where it was in the list", () => {
    const { a, b } = setup()
    a.api.deleteElements({ nodeIds: ["b"] })
    settle()
    expect(b.api.getNode("b")).toBeUndefined()
    a.api.undo()
    settle()
    expect(b.api.getNodes().map(({ id }) => id)).toEqual(["a", "b", "c"])
    expect(b.api.getEdges()).toHaveLength(2)
    expect(read(a)).toEqual(read(b))
  })
})

describe("coming in", () => {
  it("takes the room's state over what the app had saved", () => {
    const hub = createHub()
    const a = join(hub, "a")
    settle(1500)
    a.api.updateNodeData("a", { title: "New" })
    a.api.deleteElements({ nodeIds: ["c"] })
    a.api.addNodes([node("d", 600)])
    settle()
    const b = join(hub, "b", { nodes: [...NODES, node("old", 900)] })
    expect(b.room.store.get().status).toBe("connecting")
    settle()
    expect(b.room.store.get().status).toBe("live")
    expect(b.api.getNodes().map(({ id }) => id)).toEqual(["a", "b", "d"])
    expect(read(a)).toEqual(read(b))
    expect(b.api.getCommandContext().state.canUndo).toBe(false)
  })

  it("keeps what someone did before the room answered", () => {
    const hub = createHub()
    const a = join(hub, "a")
    settle(1500)
    hub.hold()
    const b = join(hub, "b")
    b.api.updateNodeData("b", { title: "Early" })
    settle(100)
    hub.release()
    while (hub.letOne(() => 0)) settle(20)
    settle()
    expect(a.api.getNode("b")?.data.title).toBe("Early")
    expect(read(a)).toEqual(read(b))
  })

  it("gives two that come at the same time one canvas", () => {
    const hub = createHub()
    hub.hold()
    const b = join(hub, "b", { nodes: [node("a", 5)], edges: [] })
    const a = join(hub, "a", { nodes: [node("a", 9)], edges: [] })
    hub.release()
    while (hub.letOne(() => 0)) settle(20)
    settle(1500)
    expect(a.api.getNode("a")?.position.x).toBe(9)
    expect(read(a)).toEqual(read(b))
  })

  it("gives one canvas to two that couldn't hear each other at first", () => {
    const hub = createHub()
    hub.hold()
    const b = join(hub, "b", { nodes: [node("a", 5)], edges: [] })
    settle(300)
    const a = join(hub, "a", { nodes: [node("a", 9)], edges: [] })
    settle(3000)
    // Each has counted as the first one there, and gone to work.
    expect(b.room.store.get().status).toBe("live")
    a.api.updateNodeData("a", { title: "From a" })
    b.api.updateNodeData("a", { note: "From b" })
    settle()
    hub.release()
    while (hub.letOne(() => 0)) settle(20)
    settle(3000)
    // The one who was there first.
    expect(a.api.getNode("a")).toMatchObject({
      position: { x: 5 },
      data: { title: "From a", note: "From b" },
    })
    expect(read(a)).toEqual(read(b))
  })

  it("misses nothing said while the room's state is on its way", () => {
    const { hub, a, b } = setup()
    const c = join(hub, "c")
    settle()
    expect(read(c)).toEqual(read(a))
    hub.hold()
    const d = join(hub, "d")
    // One answers, and another edits before it has heard of that.
    settle(20)
    b.api.updateNodeData("a", { title: "Meanwhile" })
    settle(300)
    for (let round = 0; round < 8; round++) {
      while (hub.letOne((count) => count - 1));
      settle(200)
    }
    expect(d.api.getNode("a")?.data.title).toBe("Meanwhile")
    expect(read(d)).toEqual(read(a))
  })

  it("says when someone deletes what was selected here", () => {
    const { a, b } = setup()
    a.api.select({ nodeIds: ["b"] })
    settle()
    expect(b.store.get().highlights.get("b")).toMatchObject({ label: "a" })
    b.api.deleteElements({ nodeIds: ["b"] })
    settle()
    expect(a.store.get().notice).toMatchObject({
      kind: "deleted-elsewhere",
      message: "b deleted b.",
    })
    settle()
    expect(b.store.get().highlights.size).toBe(0)
  })

  it("undoes only what one did oneself", () => {
    const { a, b } = setup()
    a.api.updateNodeData("a", { title: "Renamed" })
    settle()
    b.api.moveNodes(["a"], { x: 50, y: 0 })
    settle()
    a.api.undo()
    settle()
    expect(read(a)).toEqual(read(b))
    expect(a.api.getNode("a")).toMatchObject({
      position: { x: 50 },
      data: { title: "a" },
    })
    // A move of something that's gone since is passed over.
    a.api.updateNodeData("c", { title: "Kept" })
    settle(1200)
    a.api.moveNodes(["b"], { x: 5, y: 5 })
    settle()
    b.api.deleteElements({ nodeIds: ["b"] })
    settle()
    a.api.undo()
    settle()
    expect(a.api.getNode("c")?.data.title).toBe("c")
    expect(a.api.getNode("b")).toBeUndefined()
    expect(read(a)).toEqual(read(b))
  })

  it("finds out about a message that never arrived", () => {
    const { hub, a, b } = setup()
    hub.hold()
    a.api.updateNodeData("a", { title: "Lost" })
    settle(10)
    hub.drop()
    hub.release()
    b.api.updateNodeData("b", { title: "Heard" })
    settle(200)
    expect(b.api.getNode("a")?.data.title).toBe("a")
    settle(12_000)
    expect(b.api.getNode("a")?.data.title).toBe("Lost")
    expect(read(a)).toEqual(read(b))
    // And then it's quiet again.
    hub.sent.length = 0
    settle(20_000)
    expect(
      hub.sent.filter(({ message }) => message.type !== "presence")
    ).toEqual([])
  })

  it("is answered once", () => {
    const { hub } = setup()
    join(hub, "c")
    settle()
    expect(
      hub.sent.filter(
        ({ message }) => message.type === "state" && message.to?.startsWith("c")
      )
    ).toHaveLength(1)
  })
})

describe("losing the connection", () => {
  it("brings both sides together again", () => {
    const { hub, a, b } = setup()
    hub.cut("b")
    expect(b.room.store.get().status).toBe("offline")
    b.api.updateNodeData("b", { title: "Offline" })
    b.api.addNodes([node("d", 600)])
    a.api.updateNodeData("a", { title: "Online" })
    a.api.deleteElements({ nodeIds: ["c"] })
    settle()
    hub.mend("b")
    settle(1500)
    expect(b.room.store.get().status).toBe("live")
    expect(a.api.getNode("b")?.data.title).toBe("Offline")
    expect(b.api.getNode("a")?.data.title).toBe("Online")
    expect(b.api.getNode("c")).toBeUndefined()
    expect(read(a)).toEqual(read(b))
  })

  it("doesn't bring yesterday's values into a room that moved on", () => {
    const { hub, a, b } = setup()
    b.api.updateNodeData("a", { title: "Yesterday" })
    b.api.addNodes([node("gone", 700)])
    settle(8000)
    hub.cut("b")
    a.leave()
    // A new room, loaded from what was saved since.
    const c = join(hub, "c", {
      nodes: [node("a", 0, { data: { title: "Today" } })],
      edges: [],
    })
    settle(1500)
    hub.mend("b")
    settle(1500)
    expect(b.api.getNode("a")?.data.title).toBe("Today")
    expect(c.api.getNodes().map(({ id }) => id)).toEqual(["a"])
    expect(read(b)).toEqual(read(c))
  })
})

describe("people", () => {
  it("shows who's there, what they've picked and where they point", () => {
    const { a, b } = setup()
    b.api.select({ nodeIds: ["b"] })
    b.room.setCursor({ x: 12, y: 30 })
    settle()
    const [peer] = a.room.store.get().people
    expect(peer).toMatchObject({ name: "b", nodeIds: ["b"] })
    expect(a.room.cursors.get().get(peer?.clientId ?? "")).toEqual({
      x: 12,
      y: 30,
    })
    b.room.setCursor(null)
    settle()
    expect(a.room.cursors.get().size).toBe(0)
  })

  it("lets go of who leaves or goes quiet", () => {
    const { hub, a, b } = setup()
    const c = join(hub, "c")
    settle()
    expect(a.room.store.get().people).toHaveLength(2)
    b.leave()
    expect(a.room.store.get().people).toHaveLength(1)
    settle(20_000)
    expect(a.room.store.get().people).toHaveLength(1)
    hub.cut("c")
    settle(20_000)
    expect(a.room.store.get().people).toHaveLength(0)
    expect(c.room.store.get().people).toHaveLength(0)
  })

  it("makes nothing of a message that makes no sense", () => {
    const { hub, a, b } = setup()
    const before = read(a)
    const port = hub.port("x")
    port.subscribe({ message: () => {}, status: () => {} })
    for (const message of [
      null,
      "hello",
      { type: "change" },
      { type: "change", from: "x", at: ["now", "x"], patches: [] },
      {
        type: "change",
        from: "x",
        at: [99, "x"],
        patches: [
          { on: "node", id: "odd", values: { $alive: true, position: "no" } },
          { on: "nothing", id: "odd", values: {} },
          { on: "node", id: 4, values: {} },
          { on: "edge", id: "e", values: { $alive: true, source: "a" } },
          7,
        ],
      },
      { type: "presence", from: "x", person: 4, cursor: "x", nodeIds: "b" },
    ])
      port.send(message as never)
    settle()
    expect(read(a)).toEqual(before)
    expect(read(b)).toEqual(before)
    expect(
      a.room.store.get().people.find(({ clientId }) => clientId === "x")
    ).toMatchObject({ name: "Someone", nodeIds: [] })
  })

  it("only draws a picture from a safe address", () => {
    const hub = createHub()
    const a = join(hub, "a")
    join(hub, "b", { person: { name: "B", avatar: "javascript:alert(1)" } })
    settle()
    expect(a.room.store.get().people[0]?.avatar).toBeUndefined()
  })
})

describe("comments", () => {
  it("go to everyone, with their answers", () => {
    const { a, b } = setup()
    const id = a.room.addComment({ nodeId: "b", x: 4, y: 6 }, " Why this? ")
    settle()
    expect(b.room.store.get().comments).toMatchObject([
      {
        id,
        nodeId: "b",
        messages: [{ text: "Why this?", author: { name: "a" } }],
      },
    ])
    expect(b.room.store.get().unreadIds.has(id ?? "")).toBe(true)
    expect(a.room.store.get().unreadIds.size).toBe(0)
    b.room.openComment(id)
    expect(b.room.store.get().unreadIds.size).toBe(0)
    b.room.reply(id ?? "", "Because")
    a.room.reply(id ?? "", "I see")
    settle()
    const [comment] = a.room.store.get().comments
    expect(comment?.messages).toHaveLength(3)
    expect(comment).toEqual(b.room.store.get().comments[0] as never)
  })

  it("stay where the node was once it's gone", () => {
    const { a, b } = setup()
    a.room.addComment({ nodeId: "b", x: 4, y: 6 }, "Here")
    settle()
    b.api.deleteElements({ nodeIds: ["b"] })
    settle()
    for (const { room } of [a, b]) {
      const [comment] = room.store.get().comments
      expect(comment && room.getCommentPoint(comment)).toEqual({ x: 204, y: 6 })
    }
  })

  it("open again with an answer and go with their last message", () => {
    const { a, b } = setup()
    const id = a.room.addComment({ x: 0, y: 0 }, "One") ?? ""
    settle()
    b.room.setResolved(id, true)
    settle()
    expect(a.room.store.get().comments[0]?.isResolved).toBe(true)
    a.room.reply(id, "Not yet")
    settle()
    expect(b.room.store.get().comments[0]?.isResolved).toBeUndefined()
    const messages = b.room.store.get().comments[0]?.messages ?? []
    a.room.editMessage(id, messages[0]?.id ?? "", "Two")
    settle()
    expect(b.room.store.get().comments[0]?.messages[0]).toMatchObject({
      text: "Two",
      isEdited: true,
    })
    for (const message of messages) a.room.deleteMessage(id, message.id)
    settle()
    expect(b.room.store.get().comments).toEqual([])
  })

  it("are the app's to save", () => {
    const hub = createHub()
    const onCommentsChange = vi.fn()
    const a = join(hub, "a", { onCommentsChange })
    settle(1500)
    a.room.addComment({ x: 1, y: 2 }, "Saved")
    const [saved] = onCommentsChange.mock.calls.at(-1) ?? []
    const other = createHub()
    const b = join(other, "b", { comments: saved })
    settle(1500)
    expect(b.room.store.get().comments).toEqual(
      a.room.store.get().comments as never
    )
  })
})

/** The same run of chance every time, by its seed. */
function createChance(seed: number) {
  let state = seed
  return (count: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return count === 0 ? 0 : (state >>> 8) % count
  }
}

describe("whatever order messages come in", () => {
  it.each([
    ["with everyone connected", false],
    ["with connections that come and go", true],
  ])("ends with the same canvas for everyone, %s", (_name, isShaky) => {
    for (let seed = 1; seed <= 40; seed++) {
      const hub = createHub()
      const members = [join(hub, "a")]
      settle(1500)
      members.push(join(hub, "b"), join(hub, "c"))
      settle(1500)
      hub.hold()
      const chance = createChance(seed)
      for (let step = 0; step < 60; step++) {
        const member = members[chance(3)]
        if (!member) continue
        const { api } = member
        const nodes = api.getNodes()
        const one = nodes[chance(nodes.length)]
        const two = nodes[chance(nodes.length)]
        if (one && two)
          switch (chance(9)) {
            case 0:
              api.updateNodeData(one.id, { title: `t${step}` })
              break
            case 1:
              api.updateNodeData(one.id, { [`k${chance(3)}`]: step })
              break
            case 2:
              api.moveNodes([one.id], { x: chance(50), y: chance(50) })
              break
            case 3:
              if (nodes.length > 2) api.deleteElements({ nodeIds: [one.id] })
              break
            case 4:
              api.addNodes([node(api.createId(), chance(500))])
              break
            case 5:
              api.connect({
                source: one.id,
                target: two.id,
                sourceHandle: null,
                targetHandle: null,
              })
              break
            case 6:
              // Two people can put each of two in the other.
              if (one.id !== two.id && two.parentId !== one.id)
                api.updateNode(one.id, { parentId: two.id })
              break
            case 7:
              api.undo()
              break
            default:
              api.redo()
          }
        const name = ["a", "b", "c"][chance(3)] ?? "a"
        if (isShaky && chance(8) === 0) hub.cut(name)
        if (isShaky && chance(4) === 0) hub.mend(name)
        settle(chance(80))
        if (chance(3) === 0) hub.muddle(chance)
        for (let count = chance(4); count > 0; count--) hub.letOne(chance)
      }
      for (const name of ["a", "b", "c"]) if (isShaky) hub.mend(name)
      for (let round = 0; round < 24; round++) {
        settle(1000)
        // Nobody answers an answer forever.
        let count = 0
        while (count < 2000 && hub.letOne(chance)) count += 1
        expect({ seed, isQuiet: count < 2000 }).toEqual({ seed, isQuiet: true })
      }
      const [a, b, c] = members.map(read)
      expect({ seed, graph: b }).toEqual({ seed, graph: a })
      expect({ seed, graph: c }).toEqual({ seed, graph: a })
      for (const { leave } of members) leave()
    }
  })
})

describe("where a comment is pinned", () => {
  const canvas = createCanvasController({
    defaultNodes: [
      {
        id: "frame",
        position: { x: 0, y: 0 },
        width: 400,
        height: 300,
        data: {},
      },
      {
        id: "card",
        position: { x: 50, y: 60 },
        width: 100,
        height: 40,
        data: {},
      },
      {
        id: "gone",
        position: { x: 50, y: 60 },
        width: 10,
        height: 10,
        data: {},
        hidden: true,
      },
    ],
  })

  it("is the smallest node under it, from that node's corner", () => {
    expect(getCommentPlace(canvas.api, { x: 55, y: 65 })).toEqual({
      nodeId: "card",
      x: 5,
      y: 5,
    })
    expect(getCommentPlace(canvas.api, { x: 300, y: 200 }).nodeId).toBe("frame")
  })

  it("is the canvas itself where there is none", () => {
    expect(getCommentPlace(canvas.api, { x: 900, y: -20 })).toEqual({
      x: 900,
      y: -20,
    })
  })
})
