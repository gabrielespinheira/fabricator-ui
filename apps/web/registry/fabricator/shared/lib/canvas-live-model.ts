// A canvas shared by the people in a room. Each one's edits go to the others
// as they happen, with where their pointer is, what they've picked and what
// they say in comments. How messages travel is the app's: a port takes one and
// hands over the ones that come in, over a socket, a database or a channel
// between two tabs.
//
// lib/canvas-live-doc.ts holds what everyone agrees on. This file keeps a
// canvas and that document the same, and knows who's there.

import {
  type CanvasApi,
  type CanvasController,
  type CanvasHighlight,
} from "./canvas-controller"
import { isSameCanvasValue } from "./canvas-history"
import { CANVAS_COLORS } from "./canvas-labels"
import {
  ALIVE,
  type CanvasLiveKind,
  type CanvasLivePatch,
  type CanvasLiveStamp,
  createLiveDocument,
  createPatch,
  DATA,
  getLastTick,
  getSharedFields,
  isPoint,
  isRecord,
  LOADED,
  ORDER,
  readPatches,
  readStamp,
} from "./canvas-live-doc"
import {
  CANVAS_LIVE_LABELS,
  type CanvasCommentPlace,
  type CanvasLiveLabels,
} from "./canvas-live-kit"
import {
  type CanvasEdgeChange,
  type CanvasNodeChange,
  type CanvasPosition,
  type CanvasRect,
} from "./canvas-model"
import { getSafeImage } from "./canvas-safety"
import { getViewportToReveal } from "./canvas-viewport"
import { createTrackedStore, type ReadableStore } from "./tracked-store"

// MARK: Messages

/** Someone in the room, as the app knows them. */
type CanvasPerson = {
  /** The same on all their devices, so what they said stays theirs. */
  id?: string
  name: string
  /** An image's address. */
  avatar?: string
  /** A palette colour; one of the canvas's own when unset. */
  color?: string
}

/**
 * People who edit together. Coming back alone starts another; ticks can only be
 * compared between canvases that have a room in common.
 */
type CanvasLiveRoom = { id: string; startedAt: number }

type CanvasLiveMessage =
  /** Asks for the room's state: from anyone, or from one in particular. */
  | { type: "hello"; from: string; to?: string }
  | {
      type: "state"
      from: string
      /** Who asked for all of it. Without one it's what someone brings along. */
      to?: string
      room: CanvasLiveRoom
      /** Every room whose edits are in it. */
      rooms: readonly string[]
      patches: readonly CanvasLivePatch[]
    }
  | {
      type: "change"
      from: string
      room: string
      at: CanvasLiveStamp
      patches: readonly CanvasLivePatch[]
    }
  | {
      type: "presence"
      from: string
      /** Unset until they're in one. */
      room?: string
      /** What they know, in a number, to notice a message that got lost. */
      digest?: number
      person: CanvasPerson
      cursor: CanvasPosition | null
      nodeIds: readonly string[]
      edgeIds: readonly string[]
      /** The part of the canvas on their screen. */
      view: CanvasRect | null
    }
  | { type: "leave"; from: string }

/** Carries messages between the canvases of a room. */
type CanvasLivePort = {
  /** Gives a message to everyone else. It's plain JSON. */
  send(message: CanvasLiveMessage): void
  /**
   * Starts handing over the others' messages. Call `status` as the connection
   * comes and goes; without it the port counts as open.
   */
  subscribe(listener: {
    message: (message: unknown) => void
    status: (status: "open" | "closed") => void
  }): () => void
}

// MARK: What the room looks like

type CanvasPeer = Required<Pick<CanvasPerson, "id" | "name" | "color">> &
  Pick<CanvasPerson, "avatar"> & {
    /** This window of theirs; one person can have several. */
    clientId: string
    nodeIds: readonly string[]
    edgeIds: readonly string[]
  }

type CanvasCommentMessage = {
  id: string
  author: Pick<CanvasPeer, "id" | "name" | "color" | "avatar">
  text: string
  /** Milliseconds since 1970. */
  createdAt: number
  isEdited?: boolean
}

type CanvasComment = CanvasCommentPlace & {
  id: string
  isResolved?: boolean
  messages: readonly CanvasCommentMessage[]
}

type CanvasRoomStatus = "connecting" | "live" | "offline"

type CanvasRoomState = {
  status: CanvasRoomStatus
  me: CanvasPeer
  /** Everyone else, in the order they came. */
  people: readonly CanvasPeer[]
  comments: readonly CanvasComment[]
  /** Comments with something this person hasn't opened. */
  unreadIds: ReadonlySet<string>
  /** The thread that's open here. */
  openCommentId: string | null
  /** Where this person is starting one. */
  newComment: CanvasCommentPlace | null
  labels: CanvasLiveLabels
}

