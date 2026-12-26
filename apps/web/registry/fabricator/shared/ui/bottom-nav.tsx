"use client"

// Bottom Nav: a phone app's bottom bar. One floating plane holds clusters:
// tabs (BottomNavTabs, or tabs placed straight in the bar), capsules of
// actions (BottomNavGroup), a search that splits off and opens into a field
// (BottomNavSearch) and an accessory above it (BottomNavAccessory). The plane
// adapts to the page: search folds the tabs into the current one, a
// minimized bar does the same while the page scrolls, and clusters that
// arrive or leave grow and shrink in place, so a page that swaps the tabs
// for its own actions reshapes the bar instead of replacing it.
//
// In a tab, the current one opens to show its name on a highlight that slides
// between tabs, the others close to their icons, and the icon pops as it is
// picked. Names stay in the page for screen readers when closed.
import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import {
  BOTTOM_NAV_SCROLL_START,
  type BottomNavBadge,
  type BottomNavMode,
  type BottomNavPresenceEntry,
  getBottomNavBadge,
  mergeBottomNavPresence,
  trackBottomNavScroll,
} from "@/registry/bases/__base__/lib/bottom-nav-model"
import {
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/__base__/lib/fluid-hover"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import { resolveSpringTransition } from "@/registry/bases/__base__/lib/spring-model"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Tabs, and the App Shell's tabs, which keep their own slot name.
const ITEM = '[data-slot$="bottom-nav-item"]'
const SELECTED_ITEM = `${ITEM}[data-active]`

/** A cluster that isn't drawn any more is gone after its exit at the latest. */
const EXIT_FALLBACK_MS = 700

// MARK: Context

type BottomNavLabels = "active" | "always" | "never"

type BottomNavContextValue = {
  labels: BottomNavLabels
  mode: BottomNavMode
  /** Minimized, whether or not search is open over it. */
  isMinimized: boolean
  /** Back to the full bar: closes search, or ends a minimize. */
  expand: () => void
  /** Search tells the bar it opened or closed, and how to close it. */
  reportSearch: (isOpen: boolean, close: () => void) => () => void
}

const BottomNavContext = React.createContext<BottomNavContextValue | null>(null)

/**
 * The bar around a part: its mode, which tab names show, and a way back to
 * the full bar. For parts of your own, such as a tab that renders a menu.
 */
function useBottomNav() {
  const context = React.use(BottomNavContext)
  return {
    mode: context?.mode ?? "expanded",
    labels: context?.labels ?? "active",
    expand: context?.expand ?? (() => {}),
  }
}

// MARK: Motion

// Transitions that move nothing, so a cluster running only these is at rest.
const PAINT_ONLY = new Set([
  "opacity",
  "scale",
  "translate",
  "rotate",
  "transform",
  "color",
  "background-color",
  "border-color",
  "outline-color",
  "box-shadow",
  "visibility",
  "stroke-width",
  "text-overflow",
])

/** Whether a node, or anything in it, is still changing size or place. */
function isResizing(node: Element) {
  return node
    .getAnimations({ subtree: true })
    .some(
      (animation) =>
        animation instanceof CSSTransition &&
        !PAINT_ONLY.has(animation.transitionProperty)
    )
}

/**
 * Where a minimized accessory ends: before the clusters that stay at the
 * row's end, as they sit at rest. Read from layout, not the screen, so a
 * cluster still sliding doesn't skew it, and skipped while search is open
 * or one of those clusters is still resizing, since a closing field would
 * squeeze the accessory to nothing. The end of that motion measures again.
 */
function measureAccessoryEnd(nav: HTMLElement, row: HTMLElement) {
  if (nav.dataset.mode === "search") return
  if (!nav.querySelector(':scope > [data-slot="bottom-nav-accessory"]')) return
  const trailing = Array.from(
    row.querySelectorAll<HTMLElement>(
      ':scope > [data-slot="bottom-nav-cluster"]'
    )
  ).filter((node, index) => index > 0 && !node.hasAttribute("data-leaving"))
  if (trailing.some(isResizing)) return
  const start = Math.min(...trailing.map((node) => node.offsetLeft))
  const end = Number.isFinite(start)
    ? row.clientWidth -
      start +
      Number.parseFloat(getComputedStyle(nav).columnGap || "0")
    : 0
  const value = `${end}px`
  if (nav.style.getPropertyValue("--bottom-nav-accessory-end") !== value) {
    nav.style.setProperty("--bottom-nav-accessory-end", value)
  }
}

function readMoveTiming(element: HTMLElement) {
  if (isMotionReduced()) {
    return null
  }
  const style = getComputedStyle(element)
  return resolveSpringTransition(
    style.getPropertyValue("--motion-spring-soft-duration"),
    style.getPropertyValue("--motion-ease-soft-spring"),
    style.getPropertyValue("--motion-scale")
  )
}

/** Plays a move from where an element was to where it is now. */
function playMoveFrom(element: HTMLElement, from: DOMRect) {
  const to = element.getBoundingClientRect()
  const dx = from.left - to.left
  const dy = from.top - to.top
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
  const timing = readMoveTiming(element)
  if (!timing) return
  element.animate(
    [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }],
    timing
  )
}

