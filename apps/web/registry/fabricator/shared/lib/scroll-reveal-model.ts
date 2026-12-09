type RevealItem = { start: number; size: number }
type RevealViewport = { scroll: number; size: number }

/**
 * The scroll offset that brings an item fully into a scroller along one
 * axis, or null when it already is. Setting the scroller's offset, not
 * calling scrollIntoView, keeps the page itself from moving.
 */
function getRevealScroll(item: RevealItem, viewport: RevealViewport) {
  const end = item.start + item.size
  if (item.start < viewport.scroll) return item.start
  if (end <= viewport.scroll + viewport.size) return null
  if (item.size > viewport.size) return item.start
  return end - viewport.size
}

export { getRevealScroll }
export type { RevealItem, RevealViewport }
