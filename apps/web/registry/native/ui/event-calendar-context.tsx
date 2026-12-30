// What the parts around an Event Calendar or a Resource Timeline share: the
// controller, where an open panel points, and which parts an app has placed.
import * as React from "react"
import { AccessibilityInfo } from "react-native"

import { createNextDraft } from "@/registry/fabricator/shared/hooks/use-event-commands"
import {
  createItemDraft,
  type EventViewController,
} from "@/registry/fabricator/shared/hooks/use-event-store"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
  fromWallParts,
  getEventTimes,
  getWallParts,
  setEventTimes,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { ChipPaletteProvider } from "@/registry/native/ui/event-calendar-event"

/** Where a panel points, in window points. */
type EventPanelAnchor = { x: number; y: number; width: number; height: number }

type EventPanelResource = { id: string; title: string; editable?: boolean }

type EventPanelsUi<TData> = {
  calendar: EventViewController<TData>
  /** Where the open panel points; the top middle when unset. */
  anchor: EventPanelAnchor | null
  setAnchor: (anchor: EventPanelAnchor | null) => void
  /** The full form for the open draft or event. */
  isFormOpen: boolean
  setFormOpen: (open: boolean) => void
  /** Whether a short form is placed, so a new event starts in it. */
  hasQuickCreate: boolean
  /** Says the short form is here; returns what takes it back. */
  registerQuickCreate: () => () => void
}

type EventPanelsOptions<TData> = {
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** The rows an event can take, offered in the form. */
  resources?: readonly EventPanelResource[]
  /** What a row is called: "Room". */
  resourceLabel?: string
  /** Why an event can't be saved where it is, or nothing when it can. */
  getConflict?: (
    next: CalendarEvent<TData>,
    previous?: CalendarEvent<TData>
  ) => string | undefined
}

type EventPanelsValue<TData> = EventPanelsUi<TData> & EventPanelsOptions<TData>

const EventPanelsContext =
  React.createContext<EventPanelsValue<unknown> | null>(null)

class EventCalendarContextError extends Error {
  constructor(part: string) {
    super(`${part} needs a \`calendar\` prop or an <EventCalendar> around it.`)
    this.name = "EventCalendarContextError"
  }
}

// One view's parts share its event type, which a context can't carry: the
// root puts its controller in, and its own parts read the same type back.
function useEventPanels<TData>(part: string) {
  const context = React.use(EventPanelsContext)
  if (!context) throw new EventCalendarContextError(part)
  return context as EventPanelsValue<TData>
}

/** The controller from a `calendar` prop, or from the nearest calendar. */
function useCalendarPart<TData>(
  part: string,
  calendar: EventViewController<TData> | undefined
) {
  const context = React.use(EventPanelsContext)
  if (calendar) return calendar
  if (!context) throw new EventCalendarContextError(part)
  return context.calendar as EventViewController<TData>
}

// Every calendar and timeline on the screen, so something outside all of them
// can still go into one.
const shownCalendars = new Set<React.RefObject<EventViewController<unknown>>>()

/** Where an item goes when no calendar is named: the first one on the screen. */
function getFirstCalendar() {
  return [...shownCalendars][0]?.current
}

/** The panels' state for one view. */
function useEventPanelsUi<TData>(
  calendar: EventViewController<TData>
): EventPanelsUi<TData> {
  const [anchor, setAnchor] = React.useState<EventPanelAnchor | null>(null)
  const [quickCreates, setQuickCreates] = React.useState(0)
  const registerQuickCreate = React.useCallback(() => {
    setQuickCreates((count) => count + 1)
    return () => setQuickCreates((count) => count - 1)
  }, [])
  const hasQuickCreate = quickCreates > 0

  const latest = React.useRef(calendar)
  React.useLayoutEffect(() => {
    latest.current = calendar
  })
  React.useEffect(() => {
    // The screen's list doesn't know what each calendar's events hold.
    const shown = latest as unknown as React.RefObject<
      EventViewController<unknown>
    >
    shownCalendars.add(shown)
    return () => {
      shownCalendars.delete(shown)
    }
  }, [])

  // Whoever put something in the hand, a list or an app's own button, says
  // how to put it down.
  const { grabbed, labels, panel } = calendar
  const inHand = grabbed?.isPointer ? undefined : grabbed?.event
  React.useEffect(() => {
    if (!inHand) return
    AccessibilityInfo.announceForAccessibility(labels.tapToPlace(inHand.title))
  }, [inHand, labels])

  // Without a short form, a new event opens the full one.
  const isFormOpen =
    panel?.kind === "edit" ||
    (panel?.kind === "create" && (panel.isFull === true || !hasQuickCreate))

  return React.useMemo(
    () => ({
      calendar,
      anchor,
      setAnchor,
      isFormOpen,
      setFormOpen: calendar.setFullForm,
      hasQuickCreate,
      registerQuickCreate,
    }),
    [anchor, calendar, hasQuickCreate, isFormOpen, registerQuickCreate]
  )
}