// MARK: Parts

type BottomNavPart =
  "tabs" | "group" | "action" | "search" | "spacer" | "accessory"

/**
 * A component that renders a part says which with a static `bottomNavPart`,
 * so the bar sorts it as one: `CartActions.bottomNavPart = "group"`.
 * Anything else counts as a tab.
 */
type PartComponent = { bottomNavPart?: BottomNavPart }

function getPart(node: React.ReactNode): BottomNavPart | null {
  if (!React.isValidElement(node)) return null
  const type = node.type as PartComponent | string
  return typeof type === "string" ? null : (type.bottomNavPart ?? null)
}

type Cluster = {
  key: string
  part: BottomNavPart
  element: React.ReactNode
  isProminent?: boolean
}

/**
 * Sorts the bar's children into clusters. Tabs placed straight in the bar
 * (or anything that isn't a part, such as a component that renders tabs)
 * share one tabs capsule; a lone action gets a capsule of its own. A key on
 * a part keeps it the same cluster when the scene around it changes.
 */
function getClusters(children: React.ReactNode) {
  const clusters: Cluster[] = []
  const accessories: Cluster[] = []
  const counts = new Map<BottomNavPart, number>()
  let looseTabs: React.ReactNode[] | null = null
  const nextKey = (part: BottomNavPart, node: React.ReactNode) => {
    const key = React.isValidElement(node) ? node.key : null
    // Keys from Children.toArray are ".$key" for a key someone gave.
    if (key?.startsWith(".$")) return key.slice(2)
    const index = counts.get(part) ?? 0
    counts.set(part, index + 1)
    return `${part}-${index}`
  }
  for (const child of React.Children.toArray(children)) {
    const part = getPart(child)
    if (part === null) {
      if (!looseTabs) {
        looseTabs = []
        clusters.push({
          key: nextKey("tabs", null),
          part: "tabs",
          element: null,
        })
      }
      looseTabs.push(child)
      continue
    }
    if (part === "accessory") {
      accessories.push({ key: nextKey(part, child), part, element: child })
      continue
    }
    if (part === "action") {
      const props = (child as React.ReactElement<{ prominent?: boolean }>).props
      clusters.push({
        key: nextKey(part, child),
        part,
        element: child,
        isProminent: props.prominent,
      })
      continue
    }
    clusters.push({ key: nextKey(part, child), part, element: child })
  }
  const tabs = looseTabs
  return {
    clusters: clusters.map((cluster) =>
      cluster.part === "tabs" && cluster.element === null
        ? { ...cluster, element: <BottomNavTabs>{tabs}</BottomNavTabs> }
        : cluster
    ),
    accessories,
  }
}

/**
 * The clusters to draw, with those that left kept until their exit plays.
 * What was drawn is read back from the last commit, so a cluster that left
 * stays leaving across renders until it is gone.
 */
function usePresence(next: Cluster[]) {
  const committed = React.useRef<BottomNavPresenceEntry<Cluster>[]>([])
  const [, forceRender] = React.useReducer((count: number) => count + 1, 0)
  const entries = mergeBottomNavPresence(
    committed.current,
    next.map((cluster) => ({ key: cluster.key, value: cluster }))
  )
  React.useLayoutEffect(() => {
    committed.current = entries
  })
  const onExited = React.useCallback((key: string) => {
    committed.current = committed.current.filter(
      (entry) => entry.key !== key || !entry.isLeaving
    )
    forceRender()
  }, [])
  return { entries, onExited }
}

