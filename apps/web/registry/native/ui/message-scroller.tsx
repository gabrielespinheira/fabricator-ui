import * as React from "react"
import { ArrowDownIcon, ArrowUpIcon } from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { LinearGradient } from "expo-linear-gradient"
import { FlatList, type FlatListProps, View } from "react-native"
import Animated, {
  makeMutable,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  countUnreadMessages,
  formatUnreadCount,
  getSeenMessageId,
  getUnreadLabel,
  shouldLoadEarlier,
} from "@/registry/fabricator/shared/lib/message-scroller-controls-model"
import {
  createScrollerStore,
  getHeldOffset,
  getMessageIndex,
  getScrollableEdges,
  getVisibility,
  type MessageScrollerScrollable,
  type MessageScrollerVisibilityState,
} from "@/registry/native/lib/message-scroller-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import {
  getEdgeFade,
  getFadeOpacity,
  pickFadeColor,
} from "@/registry/native/lib/scroll-fade-model"
import { useSurfaceColor } from "@/registry/native/lib/surface-color"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// The website's parts on an inverted FlatList: the newest message is offset 0,
// so the list stays on it as messages arrive and as the last one grows.

type MessageScrollerDefaultScrollPosition = "start" | "end" | "last-anchor"
type MessageScrollerScrollAlign = "start" | "center" | "end" | "nearest"
type ScrollBehavior = "auto" | "smooth"

type MessageScrollerScrollOptions = {
  align?: MessageScrollerScrollAlign
  behavior?: ScrollBehavior
  scrollMargin?: number
}

type MessageElement = React.ReactElement<{
  messageId?: string
  scrollAnchor?: boolean
  children?: React.ReactNode
}>

type OnViewableItemsChanged = NonNullable<
  FlatListProps<MessageElement>["onViewableItemsChanged"]
>

// An inverted list measures from the bottom: the top of its viewport is 1.
const VIEW_POSITIONS: Record<MessageScrollerScrollAlign, number> = {
  start: 1,
  center: 0.5,
  end: 0,
  nearest: 0.5,
}

// How long a press's body may take to reach its size.
const HOLD_MS = 600
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 1 }
const NOT_SCROLLABLE = { start: false, end: false }
const NO_ITEMS: readonly MessageElement[] = []
const NOTHING_VISIBLE: MessageScrollerVisibilityState = {
  currentAnchorId: null,
  visibleMessageIds: [],
}

// Where each conversation was left: how far from its end, its last message
// then and the first one in view.
type ScrollPlace = { offset: number; lastId?: string; topId?: string }

const scrollPlaces = new Map<string, ScrollPlace>()
const SCROLL_PLACES_LIMIT = 100
// How long to wait for the next rows on the way to a place. A conversation
// that got shorter never reaches it.
const RESTORE_MS = 600

function rememberPlace(key: string, place: ScrollPlace) {
  scrollPlaces.delete(key)
  scrollPlaces.set(key, place)
  const [oldest] = scrollPlaces.keys()
  if (scrollPlaces.size > SCROLL_PLACES_LIMIT && oldest !== undefined) {
    scrollPlaces.delete(oldest)
  }
}

function getLastMessageId(items: readonly MessageElement[]) {
  return items.findLast((item) => item.props.messageId !== undefined)?.props
    .messageId
}

