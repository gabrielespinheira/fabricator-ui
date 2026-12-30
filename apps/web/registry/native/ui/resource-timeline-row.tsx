// One row of the Resource Timeline, in two halves that scroll apart: its
// name and columns, which stay put, and its lane of bars. Each half renders
// again only when its own layout, its place or the stretch drawn changes.
import * as React from "react"
import { ChevronRightIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated"

import { type ResourceTimelineColumn } from "@/registry/fabricator/shared/hooks/use-resource-timeline"
import {
  EVENT_CALENDAR_LABELS,
  RESOURCE_TIMELINE_LABELS,
} from "@/registry/fabricator/shared/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarColor,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import {
  type ResourceTimelineRow,
  type TimelineItem,
  type TimelineMore,
  type TimelineResource,
  type TimelineRowLayout,
} from "@/registry/fabricator/shared/lib/resource-timeline-model"
import { type AxisStretch } from "@/registry/fabricator/shared/lib/timeline-axis-model"
import { type EventAction } from "@/registry/native/lib/event-calendar-native-model"
import { useChevronIcon } from "@/registry/native/lib/icon-stroke"
import { useMotion } from "@/registry/native/lib/motion"
import { type EventPanelAnchor } from "@/registry/native/ui/event-calendar-context"
import { ChipPaletteContext } from "@/registry/native/ui/event-calendar-event"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
  type TimelineBarFormat,
} from "@/registry/native/ui/resource-timeline-event"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

/** What an event on a row can do, and how it shows. */
type TimelineBarState = {
  canMove: boolean
  canResize: boolean
  isSelected: boolean
  actions: EventAction[]
}

/** By event id; the same object while no event on the row changes its own. */
type TimelineRowState = ReadonlyMap<string, TimelineBarState>

/** What every row draws alike, held still while nothing in it changes. */
type TimelineRowShared<TData, TResource> = {
  format: TimelineBarFormat
  now: number
  pendingIds: ReadonlySet<string>
  /** Points a slot, a lane, and a row's room around its lanes take. */
  slot: number
  lane: number
  padding: number
  scrollX: SharedValue<number>
  surface?: string
  getColor: (
    event: CalendarEvent<TData>,
    resource?: TimelineResource<TResource>
  ) => EventCalendarColor
  getCalendarName: (event: CalendarEvent<TData>) => string | undefined
  /** One key per event, the same before and after the server names it. */
  getEventKey: (event: CalendarEvent<TData>) => string
  onAction: (
    name: string,
    event: CalendarEvent<TData>,
    resourceId: string | null
  ) => void
  onOpen: (event: CalendarEvent<TData>, anchor: EventPanelAnchor) => void
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
}

/** The gap under a bar, and the sliver that keeps back-to-back bars two. */
const BAR_GAP = 4
const BAR_SLIVER = 2
const MIN_BAR = 6

function getBarBox(
  { from, to, lane }: { from: number; to: number; lane: number },
  { slot, lane: laneHeight }: { slot: number; lane: number }
) {
  return {
    left: from * slot,
    top: lane * laneHeight,
    width: Math.max(MIN_BAR, (to - from) * slot - BAR_SLIVER),
    height: laneHeight - BAR_GAP,
  }
}

// --- Names -------------------------------------------------------------------

type TimelineNamesProps<TResource> = {
  row: ResourceTimelineRow<TResource>
  columns: ResourceTimelineColumn<TResource>[]
  widths: number[]
  isColored: boolean
  /** Another row opens, so a name without a chevron keeps its place. */
  hasToggles: boolean
  /** Before a name, and more for each level it sits down. */
  inset: number
  indent: number
  top: number
  height: number
  onToggle: (key: string) => void
}

function RowChevron({ isExpanded }: { isExpanded: boolean }) {
  const icon = useChevronIcon()
  const { enterMs, moveEasing } = useMotion("move")
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: withTiming(isExpanded ? "90deg" : "0deg", {
          duration: enterMs,
          easing: moveEasing,
          reduceMotion: ReduceMotion.Never,
        }),
      },
    ],
  }))
  return (
    <Animated.View style={style}>
      <ChevronRightIcon {...icon} />
    </Animated.View>
  )
}

function ResourceDot({ fill }: { fill?: string }) {
  return (
    <View
      aria-hidden
      data-slot="resource-timeline-resource-dot"
      className="cn-resource-timeline-resource-dot shrink-0"
      style={{ backgroundColor: fill }}
    />
  )
}

