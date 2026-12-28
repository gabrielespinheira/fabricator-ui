"use client"

// Fabricator Sidebar. Keeps the upstream API (every export, prop, variant and
// data-slot) and adds:
//
// - SidebarRail drags to resize (clamped, past the minimum it collapses) and
//   clicks to collapse; its tooltip explains both with the shortcut.
// - `peek` reveals a collapsed sidebar as a floating card from its edge.
// - SidebarTrigger morphs its panel glyph between states and names the
//   shortcut in a tooltip.
// - SidebarGroup `collapsible` turns the label into an accordion toggle;
//   SidebarMenuSub `open` collapses a sub-tree on the moderate spring.
// - SidebarMenuButton `icon`, `status` and `dot`; SidebarGroupActions and
//   SidebarMenuActions clusters; arrow keys move between rows.
// - Each menu is a fluid hover container.
// - SidebarProvider `mobileSidebar="reveal"` shows the phone sidebar behind the
//   page instead of in a sheet over it, App Shell's default. Either way it
//   comes in from its side.
// - SubSidebar, written in a page, takes the place of the app's navigation in
//   SidebarContent while it is mounted, or is the page itself on phones.
//   useSubSidebar goes between the two levels from anywhere.
//
// Motion is CSS on the motion tokens, so --motion-scale reaches all of it.
import * as React from "react"
import { SidebarToggleIcon as AnimatedSidebarToggleIcon } from "@fabricator-ui/icons/animated/sidebar-toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { createPortal } from "react-dom"

import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import {
  FluidHoverHighlight,
  FluidHoverSelection,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/__base__/lib/fluid-hover"
import {
  getCurrentSubSidebar,
  getRevealDragProgress,
  getSubSidebarPlacement,
  isSubSidebarShown,
  putSubSidebar,
  removeSubSidebar,
  shouldRevealStayOpen,
  type SubSidebarLevels,
  type SubSidebarPlacement,
} from "@/registry/bases/__base__/lib/sidebar-model"
import {
  createTrackedStore,
  type TrackedStore,
  useTracked,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { Separator } from "@/registry/bases/__base__/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/registry/bases/__base__/ui/sheet"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const SIDEBAR_COOKIE_NAME = "sidebar_state"
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7
const SIDEBAR_WIDTH = "16rem"
const SIDEBAR_WIDTH_MOBILE = "18rem"
// A collapsed row (--density-32) plus the group padding on each side.
const SIDEBAR_WIDTH_ICON = "calc(var(--density-32) + 2 * var(--density-8))"
const SIDEBAR_KEYBOARD_SHORTCUT = "b"
/** Drag-resize clamp for SidebarRail (px). */
const SIDEBAR_MIN_WIDTH = 160
const SIDEBAR_MAX_WIDTH = 360
/** Dragging this far past the minimum collapses instead of bottoming out. */
const SIDEBAR_COLLAPSE_SLOP = 56
/** Hover-peek intent and leave delays (ms). */
const SIDEBAR_PEEK_DELAY = 150
const SIDEBAR_PEEK_DISMISS_DELAY = 250
/** The pointer crosses the rail on its way to the page, so its tooltip waits
 * longer than a button's before it opens (ms). */
const SIDEBAR_RAIL_TOOLTIP_DELAY = 900

/** A press on the page moves this far before it counts as a drag (px). */
const REVEAL_DRAG_SLOP = 4

type SidebarSide = "left" | "right"
type SidebarVariant = "sidebar" | "floating" | "inset"
type SidebarMobile = "sheet" | "reveal"
type SidebarPeek = "none" | "hover" | "click"

type SidebarContextProps = {
  state: "expanded" | "collapsed"
  open: boolean
  setOpen: (open: boolean | ((open: boolean) => boolean)) => void
  openMobile: boolean
  setOpenMobile: React.Dispatch<React.SetStateAction<boolean>>
  isMobile: boolean
  /** How the sidebar shows on phones. */
  mobileSidebar: SidebarMobile
  toggleSidebar: () => void
  /** Live width; SidebarRail's drag updates it. */
  width: string
  setWidth: (width: string) => void
  /** The edge the Sidebar sits on (reported by <Sidebar />). */
  side: SidebarSide
  /** The toggle shortcut ("mod+b", "[", …), or null when disabled. */
  shortcut: string | null
  peek: SidebarPeek
  /** True while a collapsed sidebar shows as a floating card. */
  isPeeking: boolean
  setIsPeeking: React.Dispatch<React.SetStateAction<boolean>>
  /** True while SidebarRail is being dragged. */
  isResizing: boolean
}

type SidebarInternalContextProps = {
  /** The look every Sidebar inside draws, over its own `variant`. */
  variant: SidebarVariant | undefined
  registerSide: (side: SidebarSide) => void
  collapsible: "offcanvas" | "icon" | "none" | null
  registerCollapsible: (collapsible: "offcanvas" | "icon" | "none") => void
  setIsResizing: React.Dispatch<React.SetStateAction<boolean>>
  // One hover-intent timer serves every surface that can float the sidebar
  // out (the edge strip, the trigger, the card itself), so moving between
  // them cancels a pending dismissal instead of racing a second timer.
  schedulePeek: () => void
  scheduleDismissPeek: () => void
  cancelPeekTimer: () => void
}

// A store and not the value: a rail drag changes the width on every frame,
// and a part renders again only when a field it reads changes.
const SidebarContext =
  React.createContext<TrackedStore<SidebarContextProps> | null>(null)
const SidebarInternalContext =
  React.createContext<SidebarInternalContextProps | null>(null)
// Rows read this and nothing else: a rail drag changes the width on every
// frame, and a context that carries it would render every row with it.
const SidebarCollapseContext = React.createContext<"icon" | undefined>(
  undefined
)

type SubSidebarState = SubSidebarLevels & {
  /** Where the sidebar draws the sub level. Null while it isn't mounted. */
  host: HTMLElement | null
}

type SubSidebarContextProps = {
  store: TrackedStore<SubSidebarState>
  /** The page brings one, so its place is held until it mounts. */
  isExpected: boolean
}

// A store, so a page that brings a sub sidebar renders nothing above itself.
const SubSidebarContext = React.createContext<SubSidebarContextProps | null>(
  null
)

/** What a sub sidebar's own parts read. Null outside one. */
const SubSidebarPartContext = React.createContext<{
  label: string
  placement: SubSidebarPlacement
  /** How far its rows are scrolled, kept as it moves between its places. */
  scrollTop: React.RefObject<number>
} | null>(null)

function useSidebar() {
  const context = useTracked(React.useContext(SidebarContext))
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}

function useSidebarInternal() {
  const context = React.useContext(SidebarInternalContext)
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.")
  }

  return context
}

function parseShortcut(shortcut: string) {
  const parts = shortcut.toLowerCase().split("+")
  const key = parts.pop() || "+"
  return { key, mod: parts.includes("mod") }
}

const subscribeNoop = () => () => {}

// Server and first client render agree on ⌘; the client corrects it.
function useIsApple() {
  return React.useSyncExternalStore(
    subscribeNoop,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform),
    () => true
  )
}

/** The shortcut as a keycap label: "⌘B", "Ctrl B", "[". */
function useShortcutLabel(shortcut: string) {
  const isApple = useIsApple()
  const { key, mod } = parseShortcut(shortcut)
  const label = key.length === 1 ? key.toUpperCase() : key
  if (!mod) return label
  return isApple ? `⌘${label}` : `Ctrl ${label}`
}

// Mounted providers, for the global shortcut. Only one provider answers a
// keypress: the innermost one containing focus or, with focus outside every
// provider, the outermost one (an app shell wrapping nested demos).
const mountedProviders: HTMLElement[] = []

function shouldAnswerShortcut(root: HTMLElement, target: HTMLElement) {
  if (root.contains(target)) {
    // A nested provider closer to the focus answers instead.
    return !mountedProviders.some(
      (element) =>
        element !== root && root.contains(element) && element.contains(target)
    )
  }
  if (mountedProviders.some((element) => element.contains(target))) {
    return false
  }
  const outermost = mountedProviders.find(
    (element) =>
      !mountedProviders.some(
        (other) => other !== element && other.contains(element)
      )
  )
  return outermost === root
}

