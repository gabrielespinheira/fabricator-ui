// Wireframes on the canvas for React Native: phones, tablets and browser
// windows holding real components, joined by lines from the button that opens
// the next one. What a screen holds, its links and its code are in
// lib/canvas-wireframe-model.ts, shared with the website. Here a screen is
// drawn as a picture, a tap picks what's in it, a finger moves what's picked,
// and a prototype plays it.
import * as React from "react"
import { cn } from "cn"
import {
  AccessibilityInfo,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  View,
} from "react-native"
import Animated, {
  FadeIn,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  type CanvasApi,
  type CanvasController,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  type CanvasKit,
  type CanvasNodeComponent,
} from "@/registry/fabricator/shared/lib/canvas-kit-model"
import {
  type CanvasMarkupElement,
  isMarkup,
} from "@/registry/fabricator/shared/lib/canvas-markup-model"
import {
  type CanvasPosition,
  type CanvasRect,
  type CanvasSize,
  getPortKey,
} from "@/registry/fabricator/shared/lib/canvas-model"
import {
  type CanvasElementDefinition,
  type CanvasElementProps,
  defineCanvasElement,
} from "@/registry/fabricator/shared/lib/canvas-wireframe-elements"
import {
  getElementAt,
  getElementBoxes,
  getScreenDrop,
  getScreenPortAt,
  getStartScreen,
  isSameDrop,
  isSameLayout,
  type ScreenLayout,
} from "@/registry/fabricator/shared/lib/canvas-wireframe-layout"
import {
  createWireframeKit as createKit,
  type ElementKinds,
  getElementLinks,
  getElementName,
  getLinkPort,
  getScreenLinks,
  getScreenMarkup,
  getScreenRadius,
  getScreenSize,
  isGreyscale,
  isScreen,
  readDevice,
  SCREEN,
  setScreenLink,
  type WireframeKitOptions,
  type WireframeLabels,
  type WireframeScreen,
  type WireframeScreenData,
} from "@/registry/fabricator/shared/lib/canvas-wireframe-model"
import {
  type CanvasElement,
  type ElementDrop,
  findElement,
  flattenElements,
  getPressedElement,
  readElements,
} from "@/registry/fabricator/shared/lib/canvas-wireframe-tree"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/fabricator/shared/lib/tracked-store"
import {
  type CanvasFollower,
  measureIn,
  useCanvasSurface,
} from "@/registry/native/lib/canvas-surface"
import { useMotion } from "@/registry/native/lib/motion"
import { Button } from "@/registry/native/ui/button"
import {
  CanvasHandle,
  CanvasNode,
  type CanvasNodeProps,
  CanvasNodeTitle,
  useCanvas,
  useCanvasNode,
  useCanvasPortsMoved,
} from "@/registry/native/ui/canvas"
import { createDiagramKit } from "@/registry/native/ui/canvas-diagram"
import {
  drawMarkup,
  GLYPHS,
  splitPage,
} from "@/registry/native/ui/canvas-markup"
import {
  ELEMENT_ICONS,
  WIREFRAME_ICONS,
} from "@/registry/native/ui/canvas-wireframe-icons"
import { ControlSelect } from "@/registry/native/ui/controls"
import { Device, useDeviceInsets } from "@/registry/native/ui/device"
import { Text, TextStyle } from "@/registry/native/ui/text"

type ViewRef = React.ComponentRef<typeof View>
type ScreenKit = { kinds: ElementKinds; labels: WireframeLabels }

/** What a kit's screens hold, by the component that draws them. */
const SCREEN_KITS = new WeakMap<object, ScreenKit>()

function getScreenKit(api: CanvasApi) {
  const component = api.getKind(SCREEN)?.component
  return component ? SCREEN_KITS.get(component) : undefined
}

// MARK: Moving an element

type ElementMove = {
  from: { nodeId: string; id: string } | null
  /** The screen it's over and where in it it would land. */
  to: { nodeId: string; drop: ElementDrop } | null
}

/** Each takes a point of the canvas. */
type ScreenPort = {
  getDrop(
    point: CanvasPosition,
    moving: { type: string | null; id?: string }
  ): ElementDrop
  getPortAt(point: CanvasPosition): string | null
  /** Scrolls when the finger is by its top or bottom; false when it didn't. */
  scrollTowards(point: CanvasPosition, delta: number): boolean
}

/** What the screens of one canvas share while an element moves among them. */
type ScreenDesk = {
  screens: Map<string, ScreenPort>
  move: TrackedStore<ElementMove>
}

