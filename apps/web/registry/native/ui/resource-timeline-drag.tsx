// The Resource Timeline's touch adapter: a hold on the grid becomes a drag,
// and the model says what the drag means. The gesture and the scrolling at
// the edges run on the UI thread, which calls back only when the finger
// reaches another snap or row. Only the preview renders meanwhile; the
// change reaches the controller on the drop.
import * as React from "react"
import { AccessibilityInfo } from "react-native"
import { Gesture } from "react-native-gesture-handler"
import Animated, {
  type AnimatedRef,
  measure,
  runOnJS,
  scrollTo,
  type SharedValue,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated"

import { createItemDraft } from "@/registry/fabricator/shared/hooks/use-event-store"
import { type ResourceTimelineController } from "@/registry/fabricator/shared/hooks/use-resource-timeline"
import {
  type CalendarEvent,
  createEventDraft,
  type EventCalendarColor,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import {
  findRowAt,
  getDragResult,
  getSlotDraft,
  getSlotPlace,
  type TimelineDrag,
} from "@/registry/fabricator/shared/lib/resource-timeline-model"
import {
  getAxisOffset,
  getAxisSpan,
  getSnapUnits,
} from "@/registry/fabricator/shared/lib/timeline-axis-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { useReleasedCallbacks } from "@/registry/native/lib/released-callbacks"
import { type EventPanelAnchor } from "@/registry/native/ui/event-calendar-context"
import {
  ResourceTimelineEvent,
  type TimelineBarFormat,
} from "@/registry/native/ui/resource-timeline-event"
import { getBarBox } from "@/registry/native/ui/resource-timeline-row"
import { Text } from "@/registry/native/ui/text"

/** The grid's measures, in points. */
type TimelineGeometry = {
  slot: number
  lane: number
  padding: number
  offsets: Float64Array
  /** The canvas, and how much of it shows. */
  width: number
  height: number
  viewWidth: number
  viewHeight: number
}

type PreviewState<TData> = {
  event: CalendarEvent<TData>
  color: EventCalendarColor
  from: number
  to: number
  lane: number
  top: number
  conflict?: string
}

type PreviewHandle<TData> = {
  show: (state: PreviewState<TData> | undefined) => void
}

type ActiveDrag<TData> = TimelineDrag<TData> & {
  rowIndex: number
  lane: number
  next: CalendarEvent<TData>
  conflict?: string
  drawn: string
  /** Whether it has been anywhere but where it was picked up. */
  hasMoved: boolean
  expandTimer?: ReturnType<typeof setTimeout>
  expandKey?: string
}

type TimelineDragOptions<TData, TResource> = {
  timeline: ResourceTimelineController<TData, TResource>
  geometry: TimelineGeometry
  previewRef: React.RefObject<PreviewHandle<TData> | null>
  verticalRef: AnimatedRef<Animated.ScrollView>
  horizontalRef: AnimatedRef<Animated.ScrollView>
  scrollX: SharedValue<number>
  scrollY: SharedValue<number>
  /** The bar in the hand, so it dims where it was. */
  onLift: (id: string | undefined) => void
  onAnchor: (anchor: EventPanelAnchor | null) => void
}

// A bar answers a tap and the grid scrolls, so a drag starts with a hold.
const HOLD_MS = 280
const EXPAND_MS = 600
const SCROLL_EDGE = 44
const SCROLL_SPEED = 8
/** A hold this near a bar's end changes its length. */
const RESIZE_EDGE = 18
/** A shorter bar has no room for two ends and a middle; zoom in for it. */
const RESIZE_WIDTH = 64
const ROW_STEP = 8
const LABEL_GAP = 6
/** Points a finger moves towards an edge before it scrolls. */
const INTENT = 8

function getScrollStep(position: number, start: number, end: number) {
  "worklet"
  if (position < start + SCROLL_EDGE) {
    return (
      -SCROLL_SPEED *
      Math.min(1, (start + SCROLL_EDGE - position) / SCROLL_EDGE)
    )
  }
  if (position > end - SCROLL_EDGE) {
    return (
      SCROLL_SPEED * Math.min(1, (position - end + SCROLL_EDGE) / SCROLL_EDGE)
    )
  }
  return 0
}

function useTimelineDrag<TData, TResource>(
  options: TimelineDragOptions<TData, TResource>
) {
  const { geometry, horizontalRef, scrollX, scrollY, timeline, verticalRef } =
    options
  const feedback = useFeedback()
  const latest = React.useRef({ ...options, feedback })
  React.useLayoutEffect(() => {
    latest.current = { ...options, feedback }
  })
  const drag = React.useRef<ActiveDrag<TData>>(undefined)
  // A drop waits at its place until the grid draws it there.
  const isHeld = React.useRef(false)

  const release = React.useCallback(() => {
    isHeld.current = false
    latest.current.previewRef.current?.show(undefined)
    latest.current.onLift(undefined)
  }, [])
  React.useLayoutEffect(() => {
    if (isHeld.current) release()
  }, [release, timeline.layouts])

  const [handlers] = React.useState(() => {
    /** A new event on a row, or nothing where the row takes none. */
    const createDraft = (rowIndex: number) => {
      const { timeline } = latest.current
      const row = timeline.rows[rowIndex]
      if (
        !row ||
        row.kind === "group" ||
        row.resource?.editable === false ||
        !timeline.canRunCommand("create", {
          resourceId: row.kind === "resource" ? row.key : null,
          source: "pointer",
          surface: "grid",
        })
      )
        return undefined
      return {
        ...createEventDraft<TData>({
          id: timeline.createId(),
          start: new Date(timeline.axis.start),
          end: new Date(timeline.axis.end),
          allDay: false,
          calendarId: timeline.calendars.find(
            (item) => item.visible !== false && item.editable !== false
          )?.id,
          timeZone: timeline.timeZone,
        }),
        resourceIds: row.kind === "resource" ? [row.key] : [],
      }
    }

    const refuse = (reason: string) => {
      latest.current.feedback("deny")
      latest.current.timeline.refuse(reason)
    }

    const getDetails = (next: CalendarEvent<TData>) =>
      ({
        next,
        resourceId: next.resourceIds?.[0] ?? null,
        source: "pointer",
        surface: "grid",
      }) as const

    /** Puts what's in the hand on the row and the time under a tap. */
    const placeAt = (x: number, y: number) => {
      const { timeline, geometry, feedback } = latest.current
      const { axis, grabbed, rows, settings } = timeline
      const row = rows[findRowAt(geometry.offsets, y)]
      if (!grabbed || !row || row.kind === "group") return
      const { event, item } = grabbed
      const { slotMinutes } = settings
      const offset = x / geometry.slot
      const resourceId = row.kind === "resource" ? row.key : null
      const next = item
        ? createItemDraft(item, {
            ...getSlotPlace({ axis, item, offset, slotMinutes }),
            resourceId,
            calendar: timeline,
          })
        : getDragResult({
            axis,
            drag: {
              kind: "move",
              event,
              resourceId: grabbed.from ?? null,
              grab: getAxisOffset(
                axis,
                +getEventTimes(event, timeline.timeZone).start
              ),
            },
            offset,
            resourceId,
            snapMinutes: slotMinutes,
          })
      const conflict = timeline.getConflict(next, item ? undefined : event)
      // Refused, it stays in the hand, to be put somewhere that takes it.
      if (conflict) {
        refuse(conflict)
        return
      }
      feedback("drop")
      if (item) timeline.runCommand("place", { ...getDetails(next), item })
      else if (next !== event)
        timeline.runCommand("move", { ...getDetails(next), event })
      timeline.cancelGrab()
    }

    const createAt = (
      x: number,
      y: number,
      anchor: EventPanelAnchor | null
    ) => {
      const { timeline, geometry, onAnchor } = latest.current
      const event = createDraft(findRowAt(geometry.offsets, y))
      if (!event || timeline.panel !== undefined) return
      const draft = getSlotDraft({
        axis: timeline.axis,
        event,
        offset: x / geometry.slot,
        settings: timeline.settings,
      })
      const conflict = timeline.getConflict(draft)
      if (conflict) {
        refuse(conflict)
        return
      }
      onAnchor(anchor)
      timeline.runCommand("create", getDetails(draft))
    }

    const tapAt = (x: number, y: number, anchor: EventPanelAnchor) => {
      if (latest.current.timeline.grabbed) placeAt(x, y)
      else createAt(x, y, anchor)
    }

    const pickUp = (x: number, y: number) => {
      const { timeline, geometry, onLift, feedback } = latest.current
      if (
        isHeld.current ||
        timeline.panel !== undefined ||
        timeline.grabbed !== undefined
      )
        return
      const { slot, lane, padding, offsets } = geometry
      const rowIndex = findRowAt(offsets, y)
      const row = timeline.rows[rowIndex]
      const top = (offsets[rowIndex] ?? 0) + padding / 2
      const item = timeline.layouts[rowIndex]?.items.find((candidate) => {
        const box = getBarBox(candidate, { slot, lane })
        return (
          x >= box.left &&
          x <= box.left + box.width &&
          y >= top + box.top &&
          y <= top + box.top + lane
        )
      })
      if (!row) return
      const base = {
        resourceId: row.kind === "resource" ? row.key : null,
        grab: x / slot,
        rowIndex,
        drawn: "",
        hasMoved: false,
      }
      if (item) {
        const { event } = item
        const details = {
          event,
          resourceId: base.resourceId,
          source: "pointer",
          surface: "grid",
        } as const
        const isOpen =
          row.resource?.editable !== false && !timeline.pendingIds.has(event.id)
        const canMove = isOpen && timeline.canRunCommand("move", details)
        const canResize = isOpen && timeline.canRunCommand("resize", details)
        const { left, width } = getBarBox(item, { slot, lane })
        // One that only changes its length takes a hold anywhere: its nearest
        // end follows the finger.
        const edge = !canResize
          ? 0
          : !canMove
            ? width / 2
            : width >= RESIZE_WIDTH
              ? RESIZE_EDGE
              : 0
        const kind =
          !item.startsBefore && x < left + edge
            ? "resize-start"
            : !item.endsAfter && x > left + width - edge
              ? "resize-end"
              : canMove
                ? "move"
                : undefined
        if (!kind) {
          feedback("deny")
          return
        }
        drag.current = {
          ...base,
          kind,
          event,
          next: event,
          lane: item.lane,
        }
        onLift(event.id)
      } else {
        const event = createDraft(rowIndex)
        if (!event) return
        drag.current = { ...base, kind: "create", event, next: event, lane: 0 }
      }
      feedback("grab")
      track(x, y)
    }

    // Holding a bar over a closed row opens it, to drop on what it hides.
    const watchClosedRow = (
      current: ActiveDrag<TData>,
      key: string | undefined
    ) => {
      if (current.expandKey === key) return
      clearTimeout(current.expandTimer)
      current.expandKey = key
      if (key === undefined) return
      current.expandTimer = setTimeout(
        () => latest.current.timeline.toggleRow(key),
        EXPAND_MS
      )
    }

    const track = (x: number, y: number) => {
      const current = drag.current
      if (!current) return
      const { timeline, geometry, previewRef, feedback } = latest.current
      const { axis, rows } = timeline
      if (current.kind === "move") {
        const index = findRowAt(geometry.offsets, y)
        const row = rows[index]
        // A header holds no events, so the bar stays on the last row it had.
        if (row && row.kind !== "group") {
          current.rowIndex = index
          if (row.key !== current.resourceId) current.lane = 0
        }
        watchClosedRow(
          current,
          row?.hasChildren && !row.isExpanded ? row.key : undefined
        )
      }
      const row = rows[current.rowIndex]
      const next = getDragResult({
        axis,
        drag: current,
        offset: x / geometry.slot,
        resourceId: row?.kind === "resource" ? row.key : null,
        snapMinutes: timeline.settings.slotMinutes,
      })
      const key = `${next.start}|${next.end}|${current.rowIndex}`
      if (key === current.drawn) return
      if (current.drawn !== "") {
        current.hasMoved = true
        feedback("tick")
      }
      current.drawn = key
      current.next = next
      const isCreate = current.kind === "create"
      current.conflict =
        next === current.event && !isCreate
          ? undefined
          : timeline.getConflict(next, isCreate ? undefined : current.event)
      const times = getEventTimes(next, timeline.timeZone)
      const span = getAxisSpan(axis, +times.start, +times.end)
      if (!span) return
      previewRef.current?.show({
        event: next.title ? next : { ...next, title: timeline.labels.newEvent },
        color: timeline.getColor(next, row?.resource),
        from: span.from,
        to: span.to,
        lane: current.lane,
        top: (geometry.offsets[current.rowIndex] ?? 0) + geometry.padding / 2,
        conflict: current.conflict,
      })
    }

    const finish = (isDropped: boolean, windowX: number, windowY: number) => {
      const current = drag.current
      if (!current) return
      drag.current = undefined
      clearTimeout(current.expandTimer)
      const { timeline, geometry, onAnchor, feedback } = latest.current
      const { conflict, event, kind, next } = current
      const anchor = { x: windowX, y: windowY, width: 1, height: 1 }
      if (!isDropped) {
        release()
        return
      }
      if (kind === "create" && !current.hasMoved) {
        release()
        createAt(
          current.grab * geometry.slot,
          geometry.offsets[current.rowIndex] ?? 0,
          anchor
        )
        return
      }
      if (conflict !== undefined) {
        release()
        refuse(conflict)
        return
      }
      if (kind === "create") {
        release()
        feedback("drop")
        onAnchor(anchor)
        timeline.runCommand("create", getDetails(next))
        return
      }
      if (next === event) {
        release()
        return
      }
      feedback("drop")
      // It waits where it was dropped until the change draws it there, or
      // until the command turns out to have done something else.
      isHeld.current = true
      timeline.runCommand(kind === "move" ? "move" : "resize", {
        ...getDetails(next),
        event,
        revert: release,
      })
    }

    return { finish, pickUp, tapAt, track }
  })
  React.useEffect(() => () => clearTimeout(drag.current?.expandTimer), [])

  // --- UI thread ------------------------------------------------------------

  const { tapAt } = handlers
  const { finish, pickUp, track } = useReleasedCallbacks({
    finish: handlers.finish,
    pickUp: handlers.pickUp,
    track: handlers.track,
  })
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)
  const fingerX = useSharedValue(0)
  const fingerY = useSharedValue(0)
  const isDragging = useSharedValue(false)
  const step = useSharedValue("")
  const { height, slot, viewHeight, viewWidth, width } = geometry
  const snap = slot * getSnapUnits(timeline.axis, timeline.settings.slotMinutes)

  /** Tells the JS thread, once per snap or row the finger reaches. */
  function report(left: number, top: number) {
    "worklet"
    const x = startX.get() + fingerX.get() + left
    const y = startY.get() + fingerY.get() + top
    const next = `${Math.floor(x / snap)}|${Math.round((fingerX.get() + left) / snap)}|${Math.floor(y / ROW_STEP)}`
    if (next === step.get()) return
    step.set(next)
    runOnJS(track)(x, y)
  }

  const bounds = useSharedValue({ left: 0, top: 0, right: 0, bottom: 0 })
  const windowX = useSharedValue(0)
  const windowY = useSharedValue(0)
  const originX = useSharedValue(0)
  const originY = useSharedValue(0)
  const edges = useFrameCallback(() => {
    if (!isDragging.get()) return
    const view = bounds.get()
    // A bar picked up at the edge scrolls once the finger heads that way.
    const heads = (step: number, moved: number) =>
      Math.sign(step) * moved > INTENT ? step : 0
    const x = heads(
      getScrollStep(windowX.get(), view.left, view.right),
      fingerX.get()
    )
    const y = heads(
      getScrollStep(windowY.get(), view.top, view.bottom),
      fingerY.get()
    )
    if (x === 0 && y === 0) return
    const left = Math.max(
      0,
      Math.min(Math.max(0, width - viewWidth), scrollX.get() + x)
    )
    const top = Math.max(
      0,
      Math.min(Math.max(0, height - viewHeight), scrollY.get() + y)
    )
    if (left !== scrollX.get()) scrollTo(horizontalRef, left, 0, false)
    if (top !== scrollY.get()) scrollTo(verticalRef, 0, top, false)
    report(left - originX.get(), top - originY.get())
  }, false)
  const { setActive } = useReleasedCallbacks({ setActive: edges.setActive })

  const gesture = Gesture.Pan()
    .enabled(timeline.isEditable)
    .activateAfterLongPress(HOLD_MS)
    .onStart((event) => {
      startX.set(event.x)
      startY.set(event.y)
      fingerX.set(0)
      fingerY.set(0)
      originX.set(scrollX.get())
      originY.set(scrollY.get())
      windowX.set(event.absoluteX)
      windowY.set(event.absoluteY)
      step.set("")
      const across = measure(horizontalRef)
      const down = measure(verticalRef)
      if (across && down) {
        bounds.set({
          left: across.pageX,
          right: across.pageX + across.width,
          top: down.pageY,
          bottom: down.pageY + down.height,
        })
      }
      isDragging.set(true)
      runOnJS(pickUp)(event.x, event.y)
      runOnJS(setActive)(true)
    })
    .onUpdate((event) => {
      if (!isDragging.get()) return
      fingerX.set(event.translationX)
      fingerY.set(event.translationY)
      windowX.set(event.absoluteX)
      windowY.set(event.absoluteY)
      report(scrollX.get() - originX.get(), scrollY.get() - originY.get())
    })
    .onFinalize((event, isDropped) => {
      if (!isDragging.get()) return
      isDragging.set(false)
      runOnJS(setActive)(false)
      runOnJS(finish)(isDropped, event.absoluteX, event.absoluteY)
    })

  return { gesture, tapAt }
}

/** The copy under the finger. It alone renders while a drag moves. */
function ResourceTimelineDragPreview<TData>({
  ref,
  format,
  surface,
  slot,
  lane,
  scrollX,
  viewWidth,
}: {
  ref: React.Ref<PreviewHandle<TData>>
  format: TimelineBarFormat
  surface?: string
  slot: number
  lane: number
  scrollX: SharedValue<number>
  viewWidth: number
}) {
  const [state, show] = React.useState<PreviewState<TData>>()
  React.useImperativeHandle(ref, () => ({ show }), [])
  const conflict = state?.conflict
  const barLeft = (state?.from ?? 0) * slot
  const labelWidth = useSharedValue(0)
  const labelStyle = useAnimatedStyle(() => {
    const first = scrollX.get() + LABEL_GAP
    const last = scrollX.get() + viewWidth - labelWidth.get() - LABEL_GAP
    return {
      transform: [{ translateX: Math.max(first, Math.min(barLeft, last)) }],
    }
  })
  React.useEffect(() => {
    if (conflict) AccessibilityInfo.announceForAccessibility(conflict)
  }, [conflict])
  if (!state) return null
  const box = getBarBox(state, { slot, lane })
  const top = state.top + box.top
  // A finger hides the bar, so its time shows above it, or under it on the
  // first row.
  const isUnder = top < lane + LABEL_GAP
  return (
    <>
      <ResourceTimelineEvent
        event={state.event}
        color={state.color}
        surface={surface}
        format={format}
        {...box}
        scrollX={scrollX}
        top={top}
        isDraft
        isBlocked={conflict !== undefined}
        className="cn-resource-timeline-drag-preview pointer-events-none"
      />
      <Animated.View
        pointerEvents="none"
        data-slot="resource-timeline-drag-label"
        onLayout={({ nativeEvent }) => labelWidth.set(nativeEvent.layout.width)}
        className="cn-resource-timeline-drag-label absolute flex-row items-center"
        style={[
          {
            left: 0,
            top: isUnder ? top + lane : top - lane - LABEL_GAP,
            height: lane,
            maxWidth: viewWidth - 2 * LABEL_GAP,
          },
          labelStyle,
        ]}
      >
        <Text
          numberOfLines={1}
          className="cn-resource-timeline-drag-label-text"
        >
          {conflict ??
            formatEventTimeRange(
              getEventTimes(state.event, format.timeZone),
              format
            )}
        </Text>
      </Animated.View>
    </>
  )
}

export {
  ResourceTimelineDragPreview,
  useTimelineDrag,
  type PreviewHandle,
  type TimelineGeometry,
}
