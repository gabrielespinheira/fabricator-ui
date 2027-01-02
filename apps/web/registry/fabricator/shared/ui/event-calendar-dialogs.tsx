"use client"

// The panels and dialogs around a calendar's grid. A root draws none of them
// by itself: place the ones you want inside it, leave one out, or put your
// own in its place.
import * as React from "react"

import { type EventNotice } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  getShortcutKeys,
  getShortcuts,
} from "@/registry/bases/__base__/lib/command-set"
import { CONTROL_LABELS } from "@/registry/bases/__base__/lib/control-labels"
import {
  defer,
  useDeferred,
  usePreload,
} from "@/registry/bases/__base__/lib/deferred"
import {
  type CalendarEvent,
  type RecurrenceScope,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  type EventShortcutRow,
  findEventChip,
  findEventElement,
  useApplePlatform,
  useEventPanels,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import { EventCalendarEventDetails } from "@/registry/bases/__base__/ui/event-calendar-details"
import { Field, FieldLabel } from "@/registry/bases/__base__/ui/field"
import { Kbd, KbdGroup } from "@/registry/bases/__base__/ui/kbd"
import { Popover, PopoverContent } from "@/registry/bases/__base__/ui/popover"
import {
  RadioGroup,
  RadioGroupItem,
} from "@/registry/bases/__base__/ui/radio-group"
import { toast } from "@/registry/bases/__base__/ui/toast"

// The form is most of a calendar's own code, and people read more events than
// they write. The drawer is only for a narrow calendar.
const formFile = defer(
  () => import("@/registry/bases/__base__/ui/event-calendar-form")
)
const drawerFile = defer(() => import("@/registry/bases/__base__/ui/drawer"))

/** Our form, for a panel without one of its own, and whether it can open yet. */
function useForm(isOurs: boolean, isOpen: boolean) {
  usePreload(formFile, isOurs)
  const form = useDeferred(formFile, isOurs && isOpen)
  return { form, isReady: !isOurs || form !== null }
}

// --- Beside an event -----------------------------------------------------------

/** What a panel shows: elements, or a function of the event it's open on. */
type EventPanelChildren<TData> =
  | React.ReactNode
  | ((event: CalendarEvent<TData>, close: () => void) => React.ReactNode)

/**
 * Points at an event from a popover; on a narrow calendar it rises from the
 * bottom in a drawer.
 */
function EventPanelFrame<TData>({
  event,
  label,
  children,
}: {
  /** The event it's open on. */
  event: CalendarEvent<TData> | undefined
  /** Its name for a screen reader. */
  label: string
  children: React.ReactNode
}) {
  const { anchor, calendar, panelSide, rootRef } =
    useEventPanels<TData>("EventPanelFrame")
  const id = event?.id
  // A draft points at itself on the grid, once it's drawn there; an event
  // opened by code has no press to point at, so it's found the same way.
  const isDraft = calendar.panel?.kind === "create"
  const getAnchor = React.useCallback(() => {
    if (id === undefined) return anchor
    if (!isDraft && anchor?.isConnected) return anchor
    const find = isDraft ? findEventChip : findEventElement
    return find(rootRef.current, id) ?? anchor
  }, [anchor, id, isDraft, rootRef])
  const isOpen = event !== undefined
  const handleOpenChange = (open: boolean) => {
    if (!open) calendar.closePanel()
  }
  const drawer = useDeferred(drawerFile, calendar.isCompact)
  if (calendar.isCompact) {
    return drawer ? (
      <drawer.Drawer open={isOpen} onOpenChange={handleOpenChange}>
        <drawer.DrawerContent data-slot="event-calendar-drawer">
          <drawer.DrawerHeader className="sr-only">
            <drawer.DrawerTitle>{label}</drawer.DrawerTitle>
          </drawer.DrawerHeader>
          <div className="cn-event-calendar-drawer-body">{children}</div>
        </drawer.DrawerContent>
      </drawer.Drawer>
    ) : null
  }
  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverContent
        data-slot="event-calendar-popover-panel"
        aria-label={label}
        anchor={getAnchor}
        side={panelSide ?? "right"}
        align="start"
        className="cn-event-calendar-panel"
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

function drawChildren<TData>(
  children: EventPanelChildren<TData>,
  event: CalendarEvent<TData> | undefined,
  close: () => void
): React.ReactNode {
  if (typeof children !== "function") return children
  return event ? children(event, close) : null
}

/** The open event's details, beside it. */
function EventCalendarDetails<TData = unknown>({
  children,
}: {
  /** Yours in place of `EventCalendarEventDetails`. */
  children?: EventPanelChildren<TData>
}) {
  const { calendar } = useEventPanels<TData>("EventCalendarDetails")
  const { closePanel, labels, panel } = calendar
  const event = panel?.kind === "details" ? panel.event : undefined
  return (
    <EventPanelFrame event={event} label={labels.eventDetails}>
      {event && children === undefined ? (
        <EventCalendarEventDetails event={event} onClose={closePanel} />
      ) : (
        drawChildren(children, event, closePanel)
      )}
    </EventPanelFrame>
  )
}

/**
 * The short form a press on free time opens beside it. Without this part a
 * new event opens the full form.
 */
function EventCalendarQuickCreate<TData = unknown>({
  children,
}: {
  /** Yours in place of the short `EventCalendarEventForm`. */
  children?: EventPanelChildren<TData>
}) {
  const { calendar, isFormOpen, registerQuickCreate } = useEventPanels<TData>(
    "EventCalendarQuickCreate"
  )
  React.useLayoutEffect(() => registerQuickCreate(), [registerQuickCreate])
  const { closePanel, labels, panel, startCreate } = calendar
  const event =
    panel?.kind === "create" && !isFormOpen ? panel.event : undefined
  const { form, isReady } = useForm(children === undefined, Boolean(event))
  return (
    <EventPanelFrame
      event={isReady ? event : undefined}
      label={labels.newEvent}
    >
      {event && form && children === undefined ? (
        <form.EventCalendarEventForm
          key={event.id}
          event={event}
          isNew
          isQuick
          onMoreOptions={(draft) => startCreate(draft, { isFull: true })}
        />
      ) : (
        drawChildren(children, event, closePanel)
      )}
    </EventPanelFrame>
  )
}

/** The full form, for a new event or one being changed. */
function EventCalendarFormDialog<TData = unknown>({
  children,
}: {
  /** Yours in place of `EventCalendarEventForm`; `useEventForm` reads it. */
  children?: EventPanelChildren<TData>
}) {
  const { calendar, isFormOpen } = useEventPanels<TData>(
    "EventCalendarFormDialog"
  )
  const { closePanel, labels, panel } = calendar
  const isNew = panel?.kind === "create"
  const event = isFormOpen ? panel?.event : undefined
  const { form, isReady } = useForm(children === undefined, Boolean(event))
  return (
    <Dialog
      open={event !== undefined && isReady}
      onOpenChange={(open) => !open && closePanel()}
    >
      <DialogContent
        data-slot="event-calendar-form-dialog"
        className="cn-event-calendar-form-dialog"
      >
        <DialogHeader>
          <DialogTitle>
            {isNew ? labels.newEvent : labels.editEvent}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {labels.formDescription}
          </DialogDescription>
        </DialogHeader>
        {event && form && children === undefined ? (
          <form.EventCalendarEventForm
            key={event.id}
            event={event}
            isNew={isNew}
          />
        ) : (
          drawChildren(children, event, closePanel)
        )}
      </DialogContent>
    </Dialog>
  )
}

// --- Questions and lists ---------------------------------------------------------

const RECURRENCE_SCOPES: RecurrenceScope[] = ["this", "following", "all"]

/** Which events of a series a change is for. */
function EventCalendarScopeDialog() {
  const { calendar } = useEventPanels("EventCalendarScopeDialog")
  const { labels, scopePrompt: prompt } = calendar
  const [scope, setScope] = React.useState<RecurrenceScope>("this")
  const id = React.useId()
  const isDelete = prompt?.kind === "delete"
  const scopeLabels: Record<RecurrenceScope, string> = {
    this: labels.thisEvent,
    following: labels.followingEvents,
    all: labels.allEvents,
  }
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
            {isDelete ? labels.deleteRecurring : labels.editRecurring}
          </DialogTitle>
          <DialogDescription>{labels.whichEvents}</DialogDescription>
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
                {scopeLabels[item]}
              </FieldLabel>
            </Field>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="ghost" onClick={() => calendar.resolveScope(null)}>
            {labels.cancel}
          </Button>
          <Button
            variant={isDelete ? "destructive" : "default"}
            onClick={() => calendar.resolveScope(scope)}
          >
            {isDelete ? labels.delete : labels.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Every shortcut that works now: the commands', then what goes beside them. */
function useShortcutRows(): readonly EventShortcutRow[] {
  const { calendar, shortcutRows, shortcuts } = useEventPanels(
    "EventCalendarShortcuts"
  )
  const isMac = useApplePlatform()
  if (shortcuts) return shortcuts
  return calendar.commands.flatMap((command) => {
    const [shortcut] = getShortcuts(command)
    const isOff =
      command.target === "view" &&
      calendar.getCommand(command.id, { source: "key" }) === undefined
    const after = shortcutRows?.[command.id] ?? []
    if (!shortcut || isOff) return after
    const label =
      command.description ??
      (typeof command.label === "string" ? command.label : command.id)
    return [{ keys: getShortcutKeys(shortcut, { isMac }), label }, ...after]
  })
}

/** The list of shortcuts `?` opens. The keys work without it. */
function EventCalendarShortcuts() {
  const { calendar } = useEventPanels("EventCalendarShortcuts")
  const { isHelpOpen, labels, setHelpOpen } = calendar
  const { spaceKey } = useLabels(CONTROL_LABELS)
  const rows = useShortcutRows()
  return (
    <Dialog open={isHelpOpen} onOpenChange={setHelpOpen}>
      <DialogContent
        data-slot="event-calendar-shortcuts"
        className="cn-event-calendar-shortcuts"
      >
        <DialogHeader>
          <DialogTitle>{labels.shortcuts}</DialogTitle>
          <DialogDescription>{labels.shortcutsDescription}</DialogDescription>
        </DialogHeader>
        <dl className="cn-event-calendar-shortcuts-list grid">
          {rows.map((row) => (
            <React.Fragment key={row.label}>
              <dt className="cn-event-calendar-shortcuts-label">{row.label}</dt>
              <dd className="flex justify-end">
                <KbdGroup>
                  {row.keys.map((key) => (
                    <Kbd key={key}>{key === "Space" ? spaceKey : key}</Kbd>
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

// --- Messages --------------------------------------------------------------------

/**
 * Shows every message as a toast, with its Undo or Retry, and says it aloud.
 * A failure stays until someone answers it. For messages of your own, leave
 * this out and use `onNotice`.
 */
function EventCalendarMessages({
  duration,
}: {
  /** How long a message that isn't a failure stays, in milliseconds. */
  duration?: number
}) {
  const { calendar } = useEventPanels("EventCalendarMessages")
  const { claimNotice, notice, notices } = calendar
  React.useEffect(() => {
    // Two calendars of the same events both see a message: one shows it.
    for (const item of notices) {
      if (claimNotice(item.id)) showNotice(item, duration)
    }
  }, [claimNotice, duration, notices])
  return (
    <div aria-live="polite" className="sr-only">
      {notice?.message}
    </div>
  )
}

function showNotice(
  { action, message, status }: EventNotice,
  duration: number | undefined
) {
  toast.add({
    title: message,
    type: status === "done" ? undefined : "error",
    timeout: status === "failed" ? 0 : duration,
    actionProps: action
      ? { children: action.label, onClick: action.run }
      : undefined,
  })
}

/** Every panel, dialog and message: what `<EventCalendar>` places itself. */
function EventPanels() {
  return (
    <>
      <EventCalendarDetails />
      <EventCalendarQuickCreate />
      <EventCalendarFormDialog />
      <EventCalendarScopeDialog />
      <EventCalendarShortcuts />
      <EventCalendarMessages />
    </>
  )
}

export {
  EventCalendarDetails,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventCalendarShortcuts,
  EventPanels,
}