const NO_MOVE: ElementMove = { from: null, to: null }
const DESKS = new WeakMap<CanvasApi, ScreenDesk>()

function getDesk(api: CanvasApi): ScreenDesk {
  let desk = DESKS.get(api)
  if (!desk) {
    desk = { screens: new Map(), move: createTrackedStore(NO_MOVE) }
    DESKS.set(api, desk)
  }
  return desk
}

/** The screen under a point of the canvas, the one in front first. */
function getScreenAt(api: CanvasApi, { x, y }: CanvasPosition) {
  return api
    .getNodes()
    .filter(isScreen)
    .findLast(({ id }) => {
      const box = api.getNodeBounds(id)
      return (
        box &&
        x >= box.x &&
        x <= box.x + box.width &&
        y >= box.y &&
        y <= box.y + box.height
      )
    })?.id
}

/** Takes a picked element along with a finger, within its screen or to another. */
function followElement(
  api: CanvasApi,
  from: { nodeId: string; id: string },
  type: string
): CanvasFollower {
  const { move, screens } = getDesk(api)
  let point: CanvasPosition | null = null
  let last = 0
  let frame = 0

  const update = (at: CanvasPosition) => {
    point = at
    const nodeId = getScreenAt(api, at)
    const screen = nodeId === undefined ? undefined : screens.get(nodeId)
    const to =
      nodeId !== undefined && screen
        ? {
            nodeId,
            drop: screen.getDrop(at, {
              type,
              id: nodeId === from.nodeId ? from.id : undefined,
            }),
          }
        : null
    if (!isSameDrop(move.get().to, to)) move.set({ from, to })
  }
  // A screen longer than its device scrolls while the finger waits by an end.
  const scroll = (now: number) => {
    const delta = last === 0 ? 0 : now - last
    last = now
    const nodeId = point ? getScreenAt(api, point) : undefined
    const screen = nodeId === undefined ? undefined : screens.get(nodeId)
    if (point && screen?.scrollTowards(point, delta)) update(point)
    frame = requestAnimationFrame(scroll)
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    move.set(NO_MOVE)
  }
  move.set({ from, to: null })
  frame = requestAnimationFrame(scroll)
  return {
    update,
    finish: () => {
      const { to } = move.get()
      stop()
      if (to)
        api.movePart(from, {
          nodeId: to.nodeId,
          parentId: to.drop.parentId,
          index: to.drop.index,
        })
    },
    cancel: stop,
  }
}

/** What's being moved, by the finger and over every screen. */
function ElementGhost({ kinds, labels }: ScreenKit) {
  const canvas = useCanvas()
  const { finger } = useCanvasSurface("CanvasWireframe")
  const from = useTrackedSelector(
    getDesk(canvas.api).move,
    (state) => state.from
  )
  const style = useAnimatedStyle(() => {
    const { x, y } = finger.get()
    return {
      transform: [
        { translateX: x },
        { translateY: y },
        { translateX: "-50%" },
        { translateY: "-130%" },
      ],
    }
  })
  const node = from && canvas.api.getNode(from.nodeId)
  const element =
    from && findElement(readElements(node?.data.content), from.id)?.element
  if (!element) return null
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      data-slot="canvas-screen-ghost"
      className="cn-canvas-screen-ghost absolute top-0 left-0 flex-row items-center"
      style={style}
    >
      <TextStyle className="cn-canvas-screen-ghost-icon">
        {kinds.get(element.type)?.icon}
      </TextStyle>
      <Text numberOfLines={1} className="cn-canvas-screen-ghost-text shrink">
        {getElementName(kinds, element, labels)}
      </Text>
    </Animated.View>
  )
}

// MARK: The page of a screen

/** Where a drawn screen's views are, to measure and to scroll. */
type ScreenViews = {
  elements: Map<string, ViewRef>
  host: React.RefObject<ViewRef | null>
  /** What shows the page, and the page itself. */
  window: React.RefObject<ViewRef | null>
  page: React.RefObject<ViewRef | null>
  scrollTop: { current: number }
  offset: SharedValue<number>
}

function useScreenViews(): ScreenViews {
  const host = React.useRef<ViewRef | null>(null)
  const window = React.useRef<ViewRef | null>(null)
  const page = React.useRef<ViewRef | null>(null)
  const scrollTop = React.useRef(0)
  const offset = useSharedValue(0)
  const [elements] = React.useState(() => new Map<string, ViewRef>())
  return React.useMemo(
    () => ({ elements, host, window, page, scrollTop, offset }),
    [elements, offset]
  )
}