// MARK: BottomNav

function BottomNav({
  labels = "active",
  minimized = false,
  onMinimizedChange,
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<"nav"> & {
  /**
   * Tab names: `active` opens the current tab's, `always` sets every name
   * under its icon, `never` keeps them for screen readers only.
   */
  labels?: BottomNavLabels
  /** The tabs fold into the current one, as while a page scrolls down. */
  minimized?: boolean
  /** Asked to leave the minimized state: the folded tab was pressed. */
  onMinimizedChange?: (minimized: boolean) => void
}) {
  const navRef = React.useRef<HTMLElement>(null)
  const rowRef = React.useRef<HTMLDivElement>(null)
  const mergedRef = useMergedRef(navRef, ref)

  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const closeSearch = React.useRef<(() => void) | null>(null)
  const reportSearch = React.useCallback(
    (isOpen: boolean, close: () => void) => {
      closeSearch.current = close
      setIsSearchOpen(isOpen)
      return () => {
        if (closeSearch.current === close) closeSearch.current = null
        setIsSearchOpen(false)
      }
    },
    []
  )
  const mode: BottomNavMode = isSearchOpen
    ? "search"
    : minimized
      ? "minimized"
      : "expanded"
  const latestMinimizedChange = React.useRef(onMinimizedChange)
  React.useLayoutEffect(() => {
    latestMinimizedChange.current = onMinimizedChange
  })
  const expand = React.useCallback(() => {
    if (closeSearch.current) {
      closeSearch.current()
      return
    }
    latestMinimizedChange.current?.(false)
  }, [])
  const context = React.useMemo(
    () => ({ labels, mode, isMinimized: minimized, expand, reportSearch }),
    [labels, mode, minimized, expand, reportSearch]
  )

  const { clusters, accessories } = getClusters(children)
  const { entries, onExited } = usePresence(clusters)
  // Leaving the minimized state, the tabs unfold a beat after an accessory
  // starts to lift, so they don't open under it. Marked only until the
  // transitions it delays have started, so later tab changes don't wait.
  const [previousMode, setPreviousMode] = React.useState(mode)
  const [isUnfolding, setIsUnfolding] = React.useState(false)
  if (previousMode !== mode) {
    setPreviousMode(mode)
    setIsUnfolding(
      previousMode === "minimized" &&
        mode === "expanded" &&
        accessories.length > 0
    )
  }
  React.useEffect(() => {
    if (!isUnfolding) return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsUnfolding(false))
    })
    return () => cancelAnimationFrame(frame)
  }, [isUnfolding])
  const present = entries.filter((entry) => !entry.isLeaving)
  // A minimized accessory takes the row beside the folded tab, so the tab
  // goes to the start even when it is the only cluster. It keeps that place
  // while search is open over it.
  const layout =
    present.length > 1 ||
    present.some((entry) => entry.value.part === "spacer") ||
    (minimized && accessories.length > 0)
      ? "spread"
      : "single"

  // Where each cluster was at the last commit: a leaving one stays there while
  // it fades, and one that stays moves from there when the layout changes.
  const rects = React.useRef(new Map<string, DOMRect>())
  const offsets = React.useRef(
    new Map<string, { left: number; top: number; width: number }>()
  )
  const signature = `${layout}|${mode}|${entries.map((entry) => `${entry.key}${entry.isLeaving ? "-" : "+"}`).join(",")}`
  const lastSignature = React.useRef(signature)
  // Measured during render, before this commit moves anything, when the
  // clusters or the layout change; persisting clusters then move from there.
  const firstRects = React.useRef<Map<string, DOMRect> | null>(null)
  if (lastSignature.current !== signature && rowRef.current) {
    const measured = new Map<string, DOMRect>()
    for (const node of rowRef.current.querySelectorAll<HTMLElement>(
      ':scope > [data-slot="bottom-nav-cluster"]'
    )) {
      const key = node.dataset.key
      if (key) measured.set(key, node.getBoundingClientRect())
    }
    firstRects.current = measured
  }
  React.useLayoutEffect(() => {
    const row = rowRef.current
    if (!row) return
    const nodes = row.querySelectorAll<HTMLElement>(
      ':scope > [data-slot="bottom-nav-cluster"]'
    )
    const first = firstRects.current
    firstRects.current = null
    lastSignature.current = signature
    // A minimized accessory sits between the folded tab and the clusters
    // that stay at the end.
    const nav = navRef.current
    if (nav) measureAccessoryEnd(nav, row)
    for (const node of nodes) {
      const key = node.dataset.key
      if (!key) continue
      if (first && !node.hasAttribute("data-leaving")) {
        const from = first.get(key)
        if (from) playMoveFrom(node, from)
      }
      if (!node.hasAttribute("data-leaving")) {
        rects.current.set(key, node.getBoundingClientRect())
        offsets.current.set(key, {
          left: node.offsetLeft,
          top: node.offsetTop,
          width: node.offsetWidth,
        })
      }
    }
  })

  // Clusters grow in as they arrive, but the ones the bar mounts with are
  // simply there: the bar renders holding still (data-instant), so not even a
  // server-rendered page plays their entrance, and lets go two frames after
  // it mounts.
  React.useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    // No write when the markup holds it; back on after a StrictMode remount.
    nav.toggleAttribute("data-instant", true)
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => nav.removeAttribute("data-instant"))
    })
    return () => {
      cancelAnimationFrame(frame)
      nav.removeAttribute("data-instant")
    }
  }, [])

  // Measured again once a cluster at the end settles, and when the row or a
  // cluster changes size without a render: a window resize, new content.
  const hasAccessory = accessories.length > 0
  React.useEffect(() => {
    const nav = navRef.current
    const row = rowRef.current
    if (!nav || !row || !hasAccessory) return
    const measure = () => measureAccessoryEnd(nav, row)
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    for (const node of row.querySelectorAll(
      ':scope > [data-slot="bottom-nav-cluster"]'
    )) {
      observer.observe(node)
    }
    row.addEventListener("transitionend", measure)
    row.addEventListener("transitioncancel", measure)
    return () => {
      observer.disconnect()
      row.removeEventListener("transitionend", measure)
      row.removeEventListener("transitioncancel", measure)
    }
  }, [hasAccessory, signature])

  // While search is open the keyboard is up: the bar rides on top of it.
  React.useEffect(() => {
    const nav = navRef.current
    const viewport = window.visualViewport
    if (!nav || !viewport || mode !== "search") return
    const update = () => {
      const covered = Math.max(
        window.innerHeight - viewport.height - viewport.offsetTop,
        0
      )
      nav.style.translate = covered > 0 ? `0 ${-covered}px` : ""
    }
    update()
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    return () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
      nav.style.translate = ""
    }
  }, [mode])

  return (
    <BottomNavContext value={context}>
      <nav
        ref={mergedRef}
        data-slot="bottom-nav"
        data-labels={labels}
        data-mode={mode}
        data-unfolding={isUnfolding ? "" : undefined}
        data-instant=""
        className={cn(
          "cn-bottom-nav group/bottom-nav relative isolate flex max-w-full flex-col",
          className
        )}
        {...props}
      >
        {accessories.map((accessory) => (
          <React.Fragment key={accessory.key}>
            {accessory.element}
          </React.Fragment>
        ))}
        <div
          ref={rowRef}
          data-slot="bottom-nav-row"
          data-layout={layout}
          className="cn-bottom-nav-row relative flex items-center"
        >
          {entries.map((entry) => (
            <BottomNavCluster
              key={entry.key}
              clusterKey={entry.key}
              part={entry.value.part}
              isProminent={entry.value.isProminent}
              isLeaving={entry.isLeaving}
              isHidden={
                mode === "search" &&
                entry.value.part !== "search" &&
                entry.value.part !== "tabs"
              }
              isGrowing={mode === "search" && entry.value.part === "search"}
              lastOffset={offsets.current.get(entry.key)}
              onExited={onExited}
            >
              {entry.value.element}
            </BottomNavCluster>
          ))}
        </div>
      </nav>
    </BottomNavContext>
  )
}

