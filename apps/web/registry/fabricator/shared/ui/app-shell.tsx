"use client"

// App Shell: the frame an application lives in. It wraps SidebarProvider (the
// Sidebar keeps its own API and works without the shell) and adds a main
// column with a header, breadcrumb and status bar, side panels that dock,
// float or become a drawer depending on the room left, one shortcut registry,
// and the native-window details of Electron and Tauri apps.
//
// Layout follows the shell's own width, not the viewport's, so it behaves the
// same in a desktop window, a split view or a docs preview. The behaviour
// lives in lib/app-shell-model, which has no DOM and also serves React Native.
import * as React from "react"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  type AppShellContentSize,
  foldBreadcrumbs,
  formatShortcut,
  getDefaultPanelShortcut,
  getHeaderMenu,
  getInlinePanelMaxWidth,
  getKeyedBreadcrumbs,
  getPanelPlacement,
  getPanelTriggerAnchor,
  getPanelViewParents,
  getResizedSize,
  getRootPanelView,
  getSavedLayout,
  getShellSize,
  getShellStorageKey,
  getTrafficLightsGeometry,
  hasWindowTitlebar,
  isChordShortcut,
  matchesShortcut,
  type PanelMobile,
  type PanelPlacement,
  type PanelState,
  type PanelViewParents,
  parseShellLayout,
  parseShortcut,
  readStoredJson,
  revealPanelView,
  selectPanelView,
  SHELL_BREAKPOINTS,
  type ShellBreakpoints,
  type ShellLayoutState,
  type ShellSize,
  type ShellStorage,
  type ShortcutPlatform,
  stepSize,
} from "@/registry/bases/__base__/lib/app-shell-model"
import {
  getBottomNavFit,
  getBottomNavPresence,
} from "@/registry/bases/__base__/lib/bottom-nav-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import {
  createTrackedStore,
  type TrackedStore,
  useTracked,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import {
  BottomNav,
  BottomNavAction,
  BottomNavItem,
  BottomNavLink,
  useBottomNavScroll,
} from "@/registry/bases/__base__/ui/bottom-nav"
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/bases/__base__/ui/breadcrumb"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/bases/__base__/ui/collapsible"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import {
  SidebarInset,
  SidebarProvider,
  SidebarToggleIcon,
  SidebarTrigger,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/bases/__base__/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Dragging a panel this far past its minimum closes it (px). */
const PANEL_COLLAPSE_SLOP = 56
/** One arrow-key step on a resize handle; Shift takes four (px). */
const RESIZE_STEP = 16
/** Where the traffic lights sit when the window doesn't say: a 40px band. */
const DEFAULT_TRAFFIC_LIGHTS = { x: 16, y: 13 }

/** An icon as a component (`icon={HomeIcon}`) or an element (`icon={<HomeIcon />}`). */
type IconLike = React.ComponentType<{ className?: string }> | React.ReactElement

function IconSlot({ icon }: { icon?: IconLike }) {
  if (!icon) return null
  if (React.isValidElement(icon)) return icon
  const IconComponent = icon
  return <IconComponent />
}

const FALLBACK_PANEL: PanelState = { open: false, view: null, width: 320 }

// MARK: Storage adapters

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

/** Stores the layout in a cookie, so a server can render it without a flash. */
function createCookieStorage({
  maxAge = COOKIE_MAX_AGE,
}: { maxAge?: number } = {}): ShellStorage {
  return {
    get(key) {
      const entry = document.cookie
        .split("; ")
        .find((cookie) => cookie.startsWith(`${key}=`))
      return entry ? decodeURIComponent(entry.slice(key.length + 1)) : null
    },
    set(key, value) {
      document.cookie = `${key}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=lax`
    },
  }
}

/** Stores the layout in localStorage (client-only apps, Electron, Tauri). */
function createLocalStorage(): ShellStorage {
  return {
    get: (key) => window.localStorage.getItem(key),
    set: (key, value) => window.localStorage.setItem(key, value),
  }
}

// MARK: Platform

const subscribeNoop = () => () => {}

function getIsApple() {
  return /Mac|iPhone|iPad|iPod/.test(window.navigator.platform)
}

/** "apple" reads `mod` as ⌘; everything else as Ctrl. */
function useShortcutPlatform(): ShortcutPlatform {
  const isApple = React.useSyncExternalStore(
    subscribeNoop,
    getIsApple,
    () => false
  )
  return isApple ? "apple" : "other"
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable='true']") !== null
  )
}

// MARK: Shortcut registry

type ShellShortcut = {
  /** A stable id, listed by useShellShortcuts ("panel.toggle"). */
  id?: string
  /** "mod+alt+b"; `mod` is ⌘ on Apple platforms and Ctrl elsewhere. */
  keys: string | null
  /**
   * Used in a browser instead of `keys`, for keys the browser keeps (⌘T,
   * ⌘W). null turns the shortcut off in a browser.
   */
  webKeys?: string | null
  /** What it does, for command palettes and tooltips. */
  label?: string
  /** Fire while focus is in a text field. Default false. */
  allowInInputs?: boolean
  /**
   * Decides at the key press whether this one answers. When it says no, the
   * next shortcut with the same keys is asked, so two parts of a shell can
   * share keys and the one with focus takes them.
   */
  when?: (event: KeyboardEvent) => boolean
}

type ShortcutEntry = ShellShortcut & {
  handler: (event: KeyboardEvent) => void
}

type ShortcutRegistry = {
  register: (entry: ShortcutEntry) => () => void
  entries: () => ShortcutEntry[]
  subscribe: (listener: () => void) => () => void
}

