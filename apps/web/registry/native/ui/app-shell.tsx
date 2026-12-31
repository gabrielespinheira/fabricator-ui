// App Shell on touch: the frame an application lives in. It wraps SidebarProvider
// and adds a main column with a header, breadcrumb and status bar, side panels that
// dock, float or become a drawer depending on the room left, and the phone's bottom
// bar: the app's tabs, a page's own actions and the primary action, drawn once by
// the shell so it reshapes between pages instead of being replaced.
//
// Layout follows the shell's own width, and the behaviour lives in
// lib/app-shell-model, the same file the website runs.
//
// `shortcut`, `shortcutScope` and `window` are accepted and do nothing: React Native
// has no global key events and draws no window controls of its own. Shortcuts still
// register, so `useShellShortcuts` can list them for a command palette. A panel keeps
// its width: dragging its edge needs a pointer.
import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  type IconProps,
  MaximizeIcon,
  MinimizeIcon,
  PlusIcon,
} from "@fabricator-ui/icons-react-native"
import {
  useComposedRefs,
  useEffectEvent as useLatestCallback,
} from "@rn-primitives/hooks"
import { Portal, PortalHost } from "@rn-primitives/portal"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  AccessibilityInfo,
  findNodeHandle,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { SafeAreaInsetsContext } from "react-native-safe-area-context"
import { ScopedVariables, useCSSVariable, useResolveClassNames } from "uniwind"

import {
  type AppShellContentSize,
  foldBreadcrumbs,
  formatShortcut,
  getDefaultPanelShortcut,
  getHeaderMenu,
  getKeyedBreadcrumbs,
  getNavRailLabel,
  getPanelPlacement,
  getPanelTriggerAnchor,
  getPanelViewParents,
  getRootPanelView,
  getSavedLayout,
  getShellSize,
  getShellStorageKey,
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
  type ShortcutEvent,
  type ShortcutPlatform,
} from "@/registry/fabricator/shared/lib/app-shell-model"
import { getBottomNavFit } from "@/registry/fabricator/shared/lib/bottom-nav-model"
import {
  applyPanelUpdate,
  FALLBACK_PANEL,
  getBottomBarFrame,
  getContentBottomInset,
  getContentColumn,
  getContentViewport,
  getExpandedPanelWidth,
  getOtherPanelsWidth,
  getPanelFrame,
  getPanelHeaderEnd,
  getPhoneTrail,
  getPinnedAnchorWidth,
  getPinnedTriggerPosition,
  getShellRowOffset,
  getStatusBarHeight,
  getStatusBarPadding,
  hasPanelClose,
  isTitleScrolledAway,
  shouldShowHeaderTrigger,
} from "@/registry/native/lib/app-shell-layout-model"
import {
  BottomBarProvider,
  useIsBottomBarClaimed,
} from "@/registry/native/lib/bottom-bar"
import { BottomNavFade, HeaderFade } from "@/registry/native/lib/edge-fade"
import { isJustTouched } from "@/registry/native/lib/feedback"
import { useMotion, useSurfaceAnimation } from "@/registry/native/lib/motion"
import { useReducedMotion } from "@/registry/native/lib/motion-policy"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import {
  SheetSurface,
  SheetSurfaceScrollView,
} from "@/registry/native/lib/sheet-surface"
import {
  BottomNav,
  BottomNavAction,
  BottomNavItem,
  BottomNavLink,
  useBottomNavScroll,
} from "@/registry/native/ui/bottom-nav"
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/native/ui/breadcrumb"
import { Button } from "@/registry/native/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/native/ui/collapsible"
import { useControlSize } from "@/registry/native/ui/density"
import { Drawer, DrawerContent } from "@/registry/native/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { Sheet, SheetContent } from "@/registry/native/ui/sheet"
import {
  SidebarChevron,
  SidebarFrameContext,
  SidebarInset,
  SidebarProvider,
  SidebarToggleIcon,
  SidebarTrigger,
  SubSidebarPageInsetContext,
  useIsSubSidebarPage,
  useShellInsets,
  useSidebar,
  useSidebarLayout,
  useSidebarPortal,
} from "@/registry/native/ui/sidebar"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

/** Below this a panel's view tabs show their icons only (pt). */
const PANEL_TABS_LABEL_WIDTH = 360

/** An icon as a component (`icon={HomeIcon}`) or an element (`icon={<HomeIcon />}`). */
type IconLike = React.ComponentType<IconProps> | React.ReactElement

function IconSlot({ icon }: { icon?: IconLike }) {
  if (!icon) return null
  if (React.isValidElement(icon)) return icon
  const IconComponent = icon
  return <IconComponent />
}

// MARK: Storage adapters

function createMemoryStorage(): ShellStorage {
  const entries = new Map<string, string>()
  return {
    get: (key) => entries.get(key) ?? null,
    set: (key, value) => {
      entries.set(key, value)
    },
  }
}

/**
 * The website's cookie has no place here. It keeps the layout for the session, so
 * shared code compiles; pass your own `ShellStorage` to save it across launches.
 */
function createCookieStorage(_options: { maxAge?: number } = {}): ShellStorage {
  return createMemoryStorage()
}

/**
 * localStorage has no place here either. It keeps the layout for the session; pass
 * your own `ShellStorage` to save it across launches.
 */
function createLocalStorage(): ShellStorage {
  return createMemoryStorage()
}

// MARK: Platform

/** "apple" reads `mod` as ⌘; everything else as Ctrl. */
function useShortcutPlatform(): ShortcutPlatform {
  return Platform.OS === "ios" || Platform.OS === "macos" ? "apple" : "other"
}

// MARK: Shortcut registry

type ShellShortcut = {
  /** A stable id, listed by useShellShortcuts ("panel.toggle"). */
  id?: string
  /** "mod+alt+b"; `mod` is ⌘ on Apple platforms and Ctrl elsewhere. */
  keys: string | null
  /** The website's keys in a browser. Kept so shared code compiles. */
  webKeys?: string | null
  /** What it does, for command palettes and tooltips. */
  label?: string
  /** Kept so shared code compiles. */
  allowInInputs?: boolean
  /** Kept so shared code compiles. */
  when?: (event: ShortcutEvent) => boolean
}

