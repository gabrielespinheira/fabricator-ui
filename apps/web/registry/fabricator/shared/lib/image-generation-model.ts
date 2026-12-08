// Image Generation's rules: the stage names, the queue line, the size badge,
// and how a grid of results lays out, moves by arrow key and sums up.

import { formatAgentDuration, type AgentStatus } from "./agent-status"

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

export {
  formatImageQueuePosition,
  formatImageSize,
  getImageGenerationLabel,
  getImageGridColumns,
  IMAGE_GENERATION_STATUSES,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
  type ImageGenerationStatus,
}
