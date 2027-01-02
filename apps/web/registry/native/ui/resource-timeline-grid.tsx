// The Resource Timeline's grid: a vertical scroller for rows, and inside it
// a horizontal one for time. The names sit beside the inner scroller, so
// both scroll natively and nothing is pinned by hand but the header, which
// follows on the UI thread. Only rows and hours near the view are mounted,
// and heights come from the lanes, so nothing here is measured but the frame.
import * as React from "react"
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  View,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  type ResourceTimelineColumn,
  type ResourceTimelineController,
} from "@/registry/fabricator/shared/hooks/use-resource-timeline"
import {
  RESOURCE_TIMELINE_LABELS,
  type ResourceTimelineLabels,
} from "@/registry/fabricator/shared/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarSettings,
  getEventTimes,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  getRowOffsets,
  getVisibleRows,
  nudgeTimelineEvent,
  type ResourceTimelineRow,
  type TimelineResource,
  type TimelineRowLayout,
  UNASSIGNED_KEY,
} from "@/registry/fabricator/shared/lib/resource-timeline-model"
import {
  type AxisStretch,
  getAxisOffset,
  getAxisSpan,
  getAxisTime,
  getHeaderGroups,
  getNonWorkingSpans,
  getOpeningOffset,
  type TimelineAxis,
} from "@/registry/fabricator/shared/lib/timeline-axis-model"
import {
  applyEventAction,
  type EventAction,
  getActionCommand,
  getEventActions,
  getEventCommandViews,
  isEventActionName,
} from "@/registry/native/lib/event-calendar-native-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useReleasedCallbacks } from "@/registry/native/lib/released-callbacks"
import {
  dropGrabbed,
  type EventPanelAnchor,
} from "@/registry/native/ui/event-calendar-context"
import {
  type PreviewHandle,
  ResourceTimelineDragPreview,
  type TimelineGeometry,
  useTimelineDrag,
} from "@/registry/native/ui/resource-timeline-drag"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
  StickyLabel,
  type TimelineBarFormat,
} from "@/registry/native/ui/resource-timeline-event"
import {
  getBarBox,
  TimelineLane,
  TimelineNames,
  type TimelineRowShared,
  type TimelineRowState,
} from "@/registry/native/ui/resource-timeline-row"
import { Text } from "@/registry/native/ui/text"

/** What a slot of the time header shows. */
type ResourceTimelineTickProps = {
  start: Date
  unit: "hour" | "day"
  isToday: boolean
  /** The text it would show: "9 AM" or "24". */
  text: string
  /** "Thu", in day slots. */
  weekday?: string
}

type ResourceTimelineGridProps<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  variant: "card" | "flat"
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
  /** Replaces what a slot of the time header shows. */
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
  onAnchor: (anchor: EventPanelAnchor | null) => void
}

const FIRST_COLUMN = 176
const OTHER_COLUMN = 88
/** How much of a phone's width the names may take. */
const COMPACT_SHARE = 0.38
/** Scrolling renders once per this many points, not per frame. */
const SCROLL_STEP = 160
/** The narrowest an hour's label fits without touching the next. */
const LABEL_WIDTH = 56
/** The narrowest day with room for "Thu 24". */
const WEEKDAY_WIDTH = 64
/** A pinch redraws the bars once per this much of a change. */
const PINCH_STEP = 0.04
const NO_KEYS: readonly string[] = []

const getMinute = () => Math.floor(Date.now() / 60_000) * 60_000

/** The current minute, for the now line and what is past. */
function useNow() {
  const [now, setNow] = React.useState(getMinute)
  React.useEffect(() => {
    // A timer stops while the app sleeps and fires on return.
    const timer = setTimeout(
      () => setNow(getMinute()),
      60_000 - (Date.now() % 60_000)
    )
    return () => clearTimeout(timer)
  }, [now])
  return now
}

const SIZE_VARIABLES = [
  "--density-28",
  "--density-8",
  "--density-32",
  "--density-40",
  "--density-48",
  "--density-16",
  "--density-12",
]

/** A slot, a lane and a row's room, in points at the density around it. */
function useTimelineSizes({ unit, view }: TimelineAxis) {
  const [lane, padding, group, monthDay, weekHour, indent, inset] =
    useCSSVariable(SIZE_VARIABLES).map((value) => parseNumber(value, 0))
  const sizes = {
    lane: lane || 28,
    padding: padding || 8,
    group: group || 32,
    indent: indent || 16,
    inset: inset || 12,
  }
  const slot =
    view === "day"
      ? sizes.group * 2
      : view === "month"
        ? monthDay || 40
        : (weekHour || 48) * (unit === "day" ? 2 : 1)
  return { ...sizes, slot }
}

