// The words of a Media Grid, all of them for screen readers. An app changes any
// of them for everything below its root,
// `translate(MEDIA_GRID_LABELS, { group: "Fotos e vídeos" })`, or on one grid
// with `labels`.

type MediaGridLabels = {
  /** Names a grid of several. */
  group: string
  /**
   * The button over a tile: what it shows, its place from 1, and how many more
   * wait behind the last one.
   */
  open(name: string, place: { at: number; total: number; more: number }): string
  uploading(name: string): string
  processing(name: string): string
  remove(name: string): string
}

const MEDIA_GRID_LABELS: MediaGridLabels = {
  group: "Photos and videos",
  open: (name, { at, total, more }) => {
    if (total <= 1) return `Open ${name}`
    const place = `Open ${name}, ${at} of ${total}`
    return more > 0 ? `${place}, and ${more} more` : place
  },
  uploading: (name) => `Uploading ${name}`,
  processing: (name) => `Processing ${name}`,
  remove: (name) => `Remove ${name}`,
}

export { MEDIA_GRID_LABELS, type MediaGridLabels }