function createScrollerState({
  autoScroll,
  defaultScrollPosition,
  scrollEdgeThreshold,
  scrollMargin,
}: {
  autoScroll?: boolean
  defaultScrollPosition: MessageScrollerDefaultScrollPosition
  scrollEdgeThreshold: number
  scrollMargin: number
}) {
  return {
    listRef: React.createRef<FlatList<MessageElement>>(),
    // While going to the start: how many messages there were. The list renders
    // older messages as it nears them, so it goes again as each batch lays out,
    // until the person scrolls or a new message arrives.
    startSettle: { current: null as number | null },
    // The place to go back to. The list renders its rows in batches, so it
    // goes further as each one lays out.
    restore: { current: null as ScrollPlace | null },
    restoreTimer: {
      current: undefined as ReturnType<typeof setTimeout> | undefined,
    },
    // The list as it was when a row was pressed to open or fold.
    hold: {
      current: null as {
        offset: number
        contentSize: number
        until: number
      } | null,
    },
    // Until when it stays at the end while the room around it changes.
    stickUntil: { current: 0 },
    items: NO_ITEMS,
    metrics: { offset: 0, contentSize: 0, viewportSize: 0 },
    // How far each edge is from the content's own: the fades grow with it.
    // Written on scroll without a render.
    edgeDistance: {
      start: makeMutable(0),
      end: makeMutable(0),
    },
    config: {
      autoScroll,
      defaultScrollPosition,
      scrollEdgeThreshold,
      scrollMargin,
    },
    scrollable: createScrollerStore<MessageScrollerScrollable>(
      NOT_SCROLLABLE,
      (a, b) => a.start === b.start && a.end === b.end
    ),
    visibility: createScrollerStore<MessageScrollerVisibilityState>(
      NOTHING_VISIBLE,
      (a, b) =>
        a.currentAnchorId === b.currentAnchorId &&
        a.visibleMessageIds.join() === b.visibleMessageIds.join()
    ),
    // What MessageScrollerHistory asked for: the list draws it past its far end.
    history: createScrollerStore<MessageScrollerHistoryConfig | null>(
      null,
      Object.is
    ),
    // Waiting to jump to a position other than the end: nothing shows until then.
    isPending: createScrollerStore<boolean>(
      defaultScrollPosition !== "end",
      Object.is
    ),
  }
}

type ScrollerState = ReturnType<typeof createScrollerState>

type MessageScrollerHistoryConfig = {
  hasMore: boolean
  loading: boolean
  autoLoad: boolean
  onLoad?: () => void
  className?: string
  children?: React.ReactNode
}

const MessageScrollerContext = React.createContext<ScrollerState | null>(null)

function useScrollerState() {
  const context = React.use(MessageScrollerContext)
  if (!context) {
    throw new Error(
      "MessageScroller parts must be used within a <MessageScrollerProvider />"
    )
  }
  return context
}

/**
 * The start is the far end of the inverted list. Scrolls to the offset the list's
 * own measurements give: FlatList's scrollToEnd can stop short by the inset.
 */
function scrollToStartIn(state: ScrollerState, animated = false) {
  const list = state.listRef.current
  if (!list) return false
  state.startSettle.current = state.items.length
  list.scrollToOffset({
    offset: Math.max(0, state.metrics.contentSize - state.metrics.viewportSize),
    animated,
  })
  return true
}

/**
 * Moves the list by what a held row's body added, in the commit that added it:
 * the size event comes a frame late, which would show as a jump.
 */
function holdPlaceIn(state: ScrollerState) {
  const responder = state.listRef.current?.getScrollResponder() as
    | { getInnerViewRef?: () => React.ComponentRef<typeof View> | null }
    | null
    | undefined
  responder?.getInnerViewRef?.()?.measure((_x, _y, _width, height) => {
    keepHeldPlace(state, height)
  })
}

/** How long the keyboard and what it moves take to settle. */
const STICK_MS = 600

/** Stays at the end while the list gets shorter, taller or a new message. */
function stickToEndIn(state: ScrollerState, animated = false) {
  if (Date.now() >= state.stickUntil.current) return
  requestAnimationFrame(() => {
    if (Date.now() >= state.stickUntil.current) return
    state.listRef.current?.scrollToOffset({ offset: 0, animated })
  })
}

function keepHeldPlace(state: ScrollerState, nextContentSize: number) {
  const hold = state.hold.current
  if (!hold) return
  if (Date.now() > hold.until) {
    state.hold.current = null
    return
  }
  state.listRef.current?.scrollToOffset({
    offset: getHeldOffset({
      ...hold,
      nextContentSize,
      viewportSize: state.metrics.viewportSize,
    }),
    animated: false,
  })
}

function scrollToMessageIn(
  state: ScrollerState,
  messageId: string,
  {
    align = "start",
    behavior = "auto",
    scrollMargin,
  }: MessageScrollerScrollOptions = {}
) {
  state.startSettle.current = null
  const index = getMessageIndex(
    state.items.map((item) => item.props),
    messageId
  )
  const list = state.listRef.current
  if (index === -1 || !list) return false
  // The margin keeps the row off the edge it's aligned to. The list measures
  // from the bottom, so away from the top is a negative offset.
  const margin = scrollMargin ?? state.config.scrollMargin
  list.scrollToIndex({
    index,
    animated: behavior === "smooth",
    viewPosition: VIEW_POSITIONS[align],
    viewOffset: align === "start" ? -margin : margin,
  })
  return true
}