// --- What each event can do --------------------------------------------------

/** The rows beside its own, for a screen reader that can't drag it there. */
function getRowActions(
  labels: ResourceTimelineLabels,
  resourceLabel: string
): EventAction[] {
  return [
    {
      name: "previous-resource",
      label: labels.previousResource(resourceLabel),
    },
    { name: "next-resource", label: labels.nextResource(resourceLabel) },
  ]
}

function getRowState<TData, TResource>(
  timeline: ResourceTimelineController<TData, TResource>,
  row: ResourceTimelineRow<TResource>,
  layout: TimelineRowLayout<TData>
): TimelineRowState {
  const { labels, pendingIds, resourceLabel, timeZone } = timeline
  const isOpen = row.resource?.editable !== false
  return new Map(
    layout.items.map(({ event }) => {
      const details = {
        event,
        resourceId: row.kind === "resource" ? row.key : null,
        source: "pointer",
        surface: "grid",
      } as const
      const isIdle = !pendingIds.has(event.id)
      const canMove =
        isOpen && isIdle && timeline.canRunCommand("move", details)
      const canResize =
        isOpen && isIdle && timeline.canRunCommand("resize", details)
      return [
        event.id,
        {
          canMove,
          canResize,
          isSelected: timeline.isEventSelected(event),
          actions: [
            ...getEventActions({
              isAllDay: getEventTimes(event, timeZone).allDay,
              canMove,
              canResize,
              commands: isIdle ? getEventCommandViews(timeline, event) : [],
              labels,
            }),
            ...(canMove ? getRowActions(labels, resourceLabel) : []),
          ],
        },
      ]
    })
  )
}

/**
 * What the events of a row can do, asked once per controller, so scrolling
 * asks nothing. A row that answers the same keeps its object and isn't drawn
 * again.
 */
function useRowStates<TData, TResource>(
  timeline: ResourceTimelineController<TData, TResource>
) {
  const [kept] = React.useState(
    () => new Map<string, { text: string; state: TimelineRowState }>()
  )
  return React.useMemo(() => {
    const asked = new Map<string, TimelineRowState>()
    return (
      row: ResourceTimelineRow<TResource>,
      layout: TimelineRowLayout<TData>
    ) => {
      const known = asked.get(row.key)
      if (known) return known
      const next = getRowState(timeline, row, layout)
      const text = JSON.stringify([...next])
      const before = kept.get(row.key)
      const state = before?.text === text ? before.state : next
      kept.set(row.key, { text, state })
      asked.set(row.key, state)
      return state
    }
  }, [kept, timeline])
}

// --- Header ------------------------------------------------------------------

