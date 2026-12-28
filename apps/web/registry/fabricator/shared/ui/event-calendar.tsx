"use client"

// The Event Calendar: a Google Calendar-class scheduler on FullCalendar 7.
// `<EventCalendar events={events} onEventChange={(change) =>
// setEvents(change.apply)} />` draws the header, the grid and every panel,
// and turns on creating, moving, resizing, editing, deleting, undo and the
// keyboard. Compose the parts with `useEventCalendar` to place them yourself:
// the mini month and the calendar list in a sidebar, a custom header.
import * as React from "react"
import { cn } from "cn"

import {
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarController,
  type EventStore,
  useEventCalendar,
  type UseEventCalendarOptions,
  useEventStore,
} from "@/registry/bases/__base__/hooks/use-event-calendar"
import {
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
} from "@/registry/bases/__base__/lib/event-calendar-loader"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
  type EventCalendarView,
  getKeyboardNudge,
  getShortcut,
  nudgeEvent,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  type Density,
  DensityProvider,
} from "@/registry/bases/__base__/ui/density"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { EventCalendarAgenda } from "@/registry/bases/__base__/ui/event-calendar-agenda"
import {
  EventCalendarEngine,
  type EventCalendarEngineProps,
  type EventCalendarRenderEventProps,
} from "@/registry/bases/__base__/ui/event-calendar-engine"
import { EventCalendarEvent } from "@/registry/bases/__base__/ui/event-calendar-event"
import {
  describeEventTime,
  EventCalendarCreateButton,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarEventMenu,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  EventPanels,
  EventPanelsProvider,
  findEventElement,
  startCreateAtNextSlot,
  TEXT_FIELDS,
  useEventPanels,
  useEventPanelsUi,
} from "@/registry/bases/__base__/ui/event-calendar-panels"

// --- Context -----------------------------------------------------------------

/** What the grid needs beyond the panels' own context. */
type EventCalendarUi<TData> = {
  calendar: EventCalendarController<TData>
  /** The event the keyboard picked up, where it is now. */
  grabbed?: { event: CalendarEvent<TData>; preview: CalendarEvent<TData> }
  renderEvent?: EventCalendarEngineProps<TData>["renderEvent"]
  fullCalendar?: EventCalendarEngineProps<TData>["fullCalendar"]
}

const EventCalendarContext =
  React.createContext<EventCalendarUi<unknown> | null>(null)

class EventCalendarContentError extends Error {
  constructor() {
    super("EventCalendarContent needs an <EventCalendar> around it.")
    this.name = "EventCalendarContentError"
  }
}

// --- Root --------------------------------------------------------------------

type EventCalendarOwnProps<TData> = {
  /** A controller from `useEventCalendar`, to share it with parts outside. */
  calendar?: EventCalendarController<TData>
  /** `card` (default) sits on its own surface; `flat` on the page. */
  variant?: "card" | "flat"
  /** `sm` and `lg` set the compact and spacious densities. */
  size?: "sm" | "default" | "lg"
  /** Replaces the event chip; `EventCalendarEvent` is there to reuse. */
  renderEvent?: (props: EventCalendarRenderEventProps<TData>) => React.ReactNode
  /** Optional feedback below the selected slot in quick create. */
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Web only: FullCalendar options merged last. */
  fullCalendar?: EventCalendarEngineProps<TData>["fullCalendar"]
  /** Keyboard shortcuts in the calendar (default) or off. */
  shortcuts?: boolean
}

type EventCalendarProps<TData = unknown> = UseEventCalendarOptions<TData> &
  EventCalendarOwnProps<TData> &
  Omit<
    React.ComponentProps<"div">,
    keyof UseEventCalendarOptions<TData> | keyof EventCalendarOwnProps<TData>
  >

const SIZE_DENSITY: Record<"sm" | "lg", Density> = {
  sm: "compact",
  lg: "spacious",
}

function EventCalendar<TData = unknown>(props: EventCalendarProps<TData>) {
  if (props.calendar) {
    return <EventCalendarFrame {...props} calendar={props.calendar} />
  }
  return <EventCalendarWithController {...props} />
}

function EventCalendarWithController<TData>({
  store,
  events,
  defaultEvents,
  load,
  onEventChange,
  onEventOpen,
  onRangeChange,
  calendars,
  view,
  defaultView,
  onViewChange,
  views,
  days,
  date,
  defaultDate,
  onDateChange,
  settings,
  defaultSettings,
  onSettingsChange,
  timeZone,
  locale,
  businessHours,
  continuous,
  editable,
  createId,
  ...props
}: EventCalendarProps<TData>) {
  const calendar = useEventCalendar<TData>({
    store,
    events,
    defaultEvents,
    load,
    onEventChange,
    onEventOpen,
    onRangeChange,
    calendars,
    view,
    defaultView,
    onViewChange,
    views,
    days,
    date,
    defaultDate,
    onDateChange,
    settings,
    defaultSettings,
    onSettingsChange,
    timeZone,
    locale,
    businessHours,
    continuous,
    editable,
    createId,
  })
  return <EventCalendarFrame {...props} calendar={calendar} />
}

