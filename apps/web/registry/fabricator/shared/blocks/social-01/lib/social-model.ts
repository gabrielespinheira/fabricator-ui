// Posts, the people who write them, and the rules of the feed: what's in it,
// what waits its turn, and where you were when you left.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The longest post, in characters as people count them. */
export const POST_LENGTH = 280

/** Pictures in one post, and answers in one poll. */
export const POST_MEDIA = 4
export const POLL_OPTIONS = { min: 2, max: 4, length: 25 }

export type SocialPerson = {
  id: string
  name: string
  /** Without the "@". */
  handle: string
  image?: string
  about: string
  followers: number
  following: number
}

export type SocialMedia = {
  id: string
  kind: "image" | "video"
  src: string
  /** What it shows, for people who can't see it. */
  alt: string
  width: number
  height: number
  /** A video's first picture, and its length in seconds. */
  poster?: string
  duration?: number
}

export type SocialPoll = {
  options: { id: string; label: string; votes: number }[]
  endsAt: number
}

export type SocialPost = {
  id: string
  authorId: string
  at: number
  text: string
  media?: SocialMedia[]
  poll?: SocialPoll
  /** The post this one answers. */
  replyTo?: string
  /** The post this one shows under its words. */
  quoteOf?: string
  /** Who brought it into the feed, when its author isn't followed. */
  repostedBy?: string
  replies: number
  reposts: number
  likes: number
  views: number
}

/** What the person keeps. It travels as one, so a failed save undoes as one. */
export type SocialLibrary = {
  following: string[]
  muted: string[]
  liked: string[]
  reposted: string[]
  saved: string[]
  /** The option picked in each poll. */
  votes: Record<string, string>
  /** Alerts up to here were seen. */
  alertsSeenAt: number
}

export type SocialAlert = {
  id: string
  kind: "like" | "repost" | "follow" | "reply"
  at: number
  /** The latest first. `others` more did the same. */
  personIds: string[]
  others: number
  postId?: string
}

export type SocialMessage = {
  id: string
  isMine: boolean
  text: string
  at: number
}

export type SocialChat = {
  personId: string
  unread: number
  messages: SocialMessage[]
}

export type SocialTrend = { tag: string; about: string; posts: number }

export type SocialTab = "for-you" | "following"

export type SocialView =
  | { kind: "home" }
  | { kind: "explore"; query: string }
  | { kind: "alerts" }
  | { kind: "messages" }
  | { kind: "chat"; id: string }
  | { kind: "saved" }
  | { kind: "profile"; id: string }
  | { kind: "post"; id: string }

/** A post being written. Each place keeps its own. */
export type SocialDraft = {
  text: string
  media: SocialMedia[]
  poll: { options: string[]; days: number } | null
}

export const EMPTY_DRAFT: SocialDraft = { text: "", media: [], poll: null }

export const toggleId = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((entry) => entry !== id) : [id, ...ids]

// MARK: The feed

/** Posts of their own, from people you haven't muted. */
export function getFeed({
  posts,
  tab,
  library,
  meId,
}: {
  posts: readonly SocialPost[]
  tab: SocialTab
  library: Pick<SocialLibrary, "following" | "muted">
  meId: string
}) {
  const feed = posts.filter(
    (post) => !post.replyTo && !library.muted.includes(post.authorId)
  )
  if (tab === "for-you") return feed
  return feed
    .filter(
      ({ authorId }) =>
        authorId === meId || library.following.includes(authorId)
    )
    .sort((left, right) => right.at - left.at)
}

/** Puts what arrived on top, the newest first, and each post once. */
export function mergePosts(
  posts: readonly SocialPost[],
  arrived: readonly SocialPost[]
) {
  const known = new Set(posts.map(({ id }) => id))
  const fresh = arrived
    .filter(({ id }) => !known.has(id))
    .sort((left, right) => right.at - left.at)
  return fresh.length > 0 ? [...fresh, ...posts] : [...posts]
}

/** The post at the top of the screen, and how far past its top edge. */
export type SocialPlace = {
  postId: string | null
  /** Pixels into that post, or from the page's top when there is none. */
  offset: number
  /** The height of everything above the first post. */
  lead: number
  /** The height of each post that was drawn. */
  sizes: Record<string, number>
}

type Row = { key: string; start: number; size: number }