function isTypingTarget(target: HTMLElement) {
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  )
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  persist = true,
  shortcut = `mod+${SIDEBAR_KEYBOARD_SHORTCUT}`,
  peek = "none",
  width: widthProp,
  widthMobile = SIDEBAR_WIDTH_MOBILE,
  mobileSidebar: mobileSidebarProp = "sheet",
  variant: forcedVariant,
  hasSubSidebar = false,
  onWidthChange,
  className,
  style,
  children,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Save the desktop state to the `sidebar_state` cookie. Default true. */
  persist?: boolean
  /**
   * The toggle shortcut: a key, optionally with `mod+` for ⌘ (macOS) or Ctrl.
   * Default "mod+b". A bare key ("[") is ignored while typing. null disables.
   */
  shortcut?: string | null
  /**
   * While collapsed, reveal the sidebar as a floating card from its edge, on
   * hover (after a short intent delay) or on click. Default "none".
   */
  peek?: SidebarPeek
  /** Starting width (SidebarRail resizes it). Default 16rem. */
  width?: string
  /** Width of the phone's sidebar sheet. Default 18rem. */
  widthMobile?: string
  /**
   * On phones the sidebar comes in from its side: a sheet over the page, or
   * `reveal`, where the page moves aside and shrinks to show the sidebar
   * behind it (App Shell's default). Default "sheet".
   */
  mobileSidebar?: SidebarMobile
  /**
   * The look of every Sidebar inside, over the Sidebar's own `variant`. The
   * App Shell sets `inset`, the only look it lays out around.
   */
  variant?: SidebarVariant
  /**
   * The current page brings a SubSidebar. Its place in the sidebar is held,
   * with placeholder rows, until it mounts. Work it out from the route.
   */
  hasSubSidebar?: boolean
  /** Called once when a SidebarRail resize ends, with the new width. */
  onWidthChange?: (width: string) => void
}) {
  const isMobile = useIsMobile()
  const [openMobile, setOpenMobile] = React.useState(false)
  const [side, setSide] = React.useState<SidebarSide>("left")
  const [collapsible, setCollapsible] = React.useState<
    "offcanvas" | "icon" | "none"
  >("offcanvas")
  // A sidebar that never collapses stays in the layout, so nothing to reveal.
  const mobileSidebar = collapsible === "none" ? "sheet" : mobileSidebarProp
  const wrapperRef = React.useRef<HTMLDivElement | null>(null)
  const mergedRef = useMergedRef(wrapperRef, ref)

  React.useEffect(() => {
    const element = wrapperRef.current
    if (!element) return
    mountedProviders.push(element)
    return () => {
      const index = mountedProviders.indexOf(element)
      if (index !== -1) mountedProviders.splice(index, 1)
    }
  }, [])

  // The width starts from the prop (or a --sidebar-width the consumer set in
  // `style`, the upstream way) and SidebarRail updates it. A new starting
  // width resets it, during that render.
  const startWidth =
    widthProp ??
    ((style as Record<string, string> | undefined)?.["--sidebar-width"] ||
      SIDEBAR_WIDTH)
  const [width, setWidth] = React.useState(startWidth)
  const [syncedStartWidth, setSyncedStartWidth] = React.useState(startWidth)
  if (syncedStartWidth !== startWidth) {
    setSyncedStartWidth(startWidth)
    setWidth(startWidth)
  }
  const [isResizing, setIsResizing] = React.useState(false)

  // Report the width once a rail drag ends, not on every frame of it.
  const onWidthChangeRef = React.useRef(onWidthChange)
  const wasResizing = React.useRef(false)
  React.useLayoutEffect(() => {
    onWidthChangeRef.current = onWidthChange
  })
  React.useEffect(() => {
    if (wasResizing.current && !isResizing) onWidthChangeRef.current?.(width)
    wasResizing.current = isResizing
  }, [isResizing, width])

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen)
  const open = openProp ?? _open
  const openRef = React.useRef(open)
  React.useLayoutEffect(() => {
    openRef.current = open
  })
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState =
        typeof value === "function" ? value(openRef.current) : value
      openRef.current = openState
      if (setOpenProp) {
        setOpenProp(openState)
      } else {
        _setOpen(openState)
      }

      // This sets the cookie to keep the sidebar state.
      if (persist) {
        document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`
      }
    },
    [setOpenProp, persist]
  )

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open)
  }, [isMobile, setOpen])

  // Peek: pinning the sidebar open, or turning peek off, ends a peek and
  // drops a pending intent timer.
  const [isPeeking, setIsPeeking] = React.useState(false)
  const peekTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const peekAllowed = peek !== "none" && collapsible === "offcanvas"
  if ((open || !peekAllowed) && isPeeking) setIsPeeking(false)
  const cancelPeekTimer = React.useCallback(() => {
    if (peekTimer.current) clearTimeout(peekTimer.current)
    peekTimer.current = null
  }, [])
  React.useEffect(() => {
    if (open || !peekAllowed) cancelPeekTimer()
  }, [open, peekAllowed, cancelPeekTimer])
  const schedulePeek = React.useCallback(() => {
    cancelPeekTimer()
    peekTimer.current = setTimeout(() => setIsPeeking(true), SIDEBAR_PEEK_DELAY)
  }, [cancelPeekTimer])
  const scheduleDismissPeek = React.useCallback(() => {
    cancelPeekTimer()
    peekTimer.current = setTimeout(
      () => setIsPeeking(false),
      SIDEBAR_PEEK_DISMISS_DELAY
    )
  }, [cancelPeekTimer])
  React.useEffect(() => cancelPeekTimer, [cancelPeekTimer])

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    if (shortcut == null) return
    const { key, mod } = parseShortcut(shortcut)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== key || event.altKey) return
      const target = event.target as HTMLElement
      if (mod) {
        if (!(event.metaKey || event.ctrlKey)) return
      } else if (event.metaKey || event.ctrlKey || isTypingTarget(target)) {
        // A bare key leaves ⌘[ / ⌘] to the browser and typing alone.
        return
      }
      const root = wrapperRef.current
      if (!root || !shouldAnswerShortcut(root, target)) return
      event.preventDefault()
      toggleSidebar()
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [shortcut, toggleSidebar])

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed"

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      mobileSidebar,
      openMobile,
      setOpenMobile,
      toggleSidebar,
      width,
      setWidth,
      side,
      shortcut,
      peek: peekAllowed ? peek : "none",
      isPeeking,
      setIsPeeking,
      isResizing,
    }),
    [
      state,
      open,
      setOpen,
      isMobile,
      mobileSidebar,
      openMobile,
      toggleSidebar,
      width,
      side,
      shortcut,
      peekAllowed,
      peek,
      isPeeking,
      isResizing,
    ]
  )

  // Parts read the store; it takes each new value once it has committed.
  const [store] = React.useState(() => createTrackedStore(contextValue))
  React.useLayoutEffect(() => {
    store.set(contextValue)
  }, [store, contextValue])

  const collapse =
    !isMobile && !open && collapsible === "icon" && !isPeeking
      ? ("icon" as const)
      : undefined

  const internalValue = React.useMemo<SidebarInternalContextProps>(
    () => ({
      variant: forcedVariant,
      registerSide: setSide,
      collapsible,
      registerCollapsible: setCollapsible,
      setIsResizing,
      schedulePeek,
      scheduleDismissPeek,
      cancelPeekTimer,
    }),
    [
      forcedVariant,
      collapsible,
      schedulePeek,
      scheduleDismissPeek,
      cancelPeekTimer,
    ]
  )

  const [subStore] = React.useState(() =>
    createTrackedStore<SubSidebarState>({
      entries: [],
      isOpen: true,
      host: null,
    })
  )
  const subValue = React.useMemo<SubSidebarContextProps>(
    () => ({ store: subStore, isExpected: hasSubSidebar }),
    [subStore, hasSubSidebar]
  )
  // Going back lasts while the phone's sidebar is open. The next opening finds
  // the page's list again.
  React.useLayoutEffect(() => {
    if (openMobile) subStore.set({ ...subStore.get(), isOpen: true })
  }, [openMobile, subStore])

  return (
    <SidebarContext.Provider value={store}>
      <SidebarInternalContext.Provider value={internalValue}>
        <SubSidebarContext.Provider value={subValue}>
          <SidebarCollapseContext.Provider value={collapse}>
            <div
              ref={mergedRef}
              data-slot="sidebar-wrapper"
              data-reveal={
                isMobile && mobileSidebar === "reveal"
                  ? openMobile
                    ? "open"
                    : "closed"
                  : undefined
              }
              data-reveal-side={
                isMobile && mobileSidebar === "reveal" ? side : undefined
              }
              style={
                {
                  "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
                  "--sidebar-width-mobile": widthMobile,
                  ...style,
                  "--sidebar-width": width,
                } as React.CSSProperties
              }
              className={cn(
                "cn-sidebar-wrapper group/sidebar-wrapper flex min-h-svh w-full has-[>[data-slot=sidebar][data-variant=inset]]:bg-sidebar",
                className
              )}
              {...props}
            >
              {children}
            </div>
          </SidebarCollapseContext.Provider>
        </SubSidebarContext.Provider>
      </SidebarInternalContext.Provider>
    </SidebarContext.Provider>
  )
}

/**
 * The phone sidebar as a surface behind the page: SidebarInset moves aside and
 * shrinks to uncover it, with the rest of the page still in view. The page is
 * inert while it is open. Focus moves in and returns; Escape, a tap on the page
 * or dragging the page back closes it.
 */
function SidebarReveal({
  side,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { side: SidebarSide }) {
  const { openMobile, setOpenMobile } = useSidebar()
  const surfaceRef = React.useRef<HTMLDivElement>(null)
  const previousFocus = React.useRef<Element | null>(null)
  const wasDragged = React.useRef(false)
  const drag = React.useRef<{
    startX: number
    lastX: number
    lastTime: number
    velocity: number
  } | null>(null)

  // Read before the page turns inert, which drops focus from the trigger.
  React.useLayoutEffect(() => {
    if (openMobile) previousFocus.current = document.activeElement
  }, [openMobile])

  React.useEffect(() => {
    if (!openMobile) return
    surfaceRef.current?.focus({ preventScroll: true })
    return () => {
      const previous = previousFocus.current
      if (previous instanceof HTMLElement) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [openMobile])

  const toDelta = (clientX: number, startX: number) =>
    side === "left" ? clientX - startX : startX - clientX

  const getProgress = (clientX: number, startX: number) =>
    getRevealDragProgress({
      deltaX: toDelta(clientX, startX),
      width: surfaceRef.current?.offsetWidth ?? 1,
    })

  const endDrag = (button: HTMLElement) => {
    const wrapper = button.closest<HTMLElement>('[data-slot="sidebar-wrapper"]')
    wrapper?.removeAttribute("data-reveal-dragging")
    wrapper?.style.removeProperty("--sidebar-reveal-progress")
    drag.current = null
  }

  return (
    <>
      <div
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-label="Sidebar"
        tabIndex={-1}
        inert={!openMobile}
        data-sidebar="sidebar"
        data-slot="sidebar"
        data-mobile="true"
        data-side={side}
        data-state={openMobile ? "open" : "closed"}
        className={cn(
          "cn-sidebar-reveal absolute inset-y-0 flex flex-col text-sidebar-foreground outline-none",
          className
        )}
        onKeyDown={(event) => {
          // A menu in a portal bubbles here too; it closes itself.
          const isInside =
            event.target instanceof Node &&
            event.currentTarget.contains(event.target)
          if (event.key === "Escape" && isInside) setOpenMobile(false)
        }}
        {...props}
      >
        <div
          data-slot="sidebar-inner"
          className="cn-sidebar-inner flex h-full w-full flex-col"
        >
          {children}
        </div>
      </div>
      {openMobile && (
        <button
          type="button"
          aria-label="Close sidebar"
          data-slot="sidebar-reveal-close"
          data-side={side}
          className="cn-sidebar-reveal-close absolute inset-y-0 z-20 touch-none outline-none"
          onClick={() => {
            if (!wasDragged.current) setOpenMobile(false)
            wasDragged.current = false
          }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            wasDragged.current = false
            drag.current = {
              startX: event.clientX,
              lastX: event.clientX,
              lastTime: event.timeStamp,
              velocity: 0,
            }
          }}
          onPointerMove={(event) => {
            const current = drag.current
            if (!current) return
            if (Math.abs(event.clientX - current.startX) < REVEAL_DRAG_SLOP) {
              return
            }
            wasDragged.current = true
            const elapsed = event.timeStamp - current.lastTime
            if (elapsed > 0) {
              current.velocity = toDelta(event.clientX, current.lastX) / elapsed
              current.lastX = event.clientX
              current.lastTime = event.timeStamp
            }
            const wrapper = event.currentTarget.closest<HTMLElement>(
              '[data-slot="sidebar-wrapper"]'
            )
            wrapper?.setAttribute("data-reveal-dragging", "")
            wrapper?.style.setProperty(
              "--sidebar-reveal-progress",
              String(getProgress(event.clientX, current.startX))
            )
          }}
          onPointerUp={(event) => {
            const current = drag.current
            endDrag(event.currentTarget)
            if (!current || !wasDragged.current) return
            const stayOpen = shouldRevealStayOpen({
              progress: getProgress(current.lastX, current.startX),
              velocity: current.velocity,
              restedFor: event.timeStamp - current.lastTime,
            })
            if (!stayOpen) setOpenMobile(false)
          }}
          onPointerCancel={(event) => endDrag(event.currentTarget)}
        />
      )}
    </>
  )
}

function Sidebar({
  side = "left",
  variant: variantProp = "sidebar",
  collapsible = "offcanvas",
  bordered = true,
  className,
  children,
  dir,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right"
  /** Inside an App Shell the shell picks it: always `inset`. */
  variant?: SidebarVariant
  collapsible?: "offcanvas" | "icon" | "none"
  /** The `sidebar` variant's inner-edge border. Default true. */
  bordered?: boolean
}) {
  const {
    isMobile,
    mobileSidebar,
    state,
    openMobile,
    setOpenMobile,
    peek,
    isPeeking,
  } = useSidebar()
  const {
    variant: forcedVariant,
    registerSide,
    registerCollapsible,
  } = useSidebarInternal()
  const variant = forcedVariant ?? variantProp

  // The provider mirrors these into peek and the shortcut tooltips.
  React.useEffect(() => registerSide(side), [side, registerSide])
  React.useEffect(
    () => registerCollapsible(collapsible),
    [collapsible, registerCollapsible]
  )

  if (collapsible === "none") {
    return (
      <div
        data-slot="sidebar"
        className={cn(
          "flex h-full w-(--sidebar-width) flex-col bg-sidebar text-sidebar-foreground",
          className
        )}
        {...props}
      >
        {children}
      </div>
    )
  }

  if (isMobile && mobileSidebar === "reveal") {
    return (
      <SidebarReveal side={side} className={className} {...props}>
        {children}
      </SidebarReveal>
    )
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className="w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden"
          style={
            {
              "--sidebar-width": "var(--sidebar-width-mobile)",
            } as React.CSSProperties
          }
          side={side}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Sidebar</SheetTitle>
            <SheetDescription>Displays the mobile sidebar.</SheetDescription>
          </SheetHeader>
          <div className="flex h-full w-full flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <SidebarDesktop
      side={side}
      variant={variant}
      collapsible={collapsible}
      bordered={bordered}
      state={state}
      peeking={peek !== "none" && state === "collapsed" && isPeeking}
      className={className}
      {...props}
    >
      {children}
    </SidebarDesktop>
  )
}

function SidebarDesktop({
  side,
  variant,
  collapsible,
  bordered,
  state,
  peeking,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  side: SidebarSide
  variant: "sidebar" | "floating" | "inset"
  collapsible: "offcanvas" | "icon"
  bordered: boolean
  state: "expanded" | "collapsed"
  peeking: boolean
}) {
  const { peek, isPeeking, setIsPeeking, isResizing } = useSidebar()
  const { schedulePeek, scheduleDismissPeek, cancelPeekTimer } =
    useSidebarInternal()
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const peekArmed = peek !== "none" && state === "collapsed" && !isResizing

  // While peeking: Escape and an outside press dismiss. Hover mode holds the
  // peek by geometry, not enter/leave: a portalled tooltip or menu over the
  // card fires pointerleave although the pointer never left the sidebar.
  React.useEffect(() => {
    if (!(peekArmed && isPeeking)) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsPeeking(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element
      if (rootRef.current?.contains(target)) return
      // A press in a popup the card opened (a row's menu) isn't outside.
      if (target.closest?.('[role="menu"], [role="listbox"], [role="dialog"]'))
        return
      setIsPeeking(false)
    }
    let wasInside = true
    const onPointerMove = (event: PointerEvent) => {
      const card = containerRef.current
      if (!card) return
      const box = card.getBoundingClientRect()
      const inside =
        event.clientX >= box.left - 8 &&
        event.clientX <= box.right + 8 &&
        event.clientY >= box.top - 8 &&
        event.clientY <= box.bottom + 8
      if (inside) {
        wasInside = true
        cancelPeekTimer()
      } else if (wasInside) {
        wasInside = false
        scheduleDismissPeek()
      }
    }
    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    if (peek === "hover")
      document.addEventListener("pointermove", onPointerMove)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("pointermove", onPointerMove)
    }
  }, [
    peekArmed,
    isPeeking,
    setIsPeeking,
    peek,
    cancelPeekTimer,
    scheduleDismissPeek,
  ])

  return (
    <div
      ref={rootRef}
      className="group peer hidden text-sidebar-foreground md:block"
      data-state={state}
      // A peeking sidebar lays out as expanded (the container slides back in)
      // while its gap stays closed and data-state stays collapsed.
      data-collapsible={state === "collapsed" && !peeking ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-peek={peekArmed ? peek : undefined}
      data-peeking={peeking ? "" : undefined}
      data-resizing={isResizing ? "" : undefined}
      data-slot="sidebar"
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "cn-sidebar-gap relative w-(--sidebar-width) bg-transparent",
          "group-data-peeking:w-0 group-data-[collapsible=offcanvas]:w-0",
          "group-data-[side=right]:rotate-180",
          "group-data-resizing:transition-none",
          variant === "floating"
            ? "group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "group-data-[collapsible=icon]:w-(--sidebar-width-icon)"
        )}
      />
      <div
        ref={containerRef}
        data-slot="sidebar-container"
        data-side={side}
        className={cn(
          "cn-sidebar-container fixed inset-y-0 z-10 hidden h-svh w-(--sidebar-width) group-data-peeking:z-50 group-data-resizing:transition-none data-[side=left]:left-0 data-[side=left]:group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)] data-[side=right]:right-0 data-[side=right]:group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)] md:flex",
          // A floating card has room all round. Inset runs the full height:
          // its rows keep 8px from every edge, the main card's own margin, and
          // a peek floats as a card.
          variant === "floating" &&
            "p-2 group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]",
          variant === "inset" &&
            "group-data-peeking:p-2 group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
          variant === "sidebar" &&
            cn(
              "group-data-peeking:py-2 group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
              bordered &&
                !peeking &&
                "group-data-[side=left]:border-r group-data-[side=right]:border-l"
            ),
          className
        )}
        onPointerEnter={
          peekArmed && peek === "hover" ? cancelPeekTimer : undefined
        }
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="cn-sidebar-inner flex size-full flex-col"
        >
          {children}
        </div>
      </div>
      {peekArmed && (
        // The collapsed sidebar's reveal affordance: a strip on its edge
        // whose hairline brightens on hover.
        <button
          type="button"
          data-sidebar="peek-strip"
          data-slot="sidebar-peek-strip"
          data-side={side}
          aria-label="Show sidebar"
          aria-expanded={isPeeking}
          className="cn-sidebar-peek-strip fixed inset-y-0 z-40 w-3 outline-none data-[side=left]:left-0 data-[side=right]:right-0"
          onPointerEnter={
            peek === "hover"
              ? (event) => {
                  if (event.pointerType === "mouse") schedulePeek()
                }
              : undefined
          }
          onPointerLeave={
            peek === "hover"
              ? () => {
                  if (!isPeeking) cancelPeekTimer()
                }
              : undefined
          }
          onClick={() => {
            cancelPeekTimer()
            setIsPeeking(true)
          }}
        />
      )}
    </div>
  )
}

function SidebarToggleIcon({
  open,
  side,
  className,
}: {
  open: boolean
  side: SidebarSide
  className?: string
}) {
  return (
    <AnimatedSidebarToggleIcon
      data-slot="sidebar-toggle-icon"
      data-state={open ? "open" : "closed"}
      open={open}
      side={side}
      variant="fill"
      className={cn("cn-sidebar-toggle-icon", className)}
    />
  )
}

function SidebarTrigger({
  className,
  onClick,
  onPointerEnter,
  onPointerLeave,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const {
    toggleSidebar,
    open,
    openMobile,
    isMobile,
    side,
    shortcut,
    peek,
    isPeeking,
  } = useSidebar()
  const { schedulePeek, cancelPeekTimer } = useSidebarInternal()
  const expanded = isMobile ? openMobile : open
  // With hover peek, resting on the collapsed trigger floats the sidebar out
  // like the edge strip does (the same intent timer).
  const hoverPeek = peek === "hover" && !isMobile && !open

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            data-sidebar="trigger"
            data-slot="sidebar-trigger"
            variant="ghost"
            size="icon-sm"
            className={cn("cn-sidebar-trigger", className)}
            onClick={(event) => {
              onClick?.(event)
              toggleSidebar()
            }}
            onPointerEnter={(event) => {
              onPointerEnter?.(event)
              if (!hoverPeek || event.pointerType !== "mouse") return
              if (isPeeking) cancelPeekTimer()
              else schedulePeek()
            }}
            onPointerLeave={(event) => {
              onPointerLeave?.(event)
              // While peeking, the card's geometry watcher owns dismissal.
              if (hoverPeek && !isPeeking) cancelPeekTimer()
            }}
            {...props}
          />
        }
      >
        {children ?? <SidebarToggleIcon open={expanded} side={side} />}
        <span className="sr-only">Toggle Sidebar</span>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {expanded ? "Collapse sidebar" : "Expand sidebar"}
        {shortcut != null && <SidebarShortcutKbd shortcut={shortcut} />}
      </TooltipContent>
    </Tooltip>
  )
}

function SidebarShortcutKbd({ shortcut }: { shortcut: string }) {
  return <Kbd className="cn-sidebar-shortcut">{useShortcutLabel(shortcut)}</Kbd>
}

function SidebarRail({
  className,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  ...props
}: React.ComponentProps<"button">) {
  const { toggleSidebar, setOpen, setWidth, side, state, shortcut } =
    useSidebar()
  const { setIsResizing } = useSidebarInternal()
  const drag = React.useRef<{
    startX: number
    startWidth: number
    moved: boolean
    collapsed: boolean
  } | null>(null)
  const [dragging, setDragging] = React.useState(false)
  const [tooltipOpen, setTooltipOpen] = React.useState(false)
  const expanded = state === "expanded"

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event)
    if (event.button !== 0) return
    // Only an expanded sidebar resizes; a collapsed one opens on click.
    const container = event.currentTarget.closest<HTMLElement>(
      '[data-slot="sidebar-container"]'
    )
    if (!container || !expanded) {
      drag.current = {
        startX: event.clientX,
        startWidth: 0,
        moved: false,
        collapsed: true,
      }
      return
    }
    drag.current = {
      startX: event.clientX,
      startWidth: container.offsetWidth,
      moved: false,
      collapsed: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event)
    const current = drag.current
    if (!current || !current.startWidth) return
    const dx = event.clientX - current.startX
    if (!current.moved && Math.abs(dx) < 4) return
    if (!current.moved) {
      current.moved = true
      setDragging(true)
      setIsResizing(true)
    }
    const raw = current.startWidth + (side === "left" ? dx : -dx)
    // Dragged well past the minimum: preview the collapse, but keep the drag
    // alive so pulling back re-expands. Nothing commits until release.
    if (raw < SIDEBAR_MIN_WIDTH - SIDEBAR_COLLAPSE_SLOP) {
      if (!current.collapsed) {
        current.collapsed = true
        setWidth(`${SIDEBAR_MIN_WIDTH}px`)
        setOpen(false)
      }
      return
    }
    if (current.collapsed) {
      current.collapsed = false
      setOpen(true)
    }
    setWidth(
      `${Math.round(Math.max(SIDEBAR_MIN_WIDTH, Math.min(SIDEBAR_MAX_WIDTH, raw)))}px`
    )
  }

  const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDragging(false)
    setIsResizing(false)
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerUp?.(event)
    const current = drag.current
    drag.current = null
    endDrag(event)
    // A press that never became a drag is the click: collapse or expand.
    if (current && !current.moved) toggleSidebar()
  }

  const handlePointerCancel = (
    event: React.PointerEvent<HTMLButtonElement>
  ) => {
    onPointerCancel?.(event)
    drag.current = null
    endDrag(event)
  }

  return (
    <Tooltip
      open={!dragging && tooltipOpen}
      onOpenChange={setTooltipOpen}
      trackCursorAxis="y"
    >
      <TooltipTrigger
        delay={SIDEBAR_RAIL_TOOLTIP_DELAY}
        render={
          <button
            data-sidebar="rail"
            data-slot="sidebar-rail"
            data-dragging={dragging ? "" : undefined}
            aria-label={
              expanded ? "Resize or collapse sidebar" : "Expand sidebar"
            }
            tabIndex={-1}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            className={cn(
              // touch-none: a touch drag would otherwise scroll and cancel.
              "cn-sidebar-rail absolute inset-y-0 z-20 hidden w-4 touch-none group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:start-1/2 after:w-px sm:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2",
              "group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full",
              "[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
              "[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
              className
            )}
            {...props}
          />
        }
      />
      <TooltipContent
        side={side === "left" ? "right" : "left"}
        sideOffset={8}
        className="cn-sidebar-rail-tooltip"
      >
        {expanded ? (
          <span className="flex flex-col items-start gap-1.5">
            <span>
              <span className="cn-sidebar-rail-tooltip-verb">Drag</span> to
              resize
            </span>
            <span className="flex items-center gap-1.5">
              <span>
                <span className="cn-sidebar-rail-tooltip-verb">Click</span> to
                collapse
              </span>
              {shortcut != null && <SidebarShortcutKbd shortcut={shortcut} />}
            </span>
          </span>
        ) : (
          <>
            <span>
              <span className="cn-sidebar-rail-tooltip-verb">Click</span> to
              expand
            </span>
            {shortcut != null && <SidebarShortcutKbd shortcut={shortcut} />}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  const sidebar = useTracked(React.useContext(SidebarContext))
  const isRevealOpen =
    sidebar !== null &&
    sidebar.isMobile &&
    sidebar.mobileSidebar === "reveal" &&
    sidebar.openMobile
  return (
    <main
      inert={isRevealOpen || undefined}
      data-slot="sidebar-inset"
      className={cn(
        "cn-sidebar-inset relative flex w-full flex-1 flex-col",
        className
      )}
      {...props}
    />
  )
}

function SidebarInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("cn-sidebar-input", className)}
      {...props}
    />
  )
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("cn-sidebar-header flex flex-col", className)}
      {...props}
    />
  )
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("cn-sidebar-footer flex flex-col", className)}
      {...props}
    />
  )
}

function SidebarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("cn-sidebar-separator w-auto", className)}
      {...props}
    />
  )
}

const SIDEBAR_CONTENT =
  "flex min-h-0 flex-1 flex-col overflow-auto group-data-[collapsible=icon]:overflow-hidden"

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  const sub = React.use(SubSidebarContext)
  const part = React.use(SubSidebarPartContext)
  if (sub && !part) {
    return <SidebarLevels sub={sub} className={className} {...props} />
  }
  return (
    <SidebarScroller
      placement={part?.placement}
      scrollTop={part?.scrollTop}
      className={className}
      {...props}
    />
  )
}

/** A sub sidebar's rows, back where they were when it changes places. */
function SidebarScroller({
  placement,
  scrollTop,
  className,
  ref,
  onScroll,
  ...props
}: React.ComponentProps<"div"> & {
  placement?: SubSidebarPlacement
  scrollTop?: React.RefObject<number>
}) {
  const elementRef = React.useRef<HTMLDivElement | null>(null)
  const mergedRef = useMergedRef(elementRef, ref)
  // Its new place may get its height only after this commit, so it is put back
  // on each new size until it gets there or someone scrolls it.
  const restored = React.useRef<number | null>(null)
  React.useLayoutEffect(() => {
    const element = elementRef.current
    const target = scrollTop?.current
    if (!element || !target) return
    const restore = () => {
      element.scrollTop = target
      restored.current = element.scrollTop
      if (Math.abs(element.scrollTop - target) < 1) observer.disconnect()
    }
    const observer = new ResizeObserver(() => {
      if (restored.current !== null) restore()
    })
    observer.observe(element)
    restore()
    return () => {
      restored.current = null
      observer.disconnect()
    }
  }, [scrollTop])
  return (
    <div
      ref={mergedRef}
      data-slot="sidebar-content"
      data-sidebar="content"
      data-placement={placement}
      onScroll={(event) => {
        onScroll?.(event)
        const { scrollTop: top } = event.currentTarget
        if (!scrollTop || top === restored.current) return
        restored.current = null
        scrollTop.current = top
      }}
      className={cn("cn-sidebar-content", SIDEBAR_CONTENT, className)}
      {...props}
    />
  )
}

/**
 * The sidebar's scrolling area with its two levels: the app's navigation, and
 * over it the page's sub sidebar while one is mounted. The navigation stays
 * mounted behind it, with its scroll and its open sections.
 */
function SidebarLevels({
  sub: { store, isExpected },
  className,
  onClick,
  ...props
}: React.ComponentProps<"div"> & { sub: SubSidebarContextProps }) {
  const { open, setOpen, isMobile } = useSidebar()
  const isRail = useSidebarCollapse() === "icon"
  const currentId = useTrackedSelector(
    store,
    ({ entries }) => getCurrentSubSidebar(entries)?.id ?? null
  )
  const isEmpty = useTrackedSelector(
    store,
    ({ entries }) => entries.length === 0
  )
  const isShown = useTrackedSelector(store, (levels) =>
    isSubSidebarShown({ levels, isExpected, isRail })
  )
  const isWaiting = isEmpty && isExpected
  const hasSub = currentId !== null || isWaiting
  const mainRef = React.useRef<HTMLDivElement>(null)
  const hostRef = React.useRef<HTMLDivElement>(null)

  // One SidebarContent holds the level: the first of them to mount.
  React.useLayoutEffect(() => {
    const host = hostRef.current
    if (!host || store.get().host) return
    store.set({ ...store.get(), host })
    return () => store.set({ ...store.get(), host: null })
  }, [store])

  // A rail has no room for a list. Picking a page there that brings one opens
  // the sidebar for it, and leaving that page gives the rail back.
  const isWanted = React.useRef(false)
  const isBorrowed = React.useRef(false)
  const borrow = () => {
    isWanted.current = false
    isBorrowed.current = true
    setOpen(true)
  }
  const syncRail = React.useEffectEvent(() => {
    if (hasSub && isWanted.current && isRail) borrow()
    if (!hasSub && isBorrowed.current) setOpen(false)
  })
  React.useEffect(() => syncRail(), [hasSub, currentId])
  React.useEffect(() => {
    if (!open) isBorrowed.current = false
  }, [open])

  // The level that leaves takes focus with it, so it moves to the other one:
  // to the way back, once the page has brought it, or to the row for the page
  // that's open.
  const wasShown = React.useRef(isShown)
  const isFocusOwed = React.useRef(false)
  React.useLayoutEffect(() => {
    const active = document.activeElement
    if (wasShown.current !== isShown) {
      wasShown.current = isShown
      const from = isShown ? mainRef.current : hostRef.current
      isFocusOwed.current = Boolean(from?.contains(active))
    }
    if (!isFocusOwed.current) return
    const target = isShown
      ? hostRef.current?.querySelector<HTMLElement>(
          "[data-slot=sub-sidebar-back]"
        )
      : mainRef.current?.querySelector<HTMLElement>("[aria-current=page]")
    if (!target) return
    isFocusOwed.current = false
    // Someone may have moved on while the page was loading.
    if (active === document.body || active?.closest("[inert]")) {
      target.focus({ preventScroll: true })
    }
  }, [isShown, currentId])

  return (
    <div
      data-slot="sidebar-levels"
      data-level={isShown ? "sub" : "main"}
      data-stacked={hasSub ? "" : undefined}
      // One level needs no box of its own, so it lays out as it always has.
      className="group/sidebar-levels contents data-stacked:relative data-stacked:flex data-stacked:min-h-0 data-stacked:flex-1 data-stacked:flex-col data-stacked:overflow-hidden"
    >
      <div
        ref={mainRef}
        data-slot="sidebar-content"
        data-sidebar="content"
        inert={isShown}
        className={cn(
          "cn-sidebar-content cn-sidebar-level-main",
          SIDEBAR_CONTENT,
          className
        )}
        {...props}
        onClick={(event) => {
          onClick?.(event)
          const row =
            event.target instanceof Element
              ? event.target.closest("[data-sidebar=menu-button]")
              : null
          if (!row || isMobile) return
          // The row of the page that's open brings its sub sidebar back.
          const isCurrent = row.matches("[aria-current=page]")
          if (isCurrent && currentId !== null) {
            store.set({ ...store.get(), isOpen: true })
            if (isRail) borrow()
          } else {
            isWanted.current = isRail
          }
        }}
      />
      <div
        ref={hostRef}
        data-slot="sub-sidebar-host"
        inert={!isShown}
        className="cn-sub-sidebar-host absolute inset-0 hidden flex-col group-data-stacked/sidebar-levels:flex"
      >
        {isWaiting && <SubSidebarWaiting />}
      </div>
    </div>
  )
}

/** Holds a sub sidebar's place until the page that brings it has mounted. */
function SubSidebarWaiting() {
  return (
    <div
      aria-hidden
      data-slot="sub-sidebar-waiting"
      className="cn-sub-sidebar-waiting flex flex-col"
    >
      <Skeleton className="cn-sub-sidebar-waiting-title" />
      {SKELETON_WIDTHS.map((width) => (
        <div
          key={width}
          className="cn-sub-sidebar-waiting-row flex items-center"
        >
          <Skeleton className="cn-sub-sidebar-waiting-media shrink-0 rounded-full" />
          <Skeleton className="cn-sub-sidebar-waiting-text" style={{ width }} />
        </div>
      ))}
    </div>
  )
}

/**
 * A page's own level of the sidebar: its mail, its cases, its sections. Write
 * it in the page, first in the main column. While it is mounted it takes the
 * place of the app's navigation in SidebarContent; the sidebar's header and
 * footer stay. It keeps the page's state and context.
 */
function SubSidebar({
  label,
  mobile = "sidebar",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "aria-label"> & {
  /** Names it for assistive tech, and is SubSidebarHeader's title. */
  label: string
  /**
   * On phones: in the sidebar, or `page`, where it is the page and the header
   * and content after it step aside. Pass `page` while nothing is picked and
   * `sidebar` once a record is open, with a button back to the list.
   */
  mobile?: SubSidebarPlacement
}) {
  const sub = React.use(SubSidebarContext)
  if (!sub) {
    throw new Error("SubSidebar must be used within a SidebarProvider.")
  }
  const { store } = sub
  const { isMobile } = useSidebar()
  const placement = getSubSidebarPlacement({ isMobile, mobile })
  const id = React.useId()
  React.useLayoutEffect(() => {
    store.set({
      ...store.get(),
      ...putSubSidebar(store.get(), { id, label, placement }),
    })
  }, [store, id, label, placement])
  React.useLayoutEffect(
    () => () =>
      store.set({ ...store.get(), ...removeSubSidebar(store.get(), id) }),
    [store, id]
  )
  const host = useTrackedSelector(store, (value) => value.host)
  const isBehind = useTrackedSelector(store, ({ entries }) => {
    const current = getCurrentSubSidebar(entries)
    return current !== null && current.id !== id
  })

  // Before the browser says how wide it is, a list that would be a phone's
  // page is drawn as one, so a phone's first frame is already right.
  const isInPlace = placement === "page" || (!host && mobile === "page")
  const shown = isInPlace ? "page" : "sidebar"
  const scrollTop = React.useRef(0)
  const part = React.useMemo(
    () => ({ label, placement: shown, scrollTop }) as const,
    [label, shown]
  )
  const section = (
    <SubSidebarPartContext.Provider value={part}>
      {/* Its rows are never the rail's. */}
      <SidebarCollapseContext.Provider value={undefined}>
        <section
          aria-label={label}
          data-slot="sub-sidebar"
          data-placement={shown}
          hidden={!isInPlace && isBehind}
          className={cn(
            "cn-sub-sidebar flex min-h-0 flex-1 flex-col data-[placement=page]:md:hidden [&[hidden]]:hidden",
            className
          )}
          {...props}
        >
          {children}
        </section>
      </SidebarCollapseContext.Provider>
    </SubSidebarPartContext.Provider>
  )
  if (isInPlace) return section
  return host ? createPortal(section, host) : null
}

/**
 * The first row of a sub sidebar: the way back to the app's navigation, the
 * label and, as children, one or two small actions. Where the sub sidebar is a
 * phone's page, it is that page's header, with the sidebar's toggle.
 */
function SubSidebarHeader({
  onBack,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** Goes back somewhere else, such as out of a filter to the page's list. */
  onBack?: () => void
}) {
  const part = React.use(SubSidebarPartContext)
  if (!part) {
    throw new Error("SubSidebarHeader must be used within a SubSidebar.")
  }
  const { label, placement } = part
  const { setOpen } = useSubSidebar()
  const isPage = placement === "page"
  const Heading = isPage ? "h1" : "h2"
  return (
    <div
      data-slot="sub-sidebar-header"
      data-placement={placement}
      className={cn(
        "cn-sub-sidebar-header flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {isPage && !onBack ? (
        <SidebarTrigger />
      ) : (
        <Button
          data-slot="sub-sidebar-back"
          variant="ghost"
          size="icon-sm"
          aria-label={onBack ? "Back" : "Back to the main menu"}
          onClick={() => (onBack ? onBack() : setOpen(false))}
        >
          <IconPlaceholder
            lucide="ChevronLeftIcon"
            tabler="IconChevronLeft"
            hugeicons="ArrowLeft01Icon"
            phosphor="CaretLeftIcon"
            remixicon="RiArrowLeftSLine"
            className="cn-rtl-flip"
          />
        </Button>
      )}
      <Heading
        data-slot="sub-sidebar-title"
        className="cn-sub-sidebar-title min-w-0 flex-1 truncate"
      >
        {label}
      </Heading>
      {children}
    </div>
  )
}

/** The sidebar's two levels, from anywhere inside the provider. */
function useSubSidebar() {
  const sub = React.use(SubSidebarContext)
  if (!sub) {
    throw new Error("useSubSidebar must be used within a SidebarProvider.")
  }
  const { store, isExpected } = sub
  const { isMobile, setOpen: setSidebarOpen, setOpenMobile } = useSidebar()
  const isRail = useSidebarCollapse() === "icon"
  const label = useTrackedSelector(
    store,
    ({ entries }) => getCurrentSubSidebar(entries)?.label ?? null
  )
  const isOpen = useTrackedSelector(store, (levels) =>
    isSubSidebarShown({ levels, isExpected, isRail })
  )
  const setOpen = React.useCallback(
    (next: boolean) => {
      const isMounted = getCurrentSubSidebar(store.get().entries) !== null
      if (next && isMounted) {
        if (isMobile) setOpenMobile(true)
        else setSidebarOpen(true)
      }
      store.set({ ...store.get(), isOpen: next })
    },
    [store, isMobile, setOpenMobile, setSidebarOpen]
  )
  return React.useMemo(
    () => ({
      /** The sub sidebar's label. Null while the page has none in the sidebar. */
      label,
      /** The sidebar shows it, and not the app's navigation. */
      isOpen,
      /** Shows it, opening the sidebar if needed, or the app's navigation. */
      setOpen,
    }),
    [label, isOpen, setOpen]
  )
}

type SidebarGroupContextProps = {
  open: boolean
  toggle: () => void
  contentId: string
  /** Header actions over the label's end edge, which the label pads past. */
  actionsCount: number
}

const SidebarGroupContext =
  React.createContext<SidebarGroupContextProps | null>(null)

/** True inside SidebarGroupActions / SidebarMenuActions: actions flow in the
 *  cluster's row instead of positioning themselves. */
const SidebarActionsClusterContext = React.createContext(false)

function SidebarGroup({
  className,
  collapsible = false,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /**
   * Make the SidebarGroupLabel a toggle that collapses everything after it.
   * Uncontrolled by default; pass `open` and `onOpenChange` to control it.
   */
  collapsible?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolledOpen
  const collapse = useSidebarCollapse()
  const contentId = React.useId()
  const toggle = React.useCallback(() => {
    const next = !open
    setUncontrolledOpen(next)
    onOpenChange?.(next)
  }, [open, onOpenChange])

  // The label and header actions stay put; everything after the label rides
  // in the collapse. Without a SidebarGroupLabel child the group is untouched.
  let content: React.ReactNode = children
  let actionsCount = 0
  if (collapsible) {
    const kids = React.Children.toArray(children)
    const labelIndex = kids.findIndex(
      (kid) => React.isValidElement(kid) && kid.type === SidebarGroupLabel
    )
    if (labelIndex !== -1) {
      const isHeaderAction = (kid: React.ReactNode) =>
        React.isValidElement(kid) &&
        (kid.type === SidebarGroupAction || kid.type === SidebarGroupActions)
      const tail = kids.slice(labelIndex + 1)
      const headerActions = tail.filter(isHeaderAction)
      actionsCount = headerActions.reduce<number>(
        (count, kid) =>
          count +
          (React.isValidElement<{ children?: React.ReactNode }>(kid) &&
          kid.type === SidebarGroupActions
            ? React.Children.toArray(kid.props.children).length
            : 1),
        0
      )
      content = (
        <>
          {kids.slice(0, labelIndex)}
          {/* Hovering anywhere on the header row, the action cluster
              included, reveals the label's chevron. */}
          <div
            data-slot="sidebar-group-header"
            className="group/group-header w-full"
          >
            {kids[labelIndex]}
            {headerActions}
          </div>
          {/* A rail has no label to reopen a group with, so its rows always show. */}
          <SidebarCollapse id={contentId} open={open || collapse === "icon"}>
            {tail.filter((kid) => !isHeaderAction(kid))}
          </SidebarCollapse>
        </>
      )
    }
  }

  const contextValue = React.useMemo(
    () => ({ open, toggle, contentId, actionsCount }),
    [open, toggle, contentId, actionsCount]
  )

  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      data-state={collapsible ? (open ? "open" : "closed") : undefined}
      className={cn(
        "cn-sidebar-group relative flex w-full min-w-0 flex-col",
        className
      )}
      {...props}
    >
      <SidebarGroupContext.Provider value={collapsible ? contextValue : null}>
        {content}
      </SidebarGroupContext.Provider>
    </div>
  )
}

/** Height collapse on the grid-rows trick (no measuring). The inner box
 *  overflows its clip by 2px each side, so focus rings on the first and last
 *  rows aren't shaved; closed, it is transparent and inert. */
function SidebarCollapse({
  open,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { open: boolean }) {
  return (
    <div
      data-slot="sidebar-collapse"
      data-state={open ? "open" : "closed"}
      inert={!open}
      className={cn(
        "cn-sidebar-collapse grid grid-rows-[1fr] data-[state=closed]:grid-rows-[0fr]",
        className
      )}
      {...props}
    >
      <div className="-m-0.5 flex min-h-0 min-w-0 flex-col overflow-hidden p-0.5">
        {children}
      </div>
    </div>
  )
}

function SidebarGroupLabel({
  className,
  render,
  children,
  ...props
}: useRender.ComponentProps<"div"> & React.ComponentProps<"div">) {
  const group = React.useContext(SidebarGroupContext)

  // Inside a collapsible group the label is the toggle. Hover only raises
  // contrast and reveals a chevron, which stays as the reopen cue when closed.
  const toggleProps = group
    ? {
        type: render ? undefined : "button",
        "aria-expanded": group.open,
        "aria-controls": group.contentId,
        onClick: group.toggle,
        style:
          group.actionsCount > 0
            ? ({
                "--sidebar-group-actions-pad": `calc(${group.actionsCount} * (var(--density-24) + 4px) + var(--density-6))`,
              } as React.CSSProperties)
            : undefined,
      }
    : null

  return useRender({
    defaultTagName: group ? "button" : "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "cn-sidebar-group-label flex shrink-0 items-center outline-hidden [&>svg]:shrink-0",
          group && "w-full",
          className
        ),
        children: group ? (
          <>
            {children}
            <span
              data-slot="sidebar-group-label-chevron"
              className="cn-sidebar-group-label-chevron flex shrink-0 items-center justify-center overflow-hidden"
            >
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
              />
            </span>
          </>
        ) : (
          children
        ),
        ...(toggleProps as React.ComponentProps<"div">),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-group-label",
      sidebar: "group-label",
    },
  })
}

function SidebarGroupAction({
  className,
  render,
  ...props
}: useRender.ComponentProps<"button"> & React.ComponentProps<"button">) {
  const inCluster = React.useContext(SidebarActionsClusterContext)

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          "cn-sidebar-group-action flex aspect-square items-center justify-center outline-hidden transition-transform group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 md:after:hidden [&>svg]:shrink-0",
          inCluster && "relative inset-auto",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-group-action",
      sidebar: "group-action",
    },
  })
}

/** Up to three SidebarGroupActions in a row over the group label's end edge. */
function SidebarGroupActions({
  className,
  showOnHover = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** Hide the actions until the label row is hovered or holds focus. */
  showOnHover?: boolean
}) {
  return (
    <div
      data-slot="sidebar-group-actions"
      data-sidebar="group-actions"
      data-show-on-hover={showOnHover ? "" : undefined}
      className={cn(
        "cn-sidebar-group-actions absolute z-10 flex items-center group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    >
      <SidebarActionsClusterContext.Provider value={true}>
        {children}
      </SidebarActionsClusterContext.Provider>
    </div>
  )
}

function SidebarGroupContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("cn-sidebar-group-content w-full", className)}
      {...props}
    />
  )
}

// Fabricator: each menu is a fluid hover container. One highlight glides
// between its buttons (sub-menu buttons included), and the active button's
// background slides between active buttons.
// Matched by data-sidebar as well as data-slot: a collapsible row renders the
// menu button through CollapsibleTrigger, which replaces its data-slot.
const MENU_BUTTON = [
  '[data-slot="sidebar-menu-button"]',
  '[data-slot="sidebar-menu-sub-button"]',
  '[data-sidebar="menu-button"]',
  '[data-sidebar="menu-sub-button"]',
]
  .map((selector) => `${selector}`)
  .join(", ")
// The sliding selection marks an active top-level row. A nested row that is
// current paints its own quieter background instead.
const ACTIVE_MENU_BUTTON = [
  '[data-slot="sidebar-menu-button"]',
  '[data-sidebar="menu-button"]',
]
  .map((selector) =>
    selector.replace(/(\])/, '$1[data-active]:not([data-active="false"])')
  )
  .join(", ")
// Buttons in a collapsed sub-tree or group stay laid out (height 0), so they
// are skipped explicitly.
const SKIPPED_MENU_BUTTON =
  '[data-disabled], [aria-disabled="true"], :disabled, [inert] *, [data-sidebar="menu-sub"][data-state="closed"] *'

function SidebarMenu({
  className,
  children,
  ref,
  onKeyDown,
  ...props
}: React.ComponentProps<"ul">) {
  const fluid = useFluidHover<HTMLUListElement>({
    items: MENU_BUTTON,
    selected: ACTIVE_MENU_BUTTON,
    disabled: SKIPPED_MENU_BUTTON,
  })
  const mergedRef = useMergedRef(fluid.attach, ref)

  // Arrow keys, Home and End move between every visible row, sub-rows
  // included. Tab still visits each row.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented) return
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return
    const rows = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(MENU_BUTTON)
    ).filter(
      (row) => !row.matches(SKIPPED_MENU_BUTTON) && row.offsetParent !== null
    )
    const index = rows.indexOf(event.target as HTMLElement)
    if (index === -1) return
    event.preventDefault()
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? rows.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + rows.length) %
            rows.length
    rows[next]?.focus()
  }

  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("cn-sidebar-menu flex w-full min-w-0 flex-col", className)}
      ref={mergedRef}
      onKeyDown={handleKeyDown}
      {...fluid.props}
      {...props}
    >
      <FluidHoverSelection
        selection={fluid.selection}
        className="cn-sidebar-menu-selection"
      />
      <FluidHoverHighlight hover={fluid.hover} />
      {children}
    </ul>
  )
}

// The trailing run a row's label must clear: the badge's slot (rightmost)
// and the action cluster (24px apiece at the default density, 4px apart),
// plus one gap, as a CSS length in density tokens so it follows the density.
// Published on the row as --sidebar-menu-gutter (at rest) and
// --sidebar-menu-gutter-hover (once hover-revealed actions show).
type SidebarMenuItemContextProps = {
  setActions: (count: number, showOnHover: boolean) => void
  setHasBadge: (hasBadge: boolean) => void
  isSubRow: boolean
}

const SidebarMenuItemContext =
  React.createContext<SidebarMenuItemContextProps | null>(null)

function rowGutter(actionCount: number, hasBadge: boolean) {
  if (!actionCount && !hasBadge) return "var(--density-8)"
  const slots = actionCount + (hasBadge ? 1 : 0)
  const edge = hasBadge ? "var(--density-8)" : "var(--density-6)"
  return `calc(${edge} + ${slots} * var(--density-24) + ${slots * 4}px)`
}

function useMenuRow(isSubRow: boolean) {
  const [trailing, setTrailing] = React.useState({
    actionCount: 0,
    showOnHover: false,
    hasBadge: false,
  })
  // Actions and badges register from their own layout effects, after the
  // row's first render. A gutter that arrives while the row mounts lands at
  // once (data-instant for two frames) instead of sliding the label over.
  const element = React.useRef<HTMLLIElement>(null)
  const isMounting = React.useRef(true)
  const isTrailingOnMount = React.useRef(false)
  const setActions = React.useCallback(
    (actionCount: number, showOnHover: boolean) => {
      if (isMounting.current && actionCount > 0) {
        isTrailingOnMount.current = true
      }
      setTrailing((current) =>
        current.actionCount === actionCount &&
        current.showOnHover === showOnHover
          ? current
          : { ...current, actionCount, showOnHover }
      )
    },
    []
  )
  const setHasBadge = React.useCallback((hasBadge: boolean) => {
    if (isMounting.current && hasBadge) isTrailingOnMount.current = true
    setTrailing((current) =>
      current.hasBadge === hasBadge ? current : { ...current, hasBadge }
    )
  }, [])
  React.useLayoutEffect(() => {
    isMounting.current = false
    const row = element.current
    if (!row || !isTrailingOnMount.current) return
    row.setAttribute("data-instant", "")
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => row.removeAttribute("data-instant"))
    })
    return () => {
      cancelAnimationFrame(frame)
      row.removeAttribute("data-instant")
    }
  }, [])
  const context = React.useMemo(
    () => ({ setActions, setHasBadge, isSubRow }),
    [setActions, setHasBadge, isSubRow]
  )
  const hover = rowGutter(trailing.actionCount, trailing.hasBadge)
  const rest = trailing.showOnHover ? rowGutter(0, trailing.hasBadge) : hover
  // Always set, so a sub-row never inherits its parent row's gutter.
  const style = {
    "--sidebar-menu-gutter": rest,
    "--sidebar-menu-gutter-hover": hover,
  } as React.CSSProperties

  return { context, style, element }
}

function SidebarMenuItem({
  className,
  style,
  ref,
  ...props
}: React.ComponentProps<"li">) {
  const row = useMenuRow(false)
  const mergedRef = useMergedRef(row.element, ref)

  return (
    <SidebarMenuItemContext.Provider value={row.context}>
      <li
        ref={mergedRef}
        data-slot="sidebar-menu-item"
        data-sidebar="menu-item"
        className={cn("group/menu-item relative", className)}
        style={{ ...row.style, ...style }}
        {...props}
      />
    </SidebarMenuItemContext.Provider>
  )
}

const sidebarMenuButtonVariants = cva(
  "cn-sidebar-menu-button peer/menu-button group/menu-button flex w-full items-center overflow-hidden outline-hidden disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0 [&>span:last-child]:truncate",
  {
    variants: {
      variant: {
        default: "cn-sidebar-menu-button-variant-default",
        outline: "cn-sidebar-menu-button-variant-outline",
      },
      size: {
        default: "cn-sidebar-menu-button-size-default",
        sm: "cn-sidebar-menu-button-size-sm",
        lg: "cn-sidebar-menu-button-size-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type SidebarIcon = React.ComponentType<{ className?: string }>

function SidebarMenuDot({ dot }: { dot: "filled" | "ring" }) {
  return (
    <span
      data-slot="sidebar-menu-dot"
      className="flex size-(--density-icon-20) shrink-0 items-center justify-center"
    >
      <span data-dot={dot} className="cn-sidebar-menu-dot rounded-full" />
    </span>
  )
}

/** "icon" while the docked sidebar is its rail of icons: parts hide what won't fit. */
function useSidebarCollapse() {
  return React.useContext(SidebarCollapseContext)
}

function SidebarMenuButton({
  render,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  icon: Icon,
  status,
  dot,
  className,
  children,
  ...props
}: useRender.ComponentProps<"button"> &
  React.ComponentProps<"button"> & {
    isActive?: boolean
    tooltip?: string | React.ComponentProps<typeof TooltipContent>
    /** Leading icon, as a component (`icon={HomeIcon}`). */
    icon?: SidebarIcon
    /**
     * Row state for status-dot navigation: `active` and `unread` draw a filled
     * dot, `idle` a ring. `active` implies `isActive`; `unread` adds hidden
     * text for screen readers.
     */
    status?: "active" | "unread" | "idle"
    /** A visual-only dot when `status` doesn't fit. Ignored with `icon`. */
    dot?: "filled" | "ring"
  } & VariantProps<typeof sidebarMenuButtonVariants>) {
  const collapse = useSidebarCollapse()
  const active = isActive || status === "active"
  const resolvedDot =
    dot ?? (status ? (status === "idle" ? "ring" : "filled") : undefined)
  const content =
    Icon || resolvedDot || status === "unread" ? (
      <>
        {Icon ? (
          <Icon data-slot="sidebar-menu-icon" />
        ) : (
          resolvedDot && <SidebarMenuDot dot={resolvedDot} />
        )}
        {status === "unread" && <span className="sr-only">Unread: </span>}
        {children}
      </>
    ) : (
      children
    )

  const comp = useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(sidebarMenuButtonVariants({ variant, size }), className),
        children: content,
        ...(active && { "aria-current": "page" as const }),
        ...(status && { "data-status": status }),
      },
      props
    ),
    render: !tooltip ? render : <TooltipTrigger render={render} />,
    state: {
      slot: "sidebar-menu-button",
      sidebar: "menu-button",
      size,
      active,
    },
  })

  if (!tooltip) {
    return comp
  }

  if (typeof tooltip === "string") {
    tooltip = {
      children: tooltip,
    }
  }

  // Disabled, not only hidden: a hidden tooltip still opens and warms the
  // provider's group, so the rail next to the row opened with no delay.
  return (
    <Tooltip disabled={collapse !== "icon"}>
      {comp}
      <TooltipContent
        side="right"
        align="center"
        hidden={collapse !== "icon"}
        {...tooltip}
      />
    </Tooltip>
  )
}

function SidebarMenuAction({
  className,
  render,
  showOnHover = false,
  onClick,
  ...props
}: useRender.ComponentProps<"button"> &
  React.ComponentProps<"button"> & {
    showOnHover?: boolean
  }) {
  const row = React.useContext(SidebarMenuItemContext)
  const inCluster = React.useContext(SidebarActionsClusterContext)

  // A lone action reserves its own slot; a cluster reserves its whole run.
  const setActions = row?.setActions
  React.useLayoutEffect(() => {
    if (inCluster || !setActions) return
    setActions(1, showOnHover)
    return () => setActions(0, false)
  }, [inCluster, setActions, showOnHover])

  return useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          "cn-sidebar-menu-action flex items-center justify-center outline-hidden transition-transform group-data-[collapsible=icon]:hidden after:absolute after:-inset-2 md:after:hidden [&>svg]:shrink-0",
          showOnHover &&
            !inCluster &&
            "peer-hover/menu-button:opacity-100 peer-focus-visible/menu-button:opacity-100 peer-data-active/menu-button:text-sidebar-accent-foreground hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 md:opacity-0 md:peer-data-fluid-hover-active/menu-button:opacity-100",
          inCluster && "relative inset-auto",
          className
        ),
        // The action often sits on a row rendered as a link; keep its click
        // from also activating the row.
        onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
          event.stopPropagation()
          onClick?.(event)
        },
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-menu-action",
      sidebar: "menu-action",
    },
  })
}

/** Several SidebarMenuActions in a row at the row's end. */
function SidebarMenuActions({
  className,
  showOnHover = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** Hide the cluster until the row is hovered or focused. */
  showOnHover?: boolean
}) {
  const row = React.useContext(SidebarMenuItemContext)
  const count = React.Children.count(children)
  const setActions = row?.setActions
  React.useLayoutEffect(() => {
    setActions?.(count, showOnHover)
    return () => setActions?.(0, false)
  }, [setActions, count, showOnHover])

  return (
    <div
      data-slot="sidebar-menu-actions"
      data-sidebar="menu-actions"
      data-show-on-hover={showOnHover ? "" : undefined}
      className={cn(
        "cn-sidebar-menu-actions absolute z-10 flex items-center group-data-[collapsible=icon]:hidden",
        showOnHover &&
          "peer-hover/menu-button:opacity-100 peer-focus-visible/menu-button:opacity-100 focus-within:opacity-100 hover:opacity-100 has-aria-expanded:opacity-100 has-data-popup-open:opacity-100 md:opacity-0 md:peer-data-fluid-hover-active/menu-button:opacity-100",
        className
      )}
      {...props}
    >
      <SidebarActionsClusterContext.Provider value={true}>
        {children}
      </SidebarActionsClusterContext.Provider>
    </div>
  )
}

function SidebarMenuBadge({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const row = React.useContext(SidebarMenuItemContext)
  const setHasBadge = row?.setHasBadge
  React.useLayoutEffect(() => {
    setHasBadge?.(true)
    return () => setHasBadge?.(false)
  }, [setHasBadge])

  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(
        "cn-sidebar-menu-badge block content-center tabular-nums select-none group-data-[collapsible=icon]:hidden",
        className
      )}
      {...props}
    />
  )
}

// A fixed cycle instead of Math.random, so server and client render the same
// width and hydration doesn't mismatch.
const SKELETON_WIDTHS = ["62%", "74%", "55%", "82%", "68%"]

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean
}) {
  const id = React.useId()
  let sum = 0
  for (let index = 0; index < id.length; index++) sum += id.charCodeAt(index)
  const width = SKELETON_WIDTHS[sum % SKELETON_WIDTHS.length]

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn("cn-sidebar-menu-skeleton flex items-center", className)}
      {...props}
    >
      {showIcon && (
        <Skeleton
          className="cn-sidebar-menu-skeleton-icon"
          data-sidebar="menu-skeleton-icon"
        />
      )}
      <Skeleton
        className="cn-sidebar-menu-skeleton-text max-w-(--skeleton-width) flex-1"
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  )
}

// Fabricator: how deep a sub-menu sits, 1 under a top-level row. Its rows
// read it as --sidebar-menu-depth and indent one step a level, so sub-menus
// nest to any depth.
const SidebarMenuDepthContext = React.createContext(0)

type SidebarMenuDepthStyle = React.CSSProperties & {
  "--sidebar-menu-depth": number
}

function SidebarMenuSub({
  className,
  open,
  style,
  children,
  ...props
}: React.ComponentProps<"ul"> & {
  /**
   * Collapse the sub-tree on the moderate spring. Omitted, it is always
   * shown (or wrapped in a Collapsible, the upstream way).
   */
  open?: boolean
}) {
  const depth = React.useContext(SidebarMenuDepthContext) + 1
  const depthStyle: SidebarMenuDepthStyle = {
    ...style,
    "--sidebar-menu-depth": depth,
  }
  const list = (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      data-state={open === undefined ? undefined : open ? "open" : "closed"}
      className={cn("cn-sidebar-menu-sub flex min-w-0 flex-col", className)}
      style={depthStyle}
      {...props}
    >
      <SidebarMenuDepthContext.Provider value={depth}>
        {children}
      </SidebarMenuDepthContext.Provider>
    </ul>
  )

  if (open === undefined) {
    return list
  }

  return <SidebarCollapse open={open}>{list}</SidebarCollapse>
}

function SidebarMenuSubItem({
  className,
  style,
  ref,
  ...props
}: React.ComponentProps<"li">) {
  const row = useMenuRow(true)
  const mergedRef = useMergedRef(row.element, ref)

  return (
    <SidebarMenuItemContext.Provider value={row.context}>
      <li
        ref={mergedRef}
        data-slot="sidebar-menu-sub-item"
        data-sidebar="menu-sub-item"
        className={cn("group/menu-sub-item relative", className)}
        style={{ ...row.style, ...style }}
        {...props}
      />
    </SidebarMenuItemContext.Provider>
  )
}

function SidebarMenuSubButton({
  render,
  size = "md",
  isActive = false,
  icon: Icon,
  className,
  children,
  ...props
}: useRender.ComponentProps<"a"> &
  React.ComponentProps<"a"> & {
    size?: "sm" | "md"
    isActive?: boolean
    /** Leading icon, as a component. */
    icon?: SidebarIcon
  }) {
  return useRender({
    defaultTagName: "a",
    props: mergeProps<"a">(
      {
        className: cn(
          "cn-sidebar-menu-sub-button peer/menu-button flex min-w-0 -translate-x-px items-center overflow-hidden outline-hidden group-data-[collapsible=icon]:hidden disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&>span:last-child]:truncate [&>svg]:shrink-0",
          className
        ),
        children: Icon ? (
          <>
            <Icon data-slot="sidebar-menu-icon" />
            {children}
          </>
        ) : (
          children
        ),
        ...(isActive && { "aria-current": "page" as const }),
      },
      props
    ),
    render,
    state: {
      slot: "sidebar-menu-sub-button",
      sidebar: "menu-sub-button",
      size,
      active: isActive,
    },
  })
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupActions,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuActions,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarToggleIcon,
  SidebarTrigger,
  SubSidebar,
  SubSidebarHeader,
  useSidebar,
  useSidebarCollapse,
  useSubSidebar,
}
