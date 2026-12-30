"use client"

// The Event Calendar: a Google Calendar-class scheduler on FullCalendar 7.
// `<EventCalendar events={events} onEventChange={(change) =>
// setEvents(change.apply)} />` draws the header, the grid and every panel,
// and turns on creating, moving, resizing, editing, deleting, undo and the
// keyboard. `commands` changes what people can do and `labels` what it says.
// `EventCalendarRoot` is the same calendar with no piece in it, to place only
// the ones you want; `useEventCalendar` shares its state with parts outside.
import * as React from "react"
import { cn } from "cn"

import {
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarController,
  type EventNotice,
  type EventStore,
  type SaveResult,
  useEventCalendar,
  useEventStore,
} from "@/registry/bases/__base__/hooks/use-event-calendar"
import {
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import { useEventForm } from "@/registry/bases/__base__/hooks/use-event-form"
import {
  EVENT_CALENDAR_LABELS,
  type EventCalendarLabels,
} from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
} from "@/registry/bases/__base__/lib/event-calendar-loader"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
  type EventCalendarView,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { EventCalendarAgenda } from "@/registry/bases/__base__/ui/event-calendar-agenda"
import { useEventMenu } from "@/registry/bases/__base__/ui/event-calendar-details"
import {
  type EventCalendarDayHeaderProps,
  EventCalendarEngine,
  type EventCalendarRenderEventProps,
  type EventCalendarTimeLabelProps,
} from "@/registry/bases/__base__/ui/event-calendar-engine"
import { EventCalendarEvent } from "@/registry/bases/__base__/ui/event-calendar-event"
import {
  EventCalendarCreateButton,
  EventCalendarDetails,
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarEventMenu,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventCalendarSettings,
  EventCalendarShortcuts,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventFormActions,
  EventFormCalendar,
  EventFormDescription,
  EventFormLocation,
  EventFormRepeat,
  EventFormResource,
  EventFormSummary,
  EventFormTimes,
  EventFormTitle,
  EventPanels,
  useCommands,
  useEventCalendarContext,
  useEventPanels,
} from "@/registry/bases/__base__/ui/event-calendar-panels"
import {
  EventCalendarContext,
  type EventCalendarProps,
  EventCalendarRoot,
  useEventCalendarUi,
} from "@/registry/bases/__base__/ui/event-calendar-root"
import {
  EventDragSource,
  type EventDragSourceProps,
} from "@/registry/bases/__base__/ui/event-drag-source"

/** The whole calendar. Children take the header's and the grid's place. */
function EventCalendar<TData = unknown>({
  children,
  ...props
}: EventCalendarProps<TData>) {
  return (
    <EventCalendarRoot {...props}>
      {children ?? (
        <>
          <EventCalendarHeader />
          <EventCalendarContent />
        </>
      )}
      <EventPanels />
    </EventCalendarRoot>
  )
}

// --- Header ------------------------------------------------------------------

function EventCalendarHeader({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="event-calendar-header"
      className={cn("cn-event-calendar-header flex items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <div className="cn-event-calendar-header-start flex min-w-0 items-center">
            <EventCalendarTitle />
            <EventCalendarToday />
            <EventCalendarNavigation />
          </div>
          <div className="cn-event-calendar-header-end flex items-center">
            <EventCalendarViewSelect />
            <EventCalendarSettings />
            <EventCalendarCreateButton />
          </div>
        </>
      )}
    </div>
  )
}

// --- Content -----------------------------------------------------------------

type EventCalendarContentProps = React.ComponentProps<"div"> & {
  /** Shown over the grid while events load, in place of the line on top. */
  loading?: React.ReactNode
  /** Shown when events can't load, in place of the message and its button. */
  error?: React.ReactNode
  /** Shown in an agenda with no events. */
  empty?: React.ReactNode
}

