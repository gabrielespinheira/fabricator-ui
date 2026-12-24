"use client"

// What an Event Calendar and a Resource Timeline show around their grids:
// the header's parts, the details and form an event opens, its menu, the
// question a recurring event asks, the shortcut list, a mini month and the
// list of calendars. They read any `EventViewController`, so nothing here
// knows FullCalendar or the timeline.
import * as React from "react"
import { cn } from "cn"

import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  type CalendarEvent,
  createEventDraft,
  EVENT_CALENDAR_SHORTCUTS,
  formatEventDay,
  formatEventTimeRange,
  fromWallParts,
  getDayBand,
  getEventTimes,
  getViewLabel,
  getVisibleDays,
  getWallParts,
  isEventCalendarView,
  type RecurrenceScope,
  resolveEventColor,
  setEventTimes,
  toEventCalendarWeekday,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import {
  describeRecurrence,
  EventCalendarRecurrenceError,
  getRecurrencePresets,
  parseRecurrence,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Calendar } from "@/registry/bases/__base__/ui/calendar"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/bases/__base__/ui/combobox"
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/registry/bases/__base__/ui/context-menu"
import { DatePicker } from "@/registry/bases/__base__/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/bases/__base__/ui/drawer"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Kbd, KbdGroup } from "@/registry/bases/__base__/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/registry/bases/__base__/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { Textarea } from "@/registry/bases/__base__/ui/textarea"
import { TimeInput } from "@/registry/bases/__base__/ui/time-input"
import { toast } from "@/registry/bases/__base__/ui/toast"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// --- Context -----------------------------------------------------------------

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
}

type EventPanelsOptions<TData> = {
  renderDraftNotice?: (event: CalendarEvent<TData>) => React.ReactNode
  /** Where a panel opens beside its event; a wide bar wants it below. */
  panelSide?: "right" | "bottom"
  /** The keys the shortcut list shows. */
  shortcuts?: readonly { keys: readonly string[]; label: string }[]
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

/** The panels' state for one view; its root takes `rootRef`. */
function useEventPanelsUi<TData>(
  calendar: EventViewController<TData>
): EventPanelsUi<TData> {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null)
  const [isFormOpen, setFormOpen] = React.useState(false)
  const [isHelpOpen, setHelpOpen] = React.useState(false)
  // A grid depends on today and the device's zone, so it draws after
  // hydration; the server sends the frame.
  const isMounted = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  // Every change reports itself in a toast, with Undo, or Retry if it failed.
  const { notice, claimNotice } = calendar
  React.useEffect(() => {
    if (!notice || !claimNotice(notice.id)) return
    toast.add({
      title: notice.message,
      type: notice.status === "failed" ? "error" : undefined,
      actionProps: notice.action
        ? { children: notice.action.label, onClick: notice.action.run }
        : undefined,
    })
  }, [claimNotice, notice])

  return React.useMemo(
    () => ({
      calendar,
      rootRef,
      anchor,
      setAnchor,
      isFormOpen,
      setFormOpen,
      isHelpOpen,
      setHelpOpen,
      isMounted,
    }),
    [anchor, calendar, isFormOpen, isHelpOpen, isMounted]
  )
}