function TimelineNamesInner<TResource>({
  row,
  columns,
  widths,
  isColored,
  hasToggles,
  inset,
  indent,
  top,
  height,
  onToggle,
}: TimelineNamesProps<TResource>) {
  const resolve = React.use(ChipPaletteContext)
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const [first, ...rest] = columns
  const { resource } = row
  const title = String(resource && first ? first.value(resource) : row.title)
  const isGroup = row.kind === "group"
  const values = resource
    ? rest.map((column) => `${column.header} ${column.value(resource)}`)
    : []
  return (
    <Pressable
      data-slot="resource-timeline-row"
      data-kind={row.kind}
      disabled={!row.hasChildren}
      accessible
      accessibilityRole={row.hasChildren ? "button" : "header"}
      accessibilityLabel={[
        resource?.editable === false ? labels.readOnly(title) : title,
        ...values,
      ].join(", ")}
      accessibilityState={
        row.hasChildren ? { expanded: row.isExpanded } : undefined
      }
      onPress={() => onToggle(row.key)}
      className="cn-resource-timeline-area absolute inset-x-0 flex-row"
      style={{ top, height }}
    >
      <View
        data-slot="resource-timeline-resource"
        className="cn-resource-timeline-resource min-w-0 flex-row items-center"
        style={{
          width: isGroup ? "100%" : widths[0],
          paddingStart: inset + row.depth * indent,
        }}
      >
        {row.hasChildren ? (
          <RowChevron isExpanded={row.isExpanded} />
        ) : hasToggles ? (
          <View className="cn-resource-timeline-toggle-space shrink-0" />
        ) : null}
        {isColored && resource?.color ? (
          <ResourceDot fill={resolve?.(resource.color).mark} />
        ) : null}
        {resource && first?.render ? (
          first.render(resource)
        ) : (
          <Text
            data-kind={row.kind}
            data-disabled={resource?.editable === false}
            numberOfLines={1}
            className="cn-resource-timeline-resource-text min-w-0 shrink"
          >
            {title}
          </Text>
        )}
      </View>
      {isGroup
        ? null
        : rest.map((column, index) => (
            <View
              key={column.id}
              data-slot="resource-timeline-cell"
              className="cn-resource-timeline-cell min-w-0 flex-row items-center"
              style={{ width: widths[index + 1] }}
            >
              {resource && column.render ? (
                column.render(resource)
              ) : (
                <Text
                  numberOfLines={1}
                  className="cn-resource-timeline-cell-text min-w-0 shrink"
                >
                  {resource ? column.value(resource) : ""}
                </Text>
              )}
            </View>
          ))}
    </Pressable>
  )
}

const TimelineNames = React.memo(
  TimelineNamesInner
) as typeof TimelineNamesInner

// --- Lane --------------------------------------------------------------------

type TimelineLaneProps<TData, TResource> = {
  row: ResourceTimelineRow<TResource>
  layout: TimelineRowLayout<TData>
  shared: TimelineRowShared<TData, TResource>
  top: number
  height: number
  /** The stretch of time drawn, in slots. */
  from: number
  to: number
  /** Outside its own working hours; the grid draws them when all agree. */
  washes?: AxisStretch[]
  liftedId?: string
  /** What each of its events can do. */
  state: TimelineRowState
}

function MoreEvents<TData, TResource>({
  more,
  title,
  shared,
}: {
  more: TimelineMore<TData>
  title: string
  shared: TimelineRowShared<TData, TResource>
}) {
  const [open, setOpen] = React.useState(false)
  const trigger = React.useRef<React.ComponentRef<typeof View>>(null)
  const { format, getColor, onOpen } = shared
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const { noTitle } = useLabels(EVENT_CALENDAR_LABELS)
  // The list opens in a portal, out of reach of the palette's context.
  const resolve = React.use(ChipPaletteContext)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <View
        ref={trigger}
        collapsable={false}
        className="absolute"
        style={getBarBox(more, shared)}
      >
        <PopoverTrigger asChild>
          <Pressable
            data-slot="resource-timeline-more"
            accessibilityRole="button"
            accessibilityLabel={labels.moreOnRow(more.items.length, title)}
            className="cn-resource-timeline-more h-full w-full flex-row items-center overflow-hidden"
          >
            <Text
              numberOfLines={1}
              className="cn-resource-timeline-more-text min-w-0 shrink"
            >
              {`+${more.items.length} ${labels.more}`}
            </Text>
          </Pressable>
        </PopoverTrigger>
      </View>
      <PopoverContent
        data-slot="resource-timeline-more-list"
        align="start"
        className="cn-resource-timeline-more-list"
      >
        {more.items.map(({ event }) => (
          <Pressable
            key={event.id}
            accessibilityRole="button"
            className="cn-resource-timeline-more-item flex-row items-center"
            onPress={() => {
              setOpen(false)
              trigger.current?.measureInWindow((x, y, width, height) =>
                onOpen(event, { x, y, width, height })
              )
            }}
          >
            <ResourceDot fill={resolve?.(getColor(event)).mark} />
            <Text
              numberOfLines={1}
              className="cn-resource-timeline-more-title min-w-0 flex-1"
            >
              {event.title || noTitle}
            </Text>
            <Text className="cn-resource-timeline-more-time shrink-0">
              {formatEventTimeRange(
                getEventTimes(event, format.timeZone),
                format
              )}
            </Text>
          </Pressable>
        ))}
      </PopoverContent>
    </Popover>
  )
}