/** The grid or the agenda. Children draw over it. */
function EventCalendarContent({
  className,
  children,
  loading = <EventCalendarLoading />,
  error = <EventCalendarLoadError />,
  empty = <EventCalendarEmpty />,
  ...props
}: EventCalendarContentProps) {
  const { calendar, ...ui } = useEventCalendarUi()
  const { isMounted, setAnchor } = useEventPanels("EventCalendarContent")
  // The chip under a right-click names itself before the menu opens; a
  // right-click on empty time opens nothing.
  const menuTarget = React.useRef<CalendarEvent>(undefined)
  const [menuEvent, setMenuEvent] = React.useState<CalendarEvent>()
  const getEventMenu = useEventMenu("EventCalendarContent")
  const rememberMenuTarget = React.useCallback((event: CalendarEvent) => {
    menuTarget.current = event
  }, [])
  const { grabbed, panel } = calendar

  const grid =
    calendar.view === "agenda" ? (
      <EventCalendarAgenda
        calendar={calendar}
        className="min-h-0 flex-1"
        onEventSelect={(event, element) => {
          setAnchor(element)
          calendar.runCommand("open", {
            event,
            source: "pointer",
            surface: "grid",
          })
        }}
        onEventMenu={rememberMenuTarget}
        empty={empty}
      />
    ) : (
      <EventCalendarEngine
        calendar={calendar}
        {...ui}
        draft={panel?.kind === "create" ? panel.event : undefined}
        preview={grabbed?.kind === "move" ? grabbed.preview : undefined}
        onAnchor={setAnchor}
        onEventMenu={rememberMenuTarget}
      />
    )

  return (
    <div
      data-slot="event-calendar-content"
      data-loading={calendar.isLoading || undefined}
      className={cn(
        "cn-event-calendar-content relative flex min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {calendar.isLoading ? loading : null}
      {calendar.hasLoadError ? error : null}
      {isMounted ? (
        <ContextMenu
          open={menuEvent !== undefined}
          onOpenChange={(open) => {
            const target = menuTarget.current
            if (open && target && getEventMenu(target)) setMenuEvent(target)
            if (!open) {
              menuTarget.current = undefined
              setMenuEvent(undefined)
            }
          }}
        >
          <ContextMenuTrigger
            render={<div className="flex min-h-0 flex-1 flex-col" />}
          >
            {grid}
          </ContextMenuTrigger>
          {menuEvent ? getEventMenu(menuEvent) : null}
        </ContextMenu>
      ) : (
        <div className="cn-event-calendar-placeholder min-h-0 flex-1" />
      )}
      {children}
    </div>
  )
}

/** The line that moves over the grid while events load. */
function EventCalendarLoading({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      data-slot="event-calendar-loading"
      className={cn(
        "cn-event-calendar-loading absolute inset-x-0 top-0 z-10",
        className
      )}
      {...props}
    />
  )
}

/** Says that events couldn't load, with a button that tries again. */
function EventCalendarLoadError({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { calendar } = useEventCalendarUi()
  const { labels } = calendar
  return (
    <div
      role="alert"
      data-slot="event-calendar-load-error"
      className={cn("cn-event-calendar-error flex items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <span className="min-w-0 flex-1">{labels.loadFailed}</span>
          <Button variant="outline" size="sm" onClick={() => calendar.retry()}>
            {labels.tryAgain}
          </Button>
        </>
      )}
    </div>
  )
}

function EventCalendarEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const calendar = React.useContext(EventCalendarContext)?.calendar
  const labels = useLabels(EVENT_CALENDAR_LABELS)
  const canCreate = calendar?.canRunCommand("create", { source: "button" })
  return (
    <Empty
      data-slot="event-calendar-empty"
      className={cn("cn-event-calendar-empty", className)}
      {...props}
    >
      {children ?? (
        <>
          <EmptyHeader>
            <EmptyTitle>{labels.noEvents}</EmptyTitle>
            <EmptyDescription>{labels.noEventsDescription}</EmptyDescription>
          </EmptyHeader>
          {canCreate ? (
            <EmptyContent>
              <Button
                variant="outline"
                onClick={() =>
                  calendar?.runCommand("create", { source: "button" })
                }
              >
                {labels.createAnEvent}
              </Button>
            </EmptyContent>
          ) : null}
        </>
      )}
    </Empty>
  )
}

export {
  EVENT_CALENDAR_LABELS,
  EventCalendar,
  EventCalendarAgenda,
  EventCalendarContent,
  EventCalendarCreateButton,
  EventCalendarDetails,
  EventCalendarEmpty,
  EventCalendarEvent,
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarEventMenu,
  EventCalendarFormDialog,
  EventCalendarHeader,
  EventCalendarLoadError,
  EventCalendarLoading,
  EventCalendarMessages,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarQuickCreate,
  EventCalendarRoot,
  EventCalendarScopeDialog,
  EventCalendarSettings,
  EventCalendarShortcuts,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventDragSource,
  EventFormActions,
  EventFormCalendar,
  EventFormDescription,
  EventFormLocation,
  EventFormRepeat,
  EventFormResource,
  EventFormSummary,
  EventFormTimes,
  EventFormTitle,
  useCommands,
  useEventCalendar,
  useEventCalendarContext,
  useEventForm,
  useEventStore,
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarColor,
  type EventCalendarController,
  type EventCalendarDayHeaderProps,
  type EventCalendarLabels,
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
  type EventCalendarProps,
  type EventCalendarRenderEventProps,
  type EventCalendarTimeLabelProps,
  type EventCalendarView,
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
  type EventDragSourceProps,
  type EventNotice,
  type EventStore,
  type SaveResult,
}