/**
 * Where each element is on its screen. It's read again when what the screen
 * holds changes, and each time the page takes another size or scrolls.
 */
function useScreenLayout(
  views: ScreenViews,
  elements: readonly CanvasElement[],
  kinds: ElementKinds
) {
  const [layout, setLayout] = React.useState<ScreenLayout | null>(null)
  const measure = React.useCallback(() => {
    const { host, window, page, scrollTop, offset } = views
    const root = measureIn(window, host.current)
    const content = measureIn(page, host.current)
    if (!root || !content || root.width === 0) return
    const most = Math.max(0, content.height - root.height)
    if (scrollTop.current > most) {
      scrollTop.current = most
      offset.set(most)
    }
    const top = scrollTop.current
    const next: ScreenLayout = {
      boxes: getElementBoxes(elements, kinds, (id) => {
        const view = views.elements.get(id)
        const box = view && measureIn({ current: view }, host.current)
        // A bar at the foot isn't in the page, so it doesn't scroll with it.
        const isPinned =
          kinds.get(findElement(elements, id)?.element.type ?? "")?.pinned ===
          "bottom"
        return box ? { ...box, y: isPinned ? box.y : box.y - top } : null
      }),
      root,
      hasAbove: top > 1,
      hasBelow: top < most - 1,
    }
    setLayout((current) => (isSameLayout(current, next) ? current : next))
  }, [elements, kinds, views])
  React.useLayoutEffect(measure, [measure])

  const { enterMs, moveEasing } = useMotion("move")
  /** Scrolls the page to a place, or as near to it as it goes. */
  const scrollTo = React.useCallback(
    (top: number, isAnimated = true) => {
      const { host, window, page, scrollTop, offset } = views
      const root = measureIn(window, host.current)
      const content = measureIn(page, host.current)
      if (!root || !content) return false
      const next = Math.min(
        Math.max(0, content.height - root.height),
        Math.max(0, top)
      )
      if (next === scrollTop.current) return false
      scrollTop.current = next
      offset.set(
        isAnimated
          ? withTiming(next, { duration: enterMs, easing: moveEasing })
          : next
      )
      measure()
      return true
    },
    [enterMs, measure, moveEasing, views]
  )
  return { layout, measure, scrollTo }
}

/** A bar's distance from the foot of a page that has no home indicator. */
const FOOT_GAP = 8

/** The room a page leaves for the clock, the home indicator and its own bar. */
function usePageInsets(hasFoot: boolean) {
  const insets = useDeviceInsets()
  const [footHeight, setFootHeight] = React.useState(0)
  const footBottom = Math.max(insets.bottom, FOOT_GAP)
  return {
    footBottom,
    onFootLayout: ({ nativeEvent }: LayoutChangeEvent) =>
      setFootHeight(nativeEvent.layout.height),
    padding: {
      paddingTop: insets.top,
      paddingBottom: hasFoot ? footBottom + footHeight : insets.bottom,
    },
  }
}

/** The page on the canvas: a picture that scrolls in steps. */
function ScreenPage({
  markup,
  views,
  hasNoColor,
  onMeasure,
}: {
  markup: CanvasMarkupElement
  views: ScreenViews
  hasNoColor: boolean
  onMeasure: () => void
}) {
  const { page, foot } = splitPage(markup)
  const hasFoot = foot.some(isMarkup)
  const { footBottom, padding, onFootLayout } = usePageInsets(hasFoot)
  const { offset, elements } = views
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -offset.get() }],
  }))
  const draw = (parts: typeof page) =>
    parts.map((part, index) => drawMarkup(part, { views: elements }, index))
  return (
    <View
      ref={views.window}
      collapsable={false}
      onLayout={onMeasure}
      data-slot="canvas-screen-content"
      className="cn-canvas-screen-content flex-1 overflow-hidden"
      // What takes its colour away stops at the screen.
      style={hasNoColor ? { isolation: "isolate" } : undefined}
    >
      <Animated.View
        ref={views.page}
        collapsable={false}
        onLayout={onMeasure}
        className="min-h-full"
        style={[padding, style]}
      >
        {draw(page)}
      </Animated.View>
      {hasFoot && (
        <View
          className="absolute inset-x-0"
          style={{ bottom: footBottom }}
          onLayout={(event) => {
            onFootLayout(event)
            onMeasure()
          }}
        >
          {draw(foot)}
        </View>
      )}
      {hasNoColor && (
        // iOS has no greyscale filter; blending a grey's saturation over the
        // page does the same on both.
        <View
          className="absolute inset-0 bg-neutral-500"
          style={{ mixBlendMode: "saturation" }}
        />
      )}
    </View>
  )
}

