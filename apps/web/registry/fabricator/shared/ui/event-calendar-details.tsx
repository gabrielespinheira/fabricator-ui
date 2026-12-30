"use client"

// One event read on its own: its details, the actions over them, and the menu
// a right-click opens. Both list the calendar's commands.
import * as React from "react"
import { cn } from "cn"

import { describeEventRecurrence } from "@/registry/bases/__base__/hooks/use-event-form"
import {
  type CommandView,
  groupCommands,
} from "@/registry/bases/__base__/lib/command-set"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
  resolveEventColor,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  findEventElement,
  getFormatOptions,
  useEventPanels,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Our own commands' icons; an app's bring theirs in `icon`. */
function getEventCommandIcon(id: string) {
  switch (id) {
    case "edit":
      return (
        <IconPlaceholder
          lucide="PencilIcon"
          tabler="IconPencil"
          hugeicons="PencilEdit01Icon"
          phosphor="PencilSimpleIcon"
          remixicon="RiPencilLine"
        />
      )
    case "duplicate":
      return (
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
        />
      )
    case "delete":
      return (
        <IconPlaceholder
          lucide="Trash2Icon"
          tabler="IconTrash"
          hugeicons="Delete02Icon"
          phosphor="TrashIcon"
          remixicon="RiDeleteBinLine"
        />
      )
    default:
      return undefined
  }
}

type EventMenuItemsProps = {
  views: readonly CommandView[]
  onRun: (id: string) => void
}

function EventMenuItems({ views, onRun }: EventMenuItemsProps) {
  return views.map((view) =>
    view.items ? (
      <ContextMenuSub key={view.id}>
        <ContextMenuSubTrigger disabled={!view.canRun}>
          {view.icon}
          {view.label}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent>
          <EventMenuItems views={view.items} onRun={onRun} />
        </ContextMenuSubContent>
      </ContextMenuSub>
    ) : (
      <ContextMenuItem
        key={view.id}
        variant={view.variant}
        disabled={!view.canRun}
        onClick={() => onRun(view.id)}
      >
        {view.icon}
        {view.label}
      </ContextMenuItem>
    )
  )
}

/** What a right-click on an event offers: the commands on `event-menu`. */
function EventCalendarEventMenu<TData>({
  event,
  children,
}: {
  event: CalendarEvent<TData>
  /** More items for an event that can change, above Delete. */
  children?: React.ReactNode
}) {
  const { calendar, setAnchor, rootRef } = useEventPanels<TData>(
    "EventCalendarEventMenu"
  )
  const groups = groupCommands(
    calendar.getCommands("event-menu", { event, source: "menu" })
  )
  const ownItems = calendar.canEdit(event) ? children : null
  const lastGroup = groups.at(-1)
  const deletes =
    lastGroup?.items.some(({ variant }) => variant === "destructive") ?? false
  const run = (id: string) => {
    setAnchor(findEventElement(rootRef.current, event.id))
    calendar.runCommand(id, { event, source: "menu", surface: "event-menu" })
  }
  return (
    <ContextMenuContent data-slot="event-calendar-event-menu">
      {groups.map((group, index) => (
        <React.Fragment key={group.id}>
          {group === lastGroup && deletes ? ownItems : null}
          {index > 0 ? <ContextMenuSeparator /> : null}
          <EventMenuItems views={group.items} onRun={run} />
        </React.Fragment>
      ))}
      {deletes ? null : ownItems}
    </ContextMenuContent>
  )
}

/** Draws a right-clicked event's menu: the app's `renderEventMenu`, or ours. */
function useEventMenu(part: string) {
  const { renderEventMenu } = useEventPanels(part)
  return (event: CalendarEvent) =>
    renderEventMenu ? (
      renderEventMenu(event)
    ) : (
      <EventCalendarEventMenu event={event} />
    )
}

