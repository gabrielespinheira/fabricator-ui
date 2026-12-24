// What Message Scroller's controls show, on the website and in React Native:
// how many messages arrived since the reader left the end, and when to load
// older ones. Ids are in reading order, oldest first.

type MessageScrollerDirection = "start" | "end"

/** The newest message the reader has had in view. */
export function getSeenMessageId({
  messageIds,
  seenId,
  atEnd,
}: {
  messageIds: readonly string[]
  seenId: string | undefined
  atEnd: boolean
}) {
  const newestId = messageIds.at(-1)
  if (atEnd || seenId === undefined) return newestId
  return messageIds.includes(seenId) ? seenId : newestId
}

/**
 * Messages after the last one seen. Counting from an id, older messages
 * loaded above it never count as new.
 */
export function countUnreadMessages(
  messageIds: readonly string[],
  seenId: string | undefined
) {
  if (seenId === undefined) return 0
  const index = messageIds.lastIndexOf(seenId)
  return index === -1 ? 0 : messageIds.length - 1 - index
}

export function formatUnreadCount(count: number) {
  return count > 99 ? "99+" : String(count)
}

export function getUnreadLabel(
  direction: MessageScrollerDirection,
  unreadCount: number
) {
  const base = direction === "end" ? "Scroll to end" : "Scroll to start"
  if (direction !== "end" || unreadCount < 1) return base
  return `${base}, ${unreadCount} new ${unreadCount === 1 ? "message" : "messages"}`
}

/** Older messages load once the start is near and nothing else is running. */
export function shouldLoadEarlier({
  isNear,
  hasMore,
  loading,
  isPositioning,
}: {
  isNear: boolean
  hasMore: boolean
  loading: boolean
  /** The scroller hasn't reached its opening position yet. */
  isPositioning: boolean
}) {
  return isNear && hasMore && !loading && !isPositioning
}

/**
 * A new turn scrolls to the top of the view and the scroller holds space
 * under it for the reply to stream into. Once the reply finishes, that space
 * goes, unless the reader has scrolled away from the end.
 */
export function shouldReleaseReplySpace({
  wasBusy,
  isBusy,
  spaceHeight,
  distanceFromEnd,
  threshold,
}: {
  wasBusy: boolean
  isBusy: boolean
  /** The space held under the last message, in pixels. */
  spaceHeight: number
  distanceFromEnd: number
  threshold: number
}) {
  return wasBusy && !isBusy && spaceHeight > 0 && distanceFromEnd <= threshold
}

/**
 * How far to scroll so the row the reader was on stays put after content
 * above it changed height (a chain folding, an image loading). Browsers with
 * `overflow-anchor` do this themselves; Safari doesn't. At the end, following
 * keeps the place instead.
 */
export function getPlaceShift({
  top,
  recordedTop,
  nativeAnchoring,
  wasAtEnd,
}: {
  /** The reader's row's top, from the viewport's top, now. */
  top: number
  /** The same row's top when last recorded. */
  recordedTop: number
  nativeAnchoring: boolean
  wasAtEnd: boolean
}) {
  if (nativeAnchoring || wasAtEnd) return 0
  const shift = top - recordedTop
  return Math.abs(shift) <= 0.5 ? 0 : shift
}
