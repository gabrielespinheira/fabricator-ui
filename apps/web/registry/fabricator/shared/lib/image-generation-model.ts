// Image Generation's rules: the stage names, the queue line, the size badge,
// and how a grid of results lays out, moves by arrow key and sums up.

import { formatAgentDuration, type AgentStatus } from "./agent-status-model"

const IMAGE_GENERATION_STATUSES = [
  "queued",
  "generating",
  "refining",
  "complete",
  "error",
] as const

type ImageGenerationStatus = (typeof IMAGE_GENERATION_STATUSES)[number]

const AGENT_STATUS: Record<ImageGenerationStatus, AgentStatus> = {
  queued: "pending",
  generating: "running",
  refining: "running",
  complete: "success",
  error: "error",
}

/** The agent status an image's stage reads as: both working stages run. */
function toImageAgentStatus(status: ImageGenerationStatus) {
  return AGENT_STATUS[status]
}

/** "1792 × 1024". */
function formatImageSize(width: number, height: number) {
  return `${width} × ${height}`
}

function formatOrdinal(value: number) {
  const lastTwo = value % 100
  if (lastTwo >= 11 && lastTwo <= 13) return `${value}th`
  const last = value % 10
  if (last === 1) return `${value}st`
  if (last === 2) return `${value}nd`
  if (last === 3) return `${value}rd`
  return `${value}th`
}

/** "Next in line", "2nd in line". */
function formatImageQueuePosition(position: number) {
  return position === 1 ? "Next in line" : `${formatOrdinal(position)} in line`
}

const LABELS: Record<Exclude<ImageGenerationStatus, "complete">, string> = {
  queued: "Waiting to generate",
  generating: "Generating",
  refining: "Refining details",
  error: "Couldn't generate this image",
}

/** The status line's words, "Done in 14s" once a finished image says how long it took. */
function getImageGenerationLabel(
  status: ImageGenerationStatus,
  duration?: number
) {
  if (status !== "complete") return LABELS[status]
  return duration === undefined
    ? "Done"
    : `Done in ${formatAgentDuration(duration)}`
}

/** One image spans the grid; two sit side by side; three or four make a 2×2. */
function getImageGridColumns(count: number) {
  return count === 1 ? 1 : 2
}

/** Where an arrow key, Home or End moves focus in a grid of `count` images. */
function moveImageGridIndex(
  index: number,
  key: string,
  count: number,
  direction: "ltr" | "rtl" = "ltr"
) {
  const columns = getImageGridColumns(count)
  const forward = direction === "rtl" ? "ArrowLeft" : "ArrowRight"
  const back = direction === "rtl" ? "ArrowRight" : "ArrowLeft"
  const next =
    key === forward
      ? index + 1
      : key === back
        ? index - 1
        : key === "ArrowDown"
          ? index + columns
          : key === "ArrowUp"
            ? index - columns
            : key === "Home"
              ? 0
              : key === "End"
                ? count - 1
                : index
  return next >= 0 && next < count ? next : index
}

/** Every slot is done or failed: Regenerate can run. */
function isImageGridSettled(statuses: readonly ImageGenerationStatus[]) {
  return statuses.every((status) => status === "complete" || status === "error")
}

function countImages(count: number) {
  return count === 1 ? "1 image" : `${count} images`
}

/** "2 of 4 ready" while slots arrive; "4 images · 18s" once they're in. */
function summarizeImageGrid(
  statuses: readonly ImageGenerationStatus[],
  duration?: number
) {
  const ready = statuses.filter((status) => status === "complete").length
  if (!isImageGridSettled(statuses))
    return `${ready} of ${statuses.length} ready`
  const failed = statuses.length - ready
  const parts = [
    ready > 0 ? countImages(ready) : null,
    failed > 0 ? `${failed} failed` : null,
    failed === 0 && duration !== undefined
      ? formatAgentDuration(duration)
      : null,
  ]
  return parts.filter((part) => part !== null).join(" · ")
}

// The dot field a working image shows: a grid of dots in the foreground,
// with a pulse that travels out from the centre along diamond rings and
// lights the dots it passes. Both platforms draw it from these numbers.

/** How far a dot is from the field's centre, counted in dots along both axes. */
function getImageFieldRing(
  column: number,
  row: number,
  columns: number,
  rows: number
) {
  "worklet"
  return Math.abs(column - (columns - 1) / 2) + Math.abs(row - (rows - 1) / 2)
}

/** How many rings a pulse travels: about a quarter of the shorter side. */
function getImageFieldReach(columns: number, rows: number) {
  return Math.max(3, Math.round(Math.min(columns, rows) * 0.25))
}

/**
 * How lit a ring is, 0 to 1, `phase` of the way through a pulse. The front
 * leaves the centre quickly and slows as it spreads, lighting a band of
 * rings, and the whole pulse fades in and out so one loop meets the next.
 */
function getImageFieldGlow(ring: number, reach: number, phase: number) {
  "worklet"
  const travel = 1 - (1 - phase) ** 3
  const front = 1 + travel * (reach - 1)
  const band = Math.max(1.5, reach * 0.18)
  const envelope = Math.sin(Math.PI * phase)
  return Math.exp(-(((ring - front) / band) ** 2)) * envelope
}

/**
 * How lit a ring is with two pulses half a loop apart: one rises from the
 * centre as the last fades at the edge, so a ring always shows.
 */
function getImageFieldLight(ring: number, reach: number, phase: number) {
  "worklet"
  return Math.max(
    getImageFieldGlow(ring, reach, phase),
    getImageFieldGlow(ring, reach, (phase + 0.5) % 1)
  )
}

/**
 * One pulse's length from the reveal timing in milliseconds: a few reveals,
 * so a speed retimes it with everything else.
 */
function getImageFieldPulse(revealMs: number) {
  return Math.round(revealMs * 2.4)
}

/**
 * One pulse's length in milliseconds from `--motion-reveal` as the page
 * writes it (`700ms` or `.7s`) and `--motion-scale`; 0 holds the field still.
 */
function getImageFieldPeriod(reveal: string, scale: string) {
  const match = reveal.trim().match(/^([\d.]+)(ms|s)$/)
  if (!match) return 0
  const milliseconds = Number(match[1]) * (match[2] === "s" ? 1000 : 1)
  const factor = scale.trim() === "" ? 1 : Number(scale)
  return getImageFieldPulse(milliseconds * factor)
}

export {
  formatImageQueuePosition,
  formatImageSize,
  getImageFieldGlow,
  getImageFieldLight,
  getImageFieldPeriod,
  getImageFieldPulse,
  getImageFieldReach,
  getImageFieldRing,
  getImageGenerationLabel,
  getImageGridColumns,
  IMAGE_GENERATION_STATUSES,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
  type ImageGenerationStatus,
}