type ShortcutEntry = ShellShortcut & {
  handler: (event: ShortcutEvent) => void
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

// MARK: Context

/** How a desktop app's window draws its controls. Kept so shared code compiles. */
type AppShellWindow = {
  controls: "none" | "macos" | "overlay"
  isFullscreen?: boolean
  trafficLights?: { x: number; y: number }
  isTranslucent?: boolean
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
  size: ShellSize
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
  /** Panels this size of shell doesn't show (`mobile="none"` on a phone). */
  absent: Record<string, boolean>
  setAbsent: (id: string, isAbsent: boolean) => void
  configs: Record<string, PanelConfig>
  registerPanel: (id: string, config: PanelConfig) => () => void
  updatePanel: (id: string, update: (panel: PanelState) => PanelState) => void
  /** The panel that has taken the main column's room, or null. */
  expandedPanel: string | null
  setPanelExpanded: (id: string, isExpanded: boolean) => void
  hasStatusBar: boolean
  setHasStatusBar: (hasStatusBar: boolean) => void
  /** Toggles pinned over the frame's corner, which panel headers make room for. */
  pinnedTriggers: number
  setPinnedTriggers: React.Dispatch<React.SetStateAction<number>>
}

const AppShellContext = React.createContext<AppShellContextValue | null>(null)

type AppShellScrollValue = {
  isScrolled: boolean
  scrollRoot: React.RefObject<React.ComponentRef<typeof ScrollView> | null>
  onContentScroll: (y: number) => void
  pageTitle: React.ReactNode | null
  /** Where the page's heading ends in the scroller, and the heading itself. */
  setTitle: (title: { bottom: number; node: React.ReactNode } | null) => void
  hasBottomNav: boolean
  setHasBottomNav: (hasBottomNav: boolean) => void
  /** The page has a heading of its own, so a phone's header needn't name it. */
  hasPageTitle: boolean
  setHasPageTitle: (hasPageTitle: boolean) => void
  /** How far a phone's header reaches down: the page scrolls under it. */
  phoneHeaderHeight: number
  /** A header reports its height, and gets back how to leave. */
  addPhoneHeader: (height: number) => () => void
  /** How far the shell's bottom bar reaches up over the page. */
  bottomBarClearance: number
  setBottomBarClearance: (clearance: number) => void
  /** The bar's minimize-on-scroll handler, fed by the page's scroller. */
  barScroll: React.RefObject<
    ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | null
  >
}

const AppShellScrollContext = React.createContext<AppShellScrollValue | null>(
  null
)

function useAppShell() {
  const context = React.use(AppShellContext)
  if (!context) {
    throw new Error("useAppShell must be used within an AppShell.")
  }
  return context
}

function useAppShellScroll() {
  const context = React.use(AppShellScrollContext)
  if (!context) {
    throw new Error("App Shell parts must be used within an AppShell.")
  }
  return context
}

/**
 * How far a phone's bottom bar reaches up over the page, in points, or 0
 * without one: what your own bar floating over the page keeps clear of. The
 * website has it as `--app-shell-bottom-clearance`.
 */
function useAppShellBottomClearance() {
  return useAppShellScroll().bottomBarClearance
}

/** Attributes that make an element a window drag region. Windows don't drag here. */
function useDragRegionProps() {
  return {}
}

function usePinnedHost() {
  return `${useAppShell().contentId}:pinned`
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
  /** The rest of the bar's props: a style, an id, handlers. */
  navProps?: Omit<React.ComponentProps<typeof View>, "children" | "className">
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
// draws the latest, so the bar persists across pages and can reshape between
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

const subscribeNothing = () => () => {}

function useBottomBarSnapshot<T>(
  store: BottomBarStore | null,
  select: (snapshot: BottomBarSnapshot) => T
) {
  return React.useSyncExternalStore(store?.subscribe ?? subscribeNothing, () =>
    select(store?.get() ?? EMPTY_BOTTOM_BAR)
  )
}

const selectIsHostReady = (snapshot: BottomBarSnapshot) => snapshot.isHostReady
const selectSnapshot = (snapshot: BottomBarSnapshot) => snapshot

/**
 * Publishes a scene to the shell's bar for as long as the part is mounted.
 * Until the bar has mounted (a shell without AppShellMain) the part draws
 * its scene in place.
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

type AppShellProps = React.ComponentProps<typeof View> &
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
     * `sidebar`: the sidebar alone.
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
    /** Where a swipe that reveals a phone's sidebar may start: by the screen's edge, or anywhere on the page. */
    swipeOpen?: React.ComponentProps<typeof SidebarProvider>["swipeOpen"]
    /** Names this shell's saved layout: `app-shell.<storageKey>.layout`. */
    storageKey?: string
    /** Where the layout is saved. Default: nowhere. Pass your own adapter. */
    storage?: ShellStorage | null
    /** The saved layout, read before the first render. */
    defaultLayout?: ShellLayoutState
    /** The sidebar's starting width. */
    sidebarWidth?: string
    /** Kept so shared code compiles: there are no window controls to clear. */
    window?: AppShellWindow
    /** A full-width row above the sidebar and main column (AppShellTitlebar). */
    titlebar?: React.ReactNode
    breakpoints?: ShellBreakpoints
    /** The narrowest the main column gets before panels float over it. */
    minMainWidth?: number
    /** Kept so shared code compiles: no global key events. */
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
  shortcutScope: _shortcutScope = "window",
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
  swipeOpen,
  className,
  children,
  onLayout,
  ...props
}: AppShellProps) {
  const { width: windowWidth } = useWindowDimensions()
  const insets = useShellInsets()
  const platform = useShortcutPlatform()
  const contentId = React.useId()
  const [shortcuts] = React.useState(createShortcutRegistry)
  const [bottomBar] = React.useState(createBottomBarStore)
  const layoutKey = getShellStorageKey(storageKey, "layout")
  const storage = storageProp ?? null

  const [measuredWidth, setMeasuredWidth] = React.useState(0)
  const width = measuredWidth > 0 ? measuredWidth : windowWidth
  const size = getShellSize(width, breakpoints)
  const [sidebarGap, setSidebarGap] = React.useState(0)

  const [layout, setLayout] = React.useState<ShellLayoutState>(
    () => defaultLayout ?? { panels: {} }
  )
  const [floatingOpen, setFloatingOpen] = React.useState<
    Record<string, boolean>
  >({})
  const [floating, setFloatingState] = React.useState<Record<string, boolean>>(
    {}
  )
  const setFloating = React.useCallback((id: string, isFloating: boolean) => {
    setFloatingState((current) =>
      current[id] === isFloating ? current : { ...current, [id]: isFloating }
    )
  }, [])
  const [absent, setAbsentState] = React.useState<Record<string, boolean>>({})
  const setAbsent = React.useCallback((id: string, isAbsent: boolean) => {
    setAbsentState((current) =>
      current[id] === isAbsent ? current : { ...current, [id]: isAbsent }
    )
  }, [])
  const [configs, setConfigs] = React.useState<Record<string, PanelConfig>>({})
  const [expandedPanel, setExpandedPanel] = React.useState<string | null>(null)
  const [hasStatusBar, setHasStatusBar] = React.useState(false)
  const [pinnedTriggers, setPinnedTriggers] = React.useState(0)

  // Without a layout read up front, adopt the stored one after mounting.
  const hasRestored = React.useRef(defaultLayout !== undefined)
  React.useLayoutEffect(() => {
    if (hasRestored.current || !storage) return
    hasRestored.current = true
    setLayout(parseShellLayout(readStoredJson(storage, layoutKey)))
  }, [storage, layoutKey])

  // Event handlers read the latest state through refs, so several updates in one
  // event build on each other and storage is written once per change.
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

  const registerPanel = React.useCallback((id: string, config: PanelConfig) => {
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
        const { [id]: _removed, ...rest } = current
        return rest
      })
  }, [])

  const updatePanel = React.useCallback(
    (id: string, update: (panel: PanelState) => PanelState) => {
      const current = latest.current
      const next = applyPanelUpdate({
        id,
        update: (panel) => {
          const updated = update(panel)
          // A closed panel gives the main column back.
          if (!updated.open) {
            setExpandedPanel((expanded) => (expanded === id ? null : expanded))
          }
          return updated
        },
        layout: current.layout,
        floatingOpen: current.floatingOpen,
        isFloating: current.floating[id] ?? false,
        defaults: current.configs[id]?.defaults,
      })
      if (next.floatingOpen) {
        latest.current.floatingOpen = next.floatingOpen
        setFloatingOpen(next.floatingOpen)
      }
      if (next.layout) commitLayout(next.layout)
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

  const contextValue = React.useMemo<AppShellContextValue>(
    () => ({
      size,
      width,
      sidebarWidth: size === "phone" ? 0 : sidebarGap,
      breakpoints,
      minMainWidth,
      window: windowProp ?? null,
      isDesktop: windowProp !== undefined,
      platform,
      contentId,
      shortcuts,
      panels: layout.panels,
      floatingOpen,
      floating,
      setFloating,
      absent,
      setAbsent,
      configs,
      registerPanel,
      updatePanel,
      expandedPanel,
      setPanelExpanded,
      hasStatusBar,
      setHasStatusBar,
      pinnedTriggers,
      setPinnedTriggers,
    }),
    [
      absent,
      breakpoints,
      configs,
      contentId,
      expandedPanel,
      floating,
      floatingOpen,
      hasStatusBar,
      layout.panels,
      minMainWidth,
      pinnedTriggers,
      platform,
      registerPanel,
      setAbsent,
      setFloating,
      setPanelExpanded,
      shortcuts,
      sidebarGap,
      size,
      updatePanel,
      width,
      windowProp,
    ]
  )

  const [frame, frameMuted] = useCSSVariable([
    "--app-shell-frame",
    "--app-shell-frame-muted",
  ])
  const frameVariables = React.useMemo(
    () =>
      typeof frame === "string" && typeof frameMuted === "string"
        ? { "--sidebar": frame, "--muted-foreground": frameMuted }
        : null,
    [frame, frameMuted]
  )
  const belowTitlebar = React.useMemo(
    () => (titlebar ? { ...insets, top: 0 } : insets),
    [insets, titlebar]
  )

  return (
    <AppShellContext value={contextValue}>
      <AppShellBottomBarContext value={bottomBar}>
        <AppShellScrollProvider>
          <SidebarFrameContext value={frameVariables}>
            <View
              data-slot="app-shell"
              data-size={size}
              data-titlebar={titlebar ? "true" : undefined}
              className={cn(
                "cn-app-shell relative flex-1 flex-col overflow-hidden",
                className
              )}
              onLayout={(event) => {
                setMeasuredWidth(event.nativeEvent.layout.width)
                onLayout?.(event)
              }}
              {...props}
            >
              <AppShellSkipLink />
              {Platform.OS === "ios" && Platform.isPad && <StatusBarTap />}
              {titlebar}
              <SafeAreaInsetsContext value={belowTitlebar}>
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
                  swipeOpen={swipeOpen}
                  // The shell lays out around an inset sidebar, whatever its variant.
                  variant="inset"
                  isMobile={size === "phone"}
                  onGapWidthChange={setSidebarGap}
                  className="cn-app-shell-body min-h-0 flex-1"
                >
                  {children}
                  <View
                    pointerEvents="box-none"
                    className="absolute inset-0 z-30"
                  >
                    <PortalHost name={`${contentId}:pinned`} />
                  </View>
                </SidebarProvider>
              </SafeAreaInsetsContext>
            </View>
          </SidebarFrameContext>
        </AppShellScrollProvider>
      </AppShellBottomBarContext>
    </AppShellContext>
  )
}

function AppShellScrollProvider({ children }: { children: React.ReactNode }) {
  const [isScrolled, setIsScrolled] = React.useState(false)
  const [pageTitle, setPageTitle] = React.useState<React.ReactNode | null>(null)
  const [hasBottomNav, setHasBottomNav] = React.useState(false)
  const [hasPageTitle, setHasPageTitle] = React.useState(false)
  const [phoneHeaderHeight, setHeaderHeight] = React.useState(0)
  const [bottomBarClearance, setBottomBarClearance] = React.useState(0)
  const barScroll = React.useRef<
    ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | null
  >(null)
  const scrollRoot = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const title = React.useRef<{ bottom: number; node: React.ReactNode } | null>(
    null
  )
  const scrollY = React.useRef(0)
  const headerReach = React.useRef(0)
  // A screen that slides over another has a header too. The newest counts, and
  // once it leaves, the one it covered does again.
  const headers = React.useRef<{ height: number }[]>([])
  const addPhoneHeader = React.useCallback((height: number) => {
    const header = { height }
    const sync = () => {
      headerReach.current = headers.current.at(-1)?.height ?? 0
      setHeaderHeight(headerReach.current)
    }
    headers.current.push(header)
    sync()
    return () => {
      headers.current = headers.current.filter((entry) => entry !== header)
      sync()
    }
  }, [])

  const syncTitle = React.useCallback(() => {
    const isAway = isTitleScrolledAway({
      titleBottom: title.current?.bottom ?? null,
      scrollY: scrollY.current + headerReach.current,
    })
    setPageTitle(isAway ? (title.current?.node ?? null) : null)
  }, [])

  const setTitle = React.useCallback(
    (next: { bottom: number; node: React.ReactNode } | null) => {
      title.current = next
      syncTitle()
    },
    [syncTitle]
  )

  const onContentScroll = React.useCallback(
    (y: number) => {
      scrollY.current = y
      setIsScrolled(y > 0)
      syncTitle()
    },
    [syncTitle]
  )

  const value = React.useMemo<AppShellScrollValue>(
    () => ({
      isScrolled,
      scrollRoot,
      onContentScroll,
      pageTitle,
      setTitle,
      hasBottomNav,
      setHasBottomNav,
      hasPageTitle,
      setHasPageTitle,
      phoneHeaderHeight,
      addPhoneHeader,
      bottomBarClearance,
      setBottomBarClearance,
      barScroll,
    }),
    [
      addPhoneHeader,
      bottomBarClearance,
      hasBottomNav,
      hasPageTitle,
      isScrolled,
      onContentScroll,
      pageTitle,
      phoneHeaderHeight,
      setTitle,
    ]
  )
  return (
    <AppShellScrollContext value={value}>
      <BottomBarProvider>{children}</BottomBarProvider>
    </AppShellScrollContext>
  )
}

/**
 * The first stop for a screen reader: it jumps to the content, past the sidebar's
 * rows. Nothing to see. It can't be fully transparent: iOS skips what has no opacity.
 */
function AppShellSkipLink() {
  const { scrollRoot } = useAppShellScroll()
  return (
    <Pressable
      data-slot="app-shell-skip-link"
      role="link"
      accessibilityLabel="Skip to content"
      className="cn-app-shell-skip-link absolute top-0 left-0"
      onPress={() => {
        const node = findNodeHandle(scrollRoot.current)
        if (node) AccessibilityInfo.setAccessibilityFocus(node)
      }}
    />
  )
}

/**
 * An iPad reads a tap anywhere in its window's top 64 points, header buttons
 * included, as one on the status bar, and sends the nearest scroller to its top.
 * Out of sight, this one is always the nearest, so a press up there never loses
 * someone's place. A tap on the status bar itself still goes to the page's top:
 * it reaches no view, so no touch comes just before it.
 */
function StatusBarTap() {
  const { scrollRoot } = useAppShellScroll()
  const decoy = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  return (
    <ScrollView
      ref={decoy}
      scrollsToTop
      pointerEvents="none"
      accessibilityElementsHidden
      className="absolute inset-x-0 top-0 h-px"
      contentContainerStyle={{ height: 2 }}
      contentOffset={{ x: 0, y: 1 }}
      scrollEventThrottle={1}
      // `onScrollToTop` comes two seconds late, too late to know the touch by.
      onScroll={(event) => {
        if (event.nativeEvent.contentOffset.y > 0) return
        // It has to be scrolled to be asked again.
        decoy.current?.scrollTo({ y: 1, animated: false })
        if (!isJustTouched()) scrollRoot.current?.scrollTo({ y: 0 })
      }}
    />
  )
}

// MARK: Shortcut hooks

/**
 * Registers a shortcut with the nearest AppShell, for `useShellShortcuts`. Nothing
 * presses it here: React Native has no global key events.
 */
function useShellShortcut(
  shortcut: ShellShortcut & { enabled?: boolean },
  handler: (event: ShortcutEvent) => void
) {
  const shell = React.use(AppShellContext)
  const registry = shell?.shortcuts
  const latestHandler = useLatestCallback(handler)
  const { id, keys, webKeys, label, allowInInputs, enabled = true } = shortcut
  React.useEffect(() => {
    if (!registry || !enabled || keys === null) return
    return registry.register({
      id,
      keys,
      webKeys,
      label,
      allowInInputs,
      handler: latestHandler,
    })
  }, [
    registry,
    id,
    keys,
    webKeys,
    label,
    allowInInputs,
    enabled,
    latestHandler,
  ])
}

/** The label for a shortcut ("⇧⌘T", "Ctrl+Shift+T"). */
function useShortcutLabel(shortcut: Pick<ShellShortcut, "keys" | "webKeys">) {
  const platform = useShortcutPlatform()
  return shortcut.keys
    ? formatShortcut(parseShortcut(shortcut.keys), platform)
    : null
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
        if (!entry.keys || !entry.label) return []
        return [
          {
            id: entry.id ?? entry.label,
            label: entry.label,
            keys: formatShortcut(parseShortcut(entry.keys), shell.platform),
          },
        ]
      }),
    [entries, shell.platform]
  )
}

