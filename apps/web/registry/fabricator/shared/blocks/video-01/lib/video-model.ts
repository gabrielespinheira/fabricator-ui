// The rules of the video app: what plays next, what a search finds, the times
// inside a comment, and where the video sits. No React and no DOM, so the web
// and React Native read the same file. Times are in seconds, dates in
// milliseconds.

export type VideoChannel = {
  id: string
  name: string
  image: string
  about: string
  subscribers: number
}

export type VideoChapter = { start: number; title: string }

export type VideoTrack = {
  src: string
  srcLang: string
  label: string
}

export type VideoItem = {
  id: string
  kind: "video" | "short"
  title: string
  channelId: string
  src: string
  poster: string
  seconds: number
  views: number
  likes: number
  at: number
  topics: readonly string[]
  description: string
  /** Who made it and under which licence. Keep it with the video. */
  credit?: { text: string; url: string }
  chapters?: VideoChapter[]
  tracks?: VideoTrack[]
}

export type VideoPerson = { name: string; image?: string }

export type VideoComment = {
  id: string
  videoId: string
  person: VideoPerson
  at: number
  text: string
  likes: number
  isMine?: boolean
}

/** One video a person watched, and where they left it. */
export type VideoVisit = { videoId: string; time: number; at: number }

/** What the app keeps for the person. */
export type VideoLibrary = {
  subscriptions: readonly string[]
  liked: readonly string[]
  later: readonly string[]
  likedComments: readonly string[]
  /** Newest first, one entry a video. */
  history: readonly VideoVisit[]
}

export type VideoListId = "history" | "later" | "liked"

export type VideoView =
  | { kind: "home" }
  | { kind: "shorts"; id?: string }
  | { kind: "subscriptions" }
  /** A phone's You: the start of every list. */
  | { kind: "library" }
  | { kind: "list"; list: VideoListId }
  | { kind: "channel"; id: string }
  | { kind: "search"; query: string }

/** The video that's open: on its page, or small while the person browses. */
export type VideoViewing = {
  videoId: string
  place: "page" | "mini"
  /** Where it starts, in seconds. */
  startAt: number
}

export const VIDEO_LISTS: { id: VideoListId; label: string }[] = [
  { id: "history", label: "History" },
  { id: "later", label: "Watch later" },
  { id: "liked", label: "Liked" },
]

/** The chip that filters nothing. */
export const ALL_TOPICS = "All"

/** A video watched this far counts as watched, and starts over. */
const FINISHED = 0.95

/** Under this a visit isn't a start worth going back to. */
const STARTED_SECONDS = 3

export function getProgress(video: VideoItem, history: readonly VideoVisit[]) {
  const visit = history.find(({ videoId }) => videoId === video.id)
  if (!visit || video.seconds <= 0) return 0
  return Math.min(1, Math.max(0, visit.time / video.seconds))
}

/** Where a video goes on from: where it was left, or the start once watched. */
export function getResumeTime(
  video: VideoItem,
  history: readonly VideoVisit[]
) {
  const visit = history.find(({ videoId }) => videoId === video.id)
  if (!visit || visit.time < STARTED_SECONDS) return 0
  return getProgress(video, history) >= FINISHED ? 0 : visit.time
}

/** Puts a visit first, in place of the video's earlier one. */
export function recordVisit(
  history: readonly VideoVisit[],
  visit: VideoVisit
): readonly VideoVisit[] {
  return [visit, ...history.filter(({ videoId }) => videoId !== visit.videoId)]
}

/** Adds an id at the front, or takes it out. */
export function toggleId(ids: readonly string[], id: string) {
  return ids.includes(id) ? ids.filter((entry) => entry !== id) : [id, ...ids]
}

const byNewest = (a: VideoItem, b: VideoItem) => b.at - a.at

/** Every topic with a video, the ones with most first. */
export function getTopics(videos: readonly VideoItem[]) {
  const counts = new Map<string, number>()
  for (const { kind, topics } of videos) {
    if (kind === "short") continue
    for (const topic of topics) counts.set(topic, (counts.get(topic) ?? 0) + 1)
  }
  return [
    ALL_TOPICS,
    ...[...counts].sort((a, b) => b[1] - a[1]).map(([topic]) => topic),
  ]
}

/** Home's videos: a topic's, in the order they were put in. */
export function getFeed(videos: readonly VideoItem[], topic: string) {
  return videos.filter(
    (video) =>
      video.kind === "video" &&
      (topic === ALL_TOPICS || video.topics.includes(topic))
  )
}

export function getShorts(videos: readonly VideoItem[]) {
  return videos.filter(({ kind }) => kind === "short")
}

