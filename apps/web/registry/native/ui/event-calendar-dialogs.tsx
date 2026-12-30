// The panels and dialogs around a calendar's grid. A root draws none of them
// by itself: place the ones you want inside it, leave one out, or put your
// own in its place. A phone raises them from the bottom in a drawer; a
// tablet points a popover at the event.
import * as React from "react"
import { AccessibilityInfo, View } from "react-native"

import { type EventNotice } from "@/registry/fabricator/shared/hooks/use-event-store"
import {
  type CalendarEvent,
  type RecurrenceScope,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import { Drawer, DrawerContent } from "@/registry/native/ui/drawer"
import {
  EventPanelsContext,
  PanelScope,
  useEventPanels,
} from "@/registry/native/ui/event-calendar-context"
import { EventCalendarEventDetails } from "@/registry/native/ui/event-calendar-details"
import { EventCalendarEventForm } from "@/registry/native/ui/event-calendar-form"
import { Field, FieldLabel } from "@/registry/native/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import { toast } from "@/registry/native/ui/toast"

// --- Beside an event -----------------------------------------------------------

/** What a panel shows: elements, or a function of the event it's open on. */
type EventPanelChildren<TData> =
  | React.ReactNode
  | ((event: CalendarEvent<TData>, close: () => void) => React.ReactNode)

type PanelPlace = { left: number; top: number; width: number; height: number }

/**
 * Rises from the bottom in a drawer on a phone, and points at its event in a
 * popover on a tablet: an invisible trigger moves over the event, measured
 * as it opens (the page may have scrolled since), and the popover opens from
 * it.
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
  const scope = React.use(EventPanelsContext)
  const { anchor, calendar } = useEventPanels<TData>("EventPanelFrame")
  const { isCompact } = calendar
  const isOpen = event !== undefined
  const isPopover = isOpen && !isCompact
  const [place, setPlace] = React.useState<PanelPlace | null>(null)
  const rootRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const id = event?.id
  const handleOpenChange = (open: boolean) => {
    if (!open) calendar.closePanel()
  }

  React.useEffect(() => {
    if (!isPopover) {
      setPlace(null)
      return
    }
    rootRef.current?.measureInWindow((x, y, width, height) => {
      // With no event to point at (Create, a sweep), the calendar's middle, high
      // enough for the form to clear the keyboard of a tablet on its side.
      const target = anchor ?? {
        x: x + width / 2,
        y: y + height / 8,
        width: 1,
        height: 1,
      }
      setPlace({
        left: target.x - x,
        top: target.y - y,
        width: target.width,
        height: target.height,
      })
    })
  }, [anchor, id, isPopover])

  if (isCompact) {
    return (
      <Drawer open={isOpen} onOpenChange={handleOpenChange}>
        <DrawerContent
          data-slot="event-calendar-drawer"
          accessibilityLabel={label}
        >
          <PanelScope value={scope}>
            <View className="cn-event-calendar-drawer-body">{children}</View>
          </PanelScope>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <View ref={rootRef} pointerEvents="none" className="absolute inset-0">
      <Popover
        open={isPopover && place !== null}
        onOpenChange={handleOpenChange}
      >
        <PopoverTrigger asChild>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="absolute"
            style={place ?? undefined}
          />
        </PopoverTrigger>
        <PopoverContent
          data-slot="event-calendar-popover-panel"
          accessibilityLabel={label}
          side="bottom"
          align="start"
          className="cn-event-calendar-panel"
        >
          <PanelScope value={scope}>{children}</PanelScope>
        </PopoverContent>
      </Popover>
    </View>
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
 * The short form a tap on free time opens beside it. Without this part a new
 * event opens the full form.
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
  return (
    <EventPanelFrame event={event} label={labels.newEvent}>
      {event && children === undefined ? (
        <EventCalendarEventForm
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
  const scope = React.use(EventPanelsContext)
  const { calendar, isFormOpen } = useEventPanels<TData>(
    "EventCalendarFormDialog"
  )
  const { closePanel, labels, panel } = calendar
  const isNew = panel?.kind === "create"
  const event = isFormOpen ? panel?.event : undefined
  return (
    <Dialog
      open={event !== undefined}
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
        </DialogHeader>
        <PanelScope value={scope}>
          {event && children === undefined ? (
            <EventCalendarEventForm
              key={event.id}
              event={event}
              isNew={isNew}
            />
          ) : (
            drawChildren(children, event, closePanel)
          )}
        </PanelScope>
      </DialogContent>
    </Dialog>
  )
}

// --- Questions -----------------------------------------------------------------

const RECURRENCE_SCOPES: RecurrenceScope[] = ["this", "following", "all"]

/** Which events of a series a change is for. */
function EventCalendarScopeDialog() {
  const { calendar } = useEventPanels("EventCalendarScopeDialog")
  const { labels, scopePrompt: prompt } = calendar
  const [scope, setScope] = React.useState<RecurrenceScope>("this")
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
              <RadioGroupItem
                accessibilityLabel={scopeLabels[item]}
                value={item}
              />
              <FieldLabel onPress={() => setScope(item)}>
                {scopeLabels[item]}
              </FieldLabel>
            </Field>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="ghost" onPress={() => calendar.resolveScope(null)}>
            {labels.cancel}
          </Button>
          <Button
            variant={isDelete ? "destructive" : "default"}
            onPress={() => calendar.resolveScope(scope)}
          >
            {isDelete ? labels.delete : labels.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- Messages --------------------------------------------------------------------

/**
 * Shows every message as a toast, with its Undo or Retry, and says it aloud:
 * VoiceOver can't see a toast arrive. A failure stays until someone answers
 * it. For messages of your own, leave this out and use `onNotice`.
 */
function EventCalendarMessages({
  duration,
}: {
  /** How long a message that isn't a failure stays, in milliseconds. */
  duration?: number
}) {
  const { calendar } = useEventPanels("EventCalendarMessages")
  const { claimNotice, notices } = calendar
  React.useEffect(() => {
    // Two calendars of the same events both see a message: one shows it.
    for (const item of notices) {
      if (claimNotice(item.id)) showNotice(item, duration)
    }
  }, [claimNotice, duration, notices])
  return null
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
      ? { children: action.label, onPress: action.run }
      : undefined,
  })
  AccessibilityInfo.announceForAccessibility(message)
}

/** Every panel, dialog and message: what `<EventCalendar>` places itself. */
function EventPanels() {
  return (
    <>
      <EventCalendarDetails />
      <EventCalendarQuickCreate />
      <EventCalendarFormDialog />
      <EventCalendarScopeDialog />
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
  EventPanels,
}
