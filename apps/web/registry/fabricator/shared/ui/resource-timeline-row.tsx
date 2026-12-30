"use client"

// One row of the Resource Timeline: its name and columns, which stay put
// while the time scrolls, and a lane of bars. A row renders again only when
// its own layout, its place or the stretch of time drawn changes.
import * as React from "react"
import { cn } from "cn"

import { type ResourceTimelineColumn } from "@/registry/bases/__base__/hooks/use-resource-timeline"
import { RESOURCE_TIMELINE_LABELS } from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  type EventCalendarColor,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  type ResourceTimelineRow,
  type TimelineItem,
  type TimelineResource,
  type TimelineRowLayout,
} from "@/registry/bases/__base__/lib/resource-timeline-model"
import { type AxisStretch } from "@/registry/bases/__base__/lib/timeline-axis-model"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"
import {
  ResourceTimelineEvent,
  type ResourceTimelineRenderEventProps,
  type TimelineBarFormat,
} from "@/registry/bases/__base__/ui/resource-timeline-event"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** What every row draws alike, held still while nothing in it changes. */
type TimelineRowShared<TData, TResource> = {
  columns: ResourceTimelineColumn<TResource>[]
  format: TimelineBarFormat
  now: number
  pendingIds: ReadonlySet<string>
  isColored: boolean
  /** Another row opens, so a name without a chevron keeps its place. */
  hasToggles: boolean
  getColor: (
    event: CalendarEvent<TData>,
    resource?: TimelineResource<TResource>
  ) => EventCalendarColor
  getCalendarName: (event: CalendarEvent<TData>) => string | undefined
  /** One key per event, the same before and after the server names it. */
  getEventKey: (event: CalendarEvent<TData>) => string
  renderEvent?: (
    props: ResourceTimelineRenderEventProps<TData>
  ) => React.ReactNode
}

type ResourceTimelineRowProps<TData, TResource> = {
  id: string
  row: ResourceTimelineRow<TResource>
  /** Counted from 1 with the header, for screen readers. */
  index: number
  layout: TimelineRowLayout<TData>
  shared: TimelineRowShared<TData, TResource>
  top: number
  height: number
  /** The stretch of time drawn, in slots. */
  from: number
  to: number
  /** Outside its own working hours; the grid draws them when all agree. */
  washes?: AxisStretch[]
  /** The focus cursor: a slot, `null` on the name, or not on this row. */
  cursor?: number | null
  cursorLabel?: string
  /** The bar that keeps its element wherever the grid scrolls. */
  pinnedId?: string
  liftedId?: string
  /**
   * The events a pointer can move and those it can resize, and the ones drawn
   * selected: ids joined, so a row draws again only when its own change.
   */
  movableIds: string
  resizableIds: string
  selectedIds: string
}

const ID_SEPARATOR = "\n"

/** Ids as one value that compares equal while they stay the same. */
function joinIds(ids: readonly string[]) {
  return ids.join(ID_SEPARATOR)
}

function toRowTitle<TData>(
  row: ResourceTimelineRow<TData>,
  column: ResourceTimelineColumn<TData> | undefined
) {
  return row.resource && column ? column.value(row.resource) : row.title
}

