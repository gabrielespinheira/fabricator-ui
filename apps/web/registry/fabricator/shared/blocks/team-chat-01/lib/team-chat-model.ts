// The team chat's rules, free of React: what's unread and where the New line
// goes, how a transcript breaks into days and runs, threads, what happened to
// you, and the changes a person causes. Times are epoch milliseconds; labels
// take a locale and a time zone, so the server and the browser print the same.

/** The signed-in person's id in `authorId`. */
export const ME = "me"

/** Messages by one person within this gap share one name and picture. */
const RUN_GAP = 5 * 60_000
const DAY = 24 * 60 * 60_000

export type TimeFormat = { locale: string; timeZone: string }

export type Person = {
  id: string
  name: string
  title: string
  avatar?: string
  isActive: boolean
  timeZone: string
  status?: { emoji: string; text: string }
}

export type TeamFile = {
  id: string
  name: string
  size: string
  /** A picture's address; a file without one shows its type. */
  src?: string
}

export type Reaction = { emoji: string; personIds: readonly string[] }

export type TeamMessage = {
  id: string
  authorId: string
  sentAt: number
  /** Mentions are written @person-id and #channel-id. */
  text: string
  files?: readonly TeamFile[]
  reactions?: readonly Reaction[]
  /** The thread under it, oldest first. */
  replies?: readonly TeamMessage[]
  /** Until when I have read its thread. */
  threadReadAt?: number
  /** Where my message is on its way; a delivered one has none. */
  status?: "sending" | "failed"
}

export type Room = {
  id: string
  kind: "channel" | "direct"
  name: string
  topic?: string
  isPrivate?: boolean
  /** Everyone in it but me. */
  memberIds: readonly string[]
  messages: readonly TeamMessage[]
  /** Until when I have read it. */
  lastReadAt: number
  isMuted?: boolean
}

/** What the main column shows. "home" and "directs" are a phone's tabs. */
export type TeamView =
  | { kind: "room"; id: string }
  | { kind: "home" | "directs" | "threads" | "activity" | "saved" }

export type ThreadRef = { roomId: string; messageId: string }

export type TeamChatState = {
  rooms: readonly Room[]
  view: TeamView
  thread: ThreadRef | undefined
  /** Where each open room's New line stays while its count falls. */
  newFrom: Readonly<Record<string, number>>
  /** By room id, or by a thread's first message. */
  drafts: Readonly<Record<string, string>>
  savedIds: readonly string[]
  typing: Readonly<Record<string, string | undefined>>
  activityReadAt: number
  /** What was new until the list was last opened stays marked in it. */
  activityNewFrom: number
}

// MARK: Time

// ICU prints a narrow no-break space before AM/PM in some runtimes and a plain
// one in others; one of them keeps the server's and the browser's text equal.
function format(
  time: number,
  { locale, timeZone }: TimeFormat,
  options: Intl.DateTimeFormatOptions
) {
  return new Intl.DateTimeFormat(locale, { timeZone, ...options })
    .format(time)
    .replace(/[\u202f\u00a0]/g, " ")
}

function getDayNumber(time: number, { timeZone }: TimeFormat) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(time)
  const part = (type: string) =>
    Number(parts.find((entry) => entry.type === type)?.value)
  return Date.UTC(part("year"), part("month") - 1, part("day")) / DAY
}

export function formatClock(time: number, timeFormat: TimeFormat) {
  return format(time, timeFormat, { hour: "numeric", minute: "2-digit" })
}

export function formatDayLabel(
  time: number,
  now: number,
  timeFormat: TimeFormat
) {
  const daysAgo = getDayNumber(now, timeFormat) - getDayNumber(time, timeFormat)
  if (daysAgo <= 0) return "Today"
  if (daysAgo === 1) return "Yesterday"
  return format(time, timeFormat, {
    ...(daysAgo < 7
      ? { weekday: "long" }
      : { weekday: "long", month: "long", day: "numeric" }),
  })
}

/** "9:41 AM" today, "Yesterday", a weekday, then a date. */
export function formatListTime(
  time: number,
  now: number,
  timeFormat: TimeFormat
) {
  const daysAgo = getDayNumber(now, timeFormat) - getDayNumber(time, timeFormat)
  if (daysAgo <= 0) return formatClock(time, timeFormat)
  if (daysAgo === 1) return "Yesterday"
  return format(
    time,
    timeFormat,
    daysAgo < 7 ? { weekday: "short" } : { month: "short", day: "numeric" }
  )
}

