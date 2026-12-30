"use client"

// The Resource Timeline's sticky header: the columns' names, whose edges
// resize them, and the hours or days in view.
import * as React from "react"

import { type ResourceTimelineColumn } from "@/registry/bases/__base__/hooks/use-resource-timeline"
import { RESOURCE_TIMELINE_LABELS } from "@/registry/bases/__base__/lib/event-calendar-labels"
import { type EventCalendarSettings } from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  getHeaderGroups,
  type TimelineAxis,
  type TimelineGroup,
} from "@/registry/bases/__base__/lib/timeline-axis-model"
import { getStretchStyle } from "@/registry/bases/__base__/ui/resource-timeline-row"

const MIN_COLUMN = 64
const MAX_COLUMN = 480
const COLUMN_STEP = 16
/** The narrowest an hour's label fits without touching the next. */
const LABEL_WIDTH = 48
/** The narrowest day with room for "Thu 24". */
const WEEKDAY_WIDTH = 60

const clampColumn = (width: number) =>
  Math.round(Math.max(MIN_COLUMN, Math.min(MAX_COLUMN, width)))

type ColumnResizerProps = {
  label: string
  width: number
  direction: 1 | -1
  /** Every move; the grid writes it straight to its CSS variables. */
  onPreview: (width: number) => void
  onCommit: (width: number) => void
}

function ColumnResizer({
  label,
  width,
  direction,
  onPreview,
  onCommit,
}: ColumnResizerProps) {
  const start = React.useRef<{ x: number; width: number; next: number }>(
    undefined
  )
  return (
    <span
      role="separator"
      aria-orientation="vertical"
      aria-label={useLabels(RESOURCE_TIMELINE_LABELS).resizeColumn(label)}
      aria-valuemin={MIN_COLUMN}
      aria-valuemax={MAX_COLUMN}
      aria-valuenow={width}
      tabIndex={0}
      data-slot="resource-timeline-resizer"
      className="cn-resource-timeline-resizer absolute inset-y-0 end-0 z-10 cursor-col-resize touch-none"
      onPointerDown={(pointer) => {
        if (pointer.button !== 0) return
        pointer.preventDefault()
        pointer.currentTarget.setPointerCapture(pointer.pointerId)
        start.current = { x: pointer.clientX, width, next: width }
      }}
      onPointerMove={(pointer) => {
        const drag = start.current
        if (!drag) return
        const next = clampColumn(
          drag.width + (pointer.clientX - drag.x) * direction
        )
        if (next === drag.next) return
        drag.next = next
        onPreview(next)
      }}
      onLostPointerCapture={() => {
        if (start.current) onCommit(start.current.next)
        start.current = undefined
      }}
      onKeyDown={(keyboard) => {
        const step =
          keyboard.key === "ArrowRight"
            ? COLUMN_STEP
            : keyboard.key === "ArrowLeft"
              ? -COLUMN_STEP
              : 0
        // Its keys are its own: the grid's arrows move a cursor.
        if (keyboard.key !== "Tab") keyboard.stopPropagation()
        if (step === 0) return
        keyboard.preventDefault()
        onCommit(clampColumn(width + step * direction))
      }}
    />
  )
}

/** What goes over a slot of time. */
type ResourceTimelineTickProps = {
  start: Date
  unit: TimelineAxis["unit"]
  /** The slot holds today; never set over hours. */
  isToday: boolean
  /** "9 AM" or "24", in the timeline's language. */
  text: string
  /** "Thu", where the slot is a day. */
  weekday?: string
}

type ResourceTimelineAxisHeaderProps<TResource> = {
  ref: React.Ref<HTMLDivElement>
  axis: TimelineAxis
  columns: ResourceTimelineColumn<TResource>[]
  widths: number[]
  settings: EventCalendarSettings
  slot: number
  direction: 1 | -1
  from: number
  to: number
  /** The start of today, or of this hour. */
  now: number
  /** Replaces what a slot shows; the slot keeps its place. */
  renderTimeLabel?: (props: ResourceTimelineTickProps) => React.ReactNode
  onColumnPreview: (index: number, width: number) => void
  onColumnCommit: (index: number, width: number) => void
}