function BottomNavCluster({
  clusterKey,
  part,
  isProminent,
  isLeaving,
  isHidden,
  isGrowing,
  lastOffset,
  onExited,
  children,
}: {
  clusterKey: string
  part: BottomNavPart
  isProminent?: boolean
  isLeaving: boolean
  isHidden: boolean
  isGrowing: boolean
  lastOffset?: { left: number; top: number; width: number }
  onExited: (key: string) => void
  children: React.ReactNode
}) {
  React.useEffect(() => {
    if (!isLeaving) return
    const timer = window.setTimeout(
      () => onExited(clusterKey),
      isMotionReduced() ? 0 : EXIT_FALLBACK_MS
    )
    return () => window.clearTimeout(timer)
  }, [isLeaving, clusterKey, onExited])
  return (
    <div
      data-slot="bottom-nav-cluster"
      data-key={clusterKey}
      data-part={part}
      data-leaving={isLeaving ? "" : undefined}
      data-hidden={isHidden ? "" : undefined}
      data-grow={isGrowing ? "" : undefined}
      aria-hidden={isLeaving || isHidden ? true : undefined}
      inert={isLeaving || isHidden}
      className="cn-bottom-nav-cluster grid min-w-0"
      style={
        isLeaving && lastOffset
          ? {
              position: "absolute",
              left: lastOffset.left,
              top: lastOffset.top,
              width: lastOffset.width,
            }
          : undefined
      }
      onTransitionEnd={(event) => {
        if (isLeaving && event.target === event.currentTarget) {
          onExited(clusterKey)
        }
      }}
    >
      {part === "action" ? (
        <BottomNavGroup data-prominent={isProminent ? "" : undefined}>
          {children}
        </BottomNavGroup>
      ) : (
        children
      )}
    </div>
  )
}

