import * as React from "react"
import {
  IconProvider,
  SearchIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native"
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller"
import Animated, {
  Easing,
  type EntryExitAnimationFunction,
  LinearTransition,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  BOTTOM_NAV_SCROLL_START,
  type BottomNavBadge,
  type BottomNavMode,
  getBottomNavBadge,
  trackBottomNavScroll,
} from "@/registry/fabricator/shared/lib/bottom-nav-model"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { useChangeFeedback, useFeedback } from "@/registry/native/lib/feedback"
import {
  FluidHoverArea,
  FluidHoverProvider,
  FluidHoverSelection,
  useFluidHover,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import { getEmphasisStroke } from "@/registry/native/lib/icon-stroke"
import { LabelSpinner } from "@/registry/native/lib/loading-label"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Bottom Nav: a phone app's bottom bar. One floating plane holds clusters:
// tabs (BottomNavTabs, or tabs placed straight in the bar), capsules of
// actions (BottomNavGroup), a search that splits off and opens into a field
// (BottomNavSearch) and an accessory above it (BottomNavAccessory). The plane
// adapts to the screen: search folds the tabs into the current one, a
// minimized bar does the same while the page scrolls, and clusters that
// arrive or leave grow and shrink in place on the soft spring (Reanimated's
// layout animations), so a screen that swaps the tabs for its own actions
// reshapes the bar instead of replacing it.
//
// In a tab, the current one opens to show its name on a highlight that slides
// between tabs, the others close to their icons, and the icon pops as it is
// picked. Names stay readable to screen readers when closed. Tabs are
// buttons (BottomNavItem) or links (BottomNavLink, which leaves navigation to
// the app's router); mark the current one with `active`.

// MARK: Context

type BottomNavLabels = "active" | "always" | "never"

type AnimatedViewProps = React.ComponentProps<typeof Animated.View>

type ClusterMotion = {
  layout?: LinearTransition
  entering?: AnimatedViewProps["entering"]
  exiting?: AnimatedViewProps["exiting"]
}

type BottomNavContextValue = {
  labels: BottomNavLabels
  mode: BottomNavMode
  /** Back to the full bar: closes search, or ends a minimize. */
  expand: () => void
  /** Search tells the bar it opened or closed, and how to close it. */
  reportSearch: (isOpen: boolean, close: () => void) => () => void
  motion: ClusterMotion
  /** The tabs are folded into the current one (held a beat on unfolding). */
  isFolded: boolean
  /** How far a minimized accessory stops short of the row's end. */
  accessoryEnd: number
}

const BottomNavContext = React.createContext<BottomNavContextValue | null>(null)
const BottomNavKeyContext = React.createContext<string | undefined>(undefined)
/** Whether the tabs around a tab are folded into the current one. */
const BottomNavTabsContext = React.createContext({
  isCollapsed: false,
  hasCurrent: true,
  /** A current tab says so, wherever it is in the bar. Returns how to stop. */
  markCurrent: () => () => {},
})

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

/** The web's exit curve (`--motion-ease-exit`): fast out, gentle stop. */
const EXIT_EASING = Easing.bezier(0.23, 1, 0.32, 1)

/**
 * The clusters' motion on the soft spring: what arrives grows from 90% as it
 * fades in, what leaves shrinks and fades on the exit curve, and what moves
 * or resizes springs to its new frame. Motion off, or reduced, leaves all of
 * it out.
 */
function useClusterMotion(): ClusterMotion {
  const { springs } = useMotionSprings()
  return React.useMemo(() => {
    if (!springs) return {}
    const { stiffness, damping } = springs.soft
    const config = { stiffness, damping, mass: 1 }
    const entering: EntryExitAnimationFunction = () => {
      "worklet"
      return {
        initialValues: { opacity: 0, transform: [{ scale: 0.9 }] },
        animations: {
          opacity: withSpring(1, config),
          transform: [{ scale: withSpring(1, config) }],
        },
      }
    }
    const exiting: EntryExitAnimationFunction = () => {
      "worklet"
      const timing = { duration: 160, easing: EXIT_EASING }
      return {
        initialValues: { opacity: 1, transform: [{ scale: 1 }] },
        animations: {
          opacity: withTiming(0, timing),
          transform: [{ scale: withTiming(0.9, timing) }],
        },
      }
    }
    return {
      layout: LinearTransition.springify()
        .stiffness(stiffness)
        .damping(damping)
        .mass(1),
      entering,
      exiting,
    }
  }, [springs])
}

/**
 * A badge pops from half its size as it fades in, on the pop spring, and
 * again whenever its count changes.
 */
function useBadgeEntering(): AnimatedViewProps["entering"] {
  const { springs } = useMotionSprings()
  return React.useMemo(() => {
    if (!springs) return undefined
    const config = { ...springs.pop, mass: 1 }
    const entering: EntryExitAnimationFunction = () => {
      "worklet"
      return {
        initialValues: { opacity: 0, transform: [{ scale: 0.5 }] },
        animations: {
          opacity: withSpring(1, config),
          transform: [{ scale: withSpring(1, config) }],
        },
      }
    }
    return entering
  }, [springs])
}

/**
 * The beat between a minimized accessory's moves (the feedback exit time):
 * it narrows before it drops, and lifts before it widens, while the tabs
 * wait for it to clear.
 */
function useAccessoryBeat() {
  return useMotion("feedback").exitMs
}

/**
 * Folds at once, and unfolds `holdMs` later, so what has to clear the
 * unfolding tabs moves first.
 */
function useHeldFold(isFolded: boolean, holdMs: number) {
  const [isHeld, setIsHeld] = React.useState(false)
  const [wasFolded, setWasFolded] = React.useState(isFolded)
  if (wasFolded !== isFolded) {
    setWasFolded(isFolded)
    setIsHeld(!isFolded && holdMs > 0)
  }
  React.useEffect(() => {
    if (!isHeld) return
    const timer = setTimeout(() => setIsHeld(false), holdMs)
    return () => clearTimeout(timer)
  }, [isHeld, holdMs])
  return isFolded || isHeld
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
 * Sorts the bar's children into clusters, as on the website: tabs placed
 * straight in the bar (or anything that isn't a part) share one tabs
 * capsule, and a lone action gets a capsule of its own. A key on a part keeps
 * it the same cluster when the scene around it changes.
 */
function getClusters(children: React.ReactNode) {
  const clusters: Cluster[] = []
  const accessories: Cluster[] = []
  const counts = new Map<BottomNavPart, number>()
  let looseTabs: React.ReactNode[] | null = null
  const nextKey = (part: BottomNavPart, node: React.ReactNode) => {
    const key = React.isValidElement(node) ? node.key : null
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
    const props = (child as React.ReactElement<{ prominent?: boolean }>).props
    clusters.push({
      key: nextKey(part, child),
      part,
      element: child,
      isProminent: part === "action" ? props.prominent : undefined,
    })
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

// MARK: BottomNav

/**
 * Keeps an open search above the keyboard: the bar rises only by as much as
 * the keyboard would cover, measured from where it sits as search opens, so a
 * bar in the middle of a screen stays put.
 */
function useKeyboardLift({
  isEnabled,
  fallback,
  gap,
}: {
  isEnabled: boolean
  fallback: number
  gap: number
}) {
  const ref = React.useRef<React.ComponentRef<typeof Animated.View>>(null)
  const { height: windowHeight } = useWindowDimensions()
  const { height: keyboard } = useReanimatedKeyboardAnimation()
  const clearance = useSharedValue(fallback)
  const isWanted = useSharedValue(false)
  // Stays on after search closes until the keyboard is down, so the bar
  // rides it back instead of dropping under it.
  const isActive = useSharedValue(false)
  React.useLayoutEffect(() => {
    isWanted.value = isEnabled
    if (!isEnabled) {
      if (keyboard.value >= 0) isActive.value = false
      return
    }
    isActive.value = true
    ref.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0) clearance.value = Math.max(windowHeight - (y + height), 0)
    })
  }, [isEnabled, windowHeight, keyboard, isWanted, isActive, clearance])
  useAnimatedReaction(
    () => keyboard.value,
    (value) => {
      if (value >= 0 && !isWanted.value) isActive.value = false
    }
  )
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        // `keyboard` runs from 0 to minus the keyboard's height.
        translateY: isActive.value
          ? Math.min(keyboard.value + clearance.value - gap, 0)
          : 0,
      },
    ],
  }))
  return { ref, style }
}