// MARK: Frame

/** The frame's muted text, for parts that sit on it. */
function FrameScope({ children }: { children: React.ReactNode }) {
  const frame = React.use(SidebarFrameContext)
  if (!frame) return children
  return <ScopedVariables variables={frame}>{children}</ScopedVariables>
}

// MARK: Titlebar

/** A full-width row above everything: pass it as AppShell's `titlebar`. */
function AppShellTitlebar({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const insets = useShellInsets()
  return (
    <FrameScope>
      <View
        data-slot="app-shell-titlebar"
        className={cn("cn-app-shell-titlebar shrink-0", className)}
        style={[{ paddingTop: insets.top }, style]}
        {...props}
      >
        <View className="cn-app-shell-titlebar-row flex-row items-center">
          {renderTextChildren(children)}
        </View>
      </View>
    </FrameScope>
  )
}

// MARK: Main column

/** How far the columns without a card drop, to line up with the sidebar's first row. */
function useShellRowOffset() {
  const { size } = useAppShell()
  const { variant } = useSidebarLayout()
  const rowInset = parseNumber(useCSSVariable("--density-8"), 8)
  return getShellRowOffset({ variant, isPhone: size === "phone", rowInset })
}

function AppShellMain({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof SidebarInset>) {
  const shell = useAppShell()
  const insets = useShellInsets()
  const { phoneHeaderHeight, bottomBarClearance } = useAppShellScroll()
  const [gutter, statusRow] = useCSSVariable(["--density-8", "--density-32"])
  const rowOffset = useShellRowOffset()
  // An expanded panel has the column's room. Its page stays mounted, with its
  // scroll and drafts.
  const isAside =
    shell.expandedPanel !== null && !shell.floating[shell.expandedPanel]
  return (
    <SidebarInset
      data-app-shell-main=""
      pointerEvents={isAside ? "none" : "auto"}
      accessibilityElementsHidden={isAside}
      importantForAccessibility={isAside ? "no-hide-descendants" : "auto"}
      isFlushTop={phoneHeaderHeight > 0}
      gutter={parseNumber(gutter, 8)}
      statusBarHeight={getStatusBarHeight({
        hasStatusBar: shell.hasStatusBar && shell.size !== "phone",
        row: parseNumber(statusRow, 32),
        insetBottom: insets.bottom,
      })}
      className={cn("cn-app-shell-main min-h-0 min-w-0", className)}
      style={[
        rowOffset > 0 ? { paddingTop: insets.top + rowOffset } : undefined,
        style,
        isAside ? { opacity: 0, marginRight: 0 } : undefined,
      ]}
      {...props}
    >
      <SubSidebarPageInsetContext value={bottomBarClearance || insets.bottom}>
        {children}
      </SubSidebarPageInsetContext>
      <AppShellBottomBarHost />
    </SidebarInset>
  )
}

const headerFadeVariants = cva("cn-app-shell-header-fade")

function AppShellHeader({
  trigger = "auto",
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View> & {
  /**
   * The sidebar toggle at the start. `auto` keeps it there wherever it does
   * something: on tablets unless the sidebar never collapses, and always on
   * phones, bottom bar or not.
   */
  trigger?: "auto" | "always" | "never"
}) {
  const { isMobile } = useSidebar()
  const { collapsible } = useSidebarLayout()
  const { size } = useAppShell()
  const { isScrolled, addPhoneHeader } = useAppShellScroll()
  const insets = useShellInsets()
  const isPhone = size === "phone"
  // A sub sidebar that is the page brings its own header.
  const isAway = useIsSubSidebarPage()
  const row = parseNumber(useCSSVariable("--density-48"), 48)
  const { color } = useResolveClassNames(headerFadeVariants())
  const reach = isPhone && !isAway ? insets.top + row : 0
  React.useLayoutEffect(() => addPhoneHeader(reach), [addPhoneHeader, reach])
  if (isAway) return null
  return (
    <View
      data-slot="app-shell-header"
      // On a phone the page dissolves under the header, so there's no hairline.
      data-scrolled={!isPhone && isScrolled}
      data-phone={isPhone}
      className={cn(
        "cn-app-shell-header shrink-0 flex-row items-center",
        className
      )}
      style={[
        isPhone ? { height: reach, paddingTop: insets.top } : undefined,
        style,
      ]}
      {...props}
    >
      {isPhone && typeof color === "string" ? (
        <HeaderFade color={color} insetTop={insets.top} rowHeight={row} />
      ) : null}
      {shouldShowHeaderTrigger({
        trigger,
        isMobile,
        canCollapse: collapsible !== null && collapsible !== "none",
      }) && (
        <SidebarTrigger
          className="cn-app-shell-header-trigger"
          // A thumb's target on a phone.
          {...(isPhone ? { size: "icon" } : {})}
        />
      )}
      {renderTextChildren(children)}
    </View>
  )
}

type AppShellBreadcrumbItem = {
  label: React.ReactNode
  href?: string
  onSelect?: () => void
}

type RenderLink = (item: { href?: string }) => React.ReactElement<{
  children?: React.ReactNode
}>

function BreadcrumbCrumb({
  item,
  renderLink,
  isPhone = false,
}: {
  item: AppShellBreadcrumbItem
  renderLink?: RenderLink
  isPhone?: boolean
}) {
  if (item.onSelect) {
    return <BreadcrumbLink onPress={item.onSelect}>{item.label}</BreadcrumbLink>
  }
  if (item.href && renderLink) {
    return (
      <BreadcrumbLink render={renderLink(item)}>{item.label}</BreadcrumbLink>
    )
  }
  return (
    <Text data-phone={isPhone} className="cn-app-shell-breadcrumb-text">
      {item.label}
    </Text>
  )
}

function BreadcrumbMenuItems({
  items,
  renderLink,
}: {
  items: AppShellBreadcrumbItem[]
  renderLink?: RenderLink
}) {
  return (
    <DropdownMenuGroup>
      {getKeyedBreadcrumbs(items).map(({ item, key }) => (
        <DropdownMenuItem
          key={key}
          render={item.href && renderLink ? renderLink(item) : undefined}
          onPress={item.onSelect}
        >
          {item.label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuGroup>
  )
}

/**
 * A phone's trail, at a size a thumb and an eye can use: the way up, then the page.
 * The page's name only shows once its heading has scrolled away, so nothing on
 * screen says it twice. Its entrance and exit are the handover on the move timing.
 */
function PhoneBreadcrumb({
  items,
  renderLink,
  className,
  ...props
}: Omit<React.ComponentProps<typeof AppShellBreadcrumb>, "maxItems">) {
  const { hasPageTitle, pageTitle } = useAppShellScroll()
  const separatorSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const { entering, exiting } = useSurfaceAnimation("move", { translateY: 4 })
  const { folded, parent, current, showsCurrent } = getPhoneTrail({
    items,
    hasPageTitle,
    isTitleAway: pageTitle !== null,
  })
  const hasWayUp = parent !== null
  const separator = (
    <BreadcrumbSeparator>
      <ChevronRightIcon size={separatorSize} />
    </BreadcrumbSeparator>
  )
  return (
    <View
      data-slot="app-shell-breadcrumb"
      data-title={showsCurrent}
      data-phone="true"
      className={cn(
        "cn-app-shell-breadcrumb relative flex-1 justify-center",
        className
      )}
      {...props}
    >
      <Breadcrumb>
        <BreadcrumbList className="cn-app-shell-breadcrumb-list">
          {folded.length > 0 ? (
            <>
              <BreadcrumbItem>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className="cn-app-shell-breadcrumb-fold items-center"
                    accessibilityLabel="Show more"
                    hitSlop={10}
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
              </BreadcrumbItem>
              {separator}
            </>
          ) : null}
          {parent ? (
            <BreadcrumbItem>
              <TextStyle className="cn-app-shell-breadcrumb-phone-parent">
                <BreadcrumbCrumb
                  item={parent}
                  renderLink={renderLink}
                  isPhone
                />
              </TextStyle>
            </BreadcrumbItem>
          ) : null}
          {showsCurrent && current ? (
            <Animated.View
              entering={entering}
              exiting={exiting}
              className="cn-app-shell-breadcrumb-current min-w-0 flex-row items-center"
            >
              {hasWayUp ? separator : null}
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage
                  numberOfLines={1}
                  className="cn-app-shell-breadcrumb-phone-page"
                >
                  {current.label}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </Animated.View>
          ) : null}
        </BreadcrumbList>
      </Breadcrumb>
    </View>
  )
}

function AppShellBreadcrumb({
  items,
  maxItems,
  renderLink,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Root first; the last item is the current page. */
  items: AppShellBreadcrumbItem[]
  /** More items than this fold the middle ones into a menu. Default 4. */
  maxItems?: number
  /** Returns the link element for an item, without children (a router Link). */
  renderLink?: RenderLink
}) {
  const { size } = useAppShell()
  return size === "phone" ? (
    <PhoneBreadcrumb items={items} renderLink={renderLink} {...props} />
  ) : (
    <TrailBreadcrumb
      items={items}
      maxItems={maxItems}
      renderLink={renderLink}
      {...props}
    />
  )
}

function TrailBreadcrumb({
  items,
  maxItems = 4,
  renderLink,
  className,
  ...props
}: React.ComponentProps<typeof AppShellBreadcrumb>) {
  const { pageTitle } = useAppShellScroll()
  const motion = useMotion("move")
  const current = items.at(-1)
  const parents = items.slice(0, -1)
  const { leading, folded, trailing } = foldBreadcrumbs(parents, maxItems - 1)
  const showsTitle = pageTitle !== null
  const isReduced = motion.isReduced

  // Once the page's own title scrolls away, it takes the trail's place, with a
  // short rise. Reduced motion keeps the fade.
  const progress = useSharedValue(showsTitle ? 1 : 0)
  React.useEffect(() => {
    progress.value = withTiming(showsTitle ? 1 : 0, {
      duration: showsTitle ? motion.enterMs : motion.exitMs,
      easing: motion.moveEasing,
    })
  }, [motion, progress, showsTitle])
  const trailStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateY: isReduced ? 0 : -4 * progress.value }],
  }))
  const titleStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: isReduced ? 0 : 4 * (1 - progress.value) }],
  }))

  return (
    <View
      data-slot="app-shell-breadcrumb"
      data-title={showsTitle}
      className={cn(
        "cn-app-shell-breadcrumb relative flex-1 justify-center",
        className
      )}
      {...props}
    >
      <Animated.View
        className="cn-app-shell-breadcrumb-trail"
        pointerEvents={showsTitle ? "none" : "auto"}
        accessibilityElementsHidden={showsTitle}
        importantForAccessibility={showsTitle ? "no-hide-descendants" : "auto"}
        style={trailStyle}
      >
        <Breadcrumb>
          <BreadcrumbList className="cn-app-shell-breadcrumb-list">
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
                        className="cn-app-shell-breadcrumb-fold items-center"
                        accessibilityLabel="Show more"
                        hitSlop={10}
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
                <BreadcrumbPage
                  numberOfLines={1}
                  className="cn-app-shell-breadcrumb-page"
                >
                  {current.label}
                </BreadcrumbPage>
              </BreadcrumbItem>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden={!showsTitle}
        importantForAccessibility={showsTitle ? "auto" : "no-hide-descendants"}
        className="absolute inset-x-0"
        style={titleStyle}
      >
        <Text
          data-slot="app-shell-breadcrumb-title"
          numberOfLines={1}
          className="cn-app-shell-breadcrumb-title"
        >
          {pageTitle}
        </Text>
      </Animated.View>
    </View>
  )
}