const TimelineAxisHeader = React.memo(function TimelineAxisHeader({
  axis,
  settings,
  slot,
  from,
  to,
  now,
  scrollX,
  renderTimeLabel,
}: {
  axis: TimelineAxis
  settings: EventCalendarSettings
  slot: number
  from: number
  to: number
  now: number
  scrollX: SharedValue<number>
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
}) {
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const groups = getHeaderGroups(axis, settings.showWeekNumbers, labels.week)
  const every =
    axis.unit === "hour" ? Math.max(1, Math.ceil(LABEL_WIDTH / slot)) : 1
  const isShown = (item: { offset: number; size: number }) =>
    item.offset + item.size >= from && item.offset <= to
  return (
    <>
      {groups.length > 0 ? (
        <View className="cn-resource-timeline-group-tier relative">
          {groups.map((group) =>
            isShown(group) ? (
              <View
                key={group.key}
                data-slot="resource-timeline-group"
                data-first={group.offset === 0}
                className="cn-resource-timeline-group absolute inset-y-0 flex-row items-center overflow-hidden"
                style={{ left: group.offset * slot, width: group.size * slot }}
              >
                <StickyLabel
                  scrollX={scrollX}
                  left={group.offset * slot}
                  width={group.size * slot}
                  className="cn-resource-timeline-group-label"
                >
                  <Text
                    numberOfLines={1}
                    className="cn-resource-timeline-group-text"
                  >
                    {group.label}
                  </Text>
                </StickyLabel>
              </View>
            ) : null
          )}
        </View>
      ) : null}
      <View className="cn-resource-timeline-tick-tier relative">
        {axis.ticks.map((tick, index) => {
          if (index % every !== 0 || !isShown(tick)) return null
          const isToday =
            axis.unit === "day" &&
            tick.start <= now &&
            now < (axis.ticks[index + 1]?.start ?? axis.end)
          return (
            <View
              key={tick.key}
              data-slot="resource-timeline-tick"
              data-unit={axis.unit}
              className="cn-resource-timeline-tick absolute inset-y-0 flex-row items-center"
              style={{
                left: tick.offset * slot,
                // An hour's label may run into the hours it stands for.
                width: tick.size * slot * every,
              }}
            >
              {renderTimeLabel ? (
                renderTimeLabel({
                  start: new Date(tick.start),
                  unit: axis.unit,
                  isToday,
                  text: tick.label,
                  weekday: tick.weekday?.short,
                })
              ) : (
                <>
                  {tick.weekday ? (
                    <Text
                      data-today={isToday}
                      className="cn-resource-timeline-tick-weekday"
                    >
                      {slot < WEEKDAY_WIDTH
                        ? tick.weekday.narrow
                        : tick.weekday.short}
                    </Text>
                  ) : null}
                  <Text
                    data-unit={axis.unit}
                    data-weekend={tick.isWeekend}
                    data-today={isToday}
                    numberOfLines={1}
                    className="cn-resource-timeline-tick-text"
                  >
                    {tick.label}
                  </Text>
                </>
              )}
            </View>
          )
        })}
      </View>
    </>
  )
})

// --- Grid --------------------------------------------------------------------