// MARK: Tabs

/**
 * The tabs' capsule. One highlight slides under the current tab on the selection
 * springs and follows its width as the name opens. While search is open or
 * the bar is minimized it folds into the current tab, which brings the full
 * bar back when pressed.
 */
function BottomNavTabs({
  className,
  children,
  ref,
  onClickCapture,
  ...props
}: React.ComponentProps<"div">) {
  const nav = React.use(BottomNavContext)
  const isCollapsed = nav !== null && nav.mode !== "expanded"
  const fluid = useFluidHover<HTMLDivElement>({
    items: ITEM,
    selected: SELECTED_ITEM,
    axis: "x",
    gapClick: false,
  })
  const mergedRef = useMergedRef(fluid.attach, ref)
  return (
    <div
      ref={mergedRef}
      role="group"
      data-slot="bottom-nav-tabs"
      data-collapsed={isCollapsed ? "" : undefined}
      className={cn(
        "cn-bottom-nav-capsule cn-bottom-nav-tabs group/bottom-nav-tabs relative isolate flex min-w-0 items-center overflow-clip",
        className
      )}
      onClickCapture={(event) => {
        onClickCapture?.(event)
        if (!isCollapsed || !nav) return
        event.preventDefault()
        event.stopPropagation()
        nav.expand()
      }}
      {...fluid.props}
      {...props}
    >
      <FluidHoverSelection
        selection={fluid.selection}
        className="cn-bottom-nav-selection"
      />
      {children}
    </div>
  )
}
BottomNavTabs.bottomNavPart = "tabs" as const

type BottomNavItemContent = {
  /** The current tab: it opens to show its name. */
  active?: boolean
  icon: React.ReactNode
  /** The tab's name, shown when active and always read out. */
  label: string
  /** A mark on the icon: `true` for a dot, a number for a count (99+ past 99). */
  badge?: BottomNavBadge
  /** Pressing the current tab again, as to scroll its page back to the top. */
  onReselect?: () => void
}

function BottomNavBadgeMark({ badge }: { badge?: BottomNavBadge }) {
  const view = getBottomNavBadge(badge)
  if (!view) return null
  return (
    <span
      data-slot="bottom-nav-badge"
      data-badge={view.kind}
      aria-hidden
      className="cn-bottom-nav-badge pointer-events-none absolute flex items-center justify-center"
    >
      {view.kind === "count" ? view.text : null}
    </span>
  )
}

