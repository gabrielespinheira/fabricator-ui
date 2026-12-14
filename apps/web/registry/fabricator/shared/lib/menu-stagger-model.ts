// The order a menu's rows come in as it opens: one top-to-bottom sequence
// across groups, labels and rules, which the website and React Native share.
//
// Rows (items, labels, submenu triggers) take the next place. A rule takes
// the place of the row after it, so it never shows before the group it opens
// and never stretches the sequence. A control inside a row (the radio buttons
// of a theme row) comes in with that row and takes no place. Each place is one stagger step, until the
// whole sequence would run past MENU_STAGGER_SPREAD steps; past that the steps
// shrink, so a long menu fills in as quickly as a short one and its last row
// still comes in last.

export type StaggerKind = "row" | "rule" | "inner"

/** The longest a menu's sequence runs, in stagger steps. */
export const MENU_STAGGER_SPREAD = 4

export function getStaggerOrder(kinds: readonly StaggerKind[]) {
  const count = kinds.filter((kind) => kind === "row").length
  const last = Math.max(count - 1, 0)
  let next = 0
  const indices = kinds.map((kind) => {
    if (kind === "rule") return Math.min(next, last)
    if (kind === "inner") return Math.max(next - 1, 0)
    return next++
  })
  return { indices, count }
}

/** Milliseconds before the row at `index` of `count` starts, for a step. */
export function getStaggerDelay(index: number, count: number, step: number) {
  const fitted = (step * MENU_STAGGER_SPREAD) / Math.max(count - 1, 1)
  return index * Math.min(step, fitted)
}
