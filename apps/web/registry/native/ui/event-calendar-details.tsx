// One event read on its own: its details, and the actions over them. A long
// press picks an event up here, so nothing opens a menu: every command an
// app adds for an event is a button in its details, and an action VoiceOver
// and TalkBack read on the event itself.
import * as React from "react"
import {
  AlignLeftIcon,
  CalendarIcon,
  CopyIcon,
  LayersIcon,
  MapPinIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { describeEventRecurrence } from "@/registry/fabricator/shared/hooks/use-event-form"
import {
  type CommandView,
  groupCommands,
} from "@/registry/fabricator/shared/lib/command-set"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
  getEventTimes,
  resolveEventColor,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { getEventCommandViews } from "@/registry/native/lib/event-calendar-native-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  getFormatOptions,
  useEventPanels,
} from "@/registry/native/ui/event-calendar-context"
import { ChipPaletteContext } from "@/registry/native/ui/event-calendar-event"
import { Text } from "@/registry/native/ui/text"

/** Our own commands' icons; an app's bring theirs in `icon`. */
function getEventCommandIcon(id: string) {
  switch (id) {
    case "edit":
      return <PencilIcon />
    case "duplicate":
      return <CopyIcon />
    case "delete":
      return <Trash2Icon />
    default:
      return undefined
  }
}

/** One command as a button; one that holds others opens them in a menu. */
function EventActionButton({
  view,
  onRun,
}: {
  view: CommandView
  onRun: (id: string) => void
}) {
  const icon = view.icon ?? getEventCommandIcon(view.id)
  const look = {
    variant: "ghost",
    size: icon ? "icon-sm" : "sm",
    accessibilityLabel: view.label,
    disabled: !view.canRun,
  } as const
  const content = icon ?? <Text>{view.label}</Text>
  if (view.items) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button {...look} />}>
          {content}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {view.items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              variant={item.variant}
              disabled={!item.canRun}
              onPress={() => onRun(item.id)}
            >
              {item.icon}
              <Text>{item.label}</Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
  return (
    <Button
      {...look}
      data-sound={view.variant === "destructive" ? "none" : undefined}
      onPress={() => onRun(view.id)}
    >
      {content}
    </Button>
  )
}

/** The buttons over an event's details: every command about the event. */
function EventCalendarEventActions<TData>({
  event,
  onClose,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  event: CalendarEvent<TData>
  onClose?: () => void
}) {
  const { calendar } = useEventPanels<TData>("EventCalendarEventActions")
  const feedback = useFeedback()
  const views = groupCommands(getEventCommandViews(calendar, event)).flatMap(
    ({ items }) => items
  )
  const run = (id: string) => {
    // Editing goes on in the panel; everything else is done with it.
    if (id !== "edit") onClose?.()
    calendar.runCommand(id, {
      event,
      source: "button",
      surface: "event-details",
    })
  }
  return (
    <View
      className={cn(
        "cn-event-calendar-event-details-actions flex-row items-center justify-end",
        className
      )}
      {...props}
    >
      {views.map((view) => (
        <EventActionButton key={view.id} view={view} onRun={run} />
      ))}
      {children}
      {onClose ? (
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel={calendar.labels.close}
          onPress={() => {
            feedback("dismiss")
            onClose()
          }}
        >
          <XIcon />
        </Button>
      ) : null}
    </View>
  )
}

function EventCalendarEventDetails<TData>({
  event,
  onClose,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  event: CalendarEvent<TData>
  onClose?: () => void
}) {
  const { calendar, resources } = useEventPanels<TData>(
    "EventCalendarEventDetails"
  )
  const { labels } = calendar
  const rows = resources?.filter((item) => event.resourceIds?.includes(item.id))
  const resolve = React.use(ChipPaletteContext)
  const times = getEventTimes(event, calendar.timeZone)
  const formatOptions = getFormatOptions(calendar)
  const source = calendar.calendars.find((item) => item.id === event.calendarId)
  const recurrence = event.recurrence
    ? describeEventRecurrence(event.recurrence, labels, formatOptions)
    : undefined
  const fill = resolve?.(resolveEventColor(event, calendar.calendars)).mark

  return (
    <View
      data-slot="event-calendar-event-details"
      className={cn("cn-event-calendar-event-details flex-col", className)}
      {...props}
    >
      <EventCalendarEventActions event={event} onClose={onClose} />
      <View className="cn-event-calendar-event-details-heading flex-row items-start">
        <View
          aria-hidden
          className="cn-event-calendar-event-details-swatch shrink-0"
          style={fill ? { backgroundColor: fill } : undefined}
        />
        <View className="min-w-0 flex-1 flex-col">
          <Text
            role="heading"
            className="cn-event-calendar-event-details-title"
          >
            {event.title || labels.noTitle}
          </Text>
          <Text className="cn-event-calendar-event-details-time">
            {`${formatEventDay(times.start, formatOptions)} · ${formatEventTimeRange(times, formatOptions)}`}
          </Text>
          {recurrence ? (
            <Text className="cn-event-calendar-event-details-time">
              {recurrence}
            </Text>
          ) : null}
        </View>
      </View>
      {rows?.length ? (
        <DetailsRow icon={<LayersIcon />}>
          {rows.map((item) => item.title).join(", ")}
        </DetailsRow>
      ) : null}
      {event.location ? (
        <DetailsRow icon={<MapPinIcon />}>{event.location}</DetailsRow>
      ) : null}
      {event.description ? (
        <DetailsRow icon={<AlignLeftIcon />}>{event.description}</DetailsRow>
      ) : null}
      {source ? (
        <DetailsRow icon={<CalendarIcon />}>{source.name}</DetailsRow>
      ) : null}
      {children}
    </View>
  )
}

function DetailsRow({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: string
}) {
  return (
    <View className="cn-event-calendar-event-details-row flex-row items-start">
      <View
        aria-hidden
        className="cn-event-calendar-event-details-icon shrink-0 items-center justify-center"
      >
        {icon}
      </View>
      <Text className="cn-event-calendar-event-details-row-text min-w-0 flex-1">
        {children}
      </Text>
    </View>
  )
}

export {
  EventCalendarEventActions,
  EventCalendarEventDetails,
  getEventCommandIcon,
}
