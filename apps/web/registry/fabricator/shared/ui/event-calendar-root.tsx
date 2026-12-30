"use client"

// The Event Calendar without its pieces: the controller, the keyboard, the
// focus and the words every part inside reads. `EventCalendar` is this with
// the header, the grid and every panel in it; use the root by itself to place
// only the pieces you want.
import * as React from "react"
import { cn } from "cn"

import {
  type EventCalendarController,
  useEventCalendar,
  type UseEventCalendarOptions,
} from "@/registry/bases/__base__/hooks/use-event-calendar"
import { EVENT_CALENDAR_LABELS } from "@/registry/bases/__base__/lib/event-calendar-labels"
import {
  type CalendarEvent,
  getKeyboardNudge,
  nudgeEvent,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { LocaleProvider, translate } from "@/registry/bases/__base__/lib/locale"
import {
  type Density,
  DensityProvider,
} from "@/registry/bases/__base__/ui/density"
import {
  describeEventTime,
  EventPanelsProvider,
  findEventElement,
  getElementEventId,
  TEXT_FIELDS,
  useEventPanelsUi,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import {
  type EventCalendarEngineProps,
  type EventCalendarRenderEventProps,
} from "@/registry/bases/__base__/ui/event-calendar-engine"

// --- Context -----------------------------------------------------------------

/** What the grid needs beyond the panels' own context. */
type EventCalendarUi<TData> = {
  calendar: EventCalendarController<TData>
} & Pick<
  EventCalendarEngineProps<TData>,
  "fullCalendar" | "renderDayHeader" | "renderEvent" | "renderTimeLabel"
>

const EventCalendarContext =
  React.createContext<EventCalendarUi<unknown> | null>(null)

class EventCalendarContentError extends Error {
  constructor() {
    super("EventCalendarContent needs an <EventCalendar> around it.")
    this.name = "EventCalendarContentError"
  }
}

function useEventCalendarUi() {
  const ui = React.useContext(EventCalendarContext)
  if (!ui) throw new EventCalendarContentError()
  return ui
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
  /** Replaces what's over a day's column: its weekday and number. */
  renderDayHeader?: EventCalendarEngineProps<TData>["renderDayHeader"]
  /** Replaces the hour beside the grid. */
  renderTimeLabel?: EventCalendarEngineProps<TData>["renderTimeLabel"]
  /**
   * Replaces the menu of a right-clicked event. Return a `ContextMenuContent`
   * of yours, `EventCalendarEventMenu` with more items in it, or nothing.
   */
  renderEventMenu?: (event: CalendarEvent<TData>) => React.ReactNode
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

/** The calendar's frame and behavior, with nothing drawn in it. */
function EventCalendarRoot<TData = unknown>(props: EventCalendarProps<TData>) {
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
  onNotice,
  panel,
  onPanelChange,
  selectedIds,
  commands,
  labels,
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
    onNotice,
    panel,
    onPanelChange,
    selectedIds,
    commands,
    labels,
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

/** An event in the hand where the arrows put it, and what a key says aloud. */
function useCalendarKeys<TData>(
  calendar: EventCalendarController<TData>,
  rootRef: React.RefObject<HTMLDivElement | null>,
  setAnchor: (element: HTMLElement | null) => void
) {
  const { grabbed, labels } = calendar
  const [announcement, setAnnouncement] = React.useState("")

  // The moved event keeps focus: FullCalendar redraws an event whose times
  // change, which drops the focus it had.
  const [focusId, setFocusId] = React.useState<string>()
  const rangeKey = `${calendar.view}:${+calendar.range.start}`
  const [focusRange, setFocusRange] = React.useState(rangeKey)
  if (focusRange !== rangeKey) {
    setFocusRange(rangeKey)
    setFocusId(undefined)
  }

  // Whoever put it in the hand, a key, a menu or an app's own button, the
  // first thing said is how to move it, and then where it is.
  const [told, setTold] = React.useState(grabbed)
  if (told !== grabbed) {
    setTold(grabbed)
    if (grabbed && !grabbed.isPointer) {
      const { event, kind, preview } = grabbed
      if (kind === "move") setFocusId(event.id)
      setAnnouncement(
        preview !== event
          ? describeEventTime(calendar, preview)
          : kind === "place"
            ? labels.placing(event.title)
            : labels.pickedUp(event.title)
      )
    }
  }

  React.useLayoutEffect(() => {
    if (!focusId) return
    const active = document.activeElement
    const root = rootRef.current
    if (active && active !== document.body && !root?.contains(active)) return
    const target = findEventElement(root, focusId)
    if (target && target !== active) target.focus({ preventScroll: true })
  }, [focusId, grabbed, calendar.visibleEvents, rootRef])

  // Something from outside takes the keys while it's placed. Put back, it
  // returns the focus to where it came from.
  const cameFrom = React.useRef<Element | null>(null)
  const isPlacing = grabbed?.kind === "place" && !grabbed.isPointer
  React.useLayoutEffect(() => {
    const root = rootRef.current
    const active = document.activeElement
    if (isPlacing) {
      cameFrom.current = active
      root?.focus({ preventScroll: true })
      return
    }
    const before = cameFrom.current
    cameFrom.current = null
    if (before instanceof HTMLElement && root?.contains(active))
      before.focus({ preventScroll: true })
  }, [isPlacing, rootRef])

  /** Arrows move what's in the hand, Shift resizes it, Enter drops it. */
  const handleGrab = (keyboard: React.KeyboardEvent) => {
    if (!grabbed) return false
    const { event, item, kind, preview } = grabbed
    const { settings, timeZone, view } = calendar
    if (keyboard.key === "Escape") {
      calendar.cancelGrab()
      setAnnouncement(labels.moveCancelled)
      return true
    }
    if (keyboard.key === "Enter" || keyboard.key === " ") {
      // Still held from picking it up.
      if (keyboard.repeat) return true
      calendar.cancelGrab()
      if (kind === "place") {
        // The focus goes with it: the list it came from may drop its item.
        cameFrom.current = null
        setFocusId(preview.id)
      }
      const isResize =
        kind === "move" &&
        preview.start === event.start &&
        preview.end !== event.end
      calendar.runCommand(
        kind === "place" ? "place" : isResize ? "resize" : "move",
        {
          ...(kind === "place" ? { item } : { event }),
          next: preview,
          source: "key",
          surface: "grid",
        }
      )
      return true
    }
    const nudge = getKeyboardNudge(
      keyboard.key,
      keyboard,
      view,
      settings.slotMinutes
    )
    if (!nudge) return false
    const isAllowed =
      kind === "place" ||
      calendar.canRunCommand(nudge.resize ? "resize" : "move", {
        event,
        source: "key",
        surface: "grid",
      })
    if (isAllowed) {
      calendar.setGrabbed({
        ...grabbed,
        preview: nudgeEvent(preview, nudge, timeZone, settings.slotMinutes),
      })
    }
    return true
  }

  // Keys on a focused or picked-up event run before FullCalendar's own,
  // which takes Space and Enter to open the event.
  const handleKeyDownCapture = (
    keyboard: React.KeyboardEvent<HTMLDivElement>
  ) => {
    const { target } = keyboard
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return
    const run = () => {
      if (grabbed) return handleGrab(keyboard)
      const id = getElementEventId(target, rootRef.current)
      const event = calendar.visibleEvents.find((item) => item.id === id)
      if (!event) return false
      const command = calendar.runShortcut(keyboard, {
        event,
        source: "key",
        surface: "grid",
      })
      if (command === undefined) return false
      // Where a panel this key opened points.
      setAnchor(findEventElement(rootRef.current, event.id))
      return true
    }
    if (!run()) return
    keyboard.preventDefault()
    keyboard.stopPropagation()
  }

  return { announcement, handleKeyDownCapture }
}

function EventCalendarFrame<TData>({
  calendar,
  variant = "card",
  size = "default",
  renderEvent,
  renderDayHeader,
  renderTimeLabel,
  renderDraftNotice,
  renderEventMenu,
  fullCalendar,
  shortcuts = true,
  className,
  children,
  onKeyDown,
  ...props
}: EventCalendarOwnProps<TData> &
  React.ComponentProps<"div"> & { calendar: EventCalendarController<TData> }) {
  const panels = useEventPanelsUi<TData>(calendar)
  const { rootRef, setAnchor } = panels
  const { labels, setCompact } = calendar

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
    () => ({
      calendar,
      fullCalendar,
      renderDayHeader,
      renderEvent,
      renderTimeLabel,
    }),
    [calendar, fullCalendar, renderDayHeader, renderEvent, renderTimeLabel]
  )
  const { announcement, handleKeyDownCapture } = useCalendarKeys(
    calendar,
    rootRef,
    setAnchor
  )

  const handleKeyDown = (keyboard: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(keyboard)
    if (keyboard.defaultPrevented || !shortcuts) return
    const target = keyboard.target
    if (!(target instanceof HTMLElement) || target.closest(TEXT_FIELDS)) return
    if (calendar.runShortcut(keyboard) === undefined) return
    keyboard.preventDefault()
    // A new view or range redraws the grid, and the element that had focus
    // may go with it; the calendar keeps it, so the next key still lands.
    requestAnimationFrame(() => {
      const root = rootRef.current
      if (root && !root.contains(document.activeElement)) {
        root.focus({ preventScroll: true })
      }
    })
  }

  // The words of this calendar reach every part in it, an app's own included.
  const words = React.useMemo(
    () => [translate(EVENT_CALENDAR_LABELS, labels)],
    [labels]
  )
  const shortcutRows = React.useMemo(
    () => ({
      "pick-up": [{ keys: ["Shift", "↑↓"], label: labels.changeLength }],
    }),
    [labels]
  )

  const frame = (
    <LocaleProvider locale={calendar.locale} labels={words}>
      <EventPanelsProvider
        ui={panels}
        renderDraftNotice={renderDraftNotice}
        renderEventMenu={renderEventMenu}
        shortcutRows={shortcutRows}
      >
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
            onKeyDownCapture={handleKeyDownCapture}
            onKeyDown={handleKeyDown}
            {...props}
          >
            {children}
            <div aria-live="polite" className="sr-only">
              {announcement}
            </div>
          </div>
        </EventCalendarContext.Provider>
      </EventPanelsProvider>
    </LocaleProvider>
  )
  if (size === "default") return frame
  return <DensityProvider density={SIZE_DENSITY[size]}>{frame}</DensityProvider>
}

export {
  EventCalendarContext,
  EventCalendarRoot,
  useEventCalendarUi,
  type EventCalendarProps,
  type EventCalendarUi,
}