/** A person's own clock: "2:41 PM local time". */
export function formatLocalTime(
  person: Person,
  now: number,
  { locale }: TimeFormat
) {
  const clock = formatClock(now, { locale, timeZone: person.timeZone })
  return `${clock} local time`
}

// MARK: People and rooms

export function getPerson(people: readonly Person[], id: string): Person {
  return (
    people.find((person) => person.id === id) ?? {
      id,
      name: "Someone who left",
      title: "",
      isActive: false,
      timeZone: "UTC",
    }
  )
}

export const getFirstName = (person: Person) => person.name.split(" ")[0] ?? ""

/** The other person in a direct conversation. */
export function getContact(room: Room, people: readonly Person[]) {
  const [id] = room.memberIds
  return room.kind === "direct" && id ? getPerson(people, id) : undefined
}

const MENTION = /(^|[\s(])@([\w-]+)/g

export function mentions(text: string, personId: string) {
  return [...text.matchAll(MENTION)].some(
    ([, , id]) => id === personId || id === "channel"
  )
}

/** Names in place of ids, for a preview, a copy or a screen reader. */
export function toPlainText(
  message: Pick<TeamMessage, "text" | "files">,
  people: readonly Person[]
) {
  const text = message.text.replace(MENTION, (match, before, id) => {
    const person = people.find((entry) => entry.id === id)
    return person ? `${before}@${person.name}` : match
  })
  if (text) return text
  const [file, ...rest] = message.files ?? []
  if (!file) return ""
  return rest.length > 0 ? `${file.name} and ${rest.length} more` : file.name
}

// MARK: Unread

const isNewTo = (message: TeamMessage, readAt: number) =>
  message.authorId !== ME && message.sentAt > readAt

export function getUnread(room: Room) {
  return room.messages.filter((message) => isNewTo(message, room.lastReadAt))
}

/** What a row counts: every new direct message, and a channel's mentions. */
export function getBadge(room: Room) {
  if (room.isMuted) return 0
  const unread = getUnread(room)
  return room.kind === "direct"
    ? unread.length
    : unread.filter(({ text }) => mentions(text, ME)).length
}

export type RoomAttention = "count" | "unread" | "quiet"

/** A count asks for you, bold says there's news, and muted says nothing. */
export function getAttention(room: Room): RoomAttention {
  if (getBadge(room) > 0) return "count"
  return !room.isMuted && getUnread(room).length > 0 ? "unread" : "quiet"
}

/** The next room with news after the open one, going round. */
export function getNextUnread(rooms: readonly Room[], openId?: string) {
  const start = rooms.findIndex(({ id }) => id === openId) + 1
  const ordered = [...rooms.slice(start), ...rooms.slice(0, start)]
  return ordered.find(
    (room) => room.id !== openId && getAttention(room) !== "quiet"
  )
}

export function getAdjacentRoom(
  rooms: readonly Room[],
  openId: string | undefined,
  step: 1 | -1
) {
  const index = rooms.findIndex(({ id }) => id === openId)
  return rooms[Math.min(rooms.length - 1, Math.max(0, index + step))]
}

// MARK: Transcript

export type TranscriptRow =
  | { type: "day"; id: string; label: string }
  | { type: "new"; id: string }
  | {
      type: "message"
      id: string
      message: TeamMessage
      /** Starts a run, so it carries the name, the picture and the time. */
      isFirst: boolean
    }

/** Rows for a list: day labels, the New line, and messages in runs. */
export function getTranscriptRows(
  messages: readonly TeamMessage[],
  {
    now,
    timeFormat,
    newFrom,
  }: { now: number; timeFormat: TimeFormat; newFrom?: number }
) {
  const rows: TranscriptRow[] = []
  let previous: TeamMessage | undefined
  let hasNewLine = false
  for (const message of messages) {
    const isNewDay =
      !previous ||
      getDayNumber(previous.sentAt, timeFormat) !==
        getDayNumber(message.sentAt, timeFormat)
    if (isNewDay) {
      rows.push({
        type: "day",
        id: `day-${getDayNumber(message.sentAt, timeFormat)}`,
        label: formatDayLabel(message.sentAt, now, timeFormat),
      })
    }
    const startsNew =
      !hasNewLine && newFrom !== undefined && isNewTo(message, newFrom)
    if (startsNew) {
      hasNewLine = true
      rows.push({ type: "new", id: "new" })
    }
    rows.push({
      type: "message",
      id: message.id,
      message,
      isFirst:
        isNewDay ||
        startsNew ||
        previous?.authorId !== message.authorId ||
        message.sentAt - previous.sentAt > RUN_GAP,
    })
    previous = message
  }
  return rows
}

// MARK: Threads, activity and saved

export type ThreadSummary = {
  count: number
  lastAt: number
  /** Who answered, latest first, each once. */
  personIds: string[]
  newCount: number
}

export function getThreadSummary(
  message: TeamMessage
): ThreadSummary | undefined {
  const replies = message.replies ?? []
  const last = replies.at(-1)
  if (!last) return undefined
  const readAt = message.threadReadAt ?? 0
  return {
    count: replies.length,
    lastAt: last.sentAt,
    personIds: [...new Set(replies.map(({ authorId }) => authorId).reverse())],
    newCount: isInThread(message)
      ? replies.filter((reply) => isNewTo(reply, readAt)).length
      : 0,
  }
}

/** I follow a thread I started, wrote in or was named in. */
export function isInThread(message: TeamMessage) {
  return [message, ...(message.replies ?? [])].some(
    ({ authorId, text }) => authorId === ME || mentions(text, ME)
  )
}

export type MessageInRoom = { room: Room; message: TeamMessage }

function getRootMessages(rooms: readonly Room[]): MessageInRoom[] {
  return rooms.flatMap((room) =>
    room.messages.map((message) => ({ room, message }))
  )
}

/** The threads I follow, the latest answered first. */
export function getThreads(rooms: readonly Room[]) {
  return getRootMessages(rooms)
    .filter(
      ({ message }) => (message.replies?.length ?? 0) > 0 && isInThread(message)
    )
    .sort(
      (a, b) =>
        (getThreadSummary(b.message)?.lastAt ?? 0) -
        (getThreadSummary(a.message)?.lastAt ?? 0)
    )
}

export const countNewReplies = (rooms: readonly Room[]) =>
  getThreads(rooms).reduce(
    (total, { message }) => total + (getThreadSummary(message)?.newCount ?? 0),
    0
  )

export type ActivityItem = {
  id: string
  kind: "mention" | "reply" | "reaction"
  personIds: readonly string[]
  at: number
  room: Room
  /** The message in the room, which opens the thread when it's in one. */
  root: TeamMessage
  message: TeamMessage
  emoji?: string
}

/** What happened to me: mentions, answers in my threads and reactions. */
export function getActivity(rooms: readonly Room[]): ActivityItem[] {
  const items = getRootMessages(rooms).flatMap(({ room, message: root }) => {
    const found: ActivityItem[] = []
    const add = (
      kind: ActivityItem["kind"],
      message: TeamMessage,
      personIds: readonly string[],
      emoji?: string
    ) =>
      found.push({
        id: `${kind}-${message.id}${emoji ?? ""}`,
        kind,
        personIds,
        at: message.sentAt,
        room,
        root,
        message,
        emoji,
      })
    for (const message of [root, ...(root.replies ?? [])]) {
      if (message.authorId === ME) {
        for (const { emoji, personIds } of message.reactions ?? []) {
          const others = personIds.filter((id) => id !== ME)
          if (others.length > 0) add("reaction", message, others, emoji)
        }
      } else if (room.kind === "channel" && mentions(message.text, ME)) {
        add("mention", message, [message.authorId])
      } else if (message !== root && isInThread(root)) {
        add("reply", message, [message.authorId])
      }
    }
    return found
  })
  return items.sort((a, b) => b.at - a.at)
}

export const countNewActivity = (rooms: readonly Room[], readAt: number) =>
  getActivity(rooms).filter(({ at }) => at > readAt).length

/** Saved messages, the last saved first. */
export function getSaved(rooms: readonly Room[], savedIds: readonly string[]) {
  const all = getRootMessages(rooms).flatMap(({ room, message: root }) =>
    [root, ...(root.replies ?? [])].map((message) => ({ room, root, message }))
  )
  return savedIds.flatMap(
    (id) => all.find(({ message }) => message.id === id) ?? []
  )
}

export function findMessage(room: Room | undefined, messageId?: string) {
  return room?.messages.find(({ id }) => id === messageId)
}

/** "Maya Chen and Daniel Okafor reacted with 👀" */
export function describeReaction(
  { emoji, personIds }: Reaction,
  people: readonly Person[]
) {
  const names = personIds.map((id) =>
    id === ME ? "You" : getPerson(people, id).name
  )
  const last = names.at(-1) ?? ""
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${last}` : last
  return `${list} reacted with ${emoji}`
}

/** "2 people", "Maya", "Maya and 1 other": who a line is about. */
export function describePeople(
  personIds: readonly string[],
  people: readonly Person[]
) {
  const [first, ...rest] = personIds
  if (!first) return ""
  const name = getPerson(people, first).name
  if (rest.length === 0) return name
  return `${name} and ${rest.length} ${rest.length === 1 ? "other" : "others"}`
}

export const ACTIVITY_VERBS: Record<ActivityItem["kind"], string> = {
  mention: "mentioned you",
  reply: "replied to you",
  reaction: "reacted",
}

/** "#launch", or a person's name. */
export const getRoomName = (room: Room) =>
  room.kind === "channel" ? `#${room.name}` : room.name

// MARK: Writing

/** One press, on a message's actions. */
export const QUICK_REACTIONS = [
  { emoji: "✅", name: "Done" },
  { emoji: "👀", name: "Looking" },
  { emoji: "🙌", name: "Thank you" },
]

/** Where the emoji picker starts. */
export const LAST_USED_EMOJI = [..."👍🎉🔥😂💜🙏👋💯🚀"]

type DraftPart =
  { type: "text"; text: string } | { type: "mention"; id: string }

/** A draft as it's sent, with ids for the people in it. */
export const toMessageText = (parts: readonly DraftPart[]) =>
  parts
    .map((part) => (part.type === "mention" ? `@${part.id}` : part.text))
    .join("")
    .trim()

export const formatFileSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

// MARK: Finding

/** Rooms by name, those with news first, then the ones last written in. */
export function searchRooms(
  rooms: readonly Room[],
  people: readonly Person[],
  query: string
) {
  const words = query.toLowerCase().replace(/^[#@]/, "").split(/\s+/)
  const getText = (room: Room) =>
    `${room.name} ${getContact(room, people)?.title ?? room.topic ?? ""}`.toLowerCase()
  const rank: Record<RoomAttention, number> = { count: 0, unread: 1, quiet: 2 }
  return rooms
    .filter((room) => words.every((word) => getText(room).includes(word)))
    .sort(
      (a, b) =>
        rank[getAttention(a)] - rank[getAttention(b)] ||
        (b.messages.at(-1)?.sentAt ?? 0) - (a.messages.at(-1)?.sentAt ?? 0)
    )
}

// MARK: Changes

export type TeamChatAction =
  | { type: "load"; rooms: readonly Room[] }
  | { type: "show"; view: TeamView; at: number }
  | { type: "read"; roomId: string; at: number }
  | { type: "read-all"; kind: Room["kind"]; at: number }
  | { type: "unread"; roomId: string; messageId: string }
  | { type: "open-thread"; thread: ThreadRef; at: number }
  | { type: "close-thread" }
  | { type: "draft"; key: string; text: string }
  | { type: "add"; roomId: string; threadId?: string; message: TeamMessage }
  | { type: "status"; roomId: string; messageId: string; status?: "failed" }
  | { type: "retry"; roomId: string; messageId: string; at: number }
  | { type: "delete"; roomId: string; messageId: string }
  | { type: "react"; roomId: string; messageId: string; emoji: string }
  | { type: "save"; messageId: string }
  | { type: "mute"; roomId: string; isMuted: boolean }
  | { type: "typing"; roomId: string; personId: string | undefined }

export function createTeamChatState(view: TeamView): TeamChatState {
  return {
    rooms: [],
    view,
    thread: undefined,
    newFrom: {},
    drafts: {},
    savedIds: [],
    typing: {},
    activityReadAt: 0,
    activityNewFrom: 0,
  }
}

function updateRoom(
  state: TeamChatState,
  roomId: string,
  change: (room: Room) => Room
): TeamChatState {
  return {
    ...state,
    rooms: state.rooms.map((room) =>
      room.id === roomId ? change(room) : room
    ),
  }
}

/** Changes one message, in the room or in one of its threads. */
function updateMessage(
  state: TeamChatState,
  roomId: string,
  messageId: string,
  change: (message: TeamMessage) => TeamMessage | undefined
) {
  const visit = (messages: readonly TeamMessage[]): TeamMessage[] =>
    messages.flatMap((message) => {
      if (message.id === messageId) return change(message) ?? []
      if (!message.replies?.some(({ id }) => id === messageId)) return message
      return { ...message, replies: visit(message.replies) }
    })
  return updateRoom(state, roomId, (room) => ({
    ...room,
    messages: visit(room.messages),
  }))
}

function toggleReaction(
  reactions: readonly Reaction[] = [],
  emoji: string
): Reaction[] {
  const current = reactions.find((reaction) => reaction.emoji === emoji)
  if (!current) return [...reactions, { emoji, personIds: [ME] }]
  const personIds = current.personIds.includes(ME)
    ? current.personIds.filter((id) => id !== ME)
    : [...current.personIds, ME]
  return reactions.flatMap((reaction) => {
    if (reaction !== current) return reaction
    return personIds.length > 0 ? { emoji, personIds } : []
  })
}

export function teamChatReducer(
  state: TeamChatState,
  action: TeamChatAction
): TeamChatState {
  switch (action.type) {
    case "load":
      return { ...state, rooms: action.rooms }
    case "show": {
      const { view, at } = action
      if (view.kind === "activity")
        return {
          ...state,
          view,
          activityNewFrom: state.activityReadAt,
          activityReadAt: at,
        }
      if (view.kind !== "room") return { ...state, view }
      const room = state.rooms.find(({ id }) => id === view.id)
      const hasNews = room !== undefined && getUnread(room).length > 0
      const { [view.id]: _, ...newFrom } = state.newFrom
      return {
        ...state,
        view,
        newFrom: hasNews ? { ...newFrom, [view.id]: room.lastReadAt } : newFrom,
        thread: state.thread?.roomId === view.id ? state.thread : undefined,
      }
    }
    case "read":
      return updateRoom(state, action.roomId, (room) =>
        action.at > room.lastReadAt ? { ...room, lastReadAt: action.at } : room
      )
    case "read-all":
      return {
        ...state,
        newFrom: {},
        rooms: state.rooms.map((room) =>
          room.kind === action.kind ? { ...room, lastReadAt: action.at } : room
        ),
      }
    case "unread": {
      const room = state.rooms.find(({ id }) => id === action.roomId)
      const message = findMessage(room, action.messageId)
      if (!message) return state
      const lastReadAt = message.sentAt - 1
      return {
        ...updateRoom(state, action.roomId, (entry) => ({
          ...entry,
          lastReadAt,
        })),
        newFrom: { ...state.newFrom, [action.roomId]: lastReadAt },
      }
    }
    case "open-thread": {
      const { roomId, messageId } = action.thread
      return {
        ...updateMessage(state, roomId, messageId, (message) => ({
          ...message,
          threadReadAt: action.at,
        })),
        thread: action.thread,
      }
    }
    case "close-thread":
      return { ...state, thread: undefined }
    case "draft":
      return {
        ...state,
        drafts: { ...state.drafts, [action.key]: action.text },
      }
    case "add": {
      const { roomId, threadId, message } = action
      const isMine = message.authorId === ME
      const isThreadOpen = state.thread?.messageId === threadId
      const typing = { ...state.typing, [threadId ?? roomId]: undefined }
      if (threadId) {
        return {
          ...updateMessage(state, roomId, threadId, (root) => ({
            ...root,
            replies: [...(root.replies ?? []), message],
            threadReadAt:
              isMine || isThreadOpen ? message.sentAt : root.threadReadAt,
          })),
          typing,
        }
      }
      return {
        ...updateRoom(state, roomId, (room) => ({
          ...room,
          messages: [...room.messages, message],
          // Answering means I've read what's above.
          lastReadAt: isMine ? message.sentAt : room.lastReadAt,
        })),
        typing,
      }
    }
    case "status":
      return updateMessage(
        state,
        action.roomId,
        action.messageId,
        ({ status: _, ...message }) =>
          action.status ? { ...message, status: action.status } : message
      )
    case "retry":
      return updateMessage(
        state,
        action.roomId,
        action.messageId,
        (message) => ({ ...message, status: "sending", sentAt: action.at })
      )
    case "delete":
      return updateMessage(
        state,
        action.roomId,
        action.messageId,
        () => undefined
      )
    case "react":
      return updateMessage(
        state,
        action.roomId,
        action.messageId,
        (message) => ({
          ...message,
          reactions: toggleReaction(message.reactions, action.emoji),
        })
      )
    case "save":
      return {
        ...state,
        savedIds: state.savedIds.includes(action.messageId)
          ? state.savedIds.filter((id) => id !== action.messageId)
          : [action.messageId, ...state.savedIds],
      }
    case "mute":
      return updateRoom(state, action.roomId, (room) => ({
        ...room,
        isMuted: action.isMuted,
      }))
    case "typing":
      return {
        ...state,
        typing: { ...state.typing, [action.roomId]: action.personId },
      }
  }
}
