// Media Grid's rules, shared by React web and React Native: how many tiles
// show, the shape of a picture on its own, and what a screen reader hears.

import { type AttachmentFile, getAttachmentKind } from "./attachment-model"

/** Four tiles are the most that stay large enough to see. */
const MEDIA_GRID_MAX = 4

/** From a phone held upright to a wide film. Past these a picture is cropped. */
const TALLEST_RATIO = 3 / 4
const WIDEST_RATIO = 16 / 9
/** What a photo is until its size is known. */
const UNKNOWN_RATIO = 4 / 3

/**
 * A tile's file, as a picture unless it says otherwise: many photos have an
 * address with no extension, and here nothing else makes sense.
 */
function getMediaGridFile(file: AttachmentFile): AttachmentFile {
  return file.type || getAttachmentKind(file) !== "file"
    ? file
    : { ...file, type: "image/*" }
}

/** How many tiles show, and how many more the last one stands for. */
function getMediaGridCount(total: number, max = MEDIA_GRID_MAX) {
  const most = Math.min(Math.max(Math.round(max) || 1, 1), MEDIA_GRID_MAX)
  const shown = Math.min(Math.max(total, 0), most)
  return { shown, more: Math.max(total, 0) - shown }
}

/**
 * The width over the height of a picture on its own. It keeps its natural
 * shape, up to a point: a panorama would be a stripe, and a long screenshot
 * would push everything else off the page.
 */
function getMediaGridRatio(size: { width?: number; height?: number }) {
  const { width = 0, height = 0 } = size
  if (!(width > 0 && height > 0)) return UNKNOWN_RATIO
  return Math.min(Math.max(width / height, TALLEST_RATIO), WIDEST_RATIO)
}

/** "Open Sunset on the pier, 2 of 4", and how many wait behind the last. */
function getMediaGridItemLabel({
  label,
  index,
  total,
  more = 0,
}: {
  label: string
  index: number
  total: number
  more?: number
}) {
  if (total <= 1) return `Open ${label}`
  const place = `Open ${label}, ${index + 1} of ${total}`
  return more > 0 ? `${place}, and ${more} more` : place
}

export {
  getMediaGridCount,
  getMediaGridFile,
  getMediaGridItemLabel,
  getMediaGridRatio,
  MEDIA_GRID_MAX,
}