/** Notes where the reading was. `rows` start where the first post does. */
export function getPlace(
  rows: readonly Row[],
  scrollTop: number,
  lead: number
): SocialPlace {
  const top = scrollTop - lead
  const row = rows.find(({ start, size }) => start + size > top)
  const sizes = Object.fromEntries(rows.map(({ key, size }) => [key, size]))
  return top <= 0 || !row
    ? { postId: null, offset: scrollTop, lead, sizes }
    : { postId: row.key, offset: top - row.start, lead, sizes }
}

/**
 * Where to scroll to for the same line to be at the top again, whatever was
 * added or taken away above it.
 */
export function getPlaceOffset(
  place: SocialPlace,
  ids: readonly string[],
  estimate: number
) {
  const index = place.postId === null ? -1 : ids.indexOf(place.postId)
  if (index < 0) return place.postId === null ? place.offset : 0
  return ids
    .slice(0, index)
    .reduce(
      (total, id) => total + (place.sizes[id] ?? estimate),
      place.lead + place.offset
    )
}

/** What a post answers, from the first one down, and what answers it. */
export function getThread(posts: readonly SocialPost[], id: string) {
  const byId = new Map(posts.map((post) => [post.id, post]))
  const post = byId.get(id)
  const above: SocialPost[] = []
  let parent = post?.replyTo ? byId.get(post.replyTo) : undefined
  while (parent && !above.includes(parent)) {
    above.unshift(parent)
    parent = parent.replyTo ? byId.get(parent.replyTo) : undefined
  }
  const replies = posts
    .filter(({ replyTo }) => replyTo === id)
    .sort((left, right) => right.likes - left.likes || left.at - right.at)
  return { post, above, replies }
}

export type SocialProfileTab = "posts" | "replies" | "media"

export function getProfilePosts(
  posts: readonly SocialPost[],
  personId: string,
  tab: SocialProfileTab
) {
  return posts
    .filter((post) => post.authorId === personId)
    .filter((post) => {
      if (tab === "replies") return Boolean(post.replyTo)
      if (tab === "media") return Boolean(post.media?.length)
      return !post.replyTo
    })
    .sort((left, right) => right.at - left.at)
}

// MARK: Finding

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** Words in any order. "#launch" finds that tag, "@maya" what they wrote. */
export function searchSocial(
  {
    posts,
    people,
  }: { posts: readonly SocialPost[]; people: readonly SocialPerson[] },
  query: string
) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return { posts: [], people: [] }
  const byId = new Map(people.map((person) => [person.id, person]))
  return {
    people: people.filter(({ name, handle, about }) => {
      const text = normalize(`${name} @${handle} ${about}`)
      return words.every((word) => text.includes(word))
    }),
    posts: posts
      .filter(({ text, authorId }) => {
        const author = byId.get(authorId)
        const own = normalize(`${author?.name} @${author?.handle}`)
        const tags = splitPostText(normalize(text)).flatMap((part) =>
          part.kind === "tag" ? part.text : []
        )
        return words.every((word) =>
          word.startsWith("#")
            ? tags.includes(word)
            : normalize(text).includes(word) || own.includes(word)
        )
      })
      .sort((left, right) => right.likes - left.likes),
  }
}

export type SocialTextPart = {
  kind: "text" | "tag" | "mention" | "link"
  text: string
}