// MARK: The screen

/** How near the top or the bottom an element scrolls the screen, in units. */
const SCROLL_EDGE = 56
const SCROLL_SPEED = 0.5
/** The size a name on the canvas keeps on screen, however far it's zoomed out. */
const MOST_TITLE_SCALE = 4

/** How much larger something is drawn to look the same when zoomed out. */
function useSteadyScale() {
  const { zoom } = useCanvasSurface("CanvasWireframe")
  return useDerivedValue(() =>
    Math.min(MOST_TITLE_SCALE, Math.max(1, 1 / zoom.get()))
  )
}

/** The frame's name, over it and as large on screen at any zoom. */
function ScreenTitle({
  width,
  steady,
  title,
  path,
}: {
  width: number
  steady: SharedValue<number>
  title: string
  path: string
}) {
  const style = useAnimatedStyle(() => ({
    width: width / steady.get(),
    transform: [{ scale: steady.get() }],
  }))
  return (
    <Animated.View
      data-slot="canvas-screen-title"
      className="cn-canvas-screen-title absolute bottom-full left-0 flex-row items-baseline"
      style={[{ transformOrigin: "left bottom" }, style]}
    >
      <CanvasNodeTitle className="cn-canvas-screen-name grow-0">
        {title}
      </CanvasNodeTitle>
      {path !== "" && (
        <Text numberOfLines={1} className="cn-canvas-screen-path shrink">
          {path}
        </Text>
      )}
    </Animated.View>
  )
}

/** A line round something, as thick on screen at any zoom. */
function ScreenRing({
  rect,
  steady,
  gap,
  radius,
  className,
  ...state
}: {
  rect: CanvasRect
  steady: SharedValue<number>
  /** Between it and what it's round; less than 0 is inside. */
  gap: number
  radius: number
  className?: string
  [dataAttribute: `data-${string}`]: unknown
}) {
  const { x, y, width, height } = rect
  const style = useAnimatedStyle(() => {
    const line = 2 * steady.get()
    const out = gap < 0 ? 0 : gap + line
    return {
      left: x - out,
      top: y - out,
      width: width + out * 2,
      height: height + out * 2,
      borderWidth: line,
      borderRadius: gap < 0 ? 0 : radius + out,
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      className={cn("absolute", className)}
      style={style}
      {...state}
    />
  )
}

/** Where what's being moved would land. */
function ScreenDrop({
  line,
  steady,
}: {
  line: CanvasRect
  steady: SharedValue<number>
}) {
  const { x, y, width, height } = line
  const isRow = width === 0
  const style = useAnimatedStyle(() => {
    const thickness = 3 * steady.get()
    return {
      left: isRow ? x - thickness / 2 : x,
      top: isRow ? y : y - thickness / 2,
      width: isRow ? thickness : width,
      height: isRow ? height : thickness,
    }
  })
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="canvas-screen-drop"
      className="cn-canvas-screen-drop absolute"
      style={style}
    />
  )
}

/** What's picked, what's moving and where it would land, over the page. */
function ScreenMarks({
  layout: { boxes, root },
  steady,
}: {
  layout: ScreenLayout
  steady: SharedValue<number>
}) {
  const node = useCanvasNode()
  const canvas = useCanvas()
  const { move } = getDesk(canvas.api)
  const selectedId = useCanvasValue(canvas, ({ selection: { inner } }) =>
    inner?.nodeId === node.id ? inner.id : null
  )
  const movingId = useTrackedSelector(move, ({ from }) =>
    from?.nodeId === node.id ? from.id : null
  )
  const drop = useTrackedSelector(move, ({ to }) =>
    to?.nodeId === node.id ? to.drop : null
  )
  const toRoot = (rect: CanvasRect) => ({
    ...rect,
    x: rect.x - root.x,
    y: rect.y - root.y,
  })
  const selected = boxes.find(({ id }) => id === selectedId)
  const moving = boxes.find(({ id }) => id === movingId)
  return (
    <View
      pointerEvents="none"
      data-slot="canvas-screen-parts"
      className="absolute overflow-hidden"
      style={{
        left: root.x,
        top: root.y,
        width: root.width,
        height: root.height,
      }}
    >
      {moving && (
        <View
          className="cn-canvas-screen-moving absolute"
          style={{
            left: moving.rect.x - root.x,
            top: moving.rect.y - root.y,
            width: moving.rect.width,
            height: moving.rect.height,
          }}
        />
      )}
      {selected && !moving && (
        <ScreenRing
          rect={toRoot(selected.rect)}
          steady={steady}
          gap={selected.isPinned ? -1 : 2}
          radius={8}
          className="cn-canvas-screen-part"
        />
      )}
      {drop && <ScreenDrop line={toRoot(drop.line)} steady={steady} />}
    </View>
  )
}

/** Scrolls a screen that holds more than its device shows. */
function ScreenMore({
  side,
  label,
  steady,
  onPress,
}: {
  side: "above" | "below"
  label: string
  steady: SharedValue<number>
  onPress: () => void
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: steady.get() }],
  }))
  return (
    <Animated.View
      pointerEvents="box-none"
      data-side={side}
      className="cn-canvas-screen-more absolute inset-x-0 items-center"
      style={[
        { transformOrigin: side === "above" ? "center top" : "center bottom" },
        style,
      ]}
    >
      <Button
        variant="secondary"
        size="icon-sm"
        accessibilityLabel={label}
        className="cn-canvas-screen-more-button"
        onPress={onPress}
      >
        {side === "below" ? WIREFRAME_ICONS.down : WIREFRAME_ICONS.up}
      </Button>
    </Animated.View>
  )
}

