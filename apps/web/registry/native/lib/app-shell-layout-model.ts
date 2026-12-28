// What the App Shell's native parts work out on top of lib/app-shell-model, which
// holds every decision about layout: this is where those decisions land in a
// window with safe areas, and the panel state rule the website keeps in its
// component. No React Native imports, so it stays testable anywhere.

import {
  APP_SHELL_CONTENT_WIDTHS,
  type AppShellContentSize,
  type PanelPlacement,
  type PanelState,
  type ShellLayoutState,
} from "@/registry/fabricator/shared/lib/app-shell-model"

export const FALLBACK_PANEL: PanelState = {
  open: false,
  view: null,
  width: 320,
}

/**
 * A change to a panel. A panel that floats over the page (an overlay, a drawer,
 * the whole screen) starts closed and its open state is temporary, so it never
 * overwrites the docked preference. The chosen view is still saved.
 */
export function applyPanelUpdate({
  id,
  update,
  layout,
  floatingOpen,
  isFloating,
  defaults,
}: {
  id: string
  update: (panel: PanelState) => PanelState
  layout: ShellLayoutState
  floatingOpen: Record<string, boolean>
  isFloating: boolean
  defaults?: PanelState
}): {
  layout?: ShellLayoutState
  floatingOpen?: Record<string, boolean>
} {
  const saved = layout.panels[id] ?? defaults ?? FALLBACK_PANEL
  if (!isFloating) {
    return {
      layout: { ...layout, panels: { ...layout.panels, [id]: update(saved) } },
    }
  }
  const next = update({ ...saved, open: floatingOpen[id] ?? false })
  return {
    floatingOpen: { ...floatingOpen, [id]: next.open },
    ...(next.view === saved.view
      ? {}
      : {
          layout: {
            ...layout,
            panels: { ...layout.panels, [id]: { ...saved, view: next.view } },
          },
        }),
  }
}

/** The room the other open panels take beside the main column. */
export function getOtherPanelsWidth(
  panels: Record<string, PanelState>,
  id: string
) {
  return Object.entries(panels)
    .filter(([otherId, other]) => otherId !== id && other.open)
    .reduce((total, [, other]) => total + other.width, 0)
}

/**
 * `auto` keeps the toggle in the header wherever it does something. The website's
 * sidebar hides it until the pointer finds the sidebar; a finger has nothing to find.
 */
export function shouldShowHeaderTrigger({
  trigger,
  isMobile,
  canCollapse,
}: {
  trigger: "auto" | "always" | "never"
  isMobile: boolean
  /** A sidebar that never collapses has nothing to toggle on a tablet. */
  canCollapse: boolean
}) {
  // On phones the toggle is the sidebar's way in, bottom bar or not.
  if (trigger === "auto") return isMobile || canCollapse
  return trigger === "always"
}

/**
 * Where the phone's bottom bar sits: its capsules `edge` above the screen's
 * bottom (partly in the home indicator's space, as Apple's). `clearance` is
 * what a page leaves below its content so its end can scroll out from under
 * the bar: none until the bar has been measured.
 */
export function getBottomBarFrame({
  insetBottom,
  edge,
  barHeight,
}: {
  insetBottom: number
  edge: number
  /** The bar as laid out, its padding included. */
  barHeight: number
}) {
  const bottom = Math.max(insetBottom - edge, edge)
  return {
    bottom,
    clearance: barHeight > 0 ? bottom + barHeight : 0,
  }
}

/** The page's scroller moves behind the phone's header, its content clear of it. */
export function getContentViewport({ headerHeight }: { headerHeight: number }) {
  return {
    marginTop: headerHeight > 0 ? -headerHeight : 0,
    topInset: headerHeight,
  }
}

/** The home indicator, unless something below the page already clears it. */
export function getContentBottomInset({
  hasBottomNav,
  hasStatusBar,
  isCard,
  insetBottom,
}: {
  hasBottomNav: boolean
  hasStatusBar: boolean
  isCard: boolean
  insetBottom: number
}) {
  return hasBottomNav || hasStatusBar || isCard ? 0 : insetBottom
}

/**
 * The page's column. With a size it's centred at that width, with the page's
 * padding; without one, the page has the column's full width, for tables, boards
 * and editors.
 */
export function getContentColumn({
  size,
  isPhone,
  phoneGutter,
  gutter,
  bottomInset,
  topInset = 0,
}: {
  size: AppShellContentSize | undefined
  isPhone: boolean
  phoneGutter: number
  gutter: number
  /** The home indicator, or how far a bar over the page reaches up. */
  bottomInset: number
  /** How far a header the page scrolls under reaches down. */
  topInset?: number
}) {
  if (!size) {
    return {
      ...(topInset > 0 ? { paddingTop: topInset } : {}),
      paddingBottom: bottomInset,
    }
  }
  const padding = isPhone ? phoneGutter : gutter
  return {
    width: "100%" as const,
    maxWidth: APP_SHELL_CONTENT_WIDTHS[size] + 2 * padding,
    alignSelf: "center" as const,
    paddingHorizontal: padding,
    paddingTop: padding + topInset,
    paddingBottom: padding + bottomInset,
  }
}

/**
 * How far a column without a card drops its top row, to share a centre with the
 * sidebar's first row. A card's own gutter already puts it there.
 */
export function getShellRowOffset({
  variant,
  isPhone,
  rowInset,
}: {
  variant: "sidebar" | "floating" | "inset"
  isPhone: boolean
  /** How far a sidebar's rows, and a floating sidebar's card, sit from their edges. */
  rowInset: number
}) {
  if (isPhone || variant === "inset") return 0
  return variant === "floating" ? 2 * rowInset : rowInset
}

