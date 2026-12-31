// What a component tells people: a change that landed, one that failed, one
// it refused. Notices wait in line, so two in the same moment both arrive,
// and their Undo or Retry acts once.

type NoticeStatus = "done" | "failed" | "blocked"

type NoticeAction = { label: string; run: () => void }

type Notice<Change = unknown> = {
  id: number
  status: NoticeStatus
  message: string
  /** What it's about; a refusal may have none. */
  change?: Change
  /** Undo a change that landed, or try a failed one again. */
  action?: NoticeAction
  /** What a failed save threw. */
  error?: unknown
}

/** Sees every notice once. Return `false` to show it yourself. */
type NoticeHandler<Item extends Notice = Notice> = {
  from(notice: Item): boolean | void
}["from"]

/** How many wait when nothing shows them. */
const MAX_WAITING = 50

/** Runs once, however often or late it's pressed. */
function runOnce(run: () => void) {
  let hasRun = false
  return () => {
    if (hasRun) return
    hasRun = true
    run()
  }
}

/** The line with one more at its end. */
function addNotice<Item extends Notice>(
  notices: readonly Item[],
  notice: Item
): readonly Item[] {
  return [...notices, notice].slice(-MAX_WAITING)
}

export {
  addNotice,
  runOnce,
  type Notice,
  type NoticeAction,
  type NoticeHandler,
  type NoticeStatus,
}