function createShortcutRegistry(): ShortcutRegistry {
  let entries: ShortcutEntry[] = []
  const listeners = new Set<() => void>()
  const emit = () => {
    for (const listener of listeners) listener()
  }
  return {
    register(entry) {
      entries = [...entries, entry]
      emit()
      return () => {
        entries = entries.filter((existing) => existing !== entry)
        emit()
      }
    },
    entries: () => entries,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** The keys that apply where the app runs: `keys` on desktop, else `webKeys`. */
function resolveKeys(shortcut: ShellShortcut, isDesktop: boolean) {
  if (shortcut.keys === null) return null
  if (isDesktop || shortcut.webKeys === undefined) return shortcut.keys
  return shortcut.webKeys
}

// Several shells can mount (a docs page, an embedded preview); the most
// recently mounted one that contains focus, or else the newest, answers.
const mountedShells: HTMLElement[] = []

function shouldAnswerShortcut(root: HTMLElement, target: EventTarget | null) {
  const node = target instanceof Node ? target : null
  let owner: HTMLElement | undefined
  for (const shell of mountedShells) {
    if (node && shell.contains(node)) owner = shell
  }
  return (owner ?? mountedShells.at(-1)) === root
}

// MARK: Context

/** How the app's window draws its native controls (Electron, Tauri). */
type AppShellWindow = {
  /**
   * `macos`: traffic lights at the top start (`titleBarStyle: "hiddenInset"`
   * or `"hidden"`). `overlay`: Windows and Linux controls at the top end
   * (Electron `titleBarOverlay`, the Window Controls Overlay).
   */
  controls: "none" | "macos" | "overlay"
  /** In fullscreen the traffic lights are gone, and so is their inset. */
  isFullscreen?: boolean
  /** Where the window's traffic lights are now (px): `trafficLightPosition`. */
  trafficLights?: { x: number; y: number }
  /**
   * The window paints a native material behind the page (Electron
   * `vibrancy`, Tauri `windowEffects`): the frame and the sidebar turn
   * transparent so it shows through. The page itself must be transparent.
   */
  isTranslucent?: boolean
  /**
   * The overlay controls' width where the platform doesn't report it. The
   * Window Controls Overlay (Electron's `titleBarOverlay`) reports it through
   * `env(titlebar-area-*)`, which wins. Default 0.
   */
  overlayWidth?: number
}

type PanelConfig = {
  label: string
  defaults: PanelState
  shortcut: string | null
  side: "left" | "right"
  minWidth: number
  maxWidth: number
  /** The views opened from inside another one. */
  parents: PanelViewParents
}

type AppShellContextValue = {
  /** null until measured; container queries cover the first paint. */
  size: ShellSize | null
  /** What phones navigate with: the bottom bar, or the sidebar's menu. */
  mobileNav: AppShellMobileNav
  width: number
  sidebarWidth: number
  breakpoints: ShellBreakpoints
  minMainWidth: number
  window: AppShellWindow | null
  isDesktop: boolean
  platform: ShortcutPlatform
  contentId: string
  shortcuts: ShortcutRegistry
  panels: Record<string, PanelState>
  /** Open state of panels that float (overlay, drawer, swap): temporary. */
  floatingOpen: Record<string, boolean>
  floating: Record<string, boolean>
  setFloating: (id: string, isFloating: boolean) => void
  /** A phone's `swap` panel is the screen, over the main column. */
  isMainCovered: boolean
  setCovering: (id: string, isCovering: boolean) => void
  /** The panel that has taken the main column's room, or null. */
  expandedPanel: string | null
  setPanelExpanded: (id: string, isExpanded: boolean) => void
  /** A toggle is pinned to the main column's end, where a panel's close is. */
  hasPinnedTrigger: boolean
  registerPinnedTrigger: () => () => void
  configs: Record<string, PanelConfig>
  registerPanel: (id: string, config: PanelConfig) => () => void
  updatePanel: (id: string, update: (panel: PanelState) => PanelState) => void
}

// The shell's value changes on every pixel of a resize (its widths), so it
// travels as a store: a part renders again when a field it reads changes.
const AppShellContext =
  React.createContext<TrackedStore<AppShellContextValue> | null>(null)

/** The shell's value, or null for a part used outside an AppShell. */
function useOptionalAppShell() {
  return useTracked(React.useContext(AppShellContext))
}

type AppShellScrollValue = {
  /** The id the content carries (its own, or the shell's). */
  contentTarget: string | null
  /** The main column's id, for a page without an `AppShellContent`. */
  mainTarget: string | null
  setMainTarget: (id: string | null) => void
  isScrolled: boolean
  setIsScrolled: (isScrolled: boolean) => void
  scrollRoot: HTMLDivElement | null
  /**
   * Gives the shell a page's scroller. One that opens over another, as a
   * video over the list it came from, has the shell until it leaves.
   */
  addScrollRoot: (element: HTMLDivElement) => () => void
  pageTitle: React.ReactNode | null
  setPageTitle: (title: React.ReactNode | null) => void
  /** How far the phone's bottom bar reaches up over the page. */
  bottomClearance: number
  setBottomClearance: (clearance: number) => void
}

// A store too, though little here changes often: the content's element and id
// arrive right after the shell mounts. As a context value they would reach
// every section still streaming into the page, and React would drop the HTML
// the server sent for it and show its fallback again.
const AppShellScrollContext =
  React.createContext<TrackedStore<AppShellScrollValue> | null>(null)

function useOptionalAppShellScroll() {
  return useTracked(React.useContext(AppShellScrollContext))
}

function useAppShell() {
  const context = useOptionalAppShell()
  if (!context) {
    throw new Error("useAppShell must be used within an AppShell.")
  }
  return context
}

function useAppShellStore() {
  const store = React.useContext(AppShellContext)
  if (!store) {
    throw new Error("useAppShell must be used within an AppShell.")
  }
  return store
}

function useAppShellScroll() {
  const context = useOptionalAppShellScroll()
  if (!context) {
    throw new Error("App Shell parts must be used within an AppShell.")
  }
  return context
}

/** Attributes that make an element a window drag region on desktop. */
function useDragRegionProps() {
  const shell = useOptionalAppShell()
  return {
    "data-drag-region": "",
    // Tauri reads its own attribute, on the element itself only.
    "data-tauri-drag-region": shell?.isDesktop ? "" : undefined,
  }
}

// MARK: Window contents

/**
 * What the window rules ask about the shell's content. As `:has()` on the
 * shell these questions cost every app a restyle of the whole page on every
 * insert, because their rules end below the shell (at the first child of the
 * main column, at everything portalled outside it). So a shell in a desktop
 * window reads them from its DOM and says the answers in attributes; a shell
 * in a browser tab asks nothing.
 */
type ShellContents = {
  hasExpandedSidebar: boolean
  hasRightPanelOpen: boolean
  hasPinnedPanelTrigger: boolean
}

function readShellContents(root: Element): ShellContents {
  return {
    hasExpandedSidebar:
      root.querySelector("[data-slot=sidebar][data-state=expanded]") !== null,
    hasRightPanelOpen:
      root.querySelector(
        "[data-slot=app-shell-panel][data-side=right][data-state=open]"
      ) !== null,
    hasPinnedPanelTrigger:
      root.querySelector(
        "[data-slot=app-shell-panel-trigger-anchor][data-pinned]"
      ) !== null,
  }
}

function hasElement(nodes: NodeList) {
  return Array.from(nodes).some((node) => node instanceof Element)
}

/**
 * Marks the page for the rule that takes what is portalled outside the shell
 * (dialogs, menus, toasts) out of its drag regions: the body, and the child
 * of the body that holds the shell.
 */
function markShellWindow(root: Element) {
  const body = root.ownerDocument.body
  let top = root
  while (top.parentElement && top.parentElement !== body) {
    top = top.parentElement
  }
  top.setAttribute("data-app-shell-root", "")
  body.setAttribute("data-app-shell-window", "")
  return () => {
    const hasOtherShell = Array.from(
      top.querySelectorAll("[data-slot=app-shell][data-window-controls]")
    ).some((shell) => shell !== root)
    if (hasOtherShell) return
    top.removeAttribute("data-app-shell-root")
    if (!body.querySelector("[data-app-shell-root]")) {
      body.removeAttribute("data-app-shell-window")
    }
  }
}

function useShellContents(
  root: React.RefObject<HTMLDivElement | null>,
  isWindow: boolean,
  isSidebarOpenAtFirst: boolean
) {
  // Before the DOM can be read (on the server, on the first render): no
  // panel, and the sidebar as the shell was told to start.
  const [contents, setContents] = React.useState<ShellContents>({
    hasExpandedSidebar: isSidebarOpenAtFirst,
    hasRightPanelOpen: false,
    hasPinnedPanelTrigger: false,
  })
  React.useLayoutEffect(() => {
    const element = root.current
    if (!isWindow || !element) return
    const read = () => {
      const next = readShellContents(element)
      setContents((current) =>
        current.hasExpandedSidebar === next.hasExpandedSidebar &&
        current.hasRightPanelOpen === next.hasRightPanelOpen &&
        current.hasPinnedPanelTrigger === next.hasPinnedPanelTrigger
          ? current
          : next
      )
    }
    read()
    // Text arriving (a streamed reply) changes none of the answers.
    const observer = new MutationObserver((records) => {
      const isRelevant = records.some(
        (record) =>
          record.type === "attributes" ||
          hasElement(record.addedNodes) ||
          hasElement(record.removedNodes)
      )
      if (isRelevant) read()
    })
    observer.observe(element, {
      subtree: true,
      childList: true,
      attributeFilter: ["data-state", "data-side", "data-pinned"],
    })
    const unmark = markShellWindow(element)
    return () => {
      observer.disconnect()
      unmark()
    }
  }, [root, isWindow])
  return isWindow ? contents : null
}

// MARK: Measuring

/**
 * Reports the shell's width and the width the desktop sidebar takes beside
 * it, each time one changes. A callback and not state: a resize changes them
 * on every pixel, and the shell itself has nothing to draw for that.
 */
function useShellWidths(
  root: React.RefObject<HTMLDivElement | null>,
  onMeasure: (shell: number, sidebar: number) => void
) {
  React.useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    let gap: Element | null = null
    let last = { shell: 0, sidebar: 0 }
    const measure = () => {
      const nextGap = element.querySelector('[data-slot="sidebar-gap"]')
      if (nextGap !== gap) {
        if (gap) observer.unobserve(gap)
        if (nextGap) observer.observe(nextGap)
        gap = nextGap
      }
      const shell = element.getBoundingClientRect().width
      const sidebar = gap?.getBoundingClientRect().width ?? 0
      if (last.shell === shell && last.sidebar === sidebar) return
      last = { shell, sidebar }
      onMeasure(shell, sidebar)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // The sidebar gap mounts and unmounts as the layout crosses the phone
    // breakpoint; watch for it.
    const mutations = new MutationObserver((records) => {
      if (gap && !element.contains(gap)) {
        measure()
        return
      }
      const hasNewGap = records.some((record) =>
        Array.from(record.addedNodes).some(
          (node) =>
            node instanceof Element &&
            (node.matches('[data-slot="sidebar-gap"]') ||
              node.querySelector('[data-slot="sidebar-gap"]'))
        )
      )
      if (hasNewGap) measure()
    })
    mutations.observe(element, { childList: true, subtree: true })
    measure()
    return () => {
      observer.disconnect()
      mutations.disconnect()
    }
  }, [root, onMeasure])
}

/**
 * State whose value goes to the store. An update is worked out as it's made,
 * so it is one object however often it renders. React repeats a function
 * update that waits behind a more urgent render: each repeat would be a new
 * object, published to the store, which renders again without end.
 */
function usePublishedState<T>(initial: T | (() => T)) {
  const [value, setValue] = React.useState(initial)
  const latest = React.useRef(value)
  const update = React.useCallback((getNext: (current: T) => T) => {
    const next = getNext(latest.current)
    if (Object.is(next, latest.current)) return
    latest.current = next
    // A function here would be taken for an update.
    setValue(() => next)
  }, [])
  return [value, update] as const
}

function getWindowStyle(window: AppShellWindow | undefined) {
  const isMacos = window?.controls === "macos" && !window.isFullscreen
  const isOverlay = window?.controls === "overlay" && !window.isFullscreen
  const lights = getTrafficLightsGeometry(
    window?.trafficLights ?? DEFAULT_TRAFFIC_LIGHTS
  )
  return {
    "--app-shell-window-inset-start": isMacos
      ? `${lights.insetStart}px`
      : "0px",
    "--app-shell-window-inset-end": isOverlay
      ? `calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, calc(100vw - ${window?.overlayWidth ?? 0}px)))`
      : "0px",
    "--app-shell-titlebar-height": isOverlay
      ? "env(titlebar-area-height, var(--density-40))"
      : isMacos
        ? `max(var(--density-40), ${lights.bandHeight}px)`
        : "var(--density-40)",
  }
}

/**
 * On macOS a rail of icons is wide enough that the traffic lights stay on it.
 * A titlebar row has them above the rail, so there it keeps its own width.
 */
function getRailStyle(
  window: AppShellWindow | undefined,
  hasTitlebar: boolean
) {
  if (window?.controls !== "macos" || window.isFullscreen || hasTitlebar) {
    return undefined
  }
  const { railWidth } = getTrafficLightsGeometry(
    window.trafficLights ?? DEFAULT_TRAFFIC_LIGHTS
  )
  return { "--sidebar-width-icon": `${railWidth}px` } as React.CSSProperties
}

// MARK: Bottom bar store

/** What phones navigate with: the bottom bar (default), or the sidebar's menu. */
type AppShellMobileNav = "bottom" | "sidebar"

/**
 * What the phone's bottom bar holds. `nav` is the app's tabs
 * (AppShellBottomNav); `page` is a page's own bar (AppShellBottomBar), which
 * takes the tabs' place while it is mounted.
 */
type BottomBarScene = {
  kind: "nav" | "page"
  content: React.ReactNode
  label?: string
  labels?: "active" | "always" | "never"
  minimize?: "never" | "scroll"
  className?: string
  /** The rest of the bar's props: an id, a style, handlers. */
  navProps?: Omit<React.ComponentProps<"nav">, "children" | "className">
}

type BottomBarSnapshot = {
  scenes: { id: string; scene: BottomBarScene }[]
  primary: AppShellAction | null
  isHostReady: boolean
}

const EMPTY_BOTTOM_BAR: BottomBarSnapshot = {
  scenes: [],
  primary: null,
  isHostReady: false,
}

type BottomBarStore = ReturnType<typeof createBottomBarStore>

// Declarations publish here from wherever they render; the shell's one bar
// draws the latest, so the bar persists across pages and can morph between
// what each one asks for.
function createBottomBarStore() {
  let snapshot = EMPTY_BOTTOM_BAR
  const listeners = new Set<() => void>()
  const update = (next: Partial<BottomBarSnapshot>) => {
    snapshot = { ...snapshot, ...next }
    for (const listener of listeners) listener()
  }
  return {
    get: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setScene: (id: string, scene: BottomBarScene) => {
      const index = snapshot.scenes.findIndex((entry) => entry.id === id)
      const scenes = [...snapshot.scenes]
      if (index === -1) scenes.push({ id, scene })
      else scenes[index] = { id, scene }
      update({ scenes })
    },
    removeScene: (id: string) =>
      update({ scenes: snapshot.scenes.filter((entry) => entry.id !== id) }),
    setPrimary: (primary: AppShellAction | null) => update({ primary }),
    setHostReady: (isHostReady: boolean) => update({ isHostReady }),
  }
}

const AppShellBottomBarContext = React.createContext<BottomBarStore | null>(
  null
)

const getEmptyBottomBar = () => EMPTY_BOTTOM_BAR

function useBottomBarSnapshot<T>(
  store: BottomBarStore | null,
  select: (snapshot: BottomBarSnapshot) => T
) {
  return React.useSyncExternalStore(
    store?.subscribe ?? subscribeNoop,
    () => select(store?.get() ?? EMPTY_BOTTOM_BAR),
    () => select(getEmptyBottomBar())
  )
}

const selectIsHostReady = (snapshot: BottomBarSnapshot) => snapshot.isHostReady

/**
 * Publishes a scene to the shell's bar for as long as the part is mounted.
 * Until the bar has mounted (the server's render, the first paint) the part
 * draws its scene in place, so the bar is there from the first frame.
 */
function useBottomBarScene(scene: BottomBarScene) {
  const store = React.use(AppShellBottomBarContext)
  const id = React.useId()
  React.useLayoutEffect(() => {
    store?.setScene(id, scene)
  })
  React.useLayoutEffect(() => {
    if (!store) return
    return () => store.removeScene(id)
  }, [store, id])
  const isHostReady = useBottomBarSnapshot(store, selectIsHostReady)
  return { isInShell: store !== null, isHosted: isHostReady }
}

// MARK: AppShell

type AppShellProps = React.ComponentProps<"div"> &
  Pick<
    React.ComponentProps<typeof SidebarProvider>,
    | "defaultOpen"
    | "open"
    | "onOpenChange"
    | "persist"
    | "shortcut"
    | "peek"
    | "widthMobile"
    | "hasSubSidebar"
  > & {
    /**
     * What phones navigate with. `bottom`: the bottom bar (AppShellBottomNav)
     * for the top places, beside the sidebar the header's toggle opens.
     * `sidebar`: the sidebar alone, for navigation with no fixed top places
     * (a file tree, docs, threads).
     */
    mobileNav?: AppShellMobileNav
    /**
     * The sidebar on phones, opened from the header's toggle, always from its
     * side. `reveal` (default): the page moves aside and shrinks to show it
     * behind. `sheet`: it slides over the page.
     */
    mobileSidebar?: React.ComponentProps<
      typeof SidebarProvider
    >["mobileSidebar"]
    /** Names this shell's saved layout: `app-shell.<storageKey>.layout`. */
    storageKey?: string
    /** Where the layout is saved. Default: a cookie. null saves nothing. */
    storage?: ShellStorage | null
    /** The saved layout, read on the server (readShellLayoutCookie). */
    defaultLayout?: ShellLayoutState
    /** The sidebar's starting width. Rail resizes are saved over it. */
    sidebarWidth?: string
    /** Desktop apps: where the native window controls are. */
    window?: AppShellWindow
    /**
     * A full-width row above the sidebar and main column (AppShellTitlebar).
     * A window with overlaid buttons gets an empty one if you don't pass it.
     */
    titlebar?: React.ReactNode
    breakpoints?: ShellBreakpoints
    /** The narrowest the main column gets before panels float over it. */
    minMainWidth?: number
    /**
     * `window`: shortcuts work anywhere on the page (an app). `focus`: only
     * while focus is inside the shell (a shell embedded in a page).
     */
    shortcutScope?: "window" | "focus"
  }

function AppShell({
  storageKey = "default",
  storage: storageProp,
  defaultLayout,
  sidebarWidth: sidebarWidthProp,
  window: windowProp,
  titlebar,
  breakpoints = SHELL_BREAKPOINTS,
  minMainWidth = 520,
  shortcutScope = "window",
  defaultOpen,
  open,
  onOpenChange,
  persist,
  shortcut,
  peek,
  widthMobile,
  hasSubSidebar,
  mobileNav = "bottom",
  mobileSidebar = "reveal",
  className,
  style,
  children,
  ...props
}: AppShellProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  // The size is state, for the root's attribute: it changes at a breakpoint.
  // The widths behind it go to the store alone.
  const [size, setSize] = React.useState<ShellSize | null>(null)
  const platform = useShortcutPlatform()
  const contentId = React.useId()
  const [shortcuts] = React.useState(createShortcutRegistry)
  const [bottomBar] = React.useState(createBottomBarStore)
  const isDesktop = windowProp !== undefined
  const layoutKey = getShellStorageKey(storageKey, "layout")
  const [storage] = React.useState<ShellStorage | null>(() =>
    storageProp === undefined
      ? typeof document === "undefined"
        ? null
        : createCookieStorage()
      : storageProp
  )

  const [layout, setLayout] = React.useState<ShellLayoutState>(
    () => defaultLayout ?? { panels: {} }
  )
  const [floatingOpen, setFloatingOpen] = React.useState<
    Record<string, boolean>
  >({})
  const [floating, setFloatingState] = usePublishedState<
    Record<string, boolean>
  >({})
  const setFloating = React.useCallback(
    (id: string, isFloating: boolean) => {
      setFloatingState((current) =>
        current[id] === isFloating ? current : { ...current, [id]: isFloating }
      )
    },
    [setFloatingState]
  )
  const [covering, setCoveringState] = React.useState<Record<string, boolean>>(
    {}
  )
  const [pinnedTriggers, setPinnedTriggers] = React.useState(0)
  const hasPinnedTrigger = pinnedTriggers > 0
  const registerPinnedTrigger = React.useCallback(() => {
    setPinnedTriggers((count) => count + 1)
    return () => setPinnedTriggers((count) => count - 1)
  }, [])
  const setCovering = React.useCallback((id: string, isCovering: boolean) => {
    setCoveringState((current) =>
      (current[id] ?? false) === isCovering
        ? current
        : { ...current, [id]: isCovering }
    )
  }, [])
  const isMainCovered = Object.values(covering).some(Boolean)
  const [expandedPanel, setExpandedPanel] = React.useState<string | null>(null)
  const [configs, setConfigs] = usePublishedState(() =>
    getInitialPanelConfigs(children)
  )

  // Without a server-read layout, adopt the stored one after mounting.
  const hasRestored = React.useRef(defaultLayout !== undefined)
  React.useLayoutEffect(() => {
    if (hasRestored.current || !storage) return
    hasRestored.current = true
    setLayout(parseShellLayout(readStoredJson(storage, layoutKey)))
  }, [storage, layoutKey])

  // Event handlers read the latest state through refs, so several updates in
  // one event build on each other and storage is written once per change.
  const latest = React.useRef({ layout, floatingOpen, floating, configs })
  React.useLayoutEffect(() => {
    latest.current = { layout, floatingOpen, floating, configs }
  })

  const commitLayout = React.useCallback(
    (next: ShellLayoutState) => {
      latest.current.layout = next
      setLayout(next)
      const parents = Object.fromEntries(
        Object.entries(latest.current.configs).map(([id, config]) => [
          id,
          config.parents,
        ])
      )
      storage?.set(layoutKey, JSON.stringify(getSavedLayout(next, parents)))
    },
    [storage, layoutKey]
  )

  const registerPanel = React.useCallback(
    (id: string, config: PanelConfig) => {
      setConfigs((current) => {
        const existing = current[id]
        const isSame =
          existing &&
          existing.label === config.label &&
          existing.shortcut === config.shortcut &&
          existing.side === config.side &&
          existing.minWidth === config.minWidth &&
          existing.maxWidth === config.maxWidth &&
          existing.parents === config.parents &&
          existing.defaults.open === config.defaults.open &&
          existing.defaults.view === config.defaults.view &&
          existing.defaults.width === config.defaults.width
        return isSame ? current : { ...current, [id]: config }
      })
      return () =>
        setConfigs((current) => {
          const next = { ...current }
          delete next[id]
          return next
        })
    },
    [setConfigs]
  )

  const updatePanel = React.useCallback(
    (id: string, update: (panel: PanelState) => PanelState) => {
      const { layout, floatingOpen, floating, configs } = latest.current
      const saved = layout.panels[id] ?? configs[id]?.defaults ?? FALLBACK_PANEL
      // A closed panel gives the main column back, and reopens at its width.
      const settle = (next: PanelState) => {
        if (!next.open) {
          setExpandedPanel((current) => (current === id ? null : current))
        }
        return next
      }
      // A panel that floats over the page (an overlay, a drawer, the whole
      // screen) starts closed and its open state is temporary: it never
      // overwrites the docked preference. The chosen view is still saved.
      if (floating[id]) {
        const next = settle(
          update({ ...saved, open: floatingOpen[id] ?? false })
        )
        const nextFloatingOpen = { ...floatingOpen, [id]: next.open }
        latest.current.floatingOpen = nextFloatingOpen
        setFloatingOpen(nextFloatingOpen)
        if (next.view !== saved.view) {
          commitLayout({
            ...layout,
            panels: { ...layout.panels, [id]: { ...saved, view: next.view } },
          })
        }
        return
      }
      commitLayout({
        ...layout,
        panels: { ...layout.panels, [id]: settle(update(saved)) },
      })
    },
    [commitLayout]
  )
  const setPanelExpanded = React.useCallback(
    (id: string, isExpanded: boolean) => {
      if (!isExpanded) {
        setExpandedPanel((current) => (current === id ? null : current))
        return
      }
      updatePanel(id, (panel) => ({ ...panel, open: true }))
      setExpandedPanel(id)
    },
    [updatePanel]
  )

  const setSidebarWidth = React.useCallback(
    (width: string) =>
      commitLayout({ ...latest.current.layout, sidebarWidth: width }),
    [commitLayout]
  )

  const unmeasured = React.useMemo<
    Omit<AppShellContextValue, "size" | "width" | "sidebarWidth">
  >(
    () => ({
      mobileNav,
      breakpoints,
      minMainWidth,
      window: windowProp ?? null,
      isDesktop,
      platform,
      contentId,
      shortcuts,
      panels: layout.panels,
      floatingOpen,
      floating,
      setFloating,
      isMainCovered,
      setCovering,
      expandedPanel,
      setPanelExpanded,
      hasPinnedTrigger,
      registerPinnedTrigger,
      configs,
      registerPanel,
      updatePanel,
    }),
    [
      mobileNav,
      breakpoints,
      minMainWidth,
      windowProp,
      isDesktop,
      platform,
      contentId,
      shortcuts,
      layout.panels,
      floatingOpen,
      floating,
      setFloating,
      isMainCovered,
      setCovering,
      expandedPanel,
      setPanelExpanded,
      hasPinnedTrigger,
      registerPinnedTrigger,
      configs,
      registerPanel,
      updatePanel,
    ]
  )

  // Parts read the store. It takes the shell's state once that has
  // committed, and the widths straight from the measure.
  const [store] = React.useState(() =>
    createTrackedStore<AppShellContextValue>({
      ...unmeasured,
      size: null,
      width: 0,
      sidebarWidth: 0,
    })
  )
  const published = React.useRef({ unmeasured, shell: 0, sidebar: 0 })
  const publish = React.useCallback(() => {
    const { unmeasured, shell, sidebar } = published.current
    const nextSize =
      shell > 0 ? getShellSize(shell, unmeasured.breakpoints) : null
    setSize(nextSize)
    store.set({
      ...unmeasured,
      size: nextSize,
      width: shell,
      sidebarWidth: nextSize === "phone" ? 0 : sidebar,
    })
  }, [store])
  React.useLayoutEffect(() => {
    published.current.unmeasured = unmeasured
    publish()
  }, [unmeasured, publish])
  useShellWidths(
    rootRef,
    React.useCallback(
      (shell: number, sidebar: number) => {
        published.current.shell = shell
        published.current.sidebar = sidebar
        publish()
      },
      [publish]
    )
  )

  // One listener for every shortcut the shell's parts register.
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    mountedShells.push(root)
    const parsed = new Map<string, ReturnType<typeof parseShortcut>>()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !shouldAnswerShortcut(root, event.target)) {
        return
      }
      if (
        shortcutScope === "focus" &&
        !(event.target instanceof Node && root.contains(event.target))
      ) {
        return
      }
      const entries = shortcuts.entries()
      for (let index = entries.length - 1; index >= 0; index--) {
        const entry = entries[index]
        if (!entry) continue
        const keys = resolveKeys(entry, isDesktop)
        if (!keys) continue
        if (!entry.allowInInputs && isTypingTarget(event.target)) continue
        let shortcutKeys = parsed.get(keys)
        if (!shortcutKeys) {
          shortcutKeys = parseShortcut(keys)
          parsed.set(keys, shortcutKeys)
        }
        if (!matchesShortcut(event, shortcutKeys, platform)) continue
        if (entry.when && !entry.when(event)) continue
        event.preventDefault()
        entry.handler(event)
        return
      }
    }
    window.addEventListener("keydown", handleKeyDown, { capture: true })
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true })
      const index = mountedShells.indexOf(root)
      if (index !== -1) mountedShells.splice(index, 1)
    }
  }, [shortcuts, isDesktop, platform, shortcutScope])

  const shellTitlebar =
    titlebar ?? (hasWindowTitlebar(windowProp) ? <AppShellTitlebar /> : null)
  const windowContents = useShellContents(
    rootRef,
    windowProp != null && windowProp.controls !== "none",
    open ?? defaultOpen ?? true
  )

  return (
    <AppShellContext.Provider value={store}>
      <AppShellBottomBarContext value={bottomBar}>
        <AppShellScrollProvider>
          <div
            ref={rootRef}
            data-slot="app-shell"
            // Attributes, not a descendant `:has()`: one of those on the shell
            // restyles its whole page at every insert.
            data-pinned-toggle={hasPinnedTrigger ? "" : undefined}
            data-size={size ?? undefined}
            data-window-controls={
              windowProp && windowProp.controls !== "none"
                ? windowProp.controls
                : undefined
            }
            data-fullscreen={windowProp?.isFullscreen ? "" : undefined}
            data-titlebar={shellTitlebar ? "" : undefined}
            data-translucent={windowProp?.isTranslucent ? "" : undefined}
            data-sidebar-expanded={
              windowContents?.hasExpandedSidebar ? "" : undefined
            }
            data-panel-right-open={
              windowContents?.hasRightPanelOpen ? "" : undefined
            }
            data-panel-trigger-pinned={
              windowContents?.hasPinnedPanelTrigger ? "" : undefined
            }
            className={cn(
              "cn-app-shell group/app-shell @container/app-shell relative isolate flex h-svh w-full flex-col overflow-hidden",
              className
            )}
            style={
              {
                ...getWindowStyle(windowProp),
                "--app-shell-wide":
                  size === null
                    ? `clamp(0, 1 + sign(100cqw - ${breakpoints.tablet}px), 1)`
                    : Number(size !== "phone"),
                ...style,
              } as React.CSSProperties
            }
            {...props}
          >
            <AppShellSkipLink fallbackId={contentId} />
            {shellTitlebar}
            <SidebarProvider
              defaultOpen={defaultOpen}
              open={open}
              onOpenChange={onOpenChange}
              persist={persist}
              shortcut={shortcut}
              peek={peek}
              width={layout.sidebarWidth ?? sidebarWidthProp}
              widthMobile={widthMobile}
              hasSubSidebar={hasSubSidebar}
              mobileSidebar={mobileSidebar}
              // The shell lays out around an inset sidebar, whatever its variant.
              variant="inset"
              onWidthChange={setSidebarWidth}
              style={getRailStyle(windowProp, Boolean(shellTitlebar))}
              className="cn-app-shell-body min-h-0 flex-1"
            >
              {windowProp?.controls === "macos" &&
                !windowProp.isFullscreen &&
                !shellTitlebar && <AppShellFrameDragRegion />}
              {children}
              {windowProp && windowProp.controls !== "none" && (
                <AppShellWindowToggle />
              )}
              <AppShellRegionShortcuts />
              <AppShellBottomBarHost />
            </SidebarProvider>
          </div>
        </AppShellScrollProvider>
      </AppShellBottomBarContext>
    </AppShellContext.Provider>
  )
}

