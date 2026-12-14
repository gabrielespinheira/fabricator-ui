// Bottom Nav's rules, shared by React web and React Native: badges, the
// bar's modes, when a scroll minimizes it, what folds away when it runs out
// of room, and which clusters are leaving. No DOM and no React Native: both
// platforms draw from these. Which tabs a phone shows lives with the rest of
// the navigation, in app-shell-model.

// MARK: Badge

/** `true` is a dot, a number a count, a string shows as it is. */
export type BottomNavBadge = boolean | number | string

export type BottomNavBadgeView =
  | { kind: "dot" }
  | { kind: "count"; text: string }

/** Counts past this read as "99+". */
const MAX_COUNT = 99

/**
 * The badge a tab draws: a dot for `true`, a whole count capped at 99+, or a
 * short string. Nothing to show (no badge, `false`, zero, a negative or
 * missing count, an empty string) is `undefined`.
 */
export function getBottomNavBadge(
  badge: BottomNavBadge | undefined
): BottomNavBadgeView | undefined {
  if (badge === true) return { kind: "dot" }
  if (typeof badge === "number") {
    const count = Math.floor(badge)
    if (!Number.isFinite(count) || count <= 0) return undefined
    return {
      kind: "count",
      text: count > MAX_COUNT ? `${MAX_COUNT}+` : String(count),
    }
  }
  if (typeof badge === "string" && badge !== "") {
    return { kind: "count", text: badge }
  }
  return undefined
}

// MARK: Modes

/**
 * `expanded`: the scene as declared. `minimized`: the tabs fold into the
 * current one while the page scrolls. `search`: the field takes the row.
 */
export type BottomNavMode = "expanded" | "minimized" | "search"

export type BottomNavModeEvent =
  | { type: "minimize" }
  | { type: "expand" }
  | { type: "open-search" }
  | { type: "close-search" }
  | { type: "navigate"; startsInSearch?: boolean }

export function stepBottomNavMode(
  mode: BottomNavMode,
  event: BottomNavModeEvent
): BottomNavMode {
  switch (event.type) {
    case "minimize":
      return mode === "expanded" ? "minimized" : mode
    case "expand":
      // A scroll never closes search: only the person does.
      return mode === "minimized" ? "expanded" : mode
    case "open-search":
      return "search"
    case "close-search":
      return mode === "search" ? "expanded" : mode
    case "navigate":
      return event.startsInSearch ? "search" : "expanded"
  }
}

/**
 * Whether the bar shows. Something else holding the bottom of the screen (an
 * Editor's formatting bar) wins; the keyboard hides the bar unless the bar is
 * what's being typed in.
 */
export function getBottomNavPresence({
  isClaimed,
  isEmpty,
  isKeyboardOpen,
  mode,
}: {
  isClaimed: boolean
  isEmpty: boolean
  isKeyboardOpen: boolean
  mode: BottomNavMode
}): "shown" | "claimed" | "hidden" {
  if (isClaimed) return "claimed"
  if (isEmpty) return "hidden"
  if (isKeyboardOpen && mode !== "search") return "hidden"
  return "shown"
}

// MARK: Minimize on scroll

export type BottomNavScrollTracker = {
  offset: number
  /** Where the scroll last turned around. */
  anchor: number
  direction: -1 | 0 | 1
}

export const BOTTOM_NAV_SCROLL_START: BottomNavScrollTracker = {
  offset: 0,
  anchor: 0,
  direction: 0,
}

/** A page needs this many thresholds of scroll before the bar ever folds. */
const MIN_SCROLLABLE_THRESHOLDS = 4
/** Scrolling back up expands sooner than scrolling down minimizes. */
const EXPAND_SHARE = 0.75

/**
 * Follows the page's scroll and says when the bar should minimize (a scroll
 * down past `threshold` from where it turned) or expand (a shorter scroll back
 * up, or the top). Rubber-band overscroll at the bottom is ignored, and a page
 * too short to need the room never minimizes.
 */
export function trackBottomNavScroll(
  tracker: BottomNavScrollTracker,
  {
    offset,
    contentHeight,
    viewportHeight,
    threshold,
  }: {
    offset: number
    contentHeight: number
    viewportHeight: number
    threshold: number
  }
): { tracker: BottomNavScrollTracker; intent: "minimize" | "expand" | null } {
  const maxOffset = contentHeight - viewportHeight
  if (offset <= 0) {
    return { tracker: BOTTOM_NAV_SCROLL_START, intent: "expand" }
  }
  if (maxOffset < threshold * MIN_SCROLLABLE_THRESHOLDS) {
    return { tracker: { ...tracker, offset }, intent: null }
  }
  if (offset > maxOffset) return { tracker, intent: null }
  const delta = offset - tracker.offset
  if (delta === 0) return { tracker, intent: null }
  const direction = delta > 0 ? 1 : -1
  const anchor =
    direction === tracker.direction ? tracker.anchor : tracker.offset
  const next = { offset, anchor, direction } as const
  const distance = offset - anchor
  if (direction === 1 && distance > threshold) {
    return { tracker: next, intent: "minimize" }
  }
  if (direction === -1 && -distance > threshold * EXPAND_SHARE) {
    return { tracker: next, intent: "expand" }
  }
  return { tracker: next, intent: null }
}