function ResourceTimelineRowInner<TData, TResource>({
  id,
  row,
  index,
  layout,
  shared,
  top,
  height,
  from,
  to,
  washes,
  cursor,
  cursorLabel,
  pinnedId,
  liftedId,
  movableIds,
  resizableIds,
  selectedIds,
}: ResourceTimelineRowProps<TData, TResource>) {
  const { columns, format, pendingIds } = shared
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const movable = new Set(movableIds.split(ID_SEPARATOR))
  const resizable = new Set(resizableIds.split(ID_SEPARATOR))
  const selected = new Set(selectedIds.split(ID_SEPARATOR))
  const [first, ...rest] = columns
  const hasCursor = cursor !== undefined
  const isShown = (item: { from: number; to: number }) =>
    item.to >= from && item.from <= to

  const drawBar = (item: TimelineItem<TData>) => {
    const { event } = item
    const isPending = pendingIds.has(event.id)
    return (
      <ResourceTimelineEvent
        key={shared.getEventKey(event)}
        event={event}
        color={shared.getColor(event, row.resource)}
        format={format}
        from={item.from}
        to={item.to}
        lane={item.lane}
        resourceId={row.kind === "resource" ? row.key : null}
        resourceTitle={row.title}
        calendarName={shared.getCalendarName(event)}
        startsBefore={item.startsBefore}
        endsAfter={item.endsAfter}
        isEditable={movable.has(event.id) || resizable.has(event.id)}
        isResizable={resizable.has(event.id)}
        isPast={+getEventTimes(event, format.timeZone).end <= shared.now}
        isPending={isPending}
        isSelected={selected.has(event.id)}
        isLifted={event.id === liftedId}
        renderEvent={shared.renderEvent}
        tabIndex={hasCursor ? 0 : -1}
      />
    )
  }

  return (
    <div
      role="row"
      data-slot="resource-timeline-row"
      data-kind={row.kind}
      data-read-only={row.resource?.editable === false || undefined}
      aria-level={row.depth + 1}
      aria-rowindex={index}
      aria-expanded={row.hasChildren ? row.isExpanded : undefined}
      className="cn-resource-timeline-row group/timeline-row absolute inset-x-0 flex"
      style={{ top, height }}
    >
      <div
        data-timeline-area
        className="cn-resource-timeline-area sticky start-0 z-20 flex shrink-0"
      >
        <div
          role="rowheader"
          id={`${id}-name`}
          data-slot="resource-timeline-resource"
          data-cursor={cursor === null || undefined}
          className="cn-resource-timeline-cell cn-resource-timeline-resource flex min-w-0 items-center"
          style={{
            width:
              row.kind === "group"
                ? "var(--resource-timeline-area)"
                : "var(--resource-timeline-column-0)",
            paddingInlineStart: `calc(var(--resource-timeline-inset) + var(--resource-timeline-indent) * ${row.depth})`,
          }}
        >
          {row.hasChildren ? (
            <span
              aria-hidden
              data-toggle={row.key}
              data-expanded={row.isExpanded || undefined}
              className="cn-resource-timeline-toggle flex shrink-0 cursor-pointer items-center justify-center"
            >
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
                className="cn-resource-timeline-toggle-icon"
              />
            </span>
          ) : shared.hasToggles ? (
            <span
              aria-hidden
              className="cn-resource-timeline-toggle-space shrink-0"
            />
          ) : null}
          {shared.isColored && row.resource?.color ? (
            <span
              aria-hidden
              data-slot="resource-timeline-resource-dot"
              className="cn-resource-timeline-resource-dot shrink-0"
              style={getChipColorStyle(row.resource.color)}
            />
          ) : null}
          {row.resource && first?.render ? (
            first.render(row.resource)
          ) : (
            <span className="truncate">{toRowTitle(row, first)}</span>
          )}
        </div>
        {row.kind === "group"
          ? null
          : rest.map((column, columnIndex) => (
              <div
                key={column.id}
                role="gridcell"
                data-slot="resource-timeline-cell"
                className="cn-resource-timeline-cell flex min-w-0 items-center"
                style={{
                  width: `var(--resource-timeline-column-${columnIndex + 1})`,
                }}
              >
                {row.resource && column.render ? (
                  column.render(row.resource)
                ) : (
                  <span className="truncate">
                    {row.resource ? column.value(row.resource) : ""}
                  </span>
                )}
              </div>
            ))}
      </div>
      <div
        role="gridcell"
        id={typeof cursor === "number" ? `${id}-${cursor}` : undefined}
        aria-label={cursorLabel}
        data-slot="resource-timeline-lane"
        className="cn-resource-timeline-lane relative"
      >
        {washes?.map((wash) =>
          isShown(wash) ? (
            <span
              key={wash.from}
              aria-hidden
              className="cn-resource-timeline-wash absolute inset-y-0"
              style={getStretchStyle(wash)}
            />
          ) : null
        )}
        {typeof cursor === "number" ? (
          <span
            aria-hidden
            className="cn-resource-timeline-cursor absolute inset-y-0"
            style={getStretchStyle({ from: cursor, to: cursor + 1 })}
          />
        ) : null}
        <div className="cn-resource-timeline-bars absolute inset-x-0">
          {layout.summary.map((stretch) =>
            isShown(stretch) ? (
              <span
                key={stretch.from}
                aria-hidden
                data-slot="resource-timeline-summary"
                className="cn-resource-timeline-summary absolute"
                style={getStretchStyle(stretch)}
              />
            ) : null
          )}
          {layout.items.map((item) =>
            isShown(item) || item.event.id === pinnedId ? drawBar(item) : null
          )}
          {layout.more.map((more) =>
            isShown(more) ? (
              <button
                key={more.key}
                type="button"
                tabIndex={hasCursor ? 0 : -1}
                data-slot="resource-timeline-more"
                data-more={more.key}
                data-row={row.key}
                aria-label={labels.moreOnRow(more.items.length, row.title)}
                className="cn-resource-timeline-more absolute flex items-center overflow-clip"
                style={{
                  ...getStretchStyle(more),
                  top: `calc(var(--resource-timeline-lane) * ${more.lane})`,
                }}
              >
                <span className="cn-resource-timeline-event-content sticky flex min-w-0">
                  <span className="cn-resource-timeline-event-label flex flex-wrap">
                    <span>{`+${more.items.length}`}</span>
                    <span>{` ${labels.more}`}</span>
                  </span>
                </span>
              </button>
            ) : null
          )}
        </div>
      </div>
    </div>
  )
}

function getStretchStyle({ from, to }: AxisStretch): React.CSSProperties {
  return {
    insetInlineStart: `calc(var(--resource-timeline-slot) * ${from})`,
    width: `calc(var(--resource-timeline-slot) * ${to - from})`,
  }
}

const TimelineRow = React.memo(
  ResourceTimelineRowInner
) as typeof ResourceTimelineRowInner

/** Rows of placeholder text while the resources load, where the rows will be. */
function ResourceTimelineSkeleton({
  tiers = 1,
  compactTiers = tiers,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** The lines of the time header the rows start under. */
  tiers?: 1 | 2
  /** The same once it's narrow. A server draws both widths at once. */
  compactTiers?: 1 | 2
}) {
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  return (
    <div
      data-slot="resource-timeline-skeleton"
      data-tiers={tiers}
      data-compact-tiers={compactTiers}
      role="status"
      aria-label={labels.loading}
      className={cn(
        "cn-resource-timeline-skeleton min-h-0 flex-1 overflow-hidden",
        className
      )}
      {...props}
    >
      {[52, 68, 44, 60, 56, 72, 48, 64].map((width) => (
        <div
          key={width}
          aria-hidden
          className="cn-resource-timeline-skeleton-row flex items-center"
        >
          <span
            className="cn-resource-timeline-skeleton-line"
            style={{ width: `${width / 6}%` }}
          />
        </div>
      ))}
    </div>
  )
}

export {
  getStretchStyle,
  joinIds,
  ResourceTimelineSkeleton,
  TimelineRow,
  type TimelineRowShared,
}
