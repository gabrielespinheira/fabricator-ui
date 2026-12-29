import type { BotFaceState } from "./bot-face-motion"

export type BotFaceSessionSnapshot = {
  sessionId: string
  runId: string
  /**
   * Increases across runs within this conversation, so a late snapshot is
   * ignored. Without it, the newest one given counts.
   */
  revision?: number
  lifecycle:
    "idle" | "running" | "paused" | "cancelled" | "failed" | "succeeded"
  activity:
    | "idle"
    | "thinking"
    | "searching"
    | "reading"
    | "writing"
    | "working"
    | "waiting"
    | "listening"
    | "speaking"
  /** Only unresolved requests requiring a person's action. */
  pendingPermissions: number
  pendingQuestions: number
}

/** What a face reads of a chain's step, so Chain of Thought isn't needed. */
export type BotFaceStep = {
  type: string
  /** A tool's kind: `read`, `terminal`. */
  kind?: string
}

/** What a face does during a step: reads for a read, writes for an edit. */
export function getBotFaceActivity({
  type,
  kind,
}: BotFaceStep): BotFaceSessionSnapshot["activity"] {
  if (type === "reasoning") return "thinking"
  if (type === "message") return "writing"
  if (type === "sources") return "searching"
  if (type !== "tool") return "working"
  switch (kind) {
    case "read":
      return "reading"
    case "search":
    case "web":
      return "searching"
    case "edit":
      return "writing"
    case "thinking":
      return "thinking"
    default:
      return "working"
  }
}

export type BotFaceSession = {
  snapshot: BotFaceSessionSnapshot
  state: BotFaceState
  pending: BotFaceState | null
  deadline: number | null
  acknowledgedRun: string | null
}

const ACTIVITY_HOLD = 250
// Long enough for the cheer that greets a finished run to land.
const COMPLETION_HOLD = 1800

export function getBotFaceState(
  snapshot: BotFaceSessionSnapshot
): BotFaceState {
  if (snapshot.lifecycle === "failed") return "error"
  if (snapshot.lifecycle === "cancelled" || snapshot.lifecycle === "idle")
    return "idle"
  if (snapshot.lifecycle === "paused") return "sleeping"
  if (snapshot.lifecycle === "succeeded") return "happy"
  if (snapshot.pendingPermissions > 0) return "awaiting-permission"
  if (snapshot.pendingQuestions > 0) return "questioning"
  return snapshot.activity
}

export function createBotFaceSession(
  snapshot: BotFaceSessionSnapshot,
  now: number
): BotFaceSession {
  const state = getBotFaceState(snapshot)
  return {
    snapshot,
    state,
    pending: null,
    deadline: state === "happy" ? now + COMPLETION_HOLD : null,
    acknowledgedRun: state === "happy" ? snapshot.runId : null,
  }
}

const BUSY: BotFaceState[] = [
  "thinking",
  "searching",
  "reading",
  "writing",
  "working",
  "waiting",
  "listening",
  "speaking",
]

function isBusy(state: BotFaceState) {
  return BUSY.includes(state)
}

/** Pure presentation policy; stale transport events cannot resurrect a run. */
export function updateBotFaceSession(
  previous: BotFaceSession,
  snapshot: BotFaceSessionSnapshot,
  now: number
): BotFaceSession {
  if (snapshot.sessionId !== previous.snapshot.sessionId)
    return createBotFaceSession(snapshot, now)
  const { revision } = snapshot
  const known = previous.snapshot.revision
  const isOrdered = revision !== undefined && known !== undefined
  if (isOrdered && revision < known) return previous
  // Equal revisions advance presentation time, but cannot replace the snapshot.
  const accepted =
    isOrdered && revision === known ? previous.snapshot : snapshot
  const changedRun = accepted.runId !== previous.snapshot.runId
  let target = getBotFaceState(accepted)
  if (target === "happy" && previous.acknowledgedRun === accepted.runId) {
    target =
      previous.state === "happy" &&
      previous.deadline !== null &&
      now < previous.deadline
        ? "happy"
        : "idle"
  }
  const session = { ...previous, snapshot: accepted }
  if (target === previous.state && !changedRun) {
    return {
      ...session,
      pending: null,
      deadline: target === "happy" ? previous.deadline : null,
    }
  }
  if (
    !changedRun &&
    isBusy(previous.state) &&
    ((target === "idle" && accepted.lifecycle === "running") || isBusy(target))
  ) {
    const deadline = previous.deadline ?? now + ACTIVITY_HOLD
    if (now < deadline) return { ...session, pending: target, deadline }
  }
  return {
    ...session,
    state: target,
    pending: null,
    deadline: target === "happy" ? now + COMPLETION_HOLD : null,
    acknowledgedRun:
      target === "happy" ? accepted.runId : previous.acknowledgedRun,
  }
}