function BottomNav({
  labels = "active",
  minimized = false,
  onMinimizedChange,
  keyboardOffset = 0,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  /**
   * Tab names: `active` opens the current tab's, `always` sets every name
   * under its icon, `never` keeps them for screen readers only.
   */
  labels?: BottomNavLabels
  /** The tabs fold into the current one, as while a screen scrolls down. */
  minimized?: boolean
  /** Asked to leave the minimized state: the folded tab was pressed. */
  onMinimizedChange?: (minimized: boolean) => void
  /**
   * How far the bar sits above the screen's bottom edge. The bar measures it
   * as search opens; this is the fallback until it can.
   */
  keyboardOffset?: number
}) {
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
  const motion = useClusterMotion()
  const gap = parseNumber(useCSSVariable("--density-8"), 8)
  const lift = useKeyboardLift({
    isEnabled: mode === "search",
    fallback: keyboardOffset,
    gap,
  })
  const { clusters, accessories } = getClusters(children)
  const hasAccessory = accessories.length > 0
  const beat = useAccessoryBeat()
  const isFolded = useHeldFold(
    mode !== "expanded",
    hasAccessory && motion.layout ? beat : 0
  )
  // A minimized accessory stops short of the clusters that stay at the end,
  // read from their layout frames (not where they are drawn mid-move). Open
  // search is left out: its field fills the row, and measuring it would
  // squeeze the accessory as search closes.
  const [accessoryEnd, setAccessoryEnd] = React.useState(0)
  const frames = React.useRef({
    row: 0,
    starts: new Map<string, number>(),
    trailing: [] as string[],
    isSearching: mode === "search",
  })
  const updateAccessoryEnd = React.useCallback(() => {
    const { row, starts, trailing, isSearching } = frames.current
    if (isSearching) return
    const lefts = trailing.flatMap((key) => {
      const start = starts.get(key)
      return start === undefined ? [] : [start]
    })
    const end = lefts.length > 0 ? row - Math.min(...lefts) + gap : 0
    setAccessoryEnd((current) =>
      Math.abs(current - end) < 0.5 ? current : end
    )
  }, [gap])
  const context = React.useMemo(
    () => ({
      labels,
      mode,
      expand,
      reportSearch,
      motion,
      isFolded,
      accessoryEnd,
    }),
    [labels, mode, expand, reportSearch, motion, isFolded, accessoryEnd]
  )
  // Search hides the actions; they come back as it closes.
  const shown = clusters.filter(
    (cluster) =>
      mode !== "search" || cluster.part === "search" || cluster.part === "tabs"
  )
  // A minimized accessory takes the row beside the folded tab, so the tab
  // goes to the start even when it is the only cluster.
  const isSpread =
    shown.length > 1 ||
    shown.some((cluster) => cluster.part === "spacer") ||
    (mode === "minimized" && hasAccessory)
  const trailingKeys = shown
    .slice(1)
    .map((cluster) => cluster.key)
    .join("\n")
  React.useLayoutEffect(() => {
    frames.current.isSearching = mode === "search"
    if (!hasAccessory || mode === "search") return
    frames.current.trailing = trailingKeys ? trailingKeys.split("\n") : []
    updateAccessoryEnd()
  }, [hasAccessory, mode, trailingKeys, updateAccessoryEnd])
  return (
    <BottomNavContext value={context}>
      <Animated.View
        ref={lift.ref}
        style={lift.style}
        pointerEvents="box-none"
        // A spread bar and an open field take the width they're given, wherever the bar sits, as the website's bar does.
        className={cn(
          "max-w-full",
          (isSpread || mode === "search") && "self-stretch"
        )}
      >
        <View
          data-slot="bottom-nav"
          data-labels={labels}
          data-mode={mode}
          role="navigation"
          // A minimized bar keeps the accessory's line, empty: presses there
          // reach the screen under it.
          pointerEvents="box-none"
          className={cn(
            "cn-bottom-nav relative max-w-full",
            !isSpread && "self-center",
            className
          )}
          {...props}
        >
          {accessories.map((accessory) => (
            <React.Fragment key={accessory.key}>
              {accessory.element}
            </React.Fragment>
          ))}
          <View
            data-slot="bottom-nav-row"
            data-layout={isSpread ? "spread" : "single"}
            // Presses between the clusters reach a minimized accessory under
            // the row.
            pointerEvents="box-none"
            // Flattened, its place would be part of each cluster's, and they
            // would jump up and settle whenever an accessory joins the bar.
            collapsable={false}
            onLayout={
              hasAccessory
                ? (event: LayoutChangeEvent) => {
                    frames.current.row = event.nativeEvent.layout.width
                    updateAccessoryEnd()
                  }
                : undefined
            }
            className={cn(
              "cn-bottom-nav-row relative flex-row items-center",
              isSpread ? "justify-between" : "justify-center"
            )}
          >
            {shown.map((cluster) => (
              <Animated.View
                key={cluster.key}
                data-slot="bottom-nav-cluster"
                data-part={cluster.part}
                layout={motion.layout}
                entering={motion.entering}
                exiting={motion.exiting}
                onLayout={
                  hasAccessory
                    ? (event: LayoutChangeEvent) => {
                        if (frames.current.isSearching) return
                        frames.current.starts.set(
                          cluster.key,
                          event.nativeEvent.layout.x
                        )
                        updateAccessoryEnd()
                      }
                    : undefined
                }
                className={cn(
                  "cn-bottom-nav-cluster min-w-0",
                  cluster.part === "tabs" ? "shrink" : "shrink-0",
                  ((mode === "search" && cluster.part === "search") ||
                    cluster.part === "spacer") &&
                    "flex-1"
                )}
              >
                {cluster.part === "action" ? (
                  <BottomNavGroup data-prominent={cluster.isProminent}>
                    {cluster.element}
                  </BottomNavGroup>
                ) : (
                  cluster.element
                )}
              </Animated.View>
            ))}
          </View>
        </View>
      </Animated.View>
    </BottomNavContext>
  )
}

