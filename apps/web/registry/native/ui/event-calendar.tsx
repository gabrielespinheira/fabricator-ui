// The Event Calendar: a Google Calendar-class scheduler, on
// @super-calendar/native behind its own adapter (event-calendar-engine).
// `<EventCalendar events={events} onEventChange={(change) =>
// setEvents(change.apply)} />` draws the header, the grid and every panel, and
// turns on creating, moving, resizing, editing, deleting and undo. `commands`
// changes what people can do and `labels` what it says. `EventCalendarRoot`
// is the same calendar with no piece in it, to place only the ones you want;
// `useEventCalendar` shares its state with parts outside. The controller, the
// model and the props are the website's.
import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import {
  type EventCalendarBusinessHours,
  type EventCalendarChangeEvent,
  type EventCalendarController,
  type EventNotice,
  type EventStore,
  type SaveResult,
  useEventCalendar,
  useEventStore,
} from "@/registry/fabricator/shared/hooks/use-event-calendar"
import {
  type EventCommand,
  type EventCommandContext,
  type EventCommands,
  type EventDragItem,
} from "@/registry/fabricator/shared/hooks/use-event-commands"
import { useEventForm } from "@/registry/fabricator/shared/hooks/use-event-form"
import {
  EVENT_CALENDAR_LABELS,
  type EventCalendarLabels,
} from "@/registry/fabricator/shared/lib/event-calendar-labels"
import {
  type EventCalendarLoader,
  type EventCalendarLoadRequest,
} from "@/registry/fabricator/shared/lib/event-calendar-loader"
import {
  type CalendarEvent,
  type CalendarSource,
  type EventCalendarColor,
  type EventCalendarView,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { useLabels } from "@/registry/fabricator/shared/lib/locale"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { EventCalendarAgenda } from "@/registry/native/ui/event-calendar-agenda"
import {
  type EventCalendarDayHeaderProps,
  EventCalendarEngine,
  type EventCalendarRenderEventProps,
  type EventCalendarTimeLabelProps,
} from "@/registry/native/ui/event-calendar-engine"
import { EventCalendarEvent } from "@/registry/native/ui/event-calendar-event"
import {
  EventCalendarCreateButton,
  EventCalendarDetails,
  EventCalendarEventActions,
  EventCalendarEventDetails,
  EventCalendarEventForm,
  EventCalendarFormDialog,
  EventCalendarMessages,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarQuickCreate,
  EventCalendarScopeDialog,
  EventCalendarSettings,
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
} from "@/registry/native/ui/event-calendar-panels"
import {
  EventCalendarContext,
  type EventCalendarProps,
  EventCalendarRoot,
  useEventCalendarUi,
} from "@/registry/native/ui/event-calendar-root"
import {
  EventDragSource,
  type EventDragSourceProps,
} from "@/registry/native/ui/event-drag-source"
import { Text } from "@/registry/native/ui/text"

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
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="event-calendar-header"
      className={cn(
        "cn-event-calendar-header flex-row items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <View className="cn-event-calendar-header-start min-w-0 flex-row items-center">
            <EventCalendarTitle />
            <EventCalendarToday />
            <EventCalendarNavigation />
          </View>
          <View className="cn-event-calendar-header-end flex-row items-center">
            <EventCalendarViewSelect />
            <EventCalendarSettings />
            <EventCalendarCreateButton />
          </View>
        </>
      )}
    </View>
  )
}

// --- Content -----------------------------------------------------------------

type EventCalendarContentProps = React.ComponentProps<typeof View> & {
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
  const { calendar, variant, ...ui } = useEventCalendarUi()
  const { setAnchor } = useEventPanels("EventCalendarContent")
  const { grabbed, panel } = calendar
  const open = (event: CalendarEvent) =>
    calendar.runCommand("open", { event, source: "pointer", surface: "grid" })
  return (
    <View
      data-slot="event-calendar-content"
      data-variant={variant}
      data-loading={calendar.isLoading}
      className={cn(
        "cn-event-calendar-content relative min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {calendar.isLoading ? loading : null}
      {calendar.hasLoadError ? error : null}
      {calendar.view === "agenda" ? (
        <EventCalendarAgenda
          calendar={calendar}
          className="min-h-0 flex-1"
          onEventSelect={(event, anchor) => {
            setAnchor(anchor)
            open(event)
          }}
          empty={empty}
        />
      ) : (
        <EventCalendarEngine
          calendar={calendar}
          {...ui}
          draft={
            panel?.kind === "create"
              ? panel.event
              : grabbed?.kind === "place"
                ? grabbed.preview
                : undefined
          }
          preview={grabbed?.kind === "move" ? grabbed.preview : undefined}
          onAnchor={setAnchor}
          onEventMenu={open}
          isFlat={variant === "flat"}
        />
      )}
      {children}
    </View>
  )
}

/** The line that moves over the grid while events load. */
function EventCalendarLoading({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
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
}: React.ComponentProps<typeof View>) {
  const { calendar } = useEventCalendarUi()
  const { labels } = calendar
  return (
    <View
      role="alert"
      data-slot="event-calendar-load-error"
      className={cn("cn-event-calendar-error flex-row items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <Text className="cn-event-calendar-error-text min-w-0 flex-1">
            {labels.loadFailed}
          </Text>
          <Button variant="outline" size="sm" onPress={() => calendar.retry()}>
            {labels.tryAgain}
          </Button>
        </>
      )}
    </View>
  )
}

function EventCalendarEmpty({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const calendar = React.use(EventCalendarContext)?.calendar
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
                onPress={() =>
                  calendar?.runCommand("create", {
                    source: "button",
                    surface: "grid",
                  })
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