function useMessageScroller() {
  const state = useScrollerState()
  return React.useMemo(
    () => ({
      scrollToEnd(options?: MessageScrollerScrollOptions) {
        const list = state.listRef.current
        if (!list) return false
        state.startSettle.current = null
        list.scrollToOffset({
          offset: 0,
          animated: options?.behavior === "smooth",
        })
        return true
      },
      scrollToStart(options?: MessageScrollerScrollOptions) {
        return scrollToStartIn(state, options?.behavior === "smooth")
      },
      scrollToMessage(
        messageId: string,
        options?: MessageScrollerScrollOptions
      ) {
        return scrollToMessageIn(state, messageId, options)
      },
      /**
       * Keeps what's on screen where it is while a press opens or folds a
       * row's body: call it right before the body changes, and what it returns
       * from a layout effect once it has. At the end, the list would otherwise
       * push the pressed row up and out of view.
       */
      holdPlace() {
        const { offset, contentSize } = state.metrics
        state.hold.current = {
          offset,
          contentSize,
          until: Date.now() + HOLD_MS,
        }
        return () => holdPlaceIn(state)
      },
    }),
    [state]
  )
}

function useMessageScrollerScrollable() {
  const { scrollable } = useScrollerState()
  const subscribe = React.useCallback(
    (listener: () => void) => scrollable.subscribe(listener),
    [scrollable]
  )
  return React.useSyncExternalStore(subscribe, scrollable.get)
}

function useMessageScrollerVisibility() {
  const { visibility } = useScrollerState()
  const subscribe = React.useCallback(
    (listener: () => void) => visibility.subscribe(listener),
    [visibility]
  )
  return React.useSyncExternalStore(subscribe, visibility.get)
}

/**
 * How many of `messageIds` arrived after the reader left the end, as on the
 * website. Older messages loaded above never count.
 */
function useMessageScrollerUnread(messageIds: readonly string[]) {
  const { end } = useMessageScrollerScrollable()
  const [seenId, setSeenId] = React.useState(() => messageIds.at(-1))
  const nextSeenId = getSeenMessageId({ messageIds, seenId, atEnd: !end })
  if (nextSeenId !== seenId) setSeenId(nextSeenId)
  return countUnreadMessages(messageIds, nextSeenId)
}

function MessageScrollerProvider({
  children,
  autoScroll,
  defaultScrollPosition = "end",
  scrollEdgeThreshold = 8,
  scrollPreviousItemPeek: _scrollPreviousItemPeek,
  scrollMargin = 0,
}: {
  children?: React.ReactNode
  /** Follows new messages while the reader is at the bottom. `false` stays put. */
  autoScroll?: boolean
  defaultScrollPosition?: MessageScrollerDefaultScrollPosition
  scrollEdgeThreshold?: number
  /** Website only: a new turn isn't anchored to the top here. */
  scrollPreviousItemPeek?: number
  scrollMargin?: number
}) {
  const [state] = React.useState(() =>
    createScrollerState({
      autoScroll,
      defaultScrollPosition,
      scrollEdgeThreshold,
      scrollMargin,
    })
  )
  state.config.autoScroll = autoScroll
  state.config.scrollEdgeThreshold = scrollEdgeThreshold
  state.config.scrollMargin = scrollMargin
  return (
    <MessageScrollerContext value={state}>{children}</MessageScrollerContext>
  )
}