// MARK: Fit

export type BottomNavFit = {
  /** Actions past the second, folded into one menu. */
  foldedActions: number
  /** Search moves into More. */
  isSearchFolded: boolean
  /** The tabs show only the current one. */
  areTabsCollapsed: boolean
}

/** Folding fewer than this many actions into a menu saves no room. */
const MIN_ACTIONS_TO_FOLD = 4
const KEPT_ACTIONS = 2

/**
 * What folds away when the bar's clusters don't fit `width`, in order: the
 * actions past the second into a menu, then search into More, then the tabs
 * into the current one. Tab names squeeze before any of these, in the
 * component. Sizes are the item's (a 44pt target), the gap between clusters,
 * a capsule's padding and the gap inside one.
 */
export function getBottomNavFit({
  width,
  item,
  gap,
  padding,
  innerGap,
  tabCount,
  actionCount,
  hasSearch,
}: {
  width: number
  item: number
  gap: number
  padding: number
  innerGap: number
  tabCount: number
  actionCount: number
  hasSearch: boolean
}): BottomNavFit {
  const capsule = (count: number) =>
    count > 0 ? count * item + (count - 1) * innerGap + 2 * padding : 0
  const measure = (fit: BottomNavFit) => {
    const actions = fit.foldedActions > 0 ? KEPT_ACTIONS + 1 : actionCount
    const widths = [
      capsule(fit.areTabsCollapsed ? Math.min(tabCount, 1) : tabCount),
      capsule(actions),
      hasSearch && !fit.isSearchFolded ? capsule(1) : 0,
    ].filter((value) => value > 0)
    return (
      widths.reduce((sum, value) => sum + value, 0) +
      Math.max(widths.length - 1, 0) * gap
    )
  }
  const steps: BottomNavFit[] = [
    { foldedActions: 0, isSearchFolded: false, areTabsCollapsed: false },
  ]
  const folded =
    actionCount >= MIN_ACTIONS_TO_FOLD ? actionCount - KEPT_ACTIONS : 0
  if (folded > 0) {
    steps.push({
      foldedActions: folded,
      isSearchFolded: false,
      areTabsCollapsed: false,
    })
  }
  if (hasSearch) {
    steps.push({
      foldedActions: folded,
      isSearchFolded: true,
      areTabsCollapsed: false,
    })
  }
  if (tabCount > 1) {
    steps.push({
      foldedActions: folded,
      isSearchFolded: hasSearch,
      areTabsCollapsed: true,
    })
  }
  return steps.find((fit) => measure(fit) <= width) ?? steps[steps.length - 1]!
}

// MARK: Presence

export type BottomNavPresenceEntry<T> = {
  key: string
  value: T
  isLeaving: boolean
}

/**
 * The clusters to draw: everything in `next`, in order, and what left since
 * `previous` kept where it was (after the entry it followed) and marked
 * leaving, so it can animate out before it goes. An entry that comes back
 * while leaving is simply present again.
 */
export function mergeBottomNavPresence<T>(
  previous: BottomNavPresenceEntry<T>[],
  next: { key: string; value: T }[]
): BottomNavPresenceEntry<T>[] {
  const nextKeys = new Set(next.map((entry) => entry.key))
  const result: BottomNavPresenceEntry<T>[] = next.map((entry) => ({
    ...entry,
    isLeaving: false,
  }))
  let lastPlaced: string | null = null
  for (const entry of previous) {
    if (nextKeys.has(entry.key)) {
      lastPlaced = entry.key
      continue
    }
    const index =
      lastPlaced === null
        ? 0
        : result.findIndex((placed) => placed.key === lastPlaced) + 1
    result.splice(index, 0, { ...entry, isLeaving: true })
    lastPlaced = entry.key
  }
  return result
}

// MARK: Metrics

/**
 * How far the bar reaches up from the screen's bottom edge: what a page
 * leaves under its content so the end can scroll clear of it.
 */
export function getBottomNavClearance({
  bottom,
  barHeight,
  accessoryHeight = 0,
  gap = 0,
}: {
  bottom: number
  barHeight: number
  accessoryHeight?: number
  gap?: number
}) {
  return bottom + barHeight + (accessoryHeight > 0 ? accessoryHeight + gap : 0)
}