const MARKS =
  /(https?:\/\/[^\s]*[^\s.,!?;:)]|(?<![\p{L}\p{N}_/&])[#@][\p{L}\p{N}_]+)/gu

/** A post's words, with its tags, mentions and links apart. */
export function splitPostText(text: string): SocialTextPart[] {
  return text
    .split(MARKS)
    .filter(Boolean)
    .map((part) => {
      if (/^https?:\/\//.test(part)) return { kind: "link", text: part }
      if (/^#[\p{L}\p{N}_]+$/u.test(part)) return { kind: "tag", text: part }
      if (/^@[\p{L}\p{N}_]+$/u.test(part))
        return { kind: "mention", text: part }
      return { kind: "text", text: part }
    })
}

// MARK: Polls

/** What a poll shows: its choices until you vote or it ends, then results. */
export function getPollResult(
  poll: SocialPoll,
  vote: string | undefined,
  now: number
) {
  const isOpen = poll.endsAt > now
  const votes = poll.options.map((option) => ({
    ...option,
    votes: option.votes + (option.id === vote ? 1 : 0),
  }))
  const total = votes.reduce((sum, option) => sum + option.votes, 0)
  const most = Math.max(...votes.map((option) => option.votes))
  return {
    isOpen,
    canVote: isOpen && !vote,
    total,
    options: votes.map((option) => ({
      ...option,
      share: total > 0 ? Math.round((option.votes / total) * 100) : 0,
      isLeading: total > 0 && option.votes === most,
    })),
  }
}

export function formatPollEnd(endsAt: number, now: number) {
  const left = endsAt - now
  if (left <= 0) return "Final results"
  if (left < HOUR) return `${Math.max(1, Math.round(left / MINUTE))} min left`
  if (left < DAY) return `${Math.round(left / HOUR)} h left`
  const days = Math.round(left / DAY)
  return `${days} ${days === 1 ? "day" : "days"} left`
}

// MARK: Writing

const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null

/** Characters left. An emoji is one, however it's made. */
export function getRemaining(text: string) {
  const length = segmenter
    ? Array.from(segmenter.segment(text)).length
    : Array.from(text).length
  return POST_LENGTH - length
}

export function isDraftEmpty({ text, media, poll }: SocialDraft) {
  return !text.trim() && media.length === 0 && poll === null
}

export function canPost({ text, media, poll }: SocialDraft) {
  if (getRemaining(text.trim()) < 0) return false
  if (poll) {
    const options = poll.options.map((option) => option.trim())
    // The question is the post, so a poll needs words.
    return (
      Boolean(text.trim()) &&
      options.filter(Boolean).length >= POLL_OPTIONS.min &&
      new Set(options.filter(Boolean)).size === options.filter(Boolean).length
    )
  }
  return Boolean(text.trim()) || media.length > 0
}

export function createPost(
  draft: SocialDraft,
  {
    id,
    authorId,
    at,
    replyTo,
    quoteOf,
  }: {
    id: string
    authorId: string
    at: number
    replyTo?: string
    quoteOf?: string
  }
): SocialPost {
  return {
    id,
    authorId,
    at,
    text: draft.text.trim(),
    media: draft.media.length > 0 ? draft.media : undefined,
    poll: draft.poll
      ? {
          endsAt: at + draft.poll.days * DAY,
          options: draft.poll.options
            .map((option) => option.trim())
            .filter(Boolean)
            .map((label, index) => ({ id: `${index}`, label, votes: 0 })),
        }
      : undefined,
    replyTo,
    quoteOf,
    replies: 0,
    reposts: 0,
    likes: 0,
    views: 0,
  }
}

// MARK: Saying it

const compact = (value: number, unit: number, suffix: string) => {
  const amount = value / unit
  // Rounded down: 999,999 is "999K", never "1000K".
  const text =
    amount < 10
      ? (Math.floor(amount * 10) / 10).toString()
      : Math.floor(amount).toString()
  return `${text}${suffix}`
}

/** 86, 1.2K, 48K, 1.3M. */
export function formatCount(value: number) {
  if (value < 1_000) return value.toString()
  if (value < 1_000_000) return compact(value, 1_000, "K")
  return compact(value, 1_000_000, "M")
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")

/** "now", "5m", "2h", "3d", then the date. */
export function formatAgo(at: number, now: number) {
  const age = now - at
  if (age < MINUTE) return "now"
  if (age < HOUR) return `${Math.floor(age / MINUTE)}m`
  if (age < DAY) return `${Math.floor(age / HOUR)}h`
  if (age < 7 * DAY) return `${Math.floor(age / DAY)}d`
  const date = new Date(at)
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}`
  return date.getFullYear() === new Date(now).getFullYear()
    ? day
    : `${day}, ${date.getFullYear()}`
}

/** "Maya Chen", "Maya Chen and Tom Becker", "Maya Chen and 11 others". */
export function formatPeople(names: readonly string[], others: number) {
  const [first = "Someone", second] = names
  const rest = names.length - 1 + others
  if (rest === 0) return first
  if (rest === 1 && second) return `${first} and ${second}`
  return `${first} and ${rest} ${rest === 1 ? "other" : "others"}`
}

export const ALERT_WORDS: Record<SocialAlert["kind"], string> = {
  like: "liked your post",
  repost: "reposted your post",
  follow: "followed you",
  reply: "replied to you",
}

export const getUnseen = (
  alerts: readonly SocialAlert[],
  alertsSeenAt: number
) => alerts.filter(({ at }) => at > alertsSeenAt).length