function createScrollStore() {
  const update = (change: Partial<AppShellScrollValue>): void =>
    store.set({ ...store.get(), ...change })
  const roots = new Set<HTMLDivElement>()
  const showLastRoot = () => {
    const scrollRoot = [...roots].at(-1) ?? null
    update({
      scrollRoot,
      contentTarget: scrollRoot?.id ?? null,
      isScrolled: scrollRoot !== null && scrollRoot.scrollTop > 0,
    })
  }
  const store = createTrackedStore<AppShellScrollValue>({
    contentTarget: null,
    mainTarget: null,
    setMainTarget: (mainTarget) => update({ mainTarget }),
    isScrolled: false,
    setIsScrolled: (isScrolled) => update({ isScrolled }),
    scrollRoot: null,
    addScrollRoot: (element) => {
      roots.add(element)
      showLastRoot()
      return () => {
        roots.delete(element)
        showLastRoot()
      }
    },
    pageTitle: null,
    setPageTitle: (pageTitle) => update({ pageTitle }),
    bottomClearance: 0,
    setBottomClearance: (bottomClearance) => update({ bottomClearance }),
  })
  return store
}

function AppShellScrollProvider({ children }: { children: React.ReactNode }) {
  const [store] = React.useState(createScrollStore)
  return (
    <AppShellScrollContext.Provider value={store}>
      {children}
    </AppShellScrollContext.Provider>
  )
}

