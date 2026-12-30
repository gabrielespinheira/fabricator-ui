"use client"

// What the parts around an Event Calendar or a Resource Timeline share: the
// controller, where an open panel points, and which parts an app has placed.
import * as React from "react"

import {
  createNextDraft,
  isApplePlatform,
} from "@/registry/bases/__base__/hooks/use-event-commands"
import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
} from "@/registry/bases/__base__/lib/event-calendar-model"

type EventPanelResource = { id: string; title: string; editable?: boolean }

type EventPanelsUi<TData> = {
  calendar: EventViewController<TData>
  rootRef: React.RefObject<HTMLDivElement | null>
  /** The element the open panel points at. */
  anchor: HTMLElement | null
  setAnchor: (element: HTMLElement | null) => void
  /** The full form for the open draft or event. */
  isFormOpen: boolean
  setFormOpen: (open: boolean) => void
  isHelpOpen: boolean
  setHelpOpen: (open: boolean) => void
  isMounted: boolean
  /** Whether a short form is placed, so a new event starts in it. */
  hasQuickCreate: boolean
  /** Says the short form is here; returns what takes it back. */
  registerQuickCreate: () => () => void
}

/** A row of the shortcuts list. */
type EventShortcutRow = { keys: readonly string[]; label: string }

type EventPanelsOptions<TData> = {
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Replaces the menu of a right-clicked event; nothing means no menu. */
  renderEventMenu?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Where a panel opens beside its event; a wide bar wants it below. */
  panelSide?: "right" | "bottom"
  /** Rows for the shortcuts list besides the commands', by the id they follow. */
  shortcutRows?: Readonly<Record<string, readonly EventShortcutRow[]>>
  /** Replaces the whole shortcuts list. */
  shortcuts?: readonly EventShortcutRow[]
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

const EventPanelsContext = React.createContext<
  (EventPanelsUi<unknown> & EventPanelsOptions<unknown>) | null
>(null)

class EventCalendarContextError extends Error {
  constructor(part: string) {
    super(`${part} needs a \`calendar\` prop or an <EventCalendar> around it.`)
    this.name = "EventCalendarContextError"
  }
}

function useEventPanels<TData>(part: string) {
  const context = React.useContext(EventPanelsContext)
  if (!context) throw new EventCalendarContextError(part)
  return context as EventPanelsUi<TData> & EventPanelsOptions<TData>
}

/** The controller from a `calendar` prop, or from the nearest calendar. */
function useCalendarPart<TData>(
  part: string,
  calendar: EventViewController<TData> | undefined
) {
  const context = React.useContext(EventPanelsContext)
  const resolved = calendar ?? (context?.calendar as EventViewController<TData>)
  if (!resolved) throw new EventCalendarContextError(part)
  return resolved
}

const subscribeToNothing = () => () => {}

/** Whether shortcuts read ⌘ or Ctrl. The server draws Apple's keys. */
function useApplePlatform() {
  return React.useSyncExternalStore(
    subscribeToNothing,
    isApplePlatform,
    () => true
  )
}

/** The panels' state for one view; its root takes `rootRef`. */
function useEventPanelsUi<TData>(
  calendar: EventViewController<TData>
): EventPanelsUi<TData> {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
  const [quickCreates, setQuickCreates] = React.useState(0)
  const registerQuickCreate = React.useCallback(() => {
    setQuickCreates((count) => count + 1)
    return () => setQuickCreates((count) => count - 1)
  }, [])
  const hasQuickCreate = quickCreates > 0
  // A grid depends on today and the device's zone, so it draws after
  // hydration; the server sends the frame.
  const isMounted = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  const { panel } = calendar
  // Without a short form, a new event opens the full one.
  const isFormOpen =
    panel?.kind === "edit" ||
    (panel?.kind === "create" && (panel.isFull === true || !hasQuickCreate))

  return React.useMemo(
    () => ({
      calendar,
      rootRef,
      anchor,
      setAnchor,
      isFormOpen,
      setFormOpen: calendar.setFullForm,
      isHelpOpen: calendar.isHelpOpen,
      setHelpOpen: calendar.setHelpOpen,
      isMounted,
      hasQuickCreate,
      registerQuickCreate,
    }),
    [
      anchor,
      calendar,
      hasQuickCreate,
      isFormOpen,
      isMounted,
      registerQuickCreate,
    ]
  )
}

function EventPanelsProvider<TData>({
  ui,
  children,
  renderDraftNotice,
  renderEventMenu,
  panelSide,
  shortcutRows,
  shortcuts,
  resources,
  resourceLabel,
  getConflict,
}: EventPanelsOptions<TData> & {
  ui: EventPanelsUi<TData>
  children?: React.ReactNode
}) {
  const value = React.useMemo(
    () => ({
      ...ui,
      renderDraftNotice,
      renderEventMenu,
      panelSide,
      shortcutRows,
      shortcuts,
      resources,
      resourceLabel,
      getConflict,
    }),
    [
      getConflict,
      panelSide,
      renderDraftNotice,
      renderEventMenu,
      resourceLabel,
      resources,
      shortcutRows,
      shortcuts,
      ui,
    ]
  )
  return (
    <EventPanelsContext.Provider
      value={value as EventPanelsUi<unknown> & EventPanelsOptions<unknown>}
    >
      {children}
    </EventPanelsContext.Provider>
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

// Typing in these never triggers a shortcut.
const TEXT_FIELDS =
  "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox]"

/** What an event draws. An app's own chip sits in an element without a box. */
function findEventChip(root: HTMLElement | null, id: string) {
  const chip = root?.querySelector<HTMLElement>(
    `[data-event-id="${CSS.escape(id)}"]`
  )
  if (!chip) return null
  return chip.dataset.slot === "event-calendar-event-content"
    ? chip.parentElement
    : chip
}

/** What takes the focus for a chip: its button, its bar or its wrapper. */
function getEventHolder(chip: HTMLElement, root: HTMLElement | null) {
  if (chip instanceof HTMLButtonElement) return chip
  const holder = chip.closest<HTMLElement>("[tabindex]")
  // One that takes no focus, a draft, is inside whatever else does.
  const isInside = holder !== root && root?.contains(holder) !== false
  return holder && isInside ? holder : chip
}

/** An event's focusable element: its bar, or what FullCalendar wraps it in. */
function findEventElement(root: HTMLElement | null, id: string) {
  const chip = findEventChip(root, id)
  return chip ? getEventHolder(chip, root) : null
}

/**
 * The event an element stands for: a chip, or what holds one. A control an
 * app drew inside a chip stands for itself, and keeps its own keys.
 */
function getElementEventId(element: HTMLElement, root: HTMLElement | null) {
  if (element === root) return undefined
  if (element.dataset.eventId !== undefined) return element.dataset.eventId
  const chip = element.querySelector<HTMLElement>("[data-event-id]")
  return chip && getEventHolder(chip, root) === element
    ? chip.dataset.eventId
    : undefined
}

const CONTROLS =
  "button, a[href], input, select, textarea, [role=button], [role=checkbox]"

/** Whether a press or a key landed on a control an app drew in its event. */
function isEventControl(target: EventTarget | null) {
  if (!(target instanceof Element)) return false
  const control = target.closest<HTMLElement>(CONTROLS)
  // An event that is a button is no control of its own.
  if (!control || control.dataset.eventId !== undefined) return false
  return control.closest("[data-event-id]") !== null
}

/** A draft at the next slot of the focused day, as `c` does. */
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
  EventPanelsContext,
  EventPanelsProvider,
  findEventChip,
  findEventElement,
  getElementEventId,
  getFormatOptions,
  isEventControl,
  startCreateAtNextSlot,
  TEXT_FIELDS,
  useApplePlatform,
  useCalendarPart,
  useCommands,
  useEventCalendarContext,
  useEventPanels,
  useEventPanelsUi,
  type EventPanelResource,
  type EventPanelsOptions,
  type EventPanelsUi,
  type EventShortcutRow,
}