function EventPanelsProvider<TData>({
  ui,
  children,
  renderDraftNotice,
  panelSide,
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
      panelSide,
      shortcuts,
      resources,
      resourceLabel,
      getConflict,
    }),
    [
      getConflict,
      panelSide,
      renderDraftNotice,
      resourceLabel,
      resources,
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

/** The panels, dialogs and spoken results of one view. */
function EventPanels() {
  const { calendar } = useEventPanels("EventPanels")
  return (
    <>
      <EventCalendarPanels />
      <EventCalendarScopeDialog />
      <EventCalendarShortcutsDialog />
      <div aria-live="polite" className="sr-only">
        {calendar.notice?.message}
      </div>
    </>
  )
}

// Typing in these never triggers a shortcut.
const TEXT_FIELDS =
  "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox]"

/** An event's focusable element: its bar, or what FullCalendar wraps it in. */
function findEventElement(root: HTMLElement | null, id: string) {
  const chip = root?.querySelector<HTMLElement>(
    `:is([data-slot=event-calendar-event], [data-slot=resource-timeline-event])[data-event-id="${CSS.escape(id)}"]`
  )
  return chip?.closest<HTMLElement>("[tabindex]") ?? chip ?? null
}

/** A draft at the next slot of the focused day, as `c` does. */
function startCreateAtNextSlot<TData>(calendar: EventViewController<TData>) {
  const now = new Date()
  const slot = calendar.settings.slotMinutes * 60000
  const isInRange = +now >= +calendar.range.start && +now < +calendar.range.end
  const base = isInRange ? now : new Date(+calendar.range.start + 9 * 3600000)
  const start = new Date(Math.ceil(+base / slot) * slot)
  calendar.startCreate(
    createEventDraft<TData>({
      id: calendar.createId(),
      start,
      end: new Date(+start + calendar.settings.eventMinutes * 60000),
      allDay: false,
      calendarId: calendar.calendars.find((item) => item.editable !== false)
        ?.id,
      timeZone: calendar.timeZone,
    })
  )
}

function describeEventTime<TData>(
  calendar: EventViewController<TData>,
  event: CalendarEvent<TData>
) {
  const times = getEventTimes(event, calendar.timeZone)
  const options = {
    locale: calendar.locale,
    timeZone: calendar.timeZone,
    hourCycle: calendar.settings.hourCycle,
  }
  return `${formatEventDay(times.start, options)}, ${formatEventTimeRange(times, options)}`
}

// --- Header ------------------------------------------------------------------

type PartProps<TData> = { calendar?: EventViewController<TData> }

function EventCalendarToday<TData>({
  calendar: calendarProp,
  className,
  ...props
}: PartProps<TData> & React.ComponentProps<typeof Button>) {
  const calendar = useCalendarPart("EventCalendarToday", calendarProp)
  return (
    <Button
      data-slot="event-calendar-today"
      variant="outline"
      className={cn("cn-event-calendar-today", className)}
      onClick={() => calendar.today()}
      {...props}
    >
      Today
    </Button>
  )
}

function EventCalendarNavigation<TData>({
  calendar: calendarProp,
  className,
  ...props
}: PartProps<TData> & React.ComponentProps<"div">) {
  const calendar = useCalendarPart("EventCalendarNavigation", calendarProp)
  const label = getViewLabel(calendar.view, calendar.days).toLowerCase()
  return (
    <div
      data-slot="event-calendar-navigation"
      className={cn(
        "cn-event-calendar-navigation flex items-center",
        className
      )}
      {...props}
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Previous ${label}`}
        onClick={() => calendar.previous()}
      >
        <IconPlaceholder
          lucide="ChevronLeftIcon"
          tabler="IconChevronLeft"
          hugeicons="ArrowLeft01Icon"
          phosphor="CaretLeftIcon"
          remixicon="RiArrowLeftSLine"
        />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Next ${label}`}
        onClick={() => calendar.next()}
      >
        <IconPlaceholder
          lucide="ChevronRightIcon"
          tabler="IconChevronRight"
          hugeicons="ArrowRight01Icon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
        />
      </Button>
    </div>
  )
}

/**
 * The period in view, and the date picker behind it: a mini month that marks
 * the days the calendar shows and moves it to the day picked.
 */