function WireframeScreenNode({
  id,
  data,
  kinds,
  labels,
}: CanvasNodeProps<WireframeScreenData> & ScreenKit) {
  const node = useCanvasNode()
  const canvas = useCanvas()
  const { api, isEditable } = canvas
  const { setPartHost } = useCanvasSurface("CanvasWireframe")
  const { connectedPorts } = node
  const hasNoColor = useCanvasValue(canvas, ({ toolSettings }) =>
    isGreyscale(toolSettings)
  )
  const selectedId = useCanvasValue(canvas, ({ selection: { inner } }) =>
    inner?.nodeId === id ? inner.id : null
  )
  const views = useScreenViews()
  const steady = useSteadyScale()

  const device = readDevice(data.device)
  const { width, height } = getScreenSize(device)
  const size = { width, height }
  const elements = React.useMemo(
    () => readElements(data.content),
    [data.content]
  )
  const { layout, measure, scrollTo } = useScreenLayout(views, elements, kinds)
  // Only the drawing cares which are joined: a row that opens a screen says so.
  const drawing = React.useMemo(
    () => (
      <ScreenPage
        markup={getScreenMarkup(data, kinds, {
          isLinked: (port) => connectedPorts.has(getPortKey("source", port)),
          className: "flex-1",
          labels,
        })}
        views={views}
        hasNoColor={hasNoColor}
        onMeasure={measure}
      />
    ),
    [data, kinds, connectedPorts, labels, views, hasNoColor, measure]
  )

  const ways = flattenElements(elements).flatMap((element) =>
    getElementLinks(kinds, element).map((link) => ({ ...link, element }))
  )
  const boxOf = new Map(layout?.boxes.map((box) => [box.id, box.rect]))
  const getHandleTop = (elementId: string) => {
    const box = boxOf.get(elementId)
    if (!box || !layout) return height / 2
    const { y, height: shown } = layout.root
    return Math.min(y + shown, Math.max(y, box.y + box.height / 2))
  }
  useCanvasPortsMoved(
    ways
      .map(
        ({ id: port, element }) =>
          `${port}@${Math.round(getHandleTop(element.id))}`
      )
      .join()
  )

  // Asked while a finger moves, so it reads what's on the screen by then.
  const now = { layout, elements, kinds, selectedId, scrollTo }
  const latest = React.useRef(now)
  React.useLayoutEffect(() => {
    latest.current = now
  })
  const selectedBox = layout?.boxes.find((box) => box.id === selectedId)?.rect
  const heldKey = selectedBox && isEditable ? JSON.stringify(selectedBox) : null
  React.useLayoutEffect(() => {
    setPartHost(id, {
      held: heldKey === null ? null : (JSON.parse(heldKey) as CanvasRect),
      pick: (point) => {
        const { elements: held, selectedId: picked } = latest.current
        const pressed = getElementAt(latest.current, point)
        return pressed && getPressedElement(held, pressed, picked)
      },
      follow: () => {
        const { elements: held, selectedId: picked } = latest.current
        const type = picked && findElement(held, picked)?.element.type
        return type
          ? followElement(api, { nodeId: id, id: picked }, type)
          : null
      },
      getPlace: (point, value) => {
        const [element] = readElements([
          { id: "new", ...(typeof value === "object" ? value : {}) },
        ])
        const { parentId, index } = getScreenDrop(latest.current, point, {
          type: element?.type ?? null,
        })
        return { parentId, index }
      },
    })
  }, [api, id, heldKey, setPartHost])
  React.useLayoutEffect(() => () => setPartHost(id, null), [id, setPartHost])
  React.useEffect(() => {
    const { screens } = getDesk(api)
    const toScreen = ({ x, y }: CanvasPosition) => {
      const box = api.getNodeBounds(id)
      return { x: x - (box?.x ?? 0), y: y - (box?.y ?? 0) }
    }
    screens.set(id, {
      getDrop: (point, moving) =>
        getScreenDrop(latest.current, toScreen(point), moving),
      getPortAt: (point) => getScreenPortAt(latest.current, toScreen(point)),
      scrollTowards: (point, delta) => {
        const { layout: current, scrollTo: scroll } = latest.current
        if (!current) return false
        const { y } = toScreen(point)
        const { root } = current
        const direction =
          y < root.y + SCROLL_EDGE
            ? -1
            : y > root.y + root.height - SCROLL_EDGE
              ? 1
              : 0
        return (
          direction !== 0 &&
          scroll(
            views.scrollTop.current + direction * delta * SCROLL_SPEED,
            false
          )
        )
      },
    })
    return () => {
      screens.delete(id)
    }
  }, [api, id, views])

  // What's picked from the outline can be past the edge.
  const isMeasured = selectedBox !== undefined
  React.useLayoutEffect(() => {
    const { layout: current } = latest.current
    const box = current?.boxes.find((one) => one.id === selectedId)
    if (!current || !box || box.isPinned) return
    const { rect } = box
    const above = rect.y - current.root.y
    const below = rect.y + rect.height - (current.root.y + current.root.height)
    if (above < 0) scrollTo(views.scrollTop.current + above)
    else if (below > 0)
      scrollTo(views.scrollTop.current + Math.min(below, above))
  }, [selectedId, isMeasured, scrollTo, views])

  const path = typeof data.path === "string" ? data.path : ""
  const step = (layout?.root.height ?? 0) * 0.6
  const isRinged = node.isSelected || Boolean(node.mark)
  return (
    <CanvasNode variant="shape" className="cn-canvas-screen" style={size}>
      <ScreenTitle
        width={width}
        steady={steady}
        title={data.title || labels.screen}
        path={path}
      />
      <View
        ref={views.host}
        collapsable={false}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        data-slot="canvas-screen"
        style={size}
      >
        <Device
          variant={device}
          url={path || undefined}
          title={data.title}
          className="max-w-none"
          style={size}
        >
          {drawing}
        </Device>
        {layout && <ScreenMarks layout={layout} steady={steady} />}
        {elements.length === 0 && isEditable && layout && (
          <View
            className="cn-canvas-screen-empty absolute items-center justify-center"
            style={{
              left: layout.root.x,
              right: width - layout.root.x - layout.root.width,
              top: layout.root.y + 48,
              bottom: height - layout.root.y - layout.root.height + 48,
            }}
          >
            <Text className="cn-canvas-screen-empty-text">
              {labels.emptyScreen}
            </Text>
          </View>
        )}
      </View>
      {isRinged && (
        <ScreenRing
          rect={{ x: 0, y: 0, ...size }}
          steady={steady}
          gap={3}
          radius={getScreenRadius(device, width)}
          data-mark={node.mark ?? "none"}
          className="cn-canvas-screen-ring"
        />
      )}
      {layout?.hasAbove && (
        <ScreenMore
          side="above"
          label={labels.more.above}
          steady={steady}
          onPress={() => scrollTo(views.scrollTop.current - step)}
        />
      )}
      {layout?.hasBelow && (
        <ScreenMore
          side="below"
          label={labels.more.below}
          steady={steady}
          onPress={() => scrollTo(views.scrollTop.current + step)}
        />
      )}
      {ways.map(({ id: port, label, element }) => (
        <CanvasHandle
          key={port}
          id={port}
          kind="source"
          side="right"
          max={1}
          label={[getElementName(kinds, element, labels), label]
            .filter(Boolean)
            .join(", ")}
          showLabel={false}
          data-shown={node.isSelected}
          className="cn-canvas-screen-handle"
          style={{ top: getHandleTop(element.id) }}
        />
      ))}
    </CanvasNode>
  )
}

