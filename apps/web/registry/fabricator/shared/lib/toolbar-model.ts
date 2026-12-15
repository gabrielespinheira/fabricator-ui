// The Toolbar's rules, shared by the web bases and React Native: where its
// separators run, which axis its toggle group's highlight travels, how a
// press changes a toggle group's value, which arrow keys a text field in
// it keeps, and when it scrolls.

type ToolbarOrientation = "horizontal" | "vertical"

/** A separator runs across the toolbar, between its groups. */
function getToolbarSeparatorOrientation(
  orientation: ToolbarOrientation
): ToolbarOrientation {
  return orientation === "horizontal" ? "vertical" : "horizontal"
}

/** The axis a toolbar's items sit along. */
function getToolbarAxis(orientation: ToolbarOrientation) {
  return orientation === "vertical" ? "y" : "x"
}

/** A toggle group's value after one of its items is pressed or released. */
function getToolbarToggleValue({
  value,
  item,
  pressed,
  multiple,
}: {
  value: string[]
  item: string
  pressed: boolean
  multiple: boolean
}): string[] {
  if (!pressed) return value.filter((entry) => entry !== item)
  if (!multiple) return [item]
  return value.includes(item) ? value : [...value, item]
}

/**
 * Whether a text field in the toolbar keeps an arrow key for its caret.
 * Along a horizontal toolbar, Left and Right move the caret until it reaches
 * the field's start or end, then the toolbar's focus moves on.
 */
function isToolbarFieldKey({
  key,
  orientation,
  selectionStart,
  selectionEnd,
  length,
}: {
  key: string
  orientation: ToolbarOrientation
  selectionStart: number
  selectionEnd: number
  length: number
}) {
  if (orientation !== "horizontal") return false
  if (selectionStart !== selectionEnd) {
    return key === "ArrowLeft" || key === "ArrowRight"
  }
  if (key === "ArrowLeft") return selectionStart > 0
  if (key === "ArrowRight") return selectionEnd < length
  return false
}

/**
 * Whether the toolbar's items run past it along its axis, so it scrolls.
 * Half a pixel of rounding between the two measures doesn't count.
 */
function isToolbarScrollable({
  content,
  viewport,
}: {
  content: number
  viewport: number
}) {
  return content - viewport > 0.5
}

/**
 * How much content is past each edge of a scrolling toolbar, for its edge
 * fades. An overscroll bounce counts as the edge it passed.
 */
function getToolbarEdgeDistances({
  offset,
  content,
  viewport,
}: {
  offset: number
  content: number
  viewport: number
}) {
  "worklet"
  const range = Math.max(0, content - viewport)
  const fromStart = Math.min(range, Math.max(0, offset))
  return { fromStart, toEnd: range - fromStart }
}

export {
  getToolbarAxis,
  getToolbarEdgeDistances,
  getToolbarSeparatorOrientation,
  getToolbarToggleValue,
  isToolbarFieldKey,
  isToolbarScrollable,
  type ToolbarOrientation,
}