// MARK: Tabs

/**
 * The tabs' capsule. One highlight slides under the current tab on the selection
 * springs and follows its width as the name opens. Dragging across the bar
 * moves a highlight; letting go picks the tab under the finger. While search
 * is open or the bar is minimized it folds into the current tab, which brings
 * the full bar back when pressed.
 */
function BottomNavTabs({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  const nav = React.use(BottomNavContext)
  const isCollapsed = nav?.isFolded ?? false
  const [current, setCurrent] = React.useState(0)
  const markCurrent = React.useCallback(() => {
    setCurrent((count) => count + 1)
    return () => setCurrent((count) => count - 1)
  }, [])
  const tabs = React.useMemo(
    () => ({ isCollapsed, hasCurrent: current > 0, markCurrent }),
    [isCollapsed, current, markCurrent]
  )
  const items = React.Children.toArray(children).filter(React.isValidElement)
  const selected = items.findIndex((child) => {
    const props = child.props as { active?: boolean; isActive?: boolean }
    return props.active ?? props.isActive
  })
  const fluid = useFluidHover({
    selected: selected >= 0 ? String(selected) : undefined,
    axis: "x",
    track: "drag",
    trackFeedback: false,
  })
  return (
    <FluidHoverProvider fluid={fluid}>
      <FluidHoverArea fluid={fluid}>
        <Animated.View
          ref={fluid.attach}
          data-slot="bottom-nav-tabs"
          data-collapsed={isCollapsed}
          data-labels={nav?.labels}
          role="tablist"
          layout={nav?.motion.layout}
          className={cn(
            "cn-bottom-nav-capsule cn-bottom-nav-tabs relative flex-row items-center overflow-hidden",
            className
          )}
          {...props}
        >
          <FluidHoverSelection
            selection={fluid.selection}
            data-labels={nav?.labels}
            className="cn-bottom-nav-selection"
          />
          <BottomNavTabsContext value={tabs}>
            {items.map((child, index) => (
              <BottomNavKeyContext
                key={child.key ?? index}
                value={String(index)}
              >
                {child}
              </BottomNavKeyContext>
            ))}
          </BottomNavTabsContext>
        </Animated.View>
      </FluidHoverArea>
    </FluidHoverProvider>
  )
}
BottomNavTabs.bottomNavPart = "tabs" as const

type BottomNavItemProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children" | "className" | "onPress" | "role"
> & {
  className?: string
  /** A press, or letting go over the tab after a drag across the bar. */
  onPress?: (event?: GestureResponderEvent) => void
  /** The current tab: it opens to show its name. */
  active?: boolean
  icon: React.ReactNode
  /** The tab's name, shown when active and always read out. */
  label: string
  /** A mark on the icon: `true` for a dot, a number for a count (99+ past 99). */
  badge?: BottomNavBadge
  /** Pressing the current tab again, as to scroll its screen back to the top. */
  onReselect?: () => void
}

/** What a badge sits on: its ring takes that colour, to read as a gap. */
type BadgeSurface = "bar" | "highlight" | "primary"

function BottomNavBadgeMark({
  badge,
  surface = "bar",
  onLayout,
}: {
  badge?: BottomNavBadge
  surface?: BadgeSurface
  onLayout?: (event: LayoutChangeEvent) => void
}) {
  const view = getBottomNavBadge(badge)
  const entering = useBadgeEntering()
  if (!view) return null
  return (
    // Pinned where the badge starts, and wide enough for any count: a
    // badge pinned by its start alone would only get the icon's width.
    <View
      data-badge={view.kind}
      className="cn-bottom-nav-badge-anchor absolute flex-row items-start"
      pointerEvents="none"
    >
      <Animated.View
        // A new count is a new badge, so it pops again.
        key={view.kind === "count" ? view.text : "dot"}
        data-slot="bottom-nav-badge"
        data-badge={view.kind}
        data-surface={surface}
        entering={entering}
        className="cn-bottom-nav-badge"
        onLayout={onLayout}
      >
        {/* The highlight over the bar, so the ring matches a current tab's. */}
        {surface === "highlight" && (
          <View className="cn-bottom-nav-badge-wash absolute inset-0" />
        )}
        <View
          data-badge={view.kind}
          className="cn-bottom-nav-badge-fill items-center justify-center"
        >
          {view.kind === "count" && (
            // Sized with the icon, which keeps its size at every text size.
            <Text
              className="cn-bottom-nav-badge-text"
              numberOfLines={1}
              allowFontScaling={false}
            >
              {view.text}
            </Text>
          )}
        </View>
      </Animated.View>
    </View>
  )
}

/**
 * The name opens to its width on the soft spring as the tab becomes current,
 * with a gap before it and a smaller one after. Once open, a bar too narrow
 * for it narrows the name to an ellipsis; while it moves it only clips, so
 * no ellipsis flickers past.
 */
function BottomNavLabel({
  label,
  isOpen,
  startGap,
}: {
  label: string
  isOpen: boolean
  /** A count on the icon reaches past it: the name starts clear of it. */
  startGap?: number
}) {
  const { springs } = useMotionSprings()
  const [gapStart, gapEnd] = useCSSVariable(["--density-6", "--density-2"])
  const start = startGap ?? parseNumber(gapStart, 6)
  const end = parseNumber(gapEnd, 2)
  const [width, setWidth] = React.useState(0)
  const [isSettled, setIsSettled] = React.useState(isOpen)
  const open = useSharedValue(isOpen ? 1 : 0)
  React.useEffect(() => {
    const target = isOpen ? 1 : 0
    if (!springs) {
      open.set(target)
      setIsSettled(isOpen)
      return
    }
    setIsSettled(false)
    open.set(
      withSpring(target, { ...springs.soft, mass: 1 }, (finished) => {
        if (finished && target === 1) runOnJS(setIsSettled)(true)
      })
    )
  }, [isOpen, open, springs])
  const style = useAnimatedStyle(() => {
    const progress = Math.max(open.value, 0)
    return {
      width: width * progress,
      marginStart: start * progress,
      marginEnd: end * progress,
      opacity: Math.min(progress, 1),
    }
  })
  return (
    <Animated.View
      data-slot="bottom-nav-label-frame"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      className="cn-bottom-nav-label-frame shrink flex-row overflow-hidden"
      style={style}
    >
      {/* Measured on its own line, outside the frame's width. */}
      <View
        className="absolute top-0 left-0 opacity-0"
        style={{ width: 1000 }}
        pointerEvents="none"
      >
        <Text
          className="cn-bottom-nav-label self-start"
          numberOfLines={1}
          onLayout={(event: LayoutChangeEvent) =>
            setWidth(Math.ceil(event.nativeEvent.layout.width))
          }
        >
          {label}
        </Text>
      </View>
      <Text
        className={cn("cn-bottom-nav-label", isSettled ? "shrink" : "shrink-0")}
        numberOfLines={1}
        style={{ width }}
      >
        {label}
      </Text>
    </Animated.View>
  )
}

function BottomNavTab({
  role,
  active = false,
  icon,
  label,
  badge,
  onReselect,
  className,
  onPress,
  onPressIn,
  onPressOut,
  onLayout,
  onHoverIn,
  onHoverOut,
  disabled,
  ...props
}: BottomNavItemProps & { role: "tab" | "link" }) {
  const key = React.use(BottomNavKeyContext)
  const nav = React.use(BottomNavContext)
  const { isCollapsed, hasCurrent, markCurrent } =
    React.use(BottomNavTabsContext)
  React.useLayoutEffect(
    () => (active ? markCurrent() : undefined),
    [active, markCurrent]
  )
  const labels = nav?.labels ?? "active"
  const feedback = useFeedback()
  const request = useChangeFeedback(active)
  const pressMotion = useMotion("feedback")
  const { springs } = useMotionSprings()
  const [height, iconStep, ring, overlap, clearance] = useCSSVariable([
    labels === "always" ? "--density-48" : "--density-40",
    "--density-icon-18",
    "--density-2",
    "--density-6",
    "--density-4",
  ])
  // A 40pt tab around the 18pt icon step, as the system's other controls.
  const itemSize = parseNumber(height, 40)
  const iconSize = parseNumber(iconStep, 18)
  const view = getBottomNavBadge(badge)
  // A count reaches past the icon by its width less its overlap; the name
  // starts 4pt past it, however many digits it has.
  const [badgeWidth, setBadgeWidth] = React.useState(0)
  const countGap =
    view?.kind === "count" && badgeWidth > 0
      ? badgeWidth -
        parseNumber(ring, 2) * 2 -
        parseNumber(overlap, 6) +
        parseNumber(clearance, 4)
      : undefined
  // Pressing squashes the icon; letting go pops it back on the pop spring,
  // so picking a tab lands with a bounce.
  const scale = useSharedValue(1)
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))
  const press = (event?: GestureResponderEvent) => {
    // Folded, the current tab brings the full bar back.
    if (isCollapsed && nav) {
      feedback("tick")
      nav.expand()
      return
    }
    if (role === "link") feedback("tick")
    else request(true)
    if (active) onReselect?.()
    onPress?.(event)
  }
  const {
    rowProps: { onLayout: measureRow, ...rowProps },
  } = useFluidRow({
    itemKey: key,
    disabled,
    onActivate: () => press(),
    onLayout,
    onPressIn: (event: GestureResponderEvent) => {
      if (!pressMotion.isReduced) {
        scale.set(
          withTiming(0.85, {
            duration: pressMotion.enterMs,
            easing: pressMotion.feedbackEasing,
          })
        )
      }
      onPressIn?.(event)
    },
    onPressOut: (event: GestureResponderEvent) => {
      scale.set(springs ? withSpring(1, { ...springs.pop, mass: 1 }) : 1)
      onPressOut?.(event)
    },
    onHoverIn,
    onHoverOut,
  })
  // Folded, every tab but the current one goes; the capsule closes round it.
  // On a page outside the tabs it's the first one that stays.
  if (isCollapsed && !active && (hasCurrent || key !== "0")) return null
  const isStacked = labels === "always"
  return (
    <Animated.View
      layout={nav?.motion.layout}
      entering={nav?.motion.entering}
      exiting={nav?.motion.exiting}
      onLayout={measureRow}
      className={cn(
        // Short of room, the other tabs narrow before the name gives way.
        isStacked ? "min-w-18 grow" : active ? "shrink" : "shrink-[999]"
      )}
    >
      <Pressable
        data-slot="bottom-nav-item"
        data-active={active}
        data-labels={labels}
        role={role}
        aria-selected={role === "tab" ? active : undefined}
        accessibilityLabel={
          view?.kind === "count" ? `${label}, ${view.text}` : label
        }
        accessibilityState={{ selected: active, disabled: Boolean(disabled) }}
        disabled={disabled}
        hitSlop={getTouchSlop(itemSize)}
        className={cn(
          "cn-bottom-nav-item items-center justify-center disabled:opacity-50",
          isStacked ? "flex-col" : "flex-row",
          className
        )}
        onPress={press}
        {...rowProps}
        {...props}
      >
        <Animated.View
          data-slot="bottom-nav-icon"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          className="cn-bottom-nav-icon shrink-0 items-center justify-center"
          style={iconStyle}
        >
          <TextStyle
            eases
            className={active ? "text-foreground" : "text-muted-foreground"}
          >
            <IconProvider
              size={iconSize}
              strokeWidth={active ? getEmphasisStroke(iconSize) : undefined}
            >
              {icon}
            </IconProvider>
          </TextStyle>
          <BottomNavBadgeMark
            badge={badge}
            surface={active ? "highlight" : "bar"}
            onLayout={(event) =>
              setBadgeWidth(Math.ceil(event.nativeEvent.layout.width))
            }
          />
        </Animated.View>
        {isStacked ? (
          <Text
            className={cn(
              "cn-bottom-nav-caption",
              active ? "text-foreground" : "text-muted-foreground"
            )}
            numberOfLines={1}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {label}
          </Text>
        ) : (
          <BottomNavLabel
            label={label}
            isOpen={active && labels === "active" && !isCollapsed}
            startGap={countGap}
          />
        )}
      </Pressable>
    </Animated.View>
  )
}