/**
 * The page's heading. When it scrolls out of view, the header's breadcrumb shows it
 * instead.
 */
function AppShellPageTitle({
  className,
  children,
  onLayout,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { scrollRoot, setHasPageTitle, setTitle } = useAppShellScroll()
  const ref = React.useRef<React.ComponentRef<typeof Text>>(null)
  // Before paint, and the same commit as the page it replaces: a phone's header
  // must not flash the page's name while the next heading mounts.
  React.useLayoutEffect(() => {
    setHasPageTitle(true)
    return () => setHasPageTitle(false)
  }, [setHasPageTitle])
  const report = useLatestCallback((node: React.ReactNode) => {
    const scroller = scrollRoot.current?.getInnerViewRef()
    if (!scroller) return
    ref.current?.measureLayout(scroller, (_x, y, _width, height) => {
      setTitle({ bottom: y + height, node })
    })
  })
  React.useEffect(() => {
    report(children)
  }, [children, report])
  React.useEffect(() => () => setTitle(null), [setTitle])
  return (
    <Text
      ref={ref}
      data-slot="app-shell-page-title"
      role="heading"
      className={cn("cn-app-shell-page-title", className)}
      onLayout={(event) => {
        report(children)
        onLayout?.(event)
      }}
      {...props}
    >
      {children}
    </Text>
  )
}

type AppShellAction = {
  id: string
  label: string
  icon?: IconLike
  onSelect: () => void
  /** Kept so shared code compiles: no global key events. */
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
 * The phone's primary action joins the bottom bar, as a tinted circle at its
 * trailing end (or alone, when the shell has no tabs).
 */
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
 * Header actions, described once. Tablets and up get buttons; phones get one menu,
 * and the primary action joins the bottom bar. A `menu` (the page's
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
}: React.ComponentProps<typeof View> & {
  actions?: AppShellAction[]
  primaryAction?: AppShellAction
  /** Menu items for the page: groups of settings, then rare actions. */
  menu?: React.ReactNode
  /** The name of the page menu's ellipsis button. */
  menuLabel?: string
}) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const headerMenu = getHeaderMenu({
    size,
    actionCount: actions.length,
    hasPageMenu: menu !== undefined && menu !== null,
  })
  return (
    <View
      data-slot="app-shell-header-actions"
      className={cn(
        "cn-app-shell-header-actions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {[...actions, ...(primaryAction ? [primaryAction] : [])].map((action) => (
        <ActionShortcut key={action.id} action={action} />
      ))}
      {!isPhone &&
        actions.map((action) =>
          action.icon ? (
            <Tooltip key={action.id}>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    accessibilityLabel={action.label}
                    disabled={action.disabled}
                    onPress={action.onSelect}
                  />
                }
              >
                <IconSlot icon={action.icon} />
              </TooltipTrigger>
              <TooltipContent>{action.label}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              key={action.id}
              variant="ghost"
              size="sm"
              disabled={action.disabled}
              onPress={action.onSelect}
            >
              {action.label}
            </Button>
          )
        )}
      {!isPhone && primaryAction && (
        <Button
          size="sm"
          disabled={primaryAction.disabled}
          onPress={primaryAction.onSelect}
        >
          <IconSlot icon={primaryAction.icon} />
          {primaryAction.label}
        </Button>
      )}
      {headerMenu && (isPhone || headerMenu.isOnEveryWidth) && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                accessibilityLabel={
                  headerMenu.hasPageMenu ? menuLabel : "More actions"
                }
              />
            }
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {headerMenu.hasActions && (
              <DropdownMenuGroup>
                {actions.map((action) => (
                  <DropdownMenuItem
                    key={action.id}
                    disabled={action.disabled}
                    onPress={action.onSelect}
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
      {isPhone && primaryAction && (
        <PrimaryActionPublisher action={primaryAction} />
      )}
    </View>
  )
}

/** The page's scroller: the only one in the main column. */
function AppShellContent({
  id,
  size,
  className,
  onScroll,
  style,
  contentContainerStyle,
  children,
  ref,
  ...props
}: React.ComponentProps<typeof ScrollView> & {
  /**
   * Centres the page in a column of this width, with the page's padding. Left
   * out, the page has the column's full width, for tables, boards and editors.
   */
  size?: AppShellContentSize
}) {
  const shell = useAppShell()
  const scroll = useAppShellScroll()
  const viewport = getContentViewport({
    headerHeight: scroll.phoneHeaderHeight,
  })
  const insets = useShellInsets()
  const { variant } = useSidebarLayout()
  const composedRef = useComposedRefs(scroll.scrollRoot, ref)
  // A new page starts at its top: what the last one scrolled to doesn't carry over
  // into the header, which would hand over to a title that's still on screen.
  const { onContentScroll } = scroll
  React.useLayoutEffect(() => {
    onContentScroll(0)
  }, [onContentScroll])
  const [phoneGutter, gutter] = useCSSVariable(["--density-16", "--density-24"])
  const isPhone = shell.size === "phone"
  const isAway = useIsSubSidebarPage()
  // What covers the page's end: the shell's bottom bar.
  const bottomCover = isPhone ? scroll.bottomBarClearance : 0
  const column = getContentColumn({
    size,
    isPhone,
    phoneGutter: parseNumber(phoneGutter, 16),
    gutter: parseNumber(gutter, 24),
    bottomInset:
      bottomCover +
      getContentBottomInset({
        hasBottomNav: isPhone && scroll.hasBottomNav,
        hasStatusBar: !isPhone && shell.hasStatusBar,
        isCard: !isPhone && variant === "inset",
        insetBottom: insets.bottom,
      }),
    topInset: viewport.topInset,
  })
  return (
    <ScrollView
      ref={composedRef}
      nativeID={id ?? shell.contentId}
      data-slot="app-shell-content"
      data-content-size={size}
      scrollEventThrottle={16}
      className={cn("cn-app-shell-content flex-1", className)}
      // iOS makes room for the keyboard and scrolls a focused field into view.
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      style={[
        { marginTop: viewport.marginTop },
        style,
        isAway ? { display: "none" } : undefined,
      ]}
      scrollIndicatorInsets={{
        top: scroll.phoneHeaderHeight,
        bottom: bottomCover,
      }}
      contentContainerStyle={[column, contentContainerStyle]}
      onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
        onScroll?.(event)
        scroll.onContentScroll(event.nativeEvent.contentOffset.y)
        scroll.barScroll.current?.(event)
      }}
      {...props}
    >
      {renderTextChildren(children)}
    </ScrollView>
  )
}

/**
 * The status bar: a row on the frame under the main column and the panels. Place it
 * in AppShell, after them. Fill it with ghost `size="sm"` buttons and text; phones
 * hide it.
 */
function AppShellStatusBar({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { size, setHasStatusBar, sidebarWidth } = useAppShell()
  const { variant } = useSidebarLayout()
  const insets = useShellInsets()
  const [row, gutter, rowInset] = useCSSVariable([
    "--density-32",
    "--density-8",
    "--density-12",
  ])
  const isPhone = size === "phone"
  React.useLayoutEffect(() => {
    setHasStatusBar(true)
    return () => setHasStatusBar(false)
  }, [setHasStatusBar])
  if (isPhone) return null
  return (
    <FrameScope>
      <TextStyle className="cn-app-shell-status-bar-text">
        <View
          data-slot="app-shell-status-bar"
          data-variant={variant}
          accessibilityRole="summary"
          className={cn("cn-app-shell-status-bar absolute bottom-0", className)}
          style={[
            {
              left: insets.left + sidebarWidth,
              right: insets.right,
              height: getStatusBarHeight({
                hasStatusBar: true,
                row: parseNumber(row, 32),
                insetBottom: insets.bottom,
              }),
            },
            style,
          ]}
          {...props}
        >
          <View
            className="cn-app-shell-status-bar-row flex-row items-center"
            style={getStatusBarPadding({
              hasSidebarBeside: sidebarWidth > 0,
              gutter: parseNumber(gutter, 8),
              rowInset: parseNumber(rowInset, 12),
            })}
          >
            {renderTextChildren(children)}
          </View>
        </View>
      </TextStyle>
    </FrameScope>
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

type BarViewProps = Omit<React.ComponentProps<typeof View>, "children">

/**
 * The phone's tab bar: the app's places, as AppShellBottomNavItems (or
 * AppNavBottomBar, built from the sidebar's navigation), with an
 * AppShellBottomNavMore for the rest and, optionally, a BottomNavSearch. It
 * hides itself from tablets up. Render it once, in the layout: the shell
 * draws one bar for the whole app, so it stays put between screens, and a
 * screen that brings its own AppShellBottomBar reshapes it.
 */
function AppShellBottomNav({
  labels,
  minimize,
  className,
  children,
  "aria-label": label = "Main",
  ...props
}: BottomBarProps & BarViewProps) {
  return (
    <BottomBarDeclaration
      scene={{
        kind: "nav",
        content: children,
        label,
        labels,
        minimize,
        className,
        navProps: props,
      }}
    />
  )
}

/**
 * A screen's own bar on phones, in the tabs' place while the screen is
 * mounted: Bottom Nav parts (BottomNavGroup, BottomNavAction,
 * BottomNavSearch, BottomNavSpacer). The bar reshapes from the tabs into it
 * and back. Use it for a detail screen's actions, a selection's bulk actions
 * or a flow's Continue.
 */
function AppShellBottomBar({
  labels,
  className,
  children,
  "aria-label": label = "Page actions",
  ...props
}: Omit<BottomBarProps, "minimize"> & BarViewProps) {
  return (
    <BottomBarDeclaration
      scene={{
        kind: "page",
        content: children,
        label,
        labels,
        className,
        navProps: props,
      }}
    />
  )
}

function BottomBarDeclaration({ scene }: { scene: BottomBarScene }) {
  const { isInShell, isHosted } = useBottomBarScene(scene)
  if (!isInShell) {
    return (
      <BottomNav
        aria-label={scene.label}
        labels={scene.labels}
        className={scene.className}
        {...scene.navProps}
      >
        {scene.content}
      </BottomNav>
    )
  }
  if (isHosted) return null
  return <BottomBarSurface scene={scene} primary={null} />
}

/** The shell's one bar: the screen's scene if it has one, else the tabs. */
function AppShellBottomBarHost() {
  const store = React.use(AppShellBottomBarContext)
  const snapshot = useBottomBarSnapshot(store, selectSnapshot)
  React.useLayoutEffect(() => {
    if (!store) return
    store.setHostReady(true)
    return () => store.setHostReady(false)
  }, [store])
  const page = snapshot.scenes.findLast((entry) => entry.scene.kind === "page")
  const nav = snapshot.scenes.findLast((entry) => entry.scene.kind === "nav")
  const scene = page?.scene ?? nav?.scene ?? null
  // A screen's own bar says what its actions are; with the tabs, the screen's
  // primary action takes the trailing end.
  return (
    <BottomBarSurface scene={scene} primary={page ? null : snapshot.primary} />
  )
}

/** Gaps and insets the bar's fit is measured with, in pt. */
const BAR_GEOMETRY = { item: 40, gap: 8, padding: 4, innerGap: 2 }

function getBottomNavPartOf(child: React.ReactNode) {
  if (!React.isValidElement(child) || typeof child.type === "string") {
    return null
  }
  return (child.type as { bottomNavPart?: string }).bottomNavPart ?? null
}

function BottomBarSurface({
  scene,
  primary,
}: {
  scene: BottomBarScene | null
  primary: AppShellAction | null
}) {
  const shell = React.use(AppShellContext)
  const scroll = React.use(AppShellScrollContext)
  const { openMobile } = useSidebar()
  const insets = useShellInsets()
  const { width } = useWindowDimensions()
  const isPhone = (shell?.size ?? getShellSize(width)) === "phone"
  const content = scene?.content ?? null
  const isEmpty = scene === null && primary === null
  const isClaimed = useIsBottomBarClaimed()
  const [barHeight, setBarHeight] = React.useState(0)
  const edge = parseNumber(useCSSVariable("--density-12"), 12)
  const { isMinimized, setIsMinimized, onScroll } = useBottomNavScroll({
    enabled: scene?.minimize === "scroll",
  })
  const barScroll = scroll?.barScroll
  React.useLayoutEffect(() => {
    if (!barScroll) return
    barScroll.current = onScroll
    return () => {
      if (barScroll.current === onScroll) barScroll.current = null
    }
  }, [barScroll, onScroll])
  const frame = getBottomBarFrame({
    insetBottom: insets.bottom,
    edge,
    barHeight,
  })
  // Too many clusters for the phone's width: the tabs fold into the current one.
  const children = React.Children.toArray(content)
  const fit = getBottomNavFit({
    ...BAR_GEOMETRY,
    width: width - insets.left - insets.right - 2 * edge,
    tabCount: children.filter((child) => getBottomNavPartOf(child) === null)
      .length,
    actionCount: primary ? 1 : 0,
    hasSearch: children.some((child) => getBottomNavPartOf(child) === "search"),
  })
  // A sidebar that opens beside or over the page takes the bar with it. A claim (the Editor's formatting bar) keeps the page's
  // clearance, so nothing jumps.
  const isShown = isPhone && !isEmpty && !isClaimed && !openMobile
  const clearance = isPhone && !isEmpty ? frame.clearance : 0
  const setBottomBarClearance = scroll?.setBottomBarClearance
  const setHasBottomNav = scroll?.setHasBottomNav
  React.useLayoutEffect(() => {
    if (!setBottomBarClearance) return
    setBottomBarClearance(clearance)
    return () => setBottomBarClearance(0)
  }, [clearance, setBottomBarClearance])
  const hasBar = isPhone && !isEmpty
  React.useLayoutEffect(() => {
    if (!hasBar || !setHasBottomNav) return
    setHasBottomNav(true)
    return () => setHasBottomNav(false)
  }, [hasBar, setHasBottomNav])
  const { color: fadeColor } = useResolveClassNames(bottomNavFadeVariants())
  if (!isShown) return null
  return (
    <>
      {barHeight > 0 && typeof fadeColor === "string" ? (
        <BottomNavFade
          color={fadeColor}
          clearance={frame.clearance}
          barHeight={barHeight}
        />
      ) : null}
      <Animated.View
        data-slot="app-shell-bottom-nav"
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        pointerEvents="box-none"
        className="cn-app-shell-bottom-nav absolute z-20"
        style={{
          bottom: frame.bottom,
          left: insets.left + edge,
          right: insets.right + edge,
        }}
        onLayout={(event: LayoutChangeEvent) =>
          setBarHeight(Math.round(event.nativeEvent.layout.height))
        }
      >
        <BottomNav
          {...scene?.navProps}
          aria-label={scene?.label ?? "Main"}
          labels={scene?.labels}
          minimized={isMinimized || fit.areTabsCollapsed}
          onMinimizedChange={(minimized) => {
            if (!minimized) setIsMinimized(false)
          }}
          keyboardOffset={frame.bottom}
          className={cn("cn-app-shell-bottom-nav-bar", scene?.className)}
          style={scene?.navProps?.style}
        >
          {children}
          {primary && (
            <BottomBarPrimary key="primary" action={primary} prominent />
          )}
        </BottomNav>
      </Animated.View>
    </>
  )
}

const bottomNavFadeVariants = cva("cn-app-shell-bottom-nav-fade")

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
      onPress={action.onSelect}
      icon={action.icon ? <IconSlot icon={action.icon} /> : <PlusIcon />}
    />
  )
}
BottomBarPrimary.bottomNavPart = "action" as const

/** Scrolls the page back to its top, as pressing the current tab again does. */
function useScrollToTop() {
  const scroll = React.use(AppShellScrollContext)
  const isReduced = useReducedMotion()
  const scrollRoot = scroll?.scrollRoot
  return React.useCallback(() => {
    scrollRoot?.current?.scrollTo({ y: 0, animated: !isReduced })
  }, [scrollRoot, isReduced])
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
  render,
  asChild,
  ...props
}: Omit<
  React.ComponentProps<typeof BottomNavLink>,
  "icon" | "active" | "label"
> &
  RenderProps & {
    icon?: IconLike
    label: string
    isActive?: boolean
  }) {
  const scrollToTop = useScrollToTop()
  const item = (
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
  return renderSlot({ render, asChild }, {}, item) ?? item
}

/**
 * An opt-in More tab that opens the sidebar too (revealed from its side),
 * for apps that want it under the thumb. The header's toggle stays either way.
 * `active` lights it for a screen only the sidebar reaches.
 */
function AppShellBottomNavMore({
  label = "More",
  active = false,
  icon,
  onPress,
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
      icon={icon ? <IconSlot icon={icon} /> : <EllipsisIcon />}
      onPress={(event) => {
        onPress?.(event)
        setOpenMobile(true)
      }}
      {...props}
    />
  )
}

// MARK: Panels

type AppShellPanelViewOption = {
  value: string
  label: string
  icon?: IconLike
  /** A count or a short word after the tab's label ("3", "New"). */
  badge?: number | string
  /** Kept so shared code compiles: no global key events. */
  shortcut?: string
  /**
   * The view this one opens from: a file under Changes, a run under Checks. It
   * has no tab; AppShellPanelBack goes back to its parent, and a relaunch opens
   * the parent.
   */
  parent?: string
}

type PanelContextValue = {
  id: string
  label: string
  side: "left" | "right"
  views: AppShellPanelViewOption[]
  placement: PanelPlacement
  panel: PanelState
  /** The view showing, when the panel has views. */
  view: AppShellPanelViewOption | undefined
  isExpanded: boolean
  setExpanded: (isExpanded: boolean) => void
  setOpen: (open: boolean) => void
  reveal: (view: string) => void
  /** AppShellPanelExpand is in the header, and takes the push to its end. */
  hasExpand: boolean
  setHasExpand: (hasExpand: boolean) => void
}

const PanelContext = React.createContext<PanelContextValue | null>(null)

function usePanel() {
  const context = React.use(PanelContext)
  if (!context) {
    throw new Error("Panel parts must be used within an AppShellPanel.")
  }
  return context
}

const NO_PARENTS: PanelViewParents = {}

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
  // Stable while the panel changes, so an effect can list what it calls.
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
      ...actions,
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
    }),
    [
      actions,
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
    ]
  )
}

