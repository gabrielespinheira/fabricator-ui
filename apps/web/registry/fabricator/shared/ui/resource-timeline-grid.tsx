"use client"

// The Resource Timeline's grid: one scroller for rows and time. Only rows and
// hours in view are in the DOM, and every horizontal position is a count of
// slots times one CSS variable, so scrolling renders in steps and zooming
// writes one number. Row heights come from their lanes, so nothing here is
// measured but the frame.
import * as React from "react"
import { flushSync } from "react-dom"

import { type EventDragItem } from "@/registry/bases/__base__/hooks/use-event-commands"
import {
  type EventDropPlace,
  type EventDropPoint,
  useEventDropTarget,
} from "@/registry/bases/__base__/hooks/use-event-drop"
import { createItemDraft } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type ResourceTimelineColumn,
  type ResourceTimelineController,
} from "@/registry/bases/__base__/hooks/use-resource-timeline"
import { useTimelineKeys } from "@/registry/bases/__base__/hooks/use-timeline-keys"
import {
  type CalendarEvent,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  findRowAt,
  getRowOffsets,
  getSlotPlace,
  getVisibleRows,
  type TimelineMore,
  type TimelineResource,
  UNASSIGNED_KEY,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import {
  type AxisStretch,
  getAxisOffset,
  getAxisSpan,
  getAxisTime,
  getNonWorkingSpans,
  getOpeningOffset,
} from "@/registry/bases/__base__/lib/timeline-axis-model"
import { isEventControl } from "@/registry/bases/__base__/ui/event-calendar-context"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"
import { Popover, PopoverContent } from "@/registry/bases/__base__/ui/popover"
import {
  ResourceTimelineDragPreview,
  type TimelineGeometry,
  useTimelineDrag,
} from "@/registry/bases/__base__/ui/resource-timeline-drag"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
  type TimelineBarFormat,
} from "@/registry/bases/__base__/ui/resource-timeline-event"
import {
  ResourceTimelineAxisHeader,
  type ResourceTimelineTickProps,
} from "@/registry/bases/__base__/ui/resource-timeline-header"
import {
  getStretchStyle,
  joinIds,
  TimelineRow,
  type TimelineRowShared,
} from "@/registry/bases/__base__/ui/resource-timeline-row"

/** Sizes the density sets, and the frame's own. */
type TimelineMeasures = {
  slot: number
  lane: number
  padding: number
  group: number
  width: number
  height: number
  header: number
  direction: 1 | -1
}

type OpenBar = { key: string; id: string }

type ResourceTimelineGridProps<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
  /** Replaces what a slot of the time header shows. */
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
  onAnchor: (element: HTMLElement | null) => void
  /** The event under a right-click or a long press, or none. */
  onMenuTarget: (event: CalendarEvent<TData> | undefined) => void
  /** Filled with whether a long press may open the menu now. */
  menuGateRef: React.RefObject<(() => boolean) | null>
}

const FIRST_COLUMN = 176
const OTHER_COLUMN = 88
/** Scrolling renders once per this many pixels, not per frame. */
const SCROLL_STEP = 120
const ROW_BUFFER = 200
const NO_KEYS: readonly string[] = []
/** What dragging a bar does, plain or with Option held, and its edges. */
const MOVE_COMMANDS = ["move", "duplicate"]
const RESIZE_COMMANDS = ["resize"]

const subscribeToMinute = (notify: () => void) => {
  let timer: ReturnType<typeof setTimeout>
  const schedule = () => {
    timer = setTimeout(
      () => {
        notify()
        schedule()
      },
      60_000 - (Date.now() % 60_000)
    )
  }
  // A hidden tab has nobody to tell; it catches up on return.
  const handleVisibility = () => {
    clearTimeout(timer)
    if (document.hidden) return
    notify()
    schedule()
  }
  schedule()
  document.addEventListener("visibilitychange", handleVisibility)
  return () => {
    clearTimeout(timer)
    document.removeEventListener("visibilitychange", handleVisibility)
  }
}
const getMinute = () => Math.floor(Date.now() / 60_000) * 60_000