/** The first stop in the tab order: it jumps to the content. */
function AppShellSkipLink({ fallbackId }: { fallbackId: string }) {
  const { contentTarget, mainTarget } = useAppShellScroll()
  return (
    <a
      href={`#${contentTarget ?? mainTarget ?? fallbackId}`}
      data-slot="app-shell-skip-link"
      className="cn-app-shell-skip-link sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:z-50"
    >
      Skip to content
    </a>
  )
}

// F6 and ⇧F6 move focus between the shell's regions, as in browsers and
// editors: sidebar, tab strip, content, open panels.
const REGIONS = [
  '[data-slot="sidebar-container"]',
  // A strip in a panel's header is reached with its panel.
  '[data-slot="tab-strip"]:not([data-slot="app-shell-panel"] *)',
  '[data-slot="app-shell-content"]',
  '[data-slot="app-shell-panel"][data-state="open"]',
].join(", ")

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]'

function focusRegion(region: HTMLElement) {
  if (region.dataset.slot === "app-shell-content") {
    region.focus()
    return
  }
  const target =
    region.querySelector<HTMLElement>('[tabindex="0"][role="tab"]') ??
    region.querySelector<HTMLElement>(FOCUSABLE)
  ;(target ?? region).focus()
}

function AppShellRegionShortcuts() {
  const move = (direction: 1 | -1) => (event: KeyboardEvent) => {
    const root =
      event.target instanceof Element
        ? event.target.closest('[data-slot="app-shell"]')
        : null
    const shell = root ?? document.querySelector('[data-slot="app-shell"]')
    if (!shell) return
    const regions = Array.from(
      shell.querySelectorAll<HTMLElement>(REGIONS)
    ).filter(
      (region) =>
        region.getClientRects().length > 0 && !region.closest("[inert]")
    )
    if (regions.length === 0) return
    const current = regions.findIndex(
      (region) =>
        document.activeElement instanceof Node &&
        region.contains(document.activeElement)
    )
    const next =
      regions[(current + direction + regions.length) % regions.length]
    if (next) focusRegion(next)
  }
  useShellShortcut(
    {
      id: "shell.next-region",
      keys: "F6",
      label: "Next region",
      allowInInputs: true,
    },
    move(1)
  )
  useShellShortcut(
    {
      id: "shell.previous-region",
      keys: "shift+F6",
      label: "Previous region",
      allowInInputs: true,
    },
    move(-1)
  )
  return null
}

// MARK: Shortcut hooks

/**
 * Registers a shortcut with the nearest AppShell. Outside a shell it does
 * nothing, so components that use it still work on their own.
 */
function useShellShortcut(
  shortcut: ShellShortcut & { enabled?: boolean },
  handler: (event: KeyboardEvent) => void
) {
  const shell = useOptionalAppShell()
  const registry = shell?.shortcuts
  const { id, keys, webKeys, label, allowInInputs, enabled = true } = shortcut
  const latest = React.useRef({ handler, when: shortcut.when })
  React.useLayoutEffect(() => {
    latest.current = { handler, when: shortcut.when }
  })
  React.useEffect(() => {
    if (!registry || !enabled || keys === null) return
    return registry.register({
      id,
      keys,
      webKeys,
      label,
      allowInInputs,
      when: (event) => latest.current.when?.(event) ?? true,
      handler: (event) => latest.current.handler(event),
    })
  }, [registry, id, keys, webKeys, label, allowInInputs, enabled])
}

/** The label for a shortcut where the app runs ("⇧⌘T", "Ctrl+Shift+T"). */
function useShortcutLabel(shortcut: Pick<ShellShortcut, "keys" | "webKeys">) {
  const shell = useOptionalAppShell()
  const platform = useShortcutPlatform()
  const keys = resolveKeys(shortcut, shell?.isDesktop ?? false)
  return keys ? formatShortcut(parseShortcut(keys), platform) : null
}

/** Every shortcut registered in the shell, for a command palette. */
function useShellShortcuts() {
  const shell = useAppShell()
  const entries = React.useSyncExternalStore(
    shell.shortcuts.subscribe,
    shell.shortcuts.entries,
    shell.shortcuts.entries
  )
  return React.useMemo(
    () =>
      entries.flatMap((entry) => {
        const keys = resolveKeys(entry, shell.isDesktop)
        if (!keys || !entry.label) return []
        return [
          {
            id: entry.id ?? entry.label,
            label: entry.label,
            keys: formatShortcut(parseShortcut(keys), shell.platform),
          },
        ]
      }),
    [entries, shell.isDesktop, shell.platform]
  )
}

function ShortcutKbd({
  shortcut,
}: {
  shortcut: Pick<ShellShortcut, "keys" | "webKeys">
}) {
  const label = useShortcutLabel(shortcut)
  return label ? <Kbd className="cn-app-shell-kbd">{label}</Kbd> : null
}

// MARK: Titlebar

/** The inset card's top margin is outside the header's drag region. */
function AppShellFrameDragRegion() {
  const dragRegion = useDragRegionProps()
  return (
    <div
      aria-hidden="true"
      data-slot="app-shell-frame-drag-region"
      {...dragRegion}
      className="cn-app-shell-frame-drag-region absolute inset-x-0 top-0 hidden"
    />
  )
}