const COMPACT_WIDTH = 640

function EventCalendarFrame<TData>({
  calendar,
  variant = "card",
  size = "default",
  renderEvent,
  renderDraftNotice,
  fullCalendar,
  shortcuts = true,
  className,
  children,
  onKeyDown,
  ...props
}: EventCalendarOwnProps<TData> &
  React.ComponentProps<"div"> & { calendar: EventCalendarController<TData> }) {
  const panels = useEventPanelsUi<TData>(calendar)
  const { rootRef, setFormOpen, setHelpOpen } = panels
  const [grabbed, setGrabbed] =
    React.useState<EventCalendarUi<TData>["grabbed"]>()
  const [announcement, setAnnouncement] = React.useState("")
  const { setCompact } = calendar

  // Before the first paint: a phone would otherwise draw the wide layout
  // first and swap it.
  React.useLayoutEffect(() => {
    const element = rootRef.current
    if (!element) return
    const measure = () => setCompact(element.clientWidth < COMPACT_WIDTH)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [rootRef, setCompact])

  const ui = React.useMemo<EventCalendarUi<TData>>(
    () => ({ calendar, grabbed, renderEvent, fullCalendar }),
    [calendar, fullCalendar, grabbed, renderEvent]
  )

  // The moved event keeps focus: FullCalendar redraws an event whose times
  // change, which drops the focus it had.
  const [focusId, setFocusId] = React.useState<string>()
  const rangeKey = `${calendar.view}:${+calendar.range.start}`
  const [focusRange, setFocusRange] = React.useState(rangeKey)
  if (focusRange !== rangeKey) {
    setFocusRange(rangeKey)
    setFocusId(undefined)
  }
  React.useLayoutEffect(() => {
    if (!focusId) return
    const active = document.activeElement
    const root = rootRef.current
    if (active && active !== document.body && !root?.contains(active)) return
    const target = findEventElement(root ?? null, focusId)
    if (target && target !== active) target.focus({ preventScroll: true })
  }, [focusId, grabbed, calendar.visibleEvents, rootRef])

  // Keys on a focused or picked-up event run before FullCalendar's own,
  // which takes Space and Enter to open the event.
  const handleEventKeys = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    const target = keyboard.target
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return
    const { settings, view, timeZone } = calendar
    const handled = () => {
      keyboard.preventDefault()
      keyboard.stopPropagation()
    }

    // A picked-up event: arrows move it, Shift resizes, Enter drops it.
    if (grabbed) {
      if (keyboard.key === "Escape") {
        handled()
        setGrabbed(undefined)
        setAnnouncement("Move cancelled")
        return
      }
      if (keyboard.key === "Enter" || keyboard.key === " ") {
        handled()
        setGrabbed(undefined)
        calendar.updateEvent(grabbed.event, grabbed.preview, { reason: "move" })
        return
      }
      const nudge = getKeyboardNudge(
        keyboard.key,
        keyboard,
        view,
        settings.slotMinutes
      )
      if (!nudge) return
      handled()
      const preview = nudgeEvent(
        grabbed.preview,
        nudge,
        timeZone,
        settings.slotMinutes
      )
      setGrabbed({ event: grabbed.event, preview })
      setAnnouncement(describeEventTime(calendar, preview))
      return
    }

    const focused = findFocusedEvent(calendar, target)
    if (!focused || !calendar.canEdit(focused)) return
    if (keyboard.key === " ") {
      handled()
      setFocusId(focused.id)
      setGrabbed({ event: focused, preview: focused })
      setAnnouncement(
        `Picked up ${focused.title || "event"}. Arrows move it, Shift with up or down changes its length, Enter drops it, Escape cancels.`
      )
      return
    }
    if (keyboard.key === "Delete" || keyboard.key === "Backspace") {
      handled()
      calendar.deleteEvent(focused)
      return
    }
    if (keyboard.key === "e") {
      handled()
      calendar.editEvent(focused)
      setFormOpen(true)
    }
  }

  const handleKeyDown = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(keyboard)
    if (keyboard.defaultPrevented || !shortcuts) return
    const target = keyboard.target
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return

    const shortcut = getShortcut(keyboard.key, keyboard)
    if (!shortcut) return
    keyboard.preventDefault()
    switch (shortcut.kind) {
      case "view":
        if (calendar.views.includes(shortcut.view))
          calendar.setView(shortcut.view)
        break
      case "today":
        calendar.today()
        break
      case "next":
        calendar.next()
        break
      case "previous":
        calendar.previous()
        break
      case "create":
        startCreateAtNextSlot(calendar)
        setFormOpen(true)
        break
      case "help":
        setHelpOpen(true)
        break
      case "undo":
        calendar.undo()
        break
      case "redo":
        calendar.redo()
        break
    }
    // A new view or range redraws the grid, and the element that had focus
    // may go with it; the calendar keeps it, so the next key still lands.
    requestAnimationFrame(() => {
      const root = rootRef.current
      if (root && !root.contains(document.activeElement)) {
        root.focus({ preventScroll: true })
      }
    })
  }

  const frame = (
    <EventPanelsProvider ui={panels} renderDraftNotice={renderDraftNotice}>
      <EventCalendarContext.Provider value={ui as EventCalendarUi<unknown>}>
        <div
          ref={rootRef}
          tabIndex={-1}
          data-slot="event-calendar"
          data-variant={variant}
          data-view={calendar.view}
          data-compact={calendar.isCompact || undefined}
          className={cn(
            "cn-event-calendar group/event-calendar flex flex-col",
            className
          )}
          onKeyDownCapture={handleEventKeys}
          onKeyDown={handleKeyDown}
          {...props}
        >
          {children ?? (
            <>
              <EventCalendarHeader />
              <EventCalendarContent />
            </>
          )}
          <EventPanels />
          <div aria-live="polite" className="sr-only">
            {announcement}
          </div>
        </div>
      </EventCalendarContext.Provider>
    </EventPanelsProvider>
  )
  if (size === "default") return frame
  return <DensityProvider density={SIZE_DENSITY[size]}>{frame}</DensityProvider>
}

