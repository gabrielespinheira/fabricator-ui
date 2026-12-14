// Image Generation's rules: the stage names, the queue line, the size badge,
// and how a grid of results lays out, moves by arrow key and sums up.

import { formatAgentDuration, type AgentStatus } from "./agent-status-model"

const IMAGE_GENERATION_STATUSES = [
  "queued",
  "generating",
  "refining",
  "complete",
  "error",
  "cancelled",
] as const

type ImageGenerationStatus = (typeof IMAGE_GENERATION_STATUSES)[number]

const AGENT_STATUS: Record<ImageGenerationStatus, AgentStatus> = {
  queued: "pending",
  generating: "running",
  refining: "running",
  complete: "success",
  error: "error",
  cancelled: "cancelled",
}

/** Waiting in line, generating or refining: the field plays. */
function isImageGenerationWorking(status: ImageGenerationStatus) {
  return status === "queued" || status === "generating" || status === "refining"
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

const IMAGE_EXTENSIONS: Record<string, string> = {
  png: "png",
  jpg: "jpg",
  jpeg: "jpg",
  webp: "webp",
  gif: "gif",
  avif: "avif",
}

/** A download's file name: the prompt as a slug, with the source's extension (png when unknown). */
function getImageFileName(prompt: string | undefined, src: string) {
  const slug = (prompt ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "")
  const fromData = src.match(/^data:image\/([a-z+]+)/i)?.[1]
  const fromPath = src.split(/[?#]/)[0]?.match(/\.([a-z0-9]+)$/i)?.[1]
  const extension =
    IMAGE_EXTENSIONS[(fromData ?? fromPath ?? "").toLowerCase()] ?? "png"
  return `${slug || "generated-image"}.${extension}`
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
  cancelled: "Stopped",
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

/** Every slot is done, failed or stopped: Regenerate can run. */
function isImageGridSettled(statuses: readonly ImageGenerationStatus[]) {
  return statuses.every((status) => !isImageGenerationWorking(status))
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
  const failed = statuses.filter((status) => status === "error").length
  const stopped = statuses.filter((status) => status === "cancelled").length
  const parts = [
    ready > 0 ? countImages(ready) : null,
    failed > 0 ? `${failed} failed` : null,
    stopped > 0 ? `${stopped} stopped` : null,
    ready === statuses.length && duration !== undefined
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

// The web field: the same dots, lit by a slow drifting light, developed
// above a front that follows the progress, and bent by the pointer, which
// swells and pushes away the dots under it. A finished image opens out of
// the field in a soft circle from where the pointer last was.

/** How strongly the pointer holds a dot `distance` away, 1 under it to 0 at `reach`. */
function getImageFieldLens(distance: number, reach: number) {
  if (!(reach > 0) || distance >= reach) return 0
  const t = 1 - distance / reach
  return t * t * (3 - 2 * t)
}

/**
 * The drifting light, 0 to 1, at a point (in px) and a time (in loops): two
 * slow waves, one bent by the other, so bands of light wander across the
 * field without repeating in an obvious way.
 */
function getImageFieldFlow(x: number, y: number, time: number) {
  const angle = time * Math.PI * 2
  const warp = Math.sin(y * 0.021 + angle * 0.5) * 1.6
  const wave =
    Math.sin(x * 0.017 + y * 0.009 + warp - angle) * 0.6 +
    Math.sin(x * -0.011 + y * 0.019 + angle * 0.75) * 0.4
  return Math.min(1, Math.max(0, wave * 0.5 + 0.5))
}

/**
 * Where a row sits against the progress front: `developed` is 1 for rows
 * the front has passed, and `edge` lights the band the front is on. Both
 * are 0 without progress.
 */
function getImageFieldFront(
  y: number,
  height: number,
  progress: number | undefined,
  gap: number
) {
  if (progress === undefined) return { developed: 0, edge: 0 }
  const front = Math.min(1, Math.max(0, progress)) * height
  const band = Math.max(gap * 2.5, 1)
  return {
    developed:
      y < front - band
        ? 1
        : y > front + band
          ? 0
          : 0.5 - (y - front) / (band * 2),
    edge: Math.exp(-(((y - front) / band) ** 2)),
  }
}

type ImageFieldPointer = { x: number; y: number; presence: number }

/**
 * One dot of the field, where it draws, how big and how lit. `time` is in
 * loops of the drifting light; `strength` quiets the whole field (queued,
 * over a preview). `isStill` keeps dots in place, for Reduce Motion: the
 * pointer then only lights them.
 */
function getImageFieldDot({
  x,
  y,
  time,
  strength,
  pointer,
  reach,
  gap,
  height,
  progress,
  isStill = false,
}: {
  x: number
  y: number
  time: number
  strength: number
  pointer: ImageFieldPointer | null
  reach: number
  gap: number
  height: number
  progress?: number
  isStill?: boolean
}) {
  const flow = getImageFieldFlow(x, y, time) ** 2
  const front = getImageFieldFront(y, height, progress, gap)
  let alpha =
    0.12 + (flow * 0.4 + front.developed * 0.06 + front.edge * 0.24) * strength
  let radius = 0.75 + (flow * 0.4 + front.edge * 0.3) * strength
  let drawX = x
  let drawY = y
  if (pointer && pointer.presence > 0) {
    const dx = x - pointer.x
    const dy = y - pointer.y
    const distance = Math.hypot(dx, dy)
    const lens = getImageFieldLens(distance, reach) * pointer.presence
    if (lens > 0) {
      alpha += lens * 0.45 * Math.max(strength, 0.6)
      radius += lens * 0.85
      if (!isStill && distance > 0) {
        const push = lens * gap * 0.9
        drawX += (dx / distance) * push
        drawY += (dy / distance) * push
      }
    }
  }
  return { x: drawX, y: drawY, radius, alpha: Math.min(1, alpha) }
}

/** How far a reveal starting at a point must open to clear the farthest corner, past a soft edge. */
function getImageFieldRevealRadius(
  x: number,
  y: number,
  width: number,
  height: number,
  feather: number
) {
  return (
    Math.max(
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y)
    ) + feather
  )
}

export {
  formatImageQueuePosition,
  formatImageSize,
  getImageFileName,
  getImageFieldDot,
  getImageFieldFlow,
  getImageFieldFront,
  getImageFieldGlow,
  getImageFieldLens,
  getImageFieldLight,
  getImageFieldPeriod,
  getImageFieldPulse,
  getImageFieldReach,
  getImageFieldRevealRadius,
  getImageFieldRing,
  getImageGenerationLabel,
  getImageGridColumns,
  IMAGE_GENERATION_STATUSES,
  isImageGenerationWorking,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
  type ImageFieldPointer,
  type ImageGenerationStatus,
}