function MessageScroller({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="message-scroller"
      className={cn(
        "cn-message-scroller relative size-full min-h-0 flex-col overflow-hidden",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function MessageScrollerViewport({
  className,
  children,
  role = "region",
  "aria-label": ariaLabel = "Messages",
  preserveScrollOnPrepend: _preserveScrollOnPrepend,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Older messages load past the far end of an inverted list: always true here. */
  preserveScrollOnPrepend?: boolean
}) {
  const { isPending } = useScrollerState()
  const subscribe = React.useCallback(
    (listener: () => void) => isPending.subscribe(listener),
    [isPending]
  )
  const isWaiting = React.useSyncExternalStore(subscribe, isPending.get)
  return (
    <View
      data-slot="message-scroller-viewport"
      data-pending-scroll={isWaiting}
      role={role}
      aria-label={ariaLabel}
      className={cn(
        "cn-message-scroller-viewport relative size-full min-h-0 min-w-0",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
      <MessageScrollerFades />
    </View>
  )
}

const fadeColorVariants = cva("cn-message-scroller-fade-color")

function MessageScrollerFade({
  edge,
  color,
  distance,
  size,
}: {
  edge: "start" | "end"
  color: string
  distance: SharedValue<number>
  size: number
}) {
  const style = useAnimatedStyle(() => ({
    height: size,
    opacity: getFadeOpacity(distance.value, size),
  }))
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      data-edge={edge}
      className="cn-message-scroller-fade absolute"
      style={style}
    >
      <LinearGradient
        {...getEdgeFade({ color, edge })}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ flex: 1 }}
      />
    </Animated.View>
  )
}

/**
 * Both edges fade as the conversation scrolls under them, as on the website,
 * painted in the colour behind the list (a Card's, else the page's).
 */
function MessageScrollerFades() {
  const { edgeDistance } = useScrollerState()
  const { color: themeColor } = useResolveClassNames(fadeColorVariants())
  const color = pickFadeColor({ surface: useSurfaceColor(), theme: themeColor })
  // 64px, as on the website.
  const size = parseNumber(useCSSVariable("--density-32"), 32) * 2
  return (
    <>
      <MessageScrollerFade
        edge="start"
        color={color}
        distance={edgeDistance.start}
        size={size}
      />
      <MessageScrollerFade
        edge="end"
        color={color}
        distance={edgeDistance.end}
        size={size}
      />
    </>
  )
}

// Grows to the viewport with its end at the top, so a short conversation reads
// from the top down, as it does on the website.
const messageScrollerContentVariants = cva(
  "cn-message-scroller-content grow flex-col justify-end"
)

function renderItem({ item }: { item: MessageElement }) {
  return item
}

/** Shows the list where it is if no more rows come. */
function waitForRowsIn(state: ScrollerState) {
  clearTimeout(state.restoreTimer.current)
  state.restoreTimer.current = setTimeout(() => {
    state.restore.current = null
    state.isPending.set(false)
  }, RESTORE_MS)
}

/** Goes towards the remembered place; true once it's there. */
function restorePlaceIn(state: ScrollerState, place: ScrollPlace) {
  const list = state.listRef.current
  if (!list) return false
  // Something was said since: the distance from the end no longer holds.
  if (
    place.offset > 0 &&
    place.topId !== undefined &&
    place.lastId !== getLastMessageId(state.items)
  ) {
    return scrollToMessageIn(state, place.topId)
  }
  const furthest = Math.max(
    0,
    state.metrics.contentSize - state.metrics.viewportSize
  )
  list.scrollToOffset({
    offset: Math.min(place.offset, furthest),
    animated: false,
  })
  return place.offset <= furthest
}

function getItemKey(item: MessageElement, index: number) {
  return item.key ?? String(index)
}

function isMessageElement(child: React.ReactNode): child is MessageElement {
  return React.isValidElement(child)
}

function toMessageElements(children: React.ReactNode): MessageElement[] {
  return React.Children.toArray(renderTextChildren(children))
    .filter(isMessageElement)
    .flatMap((child) =>
      child.type === React.Fragment
        ? toMessageElements(child.props.children)
        : [child]
    )
}

function MessageScrollerContent({
  className,
  children,
  role = "log",
  "aria-relevant": _ariaRelevant,
  spacerClassName: _spacerClassName,
  scrollKey,
  onScroll,
  onScrollBeginDrag,
  onContentSizeChange,
  onLayout,
  onEndReached,
  ...props
}: Omit<
  React.ComponentProps<typeof FlatList<MessageElement>>,
  "children" | "data" | "renderItem" | "inverted" | "keyExtractor"
> & {
  children?: React.ReactNode
  "aria-relevant"?: string
  /** Website only: nothing here needs a spacer under the last message. */
  spacerClassName?: string
  /**
   * The conversation's id, when one list shows several: each one opens again
   * where it was left.
   */
  scrollKey?: string
}) {
  const state = useScrollerState()
  const subscribeToHistory = React.useCallback(
    (listener: () => void) => state.history.subscribe(listener),
    [state]
  )
  const history = React.useSyncExternalStore(
    subscribeToHistory,
    state.history.get
  )
  const items = React.useMemo(() => toMessageElements(children), [children])
  const data = React.useMemo(() => [...items].reverse(), [items])
  state.items = items

  const updateEdges = () => {
    const { offset, contentSize, viewportSize } = state.metrics
    state.edgeDistance.start.set(
      Math.max(0, contentSize - viewportSize - offset)
    )
    state.edgeDistance.end.set(Math.max(0, offset))
    state.scrollable.set(
      getScrollableEdges({
        ...state.metrics,
        threshold: state.config.scrollEdgeThreshold,
      })
    )
  }

  // FlatList throws if this changes between renders.
  const onViewableItemsChanged = React.useRef<OnViewableItemsChanged>(
    ({ viewableItems }) => {
      const visible = new Set<string>()
      for (const { item } of viewableItems) {
        if (item.props.messageId !== undefined) {
          visible.add(item.props.messageId)
        }
      }
      state.visibility.set(
        getVisibility(
          state.items.map((item) => item.props),
          visible
        )
      )
    }
  ).current

  const { autoScroll, scrollEdgeThreshold } = state.config
  const visiblePosition = React.useMemo(
    () => ({
      minIndexForVisible: 0,
      autoscrollToTopThreshold:
        autoScroll === false ? undefined : scrollEdgeThreshold,
    }),
    [autoScroll, scrollEdgeThreshold]
  )

  const settleAtStart = () => {
    if (state.startSettle.current === null) return
    if (state.startSettle.current !== items.length) {
      state.startSettle.current = null
      return
    }
    // After the frame, so it goes to the size the list just laid out.
    requestAnimationFrame(() => scrollToStartIn(state))
  }

  // What the person sends comes into view, wherever they had scrolled to.
  const lastAnchor = items.findLast((item) => item.props.scrollAnchor)?.props
    .messageId
  const seenAnchor = React.useRef(lastAnchor)
  React.useLayoutEffect(() => {
    const previous = seenAnchor.current
    seenAnchor.current = lastAnchor
    if (
      lastAnchor === undefined ||
      previous === undefined ||
      previous === lastAnchor ||
      autoScroll === false ||
      state.isPending.get()
    )
      return
    // Another conversation's, or the one left after a message was removed.
    const ids = state.items.map((item) => item.props.messageId)
    const place = ids.indexOf(previous)
    if (place === -1 || ids.indexOf(lastAnchor) < place) return
    state.startSettle.current = null
    state.hold.current = null
    state.stickUntil.current = Date.now() + STICK_MS
    stickToEndIn(state, true)
  }, [state, lastAnchor, autoScroll])

  // Another conversation is another list: it waits, unseen, for its place.
  React.useLayoutEffect(() => {
    if (scrollKey === undefined) return
    const place = scrollPlaces.get(scrollKey) ?? null
    state.restore.current = place
    state.startSettle.current = null
    state.hold.current = null
    state.metrics.offset = 0
    state.metrics.contentSize = 0
    state.isPending.set(
      place ? place.offset > 0 : state.config.defaultScrollPosition !== "end"
    )
    if (!place) return
    waitForRowsIn(state)
    return () => clearTimeout(state.restoreTimer.current)
  }, [state, scrollKey])

  const applyDefaultPosition = () => {
    const place = state.restore.current
    if (place && items.length > 0) {
      waitForRowsIn(state)
      // After the frame: until then the list goes no further than the size it
      // had before these rows.
      requestAnimationFrame(() => {
        if (state.restore.current !== place) return
        if (!restorePlaceIn(state, place)) return
        clearTimeout(state.restoreTimer.current)
        state.restore.current = null
        requestAnimationFrame(() => state.isPending.set(false))
      })
      return
    }
    if (!state.isPending.get()) return
    const list = state.listRef.current
    if (!list || items.length === 0) return
    state.isPending.set(false)
    if (state.config.defaultScrollPosition === "start") {
      scrollToStartIn(state)
      return
    }
    const anchor = [...items].reverse().find((item) => item.props.scrollAnchor)
      ?.props.messageId
    if (anchor !== undefined) scrollToMessageIn(state, anchor)
  }

  return (
    <FlatList
      key={scrollKey}
      ref={(list) => {
        state.listRef.current = list
      }}
      data-slot="message-scroller-content"
      role={role}
      accessibilityLiveRegion="polite"
      inverted
      data={data}
      renderItem={renderItem}
      keyExtractor={getItemKey}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      nestedScrollEnabled
      viewabilityConfig={VIEWABILITY_CONFIG}
      onViewableItemsChanged={onViewableItemsChanged}
      maintainVisibleContentPosition={visiblePosition}
      onScroll={(event) => {
        state.metrics.offset = event.nativeEvent.contentOffset.y
        updateEdges()
        if (scrollKey !== undefined && !state.isPending.get()) {
          const isAtEnd = !state.scrollable.get().end
          rememberPlace(scrollKey, {
            offset: isAtEnd ? 0 : state.metrics.offset,
            lastId: getLastMessageId(items),
            topId: state.visibility.get().visibleMessageIds[0],
          })
        }
        onScroll?.(event)
      }}
      onScrollBeginDrag={(event) => {
        state.startSettle.current = null
        state.restore.current = null
        state.hold.current = null
        state.stickUntil.current = 0
        onScrollBeginDrag?.(event)
      }}
      onContentSizeChange={(width, height) => {
        state.metrics.contentSize = height
        updateEdges()
        keepHeldPlace(state, height)
        stickToEndIn(state)
        settleAtStart()
        applyDefaultPosition()
        onContentSizeChange?.(width, height)
      }}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout
        // The keyboard takes room from the end. Keeping the rows on screen
        // where they are would leave the last one under it, and the list
        // would stop following the conversation.
        const isAtEnd =
          state.metrics.offset <= scrollEdgeThreshold ||
          Date.now() < state.stickUntil.current
        if (
          autoScroll !== false &&
          height < state.metrics.viewportSize &&
          isAtEnd &&
          !state.isPending.get()
        ) {
          state.stickUntil.current = Date.now() + STICK_MS
        }
        state.metrics.viewportSize = height
        stickToEndIn(state)
        updateEdges()
        onLayout?.(event)
      }}
      // The far end of the inverted list is the start of the conversation.
      ListFooterComponent={
        history ? <MessageScrollerHistoryRow {...history} /> : undefined
      }
      onEndReachedThreshold={1}
      onEndReached={(info) => {
        onEndReached?.(info)
        if (!history?.autoLoad) return
        const isReady = shouldLoadEarlier({
          isNear: true,
          hasMore: history.hasMore,
          loading: history.loading,
          isPositioning: state.isPending.get(),
        })
        if (isReady) history.onLoad?.()
      }}
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        // Not laid out yet: get close, and the list measures it on the way.
        state.listRef.current?.scrollToOffset({
          offset: index * averageItemLength,
          animated: false,
        })
      }}
      contentContainerClassName={cn(
        messageScrollerContentVariants(),
        className
      )}
      {...props}
    />
  )
}