type CanvasRoomTiming = {
  /** The least time between two messages while something moves, in ms. */
  sendEvery: number
  /** How often someone who does nothing says they're still there. */
  beatEvery: number
  /** How long after their last message someone has gone. */
  goneAfter: number
  /** How long to wait for the room before counting as the first one in it. */
  joinWithin: number
}

type CanvasRoomOptions = {
  port: CanvasLivePort
  /** Whoever is at this canvas. */
  person: CanvasPerson
  /** The comments the app saved. */
  comments?: readonly CanvasComment[]
  /** Called with all of them when one changes, by anyone, to save them. */
  onCommentsChange?: (comments: readonly CanvasComment[]) => void
  timing?: Partial<CanvasRoomTiming>
  /** Words of your own, over the English ones. */
  labels?: Partial<CanvasLiveLabels>
}

/** What a person can do in the room. */
type CanvasRoomActions = {
  /** Tells the others where this person points, or that they don't. */
  setCursor(point: CanvasPosition | null): void
  /** Brings what someone else sees into view. */
  goTo(clientId: string): void
  /** Starts a thread on a node or at a point. Returns its id. */
  addComment(place: CanvasCommentPlace, text: string): string | null
  reply(id: string, text: string): void
  editMessage(id: string, messageId: string, text: string): void
  /**
   * Takes back a message; the thread goes with its last one. Returns what
   * brings it back.
   */
  deleteMessage(id: string, messageId: string): () => void
  setResolved(id: string, isResolved: boolean): void
  /** Deletes a thread. Returns what brings it back. */
  deleteComment(id: string): () => void
  /** Where a comment is on the canvas, on its node or where that was. */
  getCommentPoint(place: CanvasCommentPlace): CanvasPosition
  /** Opens a thread, which counts as reading it, or closes it. */
  openComment(id: string | null): void
  /** Opens a thread and moves the view to it when it's out of sight. */
  showComment(id: string): void
  /** Starts writing one somewhere, or gives that up. */
  startComment(place: CanvasCommentPlace | null): void
}

type CanvasRoom = CanvasRoomActions & {
  /** The room and everything one can do in it. */
  store: ReadableStore<CanvasRoomState & CanvasRoomActions>
  /** Where each of the others is pointing, by window. It changes all the time. */
  cursors: ReadableStore<ReadonlyMap<string, CanvasPosition>>
  /** Joins the room. Returns the way out. */
  connect(): () => void
  setOptions(options: CanvasRoomOptions): void
}

const TIMING: CanvasRoomTiming = {
  sendEvery: 50,
  beatEvery: 5000,
  goneAfter: 15_000,
  joinWithin: 1200,
}
/** Early changes to hold on to while the room's state is on its way. */
const MOST_EARLY = 1000
/** The least time between two questions to the same person, in ms. */
const ASK_AGAIN = 1000
/** How long two canvases may differ while messages are on their way, in ms. */
const MAY_DIFFER = 1000
/** What was sent this long before a connection dropped may not have arrived. */
const MAYBE_LOST = 5000
/** How long each person waits for one with an earlier id to answer. */
const ANSWER_AFTER = 120
/** Room for a comment's pin on screen, in pixels. */
const PIN_SIZE = 40
const LONGEST_NAME = 60
const LONGEST_TEXT = 4000
const MESSAGE = "message."

// MARK: Reading what others send

/** One of the canvas's colours, the same for a person on every screen. */
function getPersonColor(id: string): string {
  let hash = 0
  for (const character of id)
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  return CANVAS_COLORS[hash % CANVAS_COLORS.length] ?? "blue"
}

function readPerson(
  value: unknown,
  clientId: string,
  someone: string
): Pick<CanvasPeer, "id" | "name" | "color" | "avatar"> {
  const { id, name, color, avatar } = isRecord(value) ? value : {}
  const own = typeof id === "string" && id ? id : clientId
  const image = getSafeImage(avatar)
  return {
    id: own,
    name:
      (typeof name === "string" ? name.trim().slice(0, LONGEST_NAME) : "") ||
      someone,
    color:
      CANVAS_COLORS.find((known) => known === color) ?? getPersonColor(own),
    ...(image ? { avatar: image } : {}),
  }
}

const readIds = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : []

function readRoom(value: unknown): CanvasLiveRoom | null {
  if (!isRecord(value)) return null
  const { id, startedAt } = value
  return typeof id === "string" && typeof startedAt === "number"
    ? { id, startedAt }
    : null
}

function readView(value: unknown): CanvasRect | null {
  if (!isPoint(value) || !isRecord(value)) return null
  const { x, y } = value
  const { width, height } = value as Record<string, unknown>
  return typeof width === "number" &&
    typeof height === "number" &&
    width > 0 &&
    height > 0
    ? { x, y, width, height }
    : null
}