// MARK: What a button opens

const NOTHING = "none"

/** The screen the picked button, row or tab opens: the line from it, as a row. */
function ScreenLinkField({
  labels,
  link,
}: {
  labels: WireframeLabels
  link?: string
}) {
  const canvas = useCanvas()
  const { api } = canvas
  const inner = useCanvasValue(canvas, ({ selection }) => selection.inner)
  const port = inner ? getLinkPort(inner.id, link) : null
  const target = useCanvasValue(canvas, ({ edges }) =>
    port
      ? (edges.find(
          (edge) => edge.source === inner?.nodeId && edge.sourceHandle === port
        )?.target ?? NOTHING)
      : NOTHING
  )
  const screens = useCanvasValue(canvas, ({ nodes }) =>
    nodes
      .filter((node) => isScreen(node) && node.id !== inner?.nodeId)
      .map((node) => `${node.id}\n${api.getNodeName(node.id)}`)
      .join("\r")
  )
  return (
    <ControlSelect
      value={target}
      onValueChange={(next) => {
        if (inner && port)
          setScreenLink(api, inner.nodeId, port, next === NOTHING ? null : next)
      }}
      options={[
        { value: NOTHING, label: labels.opensNothing },
        ...screens
          .split("\r")
          .filter(Boolean)
          .map((row) => {
            const [value = "", label = ""] = row.split("\n")
            return { value, label }
          }),
      ]}
    />
  )
}