/**
 * Loads older messages: a button, and on its own as the reader nears the
 * start. Place it before `MessageScrollerContent`, as on the website; the
 * list draws it above the first message.
 */
function MessageScrollerHistory({
  hasMore = true,
  loading = false,
  autoLoad = true,
  onLoad,
  className,
  children,
}: {
  hasMore?: boolean
  loading?: boolean
  autoLoad?: boolean
  onLoad?: () => void
  className?: string
  children?: React.ReactNode
}) {
  const { history } = useScrollerState()
  React.useEffect(() => {
    history.set({ hasMore, loading, autoLoad, onLoad, className, children })
  }, [history, hasMore, loading, autoLoad, onLoad, className, children])
  React.useEffect(() => () => history.set(null), [history])
  return null
}

function MessageScrollerHistoryRow({
  hasMore,
  loading,
  onLoad,
  className,
  children,
}: MessageScrollerHistoryConfig) {
  const state = loading ? "loading" : hasMore ? "idle" : "end"
  if (state === "end" && children === undefined) return null
  return (
    <View
      data-slot="message-scroller-history"
      data-state={state}
      className={cn(
        "cn-message-scroller-history items-center justify-center",
        className
      )}
    >
      {state === "end" ? (
        renderTextChildren(children)
      ) : (
        <TextStyle className="cn-message-scroller-history-text">
          <Button
            variant="ghost"
            size="sm"
            loading={loading}
            className="cn-message-scroller-history-button"
            accessibilityLabel={
              loading ? "Loading earlier messages" : "Load earlier messages"
            }
            accessibilityLiveRegion="polite"
            onPress={() => onLoad?.()}
          >
            <ArrowUpIcon aria-hidden />
            <Text>Load earlier messages</Text>
          </Button>
        </TextStyle>
      )}
    </View>
  )
}