function ResourceTimelineAxisHeader<TResource>({
  ref,
  axis,
  columns,
  widths,
  settings,
  slot,
  direction,
  from,
  to,
  now,
  renderTimeLabel,
  onColumnPreview,
  onColumnCommit,
}: ResourceTimelineAxisHeaderProps<TResource>) {
  const labels = useLabels(RESOURCE_TIMELINE_LABELS)
  const groups = getHeaderGroups(axis, settings.showWeekNumbers, labels.week)
  const every =
    axis.unit === "hour" ? Math.max(1, Math.ceil(LABEL_WIDTH / slot)) : 1
  const isShown = (item: Pick<TimelineGroup, "offset" | "size">) =>
    item.offset + item.size >= from && item.offset <= to
  const isNow = (start: number, index: number) =>
    axis.unit === "day" &&
    start <= now &&
    now < (axis.ticks[index + 1]?.start ?? axis.end)
  return (
    <div
      ref={ref}
      role="row"
      aria-rowindex={1}
      data-slot="resource-timeline-axis"
      className="cn-resource-timeline-axis sticky top-0 z-30 flex"
    >
      <div
        role="presentation"
        className="cn-resource-timeline-corner sticky start-0 z-10 flex shrink-0 items-end"
      >
        {columns.map((column, index) => (
          <div
            key={column.id}
            role="columnheader"
            data-slot="resource-timeline-column"
            className="cn-resource-timeline-column relative flex min-w-0 items-center"
            style={{ width: `var(--resource-timeline-column-${index})` }}
          >
            <span className="truncate">{column.header}</span>
            <ColumnResizer
              label={column.header}
              width={widths[index] ?? 0}
              direction={direction}
              onPreview={(width) => onColumnPreview(index, width)}
              onCommit={(width) => onColumnCommit(index, width)}
            />
          </div>
        ))}
      </div>
      <div
        role="columnheader"
        className="cn-resource-timeline-ticks relative flex flex-col"
      >
        <span className="sr-only">{labels.time}</span>
        {groups.length > 0 ? (
          <div
            aria-hidden
            className="cn-resource-timeline-group-tier relative shrink-0"
          >
            {groups.map((group) =>
              isShown(group) ? (
                <div
                  key={group.key}
                  data-slot="resource-timeline-group"
                  className="cn-resource-timeline-group absolute inset-y-0 flex items-center overflow-clip"
                  style={getStretchStyle({
                    from: group.offset,
                    to: group.offset + group.size,
                  })}
                >
                  <span className="cn-resource-timeline-event-content sticky truncate">
                    {group.label}
                  </span>
                </div>
              ) : null
            )}
          </div>
        ) : null}
        <div
          aria-hidden
          className="cn-resource-timeline-tick-tier relative shrink-0"
        >
          {axis.ticks.map((tick, index) =>
            index % every === 0 && isShown(tick) ? (
              <div
                key={tick.key}
                data-slot="resource-timeline-tick"
                data-unit={axis.unit}
                data-weekend={tick.isWeekend || undefined}
                data-today={isNow(tick.start, index) || undefined}
                className="cn-resource-timeline-tick absolute inset-y-0 flex items-center whitespace-nowrap"
                style={getStretchStyle({
                  from: tick.offset,
                  to: tick.offset + tick.size,
                })}
              >
                {renderTimeLabel ? (
                  renderTimeLabel({
                    start: new Date(tick.start),
                    unit: axis.unit,
                    isToday: isNow(tick.start, index),
                    text: tick.label,
                    weekday: tick.weekday?.short,
                  })
                ) : (
                  <>
                    {tick.weekday ? (
                      <span className="cn-resource-timeline-tick-weekday">
                        {slot < WEEKDAY_WIDTH
                          ? tick.weekday.narrow
                          : tick.weekday.short}
                      </span>
                    ) : null}
                    {tick.label}
                  </>
                )}
              </div>
            ) : null
          )}
        </div>
      </div>
    </div>
  )
}

export { ResourceTimelineAxisHeader, type ResourceTimelineTickProps }