// MARK: Playing it

type CanvasPrototypeProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  /** The canvas whose screens it plays; the one around it when unset. */
  controller?: CanvasController
  /** The screen it starts on: the one selected, or the first across, when unset. */
  startId?: string
  /** Called with the id of the screen it shows. */
  onScreenChange?: (id: string) => void
}

/** The page being played: the real components, taking real presses. */
function PrototypePage({
  screen,
  screenKit: { kinds, labels },
  links,
  onOpen,
  onOpenWhole,
}: {
  screen: WireframeScreen
  screenKit: ScreenKit
  links: ReadonlyMap<string, string>
  onOpen: (port: string) => void
  /** For a line that leaves the screen itself: a press beside its buttons. */
  onOpenWhole?: () => void
}) {
  const { page, foot } = splitPage(
    getScreenMarkup(screen.data, kinds, {
      isLinked: (port) => links.has(port),
      className: "flex-1",
      labels,
    })
  )
  const hasFoot = foot.some(isMarkup)
  const { footBottom, padding, onFootLayout } = usePageInsets(hasFoot)
  const draw = (parts: typeof page) =>
    parts.map((part, index) =>
      drawMarkup(
        part,
        {
          isLinked: (port) => links.has(port) || port.endsWith(":back"),
          onOpen,
        },
        index
      )
    )
  const body = draw(page)
  return (
    <View className="cn-canvas-screen-content flex-1">
      <ScrollView
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, ...padding }}
      >
        {onOpenWhole ? (
          <Pressable accessible={false} className="grow" onPress={onOpenWhole}>
            {body}
          </Pressable>
        ) : (
          body
        )}
      </ScrollView>
      {hasFoot && (
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0"
          style={{ bottom: footBottom }}
          onLayout={onFootLayout}
        >
          {draw(foot)}
        </View>
      )}
    </View>
  )
}

/**
 * Plays the wireframe in its device: a press on what a line leaves opens the
 * screen it goes to. It fills the room it's given, such as a sheet's.
 */