function MessageScrollerItem({
  className,
  children,
  messageId,
  scrollAnchor = false,
  ...props
}: React.ComponentProps<typeof View> & {
  messageId?: string
  scrollAnchor?: boolean
}) {
  return (
    <View
      data-slot="message-scroller-item"
      data-message-id={messageId}
      data-scroll-anchor={scrollAnchor}
      className={cn("cn-message-scroller-item min-w-0 shrink-0", className)}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

const messageScrollerButtonWashVariants = cva("cn-message-scroller-button-wash")

function MessageScrollerButton({
  direction = "end",
  behavior = "smooth",
  className,
  children,
  render,
  variant = "secondary",
  size = "icon",
  unreadCount = 0,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "render" | "asChild"> &
  Pick<RenderProps, "render"> & {
    direction?: "start" | "end"
    behavior?: ScrollBehavior
    /** New messages below, shown on the end button as a count. */
    unreadCount?: number
  }) {
  const count = direction === "end" ? Math.max(0, Math.floor(unreadCount)) : 0
  const scroller = useMessageScroller()
  const scrollable = useMessageScrollerScrollable()
  const isActive = direction === "start" ? scrollable.start : scrollable.end
  const motion = useMotion("popup")
  const inactiveScale = parseNumber(useCSSVariable("--motion-popup-scale"), 1)
  const travel = direction === "start" ? -1 : 1

  const progress = useSharedValue(isActive ? 1 : 0)
  React.useEffect(() => {
    progress.value = withTiming(isActive ? 1 : 0, {
      duration: isActive ? motion.enterMs : motion.exitMs,
      easing: isActive ? motion.enterEasing : motion.exitEasing,
      // Reduce Motion keeps the fade below, and Reanimated would jump it to the end.
      reduceMotion: ReduceMotion.Never,
    })
  }, [isActive, motion, progress])
  const reducedMotion = motion.isReduced
  const style = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: progress.value }
    return {
      opacity: progress.value,
      transform: [
        { translateY: (1 - progress.value) * travel * 24 },
        { scale: inactiveScale + (1 - inactiveScale) * progress.value },
      ],
    }
  })

  const shared = {
    "data-slot": "message-scroller-button",
    "data-direction": direction,
    "data-variant": variant,
    "data-size": size,
    "data-active": isActive,
    "data-unread": count > 0,
    accessibilityLabel: getUnreadLabel(direction, count),
    className: cn("cn-message-scroller-button", className),
    washClassName: messageScrollerButtonWashVariants(),
    disabled: !isActive,
    onPress: (event: Parameters<NonNullable<typeof onPress>>[0]) => {
      onPress?.(event)
      if (direction === "start") scroller.scrollToStart({ behavior })
      else scroller.scrollToEnd({ behavior })
    },
    ...props,
  }
  const content =
    children ??
    (direction === "end" ? (
      <ArrowDownIcon aria-hidden />
    ) : (
      <ArrowUpIcon aria-hidden />
    ))

  return (
    <Animated.View
      data-direction={direction}
      pointerEvents={isActive ? "box-none" : "none"}
      aria-hidden={!isActive}
      className="absolute inset-x-0 items-center data-[direction=end]:bottom-(--density-8) data-[direction=start]:top-(--density-8)"
      style={style}
    >
      <View className="relative">
        {renderSlot({ render }, shared, content) ?? (
          <Button variant={variant} size={size} {...shared}>
            {content}
          </Button>
        )}
        {count > 0 && (
          <Badge
            aria-hidden
            data-slot="message-scroller-button-count"
            className="cn-message-scroller-button-count absolute"
            pointerEvents="none"
          >
            <TextStyle className="cn-message-scroller-button-count-text">
              <Text>{formatUnreadCount(count)}</Text>
            </TextStyle>
          </Badge>
        )}
      </View>
    </Animated.View>
  )
}

export {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerHistory,
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerUnread,
  useMessageScrollerVisibility,
}