function EventCalendarTitle<TData>({
  calendar: calendarProp,
  className,
  ...props
}: PartProps<TData> & React.ComponentProps<"h2">) {
  const calendar = useCalendarPart("EventCalendarTitle", calendarProp)
  const context = React.useContext(EventPanelsContext)
  const [open, setOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <h2
        data-slot="event-calendar-title"
        aria-live="polite"
        className={cn("cn-event-calendar-title flex min-w-0", className)}
        {...props}
      >
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              data-slot="event-calendar-title-trigger"
              className="cn-event-calendar-title-trigger"
            />
          }
        >
          <span className="truncate">
            {context?.isMounted === false ? " " : calendar.title}
          </span>
          <IconPlaceholder
            lucide="ChevronDownIcon"
            tabler="IconChevronDown"
            hugeicons="ArrowDown01Icon"
            phosphor="CaretDownIcon"
            remixicon="RiArrowDownSLine"
            data-slot="event-calendar-title-icon"
            className="cn-event-calendar-title-icon"
          />
        </PopoverTrigger>
      </h2>
      <PopoverContent
        data-slot="event-calendar-date-picker"
        aria-label="Choose a date"
        align="start"
        className="cn-event-calendar-date-picker"
      >
        <EventCalendarMiniMonth
          calendar={calendar}
          onDateSelect={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}

function EventCalendarViewSelect<TData>({
  calendar: calendarProp,
  className,
}: PartProps<TData> & { className?: string }) {
  const calendar = useCalendarPart("EventCalendarViewSelect", calendarProp)
  const items = calendar.views.map((view) => ({
    value: view,
    label: getViewLabel(view, calendar.days),
  }))
  return (
    <Select
      items={items}
      value={calendar.view}
      onValueChange={(value) => {
        if (isEventCalendarView(value)) calendar.setView(value)
      }}
    >
      <SelectTrigger
        data-slot="event-calendar-view-select"
        aria-label="View"
        className={cn("cn-event-calendar-view-select", className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function EventCalendarCreateButton<TData>({
  calendar: calendarProp,
  className,
  children,
  ...props
}: PartProps<TData> & React.ComponentProps<typeof Button>) {
  const calendar = useCalendarPart("EventCalendarCreateButton", calendarProp)
  const context = React.useContext(EventPanelsContext)
  if (!calendar.isEditable) return null
  return (
    <Button
      data-slot="event-calendar-create"
      className={cn("cn-event-calendar-create", className)}
      onClick={() => {
        startCreateAtNextSlot(calendar)
        context?.setFormOpen(true)
      }}
      {...props}
    >
      {children ?? (
        <>
          <IconPlaceholder
            lucide="PlusIcon"
            tabler="IconPlus"
            hugeicons="PlusSignIcon"
            phosphor="PlusIcon"
            remixicon="RiAddLine"
            data-icon="inline-start"
          />
          Create
        </>
      )}
    </Button>
  )
}

const WEEKDAY_ITEMS = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "6", label: "Saturday" },
]

const HOUR_CYCLE_ITEMS = [
  { value: "h12", label: "1:00 PM" },
  { value: "h23", label: "13:00" },
]

const SLOT_ITEMS = [
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
  { value: "60", label: "1 hour" },
]

function EventCalendarSettings<TData>({
  calendar: calendarProp,
  className,
}: PartProps<TData> & { className?: string }) {
  const calendar = useCalendarPart("EventCalendarSettings", calendarProp)
  const { settings, setSettings } = calendar
  const id = React.useId()
  return (
    <Popover>
      <PopoverTriggerButton className={className} />
      <PopoverContent
        data-slot="event-calendar-settings"
        align="end"
        className="cn-event-calendar-settings"
      >
        <FieldGroup className="cn-event-calendar-settings-group">
          <Field orientation="horizontal">
            <FieldLabel htmlFor={`${id}-weekends`}>Show weekends</FieldLabel>
            <Switch
              id={`${id}-weekends`}
              size="sm"
              checked={settings.showWeekends}
              onCheckedChange={(checked) =>
                setSettings({ showWeekends: checked })
              }
            />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel htmlFor={`${id}-weeks`}>Show week numbers</FieldLabel>
            <Switch
              id={`${id}-weeks`}
              size="sm"
              checked={settings.showWeekNumbers}
              onCheckedChange={(checked) =>
                setSettings({ showWeekNumbers: checked })
              }
            />
          </Field>
          <SettingsSelect
            id={`${id}-start`}
            label="Week starts on"
            items={WEEKDAY_ITEMS}
            value={String(settings.weekStartsOn)}
            onValueChange={(value) =>
              setSettings({
                weekStartsOn: toEventCalendarWeekday(Number(value)),
              })
            }
          />
          <SettingsSelect
            id={`${id}-cycle`}
            label="Time format"
            items={HOUR_CYCLE_ITEMS}
            value={settings.hourCycle}
            onValueChange={(value) =>
              setSettings({ hourCycle: value === "h23" ? "h23" : "h12" })
            }
          />
          <SettingsSelect
            id={`${id}-snap`}
            label="Snap to"
            items={SLOT_ITEMS}
            value={String(settings.slotMinutes)}
            onValueChange={(value) =>
              setSettings({
                slotMinutes: value === "30" ? 30 : value === "60" ? 60 : 15,
              })
            }
          />
        </FieldGroup>
      </PopoverContent>
    </Popover>
  )
}

function PopoverTriggerButton({ className }: { className?: string }) {
  return (
    <PopoverTrigger
      render={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Calendar settings"
          className={cn("cn-event-calendar-settings-trigger", className)}
        />
      }
    >
      <IconPlaceholder
        lucide="SettingsIcon"
        tabler="IconSettings"
        hugeicons="Settings01Icon"
        phosphor="GearIcon"
        remixicon="RiSettings3Line"
      />
    </PopoverTrigger>
  )
}

function SettingsSelect({
  id,
  label,
  items,
  value,
  onValueChange,
}: {
  id: string
  label: string
  items: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
}) {
  return (
    <Field orientation="horizontal">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onValueChange(next)
        }}
      >
        <SelectTrigger
          id={id}
          size="sm"
          className="cn-event-calendar-settings-select"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

function EventCalendarEventMenu<TData>({
  event,
  children,
}: {
  event: CalendarEvent<TData>
  /** More items for an event that can change, above Delete. */
  children?: React.ReactNode
}) {
  const { calendar, setFormOpen, setAnchor, rootRef } = useEventPanels<TData>(
    "EventCalendarEventMenu"
  )
  const canEdit = calendar.canEdit(event)
  return (
    <ContextMenuContent data-slot="event-calendar-event-menu">
      <ContextMenuItem
        onClick={() => {
          setAnchor(findEventElement(rootRef.current, event.id))
          calendar.openEvent(event)
        }}
      >
        Open
      </ContextMenuItem>
      {canEdit ? (
        <>
          <ContextMenuItem
            onClick={() => {
              calendar.editEvent(event)
              setFormOpen(true)
            }}
          >
            Edit
          </ContextMenuItem>
          <ContextMenuItem onClick={() => calendar.duplicateEvent(event)}>
            Duplicate
          </ContextMenuItem>
          {children}
          <ContextMenuSeparator />
          <ContextMenuItem
            variant="destructive"
            onClick={() => calendar.deleteEvent(event)}
          >
            Delete
          </ContextMenuItem>
        </>
      ) : null}
    </ContextMenuContent>
  )
}

// --- Panels ------------------------------------------------------------------

/**
 * Details and quick create point at their event in a popover; on a narrow
 * calendar they rise from the bottom in a drawer. The full form is a dialog.
 */
function EventCalendarPanels() {
  const ui = useEventPanels("EventCalendarPanels")
  const { calendar, anchor, isFormOpen, setFormOpen, rootRef } = ui
  const panel = calendar.panel
  // Quick create points at its draft on the grid, once it's drawn there.
  const draftId = panel?.kind === "create" ? panel.event.id : undefined
  const panelAnchor = React.useCallback(
    () =>
      (draftId
        ? rootRef.current?.querySelector<HTMLElement>(
            `[data-event-id="${CSS.escape(draftId)}"]`
          )
        : undefined) ?? anchor,
    [anchor, draftId, rootRef]
  )
  const isQuickOpen =
    panel !== undefined && panel.kind !== "edit" && !isFormOpen
  const close = () => {
    calendar.closePanel()
    setFormOpen(false)
  }

  const quick =
    panel?.kind === "details" ? (
      <EventCalendarEventDetails event={panel.event} onClose={close} />
    ) : panel?.kind === "create" ? (
      <EventCalendarEventForm
        key={panel.event.id}
        event={panel.event}
        isNew
        isQuick
        onCancel={close}
        onMoreOptions={(draft) => {
          calendar.startCreate(draft)
          setFormOpen(true)
        }}
      />
    ) : null

  return (
    <>
      {calendar.isCompact ? (
        <Drawer open={isQuickOpen} onOpenChange={(open) => !open && close()}>
          <DrawerContent data-slot="event-calendar-drawer">
            <DrawerHeader className="sr-only">
              <DrawerTitle>
                {panel?.kind === "create" ? "New event" : "Event"}
              </DrawerTitle>
            </DrawerHeader>
            <div className="cn-event-calendar-drawer-body">{quick}</div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Popover open={isQuickOpen} onOpenChange={(open) => !open && close()}>
          <PopoverContent
            data-slot="event-calendar-popover-panel"
            aria-label={
              panel?.kind === "create" ? "New event" : "Event details"
            }
            anchor={panelAnchor}
            side={ui.panelSide ?? "right"}
            align="start"
            className="cn-event-calendar-panel"
          >
            {quick}
          </PopoverContent>
        </Popover>
      )}
      <Dialog
        open={(panel !== undefined && isFormOpen) || panel?.kind === "edit"}
        onOpenChange={(open) => !open && close()}
      >
        <DialogContent
          data-slot="event-calendar-form-dialog"
          className="cn-event-calendar-form-dialog"
        >
          <DialogHeader>
            <DialogTitle>
              {panel?.kind === "create" ? "New event" : "Edit event"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              The event&apos;s title, time, repeat, calendar, place and notes.
            </DialogDescription>
          </DialogHeader>
          {panel && panel.kind !== "details" ? (
            <EventCalendarEventForm
              key={panel.event.id}
              event={panel.event}
              isNew={panel.kind === "create"}
              onCancel={close}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function EventCalendarEventDetails<TData>({
  event,
  onClose,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  event: CalendarEvent<TData>
  onClose?: () => void
}) {
  const { calendar, setFormOpen, resources } = useEventPanels<TData>(
    "EventCalendarEventDetails"
  )
  const rows = resources?.filter((item) => event.resourceIds?.includes(item.id))
  const times = getEventTimes(event, calendar.timeZone)
  const formatOptions = {
    locale: calendar.locale,
    timeZone: calendar.timeZone,
    hourCycle: calendar.settings.hourCycle,
  }
  const source = calendar.calendars.find((item) => item.id === event.calendarId)
  const recurrence = event.recurrence
    ? describeEventRecurrence(event.recurrence)
    : undefined
  const canEdit = calendar.canEdit(event)

  return (
    <div
      data-slot="event-calendar-event-details"
      style={getChipColorStyle(resolveEventColor(event, calendar.calendars))}
      className={cn("cn-event-calendar-event-details flex flex-col", className)}
      {...props}
    >
      <div className="cn-event-calendar-event-details-actions flex items-center justify-end">
        {canEdit ? (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Edit event"
              onClick={() => {
                calendar.editEvent(event)
                setFormOpen(true)
              }}
            >
              <IconPlaceholder
                lucide="PencilIcon"
                tabler="IconPencil"
                hugeicons="PencilEdit01Icon"
                phosphor="PencilSimpleIcon"
                remixicon="RiPencilLine"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Duplicate event"
              onClick={() => {
                calendar.duplicateEvent(event)
                onClose?.()
              }}
            >
              <IconPlaceholder
                lucide="CopyIcon"
                tabler="IconCopy"
                hugeicons="Copy01Icon"
                phosphor="CopyIcon"
                remixicon="RiFileCopyLine"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete event"
              onClick={() => {
                onClose?.()
                calendar.deleteEvent(event)
              }}
            >
              <IconPlaceholder
                lucide="Trash2Icon"
                tabler="IconTrash"
                hugeicons="Delete02Icon"
                phosphor="TrashIcon"
                remixicon="RiDeleteBinLine"
              />
            </Button>
          </>
        ) : null}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close"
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
      </div>
      <div className="cn-event-calendar-event-details-heading flex items-start">
        <span
          aria-hidden
          className="cn-event-calendar-event-details-swatch shrink-0"
        />
        <div className="flex min-w-0 flex-col">
          <h3 className="cn-event-calendar-event-details-title">
            {event.title || "(No title)"}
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

function describeEventRecurrence(text: string) {
  try {
    return describeRecurrence(parseRecurrence(text).rule)
  } catch (error) {
    // A rule from another app, outside the subset the model reads, still
    // repeats: the details say so instead of failing to open.
    if (error instanceof EventCalendarRecurrenceError) return "Repeats"
    throw error
  }
}

const toPickerDate = (parts: { year: number; month: number; day: number }) =>
  new Date(parts.year, parts.month - 1, parts.day)

const fromPickerDate = (date: Date) => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
})

function EventCalendarEventForm<TData>({
  event,
  isNew = false,
  isQuick = false,
  onCancel,
  onMoreOptions,
  className,
}: {
  event: CalendarEvent<TData>
  isNew?: boolean
  /** The short form a new event starts in: title, time and calendar. */
  isQuick?: boolean
  onCancel?: () => void
  /** Opens the full form with what the short one holds so far. */
  onMoreOptions?: (draft: CalendarEvent<TData>) => void
  className?: string
}) {
  const {
    calendar,
    renderDraftNotice,
    resources,
    resourceLabel = "Resource",
    getConflict,
  } = useEventPanels<TData>("EventCalendarEventForm")
  const { timeZone, locale, settings } = calendar
  const id = React.useId()
  const times = getEventTimes(event, timeZone)
  const [title, setTitle] = React.useState(event.title)
  const [allDay, setAllDay] = React.useState(times.allDay)
  const [start, setStart] = React.useState(() =>
    getWallParts(times.start, timeZone)
  )
  const [end, setEnd] = React.useState(() =>
    getWallParts(times.allDay ? new Date(+times.end - 1) : times.end, timeZone)
  )
  const [recurrence, setRecurrence] = React.useState(event.recurrence ?? "none")
  const [calendarId, setCalendarId] = React.useState(event.calendarId ?? "")
  const [resourceIds, setResourceIds] = React.useState(event.resourceIds ?? [])
  const [location, setLocation] = React.useState(event.location ?? "")
  const [description, setDescription] = React.useState(event.description ?? "")

  const startDate = fromWallParts(
    allDay ? { ...start, time: "00:00" } : start,
    timeZone
  )
  const endDate = allDay
    ? fromWallParts(
        { ...fromPickerDate(addPickerDay(toPickerDate(end))), time: "00:00" },
        timeZone
      )
    : fromWallParts(end, timeZone)
  const isOrdered = +endDate > +startDate
  const repeatItems = React.useMemo(() => {
    const presets = getRecurrencePresets(startDate, { locale, timeZone })
    const items = presets.map((preset) => ({
      value: preset.value ?? "none",
      label: preset.label,
    }))
    if (
      recurrence !== "none" &&
      !items.some((item) => item.value === recurrence)
    ) {
      items.push({
        value: recurrence,
        label: describeEventRecurrence(recurrence),
      })
    }
    return items
  }, [locale, recurrence, startDate, timeZone])
  const calendarItems = calendar.calendars
    .filter((item) => item.editable !== false)
    .map((item) => ({ value: item.id, label: item.name }))

  const getNext = (): CalendarEvent<TData> => {
    const timed = setEventTimes(
      event,
      { start: startDate, end: endDate, allDay },
      timeZone
    )
    const {
      recurrence: _recurrence,
      calendarId: _calendarId,
      resourceIds: _resourceIds,
      location: _location,
      description: _description,
      ...rest
    } = timed
    return {
      ...rest,
      title: title.trim(),
      ...(recurrence === "none" ? {} : { recurrence }),
      ...(calendarId ? { calendarId } : {}),
      ...(resourceIds.length ? { resourceIds } : {}),
      ...(location.trim() ? { location: location.trim() } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
    }
  }
  const conflict =
    isOrdered && getConflict
      ? getConflict(getNext(), isNew ? undefined : event)
      : undefined
  const isValid = isOrdered && !conflict

  const save = (submit: React.FormEvent) => {
    submit.preventDefault()
    if (!isValid) return
    const next = getNext()
    calendar.closePanel()
    onCancel?.()
    if (isNew) calendar.createEvent(next)
    else calendar.updateEvent(event, next, { reason: "edit" })
  }

  const formatOptions = { locale, timeZone, hourCycle: settings.hourCycle }

  return (
    <form
      data-slot="event-calendar-event-form"
      data-quick={isQuick || undefined}
      className={cn("cn-event-calendar-event-form flex flex-col", className)}
      onSubmit={save}
    >
      <FieldGroup className="cn-event-calendar-event-form-fields">
        <Field>
          <FieldLabel
            htmlFor={`${id}-title`}
            className={cn(isQuick && "sr-only")}
          >
            Title
          </FieldLabel>
          <Input
            id={`${id}-title`}
            autoFocus
            placeholder="Add title"
            value={title}
            onChange={(input) => setTitle(input.target.value)}
            className="cn-event-calendar-event-form-title"
          />
        </Field>
        {isQuick ? (
          <>
            <p className="cn-event-calendar-event-form-summary">
              {`${formatEventDay(startDate, formatOptions)} · ${formatEventTimeRange(
                { start: startDate, end: endDate, allDay },
                formatOptions
              )}`}
            </p>
            {renderDraftNotice?.(event)}
          </>
        ) : (
          <>
            <Field orientation="horizontal">
              <FieldLabel htmlFor={`${id}-all-day`}>All day</FieldLabel>
              <Switch
                id={`${id}-all-day`}
                checked={allDay}
                onCheckedChange={setAllDay}
              />
            </Field>
            <div className="cn-event-calendar-event-form-times grid">
              <Field>
                <FieldLabel htmlFor={`${id}-start-date`}>Starts</FieldLabel>
                <DatePicker
                  id={`${id}-start-date`}
                  value={toPickerDate(start)}
                  onValueChange={(value) =>
                    value && setStart({ ...start, ...fromPickerDate(value) })
                  }
                />
              </Field>
              {allDay ? null : (
                <Field>
                  <FieldLabel htmlFor={`${id}-start-time`}>
                    Start time
                  </FieldLabel>
                  <TimeInput
                    id={`${id}-start-time`}
                    hourCycle={settings.hourCycle === "h23" ? 24 : 12}
                    step={settings.slotMinutes}
                    value={start.time}
                    onValueChange={(value) =>
                      value && setStart({ ...start, time: value })
                    }
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor={`${id}-end-date`}>Ends</FieldLabel>
                <DatePicker
                  id={`${id}-end-date`}
                  value={toPickerDate(end)}
                  aria-invalid={!isOrdered || undefined}
                  onValueChange={(value) =>
                    value && setEnd({ ...end, ...fromPickerDate(value) })
                  }
                />
              </Field>
              {allDay ? null : (
                <Field data-invalid={!isOrdered || undefined}>
                  <FieldLabel htmlFor={`${id}-end-time`}>End time</FieldLabel>
                  <TimeInput
                    id={`${id}-end-time`}
                    hourCycle={settings.hourCycle === "h23" ? 24 : 12}
                    step={settings.slotMinutes}
                    value={end.time}
                    aria-invalid={!isOrdered || undefined}
                    onValueChange={(value) =>
                      value && setEnd({ ...end, time: value })
                    }
                  />
                </Field>
              )}
            </div>
            <Field>
              <FieldLabel htmlFor={`${id}-repeat`}>Repeat</FieldLabel>
              <Select
                items={repeatItems}
                value={recurrence}
                onValueChange={(value) => {
                  if (typeof value === "string") setRecurrence(value)
                }}
              >
                <SelectTrigger id={`${id}-repeat`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {repeatItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </>
        )}
        {resources?.length ? (
          <Field>
            <FieldLabel
              htmlFor={`${id}-resource`}
              className={cn(isQuick && "sr-only")}
            >
              {resourceLabel}
            </FieldLabel>
            <EventResourceSelect
              id={`${id}-resource`}
              resources={resources}
              value={resourceIds}
              onValueChange={setResourceIds}
            />
          </Field>
        ) : null}
        {calendarItems.length > 1 ? (
          <Field>
            <FieldLabel
              htmlFor={`${id}-calendar`}
              className={cn(isQuick && "sr-only")}
            >
              Calendar
            </FieldLabel>
            <Select
              items={calendarItems}
              value={calendarId}
              onValueChange={(value) => {
                if (typeof value === "string") setCalendarId(value)
              }}
            >
              <SelectTrigger id={`${id}-calendar`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {calendarItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {isQuick ? null : (
          <>
            <Field>
              <FieldLabel htmlFor={`${id}-location`}>Location</FieldLabel>
              <Input
                id={`${id}-location`}
                placeholder="Add location"
                value={location}
                onChange={(input) => setLocation(input.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
              <Textarea
                id={`${id}-description`}
                placeholder="Add description"
                value={description}
                onChange={(input) => setDescription(input.target.value)}
              />
            </Field>
          </>
        )}
        {conflict ? <FieldError>{conflict}</FieldError> : null}
      </FieldGroup>
      <div className="cn-event-calendar-event-form-actions flex items-center justify-end">
        {isQuick && onMoreOptions ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onMoreOptions({ ...event, title })}
          >
            More options
          </Button>
        ) : (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={!isValid}>
          Save
        </Button>
      </div>
    </form>
  )
}

const MAX_RESOURCES_SHOWN = 50

/**
 * The row an event takes. A long list draws its first matches only, so a
 * thousand rows open as fast as ten. An event in several rows keeps the
 * others when one is picked here.
 */
function EventResourceSelect({
  id,
  resources,
  value,
  onValueChange,
}: {
  id: string
  resources: readonly EventPanelResource[]
  value: string[]
  onValueChange: (value: string[]) => void
}) {
  const items = resources.filter((item) => item.editable !== false)
  const selected = resources.find((item) => item.id === value[0]) ?? null
  return (
    <Combobox
      items={items}
      value={selected}
      limit={MAX_RESOURCES_SHOWN}
      itemToStringLabel={(item: EventPanelResource) => item.title}
      itemToStringValue={(item: EventPanelResource) => item.id}
      isItemEqualToValue={(item, current) => item.id === current.id}
      onValueChange={(next) => {
        if (next) onValueChange([next.id, ...value.slice(1)])
      }}
    >
      <ComboboxInput id={id} />
      <ComboboxContent>
        <ComboboxEmpty>Nothing matches</ComboboxEmpty>
        <ComboboxList>
          {(item: EventPanelResource) => (
            <ComboboxItem key={item.id} value={item}>
              {item.title}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

function addPickerDay(date: Date) {
  const next = new Date(date)
  next.setDate(next.getDate() + 1)
  return next
}

// --- Dialogs -----------------------------------------------------------------

const RECURRENCE_SCOPES: RecurrenceScope[] = ["this", "following", "all"]

const SCOPE_LABELS: Record<RecurrenceScope, string> = {
  this: "This event",
  following: "This and following events",
  all: "All events",
}

function EventCalendarScopeDialog() {
  const { calendar } = useEventPanels("EventCalendarScopeDialog")
  const prompt = calendar.scopePrompt
  const [scope, setScope] = React.useState<RecurrenceScope>("this")
  const id = React.useId()
  return (
    <Dialog
      open={prompt !== undefined}
      onOpenChange={(open) => {
        if (!open) calendar.resolveScope(null)
      }}
    >
      <DialogContent
        data-slot="event-calendar-scope-dialog"
        className="cn-event-calendar-scope-dialog"
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>
            {prompt?.kind === "delete"
              ? "Delete recurring event"
              : "Edit recurring event"}
          </DialogTitle>
          <DialogDescription>Which events should change?</DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={scope}
          onValueChange={(value) => {
            if (value === "this" || value === "following" || value === "all")
              setScope(value)
          }}
        >
          {RECURRENCE_SCOPES.map((item) => (
            <Field key={item} orientation="horizontal">
              <RadioGroupItem id={`${id}-${item}`} value={item} />
              <FieldLabel htmlFor={`${id}-${item}`}>
                {SCOPE_LABELS[item]}
              </FieldLabel>
            </Field>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="ghost" onClick={() => calendar.resolveScope(null)}>
            Cancel
          </Button>
          <Button
            variant={prompt?.kind === "delete" ? "destructive" : "default"}
            onClick={() => calendar.resolveScope(scope)}
          >
            {prompt?.kind === "delete" ? "Delete" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EventCalendarShortcutsDialog() {
  const {
    isHelpOpen,
    setHelpOpen,
    shortcuts = EVENT_CALENDAR_SHORTCUTS,
  } = useEventPanels("EventCalendarShortcutsDialog")
  return (
    <Dialog open={isHelpOpen} onOpenChange={setHelpOpen}>
      <DialogContent
        data-slot="event-calendar-shortcuts"
        className="cn-event-calendar-shortcuts"
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            They work while the calendar has focus.
          </DialogDescription>
        </DialogHeader>
        <dl className="cn-event-calendar-shortcuts-list grid">
          {shortcuts.map((shortcut) => (
            <React.Fragment key={shortcut.label}>
              <dt className="cn-event-calendar-shortcuts-label">
                {shortcut.label}
              </dt>
              <dd className="flex justify-end">
                <KbdGroup>
                  {shortcut.keys.map((key) => (
                    <Kbd key={key}>{key}</Kbd>
                  ))}
                </KbdGroup>
              </dd>
            </React.Fragment>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}

// --- Beside the grid ---------------------------------------------------------

// The days in view, marked as a band behind the mini month's days.
const inViewClass = { className: cn("cn-event-calendar-mini-month-in-view") }
  .className
const inViewStartClass = {
  className: cn("cn-event-calendar-mini-month-in-view-start"),
}.className
const inViewEndClass = {
  className: cn("cn-event-calendar-mini-month-in-view-end"),
}.className

function EventCalendarMiniMonth<TData>({
  calendar: calendarProp,
  onDateSelect,
  className,
}: PartProps<TData> & {
  /** After the calendar moves to a picked day, as a popover closes on it. */
  onDateSelect?: (date: Date) => void
  className?: string
}) {
  const calendar = useCalendarPart("EventCalendarMiniMonth", calendarProp)
  const { date, view, range, timeZone, locale } = calendar
  const dayFormat = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone }),
    [locale, timeZone]
  )
  const [month, setMonth] = React.useState(date)
  // The shown month follows the calendar when it moves elsewhere.
  const [shownDate, setShownDate] = React.useState(date)
  if (shownDate !== date) {
    setShownDate(date)
    setMonth(date)
  }
  const visible = getVisibleDays(view, date, range, timeZone)
  const { weekStartsOn } = calendar.settings
  const bandOf = (day: Date) => getDayBand(day, visible, weekStartsOn, timeZone)
  return (
    <Calendar
      data-slot="event-calendar-mini-month"
      mode="single"
      required
      selected={date}
      onSelect={(day) => {
        calendar.goTo(day)
        onDateSelect?.(day)
      }}
      month={month}
      onMonthChange={setMonth}
      timeZone={timeZone}
      weekStartsOn={weekStartsOn}
      labels={{
        labelDayButton: (day, modifiers) => {
          const label = dayFormat.format(day)
          const prefix = modifiers.today ? "Today, " : ""
          const suffix = modifiers.selected ? ", selected" : ""
          return prefix + label + suffix
        },
      }}
      modifiers={{
        inView: (day) => bandOf(day).isInView,
        inViewStart: (day) => bandOf(day).isStart,
        inViewEnd: (day) => bandOf(day).isEnd,
      }}
      modifiersClassNames={{
        inView: inViewClass,
        inViewStart: inViewStartClass,
        inViewEnd: inViewEndClass,
      }}
      className={cn("cn-event-calendar-mini-month", className)}
    />
  )
}

function EventCalendarSources<TData>({
  calendar: calendarProp,
  className,
  ...props
}: PartProps<TData> & React.ComponentProps<"div">) {
  const calendar = useCalendarPart("EventCalendarSources", calendarProp)
  const id = React.useId()
  if (calendar.calendars.length === 0) return null
  return (
    <div
      data-slot="event-calendar-sources"
      role="group"
      aria-label="Calendars"
      className={cn("cn-event-calendar-sources flex flex-col", className)}
      {...props}
    >
      {calendar.calendars.map((source) => (
        <Field
          key={source.id}
          orientation="horizontal"
          style={getChipColorStyle(source.color)}
          className="cn-event-calendar-source"
        >
          <Checkbox
            id={`${id}-${source.id}`}
            checked={source.visible !== false}
            onCheckedChange={() => calendar.toggleCalendar(source.id)}
            className="cn-event-calendar-source-checkbox"
          />
          <FieldLabel
            htmlFor={`${id}-${source.id}`}
            className="min-w-0 truncate"
          >
            {source.name}
          </FieldLabel>
        </Field>
      ))}
    </div>
  )
}

export {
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
  type EventPanelResource,
  type EventPanelsOptions,
  type EventPanelsUi,
}
