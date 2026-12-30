import type { ReactNode } from "react"

type RecordViewMode = "side" | "center" | "page"
type RecordViewStatus = "ready" | "loading" | "missing" | "error"

/** The modes in order, with their English names. The view reads its `labels`. */
const recordViewModes: readonly { id: RecordViewMode; label: string }[] = [
  { id: "side", label: "Side panel" },
  { id: "center", label: "Center peek" },
  { id: "page", label: "Full page" },
]

type RecordViewProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: RecordViewMode
  onModeChange?: (mode: RecordViewMode) => void
  /**
   * The record's id. With one, a title someone is typing, or one that failed
   * to save, stays through a refresh of the record and comes back with it.
   */
  recordId?: string
  title: string
  /**
   * Makes the title editable in place. Return the save's promise and the title
   * says while it saves, and keeps what was typed when it fails.
   */
  onTitleChange?: (title: string) => unknown
  /** In the field while the record has no title. */
  titlePlaceholder?: string
  titleMaxLength?: number
  description?: string
  /** Where the record lives, at the start of the header: a project, its key. */
  context?: ReactNode
  state?: RecordViewStatus
  isReadOnly?: boolean
  onRetry?: () => void
  /** Copies the record's address. Its promise holds back "Link copied". */
  onCopyLink?: () => unknown
  /** More at the end of the header, before Close. */
  actions?: ReactNode
  /** A picture across the top: a RecordViewCover, or your own. */
  cover?: ReactNode
  /**
   * The record's properties: under the title, and beside the content where
   * there is room for two columns.
   */
  aside?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  /** In place of the skeleton while the record loads. */
  loading?: ReactNode
  /** In place of our message when the record isn't there. */
  missing?: ReactNode
  /** In place of our message when the record didn't load. */
  error?: ReactNode
  /** How large the center mode is. `wide` has room for the `aside` beside. */
  centerSize?: "default" | "wide"
  className?: string
}

// MARK: The side panel's width

/** In pixels. The panel also never gets wider than its window. */
const RECORD_VIEW_WIDTH = {
  default: 448,
  min: 320,
  max: 960,
  step: 16,
  bigStep: 64,
  /** What's left of the window around the widest panel. */
  gap: 24,
} as const

type RecordViewWidthLimits = { min: number; max: number }

/** The limits an app asked for, inside the window. */
function getRecordViewWidthLimits(
  windowWidth: number,
  {
    min = RECORD_VIEW_WIDTH.min,
    max = RECORD_VIEW_WIDTH.max,
  }: Partial<RecordViewWidthLimits> = {}
): RecordViewWidthLimits {
  const room = Math.max(0, windowWidth - RECORD_VIEW_WIDTH.gap)
  const widest = Math.min(max, room)
  return { min: Math.min(min, widest), max: widest }
}

function clampRecordViewWidth(
  width: number,
  { min, max }: RecordViewWidthLimits
) {
  return Math.round(Math.min(max, Math.max(min, width)))
}

/**
 * The width a key asks for, or null for a key that isn't the divider's. It's
 * the panel's inner edge that moves, so the arrow away from the window's own
 * edge makes it wider.
 */
function stepRecordViewWidth(
  width: number,
  key: string,
  limits: RecordViewWidthLimits,
  { isBig = false, isRtl = false }: { isBig?: boolean; isRtl?: boolean } = {}
): number | null {
  const step = isBig ? RECORD_VIEW_WIDTH.bigStep : RECORD_VIEW_WIDTH.step
  const wider = isRtl ? "ArrowRight" : "ArrowLeft"
  const narrower = isRtl ? "ArrowLeft" : "ArrowRight"
  if (key === wider) return clampRecordViewWidth(width + step, limits)
  if (key === narrower) return clampRecordViewWidth(width - step, limits)
  if (key === "Home") return limits.min
  if (key === "End") return limits.max
  return null
}

// MARK: A title being edited

type RecordViewTitleStatus = "editing" | "saving" | "saved" | "failed"

/** What someone typed, until the record has it. */
type RecordViewTitleDraft = {
  text: string
  /** The record's title when it was typed. */
  base: string
  status: RecordViewTitleStatus
}

/**
 * Whether a draft still says more than the record. A saved one waits for the
 * record to catch up. The others stay for as long as it's the same record: by
 * its id or, without one, while the title is the one it started from or the
 * one that was typed, as an app that shows a change before it's saved has it.
 */
function isTitleDraftKept(
  draft: RecordViewTitleDraft,
  title: string,
  hasId: boolean
) {
  if (draft.status === "saved")
    return title === draft.base && title !== draft.text
  return hasId || title === draft.base || title === draft.text
}

export {
  clampRecordViewWidth,
  getRecordViewWidthLimits,
  isTitleDraftKept,
  RECORD_VIEW_WIDTH,
  recordViewModes,
  stepRecordViewWidth,
  type RecordViewMode,
  type RecordViewProps,
  type RecordViewStatus,
  type RecordViewTitleDraft,
  type RecordViewTitleStatus,
  type RecordViewWidthLimits,
}
