// The website's container query on the transcript: from 36rem wide, a bubble
// leaves 128px beside it and stops at 480px. The column is 48rem at most.
const WIDE_TRANSCRIPT = 576
const COLUMN_WIDTH = 768
const BUBBLE_ROOM = 128
const BUBBLE_WIDTH = 480

/**
 * The widest a bubble gets in a transcript this wide, with this gutter on
 * each side of the column. Undefined below 36rem: the bubble's own cap holds.
 */
export function getBubbleMaxWidth(transcriptWidth: number, gutter: number) {
  if (transcriptWidth < WIDE_TRANSCRIPT) return undefined
  const content = Math.min(transcriptWidth, COLUMN_WIDTH) - gutter * 2
  return Math.min(content - BUBBLE_ROOM, BUBBLE_WIDTH)
}