export function getSubscribed(
  videos: readonly VideoItem[],
  library: VideoLibrary
) {
  return videos
    .filter(
      ({ kind, channelId }) =>
        kind === "video" && library.subscriptions.includes(channelId)
    )
    .sort(byNewest)
}

/** A list's videos, the last one added first. */
export function getListVideos(
  videos: readonly VideoItem[],
  library: VideoLibrary,
  list: VideoListId
) {
  const ids =
    list === "history"
      ? library.history.map(({ videoId }) => videoId)
      : library[list]
  return ids.flatMap((id) => videos.find((video) => video.id === id) ?? [])
}

/**
 * What to watch after a video: the same channel and topics first, and what's
 * already been watched last.
 */
export function getUpNext(
  videos: readonly VideoItem[],
  current: VideoItem,
  library: VideoLibrary
) {
  const score = (video: VideoItem) =>
    (video.channelId === current.channelId ? 2 : 0) +
    video.topics.filter((topic) => current.topics.includes(topic)).length -
    (getProgress(video, library.history) >= FINISHED ? 10 : 0)
  return videos
    .filter(({ kind, id }) => kind === "video" && id !== current.id)
    .sort((a, b) => score(b) - score(a) || byNewest(a, b))
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()

/** Videos where every word is in the title, the channel or a topic. */
export function searchVideos(
  videos: readonly VideoItem[],
  channels: readonly VideoChannel[],
  query: string
) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const rank = (video: VideoItem) => {
    const title = normalize(video.title)
    const channel = channels.find(({ id }) => id === video.channelId)
    const rest = normalize([channel?.name ?? "", ...video.topics].join(" "))
    if (!words.every((word) => title.includes(word) || rest.includes(word)))
      return 0
    return 1 + words.filter((word) => title.includes(word)).length
  }
  return videos
    .map((video) => ({ video, rank: rank(video) }))
    .filter((entry) => entry.rank > 0)
    .sort((a, b) => b.rank - a.rank || byNewest(a.video, b.video))
    .map((entry) => entry.video)
}

export type VideoTextPart = { text: string; time?: number }

/**
 * A comment in pieces, its times ("0:42", "1:02:03") as moments to jump to.
 * A time past the video's end stays text.
 */
export function splitMoments(text: string, seconds: number): VideoTextPart[] {
  const parts: VideoTextPart[] = []
  let last = 0
  for (const match of text.matchAll(
    /(?<![\d:])(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?![\d:])/g
  )) {
    const [label, hours, minutes, rest] = match
    const time = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(rest)
    if (Number(rest) > 59 || time > seconds) continue
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: label, time })
    last = match.index + label.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** Yours and the most liked first, or the newest. */
export function sortComments(
  comments: readonly VideoComment[],
  order: "top" | "newest"
) {
  return [...comments].sort((a, b) =>
    order === "newest"
      ? b.at - a.at
      : Number(b.isMine ?? false) - Number(a.isMine ?? false) ||
        b.likes - a.likes ||
        b.at - a.at
  )
}

/** 1.3M, 348.9K. By hand: phones' engines have no short form of a number. */
export function formatCount(count: number) {
  const [size, unit] =
    count >= 999_950 ? [1_000_000, "M"] : count >= 1000 ? [1000, "K"] : [1, ""]
  return `${Math.round((count / size) * 10) / 10}${unit}`
}

export function formatViews(views: number) {
  return `${formatCount(views)} ${views === 1 ? "view" : "views"}`
}

const UNITS = [
  ["year", 365 * 24 * 60],
  ["month", 30 * 24 * 60],
  ["week", 7 * 24 * 60],
  ["day", 24 * 60],
  ["hour", 60],
  ["minute", 1],
] as const

/** How long ago, in the largest unit that fits: "3 days ago". */
export function formatAgo(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60_000)
  for (const [unit, size] of UNITS) {
    const count = Math.floor(minutes / size)
    if (count >= 1) return `${count} ${unit}${count === 1 ? "" : "s"} ago`
  }
  return "Just now"
}

// ── The drag that makes it small ────────────────────────────────────────────

/** How far down a drag goes before it's all the way small. */
export const MINIMIZE_DISTANCE = 320

/** From 0, on its page, to 1, small. */
export function getMinimizeProgress(distance: number) {
  return Math.min(1, Math.max(0, distance / MINIMIZE_DISTANCE))
}

/**
 * Whether letting go leaves the video small: past a third of the way, or on a
 * flick down. A flick back up keeps the page. Speed is in points a second.
 */
export function shouldMinimize(distance: number, speed: number) {
  if (speed < -300) return false
  return speed > 700 || getMinimizeProgress(distance) > 1 / 3
}