/** Room for a count before a tab's name, as wide as the count's badge. */
function BottomNavBadgeRoom({ badge }: { badge?: BottomNavBadge }) {
  const view = getBottomNavBadge(badge)
  return view?.kind === "count" ? (
    <span aria-hidden className="cn-bottom-nav-badge-room">
      {view.text}
    </span>
  ) : null
}

function BottomNavBadgeText({ badge }: { badge?: BottomNavBadge }) {
  const view = getBottomNavBadge(badge)
  return view?.kind === "count" ? (
    <span className="sr-only">{view.text}</span>
  ) : null
}

function BottomNavItemContent({
  icon,
  label,
  badge,
}: Omit<BottomNavItemContent, "active" | "onReselect">) {
  return (
    <>
      <span
        data-slot="bottom-nav-icon"
        aria-hidden
        className="cn-bottom-nav-icon relative flex shrink-0 items-center justify-center"
      >
        {icon}
        <BottomNavBadgeMark badge={badge} />
      </span>
      <span
        data-slot="bottom-nav-label-frame"
        className="cn-bottom-nav-label-frame grid min-w-0 overflow-x-clip"
      >
        <span className="cn-bottom-nav-label min-w-0 overflow-x-clip whitespace-nowrap">
          <BottomNavBadgeRoom badge={badge} />
          {label}
        </span>
      </span>
      <BottomNavBadgeText badge={badge} />
    </>
  )
}

/** A tab that acts in place, such as switching a view. */
function BottomNavItem({
  active = false,
  icon,
  label,
  badge,
  onReselect,
  className,
  onClick,
  ...props
}: BottomNavItemContent & Omit<React.ComponentProps<"button">, "children">) {
  return (
    <button
      type="button"
      data-slot="bottom-nav-item"
      data-active={active ? "" : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "cn-bottom-nav-item group/bottom-nav-item flex shrink-[999] items-center outline-none data-active:shrink",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (active && !event.defaultPrevented) onReselect?.()
      }}
      {...props}
    >
      <BottomNavItemContent icon={icon} label={label} badge={badge} />
    </button>
  )
}

/**
 * A tab that goes to a page. Compose a router's link with `render`
 * (`render={<Link href="/inbox" />}`).
 */
function BottomNavLink({
  active = false,
  icon,
  label,
  badge,
  onReselect,
  render,
  className,
  onClick,
  ...props
}: BottomNavItemContent & Omit<useRender.ComponentProps<"a">, "children">) {
  return useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        "aria-current": active ? "page" : undefined,
        className: cn(
          "cn-bottom-nav-item group/bottom-nav-item flex shrink-[999] items-center outline-none data-active:shrink",
          className
        ),
        onClick: (event) => {
          onClick?.(event)
          if (active && !event.defaultPrevented) onReselect?.()
        },
        children: (
          <BottomNavItemContent icon={icon} label={label} badge={badge} />
        ),
      },
      props
    ),
    // A slot passed in props wins, as the App Shell's tabs keep theirs.
    state: { slot: "bottom-nav-item", active },
  })
}

// MARK: Groups and actions

/**
 * Actions that belong together share one capsule; one action alone gets a
 * capsule of its own. Keep a text action in a capsule of its own, so it doesn't read as
 * one button with the icon beside it.
 */
function BottomNavGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="group"
      data-slot="bottom-nav-group"
      className={cn(
        "cn-bottom-nav-capsule cn-bottom-nav-group relative flex min-w-0 items-center overflow-clip",
        className
      )}
      {...props}
    />
  )
}
BottomNavGroup.bottomNavPart = "group" as const

/**
 * A command in the bar. Icon only by default, named by `label`; `showLabel`
 * makes it a text button. `prominent` tints it as the page's primary
 * action: one per bar. `pending` holds a spinner in the icon's place, or the
 * label's without one, at the same size.
 * Compose a menu trigger or a link with `render`.
 */