/** A tab that acts in place, such as switching a view. */
function BottomNavItem(props: BottomNavItemProps) {
  return <BottomNavTab role="tab" {...props} />
}

/** A tab that goes to a screen: `onPress` hands it to the app's router. */
function BottomNavLink(props: BottomNavItemProps) {
  return <BottomNavTab role="link" {...props} />
}

// MARK: Groups and actions

/**
 * Actions that belong together share one capsule; one action alone gets a
 * capsule of its own. Keep a text action in a capsule of its own, so it doesn't read as
 * one button with the icon beside it.
 */
function BottomNavGroup({
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  className?: string
  "data-prominent"?: boolean
}) {
  const nav = React.use(BottomNavContext)
  return (
    <Animated.View
      role="group"
      data-slot="bottom-nav-group"
      data-labels={nav?.labels}
      layout={nav?.motion.layout}
      className={cn(
        "cn-bottom-nav-capsule cn-bottom-nav-group relative flex-row items-center overflow-hidden",
        className
      )}
      {...props}
    />
  )
}
BottomNavGroup.bottomNavPart = "group" as const

/**
 * A command in the bar. Icon only by default, named by `label`; `showLabel`
 * makes it a text button. `prominent` tints it as the screen's primary
 * action: one per bar. `pending` holds a spinner in the icon's place, or the
 * label's without one, at the same size.
 * Compose a menu trigger with `render` or `asChild`.
 */