function EventPanelsProvider<TData>({
  ui,
  children,
  renderDraftNotice,
  resources,
  resourceLabel,
  getConflict,
}: EventPanelsOptions<TData> & {
  ui: EventPanelsUi<TData>
  children?: React.ReactNode
}) {
  const value = React.useMemo(
    () => ({ ...ui, renderDraftNotice, resources, resourceLabel, getConflict }),
    [getConflict, renderDraftNotice, resourceLabel, resources, ui]
  )
  return (
    <EventPanelsContext value={value as EventPanelsValue<unknown>}>
      <ChipPaletteProvider>{children}</ChipPaletteProvider>
    </EventPanelsContext>
  )
}

/**
 * Portalled content leaves the React tree, so a panel gives its parts the
 * calendar again, read before the portal, and the chip colours with it. The
 * overlay itself carries the density and the words.
 */
function PanelScope({
  value,
  children,
}: {
  value: EventPanelsValue<unknown> | null
  children?: React.ReactNode
}) {
  return (
    <EventPanelsContext value={value}>
      <ChipPaletteProvider>{children}</ChipPaletteProvider>
    </EventPanelsContext>
  )
}

/** The controller of the calendar or timeline around a part of yours. */
function useEventCalendarContext<TData = unknown>() {
  return useEventPanels<TData>("useEventCalendarContext").calendar
}

/** What a menu or a toolbar of yours can offer: the commands on a surface. */
function useCommands<TData = unknown>(
  surface: string,
  event?: CalendarEvent<TData>
) {
  const calendar = useEventCalendarContext<TData>()
  return calendar.getCommands(surface, { event })
}

/** Where a tap landed on a grid; `allDay` where it shows no hours. */
type EventTapPlace = { start: Date; allDay: boolean }

/** An event on another day or at another time, still as long as it was. */
function moveEventTo<TData>(
  event: CalendarEvent<TData>,
  place: EventTapPlace,
  timeZone?: string
) {
  const times = getEventTimes(event, timeZone)
  const day = getWallParts(place.start, timeZone)
  // An all-day event keeps to days, and a month's day keeps the hour.
  const time = times.allDay
    ? "00:00"
    : place.allDay
      ? getWallParts(times.start, timeZone).time
      : day.time
  const start = fromWallParts({ ...day, time }, timeZone)
  const end = new Date(+start + (+times.end - +times.start))
  return setEventTimes(event, { start, end, allDay: times.allDay }, timeZone)
}

/**
 * Puts down what's in the hand, where a tap landed or where it already
 * shows. `false` with an empty hand, so the tap means something else.
 */
function dropGrabbed<TData>(
  calendar: EventViewController<TData>,
  place?: EventTapPlace
) {
  const { grabbed, timeZone } = calendar
  if (!grabbed) return false
  const { event, item, kind, preview } = grabbed
  const details = { source: "pointer", surface: "grid" } as const
  calendar.cancelGrab()
  if (kind === "move") {
    const next = place ? moveEventTo(event, place, timeZone) : preview
    if (next !== event) calendar.runCommand("move", { event, next, ...details })
    return true
  }
  if (item) {
    const next = place
      ? { ...createItemDraft(item, { ...place, calendar }), id: event.id }
      : preview
    calendar.runCommand("place", { item, next, ...details })
  }
  return true
}

/** A draft at the next slot of the shown range, as Create does. */
function startCreateAtNextSlot<TData>(calendar: EventViewController<TData>) {
  calendar.startCreate(createNextDraft(calendar))
}

function describeEventTime<TData>(
  calendar: EventViewController<TData>,
  event: CalendarEvent<TData>
) {
  const times = getEventTimes(event, calendar.timeZone)
  const options = getFormatOptions(calendar)
  return `${formatEventDay(times.start, options)}, ${formatEventTimeRange(times, options)}`
}

/** How a calendar writes days and times. */
function getFormatOptions<TData>({
  labels,
  locale,
  settings,
  timeZone,
}: Pick<
  EventViewController<TData>,
  "labels" | "locale" | "settings" | "timeZone"
>) {
  return {
    locale,
    timeZone,
    hourCycle: settings.hourCycle,
    allDayText: labels.allDay,
  }
}

export {
  describeEventTime,
  dropGrabbed,
  getFirstCalendar,
  EventPanelsContext,
  EventPanelsProvider,
  getFormatOptions,
  PanelScope,
  startCreateAtNextSlot,
  useCalendarPart,
  useCommands,
  useEventCalendarContext,
  useEventPanels,
  useEventPanelsUi,
  type EventPanelAnchor,
  type EventPanelResource,
  type EventPanelsOptions,
  type EventPanelsUi,
  type EventTapPlace,
}