function TimelineLaneInner<TData, TResource>({
  row,
  layout,
  shared,
  top,
  height,
  from,
  to,
  washes,
  liftedId,
  state,
}: TimelineLaneProps<TData, TResource>) {
  const { format, pendingIds, slot, padding } = shared
  const isShown = (item: AxisStretch) => item.to >= from && item.from <= to

  const drawBar = (item: TimelineItem<TData>) => {
    const { event } = item
    const isPending = pendingIds.has(event.id)
    const times = getEventTimes(event, format.timeZone)
    const bar = state.get(event.id)
    return (
      <ResourceTimelineEvent
        key={shared.getEventKey(event)}
        event={event}
        color={shared.getColor(event, row.resource)}
        surface={shared.surface}
        format={format}
        {...getBarBox(item, shared)}
        scrollX={shared.scrollX}
        resourceId={row.kind === "resource" ? row.key : null}
        resourceTitle={row.title}
        calendarName={shared.getCalendarName(event)}
        startsBefore={item.startsBefore}
        endsAfter={item.endsAfter}
        isEditable={bar?.canMove === true || bar?.canResize === true}
        isPast={+times.end <= shared.now}
        isPending={isPending}
        isSelected={bar?.isSelected}
        isLifted={event.id === liftedId}
        actions={bar?.actions}
        onAction={shared.onAction}
        onOpen={shared.onOpen}
        renderEvent={shared.renderEvent}
      />
    )
  }

  return (
    <View
      data-slot="resource-timeline-lane"
      data-kind={row.kind}
      pointerEvents="box-none"
      className="cn-resource-timeline-lane absolute inset-x-0"
      style={{ top, height }}
    >
      {washes?.map((wash) =>
        isShown(wash) ? (
          <View
            key={wash.from}
            pointerEvents="none"
            className="cn-resource-timeline-wash absolute inset-y-0"
            style={{
              left: wash.from * slot,
              width: (wash.to - wash.from) * slot,
            }}
          />
        ) : null
      )}
      {layout.summary.map((stretch) =>
        isShown(stretch) ? (
          <View
            key={stretch.from}
            data-slot="resource-timeline-summary"
            pointerEvents="none"
            className="cn-resource-timeline-summary absolute"
            style={{
              left: stretch.from * slot,
              width: (stretch.to - stretch.from) * slot,
            }}
          />
        ) : null
      )}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 bottom-0"
        style={{ top: padding / 2 }}
      >
        {layout.items.map((item) => (isShown(item) ? drawBar(item) : null))}
        {layout.more.map((more) =>
          isShown(more) ? (
            <MoreEvents
              key={more.key}
              more={more}
              title={row.title}
              shared={shared}
            />
          ) : null
        )}
      </View>
    </View>
  )
}

const TimelineLane = React.memo(TimelineLaneInner) as typeof TimelineLaneInner

// --- Loading -----------------------------------------------------------------

/** Rows of placeholder text while the resources load, where the rows will be. */
function ResourceTimelineSkeleton({
  tiers = 1,
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  /** The lines of the time header the rows start under. */
  tiers?: 1 | 2
}) {
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  return (
    <View
      data-slot="resource-timeline-skeleton"
      // As text: the styles compare it with one.
      data-tiers={String(tiers)}
      accessible
      accessibilityLabel={labels.loading}
      className={cn(
        "cn-resource-timeline-skeleton min-h-0 flex-1 overflow-hidden",
        className
      )}
      {...props}
    >
      {[104, 136, 88, 120, 112, 144, 96, 128].map((width) => (
        <View
          key={width}
          className="cn-resource-timeline-skeleton-row flex-row items-center"
        >
          <Skeleton
            className="cn-resource-timeline-skeleton-line"
            style={{ width }}
          />
        </View>
      ))}
    </View>
  )
}

export {
  getBarBox,
  ResourceTimelineSkeleton,
  TimelineLane,
  TimelineNames,
  type TimelineBarState,
  type TimelineRowShared,
  type TimelineRowState,
}
