// A container that scrolls sideways (a wide table) must be reachable from
// the keyboard so its hidden part can be scrolled into view (WCAG 2.1.1).
// While its content overflows it becomes a focusable region named after the
// content's caption or label; content that fits adds no Tab stop. A grid
// scrolls as focus moves between its cells, so it gets no extra stop.

type ScrollRegionState = {
  isOverflowing: boolean
  isGrid: boolean
  captionId?: string
  labelledBy?: string
  label?: string
}

type ScrollRegionProps = {
  tabIndex?: 0
  role?: "region"
  "aria-labelledby"?: string
  "aria-label"?: string
}

function getRegionName({
  captionId,
  labelledBy,
  label,
}: ScrollRegionState): ScrollRegionProps {
  if (captionId) return { "aria-labelledby": captionId }
  if (labelledBy) return { "aria-labelledby": labelledBy }
  if (label) return { "aria-label": label }
  return {}
}

/** The container's focus and landmark props for its current overflow. */
function getScrollRegionProps(state: ScrollRegionState): ScrollRegionProps {
  if (!state.isOverflowing) return {}
  const name = getRegionName(state)
  // A region needs a name; an unnamed one stays a plain focusable scroller.
  const role = Object.keys(name).length > 0 ? { role: "region" as const } : {}
  const focus = state.isGrid ? {} : { tabIndex: 0 as const }
  return { ...focus, ...role, ...name }
}

/** Whether two prop sets would render the same attributes. */
function isSameScrollRegion(a: ScrollRegionProps, b: ScrollRegionProps) {
  return (
    a.tabIndex === b.tabIndex &&
    a.role === b.role &&
    a["aria-labelledby"] === b["aria-labelledby"] &&
    a["aria-label"] === b["aria-label"]
  )
}

export { getScrollRegionProps, isSameScrollRegion }
export type { ScrollRegionProps, ScrollRegionState }