function BottomNavAction({
  icon,
  label,
  showLabel = false,
  badge,
  prominent = false,
  pending = false,
  render,
  asChild,
  className,
  disabled,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children" | "className"> &
  RenderProps & {
    className?: string
    icon?: React.ReactNode
    /** The action's name: shown with `showLabel`, always read out. */
    label: string
    showLabel?: boolean
    badge?: BottomNavBadge
    prominent?: boolean
    pending?: boolean
  }) {
  const feedback = useFeedback()
  const nav = React.use(BottomNavContext)
  const [height, iconStep] = useCSSVariable([
    nav?.labels === "always" ? "--density-48" : "--density-40",
    "--density-icon-18",
  ])
  const itemSize = parseNumber(height, 40)
  const iconSize = parseNumber(iconStep, 18)
  const view = getBottomNavBadge(badge)
  const isDisabled = Boolean(disabled) || pending
  // With no icon to stand in for, the spinner takes the label's place, and
  // the label keeps its room.
  const isLabelHidden = pending && !icon
  const content = (
    <TextStyle
      className={prominent ? "text-primary-foreground" : "text-foreground"}
    >
      {icon && (
        <View
          data-slot="bottom-nav-action-icon"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          className="cn-bottom-nav-action-icon items-center justify-center"
          style={{ width: iconSize, height: iconSize }}
        >
          {pending ? (
            <Spinner />
          ) : (
            <IconProvider size={iconSize}>{icon}</IconProvider>
          )}
          <BottomNavBadgeMark
            badge={badge}
            surface={prominent ? "primary" : "bar"}
          />
        </View>
      )}
      {showLabel && (
        <Text
          className={cn(
            "cn-bottom-nav-action-label",
            isLabelHidden && "opacity-0"
          )}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
      {isLabelHidden && <LabelSpinner />}
    </TextStyle>
  )
  const shared = {
    "data-slot": "bottom-nav-action",
    "data-prominent": prominent,
    "data-label": showLabel,
    "data-labels": nav?.labels,
    role: "button" as const,
    accessibilityLabel:
      view?.kind === "count" ? `${label}, ${view.text}` : label,
    accessibilityState: { disabled: isDisabled, busy: pending },
    disabled: isDisabled,
    hitSlop: getTouchSlop(itemSize),
    className: cn(
      "cn-bottom-nav-action flex-row items-center justify-center disabled:opacity-50",
      pending && "disabled:opacity-100",
      className
    ),
    onPress: (event: GestureResponderEvent) => {
      feedback("tap")
      onPress?.(event)
    },
    ...props,
  }
  return (
    renderSlot({ render, asChild }, shared, content) ?? (
      <Pressable {...shared}>{content}</Pressable>
    )
  )
}
BottomNavAction.bottomNavPart = "action" as const

/** Pushes the clusters on either side of it apart. */
function BottomNavSpacer({
  className,
  ...props
}: React.ComponentProps<typeof View> & { className?: string }) {
  return (
    <View
      data-slot="bottom-nav-spacer"
      importantForAccessibility="no"
      className={cn("cn-bottom-nav-spacer flex-1", className)}
      {...props}
    />
  )
}
BottomNavSpacer.bottomNavPart = "spacer" as const

// MARK: Search

/**
 * Search, split off from the tabs as a button of its own. Pressed, it opens
 * into a field along the row while the tabs fold into the current one, and
 * the bar rides the keyboard. The close button or the folded tab close it.
 * Results are the screen's: follow `onValueChange` and `onSubmit`.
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
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  className?: string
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
  const feedback = useFeedback()
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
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
  const close = React.useCallback(() => {
    inputRef.current?.blur()
    setOpen(false)
  }, [setOpen])
  const reportSearch = nav?.reportSearch
  React.useLayoutEffect(() => {
    if (!reportSearch) return
    return reportSearch(isOpen, close)
  }, [reportSearch, isOpen, close])
  const labels = nav?.labels
  const [height, iconStep, muted] = useCSSVariable([
    labels === "always" ? "--density-48" : "--density-40",
    "--density-icon-18",
    "--color-muted-foreground",
  ])
  const itemSize = parseNumber(height, 40)
  const iconSize = parseNumber(iconStep, 18)
  return (
    <Animated.View
      accessibilityRole="search"
      data-slot="bottom-nav-search"
      data-open={isOpen}
      data-labels={labels}
      layout={nav?.motion.layout}
      className={cn(
        "cn-bottom-nav-capsule cn-bottom-nav-search relative flex-row items-center overflow-hidden",
        className
      )}
      {...props}
    >
      <Pressable
        data-slot="bottom-nav-search-trigger"
        data-labels={labels}
        role="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: isOpen }}
        hitSlop={getTouchSlop(itemSize)}
        className="cn-bottom-nav-action cn-bottom-nav-search-trigger items-center justify-center"
        onPress={() => {
          if (isOpen) {
            inputRef.current?.focus()
            return
          }
          feedback("tick")
          setOpen(true)
        }}
      >
        <TextStyle
          className={isOpen ? "text-muted-foreground" : "text-foreground"}
        >
          <IconProvider size={iconSize}>
            <SearchIcon />
          </IconProvider>
        </TextStyle>
      </Pressable>
      {isOpen ? (
        <View
          data-slot="bottom-nav-search-field"
          className="cn-bottom-nav-search-field min-w-0 flex-1 flex-row items-center"
        >
          <TextInput
            ref={inputRef}
            data-slot="bottom-nav-search-input"
            data-labels={labels}
            autoFocus
            accessibilityLabel={label}
            placeholder={placeholder ?? label}
            placeholderTextColor={typeof muted === "string" ? muted : undefined}
            value={value}
            returnKeyType="search"
            className="cn-bottom-nav-search-input min-w-0 flex-1"
            onChangeText={setValue}
            onSubmitEditing={() => onSubmit?.(value)}
          />
          <Pressable
            data-slot="bottom-nav-search-close"
            data-labels={labels}
            role="button"
            accessibilityLabel={
              value ? "Clear search" : `Close ${label.toLowerCase()}`
            }
            hitSlop={getTouchSlop(itemSize)}
            className="cn-bottom-nav-search-close items-center justify-center"
            onPress={() => {
              if (value) {
                setValue("")
                inputRef.current?.focus()
                return
              }
              close()
            }}
          >
            <TextStyle className="text-muted-foreground">
              <IconProvider size={iconSize - 2}>
                <XIcon />
              </IconProvider>
            </TextStyle>
          </Pressable>
        </View>
      ) : null}
    </Animated.View>
  )
}
BottomNavSearch.bottomNavPart = "search" as const

// MARK: Accessory

/**
 * Something true across screens above the bar: a mini player, an upload, a
 * call. Not for the screen's own actions; those go in the bar. Minimized, it
 * morphs into the row beside the folded tab; search fades it where it is,
 * under the growing field, so the bar keeps its height and nothing remounts.
 *
 * The morph moves its margins on the soft spring, in from the start past
 * the folded tab and in from the end past what stays there, so its frame
 * (and what it holds) reshapes rather than scales, and drops onto the row.
 * The bar keeps the accessory's line while minimized, where the website's
 * closes it.
 * It narrows a beat before it drops and lifts a beat before it widens, so it
 * never lands on the tabs.
 */
function BottomNavAccessory({
  className,
  style,
  ...props
}: AnimatedViewProps & { className?: string }) {
  const nav = React.use(BottomNavContext)
  const mode = nav?.mode ?? "expanded"
  const end = nav?.accessoryEnd ?? 0
  const { springs } = useMotionSprings()
  const [item, inset, gap] = useCSSVariable([
    nav?.labels === "always" ? "--density-48" : "--density-40",
    "--density-4",
    "--density-8",
  ])
  // The folded tab's capsule and the gap after it, which is also how far
  // the accessory drops to reach the row.
  const shift =
    parseNumber(item, 40) + parseNumber(inset, 4) * 2 + parseNumber(gap, 8)
  const isMinimized = mode === "minimized"
  const beat = useAccessoryBeat()
  const isHidden = mode === "search"
  const across = useSharedValue(isMinimized ? 1 : 0)
  const down = useSharedValue(isMinimized ? 1 : 0)
  const shown = useSharedValue(isHidden ? 0 : 1)
  React.useEffect(() => {
    // It fades and settles from 90% at once, so a closing field uncovers it.
    const target = isHidden ? 0 : 1
    if (!springs) {
      shown.set(target)
      return
    }
    shown.set(withSpring(target, { ...springs.soft, mass: 1 }))
  }, [isHidden, springs, shown])
  React.useEffect(() => {
    // Search hides it where it is; it comes back to the bar's state.
    if (mode === "search") return
    const target = isMinimized ? 1 : 0
    if (!springs) {
      across.set(target)
      down.set(target)
      return
    }
    const spring = { ...springs.soft, mass: 1 }
    across.set(withDelay(isMinimized ? 0 : beat, withSpring(target, spring)))
    down.set(withDelay(isMinimized ? beat : 0, withSpring(target, spring)))
  }, [mode, isMinimized, springs, beat, across, down])
  // Held to the two frames, so a spring's overshoot can't squeeze what the
  // accessory holds past its resting width. It drops on a transform: the
  // bar keeps its height, so the row never moves and its clusters' layout
  // springs have nothing to chase.
  const morph = useAnimatedStyle(() => {
    const x = Math.min(Math.max(across.value, 0), 1)
    const y = Math.min(Math.max(down.value, 0), 1)
    const v = Math.min(Math.max(shown.value, 0), 1)
    return {
      marginStart: shift * x,
      marginEnd: end * x,
      opacity: v,
      transform: [
        { translateY: shift * y },
        { scale: springs ? 0.9 + 0.1 * v : 1 },
      ],
    }
  })
  return (
    <Animated.View
      data-slot="bottom-nav-accessory"
      data-mode={mode}
      data-labels={nav?.labels}
      pointerEvents={isHidden ? "none" : "auto"}
      importantForAccessibility={isHidden ? "no-hide-descendants" : "auto"}
      accessibilityElementsHidden={isHidden}
      entering={nav?.motion.entering}
      exiting={nav?.motion.exiting}
      className={cn(
        "cn-bottom-nav-accessory relative flex-row items-center",
        className
      )}
      style={[morph, style]}
      {...props}
    />
  )
}
BottomNavAccessory.bottomNavPart = "accessory" as const

// MARK: Minimize on scroll

/**
 * Whether a bar over a scroller should be minimized: true once the screen
 * scrolls down past `threshold`, false again on a shorter scroll back up or
 * at the top. Screens too short to need the room never minimize. Pass
 * `onScroll` to the ScrollView (with a `scrollEventThrottle`).
 */
function useBottomNavScroll({
  enabled = true,
  threshold = 24,
}: { enabled?: boolean; threshold?: number } = {}) {
  const [isMinimized, setIsMinimized] = React.useState(false)
  const tracker = React.useRef(BOTTOM_NAV_SCROLL_START)
  React.useEffect(() => {
    if (enabled) return
    tracker.current = BOTTOM_NAV_SCROLL_START
    setIsMinimized(false)
  }, [enabled])
  const onScroll = React.useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!enabled) return
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent
      const result = trackBottomNavScroll(tracker.current, {
        offset: contentOffset.y,
        contentHeight: contentSize.height,
        viewportHeight: layoutMeasurement.height,
        threshold,
      })
      tracker.current = result.tracker
      if (result.intent === "minimize") setIsMinimized(true)
      if (result.intent === "expand") setIsMinimized(false)
    },
    [enabled, threshold]
  )
  return { isMinimized, setIsMinimized, onScroll }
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