/** A docked panel's place in the window: as the main column's, on its edge. */
export function getPanelFrame({
  isCard,
  statusBarHeight,
  insetTop,
  insetBottom,
  gutter,
  rowOffset = 0,
}: {
  isCard: boolean
  statusBarHeight: number
  insetTop: number
  insetBottom: number
  gutter: number
  rowOffset?: number
}) {
  if (!isCard) {
    return {
      paddingTop: insetTop + rowOffset,
      marginTop: 0,
      marginBottom: statusBarHeight,
    }
  }
  return {
    paddingTop: 0,
    marginTop: insetTop + gutter,
    marginBottom: statusBarHeight > 0 ? statusBarHeight : insetBottom + gutter,
  }
}

/**
 * An expanded panel's width: the main column's room and its own. The sidebar
 * and any other docked panel keep theirs, and the cards keep their gutters.
 */
export function getExpandedPanelWidth({
  shellWidth,
  sidebarWidth,
  otherPanelsWidth,
  gutter,
  isCard,
}: {
  /** The shell's width between its safe areas. */
  shellWidth: number
  sidebarWidth: number
  otherPanelsWidth: number
  gutter: number
  isCard: boolean
}) {
  // Beside a sidebar the card starts at the sidebar's edge, else a gutter in.
  const gutters = isCard ? gutter * (sidebarWidth > 0 ? 1 : 2) : 0
  return Math.max(0, shellWidth - sidebarWidth - otherPanelsWidth - gutters)
}

/**
 * The status bar's band: its row, plus half the home indicator's space. The indicator
 * sits at the window's middle and the bar's text at its ends, so they don't meet, and
 * a full inset would strand the text at the top of an empty band. The text is centred
 * in what's left.
 */
export function getStatusBarHeight({
  hasStatusBar,
  row,
  insetBottom,
}: {
  hasStatusBar: boolean
  row: number
  insetBottom: number
}) {
  return hasStatusBar ? row + insetBottom / 2 : 0
}

/**
 * Where the status bar's content starts and ends. The bar runs from the sidebar to the
 * window, and each side keeps the same place in every sidebar style: inside a card's
 * edge by `rowInset`, or where that edge would be without a card, which also clears
 * the window's corner and its resize handle.
 */
export function getStatusBarPadding({
  hasSidebarBeside,
  gutter,
  rowInset,
}: {
  hasSidebarBeside: boolean
  gutter: number
  rowInset: number
}) {
  return {
    paddingLeft: hasSidebarBeside ? rowInset : gutter + rowInset,
    paddingRight: gutter + rowInset,
  }
}

/**
 * A docked right panel's toggle keeps its spot, open or closed: the top corner of
 * the card, centred in the row of whichever header is under it.
 */
export function getPinnedTriggerPosition({
  insetTop,
  insetRight,
  gutter,
  rowHeight,
  buttonSize,
  rowPadding,
  rowOffset = 0,
}: {
  insetTop: number
  insetRight: number
  gutter: number
  rowHeight: number
  buttonSize: number
  rowPadding: number
  rowOffset?: number
}) {
  return {
    top: insetTop + gutter + rowOffset + (rowHeight - buttonSize) / 2,
    right: insetRight + gutter + rowPadding,
  }
}

/**
 * The room a pinned toggle's slot takes in the main header. Closed, the toggle sits
 * there. Open, it's over the panel, so the slot only lines the header's last action
 * up with the page's right edge.
 */
export function getPinnedAnchorWidth({
  isOpen,
  buttonSize,
  pageGutter,
  rowPadding,
  gap,
}: {
  isOpen: boolean
  buttonSize: number
  pageGutter: number
  rowPadding: number
  gap: number
}) {
  if (!isOpen) return buttonSize
  return Math.max(0, pageGutter - rowPadding - gap)
}

/**
 * Whether a panel draws its close button. Beside a pinned toggle, which closes
 * a docked panel from the same spot, it steps aside.
 */
export function hasPanelClose({
  placement,
  pinnedTriggers,
}: {
  placement: PanelPlacement
  pinnedTriggers: number
}) {
  return placement !== "inline" || pinnedTriggers === 0
}

/** What a docked panel's header leaves for the toggle pinned over its end. */
export function getPanelHeaderEnd({
  rowPadding,
  buttonSize,
  gap,
}: {
  rowPadding: number
  buttonSize: number
  gap: number
}) {
  return rowPadding + buttonSize + gap
}

/** Whether the page's heading has left the top of its scroller. */
/**
 * What a phone's breadcrumb has room for: the nearest parent, with the ancestors
 * above it folded into a menu, then the current page. While the page's own heading
 * is on screen the current page stays out of the header, which would only say it
 * twice; it takes over once the heading scrolls away.
 */
export function getPhoneTrail<T>({
  items,
  hasPageTitle,
  isTitleAway,
}: {
  /** Root first; the last item is the current page. */
  items: T[]
  hasPageTitle: boolean
  isTitleAway: boolean
}) {
  const parents = items.slice(0, -1)
  return {
    folded: parents.slice(0, -1),
    parent: parents.at(-1) ?? null,
    current: items.at(-1) ?? null,
    showsCurrent: !hasPageTitle || isTitleAway,
  }
}

export function isTitleScrolledAway({
  titleBottom,
  scrollY,
}: {
  titleBottom: number | null
  scrollY: number
}) {
  return titleBottom !== null && scrollY >= titleBottom
}