function PanelViewShortcut({
  panelId,
  view,
}: {
  panelId: string
  view: AppShellPanelViewOption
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

/** Reports a value once it differs from the last one reported. */
function useChangeReport<T>(
  value: T,
  onChange: ((value: T) => void) | undefined
) {
  const reported = React.useRef(value)
  const report = useLatestCallback((next: T) => onChange?.(next))
  React.useEffect(() => {
    if (Object.is(reported.current, value)) return
    reported.current = value
    report(value)
  }, [value, report])
}

function AppShellPanel({
  id,
  label,
  side = "right",
  views = [],
  defaultOpen = false,
  defaultView,
  defaultWidth = 320,
  minWidth = 240,
  maxWidth = 640,
  mobile = "drawer",
  shortcut: shortcutProp,
  onOpenChange,
  onViewChange,
  className,
  style,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "id"> & {
  id: string
  /** Names the panel for assistive tech, tooltips and its sheet. */
  label: string
  side?: "left" | "right"
  /** Views the header's AppShellPanelTabs switches between. */
  views?: AppShellPanelViewOption[]
  defaultOpen?: boolean
  defaultView?: string
  defaultWidth?: number
  /** Clamps the width. Nothing drags it here. */
  minWidth?: number
  /** Clamps the width. Nothing drags it here. */
  maxWidth?: number
  /** On phones: a bottom drawer, the whole screen, or not shown. */
  mobile?: PanelMobile
  /** Kept so shared code compiles: no global key events. */
  shortcut?: string | null
  /**
   * Called when the panel opens or closes, whatever did it: its toggle, a
   * swipe, or a window too narrow to dock it. Clear a picked record here.
   */
  onOpenChange?: (open: boolean) => void
  /** Called when another view shows. */
  onViewChange?: (view: string) => void
}) {
  const shell = useAppShell()
  const scroll = useAppShellScroll()
  const sidebarPortal = useSidebarPortal()
  const { variant } = useSidebarLayout()
  const insets = useShellInsets()
  const motion = useMotion("move")
  const { width: windowWidth } = useWindowDimensions()
  const [gutterToken, statusRow, sheetMargin] = useCSSVariable([
    "--density-8",
    "--density-32",
    "--density-48",
  ])
  const gutter = parseNumber(gutterToken, 8)
  const rowOffset = useShellRowOffset()
  const shortcut =
    shortcutProp === undefined ? getDefaultPanelShortcut(side) : shortcutProp
  // Primitive dependencies only: `views` is usually an inline array.
  const initialView = defaultView ?? views[0]?.value ?? null
  const defaults = React.useMemo<PanelState>(
    () => ({ open: defaultOpen, view: initialView, width: defaultWidth }),
    [defaultOpen, initialView, defaultWidth]
  )
  const parentsKey = JSON.stringify(getPanelViewParents(views))
  const parents = React.useMemo<PanelViewParents>(
    () => JSON.parse(parentsKey),
    [parentsKey]
  )
  const { registerPanel } = shell
  React.useLayoutEffect(
    () =>
      registerPanel(id, {
        label,
        defaults,
        shortcut,
        side,
        minWidth,
        maxWidth,
        parents,
      }),
    [
      registerPanel,
      id,
      label,
      defaults,
      shortcut,
      side,
      minWidth,
      maxWidth,
      parents,
    ]
  )

  const control = usePanelControl(id, defaults)
  const [hasExpand, setHasExpand] = React.useState(false)
  const panelWidth = Math.max(minWidth, Math.min(maxWidth, control.width))

  useShellShortcut(
    { id: `panel.${id}.toggle`, keys: shortcut, label: `Toggle ${label}` },
    control.toggle
  )

  const placement = getPanelPlacement({
    shellWidth: shell.width - insets.left - insets.right,
    occupiedWidth: shell.sidebarWidth + getOtherPanelsWidth(shell.panels, id),
    panelWidth,
    minMainWidth: shell.minMainWidth,
    mobile,
    breakpoints: shell.breakpoints,
  })
  // A panel that floats starts closed, from its first render: a sheet never opens
  // by itself, whatever the docked preference is.
  const panel: PanelState = {
    open:
      placement === "inline" ? control.open : (shell.floatingOpen[id] ?? false),
    view: control.view ?? defaults.view,
    width: panelWidth,
  }

  useChangeReport(panel.open, onOpenChange)
  useChangeReport(panel.view, (view) => {
    if (view !== null) onViewChange?.(view)
  })
  const { setExpanded } = control
  const collapse = useLatestCallback(() => setExpanded(false))
  // A page that takes its panel away leaves the main column its room.
  React.useEffect(() => () => collapse(), [collapse])
  const { setFloating, setAbsent } = shell
  const isFloating = placement !== "inline"
  React.useLayoutEffect(() => {
    setFloating(id, isFloating)
  }, [setFloating, id, isFloating])
  const isAbsent = placement === null
  React.useLayoutEffect(() => {
    setAbsent(id, isAbsent)
    return () => setAbsent(id, false)
  }, [setAbsent, id, isAbsent])

  // A docked panel opens and closes its width on the move timing.
  const isCard = variant === "inset"
  // A drawer or the whole screen has no more room to take.
  const isExpanded =
    control.isExpanded &&
    panel.open &&
    (placement === "inline" || placement === "overlay")
  const fullWidth = isExpanded
    ? getExpandedPanelWidth({
        shellWidth: shell.width - insets.left - insets.right,
        sidebarWidth: shell.sidebarWidth,
        otherPanelsWidth: getOtherPanelsWidth(shell.panels, id),
        gutter,
        isCard,
      })
    : panel.width
  const openWidth = panel.open ? fullWidth : 0
  const animatedWidth = useSharedValue(openWidth)
  React.useEffect(() => {
    animatedWidth.value = withTiming(openWidth, {
      duration: motion.isReduced
        ? 0
        : panel.open
          ? motion.enterMs
          : motion.exitMs,
      easing: panel.open ? motion.moveEasing : motion.exitEasing,
    })
  }, [animatedWidth, motion, openWidth, panel.open])
  const dockedStyle = useAnimatedStyle(() => ({
    width: animatedWidth.value,
    // Whole once the panel is at the width it opens to, and while it expands.
    marginRight: isCard
      ? gutter * Math.min(1, animatedWidth.value / panelWidth)
      : 0,
  }))

  if (placement === null) return null

  const contextValue: PanelContextValue = {
    id,
    label,
    side,
    views,
    placement,
    panel,
    view: views.find((entry) => entry.value === panel.view),
    isExpanded,
    setExpanded,
    setOpen: control.setOpen,
    reveal: control.reveal,
    hasExpand,
    setHasExpand,
  }

  const content = (
    <TextStyle className="cn-app-shell-panel-text">
      {views.length > 0 ? (
        <Tabs
          value={panel.view ?? undefined}
          onValueChange={control.reveal}
          className="cn-app-shell-panel-tabs-root min-h-0 flex-1 flex-col"
        >
          {renderTextChildren(children)}
        </Tabs>
      ) : (
        renderTextChildren(children)
      )}
    </TextStyle>
  )

  // Sheets and drawers leave the React tree, so parts inside read these again.
  const portalled = sidebarPortal(
    <AppShellContext value={shell}>
      <AppShellScrollContext value={scroll}>
        <PanelContext value={contextValue}>{content}</PanelContext>
      </AppShellScrollContext>
    </AppShellContext>
  )

  const viewShortcuts = views.map((view) => (
    <PanelViewShortcut key={view.value} panelId={id} view={view} />
  ))

  if (placement === "overlay") {
    return (
      <>
        {viewShortcuts}
        <Sheet open={panel.open} onOpenChange={control.setOpen}>
          <SheetContent
            nativeID={control.domId}
            side={side}
            showCloseButton={false}
            accessibilityLabel={label}
            data-app-shell-panel=""
            data-placement="overlay"
            className={cn("cn-app-shell-panel-sheet flex-col", className)}
            style={[
              {
                width: isExpanded ? windowWidth : panel.width,
                maxWidth: windowWidth - parseNumber(sheetMargin, 48),
              },
              style,
            ]}
          >
            {portalled}
          </SheetContent>
        </Sheet>
      </>
    )
  }

  if (placement === "drawer") {
    return (
      <>
        {viewShortcuts}
        <Drawer
          open={panel.open}
          onOpenChange={control.setOpen}
          showSwipeHandle
        >
          <DrawerContent
            nativeID={control.domId}
            accessibilityLabel={label}
            data-app-shell-panel=""
            data-placement="drawer"
            className={cn("cn-app-shell-panel-drawer flex-col", className)}
            style={style}
          >
            {portalled}
          </DrawerContent>
        </Drawer>
      </>
    )
  }

  if (placement === "swap") {
    return (
      <>
        {viewShortcuts}
        <SheetSurface
          nativeID={control.domId}
          accessibilityLabel={label}
          data-slot="app-shell-panel"
          data-placement="swap"
          data-state={panel.open ? "open" : "closed"}
          open={panel.open}
          onOpenChange={control.setOpen}
          side="bottom"
          className={cn("cn-app-shell-panel flex-col", className)}
          style={style}
        >
          <View
            data-slot="app-shell-panel-inner"
            className="cn-app-shell-panel-inner flex-col"
          >
            {portalled}
          </View>
        </SheetSurface>
      </>
    )
  }

  return (
    <PanelContext value={contextValue}>
      {viewShortcuts}
      <Animated.View
        nativeID={control.domId}
        aria-label={label}
        data-slot="app-shell-panel"
        data-side={side}
        data-placement={placement}
        data-state={panel.open ? "open" : "closed"}
        data-layout={isCard ? (panel.open ? "card" : "closed") : "flat"}
        data-edge={
          !isCard && panel.open ? (side === "right" ? "left" : "right") : "none"
        }
        accessibilityElementsHidden={!panel.open}
        importantForAccessibility={panel.open ? "auto" : "no-hide-descendants"}
        pointerEvents={panel.open ? "auto" : "none"}
        className={cn(
          "cn-app-shell-panel shrink-0 flex-col overflow-hidden",
          className
        )}
        style={[
          dockedStyle,
          getPanelFrame({
            isCard,
            statusBarHeight: getStatusBarHeight({
              hasStatusBar: shell.hasStatusBar,
              row: parseNumber(statusRow, 32),
              insetBottom: insets.bottom,
            }),
            insetTop: insets.top,
            insetBottom: insets.bottom,
            gutter,
            rowOffset,
          }),
          style,
        ]}
        {...props}
      >
        <View
          data-slot="app-shell-panel-inner"
          className="cn-app-shell-panel-inner flex-col"
          style={{ width: fullWidth }}
        >
          {content}
        </View>
      </Animated.View>
    </PanelContext>
  )
}

function AppShellPanelHeader({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { height: smallButton } = useControlSize("sm")
  const { placement } = usePanel()
  const { pinnedTriggers } = useAppShell()
  const [padding, gap] = useCSSVariable(["--density-12", "--density-6"])
  const isUnderToggle = placement === "inline" && pinnedTriggers > 0
  return (
    <View
      data-slot="app-shell-panel-header"
      data-floating={placement !== "inline"}
      data-placement={placement}
      className={cn(
        "cn-app-shell-panel-header shrink-0 flex-row items-center",
        className
      )}
      style={[
        isUnderToggle
          ? {
              paddingRight: getPanelHeaderEnd({
                rowPadding: parseNumber(padding, 12),
                buttonSize: smallButton,
                gap: parseNumber(gap, 6),
              }),
            }
          : undefined,
        style,
      ]}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

/** The panel's heading: its label, or the name of the view showing. */
function AppShellPanelTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { label, view } = usePanel()
  return (
    <Text
      data-slot="app-shell-panel-title"
      role="heading"
      numberOfLines={1}
      className={cn("cn-app-shell-panel-title min-w-0 flex-1", className)}
      {...props}
    >
      {children ?? view?.label ?? label}
    </Text>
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
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { placement, view, views, reveal } = usePanel()
  const parent = views.find((entry) => entry.value === view?.parent)
  if (!parent) return null
  return (
    <>
      <Button
        variant="ghost"
        size={placement === "inline" ? "icon-sm" : "icon"}
        accessibilityLabel={`Back to ${parent.label}`}
        data-slot="app-shell-panel-back"
        onPress={(event) => {
          onPress?.(event)
          reveal(parent.value)
        }}
        className={cn("cn-app-shell-panel-back shrink-0", className)}
        {...props}
      >
        <ChevronLeftIcon />
      </Button>
      <AppShellPanelTitle>{children}</AppShellPanelTitle>
    </>
  )
}

/**
 * The panel's views as tabs. Below 360pt they show icons only. A view opened
 * from another one takes the tabs' place (AppShellPanelBack).
 */
function AppShellPanelTabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsList>) {
  const { view: shown, views, panel, placement, isExpanded } = usePanel()
  if (shown?.parent !== undefined) return null
  const tabs = views.filter((view) => view.parent === undefined)
  // A drawer and a full screen are as wide as the phone, whatever width the
  // panel has on a larger one.
  const isPhone = placement === "drawer" || placement === "swap"
  const isCompact =
    !isPhone && !isExpanded && panel.width < PANEL_TABS_LABEL_WIDTH
  // Drawer tabs keep their natural width.
  const isStretched = placement === "swap"
  return (
    <TabsList
      data-slot="app-shell-panel-tabs"
      data-stretched={isStretched}
      className={cn("cn-app-shell-panel-tabs", className)}
      {...props}
    >
      {tabs.map((view) => (
        <TabsTrigger
          key={view.value}
          value={view.value}
          accessibilityLabel={getNavRailLabel(view)}
          data-compact={isCompact && view.icon !== undefined}
          data-stretched={isStretched}
          className="cn-app-shell-panel-tab"
        >
          {/* A phone's track has room for the names, not both. */}
          {isPhone ? null : <IconSlot icon={view.icon} />}
          <Text
            data-compact={isCompact && view.icon !== undefined}
            numberOfLines={1}
            className="cn-app-shell-panel-tab-label"
          >
            {view.label}
          </Text>
          {view.badge === undefined ? null : (
            <Text className="cn-app-shell-panel-tab-badge">{view.badge}</Text>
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
  onPress,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { label, placement, isExpanded, setExpanded, setHasExpand } = usePanel()
  const isShown = placement !== "drawer" && placement !== "swap"
  React.useLayoutEffect(() => {
    setHasExpand(isShown)
    return () => setHasExpand(false)
  }, [setHasExpand, isShown])
  if (!isShown) return null
  return (
    <Button
      variant="ghost"
      size={placement === "inline" ? "icon-sm" : "icon"}
      accessibilityLabel={`${isExpanded ? "Shrink" : "Expand"} ${label}`}
      data-slot="app-shell-panel-expand"
      data-state={isExpanded ? "open" : "closed"}
      onPress={(event) => {
        onPress?.(event)
        setExpanded(!isExpanded)
      }}
      className={cn("cn-app-shell-panel-expand", className)}
      {...props}
    >
      {children ?? (isExpanded ? <MinimizeIcon /> : <MaximizeIcon />)}
    </Button>
  )
}

function AppShellPanelClose({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { label, panel, placement, side, setOpen, hasExpand } = usePanel()
  const { pinnedTriggers } = useAppShell()
  if (!hasPanelClose({ placement, pinnedTriggers })) return null
  const isFloating = placement !== "inline"
  return (
    <Button
      variant="ghost"
      size={isFloating ? "icon" : "icon-sm"}
      accessibilityLabel={`Close ${label}`}
      data-slot="app-shell-panel-close"
      data-floating={isFloating}
      data-after-expand={hasExpand}
      onPress={() => setOpen(false)}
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
  children,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  return (
    <SheetSurfaceScrollView
      data-slot="app-shell-panel-content"
      className={cn("cn-app-shell-panel-content flex-1", className)}
      {...props}
    >
      {renderTextChildren(children)}
    </SheetSurfaceScrollView>
  )
}

/** One of the panel's views; shown while its tab is selected. */
function AppShellPanelView({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsContent>) {
  return (
    <TabsContent
      data-slot="app-shell-panel-view"
      className={cn("cn-app-shell-panel-view flex-1", className)}
      {...props}
    >
      <SheetSurfaceScrollView>
        {renderTextChildren(children)}
      </SheetSurfaceScrollView>
    </TabsContent>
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
}: React.ComponentProps<typeof View> & {
  /** Its heading. */
  label: React.ReactNode
  /** Small controls at the heading's end, such as an add button. */
  actions?: React.ReactNode
  /** The heading becomes a toggle that folds the content. */
  collapsible?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = !collapsible || (openProp ?? uncontrolledOpen)
  const heading = (
    <Text
      role={collapsible ? undefined : "heading"}
      numberOfLines={1}
      data-slot="app-shell-panel-section-label"
      className="cn-app-shell-panel-section-label min-w-0 shrink"
    >
      {label}
    </Text>
  )
  const content = (
    <View
      data-slot="app-shell-panel-section-content"
      className="cn-app-shell-panel-section-content min-w-0 flex-col"
    >
      {renderTextChildren(children)}
    </View>
  )
  return (
    <Collapsible
      open={open}
      onOpenChange={(next) => {
        setUncontrolledOpen(next)
        onOpenChange?.(next)
      }}
      data-slot="app-shell-panel-section"
      data-state={open ? "open" : "closed"}
      className={cn("cn-app-shell-panel-section min-w-0 flex-col", className)}
      {...props}
    >
      <View
        data-slot="app-shell-panel-section-header"
        className="cn-app-shell-panel-section-header flex-row items-center justify-between"
      >
        {collapsible ? (
          <CollapsibleTrigger className="cn-app-shell-panel-section-toggle min-w-0 shrink flex-row items-center">
            {heading}
            <TextStyle className="cn-app-shell-panel-section-chevron">
              <SidebarChevron open={open} />
            </TextStyle>
          </CollapsibleTrigger>
        ) : (
          heading
        )}
        {actions ? (
          <View
            data-slot="app-shell-panel-section-actions"
            className="cn-app-shell-panel-section-actions shrink-0 flex-row items-center"
          >
            {renderTextChildren(actions)}
          </View>
        ) : null}
      </View>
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
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Shows with this view alone. */
  view?: string
}) {
  const { panel } = usePanel()
  if (view !== undefined && panel.view !== view) return null
  return (
    <View
      data-slot="app-shell-panel-footer"
      className={cn(
        "cn-app-shell-panel-footer shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

/** Toggles a panel, or selects one of its views (VS Code's activity bar). */
function AppShellPanelTrigger({
  panel: panelId,
  view,
  className,
  children,
  onPress,
  ...props
}: React.ComponentProps<typeof Button> & {
  panel: string
  view?: string
}) {
  const shell = useAppShell()
  const panel = useShellPanel(panelId)
  const pinnedHost = usePinnedHost()
  const insets = useShellInsets()
  const { variant } = useSidebarLayout()
  const name = React.useId()
  const [row, padding, gutter, pageGutter] = useCSSVariable([
    "--density-48",
    "--density-12",
    "--density-8",
    "--density-24",
  ])
  const rowOffset = useShellRowOffset()
  const { height: smallButton } = useControlSize("sm")
  const isPhone = shell.size === "phone"
  const isPressed = view ? panel.open && panel.rootView === view : panel.open
  const anchor = getPanelTriggerAnchor({
    hasView: view !== undefined,
    side: panel.side,
    // An expanded panel has the toggle's spot, and its own close takes over.
    isFloating: panel.isFloating || panel.isExpanded,
    open: panel.open,
    width: panel.width,
  })
  const isAbsent = shell.absent[panelId] ?? false
  const isPinned = anchor.isPinned && !isAbsent

  const { setPinnedTriggers } = shell
  React.useLayoutEffect(() => {
    if (!isPinned) return
    setPinnedTriggers((count) => count + 1)
    return () => setPinnedTriggers((count) => count - 1)
  }, [isPinned, setPinnedTriggers])

  if (isAbsent) return null

  const hint = `${panel.open ? "Hide" : "Show"} ${panel.label.toLowerCase()}`
  const panelButton = (
    <Button
      variant="ghost"
      // A thumb's target on a phone, as the sidebar's toggle across from it.
      size={isPhone ? "icon" : "icon-sm"}
      accessibilityLabel={hint}
      // Not `aria-expanded`: a button holds its pressed fill while its popup is open,
      // and a panel isn't one. The glyph says it's open.
      accessibilityState={{ expanded: isPressed }}
      data-slot="app-shell-panel-trigger"
      data-state={isPressed ? "open" : "closed"}
      data-phone={isPhone}
      data-view={view}
      data-selected={view !== undefined && isPressed}
      onPress={(event) => {
        onPress?.(event)
        if (view) panel.select(view)
        else panel.toggle()
      }}
      className={cn("cn-app-shell-panel-trigger", className)}
      {...props}
    />
  )
  const glyph = children ?? (
    <SidebarToggleIcon open={isPressed} side={panel.side ?? "right"} />
  )
  // No tooltip: nothing hovers on a touch screen, and a long press taking over a
  // slow tap would leave the panel as it was.
  const button = React.cloneElement(panelButton, undefined, glyph)

  // A docked right panel's toggle keeps its spot, open or closed: it sits over the
  // frame's corner, and only its room stays in the header.
  if (isPinned) {
    return (
      <>
        <View
          data-slot="app-shell-panel-trigger-anchor"
          data-panel={panelId}
          data-pinned="true"
          data-state={panel.open ? "open" : "closed"}
          className="cn-app-shell-panel-trigger-anchor"
          style={{
            width: getPinnedAnchorWidth({
              isOpen: panel.open,
              buttonSize: smallButton,
              pageGutter: parseNumber(pageGutter, 24),
              rowPadding: parseNumber(padding, 12),
              gap: parseNumber(gutter, 8),
            }),
          }}
        />
        <Portal name={name} hostName={pinnedHost}>
          <View
            pointerEvents="box-none"
            className="absolute"
            style={getPinnedTriggerPosition({
              insetTop: insets.top,
              insetRight: insets.right,
              gutter: variant === "inset" ? parseNumber(gutter, 8) : 0,
              rowHeight: parseNumber(row, 40),
              buttonSize: smallButton,
              rowPadding: parseNumber(padding, 12),
              rowOffset,
            })}
          >
            {button}
          </View>
        </Portal>
      </>
    )
  }

  return (
    <View
      data-slot="app-shell-panel-trigger-anchor"
      data-panel={panelId}
      data-state={panel.open ? "open" : "closed"}
      className="cn-app-shell-panel-trigger-anchor"
    >
      {button}
    </View>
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
  useAppShellBottomClearance,
  useDragRegionProps,
  useShellPanel,
  useShellShortcut,
  useShellShortcuts,
  useShortcutLabel,
  type AppShellAction,
  type AppShellBreadcrumbItem,
  type AppShellMobileNav,
  type AppShellPanelViewOption,
  type AppShellWindow,
  type IconLike,
  type ShellShortcut,
}