function findFocusedEvent<TData>(
  calendar: EventCalendarController<TData>,
  target: HTMLElement
) {
  const chip =
    target.closest<HTMLElement>("[data-event-id]") ??
    target.querySelector<HTMLElement>("[data-event-id]")
  const id = chip?.dataset.eventId
  if (!id) return undefined
  return calendar.visibleEvents.find((event) => event.id === id)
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

function EventCalendarContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const ui = React.useContext(EventCalendarContext)
  const { isMounted, setAnchor } = useEventPanels("EventCalendarContent")
  // The chip under a right-click names itself before the menu opens; a
  // right-click on empty time opens nothing.
  const menuTarget = React.useRef<CalendarEvent>(undefined)
  const [menuEvent, setMenuEvent] = React.useState<CalendarEvent>()
  const rememberMenuTarget = React.useCallback((event: CalendarEvent) => {
    menuTarget.current = event
  }, [])
  if (!ui) throw new EventCalendarContentError()
  const { calendar, grabbed } = ui
  const draft =
    calendar.panel?.kind === "create" ? calendar.panel.event : undefined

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
      {calendar.isLoading ? (
        <div
          aria-hidden
          className="cn-event-calendar-loading absolute inset-x-0 top-0 z-10"
        />
      ) : null}
      {calendar.hasLoadError ? (
        <div role="alert" className="cn-event-calendar-error flex items-center">
          <span className="min-w-0 flex-1">
            Some events couldn&apos;t load.
          </span>
          <Button variant="outline" size="sm" onClick={() => calendar.retry()}>
            Try again
          </Button>
        </div>
      ) : null}
      {!isMounted ? (
        <div className="cn-event-calendar-placeholder min-h-0 flex-1" />
      ) : calendar.view === "agenda" ? (
        <EventCalendarAgenda
          calendar={calendar}
          className="min-h-0 flex-1"
          onEventSelect={(event, element) => {
            setAnchor(element)
            calendar.openEvent(event)
          }}
          empty={<EventCalendarEmpty />}
        />
      ) : (
        <ContextMenu
          open={menuEvent !== undefined}
          onOpenChange={(open) => {
            if (open && menuTarget.current) setMenuEvent(menuTarget.current)
            if (!open) {
              menuTarget.current = undefined
              setMenuEvent(undefined)
            }
          }}
        >
          <ContextMenuTrigger
            render={<div className="flex min-h-0 flex-1 flex-col" />}
          >
            <EventCalendarEngine
              calendar={calendar}
              renderEvent={ui.renderEvent}
              fullCalendar={ui.fullCalendar}
              draft={draft}
              preview={grabbed?.preview}
              onAnchor={setAnchor}
              onEventMenu={rememberMenuTarget}
            />
          </ContextMenuTrigger>
          {menuEvent ? <EventCalendarEventMenu event={menuEvent} /> : null}
        </ContextMenu>
      )}
    </div>
  )
}

function EventCalendarEmpty({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const context = React.useContext(EventCalendarContext)
  const calendar = context?.calendar
  return (
    <Empty
      data-slot="event-calendar-empty"
      className={cn("cn-event-calendar-empty", className)}
      {...props}
    >
      <EmptyHeader>
        <EmptyTitle>No events</EmptyTitle>
        <EmptyDescription>Nothing is planned in this period.</EmptyDescription>
      </EmptyHeader>
      {calendar?.isEditable ? (
        <EmptyContent>
          <Button
            variant="outline"
            onClick={() => calendar && startCreateAtNextSlot(calendar)}
          >
            Create an event
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  )
}

export {
  EventCalendar,
  EventCalendarAgenda,
  EventCalendarContent,
  EventCalendarCreateButton,
  EventCalendarEmpty,
  EventCalendarEvent,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarHeader,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
  useEventCalendar,
  useEventStore,
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarColor,
  type EventCalendarController,
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
  type EventCalendarProps,
  type EventCalendarRenderEventProps,
  type EventCalendarView,
  type EventStore,
}