/** A full-width row above everything: pass it as AppShell's `titlebar`. */
function AppShellTitlebar({
  className,
  ...props
}: React.ComponentProps<"header">) {
  const dragRegion = useDragRegionProps()
  return (
    <header
      data-slot="app-shell-titlebar"
      {...dragRegion}
      className={cn(
        "cn-app-shell-titlebar flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/**
 * Desktop apps: the sidebar toggle in the window's top band, beside the
 * traffic lights on macOS, where the system's own sidebars keep it. It stays
 * put while the sidebar collapses; on phones the header has it instead.
 */
function AppShellWindowToggle() {
  const { isMobile } = useSidebar()
  if (isMobile) return null
  return (
    <div
      data-slot="app-shell-window-toggle"
      className="cn-app-shell-window-toggle pointer-events-none absolute top-0 z-20 hidden items-center min-[768px]:group-has-[>[data-slot=sidebar-wrapper]>[data-slot=sidebar][data-state]]/app-shell:flex"
    >
      <SidebarTrigger className="pointer-events-auto" />
    </div>
  )
}

// MARK: Main column

function AppShellMain({
  id,
  className,
  style,
  ...props
}: React.ComponentProps<typeof SidebarInset>) {
  const {
    contentId,
    isMainCovered,
    expandedPanel,
    floating,
    hasPinnedTrigger,
  } = useAppShell()
  // One that floats is as large as it gets over the column.
  const isAside = expandedPanel !== null && !floating[expandedPanel]
  const { bottomClearance, setMainTarget } = useAppShellScroll()
  // A canvas or an editor fills the column itself, so "Skip to content" leads
  // here when no content registered.
  const mainId = id ?? `${contentId}-main`
  React.useLayoutEffect(() => {
    setMainTarget(mainId)
    return () => setMainTarget(null)
  }, [mainId, setMainTarget])
  return (
    <SidebarInset
      id={mainId}
      data-app-shell-main=""
      data-pinned-toggle={hasPinnedTrigger ? "" : undefined}
      // An expanded panel has the column's room. Its page stays mounted, with
      // its scroll and drafts, and gives up its width.
      data-aside={isAside ? "" : undefined}
      inert={isMainCovered || isAside}
      className={cn(
        "cn-app-shell-main min-h-0 min-w-0 overflow-hidden data-aside:grow-0",
        className
      )}
      // A sub sidebar that is a phone's page scrolls clear of the bar too.
      style={
        {
          "--app-shell-bottom-clearance": `${bottomClearance}px`,
          ...style,
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

function AppShellHeader({
  trigger = "auto",
  className,
  children,
  ...props
}: React.ComponentProps<"header"> & {
  /**
   * The sidebar toggle at the start. `auto` shows it while the sidebar is
   * collapsed and always on phones, where the sidebar opens from its side from
   * here, whether or not a bottom bar shows. In a desktop window the toggle in
   * the window's top band covers the collapsed case.
   */
  trigger?: "auto" | "always" | "never"
}) {
  const { state } = useSidebar()
  const { window: shellWindow } = useAppShell()
  const { isScrolled } = useAppShellScroll()
  const dragRegion = useDragRegionProps()
  const hasWindowToggle =
    shellWindow !== null && shellWindow.controls !== "none"
  // The sidebar uses the viewport, including when the shell is embedded.
  const isPhoneOnly =
    trigger === "auto" && (state === "expanded" || hasWindowToggle)

  return (
    <header
      data-slot="app-shell-header"
      data-scrolled={isScrolled ? "" : undefined}
      {...dragRegion}
      className={cn(
        "cn-app-shell-header flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {trigger !== "never" && (
        <SidebarTrigger
          data-phone-only={isPhoneOnly ? "" : undefined}
          className="cn-app-shell-header-trigger min-[768px]:data-phone-only:hidden"
        />
      )}
      {children}
    </header>
  )
}

type AppShellBreadcrumbItem = {
  label: React.ReactNode
  href?: string
  onSelect?: () => void
}

type RenderLink = (item: AppShellBreadcrumbItem) => React.ReactElement

const renderAnchor: RenderLink = (item) => <a href={item.href}>{item.label}</a>

function BreadcrumbCrumb({
  item,
  renderLink,
}: {
  item: AppShellBreadcrumbItem
  renderLink: RenderLink
}) {
  if (!item.href && !item.onSelect) {
    return <span className="cn-app-shell-breadcrumb-text">{item.label}</span>
  }
  if (!item.href) {
    return (
      <BreadcrumbLink render={<button type="button" onClick={item.onSelect} />}>
        {item.label}
      </BreadcrumbLink>
    )
  }
  return <BreadcrumbLink render={renderLink(item)}>{item.label}</BreadcrumbLink>
}

function BreadcrumbMenuItems({
  items,
  renderLink,
}: {
  items: AppShellBreadcrumbItem[]
  renderLink: RenderLink
}) {
  return (
    <DropdownMenuGroup>
      {getKeyedBreadcrumbs(items).map(({ item, key }) => (
        <DropdownMenuItem
          key={key}
          render={item.href ? renderLink(item) : undefined}
          onClick={item.onSelect}
        >
          {item.label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuGroup>
  )
}

function AppShellBreadcrumb({
  items,
  maxItems = 4,
  renderLink = renderAnchor,
  className,
  ...props
}: React.ComponentProps<"nav"> & {
  /** Root first; the last item is the current page. */
  items: AppShellBreadcrumbItem[]
  /** More items than this fold the middle ones into a menu. Default 4. */
  maxItems?: number
  /** Returns the link element for an item, without children (a router Link). */
  renderLink?: RenderLink
}) {
  const { pageTitle } = useAppShellScroll()
  const current = items.at(-1)
  const parents = items.slice(0, -1)
  const { leading, folded, trailing } = foldBreadcrumbs(parents, maxItems - 1)
  const showsTitle = pageTitle !== null

  return (
    <div
      data-slot="app-shell-breadcrumb"
      data-title={showsTitle ? "" : undefined}
      className={cn(
        "cn-app-shell-breadcrumb relative grid min-w-0 flex-1 items-center",
        className
      )}
    >
      <Breadcrumb
        className="cn-app-shell-breadcrumb-trail col-start-1 row-start-1 min-w-0"
        aria-hidden={showsTitle || undefined}
        {...props}
      >
        {/* Tablets and up: the trail, with the middle folded. */}
        <BreadcrumbList className="cn-app-shell-breadcrumb-list flex-nowrap @max-[48rem]/app-shell:hidden">
          {getKeyedBreadcrumbs([
            ...leading,
            ...(folded.length ? [null] : []),
            ...trailing,
          ]).map(({ item, key }) => (
            <React.Fragment key={key}>
              <BreadcrumbItem>
                {item ? (
                  <BreadcrumbCrumb item={item} renderLink={renderLink} />
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      className="cn-app-shell-breadcrumb-fold"
                      aria-label="Show more"
                    >
                      <BreadcrumbEllipsis />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <BreadcrumbMenuItems
                        items={folded}
                        renderLink={renderLink}
                      />
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </React.Fragment>
          ))}
          {current && (
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">
                {current.label}
              </BreadcrumbPage>
            </BreadcrumbItem>
          )}
        </BreadcrumbList>
        {/* Phones: only the current page; it opens a menu of its parents. */}
        <BreadcrumbList className="cn-app-shell-breadcrumb-list flex-nowrap @min-[48rem]/app-shell:hidden">
          {current && (
            <BreadcrumbItem className="min-w-0">
              {parents.length > 0 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="cn-app-shell-breadcrumb-current">
                    <BreadcrumbPage className="truncate">
                      {current.label}
                    </BreadcrumbPage>
                    <IconPlaceholder
                      lucide="ChevronDownIcon"
                      tabler="IconChevronDown"
                      hugeicons="ArrowDown01Icon"
                      phosphor="CaretDownIcon"
                      remixicon="RiArrowDownSLine"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <BreadcrumbMenuItems
                      items={[...parents].reverse()}
                      renderLink={renderLink}
                    />
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <BreadcrumbPage className="truncate">
                  {current.label}
                </BreadcrumbPage>
              )}
            </BreadcrumbItem>
          )}
        </BreadcrumbList>
      </Breadcrumb>
      {/* Once the page's own title scrolls away, it takes the trail's place. */}
      <span
        data-slot="app-shell-breadcrumb-title"
        aria-hidden={!showsTitle || undefined}
        className="cn-app-shell-breadcrumb-title col-start-1 row-start-1 min-w-0 truncate"
      >
        {pageTitle}
      </span>
    </div>
  )
}

/**
 * The page's heading. When it scrolls out of view, the header's breadcrumb
 * shows it instead.
 */
function AppShellPageTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"h1">) {
  const { scrollRoot, setPageTitle } = useAppShellScroll()
  const ref = React.useRef<HTMLHeadingElement>(null)
  const titleRef = React.useRef(children)
  React.useLayoutEffect(() => {
    titleRef.current = children
  })

  React.useEffect(() => {
    const element = ref.current
    if (!element || !scrollRoot) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        setPageTitle(entry.isIntersecting ? null : titleRef.current)
      },
      { root: scrollRoot }
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      setPageTitle(null)
    }
  }, [scrollRoot, setPageTitle])

  return (
    <h1
      ref={ref}
      data-slot="app-shell-page-title"
      className={cn("cn-app-shell-page-title", className)}
      {...props}
    >
      {children}
    </h1>
  )
}

type AppShellAction = {
  id: string
  label: string
  icon?: IconLike
  onSelect: () => void
  shortcut?: string
  disabled?: boolean
}

function ActionShortcut({ action }: { action: AppShellAction }) {
  useShellShortcut(
    {
      id: `action.${action.id}`,
      keys: action.shortcut ?? null,
      label: action.label,
      enabled: !action.disabled,
    },
    action.onSelect
  )
  return null
}

/**
 * Header actions, described once. Tablets and up get buttons; phones get one
 * menu, and the primary action becomes a floating button. A `menu` (the page's
 * settings and rare actions) keeps that ellipsis on every width; on phones the
 * folded actions come first in it, so the header never shows two.
 */
function AppShellHeaderActions({
  actions = [],
  primaryAction,
  menu,
  menuLabel = "Page options",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  actions?: AppShellAction[]
  primaryAction?: AppShellAction
  /** Menu items for the page: groups of settings, then rare actions. */
  menu?: React.ReactNode
  /** The name of the page menu's ellipsis button. */
  menuLabel?: string
}) {
  const shell = useOptionalAppShell()
  const headerMenu = getHeaderMenu({
    size: shell?.size ?? null,
    actionCount: actions.length,
    hasPageMenu: menu !== undefined && menu !== null,
  })
  return (
    <div
      data-slot="app-shell-header-actions"
      className={cn(
        "cn-app-shell-header-actions flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {[...actions, ...(primaryAction ? [primaryAction] : [])].map((action) => (
        <ActionShortcut key={action.id} action={action} />
      ))}
      {actions.map((action) =>
        action.icon ? (
          <Tooltip key={action.id}>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={action.label}
                  disabled={action.disabled}
                  onClick={action.onSelect}
                  className="@max-[48rem]/app-shell:hidden"
                />
              }
            >
              <IconSlot icon={action.icon} />
            </TooltipTrigger>
            <TooltipContent>
              {action.label}
              {action.shortcut && (
                <ShortcutKbd shortcut={{ keys: action.shortcut }} />
              )}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            key={action.id}
            variant="ghost"
            size="sm"
            disabled={action.disabled}
            onClick={action.onSelect}
            className="@max-[48rem]/app-shell:hidden"
          >
            {action.label}
          </Button>
        )
      )}
      {primaryAction && (
        <Button
          size="sm"
          disabled={primaryAction.disabled}
          onClick={primaryAction.onSelect}
          className="@max-[48rem]/app-shell:hidden"
        >
          {primaryAction.icon && <IconSlot icon={primaryAction.icon} />}
          {primaryAction.label}
        </Button>
      )}
      {headerMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={headerMenu.hasPageMenu ? menuLabel : "More actions"}
                className={cn(
                  !headerMenu.isOnEveryWidth && "@min-[48rem]/app-shell:hidden"
                )}
              />
            }
          >
            <IconPlaceholder
              lucide="EllipsisIcon"
              tabler="IconDots"
              hugeicons="MoreHorizontalCircle01Icon"
              phosphor="DotsThreeIcon"
              remixicon="RiMoreLine"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="cn-app-shell-header-menu">
            {headerMenu.hasActions && (
              <DropdownMenuGroup>
                {actions.map((action) => (
                  <DropdownMenuItem
                    key={action.id}
                    disabled={action.disabled}
                    onClick={action.onSelect}
                  >
                    <IconSlot icon={action.icon} />
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            )}
            {headerMenu.hasActions && headerMenu.hasPageMenu && (
              <DropdownMenuSeparator />
            )}
            {headerMenu.hasPageMenu && menu}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {primaryAction && <PrimaryActionPublisher action={primaryAction} />}
    </div>
  )
}

/** Phones: the primary action joins the bottom bar as its prominent action. */
function PrimaryActionPublisher({ action }: { action: AppShellAction }) {
  const store = React.use(AppShellBottomBarContext)
  React.useLayoutEffect(() => {
    store?.setPrimary(action)
  })
  React.useLayoutEffect(() => {
    if (!store) return
    return () => store.setPrimary(null)
  }, [store])
  return null
}

/**
 * The page's scroller: the only one in the main column, unless a page opens
 * over another that stays mounted. Give the one on top its own `id`.
 */
function AppShellContent({
  id,
  size,
  className,
  onScroll,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /**
   * Centres the page in a column of this width, with the page's padding. Left
   * out, the page has the column's full width, for tables, boards and editors.
   */
  size?: AppShellContentSize
}) {
  const { contentId } = useAppShell()
  const { isScrolled, setIsScrolled, addScrollRoot, bottomClearance } =
    useAppShellScroll()
  usePointerFocus()
  const targetId = id ?? contentId
  const ref = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    if (ref.current) return addScrollRoot(ref.current)
  }, [addScrollRoot, targetId])
  return (
    <div
      ref={ref}
      id={targetId}
      tabIndex={-1}
      data-slot="app-shell-content"
      data-content-size={size}
      onScroll={(event) => {
        onScroll?.(event)
        const scrolled = event.currentTarget.scrollTop > 0
        if (scrolled !== isScrolled) setIsScrolled(scrolled)
      }}
      className={cn(
        "cn-app-shell-content relative min-h-0 flex-1 overflow-y-auto outline-none",
        className
      )}
      style={
        bottomClearance > 0
          ? { scrollPaddingBottom: bottomClearance, ...style }
          : style
      }
      {...props}
    >
      {children}
      {/* The page's end scrolls clear of the phone's floating bar. */}
      {bottomClearance > 0 && (
        <div
          aria-hidden
          data-slot="app-shell-bottom-clearance"
          className="shrink-0 @min-[48rem]/app-shell:hidden"
          style={{ height: bottomClearance }}
        />
      )}
    </div>
  )
}

/**
 * The status bar: a row on the frame under the main column and the panels.
 * Place it in AppShell, after them. Fill it with ghost `size="sm"` buttons
 * and text; phones hide it.
 */
function AppShellStatusBar({
  className,
  ...props
}: React.ComponentProps<"footer">) {
  return (
    <footer
      data-slot="app-shell-status-bar"
      className={cn(
        "cn-app-shell-status-bar absolute end-0 bottom-0 flex items-center",
        className
      )}
      {...props}
    />
  )
}

// MARK: Bottom nav

type BottomBarProps = {
  /** Tab names: the current one's (`active`), all (`always`) or none (`never`). */
  labels?: "active" | "always" | "never"
  /** `scroll`: the tabs fold into the current one while the page scrolls down. */
  minimize?: "never" | "scroll"
  className?: string
  children?: React.ReactNode
}

/**
 * The phone's tab bar: the app's places, as AppShellBottomNavItems (or
 * AppNavBottomBar, built from the sidebar's navigation), with an
 * AppShellBottomNavMore for the rest and, optionally, a BottomNavSearch. It
 * hides itself from tablets up. Render it once, in the root layout: the shell
 * draws one bar for the whole app, so it stays put between pages, and a page
 * that brings its own AppShellBottomBar reshapes it.
 */
function AppShellBottomNav({
  labels,
  minimize,
  className,
  children,
  "aria-label": label = "Main",
  ...navProps
}: BottomBarProps &
  Omit<React.ComponentProps<"nav">, "children" | "className" | "ref">) {
  const scene: BottomBarScene = {
    kind: "nav",
    content: children,
    label,
    labels,
    minimize,
    className,
    navProps,
  }
  const { isInShell, isHosted } = useBottomBarScene(scene)
  if (!isInShell) {
    return (
      <BottomNav
        aria-label={label}
        labels={labels}
        className={className}
        {...navProps}
      >
        {children}
      </BottomNav>
    )
  }
  if (isHosted) return null
  return <BottomBarSurface scene={scene} primary={null} />
}

/**
 * A page's own bar on phones, in the tabs' place while the page is mounted:
 * Bottom Nav parts (BottomNavGroup, BottomNavAction, BottomNavSearch,
 * BottomNavSpacer). The bar reshapes from the tabs into it and back. Use it
 * for a detail page's actions, a selection's bulk actions or a flow's
 * Continue.
 */
function AppShellBottomBar({
  labels,
  className,
  children,
  "aria-label": label = "Page actions",
  ...navProps
}: Omit<BottomBarProps, "minimize"> &
  Omit<React.ComponentProps<"nav">, "children" | "className" | "ref">) {
  const scene: BottomBarScene = {
    kind: "page",
    content: children,
    label,
    labels,
    className,
    navProps,
  }
  const { isInShell, isHosted } = useBottomBarScene(scene)
  if (!isInShell) {
    return (
      <BottomNav
        aria-label={label}
        labels={labels}
        className={className}
        {...navProps}
      >
        {children}
      </BottomNav>
    )
  }
  if (isHosted) return null
  return <BottomBarSurface scene={scene} primary={null} />
}

/** The shell's one bar: the page's scene if it has one, else the tabs. */
function AppShellBottomBarHost() {
  const store = React.use(AppShellBottomBarContext)
  const snapshot = useBottomBarSnapshot(store, (value) => value)
  React.useLayoutEffect(() => {
    if (!store) return
    store.setHostReady(true)
    return () => store.setHostReady(false)
  }, [store])
  const page = snapshot.scenes.findLast((entry) => entry.scene.kind === "page")
  const nav = snapshot.scenes.findLast((entry) => entry.scene.kind === "nav")
  const scene = page?.scene ?? nav?.scene ?? null
  // A page's own bar says what its actions are; with the tabs, the page's
  // primary action takes the trailing end.
  return (
    <BottomBarSurface scene={scene} primary={page ? null : snapshot.primary} />
  )
}

/** Gaps and insets the bar's fit is measured with, in px. */
const BAR_GEOMETRY = { item: 40, gap: 8, padding: 4, innerGap: 2, edge: 12 }

function countTabs(content: React.ReactNode) {
  return React.Children.toArray(content).filter(
    (child) =>
      React.isValidElement(child) &&
      typeof child.type !== "string" &&
      !(child.type as { bottomNavPart?: string }).bottomNavPart
  ).length
}

function hasSearchPart(content: React.ReactNode) {
  return React.Children.toArray(content).some(
    (child) =>
      React.isValidElement(child) &&
      typeof child.type !== "string" &&
      (child.type as { bottomNavPart?: string }).bottomNavPart === "search"
  )
}

function BottomBarSurface({
  scene,
  primary,
}: {
  scene: BottomBarScene | null
  primary: AppShellAction | null
}) {
  const shell = useOptionalAppShell()
  const scroll = useOptionalAppShellScroll()
  const { openMobile } = useSidebar()
  const barRef = React.useRef<HTMLDivElement>(null)
  const navRef = React.useRef<HTMLElement>(null)
  const [scrolledAway, setScrolledAway] = useBottomNavScroll(
    scroll?.scrollRoot ?? null,
    {
      enabled: scene?.minimize === "scroll",
    }
  )
  const content = scene?.content ?? null
  const tabCount = countTabs(content)
  // Too many clusters for the phone's width: the tabs fold into the current one.
  const fit = getBottomNavFit({
    ...BAR_GEOMETRY,
    width: (shell?.width ?? 0) - 2 * BAR_GEOMETRY.edge,
    tabCount,
    actionCount: primary ? 1 : 0,
    hasSearch: hasSearchPart(content),
  })
  const isCrowded = (shell?.width ?? 0) > 0 && fit.areTabsCollapsed
  const presence = getBottomNavPresence({
    isClaimed: shell?.isMainCovered ?? false,
    isEmpty: scene === null && primary === null,
    isKeyboardOpen: false,
    mode: "expanded",
  })
  // A sidebar that opens over or beside the page takes the bar with it.
  const isHidden = presence !== "shown" || openMobile

  // How far the bar reaches up, for the page's end to scroll clear of it.
  const setBottomClearance = scroll?.setBottomClearance
  React.useLayoutEffect(() => {
    const bar = barRef.current
    const nav = navRef.current
    if (!bar || !nav || !setBottomClearance) return
    if (isHidden) {
      setBottomClearance(0)
      return
    }
    const measure = () =>
      setBottomClearance(
        Math.max(
          Math.round(
            bar.getBoundingClientRect().bottom - nav.getBoundingClientRect().top
          ),
          0
        )
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(nav)
    return () => {
      observer.disconnect()
      setBottomClearance(0)
    }
  }, [isHidden, setBottomClearance])

  return (
    <div
      ref={barRef}
      data-slot="app-shell-bottom-nav"
      data-hidden={isHidden ? "" : undefined}
      inert={isHidden}
      className="cn-app-shell-bottom-nav pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center @min-[48rem]/app-shell:hidden"
    >
      <div
        aria-hidden
        data-slot="app-shell-bottom-nav-fade"
        className="cn-app-shell-bottom-nav-fade absolute inset-x-0 bottom-0"
        style={{ height: scroll?.bottomClearance }}
      />
      <BottomNav
        {...scene?.navProps}
        ref={navRef}
        aria-label={scene?.label ?? "Main"}
        labels={scene?.labels}
        minimized={scrolledAway || isCrowded}
        onMinimizedChange={(minimized) => {
          if (!minimized) setScrolledAway(false)
        }}
        className={cn(
          "cn-app-shell-bottom-nav-bar pointer-events-auto",
          scene?.className
        )}
      >
        {React.Children.toArray(content)}
        {primary && (
          <BottomBarPrimary key="primary" action={primary} prominent />
        )}
      </BottomNav>
    </div>
  )
}

function BottomBarPrimary({
  action,
}: {
  action: AppShellAction
  /** Read by the bar: a prominent action alone is a tinted circle. */
  prominent: true
}) {
  return (
    <BottomNavAction
      data-slot="app-shell-fab"
      prominent
      label={action.label}
      disabled={action.disabled}
      onClick={action.onSelect}
      icon={
        action.icon ? (
          <IconSlot icon={action.icon} />
        ) : (
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
          />
        )
      }
    />
  )
}
BottomBarPrimary.bottomNavPart = "action" as const

/** Scrolls the page back to its top, as pressing the current tab again does. */
function useScrollToTop() {
  const scroll = useOptionalAppShellScroll()
  const scrollRoot = scroll?.scrollRoot ?? null
  return React.useCallback(() => {
    if (!scrollRoot) return
    scrollRoot.scrollTo({ top: 0, behavior: getScrollBehavior(scrollRoot) })
  }, [scrollRoot])
}

/**
 * A tab of the phone's bar: a place in the app. The current one opens to
 * show its name; pressing it again scrolls its page to the top. `badge` marks
 * the icon with a dot (`true`) or a count. Compose a router's link with
 * `render`.
 */
function AppShellBottomNavItem({
  icon,
  label,
  isActive = false,
  badge,
  onReselect,
  ...props
}: Omit<
  React.ComponentProps<typeof BottomNavLink>,
  "icon" | "active" | "label"
> & {
  icon?: IconLike
  label: string
  isActive?: boolean
}) {
  const scrollToTop = useScrollToTop()
  return (
    <BottomNavLink
      data-slot="app-shell-bottom-nav-item"
      active={isActive}
      icon={<IconSlot icon={icon} />}
      label={label}
      badge={badge}
      onReselect={onReselect ?? scrollToTop}
      {...props}
    />
  )
}

/**
 * An opt-in More tab that opens the sidebar too (revealed from its side),
 * for apps that want it under the thumb. The header's toggle stays either way.
 * `active` lights it for a page only the sidebar reaches.
 */
function AppShellBottomNavMore({
  label = "More",
  active = false,
  icon,
  onClick,
  ...props
}: Omit<React.ComponentProps<typeof BottomNavItem>, "icon" | "label"> & {
  label?: string
  icon?: IconLike
}) {
  const { setOpenMobile, openMobile } = useSidebar()
  return (
    <BottomNavItem
      label={label}
      active={active}
      aria-expanded={openMobile}
      icon={
        icon ? (
          <IconSlot icon={icon} />
        ) : (
          <IconPlaceholder
            lucide="EllipsisIcon"
            tabler="IconDots"
            hugeicons="MoreHorizontalCircle01Icon"
            phosphor="DotsThreeIcon"
            remixicon="RiMoreLine"
          />
        )
      }
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) setOpenMobile(true)
      }}
      {...props}
    />
  )
}

// MARK: Panels

type AppShellPanelView = {
  value: string
  label: string
  icon?: IconLike
  /** A count or a short word after the tab's label ("3", "New"). */
  badge?: number | string
  /** Shows this view (opening the panel). */
  shortcut?: string
  /**
   * The view this one opens from: a file under Changes, a run under Checks. It
   * has no tab; AppShellPanelBack goes back to its parent, and a reload opens
   * the parent.
   */
  parent?: string
}

/** The space already claimed by other open panels. */
function getOtherPanelsWidth(
  panels: Record<string, PanelState>,
  panelId: string
) {
  return Object.entries(panels)
    .filter(([otherId, other]) => otherId !== panelId && other.open)
    .reduce((total, [, other]) => total + other.width, 0)
}

// Until ResizeObserver publishes the shell and sidebar widths, CSS knows
// both. At exactly the minimum the panel still fits, like getPanelPlacement.
function getInitialPanelStyle(
  shell: AppShellContextValue,
  id: string,
  width: number
) {
  if (shell.size !== null) return
  const minimum =
    shell.minMainWidth + width + getOtherPanelsWidth(shell.panels, id)
  return {
    "--app-shell-panel-fit": `clamp(0, 1 + sign(100cqw - max(${shell.breakpoints.tablet}px, ${minimum}px + var(--app-shell-sidebar-gap))), 1)`,
  }
}

type PanelContextValue = {
  id: string
  domId: string
  label: string
  side: "left" | "right"
  views: AppShellPanelView[]
  placement: PanelPlacement
  panel: PanelState
  /** The view showing, when the panel has views. */
  view: AppShellPanelView | undefined
  isExpanded: boolean
  setExpanded: (isExpanded: boolean) => void
  minWidth: number
  /** The most the panel takes. Its handle stops sooner when the shell is narrow. */
  maxWidth: number
  defaultWidth: number
  setOpen: (open: boolean) => void
  setWidth: (width: number) => void
  reveal: (view: string) => void
  elementRef: React.RefObject<HTMLElement | null>
}

const PanelContext = React.createContext<PanelContextValue | null>(null)

function usePanel() {
  const context = React.useContext(PanelContext)
  if (!context) {
    throw new Error("Panel parts must be used within an AppShellPanel.")
  }
  return context
}

const NO_PARENTS: PanelViewParents = {}
const NO_VIEWS: AppShellPanelView[] = []

function getPanelDomId(id: string) {
  return `app-shell-panel-${id}`
}

/** A panel's state and controls, from anywhere inside the shell. */
function useShellPanel(id: string) {
  return usePanelControl(id, FALLBACK_PANEL)
}

function usePanelControl(id: string, defaults: PanelState) {
  const shell = useAppShell()
  const config = shell.configs[id]
  const saved = shell.panels[id] ?? config?.defaults ?? defaults
  const isFloating = shell.floating[id] ?? false
  const open = isFloating ? (shell.floatingOpen[id] ?? false) : saved.open
  const width = config
    ? Math.max(config.minWidth, Math.min(config.maxWidth, saved.width))
    : saved.width
  const isExpanded = open && shell.expandedPanel === id
  const rootView = getRootPanelView(config?.parents ?? NO_PARENTS, saved.view)
  const { updatePanel, setPanelExpanded } = shell
  const actions = React.useMemo(
    () => ({
      setOpen: (next: boolean) =>
        updatePanel(id, (panel) => ({ ...panel, open: next })),
      toggle: () =>
        updatePanel(id, (panel) => ({ ...panel, open: !panel.open })),
      /** Shows a view; selecting the view already showing closes the panel. */
      select: (view: string) =>
        updatePanel(id, (panel) => selectPanelView(panel, view)),
      /** Shows a view, opening the panel. Never closes it. */
      reveal: (view: string) =>
        updatePanel(id, (panel) => revealPanelView(panel, view)),
      /** Gives the panel the main column's room, opening it, or gives it back. */
      setExpanded: (next: boolean) => setPanelExpanded(id, next),
    }),
    [id, updatePanel, setPanelExpanded]
  )
  return React.useMemo(
    () => ({
      open,
      view: saved.view,
      /** The view whose tab is lit: `view`, or the one it was opened from. */
      rootView,
      /** The panel has the main column's room as well as its own. */
      isExpanded,
      width,
      label: config?.label ?? id,
      shortcut: config?.shortcut ?? null,
      side: config?.side ?? null,
      isFloating,
      domId: getPanelDomId(id),
      ...actions,
    }),
    [
      id,
      open,
      saved.view,
      rootView,
      isExpanded,
      width,
      config?.label,
      config?.shortcut,
      config?.side,
      isFloating,
      actions,
    ]
  )
}

function PanelViewShortcut({
  panelId,
  view,
}: {
  panelId: string
  view: AppShellPanelView
}) {
  const { select } = useShellPanel(panelId)
  useShellShortcut(
    {
      id: `panel.${panelId}.${view.value}`,
      keys: view.shortcut ?? null,
      label: `Show ${view.label}`,
    },
    () => select(view.value)
  )
  return null
}

type AppShellPanelProps = Omit<React.ComponentProps<"aside">, "id"> & {
  id: string
  /** Names the panel for assistive tech, tooltips and its sheet title. */
  label: string
  side?: "left" | "right"
  /** Views the header's AppShellPanelTabs switches between. */
  views?: AppShellPanelView[]
  defaultOpen?: boolean
  defaultView?: string
  defaultWidth?: number
  minWidth?: number
  maxWidth?: number
  /** On phones: a bottom drawer, the whole screen, or not shown. */
  mobile?: PanelMobile
  /** Toggles the panel. Default ⌘\\ on the right, none on the left. null: none. */
  shortcut?: string | null
  /**
   * Called when the panel opens or closes, whatever did it: its toggle, a
   * shortcut, a swipe, or a window too narrow to dock it. Clear a picked
   * record here.
   */
  onOpenChange?: (open: boolean) => void
  /** Called when another view shows. */
  onViewChange?: (view: string) => void
}

function getPanelConfig({
  label,
  side = "right",
  defaultOpen = false,
  defaultView,
  views,
  defaultWidth = 320,
  minWidth = 240,
  maxWidth = 640,
  shortcut = getDefaultPanelShortcut(side),
}: AppShellPanelProps): Omit<PanelConfig, "parents"> {
  return {
    label,
    side,
    shortcut,
    minWidth,
    maxWidth,
    defaults: {
      open: defaultOpen,
      view: defaultView ?? views?.[0]?.value ?? null,
      width: defaultWidth,
    },
  }
}

// A trigger can render before its panel. Seed both from the same props on
// the server, then let mounted panels own registration and cleanup.
function getInitialPanelConfigs(children: React.ReactNode) {
  const configs: Record<string, PanelConfig> = {}
  function visit(child: React.ReactNode) {
    if (Array.isArray(child)) {
      child.forEach(visit)
    } else if (
      React.isValidElement<{ children?: React.ReactNode }>(child) &&
      child.type === React.Fragment
    ) {
      visit(child.props.children)
    } else if (
      React.isValidElement<AppShellPanelProps>(child) &&
      child.type === AppShellPanel
    ) {
      configs[child.props.id] = {
        ...getPanelConfig(child.props),
        parents: getPanelViewParents(child.props.views ?? []),
      }
    }
  }
  visit(children)
  return configs
}

/** Reports a value once it differs from the last one reported. */
function useChangeReport<T>(
  value: T,
  isReady: boolean,
  onChange: ((value: T) => void) | undefined
) {
  const reported = React.useRef(value)
  const latest = React.useRef(onChange)
  React.useLayoutEffect(() => {
    latest.current = onChange
  })
  React.useEffect(() => {
    if (Object.is(reported.current, value)) return
    reported.current = value
    if (isReady) latest.current?.(value)
  }, [value, isReady])
}

/**
 * Opening a view from a row takes the row away, and focus with it. It moves
 * to the back button, and on the way back to the view's tab, so the keyboard
 * stays in the panel.
 */
function useViewFocus(panelDomId: string, view: string | null) {
  const hadFocus = React.useRef(false)
  const shown = React.useRef(view)
  React.useLayoutEffect(() => {
    if (shown.current === view) return
    shown.current = view
    const active = document.activeElement
    // The view left behind can stay mounted for a frame, with its row focused.
    const focusedView = active?.closest<HTMLElement>("[data-panel-view]")
    const isStranded =
      !active ||
      active === document.body ||
      (focusedView && focusedView.dataset.panelView !== view)
    if (!hadFocus.current || !isStranded) return
    document
      .getElementById(panelDomId)
      ?.querySelector<HTMLElement>(
        '[data-slot="app-shell-panel-back"], [role="tab"][aria-selected="true"]'
      )
      ?.focus({ preventScroll: true })
  }, [panelDomId, view])
  return {
    onFocusCapture: () => {
      hadFocus.current = true
    },
    onBlurCapture: (event: React.FocusEvent) => {
      // A removed element blurs towards nothing, inside the panel as well.
      if (event.relatedTarget instanceof Node) {
        hadFocus.current = event.currentTarget.contains(event.relatedTarget)
      }
    },
  }
}

function AppShellPanel({
  id,
  label,
  side,
  views = NO_VIEWS,
  defaultOpen,
  defaultView,
  defaultWidth,
  minWidth,
  maxWidth,
  mobile = "drawer",
  shortcut,
  onOpenChange,
  onViewChange,
  className,
  style,
  children,
  ...props
}: AppShellPanelProps) {
  const shell = useAppShell()
  const elementRef = React.useRef<HTMLElement | null>(null)
  // Primitive dependencies only: views is usually an inline array.
  const initialView = defaultView ?? views[0]?.value
  const parentsKey = JSON.stringify(getPanelViewParents(views))
  const parents = React.useMemo<PanelViewParents>(
    () => JSON.parse(parentsKey),
    [parentsKey]
  )
  const config = React.useMemo<PanelConfig>(
    () => ({
      ...getPanelConfig({
        id,
        label,
        side,
        shortcut,
        defaultOpen,
        defaultView: initialView,
        defaultWidth,
        minWidth,
        maxWidth,
      }),
      parents,
    }),
    [
      parents,
      id,
      label,
      side,
      shortcut,
      defaultOpen,
      initialView,
      defaultWidth,
      minWidth,
      maxWidth,
    ]
  )
  const { defaults } = config
  const { registerPanel } = shell
  React.useLayoutEffect(
    () => registerPanel(id, config),
    [registerPanel, id, config]
  )

  const control = usePanelControl(id, defaults)
  const panelWidth = Math.max(
    config.minWidth,
    Math.min(config.maxWidth, control.width)
  )

  useShellShortcut(
    {
      id: `panel.${id}.toggle`,
      keys: config.shortcut,
      label: `Toggle ${label}`,
      allowInInputs:
        config.shortcut !== null && isChordShortcut(config.shortcut),
    },
    control.toggle
  )

  // Where the panel sits and how wide it may grow follow the shell's width,
  // which changes on every pixel of a resize: each is worked out from the
  // store, and the panel renders when the answer changes.
  const store = useAppShellStore()
  const placement = useTrackedSelector(store, (value) =>
    value.size === null
      ? "inline"
      : getPanelPlacement({
          shellWidth: value.width,
          occupiedWidth:
            value.sidebarWidth + getOtherPanelsWidth(value.panels, id),
          panelWidth,
          minMainWidth: value.minMainWidth,
          mobile,
          breakpoints: value.breakpoints,
        })
  )

  // Floating panels never inherit the docked preference, even for the
  // first commit after measuring (before setFloating has run).
  const isOpen =
    placement === "inline" ? control.open : (shell.floatingOpen[id] ?? false)
  const viewValue = control.view ?? defaults.view
  const panel = React.useMemo<PanelState>(
    () => ({ open: isOpen, view: viewValue, width: panelWidth }),
    [isOpen, viewValue, panelWidth]
  )
  const isMeasured = shell.size !== null
  useChangeReport(panel.open, isMeasured, onOpenChange)
  useChangeReport(panel.view, isMeasured, (view) => {
    if (view !== null) onViewChange?.(view)
  })
  const viewFocus = useViewFocus(control.domId, panel.view)
  // A drawer or the whole screen has no more room to take.
  const isExpanded =
    control.isExpanded &&
    panel.open &&
    (placement === "inline" || placement === "overlay")
  const { setExpanded } = control
  const collapseOnUnmount = React.useRef(setExpanded)
  React.useLayoutEffect(() => {
    collapseOnUnmount.current = setExpanded
  })
  // A page that takes its panel away leaves the main column its room.
  React.useEffect(() => () => collapseOnUnmount.current(false), [])
  const { setFloating, setCovering } = shell
  const isFloating = placement !== "inline"
  React.useLayoutEffect(() => {
    setFloating(id, isFloating)
  }, [setFloating, id, isFloating])
  const isCovering = placement === "swap" && panel.open
  React.useLayoutEffect(() => {
    setCovering(id, isCovering)
    return () => setCovering(id, false)
  }, [setCovering, id, isCovering])

  // The panel renders again once the shell is measured. The same value then,
  // or its content still streaming in would go back to its fallback.
  const { domId, setOpen, reveal } = control
  const { updatePanel } = shell
  const contextValue = React.useMemo<PanelContextValue>(
    () => ({
      id,
      domId,
      label,
      side: config.side,
      views,
      placement: placement ?? "drawer",
      panel,
      view: views.find((entry) => entry.value === panel.view),
      isExpanded,
      setExpanded,
      minWidth: config.minWidth,
      maxWidth: config.maxWidth,
      defaultWidth: defaults.width,
      setOpen,
      setWidth: (width) =>
        updatePanel(id, (current) => ({ ...current, width })),
      reveal,
      elementRef,
    }),
    [
      id,
      domId,
      label,
      config,
      views,
      placement,
      panel,
      isExpanded,
      setExpanded,
      defaults,
      setOpen,
      updatePanel,
      reveal,
    ]
  )

  const content =
    views.length > 0 ? (
      <Tabs
        value={panel.view ?? undefined}
        onValueChange={(value) => {
          if (typeof value === "string") control.reveal(value)
        }}
        className="cn-app-shell-panel-tabs-root flex min-h-0 flex-1 flex-col"
      >
        {children}
      </Tabs>
    ) : (
      children
    )

  const viewShortcuts = views.map((view) => (
    <PanelViewShortcut key={view.value} panelId={id} view={view} />
  ))

  // A sheet sits outside the shell, so it can't see the sidebar in its CSS.
  const isOverlayOpen = placement === "overlay" && panel.open
  const [isBesideInset, setIsBesideInset] = React.useState(false)
  React.useLayoutEffect(() => {
    if (!isOverlayOpen) return
    setIsBesideInset(
      document.querySelector("[data-slot=sidebar][data-variant=inset]") !== null
    )
  }, [isOverlayOpen])

  if (placement === null) return null

  const panelStyle = {
    ...getInitialPanelStyle(shell, id, panel.width),
    "--app-shell-panel-width": `${panel.width}px`,
    ...style,
  } as React.CSSProperties

  if (placement === "overlay") {
    return (
      <PanelContext.Provider value={contextValue}>
        {viewShortcuts}
        <Sheet open={panel.open} onOpenChange={control.setOpen}>
          <SheetContent
            id={control.domId}
            side={config.side}
            showCloseButton={false}
            data-app-shell-panel=""
            data-placement="overlay"
            data-expanded={isExpanded ? "" : undefined}
            data-beside-inset={isBesideInset ? "" : undefined}
            {...viewFocus}
            className={cn(
              "cn-app-shell-panel-sheet flex flex-col gap-0 p-0",
              className
            )}
            style={panelStyle}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{label}</SheetTitle>
              <SheetDescription>{label}</SheetDescription>
            </SheetHeader>
            {content}
          </SheetContent>
        </Sheet>
      </PanelContext.Provider>
    )
  }

  if (placement === "drawer") {
    return (
      <PanelContext.Provider value={contextValue}>
        {viewShortcuts}
        <Drawer open={panel.open} onOpenChange={control.setOpen}>
          <DrawerContent
            id={control.domId}
            data-app-shell-panel=""
            data-placement="drawer"
            {...viewFocus}
            className={cn("cn-app-shell-panel-drawer flex flex-col", className)}
          >
            <DrawerHeader className="sr-only">
              <DrawerTitle>{label}</DrawerTitle>
            </DrawerHeader>
            {content}
          </DrawerContent>
        </Drawer>
      </PanelContext.Provider>
    )
  }

  return (
    <PanelContext.Provider value={contextValue}>
      {viewShortcuts}
      <aside
        ref={elementRef}
        id={control.domId}
        aria-label={label}
        data-slot="app-shell-panel"
        data-side={config.side}
        data-placement={placement}
        data-state={panel.open ? "open" : "closed"}
        data-expanded={isExpanded ? "" : undefined}
        inert={!panel.open}
        hidden={placement === "swap" && !panel.open}
        {...viewFocus}
        className={cn(
          "cn-app-shell-panel group/app-shell-panel relative flex shrink-0 flex-col overflow-hidden data-expanded:grow data-[placement=inline]:w-[calc(var(--app-shell-panel-width)*var(--app-shell-panel-fit))] data-[placement=swap]:absolute data-[placement=swap]:inset-0 data-[placement=swap]:z-30 data-[placement=inline]:data-closed:w-0",
          className
        )}
        style={panelStyle}
        {...props}
      >
        <div
          data-slot="app-shell-panel-inner"
          className="cn-app-shell-panel-inner @container/app-shell-panel flex h-full min-h-0 w-full flex-col in-data-[placement=inline]:min-w-(--app-shell-panel-width)"
        >
          {content}
        </div>
        {/* In a window, a press on a drag region moves the window, and a drag
            region later in the document cancels an earlier no-drag one. The
            pinned toggle comes before this panel's header, so its spot is given
            back here, on the panel itself: the header slides under it. */}
        <span
          aria-hidden
          data-slot="app-shell-panel-trigger-guard"
          className="cn-app-shell-panel-trigger-guard pointer-events-none absolute end-0 top-0 hidden"
        />
        {placement === "inline" && panel.open && !isExpanded && (
          <AppShellPanelResizeHandle />
        )}
      </aside>
    </PanelContext.Provider>
  )
}

function AppShellPanelResizeHandle() {
  const {
    id,
    domId,
    label,
    side,
    panel,
    minWidth,
    maxWidth: panelMaxWidth,
    defaultWidth,
    setOpen,
    setWidth,
    elementRef,
  } = usePanel()
  // The handle stops where the panel would stop fitting inline, so a drag
  // never floats it. That follows the shell's width, so the handle reads it
  // and the panel doesn't render for it.
  const maxWidth = useTrackedSelector(useAppShellStore(), (value) =>
    value.size === null
      ? panelMaxWidth
      : getInlinePanelMaxWidth({
          shellWidth: value.width,
          occupiedWidth:
            value.sidebarWidth + getOtherPanelsWidth(value.panels, id),
          minWidth,
          maxWidth: panelMaxWidth,
          minMainWidth: value.minMainWidth,
        })
  )
  const drag = React.useRef<{ startX: number; startWidth: number } | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)

  // The toggle follows live too, so it holds its spot while the panel resizes.
  const preview = (width: number) => {
    const element = elementRef.current
    element?.style.setProperty("--app-shell-panel-width", `${width}px`)
    element
      ?.closest('[data-slot="app-shell"]')
      ?.querySelector<HTMLElement>(
        `[data-slot="app-shell-panel-trigger-anchor"][data-panel="${id}"]`
      )
      ?.style.setProperty("--app-shell-panel-trigger-shift", `${width}px`)
  }

  const toDelta = (clientX: number, startX: number) =>
    side === "right" ? startX - clientX : clientX - startX

  const setResizing = (isResizing: boolean) => {
    const root = elementRef.current?.closest<HTMLElement>(
      '[data-slot="app-shell"]'
    )
    if (isResizing) {
      root?.setAttribute("data-resizing", "")
      document.documentElement.style.cursor = "col-resize"
    } else {
      root?.removeAttribute("data-resizing")
      document.documentElement.style.cursor = ""
    }
  }

  return (
    <hr
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-controls={domId}
      aria-valuenow={panel.width}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      tabIndex={0}
      data-slot="app-shell-panel-resize-handle"
      data-side={side}
      data-dragging={isDragging ? "" : undefined}
      // h-auto: preflight gives an hr height 0, which would win over inset-y-0
      // and leave nothing to grab.
      className="cn-app-shell-panel-resize-handle absolute inset-y-0 z-10 h-auto touch-none border-0 outline-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { startX: event.clientX, startWidth: panel.width }
        setIsDragging(true)
        setResizing(true)
      }}
      onPointerMove={(event) => {
        const current = drag.current
        if (!current) return
        const { size, isCollapsed } = getResizedSize({
          startSize: current.startWidth,
          delta: toDelta(event.clientX, current.startX),
          min: minWidth,
          max: maxWidth,
          collapseSlop: PANEL_COLLAPSE_SLOP,
        })
        preview(isCollapsed ? minWidth : size)
        elementRef.current?.toggleAttribute("data-collapsing", isCollapsed)
      }}
      onPointerUp={(event) => {
        const current = drag.current
        drag.current = null
        setIsDragging(false)
        setResizing(false)
        elementRef.current?.removeAttribute("data-collapsing")
        if (!current) return
        const { size, isCollapsed } = getResizedSize({
          startSize: current.startWidth,
          delta: toDelta(event.clientX, current.startX),
          min: minWidth,
          max: maxWidth,
          collapseSlop: PANEL_COLLAPSE_SLOP,
        })
        if (isCollapsed) {
          preview(current.startWidth)
          setOpen(false)
          return
        }
        setWidth(size)
      }}
      onPointerCancel={() => {
        const current = drag.current
        drag.current = null
        setIsDragging(false)
        setResizing(false)
        elementRef.current?.removeAttribute("data-collapsing")
        if (current) preview(current.startWidth)
      }}
      onDoubleClick={() => {
        preview(defaultWidth)
        setWidth(defaultWidth)
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? RESIZE_STEP * 4 : RESIZE_STEP
        // The handle sits on the panel's inner edge: towards the main column
        // grows the panel.
        const grow = side === "right" ? "ArrowLeft" : "ArrowRight"
        const shrink = side === "right" ? "ArrowRight" : "ArrowLeft"
        let next: number | null = null
        if (event.key === grow)
          next = stepSize(panel.width, step, minWidth, maxWidth)
        if (event.key === shrink)
          next = stepSize(panel.width, -step, minWidth, maxWidth)
        if (event.key === "Home") next = minWidth
        if (event.key === "End") next = maxWidth
        if (next === null) return
        event.preventDefault()
        preview(next)
        setWidth(next)
      }}
    />
  )
}

function AppShellPanelHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const dragRegion = useDragRegionProps()
  return (
    <div
      data-slot="app-shell-panel-header"
      {...dragRegion}
      className={cn(
        "cn-app-shell-panel-header flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/** The panel's heading: its label, or the name of the view showing. */
function AppShellPanelTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"h2">) {
  const { label, view } = usePanel()
  return (
    <h2
      data-slot="app-shell-panel-title"
      className={cn(
        "cn-app-shell-panel-title min-w-0 flex-1 truncate",
        className
      )}
      {...props}
    >
      {children ?? view?.label ?? label}
    </h2>
  )
}

/**
 * The way out of a view opened from another one: a button to the view it came
 * from, then the open view's name, or its `children` (the file, the run). It
 * draws nothing in the other views, so it sits before AppShellPanelTabs and
 * the two take turns.
 */
function AppShellPanelBack({
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { view, views, reveal } = usePanel()
  const parent = views.find((entry) => entry.value === view?.parent)
  if (!parent) return null
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Back to ${parent.label}`}
        data-slot="app-shell-panel-back"
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented) reveal(parent.value)
        }}
        className={cn("cn-app-shell-panel-back shrink-0", className)}
        {...props}
      >
        <IconPlaceholder
          lucide="ChevronLeftIcon"
          tabler="IconChevronLeft"
          hugeicons="ArrowLeft01Icon"
          phosphor="CaretLeftIcon"
          remixicon="RiArrowLeftSLine"
        />
      </Button>
      <AppShellPanelTitle>{children}</AppShellPanelTitle>
    </>
  )
}

/**
 * The panel's views as tabs. Below 360px those with an icon show it alone. A
 * view opened from another one takes the tabs' place (AppShellPanelBack).
 */
function AppShellPanelTabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsList>) {
  const { view: shown, views } = usePanel()
  if (shown?.parent !== undefined) return null
  const tabs = views.filter((view) => view.parent === undefined)
  return (
    <TabsList
      data-slot="app-shell-panel-tabs"
      className={cn("cn-app-shell-panel-tabs min-w-0", className)}
      {...props}
    >
      {tabs.map((view) => (
        <TabsTrigger
          key={view.value}
          value={view.value}
          // The icon stands alone in a narrow panel. Says what the tab shows.
          aria-label={
            view.badge === undefined
              ? view.label
              : `${view.label} ${view.badge}`
          }
          data-icon={view.icon ? "" : undefined}
          className="cn-app-shell-panel-tab"
        >
          <IconSlot icon={view.icon} />
          {/* The space keeps "Files 3" two words, and takes no width here. */}
          <span className="cn-app-shell-panel-tab-label">{view.label} </span>
          {view.badge !== undefined && (
            <span className="cn-app-shell-panel-tab-badge tabular-nums">
              {view.badge}
            </span>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

/**
 * Gives the panel the main column's room, and gives it back. The sidebar and
 * other panels stay. A drawer or a full-screen panel is as large as it gets,
 * so there it draws nothing.
 */
function AppShellPanelExpand({
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { label, placement, isExpanded, setExpanded } = usePanel()
  if (placement === "drawer" || placement === "swap") return null
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`${isExpanded ? "Shrink" : "Expand"} ${label}`}
      data-slot="app-shell-panel-expand"
      data-state={isExpanded ? "open" : "closed"}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) setExpanded(!isExpanded)
      }}
      className={cn("cn-app-shell-panel-expand", className)}
      {...props}
    >
      {children ??
        (isExpanded ? (
          <IconPlaceholder
            lucide="MinimizeIcon"
            tabler="IconMinimize"
            hugeicons="ArrowShrinkIcon"
            phosphor="CornersInIcon"
            remixicon="RiFullscreenExitLine"
          />
        ) : (
          <IconPlaceholder
            lucide="MaximizeIcon"
            tabler="IconMaximize"
            hugeicons="ArrowExpandIcon"
            phosphor="CornersOutIcon"
            remixicon="RiFullscreenLine"
          />
        ))}
    </Button>
  )
}

function AppShellPanelClose({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { label, panel, side, setOpen } = usePanel()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Close ${label}`}
      data-slot="app-shell-panel-close"
      onClick={() => setOpen(false)}
      className={cn("cn-app-shell-panel-close", className)}
      {...props}
    >
      {children ?? <SidebarToggleIcon open={panel.open} side={side} />}
    </Button>
  )
}

/** The scrolling body of a panel without views. */
function AppShellPanelContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="app-shell-panel-content"
      className={cn(
        "cn-app-shell-panel-content min-h-0 flex-1 overflow-y-auto",
        className
      )}
      {...props}
    />
  )
}

/** One of the panel's views; shown while its tab is selected. */
function AppShellPanelView({
  className,
  value,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  const { views } = usePanel()
  const view = views.find((entry) => entry.value === value)
  return (
    <TabsContent
      value={value}
      data-slot="app-shell-panel-view"
      data-panel-view={value}
      // No tab names a view opened from another one.
      aria-label={view?.parent === undefined ? undefined : view.label}
      className={cn(
        "cn-app-shell-panel-view min-h-0 flex-1 overflow-y-auto",
        className
      )}
      {...props}
    />
  )
}

/**
 * A named part of a panel's body, with its own actions, that can fold. Its
 * spacing is its own: sections follow each other in the panel's content.
 */
function AppShellPanelSection({
  label,
  actions,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & {
  /** Its heading, which also names it for assistive tech. */
  label: React.ReactNode
  /** Small controls at the heading's end, such as an add button. */
  actions?: React.ReactNode
  /** The heading becomes a toggle that folds the content. */
  collapsible?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const labelId = React.useId()
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = !collapsible || (openProp ?? uncontrolledOpen)
  const content = (
    <div
      data-slot="app-shell-panel-section-content"
      className="cn-app-shell-panel-section-content flex min-w-0 flex-col"
    >
      {children}
    </div>
  )
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        setUncontrolledOpen(next)
        onOpenChange?.(next)
      }}
      render={
        <section
          aria-labelledby={labelId}
          {...props}
          data-slot="app-shell-panel-section"
          className={cn(
            "cn-app-shell-panel-section flex min-w-0 flex-col",
            className
          )}
        />
      }
    >
      <div
        data-slot="app-shell-panel-section-header"
        className="cn-app-shell-panel-section-header flex items-center"
      >
        <h3
          id={labelId}
          data-slot="app-shell-panel-section-label"
          className="cn-app-shell-panel-section-label min-w-0 flex-1"
        >
          {collapsible ? (
            <CollapsibleTrigger className="cn-app-shell-panel-section-toggle flex min-w-0 items-center text-start">
              <span className="truncate">{label}</span>
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
              />
            </CollapsibleTrigger>
          ) : (
            label
          )}
        </h3>
        {actions && (
          <div
            data-slot="app-shell-panel-section-actions"
            className="cn-app-shell-panel-section-actions flex shrink-0 items-center"
          >
            {actions}
          </div>
        )}
      </div>
      {collapsible ? (
        <CollapsibleContent>{content}</CollapsibleContent>
      ) : (
        content
      )}
    </Collapsible>
  )
}

/**
 * The row under a panel's body, always in view: its main action, a composer.
 * In a panel with views, `view` ties it to one of them.
 */
function AppShellPanelFooter({
  view,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** Shows with this view alone. */
  view?: string
}) {
  const { panel } = usePanel()
  if (view !== undefined && panel.view !== view) return null
  return (
    <div
      data-slot="app-shell-panel-footer"
      className={cn(
        "cn-app-shell-panel-footer flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

/** Toggles a panel, or selects one of its views (VS Code's activity bar). */
function AppShellPanelTrigger({
  panel: panelId,
  view,
  className,
  children,
  onClick,
  ...props
}: React.ComponentProps<typeof Button> & {
  panel: string
  view?: string
}) {
  const shell = useAppShell()
  const panel = useShellPanel(panelId)
  const isPressed = view ? panel.open && panel.rootView === view : panel.open
  const anchor = getPanelTriggerAnchor({
    hasView: view !== undefined,
    side: panel.side,
    // An expanded panel has the toggle's spot, and its own close takes over.
    isFloating: panel.isFloating || panel.isExpanded,
    open: panel.open,
    width: panel.width,
  })
  const { registerPinnedTrigger } = shell
  React.useLayoutEffect(
    () => (anchor.isPinned ? registerPinnedTrigger() : undefined),
    [anchor.isPinned, registerPinnedTrigger]
  )
  return (
    <span
      data-slot="app-shell-panel-trigger-anchor"
      data-panel={panelId}
      data-pinned={anchor.isPinned ? "" : undefined}
      data-state={panel.open ? "open" : "closed"}
      style={
        {
          ...getInitialPanelStyle(shell, panelId, panel.width),
          "--app-shell-panel-trigger-shift": `${anchor.shift}px`,
        } as React.CSSProperties
      }
      className="cn-app-shell-panel-trigger-anchor inline-flex shrink-0"
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={panel.label}
              aria-expanded={isPressed}
              aria-controls={panel.domId}
              data-slot="app-shell-panel-trigger"
              data-state={isPressed ? "open" : "closed"}
              data-view={view}
              onClick={(event) => {
                onClick?.(event)
                if (view) panel.select(view)
                else panel.toggle()
              }}
              className={cn("cn-app-shell-panel-trigger", className)}
              {...props}
            />
          }
        >
          {children ?? (
            <SidebarToggleIcon open={isPressed} side={panel.side ?? "right"} />
          )}
        </TooltipTrigger>
        <TooltipContent>
          {panel.open ? "Hide" : "Show"} {panel.label.toLowerCase()}
          {panel.shortcut && (
            <ShortcutKbd shortcut={{ keys: panel.shortcut }} />
          )}
        </TooltipContent>
      </Tooltip>
    </span>
  )
}

export {
  IconSlot,
  AppShell,
  AppShellBottomBar,
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellBottomNavMore,
  AppShellBreadcrumb,
  AppShellContent,
  AppShellHeader,
  AppShellHeaderActions,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanel,
  AppShellPanelBack,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelExpand,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelSection,
  AppShellPanelTabs,
  AppShellPanelTitle,
  AppShellPanelTrigger,
  AppShellPanelView,
  AppShellStatusBar,
  AppShellTitlebar,
  createCookieStorage,
  createLocalStorage,
  useAppShell,
  useDragRegionProps,
  useShellPanel,
  useShellShortcut,
  useShellShortcuts,
  useShortcutLabel,
  type AppShellAction,
  type AppShellMobileNav,
  type AppShellBreadcrumbItem,
  type AppShellPanelView as AppShellPanelViewOption,
  type AppShellWindow,
  type IconLike,
  type ShellShortcut,
}