function readMessage(
  value: unknown,
  id: string,
  someone: string
): CanvasCommentMessage | null {
  if (!isRecord(value) || typeof value.text !== "string") return null
  const { text, author, createdAt, isEdited } = value
  return {
    id,
    author: readPerson(author, "someone", someone),
    text: text.slice(0, LONGEST_TEXT),
    createdAt: typeof createdAt === "number" ? createdAt : 0,
    ...(isEdited === true ? { isEdited } : {}),
  }
}

// MARK: The room

type Peer = {
  peer: CanvasPeer
  view: CanvasRect | null
  seenAt: number
}

function createCanvasRoom(
  { api, store: canvas }: Pick<CanvasController, "api" | "store">,
  options: CanvasRoomOptions
): CanvasRoom {
  let settings = options
  const clientId = api.createId()
  const doc = createLiveDocument()
  const peers = new Map<string, Peer>()
  const cursors = createTrackedStore<ReadonlyMap<string, CanvasPosition>>(
    new Map()
  )
  const timers = new Set<ReturnType<typeof setTimeout>>()
  /** Joiners waiting for an answer, with this canvas's own if nobody is faster. */
  const answers = new Map<string, ReturnType<typeof setTimeout>>()
  /** Messages this person has seen, or that were there before they came. */
  const seen = new Set<string>()

  let clock = 0
  /** This person's edits from this tick on are news to a room they come into. */
  let newsFrom = 1
  let recent: { tick: number; time: number }[] = []
  let last = { nodes: api.getNodes(), edges: api.getEdges() }
  let hasJoined = false
  let room: CanvasLiveRoom | null = null
  /** The rooms this canvas has the edits of. */
  let rooms = new Set<string>()
  /** Changes that came before the state they belong on. */
  let early: {
    room: string
    at: CanvasLiveStamp
    patches: CanvasLivePatch[]
  }[] = []
  const asked = new Map<string, number>()
  /** What this canvas and someone else's knew when they weren't the same. */
  const unlike = new Map<
    string,
    { mine: number; theirs: number; since: number }
  >()
  let isOpen = false
  let isConnected = false
  let cursor: CanvasPosition | null = null

  const getTiming = () => ({ ...TIMING, ...settings.timing })
  const getLabels = () => ({ ...CANVAS_LIVE_LABELS, ...settings.labels })
  const readMe = () =>
    readPerson(settings.person, clientId, getLabels().someone)
  const getMe = (): CanvasPeer => {
    const { nodeIds, edgeIds } = canvas.get().selection
    return { ...readMe(), clientId, nodeIds, edgeIds }
  }

  // What the app loaded, which counts for less than anything written since.
  doc.merge(doc.getListDifference("node", [], last.nodes))
  doc.merge(doc.getListDifference("edge", [], last.edges))
  doc.merge((options.comments ?? []).map(getCommentPatch))

  const actions: CanvasRoomActions = {
    setCursor: (point) => {
      cursor = point
      presence.ask()
    },
    goTo: (id) => {
      const view = peers.get(id)?.view
      const size = api.getSize()
      if (!view || size.width === 0) return
      const zoom = Math.min(
        size.width / view.width,
        size.height / view.height,
        2
      )
      api.setViewport({
        zoom,
        x: size.width / 2 - (view.x + view.width / 2) * zoom,
        y: size.height / 2 - (view.y + view.height / 2) * zoom,
      })
    },
    addComment: ({ nodeId, x, y }, text) => {
      if (!text.trim()) return null
      const id = api.createId()
      const messageId = api.createId()
      seen.add(messageId)
      writeComment(id, [
        [ALIVE, true],
        ["anchor", nodeId === undefined ? { x, y } : { nodeId, x, y }],
        [`${MESSAGE}${messageId}`, getMessage(text)],
      ])
      return id
    },
    reply: (id, text) => {
      if (!text.trim() || !findComment(id)) return
      const messageId = api.createId()
      seen.add(messageId)
      // An answer opens a settled one again.
      writeComment(id, [
        [`${MESSAGE}${messageId}`, getMessage(text)],
        ["isResolved", undefined],
      ])
    },
    editMessage: (id, messageId, text) => {
      const message = findComment(id)?.messages.find(
        (item) => item.id === messageId
      )
      if (!message || !text.trim() || text.trim() === message.text) return
      const { id: _id, ...rest } = message
      writeComment(id, [
        [
          `${MESSAGE}${messageId}`,
          {
            ...rest,
            text: text.trim().slice(0, LONGEST_TEXT),
            isEdited: true,
          },
        ],
      ])
    },
    deleteMessage: (id, messageId) => {
      const comment = findComment(id)
      const key = `${MESSAGE}${messageId}`
      const message = doc.read("comment", id, key)
      if (!comment || message === undefined) return () => {}
      const isLast = comment.messages.length === 1
      writeComment(id, [
        [key, undefined],
        ...(isLast ? [[ALIVE, false] as const] : []),
      ])
      return () =>
        writeComment(id, [
          [key, message],
          ...(isLast ? [[ALIVE, true] as const] : []),
        ])
    },
    setResolved: (id, isResolved) => {
      if (findComment(id))
        writeComment(id, [["isResolved", isResolved || undefined]])
    },
    deleteComment: (id) => {
      if (!findComment(id)) return () => {}
      writeComment(id, [[ALIVE, false]])
      return () => writeComment(id, [[ALIVE, true]])
    },
    openComment: (id) => {
      const comment = id === null ? undefined : findComment(id)
      publish({ openCommentId: comment?.id ?? null })
      if (comment) publish({ unreadIds: getUnreadIds(store.get().comments) })
    },
    showComment: (id) => {
      const comment = findComment(id)
      if (!comment) return
      const viewport = api.getViewport()
      const { x, y } = actions.getCommentPoint(comment)
      // A pin stands on its point.
      const side = PIN_SIZE / viewport.zoom
      const next = getViewportToReveal(
        { x, y: y - side, width: side, height: side },
        viewport,
        api.getSize(),
        undefined,
        api.getInsets()
      )
      if (next !== viewport) api.setViewport(next)
      actions.openComment(id)
    },
    startComment: (place) => {
      publish({
        newComment: place,
        ...(place ? { openCommentId: null } : {}),
      })
    },
    getCommentPoint: ({ nodeId, x, y }) => {
      if (nodeId === undefined) return { x, y }
      const place = api.getNodeBounds(nodeId) ?? doc.getPlace(nodeId)
      return place ? { x: place.x + x, y: place.y + y } : { x, y }
    },
  }

  see(getComments())
  const store = createTrackedStore<CanvasRoomState & CanvasRoomActions>({
    ...actions,
    status: "connecting",
    me: getMe(),
    people: [],
    comments: getComments(),
    unreadIds: new Set(),
    openCommentId: null,
    newComment: null,
    labels: { ...CANVAS_LIVE_LABELS, ...options.labels },
  })
  const publish = (patch: Partial<CanvasRoomState>) =>
    store.set({ ...store.get(), ...patch })

  // MARK: Sending

  function send(message: CanvasLiveMessage) {
    if (isConnected && isOpen) settings.port.send(message)
  }

  /** Runs at once, then again at the end of each wait it was asked for in. */
  function createThrottle(run: () => void) {
    let timer: ReturnType<typeof setTimeout> | null = null
    let isAsked = false
    const wait = () => {
      timer = setTimeout(() => {
        timer = null
        if (!isAsked) return
        isAsked = false
        run()
        wait()
      }, getTiming().sendEvery)
    }
    return {
      ask: () => {
        if (timer) {
          isAsked = true
          return
        }
        run()
        wait()
      },
      stop: () => {
        if (timer) clearTimeout(timer)
        timer = null
        isAsked = false
      },
    }
  }

  /** Writes what this person did into the document and tells the others. */
  function flush() {
    const next = { nodes: api.getNodes(), edges: api.getEdges() }
    const patches = [
      ...doc.getListDifference("node", last.nodes, next.nodes),
      ...doc.getListDifference("edge", last.edges, next.edges),
    ]
    last = next
    record(patches)
  }

  /** What was sent a moment ago, and may not have reached anyone. */
  const getRecent = () => {
    const from = Date.now() - MAYBE_LOST
    return recent.filter(({ time }) => time > from)
  }

  function record(patches: readonly CanvasLivePatch[]) {
    if (patches.length === 0) return
    clock += 1
    const at: CanvasLiveStamp = [clock, clientId]
    doc.merge(patches, at)
    recent = [...getRecent(), { tick: clock, time: Date.now() }]
    // Until the room has answered, they go along with the answer to it.
    if (hasJoined && room)
      send({ type: "change", from: clientId, room: room.id, at, patches })
  }

  const edits = createThrottle(flush)
  const presence = createThrottle(sendPresence)

  function sendPresence() {
    const { nodeIds, edgeIds } = canvas.get().selection
    const size = api.getSize()
    const { x, y, zoom } = api.getViewport()
    send({
      type: "presence",
      from: clientId,
      ...(hasJoined && room ? { room: room.id, digest: doc.getDigest() } : {}),
      person: settings.person,
      cursor,
      nodeIds,
      edgeIds,
      view:
        size.width > 0
          ? {
              x: -x / zoom,
              y: -y / zoom,
              width: size.width / zoom,
              height: size.height / zoom,
            }
          : null,
    })
  }

  // MARK: Taking in what others did

  /** Makes the canvas show what the document says about some elements. */
  function show(nodeIds: Iterable<string>, edgeIds: Iterable<string>) {
    const nodes = new Map(api.getNodes().map((node) => [node.id, node]))
    const edges = new Map(api.getEdges().map((edge) => [edge.id, edge]))
    const nodeChanges = getChanges("node", nodeIds, nodes, doc.getNode)
    const edgeChanges = getChanges("edge", edgeIds, edges, doc.getEdge)
    if (nodeChanges.length + edgeChanges.length === 0) return
    api.commit(
      nodeChanges as CanvasNodeChange[],
      edgeChanges as CanvasEdgeChange[],
      { history: false, isTrusted: true }
    )
  }

  function getChanges<TElement extends { id: string; data?: object }>(
    on: "node" | "edge",
    ids: Iterable<string>,
    current: ReadonlyMap<string, TElement>,
    build: (id: string) => TElement | null
  ) {
    const changes: object[] = []
    const added: { item: TElement; order: number }[] = []
    const removed = new Set<string>()
    for (const id of ids) {
      const item = build(id)
      const old = current.get(id)
      if (!item) {
        if (!old) continue
        removed.add(id)
        changes.push({ id, type: "remove" })
      } else if (old) changes.push(...getPatchChanges(old, item))
      else added.push({ item, order: doc.getOrder(on, id) })
    }
    // Each goes where it is in everyone's list.
    added.sort((a, b) => a.order - b.order)
    const orders = [...current.keys()]
      .filter((id) => !removed.has(id))
      .map((id) => doc.getOrder(on, id))
    for (const [place, { item, order }] of added.entries())
      changes.push({
        id: item.id,
        type: "add",
        item,
        index: orders.filter((other) => other <= order).length + place,
      })
    return changes
  }

  /** What to change on an element so it holds what everyone agreed on. */
  function getPatchChanges(old: object, next: object): object[] {
    const before = getSharedFields(old as { id: string })
    const after = getSharedFields(next as { id: string })
    const own: Record<string, unknown> = {}
    const data: Record<string, unknown> = {}
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      const value = after.get(key)
      if (isSameCanvasValue(before.get(key), value)) continue
      if (key.startsWith(DATA)) data[key.slice(DATA.length)] = value
      else own[key] = value
    }
    const { id } = next as { id: string }
    return [
      ...(Object.keys(own).length > 0
        ? [{ id, type: "update", item: own }]
        : []),
      ...(Object.keys(data).length > 0 ? [{ id, type: "data", data }] : []),
    ]
  }

  /** Says so when others deleted what this person had selected. */
  function tellDeleted(
    selected: readonly { id: string; name: string }[],
    from: string | undefined
  ) {
    const gone = selected.filter(({ id }) => !api.getNode(id))
    const [first] = gone
    if (!first) return
    const labels = getLabels()
    const name = from === undefined ? undefined : peers.get(from)?.peer.name
    api.notify({
      kind: "deleted-elsewhere",
      error: null,
      message: labels.deleted(
        name ?? labels.someone,
        gone.length === 1 ? first.name : labels.things(gone.length)
      ),
    })
  }

  function takeIn(
    patches: readonly CanvasLivePatch[],
    at: CanvasLiveStamp = LOADED,
    from?: string
  ) {
    clock = Math.max(clock, at[0], getLastTick(patches))
    const touched = doc.merge(patches, at)
    const nodeIds = touched.node
    const edgeIds = touched.edge
    // One that came or went takes what's in it and on it along.
    const isStructural = patches.some(
      ({ on, id, values, cleared }) =>
        on === "node" &&
        touched.node.has(id) &&
        (ALIVE in values ||
          "parentId" in values ||
          cleared?.includes("parentId"))
    )
    if (isStructural) {
      for (const id of doc.getIds("node"))
        if (doc.read("node", id, "parentId") !== undefined) nodeIds.add(id)
      for (const id of doc.getIds("edge")) edgeIds.add(id)
    }
    if (nodeIds.size + edgeIds.size > 0) {
      const selected = canvas
        .get()
        .selection.nodeIds.map((id) => ({ id, name: api.getNodeName(id) }))
      show(nodeIds, edgeIds)
      tellDeleted(selected, from)
    }
    if (touched.comment.size > 0) publishComments()
    // What the canvas made of it that isn't what was sent, such as a line that
    // went with its end, is this one's to tell.
    flush()
  }

  /** All that's known here, for someone who asked. */
  function sendState(to: string) {
    flush()
    if (hasJoined && room)
      send({
        type: "state",
        from: clientId,
        to,
        room,
        rooms: [...rooms],
        patches: doc.getState(),
      })
  }

  /** Another room's state, in place of what was loaded or known here. */
  function moveIn(patches: readonly CanvasLivePatch[]) {
    // What this person did since they were last with others goes on top.
    doc.forget(
      ([tick, client]: CanvasLiveStamp) =>
        client === clientId && tick >= newsFrom
    )
    clock = Math.max(clock, getLastTick(patches))
    doc.merge(patches)
    rooms = new Set()
    show(
      new Set([...api.getNodes().map(({ id }) => id), ...doc.getIds("node")]),
      new Set([...api.getEdges().map(({ id }) => id), ...doc.getIds("edge")])
    )
    last = { nodes: api.getNodes(), edges: api.getEdges() }
    // The first time here, everything would be new.
    if (seen.size === 0) see(getComments())
    publishComments()
  }

  /** The answer to a hello. */
  function takeState(
    from: string,
    theirs: CanvasLiveRoom,
    theirRooms: readonly string[],
    patches: readonly CanvasLivePatch[]
  ) {
    flush()
    const isRelated = theirRooms.some((id) => rooms.has(id))
    const isTheirsOlder =
      !hasJoined ||
      !room ||
      theirs.startedAt < room.startedAt ||
      (theirs.startedAt === room.startedAt && theirs.id < room.id)
    if (!isRelated && !isTheirsOlder) {
      // Two that began apart: the later one gives way, and that's them.
      sendState(from)
      return
    }
    if (isRelated) takeIn(patches)
    else moveIn(patches)
    if (isTheirsOlder) room = theirs
    for (const id of theirRooms) rooms.add(id)
    hasJoined = true
    const news = doc.getLaterThan(patches)
    if (room && (news.length > 0 || !theirRooms.includes(room.id)))
      send({
        type: "state",
        from: clientId,
        room,
        rooms: [...rooms],
        patches: news,
      })
    const waiting = early
    early = []
    for (const change of waiting)
      if (rooms.has(change.room)) takeIn(change.patches, change.at)
    publish({ status: "live" })
    presence.ask()
  }

  /** Someone here is in a room this canvas knows nothing of. */
  function ask(from: string) {
    const now = Date.now()
    if (now - (asked.get(from) ?? 0) < ASK_AGAIN) return
    asked.set(from, now)
    send({ type: "hello", from: clientId, to: from })
  }

  /**
   * Two canvases that go on differing with nothing on its way: a message got
   * lost, so they tell each other everything again.
   */
  function compare(from: string, theirs: number) {
    const mine = doc.getDigest()
    if (mine === theirs) {
      unlike.delete(from)
      return
    }
    const now = Date.now()
    const known = unlike.get(from)
    if (known?.mine !== mine || known.theirs !== theirs)
      unlike.set(from, { mine, theirs, since: now })
    else if (now - known.since >= MAY_DIFFER) ask(from)
  }

  function receive(value: unknown) {
    if (!isRecord(value) || typeof value.from !== "string") return
    const { from, to } = value
    if (from === clientId || from === "") return
    switch (value.type) {
      case "hello":
        if (to === clientId) sendState(from)
        else if (to === undefined) answer(from)
        presence.ask()
        return
      case "state": {
        const theirs = readRoom(value.room)
        const theirRooms = readIds(value.rooms)
        const patches = readPatches(value.patches)
        if (typeof to === "string") stopAnswer(to)
        if (!theirs) return
        if (to === clientId) takeState(from, theirs, theirRooms, patches)
        else if (hasJoined && theirRooms.some((id) => rooms.has(id))) {
          for (const id of theirRooms) rooms.add(id)
          flush()
          takeIn(patches)
        }
        return
      }
      case "change": {
        const at = readStamp(value.at)
        if (!at || typeof value.room !== "string") return
        const patches = readPatches(value.patches)
        if (hasJoined && rooms.has(value.room)) {
          flush()
          takeIn(patches, at, from)
          return
        }
        early = [...early.slice(-MOST_EARLY), { room: value.room, at, patches }]
        if (hasJoined) ask(from)
        return
      }
      case "presence":
        takePresence(from, value)
        if (!hasJoined || typeof value.room !== "string") return
        if (!rooms.has(value.room)) ask(from)
        else if (typeof value.digest === "number") compare(from, value.digest)
        return
      case "leave":
        if (peers.delete(from)) publishPeople()
    }
  }

  // MARK: Coming in

  let waits: ReturnType<typeof setTimeout>[] = []

  function hello() {
    if (!hasJoined) send({ type: "hello", from: clientId })
  }

  function open() {
    if (isOpen) return
    isOpen = true
    publish({ status: "connecting" })
    const { joinWithin } = getTiming()
    hello()
    // A message can get lost while others are still coming in.
    waits = [later(hello, joinWithin / 3), later(settleAlone, joinWithin)]
    presence.ask()
  }

  /** Nobody else is there: what's known here is the room's. */
  function settleAlone() {
    if (hasJoined || !isOpen) return
    hasJoined = true
    room = { id: api.createId(), startedAt: Date.now() }
    rooms.add(room.id)
    flush()
    publish({ status: "live" })
  }

  function close() {
    if (!isOpen && store.get().status === "offline") return
    leave()
    publishPeople()
    publish({ status: "offline" })
  }

  function leave() {
    flush()
    isOpen = false
    if (hasJoined) newsFrom = getRecent()[0]?.tick ?? clock + 1
    hasJoined = false
    early = []
    asked.clear()
    unlike.clear()
    for (const timer of [...waits, ...answers.values()]) clearTimeout(timer)
    waits = []
    answers.clear()
    peers.clear()
  }

  /** Sends the state to someone who asked, unless another does it first. */
  function answer(to: string) {
    // Of two that came at the same time, the first by id is the room.
    if (clientId < to) settleAlone()
    if (!hasJoined) return
    stopAnswer(to)
    const rank = [...peers.keys()].filter(
      (id) => id !== to && id < clientId
    ).length
    answers.set(
      to,
      later(() => {
        answers.delete(to)
        sendState(to)
      }, rank * ANSWER_AFTER)
    )
  }

  function stopAnswer(to: string) {
    const timer = answers.get(to)
    if (timer === undefined) return
    clearTimeout(timer)
    timers.delete(timer)
    answers.delete(to)
  }

  function later(run: () => void, delay: number) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      run()
    }, delay)
    timers.add(timer)
    return timer
  }

  // MARK: People

  function takePresence(from: string, value: Record<string, unknown>) {
    const peer: CanvasPeer = {
      ...readPerson(value.person, from, getLabels().someone),
      clientId: from,
      nodeIds: readIds(value.nodeIds),
      edgeIds: readIds(value.edgeIds),
    }
    const old = peers.get(from)
    const isSame = old !== undefined && isSameCanvasValue(old.peer, peer)
    peers.set(from, {
      peer: isSame ? old.peer : peer,
      view: readView(value.view),
      seenAt: Date.now(),
    })
    if (!isSame) publishPeople()
    const at = isPoint(value.cursor)
      ? { x: value.cursor.x, y: value.cursor.y }
      : null
    const known = cursors.get().get(from)
    if (at?.x === known?.x && at?.y === known?.y) return
    const next = new Map(cursors.get())
    if (at) next.set(from, at)
    else next.delete(from)
    cursors.set(next)
  }

  /** A ring in someone's colour around what they've selected. */
  function getHighlights(): ReadonlyMap<string, CanvasHighlight> {
    const highlights = new Map<string, CanvasHighlight>()
    for (const { peer } of peers.values())
      for (const id of [...peer.nodeIds, ...peer.edgeIds]) {
        const other = highlights.get(id)
        highlights.set(
          id,
          other
            ? { ...other, label: `${other.label}, ${peer.name}` }
            : { color: peer.color, label: peer.name }
        )
      }
    return highlights
  }

  function publishPeople() {
    publish({ people: [...peers.values()].map(({ peer }) => peer) })
    api.setHighlights(getHighlights())
    if ([...cursors.get().keys()].every((id) => peers.has(id))) return
    cursors.set(new Map([...cursors.get()].filter(([id]) => peers.has(id))))
  }

  function beat() {
    const { beatEvery, goneAfter } = getTiming()
    const limit = Date.now() - goneAfter
    const gone = [...peers].filter(([, { seenAt }]) => seenAt < limit)
    for (const [id] of gone) peers.delete(id)
    if (gone.length > 0) publishPeople()
    presence.ask()
    later(beat, beatEvery)
  }

  // MARK: Comments

  function getComments(): CanvasComment[] {
    return doc
      .getIds("comment")
      .flatMap((id): CanvasComment[] => {
        const anchor = doc.read("comment", id, "anchor")
        if (!doc.isAlive("comment", id) || !isPoint(anchor)) return []
        const { nodeId } = anchor as { nodeId?: unknown }
        const messages = doc
          .getKeys("comment", id)
          .filter((key) => key.startsWith(MESSAGE))
          .flatMap(
            (key) =>
              readMessage(
                doc.read("comment", id, key),
                key.slice(MESSAGE.length),
                getLabels().someone
              ) ?? []
          )
          .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))
        if (messages.length === 0) return []
        return [
          {
            id,
            ...(typeof nodeId === "string" ? { nodeId } : {}),
            x: anchor.x,
            y: anchor.y,
            ...(doc.read("comment", id, "isResolved") === true
              ? { isResolved: true }
              : {}),
            messages,
          },
        ]
      })
      .sort(
        (a, b) =>
          (a.messages[0]?.createdAt ?? 0) - (b.messages[0]?.createdAt ?? 0) ||
          (a.id < b.id ? -1 : 1)
      )
  }

  function see(comments: readonly CanvasComment[]) {
    for (const { messages } of comments)
      for (const { id } of messages) seen.add(id)
  }

  /** What's new since it was last open here. The one that's open is read. */
  function getUnreadIds(comments: readonly CanvasComment[]) {
    const me = readMe().id
    const open = store.get().openCommentId
    see(comments.filter(({ id }) => id === open))
    return new Set(
      comments.flatMap(({ id, messages }) =>
        messages.some(
          (message) => message.author.id !== me && !seen.has(message.id)
        )
          ? [id]
          : []
      )
    )
  }

  function publishComments() {
    const before = store.get().comments
    const next = getComments().map((comment) => {
      const old = before.find(({ id }) => id === comment.id)
      return old && isSameCanvasValue(old, comment) ? old : comment
    })
    const isSame =
      next.length === before.length &&
      next.every((comment, index) => comment === before[index])
    if (isSame) return
    const { openCommentId } = store.get()
    publish({
      comments: next,
      unreadIds: getUnreadIds(next),
      // Someone deleted the one that's open.
      ...(next.some(({ id }) => id === openCommentId)
        ? {}
        : { openCommentId: null }),
    })
    settings.onCommentsChange?.(next)
  }

  function getCommentPatch({
    id,
    nodeId,
    x,
    y,
    isResolved,
    messages,
  }: CanvasComment): CanvasLivePatch {
    return createPatch("comment", id, [
      [ALIVE, true],
      ["anchor", nodeId === undefined ? { x, y } : { nodeId, x, y }],
      ...(isResolved ? [["isResolved", true] as const] : []),
      ...messages.map(
        ({ id: messageId, ...message }) =>
          [`${MESSAGE}${messageId}`, message] as const
      ),
    ])
  }

  function writeComment(
    id: string,
    fields: readonly (readonly [key: string, value: unknown])[]
  ) {
    record([createPatch("comment", id, fields)])
    publishComments()
  }

  function getMessage(text: string) {
    return {
      author: readMe(),
      text: text.trim().slice(0, LONGEST_TEXT),
      createdAt: Date.now(),
    }
  }

  const findComment = (id: string) =>
    store.get().comments.find((comment) => comment.id === id)

  return {
    store,
    cursors,
    connect: () => {
      isConnected = true
      let hasStatus = false
      const stopPort = settings.port.subscribe({
        message: receive,
        status: (status) => {
          hasStatus = true
          if (status === "open") open()
          else close()
        },
      })
      if (!hasStatus) open()
      let { selection } = canvas.get()
      const stopCanvas = canvas.subscribe(() => {
        if (api.getNodes() !== last.nodes || api.getEdges() !== last.edges)
          edits.ask()
        const next = canvas.get().selection
        if (isSameCanvasValue(next, selection)) return
        selection = next
        publish({ me: getMe() })
        presence.ask()
      })
      const stopView = api.subscribeToViewport(presence.ask)
      later(beat, getTiming().beatEvery)
      return () => {
        flush()
        send({ type: "leave", from: clientId })
        leave()
        isConnected = false
        stopCanvas()
        stopView()
        stopPort()
        edits.stop()
        presence.stop()
        for (const timer of timers) clearTimeout(timer)
        timers.clear()
        publishPeople()
        publish({ status: "connecting" })
      }
    },
    setOptions: (next) => {
      const { person, labels } = settings
      settings = next
      if (labels !== next.labels) publish({ labels: getLabels() })
      if (isSameCanvasValue(person, next.person)) return
      publish({ me: getMe() })
      presence.ask()
    },
    ...actions,
  }
}

/** The room each canvas is in, for the parts that show it. */
const openRooms = new WeakMap<CanvasApi, CanvasRoom>()

/** The canvas's room, made the first time it's asked for. */
function openCanvasRoom(
  canvas: Pick<CanvasController, "api" | "store">,
  options: CanvasRoomOptions
): CanvasRoom {
  const open = openRooms.get(canvas.api)
  if (open) return open
  const room = createCanvasRoom(canvas, options)
  openRooms.set(canvas.api, room)
  return room
}

const getCanvasRoom = (api: CanvasApi): CanvasRoom | undefined =>
  openRooms.get(api)

export {
  createCanvasRoom,
  getCanvasRoom,
  openCanvasRoom,
  getPersonColor,
  type CanvasComment,
  type CanvasCommentMessage,
  type CanvasLiveMessage,
  type CanvasLivePort,
  type CanvasPeer,
  type CanvasPerson,
  type CanvasRoom,
  type CanvasRoomActions,
  type CanvasRoomOptions,
  type CanvasRoomState,
  type CanvasRoomStatus,
}