function BottomNavAction({
  icon,
  label,
  showLabel = false,
  badge,
  prominent = false,
  pending = false,
  render,
  className,
  disabled,
  ...props
}: useRender.ComponentProps<"button"> & {
  icon?: React.ReactNode
  /** The action's name: shown with `showLabel`, always read out. */
  label: string
  showLabel?: boolean
  badge?: BottomNavBadge
  prominent?: boolean
  pending?: boolean
}) {
  // An icon's name covers its count too, so the name a screen reader hears
  // holds what the badge shows.
  const count = getBottomNavBadge(badge)
  const name = count?.kind === "count" ? `${label} ${count.text}` : label
  // With no icon to stand in for, the spinner takes the label's place, and
  // the label keeps its room.
  const isLabelHidden = pending && !icon
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        type: render ? undefined : "button",
        "aria-label": showLabel ? undefined : name,
        "aria-busy": pending || undefined,
        disabled: disabled || pending,
        className: cn(
          "cn-bottom-nav-action relative flex shrink-0 items-center justify-center outline-none",
          className
        ),
        children: (
          <>
            {icon && (
              <span
                data-slot="bottom-nav-action-icon"
                aria-hidden
                className="cn-bottom-nav-action-icon relative flex shrink-0 items-center justify-center"
              >
                {pending ? <Spinner /> : icon}
                <BottomNavBadgeMark badge={badge} />
              </span>
            )}
            {showLabel && (
              <span className={cn(isLabelHidden && "opacity-0")}>{label}</span>
            )}
            {isLabelHidden && (
              <Spinner aria-hidden className="absolute inset-0 m-auto" />
            )}
            <BottomNavBadgeText badge={badge} />
          </>
        ),
      },
      props
    ),
    state: {
      slot: "bottom-nav-action",
      prominent,
      label: showLabel,
      pending,
    },
  })
}
BottomNavAction.bottomNavPart = "action" as const

/** Pushes the clusters on either side of it apart. */
function BottomNavSpacer({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="bottom-nav-spacer"
      className={cn("cn-bottom-nav-spacer flex-1", className)}
      {...props}
    />
  )
}
BottomNavSpacer.bottomNavPart = "spacer" as const

// MARK: Search

/**
 * Search, split off from the tabs as a button of its own. Pressed, it opens
 * into a field along the row while the tabs fold into the current one.
 * Escape, the close button or the folded tab close it. Results are the
 * page's: follow `onValueChange` and `onSubmit`.
 */
function BottomNavSearch({
  label = "Search",
  placeholder,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSubmit,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "onSubmit" | "defaultValue"> & {
  /** The trigger's name and the field's. */
  label?: string
  placeholder?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onSubmit?: (value: string) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const nav = React.use(BottomNavContext)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const fieldId = React.useId()
  const [openState, setOpenState] = React.useState(defaultOpen)
  const isOpen = openProp ?? openState
  const [valueState, setValueState] = React.useState(defaultValue)
  const value = valueProp ?? valueState
  const latestOpenChange = React.useRef(onOpenChange)
  React.useLayoutEffect(() => {
    latestOpenChange.current = onOpenChange
  })
  const setOpen = React.useCallback((next: boolean) => {
    setOpenState(next)
    latestOpenChange.current?.(next)
  }, [])
  const setValue = (next: string) => {
    setValueState(next)
    onValueChange?.(next)
  }
  const close = React.useCallback(() => setOpen(false), [setOpen])
  const reportSearch = nav?.reportSearch
  React.useLayoutEffect(() => {
    if (!reportSearch) return
    return reportSearch(isOpen, close)
  }, [reportSearch, isOpen, close])
  // Opened from outside (`open`): the field takes focus once it shows.
  const wasOpen = React.useRef(isOpen)
  React.useEffect(() => {
    if (isOpen && !wasOpen.current) inputRef.current?.focus()
    wasOpen.current = isOpen
  }, [isOpen])
  // Closing hides the field and its close button: focus returns to the
  // trigger rather than falling to the page.
  const closeToTrigger = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div
      role="search"
      aria-label={label}
      data-slot="bottom-nav-search"
      data-open={isOpen ? "" : undefined}
      className={cn(
        "cn-bottom-nav-capsule cn-bottom-nav-search group/bottom-nav-search relative flex min-w-0 items-center overflow-clip",
        className
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.preventDefault()
          closeToTrigger()
        }
      }}
      {...props}
    >
      <button
        ref={triggerRef}
        type="button"
        data-slot="bottom-nav-search-trigger"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={fieldId}
        className="cn-bottom-nav-action cn-bottom-nav-search-trigger relative flex shrink-0 items-center justify-center outline-none"
        onClick={() => {
          // The field shows in this commit, so it takes focus inside the
          // tap: iOS raises the keyboard only for focus a tap gives.
          if (!isOpen) flushSync(() => setOpen(true))
          inputRef.current?.focus()
        }}
      >
        <span
          aria-hidden
          className="cn-bottom-nav-action-icon flex shrink-0 items-center justify-center"
        >
          <IconPlaceholder
            lucide="SearchIcon"
            tabler="IconSearch"
            hugeicons="Search01Icon"
            phosphor="MagnifyingGlassIcon"
            remixicon="RiSearchLine"
          />
        </span>
      </button>
      <span
        data-slot="bottom-nav-search-field"
        className="cn-bottom-nav-search-field grid min-w-0 flex-1 overflow-clip"
      >
        <input
          ref={inputRef}
          id={fieldId}
          type="search"
          enterKeyHint="search"
          aria-label={label}
          placeholder={placeholder ?? label}
          value={value}
          tabIndex={isOpen ? undefined : -1}
          className="cn-bottom-nav-search-input w-full min-w-0 bg-transparent outline-none"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onSubmit?.(value)
          }}
        />
      </span>
      <button
        type="button"
        data-slot="bottom-nav-search-close"
        aria-label={value ? "Clear search" : `Close ${label.toLowerCase()}`}
        tabIndex={isOpen ? undefined : -1}
        className="cn-bottom-nav-search-close flex shrink-0 items-center justify-center outline-none"
        onClick={() => {
          if (value) {
            setValue("")
            inputRef.current?.focus()
            return
          }
          closeToTrigger()
        }}
      >
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      </button>
    </div>
  )
}
BottomNavSearch.bottomNavPart = "search" as const