/** The buttons over an event's details: the commands on `event-details`. */
function EventCalendarEventActions<TData>({
  event,
  onClose,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  event: CalendarEvent<TData>
  onClose?: () => void
}) {
  const { calendar } = useEventPanels<TData>("EventCalendarEventActions")
  const views = groupCommands(
    calendar.getCommands("event-details", { event, source: "button" })
  ).flatMap(({ items }) => items)
  return (
    <div
      className={cn(
        "cn-event-calendar-event-details-actions flex items-center justify-end",
        className
      )}
      {...props}
    >
      {views.map((view) => {
        const icon = view.icon ?? getEventCommandIcon(view.id)
        return (
          <Button
            key={view.id}
            variant="ghost"
            size={icon ? "icon-sm" : "sm"}
            aria-label={icon ? view.label : undefined}
            disabled={!view.canRun}
            onClick={() => {
              // Editing goes on in the panel; everything else is done with it.
              if (view.id !== "edit") onClose?.()
              calendar.runCommand(view.id, {
                event,
                source: "button",
                surface: "event-details",
              })
            }}
          >
            {icon ?? view.label}
          </Button>
        )
      })}
      {children}
      {onClose ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={calendar.labels.close}
          onClick={onClose}
        >
          <IconPlaceholder
            lucide="XIcon"
            tabler="IconX"
            hugeicons="Cancel01Icon"
            phosphor="XIcon"
            remixicon="RiCloseLine"
          />
        </Button>
      ) : null}
    </div>
  )
}

function EventCalendarEventDetails<TData>({
  event,
  onClose,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  event: CalendarEvent<TData>
  onClose?: () => void
}) {
  const { calendar, resources } = useEventPanels<TData>(
    "EventCalendarEventDetails"
  )
  const { labels } = calendar
  const rows = resources?.filter((item) => event.resourceIds?.includes(item.id))
  const times = getEventTimes(event, calendar.timeZone)
  const formatOptions = getFormatOptions(calendar)
  const source = calendar.calendars.find((item) => item.id === event.calendarId)
  const recurrence = event.recurrence
    ? describeEventRecurrence(event.recurrence, labels, formatOptions)
    : undefined

  return (
    <div
      data-slot="event-calendar-event-details"
      style={getChipColorStyle(resolveEventColor(event, calendar.calendars))}
      className={cn("cn-event-calendar-event-details flex flex-col", className)}
      {...props}
    >
      <EventCalendarEventActions event={event} onClose={onClose} />
      <div className="cn-event-calendar-event-details-heading flex items-start">
        <span
          aria-hidden
          className="cn-event-calendar-event-details-swatch shrink-0"
        />
        <div className="flex min-w-0 flex-col">
          <h3 className="cn-event-calendar-event-details-title">
            {event.title || labels.noTitle}
          </h3>
          <p className="cn-event-calendar-event-details-time">
            {`${formatEventDay(times.start, formatOptions)} · ${formatEventTimeRange(times, formatOptions)}`}
          </p>
          {recurrence ? (
            <p className="cn-event-calendar-event-details-time">{recurrence}</p>
          ) : null}
        </div>
      </div>
      {rows?.length ? (
        <DetailsRow
          icon={
            <IconPlaceholder
              lucide="LayersIcon"
              tabler="IconStack2"
              hugeicons="Layers01Icon"
              phosphor="StackIcon"
              remixicon="RiStackLine"
            />
          }
        >
          {rows.map((item) => item.title).join(", ")}
        </DetailsRow>
      ) : null}
      {event.location ? (
        <DetailsRow
          icon={
            <IconPlaceholder
              lucide="MapPinIcon"
              tabler="IconMapPin"
              hugeicons="Location01Icon"
              phosphor="MapPinIcon"
              remixicon="RiMapPinLine"
            />
          }
        >
          {event.location}
        </DetailsRow>
      ) : null}
      {event.description ? (
        <DetailsRow
          icon={
            <IconPlaceholder
              lucide="AlignLeftIcon"
              tabler="IconAlignLeft"
              hugeicons="TextAlignLeftIcon"
              phosphor="TextAlignLeftIcon"
              remixicon="RiAlignLeft"
            />
          }
        >
          <span className="whitespace-pre-line">{event.description}</span>
        </DetailsRow>
      ) : null}
      {source ? (
        <DetailsRow
          icon={
            <IconPlaceholder
              lucide="CalendarIcon"
              tabler="IconCalendar"
              hugeicons="CalendarIcon"
              phosphor="CalendarIcon"
              remixicon="RiCalendarLine"
            />
          }
        >
          {source.name}
        </DetailsRow>
      ) : null}
      {children}
    </div>
  )
}

function DetailsRow({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="cn-event-calendar-event-details-row flex items-start">
      <span
        aria-hidden
        className="cn-event-calendar-event-details-icon flex shrink-0 items-center justify-center"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export {
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventMenu,
  getEventCommandIcon,
  useEventMenu,
}
