// What Message Actions decides without drawing anything: how a rating
// toggles, and where a reply sits among its retries.

type MessageFeedback = "good" | "bad"

/** Pressing the rating a reply already has clears it; the other one replaces it. */
function toggleMessageFeedback(
  current: MessageFeedback | null,
  pressed: MessageFeedback
) {
  return current === pressed ? null : pressed
}

/** A reply among the ones its retries made, `index` counting from 0. */
function getMessageBranch(index: number, count: number) {
  return {
    label: `${index + 1} / ${count}`,
    spokenLabel: `Reply ${index + 1} of ${count}`,
    hasPrevious: index > 0,
    hasNext: index < count - 1,
  }
}

/** The reasons asked for after a bad rating, when none are given. */
const MESSAGE_FEEDBACK_REASONS = ["Wrong", "Too long", "Didn't follow"] as const

export {
  getMessageBranch,
  MESSAGE_FEEDBACK_REASONS,
  toggleMessageFeedback,
  type MessageFeedback,
}