function ResourceTimelineGrid<TData, TResource>({
  timeline,
  variant,
  renderEvent,
  renderTimeLabel,
  onAnchor,
}: ResourceTimelineGridProps<TData, TResource>) {
  const {
    axis,
    businessHours,
    calendars,
    getColor,
    getEventKey,
    grabbed,
    isCompact,
    labels,
    layouts,
    locale,
    pendingIds,
    resources,
    rows,
    settings,
    setZoom,
    timeZone,
    zoom,
  } = timeline
  const feedback = useFeedback()
  const now = useNow()
  const sizes = useTimelineSizes(axis)
  const surfaceValue = useCSSVariable(
    variant === "card" ? "--card" : "--background"
  )
  const surface = typeof surfaceValue === "string" ? surfaceValue : undefined
  const verticalRef = useAnimatedRef<Animated.ScrollView>()
  const horizontalRef = useAnimatedRef<Animated.ScrollView>()
  const previewRef = React.useRef<PreviewHandle<TData>>(null)
  const scrollX = useSharedValue(0)
  const scrollY = useSharedValue(0)

  // --- Frame ----------------------------------------------------------------

  const [frame, setFrame] = React.useState({ width: 0, height: 0 })
  const isReady = frame.width > 0
  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout
    setFrame((current) =>
      current.width === width && current.height === height
        ? current
        : { width, height }
    )
  }

  const columns = React.useMemo<ResourceTimelineColumn<TResource>[]>(() => {
    const all = timeline.columns ?? [
      {
        id: "title",
        header: timeline.resourceLabel,
        value: (resource: TimelineResource<TResource>) => resource.title,
      },
    ]
    return isCompact ? all.slice(0, 1) : all
  }, [isCompact, timeline.columns, timeline.resourceLabel])
  // On a phone the names leave most of the width to the time.
  const widths = React.useMemo(
    () =>
      columns.map((column, index) => {
        const width =
          column.width ?? (index === 0 ? FIRST_COLUMN : OTHER_COLUMN)
        return isCompact && frame.width > 0
          ? Math.min(width, Math.round(frame.width * COMPACT_SHARE))
          : width
      }),
    [columns, frame.width, isCompact]
  )
  const area = widths.reduce((total, width) => total + width, 0)
  const viewWidth = Math.max(0, frame.width - area)
  // The time is never narrower than the frame.
  const slot = Math.max(sizes.slot * zoom, viewWidth / axis.size)
  const { group, lane, padding } = sizes
  const offsets = React.useMemo(
    () => getRowOffsets(layouts, { group, lane, padding }),
    [group, lane, layouts, padding]
  )
  const canvas = axis.size * slot
  const height = Math.max(offsets[rows.length] ?? 0, frame.height)

  // --- What is in view ------------------------------------------------------

  // Time is drawn in steps of half a screen, one ahead on each side; rows
  // reach most of a screen past the view, so a fling lands on drawn ones.
  const timeStep = Math.max(SCROLL_STEP, Math.round(viewWidth / 2))
  const [steps, setSteps] = React.useState({ top: 0, left: 0 })
  const setLeft = React.useCallback(
    (left: number) => setSteps((current) => ({ ...current, left })),
    []
  )
  const setTop = React.useCallback(
    (top: number) => setSteps((current) => ({ ...current, top })),
    []
  )
  const { reachLeft, reachTop } = useReleasedCallbacks({
    reachLeft: setLeft,
    reachTop: setTop,
  })
  const onScrollX = useAnimatedScrollHandler(({ contentOffset }) => {
    const before = Math.floor(scrollX.get() / timeStep)
    const next = Math.max(0, Math.floor(contentOffset.x / timeStep))
    scrollX.set(contentOffset.x)
    if (before !== next) runOnJS(reachLeft)(next)
  })
  const onScrollY = useAnimatedScrollHandler(({ contentOffset }) => {
    const before = Math.floor(scrollY.get() / SCROLL_STEP)
    const next = Math.max(0, Math.floor(contentOffset.y / SCROLL_STEP))
    scrollY.set(contentOffset.y)
    if (before !== next) runOnJS(reachTop)(next)
  })
  const left = steps.left * timeStep
  const from = (left - timeStep) / slot
  const to = (left + timeStep * 2 + viewWidth) / slot
  const shown = getVisibleRows(
    offsets,
    steps.top * SCROLL_STEP,
    frame.height + SCROLL_STEP,
    Math.max(SCROLL_STEP, frame.height * 0.75)
  )
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -scrollX.get() }],
  }))

  const pendingX = React.useRef<number>(undefined)
  const laidWidth = React.useRef(0)
  const handleContentSize = (width: number) => {
    laidWidth.current = width
    const x = pendingX.current
    if (x === undefined) return
    pendingX.current = undefined
    horizontalRef.current?.scrollTo({ x, animated: false })
  }
  const scrollTo = React.useCallback(
    (x: number) => {
      const next = Math.max(0, Math.min(canvas - viewWidth, x))
      horizontalRef.current?.scrollTo({ x: next, animated: false })
      // Android drops a scroll past what it has laid out, so it goes again
      // once a wider canvas is.
      pendingX.current =
        Math.abs(laidWidth.current - canvas) > 1 ? next : undefined
      // The rows and the header are there before the scroll reports itself.
      scrollX.set(next)
      setLeft(Math.floor(next / timeStep))
    },
    [canvas, horizontalRef, scrollX, setLeft, timeStep, viewWidth]
  )

  // Opening a period scrolls to now or to the working day. A new slot width
  // keeps the time that was there: under the fingers for a pinch, at the
  // edge for a resize.
  const zoomAnchor = React.useRef<{ time: number; x: number }>(undefined)
  const place = React.useRef({ axis, slot })
  const opened = React.useRef("")
  const { nowRequest } = timeline
  React.useLayoutEffect(() => {
    if (!isReady) return
    const key = `${axis.view}/${axis.start}/${nowRequest}`
    const before = place.current
    place.current = { axis, slot }
    if (opened.current !== key) {
      opened.current = key
      const { offset, isNow } = getOpeningOffset(
        axis,
        businessHours || undefined,
        nowRequest > 0
      )
      scrollTo(offset * slot - (isNow ? viewWidth * 0.3 : 0))
      return
    }
    if (before.axis === axis && before.slot === slot) return
    const anchor = zoomAnchor.current ?? {
      time: getAxisTime(before.axis, scrollX.get() / before.slot),
      x: 0,
    }
    zoomAnchor.current = undefined
    scrollTo(getAxisOffset(axis, anchor.time) * slot - anchor.x)
  }, [
    axis,
    businessHours,
    isReady,
    nowRequest,
    scrollTo,
    scrollX,
    slot,
    viewWidth,
  ])

  // --- Pinch ----------------------------------------------------------------

  const [isPinching, setPinching] = React.useState(false)
  const pinch = React.useRef({ zoom: 1, time: 0 })
  const { startPinch, movePinch, endPinch } = useReleasedCallbacks({
    startPinch: (x: number) => {
      // From what shows: a zoom under the frame's own width has no effect.
      pinch.current = {
        zoom: slot / sizes.slot,
        time: getAxisTime(axis, (scrollX.get() + x) / slot),
      }
      setPinching(true)
    },
    movePinch: (scale: number, x: number) => {
      zoomAnchor.current = { time: pinch.current.time, x }
      setZoom(pinch.current.zoom * scale)
    },
    endPinch: () => setPinching(false),
  })
  const lastScale = useSharedValue(1)
  const vertical = Gesture.Native()
  const horizontal = Gesture.Native()
  const pinchGesture = Gesture.Pinch()
    .simultaneousWithExternalGesture(vertical, horizontal)
    .onStart((event) => {
      lastScale.set(1)
      runOnJS(startPinch)(event.focalX - area)
    })
    .onUpdate((event) => {
      if (Math.abs(event.scale / lastScale.get() - 1) < PINCH_STEP) return
      lastScale.set(event.scale)
      runOnJS(movePinch)(event.scale, event.focalX - area)
    })
    .onFinalize(() => {
      runOnJS(endPinch)()
    })

  // --- Dragging -------------------------------------------------------------

  const geometry: TimelineGeometry = {
    slot,
    lane,
    padding,
    offsets,
    width: canvas,
    height,
    viewWidth,
    viewHeight: frame.height,
  }
  const [liftedId, setLiftedId] = React.useState<string>()
  const drag = useTimelineDrag({
    timeline,
    geometry,
    previewRef,
    verticalRef,
    horizontalRef,
    scrollX,
    scrollY,
    onLift: setLiftedId,
    onAnchor,
  })
  const handleTap = ({ nativeEvent }: GestureResponderEvent) =>
    drag.tapAt(nativeEvent.locationX, nativeEvent.locationY, {
      x: nativeEvent.pageX,
      y: nativeEvent.pageY,
      width: 1,
      height: 1,
    })

  // --- Rows -----------------------------------------------------------------

  // Every handler reads the latest controller, so none of them changes.
  const latest = React.useRef({ timeline, onAnchor, feedback })
  React.useLayoutEffect(() => {
    latest.current = { timeline, onAnchor, feedback }
  })
  const [handlers] = React.useState(() => ({
    onToggle: (key: string) => latest.current.timeline.toggleRow(key),
    onOpen: (event: CalendarEvent<TData>, anchor: EventPanelAnchor) => {
      const { timeline, onAnchor, feedback } = latest.current
      // A tap on what's in the hand puts it down where it shows.
      if (timeline.grabbed?.event.id === event.id) {
        feedback("drop")
        dropGrabbed(timeline)
        return
      }
      onAnchor(anchor)
      timeline.runCommand("open", {
        event,
        source: "pointer",
        surface: "grid",
      })
    },
    onAction: (
      name: string,
      event: CalendarEvent<TData>,
      resourceId: string | null
    ) => {
      const { timeline, feedback } = latest.current
      const { axis, rows, settings, timeZone } = timeline
      const { slotMinutes } = settings
      const details = { event, resourceId, source: "menu" } as const
      const command = getActionCommand(name)
      if (command !== undefined) {
        timeline.runCommand(command, { ...details, surface: "event-menu" })
        return
      }
      if (name === "previous-resource" || name === "next-resource") {
        const moved = nudgeTimelineEvent(
          { event, resourceId },
          name === "next-resource" ? "ArrowDown" : "ArrowUp",
          {},
          { rows, axis, snapMinutes: slotMinutes }
        )
        if (moved && moved.event !== event) save(moved.event, "move")
        return
      }
      if (!isEventActionName(name)) return
      const result = applyEventAction(name, event, { slotMinutes, timeZone })
      save(result.event, result.reason)

      function save(next: CalendarEvent<TData>, reason: "move" | "resize") {
        const conflict = timeline.getConflict(next, event)
        if (conflict) {
          timeline.refuse(conflict)
          return
        }
        feedback("drop")
        timeline.runCommand(reason, { ...details, next, surface: "grid" })
      }
    },
  }))

  const { hourCycle } = settings
  const format = React.useMemo<TimelineBarFormat>(
    () => ({ locale, timeZone, hourCycle, allDayText: labels.allDay }),
    [hourCycle, labels, locale, timeZone]
  )
  const isColored = resources.some((resource) => resource.color !== undefined)
  // Groups sit a level above their rows; nested resources share one.
  const hasToggles = rows.some(
    (row) => row.kind === "resource" && row.hasChildren
  )
  const getState = useRowStates(timeline)
  const shared = React.useMemo<TimelineRowShared<TData, TResource>>(
    () => ({
      format,
      now,
      pendingIds,
      slot,
      lane,
      padding,
      scrollX,
      surface,
      getColor,
      getCalendarName: (event) =>
        calendars.find((source) => source.id === event.calendarId)?.name,
      getEventKey,
      onAction: handlers.onAction,
      onOpen: handlers.onOpen,
      renderEvent,
    }),
    [
      calendars,
      format,
      getColor,
      getEventKey,
      handlers,
      lane,
      now,
      padding,
      pendingIds,
      renderEvent,
      scrollX,
      slot,
      surface,
    ]
  )

  // One wash for all rows, unless a resource keeps hours of its own.
  const washes = React.useMemo(() => {
    const spans = businessHours ? getNonWorkingSpans(axis, businessHours) : []
    if (!resources.some((resource) => resource.businessHours !== undefined)) {
      return { all: spans, byRow: undefined }
    }
    const byRow = new Map<string, AxisStretch[]>()
    for (const resource of resources) {
      byRow.set(
        resource.id,
        resource.businessHours
          ? getNonWorkingSpans(axis, resource.businessHours)
          : resource.businessHours === false
            ? []
            : spans
      )
    }
    return { all: [], byRow }
  }, [axis, businessHours, resources])

  const visible: number[] = []
  if (isReady) {
    for (
      let index = Math.max(0, shown.first);
      index <= shown.last && index < rows.length;
      index += 1
    ) {
      visible.push(index)
    }
  }
  const { panel } = timeline
  const heldId = liftedId ?? grabbed?.event.id

  // A new event's draft, and what's in the hand where it would go.
  const drawDraft = (event: CalendarEvent<TData>, key: string) => {
    const index = rows.findIndex((row) => row.key === key)
    const times = getEventTimes(event, timeZone)
    const span = getAxisSpan(axis, +times.start, +times.end)
    if (index === -1 || !span) return null
    const box = getBarBox({ ...span, lane: 0 }, { slot, lane })
    return (
      <ResourceTimelineEvent
        key={key}
        event={event}
        color={getColor(event, rows[index]?.resource)}
        surface={surface}
        format={format}
        {...box}
        top={(offsets[index] ?? 0) + padding / 2}
        isDraft
        isBlocked={
          grabbed !== undefined &&
          (grabbed.kind === "place" || grabbed.preview !== grabbed.event) &&
          timeline.getConflict(
            event,
            grabbed.kind === "place" ? undefined : grabbed.event
          ) !== undefined
        }
        className="pointer-events-none"
      />
    )
  }
  const draft = panel?.kind === "create" ? panel.event : undefined
  const draftKeys = draft
    ? draft.resourceIds?.length
      ? draft.resourceIds
      : [UNASSIGNED_KEY]
    : NO_KEYS
  const isNowShown = now >= axis.start && now < axis.end
  const starts = new Set(axis.groups.map((item) => item.offset))

  return (
    <View
      data-slot="resource-timeline-grid"
      className="cn-resource-timeline-grid min-h-0 flex-1 overflow-hidden"
    >
      <View
        data-slot="resource-timeline-axis"
        className="cn-resource-timeline-axis flex-row"
      >
        <View
          className="cn-resource-timeline-corner shrink-0 flex-row items-end"
          style={{ width: area }}
        >
          {columns.map((column, index) => (
            <View
              key={column.id}
              data-slot="resource-timeline-column"
              className="cn-resource-timeline-column min-w-0 flex-row items-center"
              style={{ width: widths[index] }}
            >
              <Text
                numberOfLines={1}
                className="cn-resource-timeline-column-text min-w-0 shrink"
              >
                {column.header}
              </Text>
            </View>
          ))}
        </View>
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="min-w-0 flex-1 overflow-hidden"
        >
          <Animated.View style={[{ width: canvas }, headerStyle]}>
            <TimelineAxisHeader
              axis={axis}
              settings={settings}
              slot={slot}
              from={from}
              to={to}
              now={now}
              scrollX={scrollX}
              renderTimeLabel={renderTimeLabel}
            />
          </Animated.View>
        </View>
      </View>
      <GestureDetector gesture={pinchGesture}>
        <View
          collapsable={false}
          className="min-h-0 flex-1"
          onLayout={handleLayout}
        >
          <GestureDetector gesture={vertical}>
            <Animated.ScrollView
              ref={verticalRef}
              scrollEnabled={!isPinching}
              scrollEventThrottle={16}
              onScroll={onScrollY}
              contentInsetAdjustmentBehavior="never"
            >
              <View className="flex-row" style={{ height }}>
                <View
                  className="cn-resource-timeline-backdrop"
                  style={{ width: area }}
                >
                  {visible.map((index) => {
                    const row = rows[index]
                    const top = offsets[index] ?? 0
                    return row ? (
                      <TimelineNames
                        key={row.key}
                        row={row}
                        columns={columns}
                        widths={widths}
                        isColored={isColored}
                        hasToggles={hasToggles}
                        inset={sizes.inset}
                        // A phone has no width to give each level.
                        indent={isCompact ? sizes.indent / 2 : sizes.indent}
                        top={top}
                        height={(offsets[index + 1] ?? top) - top}
                        onToggle={handlers.onToggle}
                      />
                    ) : null
                  })}
                </View>
                <GestureDetector gesture={horizontal}>
                  <Animated.ScrollView
                    ref={horizontalRef}
                    horizontal
                    bounces={false}
                    overScrollMode="never"
                    nestedScrollEnabled
                    scrollEnabled={!isPinching}
                    scrollEventThrottle={16}
                    showsHorizontalScrollIndicator={false}
                    onScroll={onScrollX}
                    onContentSizeChange={handleContentSize}
                    className="min-w-0 flex-1"
                  >
                    <GestureDetector gesture={drag.gesture}>
                      <View
                        collapsable={false}
                        className="relative"
                        style={{ width: canvas, height }}
                      >
                        <Pressable
                          accessible={false}
                          className="absolute inset-0"
                          onPress={handleTap}
                        />
                        {washes.all.map((wash) =>
                          wash.to >= from && wash.from <= to ? (
                            <View
                              key={wash.from}
                              pointerEvents="none"
                              className="cn-resource-timeline-wash-all absolute inset-y-0"
                              style={{
                                left: wash.from * slot,
                                width: (wash.to - wash.from) * slot,
                              }}
                            />
                          ) : null
                        )}
                        {axis.ticks.map((tick) =>
                          tick.offset > 0 &&
                          tick.offset >= from &&
                          tick.offset <= to ? (
                            <View
                              key={tick.key}
                              pointerEvents="none"
                              data-major={
                                axis.unit === "hour" && starts.has(tick.offset)
                              }
                              className="cn-resource-timeline-line absolute inset-y-0"
                              style={{ left: tick.offset * slot }}
                            />
                          ) : null
                        )}
                        {visible.map((index) => {
                          const row = rows[index]
                          const layout = layouts[index]
                          const top = offsets[index] ?? 0
                          return row && layout ? (
                            <TimelineLane
                              key={row.key}
                              row={row}
                              layout={layout}
                              shared={shared}
                              top={top}
                              height={(offsets[index + 1] ?? top) - top}
                              from={from}
                              to={to}
                              washes={washes.byRow?.get(row.key)}
                              liftedId={
                                layout.items.some(
                                  (item) => item.event.id === heldId
                                )
                                  ? heldId
                                  : undefined
                              }
                              state={getState(row, layout)}
                            />
                          ) : null
                        })}
                        {isNowShown ? (
                          <View
                            data-slot="resource-timeline-now"
                            pointerEvents="none"
                            className="cn-resource-timeline-now absolute inset-y-0"
                            style={{ left: getAxisOffset(axis, now) * slot }}
                          />
                        ) : null}
                        {draft
                          ? draftKeys.map((key) => drawDraft(draft, key))
                          : null}
                        {grabbed
                          ? drawDraft(
                              grabbed.preview,
                              grabbed.resourceId ?? UNASSIGNED_KEY
                            )
                          : null}
                        <ResourceTimelineDragPreview
                          ref={previewRef}
                          format={format}
                          surface={surface}
                          slot={slot}
                          lane={lane}
                          scrollX={scrollX}
                          viewWidth={viewWidth}
                        />
                      </View>
                    </GestureDetector>
                  </Animated.ScrollView>
                </GestureDetector>
              </View>
            </Animated.ScrollView>
          </GestureDetector>
        </View>
      </GestureDetector>
    </View>
  )
}

export {
  ResourceTimelineGrid,
  type ResourceTimelineGridProps,
  type ResourceTimelineTickProps,
}