function CanvasPrototype({
  controller,
  startId,
  onScreenChange,
  className,
  ...props
}: CanvasPrototypeProps) {
  const canvas = useCanvas(controller)
  const { api, nodes, edges } = canvas
  const screens = nodes.filter(isScreen)
  const [opened, setOpened] = React.useState<readonly string[]>(() => {
    const first = startId ?? getStartScreen(screens, canvas.selection.nodeIds)
    return first ? [first] : []
  })
  const [room, setRoom] = React.useState<CanvasSize>({ width: 0, height: 0 })
  const { enterMs } = useMotion("move")
  const known = opened.filter((id) => screens.some((node) => node.id === id))
  const screen = screens.find(({ id }) => id === known.at(-1)) ?? screens[0]
  const screenKit = getScreenKit(api)
  if (!screen || !screenKit) return null
  const { labels } = screenKit
  const links = getScreenLinks(
    edges,
    new Set(screens.map(({ id }) => id))
  )(screen.id)
  const device = readDevice(screen.data.device)
  const { width, height } = getScreenSize(device)
  // Never enlarged: it's a picture of the device at its own size, made to fit.
  const scale = Math.min(1, room.width / width, room.height / height)

  const show = (next: readonly string[]) => {
    setOpened(next)
    const id = next.at(-1)
    if (!id) return
    onScreenChange?.(id)
    AccessibilityInfo.announceForAccessibility(api.getNodeName(id))
  }
  const goBack = () => show(known.slice(0, -1))
  const { whole } = links
  const name = screen.data.title || labels.screen
  const path = typeof screen.data.path === "string" ? screen.data.path : ""
  return (
    <View
      data-slot="canvas-prototype"
      accessibilityLabel={labels.prototype}
      className={cn("cn-canvas-prototype min-h-0 flex-1", className)}
      {...props}
    >
      <View className="cn-canvas-prototype-bar flex-row items-center">
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.previous}
          disabled={known.length < 2}
          onPress={goBack}
        >
          {WIREFRAME_ICONS.back}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={labels.restart}
          disabled={known.length < 2}
          onPress={() => show(known.slice(0, 1))}
        >
          {WIREFRAME_ICONS.restart}
        </Button>
        <Text numberOfLines={1} className="cn-canvas-prototype-name shrink">
          {name}
        </Text>
        {path !== "" && (
          <Text numberOfLines={1} className="cn-canvas-screen-path shrink">
            {path}
          </Text>
        )}
      </View>
      <View className="cn-canvas-prototype-stage flex-1">
        <View
          className="flex-1 items-center justify-center"
          onLayout={({ nativeEvent: { layout } }) =>
            setRoom({ width: layout.width, height: layout.height })
          }
        >
          {scale > 0 && (
            <View style={{ width: width * scale, height: height * scale }}>
              <Device
                variant={device}
                url={path || undefined}
                title={screen.data.title}
                className="max-w-none"
                style={{
                  width,
                  height,
                  transform: [{ scale }],
                  transformOrigin: "left top",
                }}
              >
                <Animated.View
                  // A page of its own each time, from its top.
                  key={`${known.length}:${screen.id}`}
                  entering={
                    enterMs > 0 && known.length > 0
                      ? FadeIn.duration(enterMs)
                      : undefined
                  }
                  data-slot="canvas-prototype-screen"
                  className="flex-1"
                >
                  <PrototypePage
                    screen={screen}
                    screenKit={screenKit}
                    links={links.ports}
                    onOpen={(port) => {
                      const target = links.ports.get(port)
                      if (target) show([...known, target])
                      else if (known.length > 1) goBack()
                    }}
                    onOpenWhole={
                      whole ? () => show([...known, whole]) : undefined
                    }
                  />
                </Animated.View>
              </Device>
            </View>
          )}
        </View>
      </View>
    </View>
  )
}

// MARK: The kit

function createScreen(
  kinds: ElementKinds,
  labels: WireframeLabels
): CanvasNodeComponent<WireframeScreenData> {
  const Screen: CanvasNodeComponent<WireframeScreenData> = (props) => (
    <WireframeScreenNode {...props} kinds={kinds} labels={labels} />
  )
  SCREEN_KITS.set(Screen, { kinds, labels })
  return Screen
}

const diagram = createDiagramKit()

/**
 * The wireframe kit with elements of your own, the devices you design for, or
 * other places to import the exported code from.
 */
function createWireframeKit(options?: WireframeKitOptions): CanvasKit {
  let screenKit: ScreenKit | undefined
  const kit = createKit(
    {
      diagram,
      elements: { icons: ELEMENT_ICONS, glyphs: GLYPHS },
      icons: WIREFRAME_ICONS,
      createScreen: (kinds, labels) => {
        screenKit = { kinds, labels }
        return createScreen(kinds, labels)
      },
      createLinkField: (labels, link) => (
        <ScreenLinkField labels={labels} link={link} />
      ),
      getPortAt: (api, nodeId, point) =>
        getDesk(api).screens.get(nodeId)?.getPortAt(point) ?? null,
    },
    options
  )
  const Ghost = () => screenKit && <ElementGhost {...screenKit} />
  return { ...kit, component: Ghost }
}

/**
 * Screens of real components, joined into a flow that plays and exports as
 * React or HTML: `<Canvas kits={[wireframeKit]} />`.
 */
const wireframeKit = createWireframeKit()

export {
  CanvasPrototype,
  createWireframeKit,
  defineCanvasElement,
  wireframeKit,
  type CanvasElement,
  type CanvasElementDefinition,
  type CanvasElementProps,
  type CanvasPrototypeProps,
  type WireframeKitOptions,
  type WireframeLabels,
  type WireframeScreen,
  type WireframeScreenData,
}