/** The current minute, for the now line and what is past. */
function useNow() {
  return React.useSyncExternalStore(subscribeToMinute, getMinute, getMinute)
}

function readMeasures(
  scroller: HTMLElement,
  header: HTMLElement,
  probe: HTMLElement
): TimelineMeasures {
  const sizes = getComputedStyle(probe)
  return {
    slot: Number.parseFloat(sizes.width),
    lane: Number.parseFloat(sizes.height),
    padding: Number.parseFloat(sizes.paddingTop),
    group: Number.parseFloat(sizes.paddingBottom),
    width: scroller.clientWidth,
    height: scroller.clientHeight,
    header: header.offsetHeight,
    direction: getComputedStyle(scroller).direction === "rtl" ? -1 : 1,
  }
}

const INITIAL_MEASURES: TimelineMeasures = {
  slot: 64,
  lane: 28,
  padding: 8,
  group: 32,
  width: 0,
  height: 0,
  header: 0,
  direction: 1,
}

function ResourceTimelineGrid<TData, TResource>({
  timeline,
  renderEvent,
  renderTimeLabel,
  onAnchor,
  onMenuTarget,
  menuGateRef,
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
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const headerRef = React.useRef<HTMLDivElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const probeRef = React.useRef<HTMLDivElement>(null)
  const previewRef = React.useRef<HTMLDivElement>(null)
  const id = React.useId()
  const now = useNow()

  // --- Frame ----------------------------------------------------------------

  const [measures, setMeasures] = React.useState(INITIAL_MEASURES)
  const isReady = measures.width > 0
  React.useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const header = headerRef.current
    const probe = probeRef.current
    if (!scroller || !header || !probe) return
    const measure = () => {
      const next = readMeasures(scroller, header, probe)
      setMeasures((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    observer.observe(header)
    observer.observe(probe)
    return () => observer.disconnect()
  }, [])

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
  const [resized, setResized] = React.useState<Record<string, number>>({})
  const widths = columns.map((column, index) => {
    const width =
      resized[column.id] ??
      column.width ??
      (index === 0 ? FIRST_COLUMN : OTHER_COLUMN)
    // On a phone the names leave most of the width to the time.
    return isCompact && measures.width > 0
      ? Math.min(width, Math.round(measures.width * 0.34))
      : width
  })
  const area = widths.reduce((total, width) => total + width, 0)
  // The time is never narrower than the frame.
  const slot = Math.max(
    measures.slot * zoom,
    (measures.width - area) / axis.size
  )
  const offsets = React.useMemo(
    () => getRowOffsets(layouts, measures),
    [layouts, measures]
  )
  const total = offsets[rows.length] ?? 0
  const geometry: TimelineGeometry = {
    slot,
    area,
    header: measures.header,
    lane: measures.lane,
    padding: measures.padding,
    offsets,
    direction: measures.direction,
  }

  // --- What is in view ------------------------------------------------------

  const [scroll, setScroll] = React.useState({ top: 0, left: 0 })
  const viewWidth = Math.max(0, measures.width - area)
  // Time is drawn in steps of half a screen, one ahead on each side.
  const timeStep = Math.max(SCROLL_STEP, Math.round(viewWidth / 2))
  const place = React.useRef({ left: 0, axis, slot })
  const readScroll = React.useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const left = Math.abs(scroller.scrollLeft)
    place.current.left = left
    const next = {
      top: Math.floor(scroller.scrollTop / SCROLL_STEP) * SCROLL_STEP,
      left: Math.floor(left / timeStep) * timeStep,
    }
    setScroll((current) =>
      current.top === next.top && current.left === next.left ? current : next
    )
  }, [timeStep])
  const from = (scroll.left - timeStep) / slot
  const to = (scroll.left + timeStep * 2 + viewWidth) / slot
  const shown = getVisibleRows(
    offsets,
    scroll.top,
    measures.height + SCROLL_STEP,
    ROW_BUFFER
  )

  const scrollTo = React.useCallback(
    (left: number) => {
      const scroller = scrollerRef.current
      if (scroller) scroller.scrollLeft = left * measures.direction
      readScroll()
    },
    [measures.direction, readScroll]
  )

  // Opening a period scrolls to now or to the working day. A new slot width
  // keeps the time that was there: at the pointer for a zoom, at the edge
  // for a resize.
  const zoomAnchor = React.useRef<{ time: number; x: number }>(undefined)
  const opened = React.useRef("")
  const { nowRequest } = timeline
  React.useLayoutEffect(() => {
    if (!isReady) return
    const key = `${axis.view}/${axis.segments[0]?.start}/${nowRequest}`
    const before = place.current
    if (opened.current !== key) {
      opened.current = key
      const { offset, isNow } = getOpeningOffset(
        axis,
        businessHours || undefined,
        nowRequest > 0
      )
      place.current = { left: 0, axis, slot }
      scrollTo(Math.max(0, offset * slot - (isNow ? viewWidth * 0.3 : 0)))
      return
    }
    if (before.axis === axis && before.slot === slot) return
    const anchor = zoomAnchor.current ?? {
      time: getAxisTime(before.axis, before.left / before.slot),
      x: 0,
    }
    zoomAnchor.current = undefined
    place.current = { left: before.left, axis, slot }
    scrollTo(Math.max(0, getAxisOffset(axis, anchor.time) * slot - anchor.x))
  }, [axis, businessHours, isReady, nowRequest, scrollTo, slot, viewWidth])

  // Ctrl or ⌘ with the wheel, and a trackpad pinch, zoom at the pointer. One
  // render a frame, however many wheel events there are.
  const zoomState = React.useRef({ area, axis, slot, zoom, direction: 1 })
  React.useLayoutEffect(() => {
    const { direction } = measures
    zoomState.current = { area, axis, slot, zoom, direction }
  })
  React.useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    let frame = 0
    let pending = 1
    let x = 0
    const apply = () => {
      frame = 0
      const state = zoomState.current
      const offset = (place.current.left + x) / state.slot
      zoomAnchor.current = { time: getAxisTime(state.axis, offset), x }
      setZoom(state.zoom * pending)
      pending = 1
    }
    const handleWheel = (wheel: WheelEvent) => {
      if (!wheel.ctrlKey && !wheel.metaKey) return
      wheel.preventDefault()
      const rect = scroller.getBoundingClientRect()
      const state = zoomState.current
      const inside =
        state.direction === 1
          ? wheel.clientX - rect.left
          : rect.right - wheel.clientX
      x = Math.max(0, inside - state.area)
      pending *= Math.exp(-wheel.deltaY * 0.01)
      if (frame === 0) frame = requestAnimationFrame(apply)
    }
    scroller.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener("wheel", handleWheel)
    }
  }, [setZoom])

  /** Scrolls the least it takes to show a row and a stretch of time. */
  const reveal = (rowIndex: number, stretch?: AxisStretch) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const top = offsets[rowIndex] ?? 0
    const bottom = offsets[rowIndex + 1] ?? top
    const viewHeight = measures.height - measures.header
    if (top < scroller.scrollTop) scroller.scrollTop = top
    else if (bottom > scroller.scrollTop + viewHeight) {
      scroller.scrollTop = bottom - viewHeight
    }
    if (stretch) {
      const start = stretch.from * slot
      const end = Math.min(stretch.to * slot, start + viewWidth)
      const left = Math.abs(scroller.scrollLeft)
      if (start < left) scrollTo(start)
      else if (end > left + viewWidth) scrollTo(end - viewWidth)
    }
    readScroll()
  }

  const revealEvent = (event: CalendarEvent<TData>, key: string) => {
    const rowIndex = rows.findIndex((row) => row.key === key)
    if (rowIndex === -1) return
    const times = getEventTimes(event, timeZone)
    reveal(rowIndex, getAxisSpan(axis, +times.start, +times.end))
  }
  const revealEventRef = React.useRef(revealEvent)
  React.useLayoutEffect(() => {
    revealEventRef.current = revealEvent
  })

  // --- Focus ----------------------------------------------------------------

  const [pinned, setPinned] = React.useState<OpenBar>()
  const pendingFocus = React.useRef<OpenBar>(undefined)
  const findBar = React.useCallback(
    ({ key, id: eventId }: OpenBar) =>
      bodyRef.current?.querySelector<HTMLElement>(
        `[data-event-id="${CSS.escape(eventId)}"]${
          key === UNASSIGNED_KEY
            ? ":not([data-resource-id])"
            : `[data-resource-id="${CSS.escape(key)}"]`
        }`
      ) ?? null,
    []
  )
  const openAt = (event: CalendarEvent<TData>, element: HTMLElement | null) => {
    onAnchor(element)
    timeline.runCommand("open", {
      event,
      resourceId: element?.dataset.resourceId ?? null,
      source: "pointer",
      surface: "grid",
    })
  }
  const keys = useTimelineKeys(timeline, {
    onAnchor: (eventId, resourceId) =>
      onAnchor(findBar({ key: resourceId ?? UNASSIGNED_KEY, id: eventId })),
    focusBar: (eventId, resourceId) => {
      const target = { key: resourceId ?? UNASSIGNED_KEY, id: eventId }
      pendingFocus.current = target
      setPinned({ ...target })
    },
    focusGrid: () => {
      pendingFocus.current = undefined
      setPinned(undefined)
      scrollerRef.current?.focus({ preventScroll: true })
    },
  })
  const { cursor, cursorIndex } = keys

  // What a menu or an app's own button puts in the hand takes the keys here.
  // Something from outside that's put back returns the focus to where it came
  // from; placed with a key, the focus goes with it.
  const cameFrom = React.useRef<Element | null>(null)
  const grabKind = grabbed?.isPointer ? undefined : grabbed?.kind
  React.useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const active = document.activeElement
    if (grabKind) {
      if (scroller?.contains(active)) return
      cameFrom.current = grabKind === "place" ? active : null
      scroller?.focus({ preventScroll: true })
      return
    }
    const before = cameFrom.current
    cameFrom.current = null
    if (
      before instanceof HTMLElement &&
      !pendingFocus.current &&
      scroller?.contains(active)
    )
      before.focus({ preventScroll: true })
  }, [grabKind])

  // A bar takes focus once its row draws it, which after a drop is a render
  // or two later, and never from something outside the grid.
  React.useLayoutEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    const active = document.activeElement
    if (
      active &&
      active !== document.body &&
      !scrollerRef.current?.contains(active)
    )
      return
    const element = findBar(target)
    if (!element) return
    pendingFocus.current = undefined
    element.focus({ preventScroll: true })
    const item = layouts
      .flatMap((layout) => layout.items)
      .find((candidate) => candidate.event.id === target.id)
    if (item) revealEventRef.current(item.event, target.key)
  }, [findBar, layouts, pinned])

  // --- Dragging -------------------------------------------------------------

  const [lifted, setLifted] = React.useState<OpenBar>()
  const drag = useTimelineDrag({
    timeline,
    geometry,
    scrollerRef,
    bodyRef,
    previewRef,
    onLift: setLifted,
    onAnchor,
  })
  React.useLayoutEffect(() => {
    menuGateRef.current = drag.yieldToMenu
  }, [drag.yieldToMenu, menuGateRef])

  // --- Rows -----------------------------------------------------------------

  const { hourCycle } = settings
  const isDaySlots = axis.unit === "day"
  const format = React.useMemo<TimelineBarFormat>(
    () => ({
      locale,
      timeZone,
      hourCycle,
      isDaySlots,
      allDayText: labels.allDay,
    }),
    [hourCycle, isDaySlots, labels, locale, timeZone]
  )
  const isColored = resources.some((resource) => resource.color !== undefined)
  // Groups sit a level above their rows; nested resources share one.
  const hasToggles = rows.some(
    (row) => row.kind === "resource" && row.hasChildren
  )
  const shared = React.useMemo<TimelineRowShared<TData, TResource>>(
    () => ({
      columns,
      format,
      now,
      pendingIds,
      isColored,
      hasToggles,
      getColor,
      getCalendarName: (event) =>
        calendars.find((source) => source.id === event.calendarId)?.name,
      getEventKey,
      renderEvent,
    }),
    [
      calendars,
      columns,
      format,
      getColor,
      getEventKey,
      hasToggles,
      isColored,
      now,
      pendingIds,
      renderEvent,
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

  const visible = new Set<number>()
  if (isReady) {
    for (
      let index = Math.max(0, shown.first);
      index <= shown.last && index < rows.length;
      index += 1
    ) {
      visible.add(index)
    }
    // Focus and a finger need their row in the DOM wherever it scrolled to.
    for (const key of [cursor?.key, lifted?.key, pinned?.key]) {
      const index =
        key === undefined ? -1 : rows.findIndex((row) => row.key === key)
      if (index !== -1) visible.add(index)
    }
  }
  const { panel } = timeline

  const drawRow = (index: number) => {
    const row = rows[index]
    const layout = layouts[index]
    const top = offsets[index]
    const bottom = offsets[index + 1]
    if (!row || !layout || top === undefined || bottom === undefined)
      return null
    const hasCursor = index === cursorIndex
    // Each bar asks its own commands, so one can move and another only shrink.
    const listIds = (isListed: (event: CalendarEvent<TData>) => boolean) =>
      joinIds(
        layout.items
          .filter((item) => isListed(item.event))
          .map((item) => item.event.id)
      )
    const listAllowed = (ids: readonly string[]) =>
      row.resource?.editable === false
        ? ""
        : listIds((event) =>
            ids.some((command) =>
              timeline.canRunCommand(command, {
                event,
                resourceId: row.kind === "resource" ? row.key : null,
                source: "pointer",
                surface: "grid",
              })
            )
          )
    return (
      <TimelineRow
        key={row.key}
        id={`${id}-${row.key}`}
        row={row}
        index={index + 2}
        layout={layout}
        shared={shared}
        top={top}
        height={bottom - top}
        from={from}
        to={to}
        washes={washes.byRow?.get(row.key)}
        cursor={hasCursor ? cursor?.offset : undefined}
        cursorLabel={hasCursor ? keys.cursorLabel : undefined}
        pinnedId={
          lifted?.key === row.key
            ? lifted.id
            : pinned?.key === row.key
              ? pinned.id
              : undefined
        }
        liftedId={lifted?.id ?? grabbed?.event.id}
        movableIds={listAllowed(MOVE_COMMANDS)}
        resizableIds={listAllowed(RESIZE_COMMANDS)}
        selectedIds={listIds(timeline.isEventSelected)}
      />
    )
  }

  // A new event's draft and the one the keyboard holds, over the rows.
  const drawOver = (event: CalendarEvent<TData>, key: string) => {
    const index = rows.findIndex((row) => row.key === key)
    const times = getEventTimes(event, timeZone)
    const span = getAxisSpan(axis, +times.start, +times.end)
    if (index === -1 || !span) return null
    const row = rows[index]
    const lane =
      layouts[index]?.items.find((item) => item.event.id === event.id)?.lane ??
      0
    return (
      <div
        key={key}
        className="pointer-events-none absolute z-10"
        style={{
          insetInlineStart: area,
          top: (offsets[index] ?? 0) + measures.padding / 2,
        }}
      >
        <ResourceTimelineEvent
          event={event}
          color={getColor(event, row?.resource)}
          format={format}
          from={span.from}
          to={span.to}
          lane={lane}
          resourceId={row?.kind === "resource" ? key : null}
          isDraft
          isBlocked={
            grabbed !== undefined &&
            (grabbed.kind === "place" || grabbed.preview !== grabbed.event) &&
            timeline.getConflict(
              event,
              grabbed.kind === "place" ? undefined : grabbed.event
            ) !== undefined
          }
        />
      </div>
    )
  }
  const draft = panel?.kind === "create" ? panel.event : undefined
  const draftKeys = draft
    ? draft.resourceIds?.length
      ? draft.resourceIds
      : [UNASSIGNED_KEY]
    : NO_KEYS

  // --- From outside -----------------------------------------------------------

  /** The row and time under a point, or nothing beside the lanes. */
  const getPlace = (
    item: EventDragItem<TData>,
    { x, y }: EventDropPoint
  ): EventDropPlace | undefined => {
    const scroller = scrollerRef.current?.getBoundingClientRect()
    const body = bodyRef.current?.getBoundingClientRect()
    if (!scroller || !body || y < scroller.top + measures.header) return
    const start = measures.direction === 1 ? body.left : body.right
    const inset =
      measures.direction === 1 ? x - scroller.left : scroller.right - x
    const row = rows[findRowAt(offsets, y - body.top)]
    if (inset < area || !row || row.kind === "group") return
    return {
      ...getSlotPlace({
        axis,
        item,
        offset: ((x - start) * measures.direction - area) / slot,
        slotMinutes: settings.slotMinutes,
      }),
      resourceId: row.kind === "resource" ? row.key : null,
    }
  }
  const placeAt = (
    next: CalendarEvent<TData>,
    item: EventDragItem<TData>,
    resourceId: string | null
  ) => {
    const conflict = timeline.getConflict(next)
    if (conflict) {
      timeline.refuse(conflict)
      return false
    }
    timeline.runCommand("place", {
      item,
      next,
      resourceId,
      source: "pointer",
      surface: "grid",
    })
    return true
  }
  useEventDropTarget(timeline, scrollerRef, {
    getPlace,
    onPlace: (next, item) =>
      void placeAt(next, item, next.resourceIds?.[0] ?? null),
  })

  // --- Pointer and keys -----------------------------------------------------

  const [more, setMore] = React.useState<{
    items: TimelineMore<TData>["items"]
    title: string
    element: HTMLElement
  }>()

  const findEvent = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return undefined
    const element = target.closest<HTMLElement>("[data-event-id]")
    const event =
      element &&
      timeline.visibleEvents.find((item) => item.id === element.dataset.eventId)
    return event ? { element, event } : undefined
  }

  const handleClick = (mouse: React.MouseEvent<HTMLDivElement>) => {
    if (drag.isClickSuppressed()) return
    const { target } = mouse
    if (!(target instanceof Element) || isEventControl(target)) return
    const toggle = target.closest<HTMLElement>("[data-toggle]")?.dataset.toggle
    if (toggle !== undefined) {
      timeline.toggleRow(toggle)
      return
    }
    const found = findEvent(target)
    if (found) {
      openAt(found.event, found.element)
      return
    }
    // A press puts what's in the hand there.
    if (grabbed?.kind === "place" && grabbed.item) {
      const place = getPlace(grabbed.item, {
        x: mouse.clientX,
        y: mouse.clientY,
      })
      if (!place) return
      const next = createItemDraft(grabbed.item, {
        ...place,
        calendar: timeline,
      })
      // Refused, it stays in the hand, to be put somewhere that takes it.
      if (placeAt(next, grabbed.item, place.resourceId ?? null))
        timeline.cancelGrab()
      return
    }
    const button = target.closest<HTMLElement>("[data-more]")
    if (button) {
      const index = rows.findIndex((row) => row.key === button.dataset.row)
      const cluster = layouts[index]?.more.find(
        (item) => item.key === button.dataset.more
      )
      if (cluster) {
        setMore({
          items: cluster.items,
          title: rows[index]?.title ?? "",
          element: button,
        })
      }
    }
  }

  const handleKeyDown = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    const { target } = keyboard
    if (!(target instanceof HTMLElement)) return
    // The key that picked it up, still held, doesn't drop it.
    if (keyboard.repeat && grabbed && [" ", "Enter"].includes(keyboard.key)) {
      keyboard.preventDefault()
      return
    }
    // "+N more" is a button and keeps its own Enter and Space.
    if (target.closest("[data-more]") && !keyboard.key.startsWith("Arrow"))
      return
    const bar = target.closest<HTMLElement>("[data-event-id]")
    // A control an app drew in a bar keeps its own keys.
    if (bar && bar !== target) return
    const isHandled = keys.handleKey(
      keyboard,
      bar?.dataset.eventId === undefined
        ? undefined
        : {
            id: bar.dataset.eventId,
            resourceId: bar.dataset.resourceId ?? null,
          }
    )
    if (!isHandled) return
    keyboard.preventDefault()
    keyboard.stopPropagation()
  }

  // The cursor scrolls into view when a key moves it, not when rows change.
  const cursorKey = cursor ? `${cursor.key}/${cursor.offset}` : ""
  const shownCursor = React.useRef(cursorKey)
  React.useLayoutEffect(() => {
    if (shownCursor.current === cursorKey) return
    shownCursor.current = cursorKey
    if (!cursor || !scrollerRef.current?.contains(document.activeElement))
      return
    reveal(
      cursorIndex,
      cursor.offset === null
        ? undefined
        : { from: cursor.offset, to: cursor.offset + 1 }
    )
  })
  // A picked-up event scrolls with its keys.
  React.useLayoutEffect(() => {
    if (!grabbed) return
    revealEventRef.current(
      grabbed.preview,
      grabbed.resourceId ?? UNASSIGNED_KEY
    )
  }, [grabbed])

  const rowId = cursor ? `${id}-${cursor.key}` : undefined
  const style: Record<`--resource-timeline-${string}`, string> = {
    "--resource-timeline-slot": `${slot}px`,
    "--resource-timeline-area": `${area}px`,
    "--resource-timeline-lane": `${measures.lane}px`,
    "--resource-timeline-row-padding": `${measures.padding}px`,
    "--resource-timeline-size": String(axis.size),
  }
  widths.forEach((width, index) => {
    style[`--resource-timeline-column-${index}`] = `${width}px`
  })
  const isNowShown = now >= axis.start && now < axis.end

  return (
    <>
      <div
        ref={scrollerRef}
        role="treegrid"
        aria-label={labels.timeline(timeline.resourceLabel, timeline.title)}
        aria-rowcount={rows.length + 1}
        aria-readonly={!timeline.isEditable || undefined}
        aria-activedescendant={
          rowId && cursor
            ? cursor.offset === null
              ? `${rowId}-name`
              : `${rowId}-${cursor.offset}`
            : undefined
        }
        tabIndex={0}
        data-slot="resource-timeline-grid"
        data-ready={isReady || undefined}
        className="cn-resource-timeline-grid group/timeline-grid relative min-h-0 flex-1 overflow-auto"
        style={style as React.CSSProperties}
        // Before the frame paints, or a fast scroll shows an empty strip.
        onScroll={() => flushSync(readScroll)}
        onPointerDownCapture={(pointer) =>
          onMenuTarget(findEvent(pointer.target)?.event)
        }
        onContextMenuCapture={(mouse) =>
          onMenuTarget(findEvent(mouse.target)?.event)
        }
        onPointerDown={drag.onPointerDown}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onFocus={(focus) => {
          const { target } = focus
          if (!(target instanceof HTMLElement)) return
          const bar = target.closest<HTMLElement>("[data-event-id]")
          if (!bar?.dataset.eventId) return
          const key = bar.dataset.resourceId ?? UNASSIGNED_KEY
          setPinned({ key, id: bar.dataset.eventId })
          keys.setCursor({ key, offset: cursor?.offset ?? null })
        }}
        onBlur={(blur) => {
          if (blur.currentTarget.contains(blur.relatedTarget)) return
          setPinned(undefined)
          if (blur.relatedTarget && !grabbed?.isPointer) timeline.cancelGrab()
        }}
      >
        <div
          ref={probeRef}
          aria-hidden
          data-view={axis.view}
          data-unit={axis.unit}
          className="cn-resource-timeline-probe pointer-events-none invisible absolute box-content"
        />
        <div role="presentation" className="cn-resource-timeline-canvas">
          <ResourceTimelineAxisHeader
            ref={headerRef}
            axis={axis}
            columns={columns}
            widths={widths}
            settings={settings}
            slot={slot}
            direction={measures.direction}
            from={from}
            to={to}
            now={now}
            renderTimeLabel={renderTimeLabel}
            onColumnPreview={(index, width) => {
              const scroller = scrollerRef.current
              const difference = width - (widths[index] ?? 0)
              scroller?.style.setProperty(
                `--resource-timeline-column-${index}`,
                `${width}px`
              )
              scroller?.style.setProperty(
                "--resource-timeline-area",
                `${area + difference}px`
              )
            }}
            onColumnCommit={(index, width) => {
              const column = columns[index]
              if (column) {
                setResized((current) => ({ ...current, [column.id]: width }))
              }
            }}
          />
          <div
            ref={bodyRef}
            role="rowgroup"
            className="cn-resource-timeline-body relative"
            style={{
              height: total,
              minHeight: Math.max(0, measures.height - measures.header),
            }}
          >
            <div
              aria-hidden
              className="cn-resource-timeline-lines pointer-events-none absolute inset-y-0"
            >
              {washes.all.map((wash) =>
                wash.to >= from && wash.from <= to ? (
                  <span
                    key={wash.from}
                    className="cn-resource-timeline-wash absolute inset-y-0"
                    style={getStretchStyle(wash)}
                  />
                ) : null
              )}
              {axis.ticks.map((tick) =>
                tick.offset > 0 && tick.offset >= from && tick.offset <= to ? (
                  <span
                    key={tick.key}
                    data-major={
                      axis.unit === "hour" &&
                      axis.groups.some((group) => group.offset === tick.offset)
                        ? true
                        : undefined
                    }
                    className="cn-resource-timeline-line absolute inset-y-0"
                    style={{
                      insetInlineStart: `calc(var(--resource-timeline-slot) * ${tick.offset})`,
                    }}
                  />
                ) : null
              )}
            </div>
            <div
              aria-hidden
              className="cn-resource-timeline-backdrop pointer-events-none sticky start-0 z-[6] h-full"
            />
            {[...visible].sort((a, b) => a - b).map(drawRow)}
            {isNowShown ? (
              <div
                aria-hidden
                data-slot="resource-timeline-now"
                className="cn-resource-timeline-now pointer-events-none absolute inset-y-0"
                style={{
                  insetInlineStart: `calc(var(--resource-timeline-area) + var(--resource-timeline-slot) * ${getAxisOffset(axis, now)})`,
                }}
              />
            ) : null}
            {draft ? draftKeys.map((key) => drawOver(draft, key)) : null}
            {grabbed
              ? drawOver(grabbed.preview, grabbed.resourceId ?? UNASSIGNED_KEY)
              : null}
            <ResourceTimelineDragPreview ref={previewRef} />
          </div>
        </div>
      </div>
      <Popover
        open={more !== undefined}
        onOpenChange={(open) => !open && setMore(undefined)}
      >
        <PopoverContent
          data-slot="resource-timeline-more-list"
          aria-label={labels.moreList(more?.title ?? "")}
          anchor={more?.element}
          align="start"
          className="cn-resource-timeline-more-list"
        >
          {more?.items.map(({ event }) => (
            <button
              key={event.id}
              type="button"
              className="cn-resource-timeline-more-item flex min-w-0 items-center"
              style={getChipColorStyle(getColor(event))}
              onClick={() => {
                openAt(event, more.element)
                setMore(undefined)
              }}
            >
              <span
                aria-hidden
                className="cn-resource-timeline-resource-dot shrink-0"
              />
              <span className="min-w-0 flex-1 truncate">
                {event.title || labels.noTitle}
              </span>
              <span className="cn-resource-timeline-more-time shrink-0">
                {formatEventTimeRange(getEventTimes(event, timeZone), format)}
              </span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
      <div aria-live="assertive" className="sr-only">
        {keys.announcement}
      </div>
    </>
  )
}

export { ResourceTimelineGrid, type ResourceTimelineGridProps }