// MARK: Accessory

/**
 * Something true across pages above the bar: a mini player, an upload, a
 * call. Not for the page's own actions; those go in the bar. Minimized, it
 * morphs into the row beside the folded tab; search hides it.
 */
function BottomNavAccessory({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const nav = React.use(BottomNavContext)
  const mode = nav?.mode ?? "expanded"
  return (
    <div
      data-slot="bottom-nav-accessory"
      data-mode={mode}
      data-minimized={nav?.isMinimized ? "" : undefined}
      inert={mode === "search"}
      className={cn(
        "cn-bottom-nav-accessory relative flex min-w-0 items-center",
        className
      )}
      {...props}
    />
  )
}
BottomNavAccessory.bottomNavPart = "accessory" as const

// MARK: Minimize on scroll

/**
 * Whether a bar over `scroller` should be minimized: true once the page
 * scrolls down past `threshold`, false again on a shorter scroll back up or
 * at the top. Pages too short to need the room never minimize.
 */
function useBottomNavScroll(
  scroller: HTMLElement | null,
  {
    enabled = true,
    threshold = 24,
  }: { enabled?: boolean; threshold?: number } = {}
) {
  const [isMinimized, setIsMinimized] = React.useState(false)
  React.useEffect(() => {
    if (!scroller || !enabled) {
      setIsMinimized(false)
      return
    }
    let tracker = BOTTOM_NAV_SCROLL_START
    const onScroll = () => {
      const result = trackBottomNavScroll(tracker, {
        offset: scroller.scrollTop,
        contentHeight: scroller.scrollHeight,
        viewportHeight: scroller.clientHeight,
        threshold,
      })
      tracker = result.tracker
      if (result.intent === "minimize") setIsMinimized(true)
      if (result.intent === "expand") setIsMinimized(false)
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    return () => scroller.removeEventListener("scroll", onScroll)
  }, [scroller, enabled, threshold])
  return [isMinimized, setIsMinimized] as const
}

export {
  BottomNav,
  BottomNavAccessory,
  BottomNavAction,
  BottomNavGroup,
  BottomNavItem,
  BottomNavLink,
  BottomNavSearch,
  BottomNavSpacer,
  BottomNavTabs,
  useBottomNav,
  useBottomNavScroll,
  type BottomNavPart,
}
