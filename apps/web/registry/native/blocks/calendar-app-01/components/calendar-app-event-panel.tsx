// The event beside the week, or the next one: when and where it is, the way
// in, who is going and your answer. A desktop docks it, a narrower iPad or
// tablet lays it over the week, and a phone raises it as a drawer; the App
// Shell's panel picks by the room left.
import * as React from "react"
import {
  BellIcon,
  CalendarIcon,
  CopyIcon,
  IconProvider,
  MapPinIcon,
  PencilIcon,
  Trash2Icon,
  TriangleAlertIcon,
  VideoIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

import {
  type CalendarAppCalendar,
  type CalendarAppEvent,
  type CalendarAppEventData,
  type CalendarAppGuest,
  type CalendarAppResponse,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-events"
import {
  CALENDAR_APP_REMINDERS,
  CALENDAR_APP_RESPONSE_LABELS,
  describeEventWhen,
  describeResponses,
  orderGuests,
  summarizeResponses,
  withYourResponse,
} from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import {
  describeRecurrence,
  EventCalendarRecurrenceError,
  parseRecurrence,
} from "@/registry/bases/__base__/lib/event-calendar-recurrence"
import {
  CalendarAppChoice,
  CalendarAppMenu,
  CalendarAppValueMenu,
  notifyCalendarApp,
} from "@/registry/native/blocks/calendar-app-01/components/calendar-app-controls"
import { CalendarAppDot } from "@/registry/native/blocks/calendar-app-01/components/calendar-app-sidebar"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Alert, AlertDescription, AlertTitle } from "@/registry/native/ui/alert"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Avatar } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { type EventCalendarController } from "@/registry/native/ui/event-calendar"
import { ChipPaletteProvider } from "@/registry/native/ui/event-calendar-event"
import { Text, TextStyle } from "@/registry/native/ui/text"

export const CALENDAR_APP_EVENT_PANEL = "event"

const RESPONSES = [
  { value: "yes", label: "Yes" },
  { value: "maybe", label: "Maybe" },
  { value: "no", label: "No" },
] as const

/** An overlap, and the next time the event would fit. */
export type CalendarAppConflict = {
  title: string
  time: string
  move?: { label: string; asksScope: boolean; onMove: () => void }
}

export function CalendarAppConflictAlert({
  conflict,
}: {
  conflict: CalendarAppConflict
}) {
  // The native alert's body holds text alone, so the way out of the overlap
  // stands under it rather than inside it.
  return (
    <View className="items-start gap-(--density-8)">
      <Alert variant="warning" className="self-stretch">
        <TriangleAlertIcon />
        <AlertTitle>{`Overlaps ${conflict.title}`}</AlertTitle>
        <AlertDescription tabular>{conflict.time}</AlertDescription>
        {conflict.move?.asksScope ? (
          <AlertDescription>Choose which occurrences to move.</AlertDescription>
        ) : null}
      </Alert>
      {conflict.move ? (
        <Button variant="outline" size="sm" onPress={conflict.move.onMove}>
          {conflict.move.label}
        </Button>
      ) : null}
    </View>
  )
}

type EventPanelProps = {
  calendar: EventCalendarController<CalendarAppEventData>
  calendars: CalendarAppCalendar[]
  /** The event open in the panel, or the next one; neither shows an empty state. */
  event: CalendarAppEvent | undefined
  /** The event is being created: there is nothing to edit yet. */
  isDraft: boolean
  /** "in 12 min", when the event is the next one. */
  startsIn: string | undefined
  isOver: boolean
  conflict: CalendarAppConflict | undefined
  response: CalendarAppResponse | undefined
  onResponseChange: (response: CalendarAppResponse) => void
  reminderMinutes: number | undefined
  onReminderChange: (minutes: number) => void
}

export function CalendarAppEventPanel(props: EventPanelProps) {
  const { calendar, event, isDraft, startsIn, response, onResponseChange } =
    props
  const insets = useSafeAreaInsets()
  const space = parseNumber(useCSSVariable("--density-16"), 16)
  // A drawer or a sheet reaches the screen's foot; a docked panel's card
  // already stops short of it.
  const { isFloating } = useShellPanel(CALENDAR_APP_EVENT_PANEL)
  const foot = space + (isFloating ? insets.bottom : 0)
  const you = event?.data?.guests?.find((guest) => guest.isYou)
  const isInvited = you !== undefined && !you.isOrganizer
  const canEdit = event !== undefined && !isDraft && calendar.canEdit(event)
  const hasFooter = event !== undefined && isInvited

  return (
    <AppShellPanel
      id={CALENDAR_APP_EVENT_PANEL}
      label="Event details"
      defaultOpen
      defaultWidth={320}
      minWidth={300}
      maxWidth={480}
    >
      <AppShellPanelHeader className="ps-(--density-16)">
        <AppShellPanelTitle>
          {startsIn ? (
            <>
              {"Up next "}
              <Text weight="regular" tone="muted" tabular>
                {startsIn}
              </Text>
            </>
          ) : isDraft ? (
            "New event"
          ) : (
            "Event details"
          )}
        </AppShellPanelTitle>
        {event && canEdit ? (
          <CalendarAppMenu
            label="Event actions"
            entries={[
              {
                id: "edit",
                label: "Edit event…",
                icon: PencilIcon,
                onSelect: () => calendar.editEvent(event),
              },
              {
                id: "duplicate",
                label: "Duplicate",
                icon: CopyIcon,
                onSelect: () => calendar.duplicateEvent(event),
              },
              {
                id: "delete",
                label: "Delete event",
                icon: Trash2Icon,
                isDestructive: true,
                onSelect: () => calendar.deleteEvent(event),
              },
            ]}
          />
        ) : null}
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent
        contentContainerClassName="grow"
        contentContainerStyle={hasFooter ? undefined : { paddingBottom: foot }}
      >
        {/* A drawer leaves the React tree: the dots read their colours here. */}
        <ChipPaletteProvider>
          {event ? (
            <CalendarAppEventDetails {...props} key={event.id} event={event} />
          ) : (
            <Empty className="flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarIcon />
                </EmptyMedia>
                <EmptyTitle>Nothing ahead</EmptyTitle>
                <EmptyDescription>
                  Select an event to see where it is and who is going.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </ChipPaletteProvider>
      </AppShellPanelContent>
      {hasFooter ? (
        <View
          className="shrink-0 flex-row items-center justify-between gap-(--density-12) px-(--density-16) pt-(--density-12)"
          style={{ paddingBottom: foot }}
        >
          <Text weight="medium">Going?</Text>
          <CalendarAppChoice
            label="Going?"
            options={RESPONSES}
            value={response}
            onValueChange={onResponseChange}
            className="max-w-56 flex-1"
          />
        </View>
      ) : null}
    </AppShellPanel>
  )
}

function describeRepeat(recurrence: string | undefined) {
  if (!recurrence) return undefined
  try {
    return describeRecurrence(parseRecurrence(recurrence).rule)
  } catch (error) {
    // A rule from another app, outside what the model reads, still repeats.
    if (error instanceof EventCalendarRecurrenceError) return "Repeats"
    throw error
  }
}

/** "Join Zoom call" opens "The Zoom call": an app this block doesn't have. */
function describeConference(label: string) {
  return label.replace(/^Join /, "The ")
}

function CalendarAppEventDetails({
  calendar,
  calendars,
  event,
  isOver,
  conflict,
  response,
  reminderMinutes,
  onReminderChange,
}: EventPanelProps & { event: CalendarAppEvent }) {
  const source = calendars.find(({ id }) => id === event.calendarId)
  const guests = orderGuests(
    withYourResponse(event.data?.guests ?? [], response)
  )
  const conference = isOver ? undefined : event.data?.conference
  const repeat = describeRepeat(event.recurrence)
  const when = describeEventWhen(event, {
    locale: calendar.locale,
    timeZone: calendar.timeZone,
    hourCycle: calendar.settings.hourCycle,
  })

  return (
    <View className="gap-(--density-gap-20) px-(--density-16) pt-(--density-8) pb-(--density-16)">
      <View className="gap-(--density-4)">
        <Text variant="h3" weight="semibold">
          {event.title || "(No title)"}
        </Text>
        <Text tone="muted" tabular>
          {when.day}
        </Text>
        <Text tone="muted" tabular>
          {when.time}
        </Text>
        {repeat ? <Text tone="muted">{repeat}</Text> : null}
      </View>

      {conflict ? <CalendarAppConflictAlert conflict={conflict} /> : null}

      {conference ? (
        <Button
          className="self-stretch"
          onPress={() =>
            notifyCalendarApp(
              `${describeConference(conference.label)} opens here.`
            )
          }
        >
          <VideoIcon />
          {conference.label}
        </Button>
      ) : null}

      <View className="gap-(--density-4)">
        {event.location ? (
          <DetailsRow icon={<MapPinIcon />}>
            <Text accessibilityLabel={`Place, ${event.location}`}>
              {event.location}
            </Text>
          </DetailsRow>
        ) : null}
        {source ? (
          <DetailsRow
            icon={<CalendarAppDot color={event.color ?? source.color} />}
          >
            <Text accessibilityLabel={`Calendar, ${source.name}`}>
              {source.name}
            </Text>
          </DetailsRow>
        ) : null}
        {reminderMinutes === undefined || isOver ? null : (
          <DetailsRow icon={<BellIcon />}>
            <CalendarAppValueMenu
              label="Reminder"
              options={CALENDAR_APP_REMINDERS}
              value={String(reminderMinutes)}
              onValueChange={(value) => onReminderChange(Number(value))}
            />
          </DetailsRow>
        )}
      </View>

      {guests.length > 1 ? (
        <View className="gap-(--density-8)">
          <View className="flex-row items-baseline justify-between gap-(--density-12)">
            <Text weight="medium" role="heading">
              {`${guests.length} guests`}
            </Text>
            <Text
              variant="sm"
              tone="muted"
              tabular
              accessibilityLiveRegion="polite"
              className="min-w-0 shrink text-right"
            >
              {describeResponses(summarizeResponses(guests))}
            </Text>
          </View>
          <View>
            {guests.map((guest) => (
              <GuestRow key={guest.id} guest={guest} />
            ))}
          </View>
        </View>
      ) : null}

      {event.description ? (
        <View className="gap-(--density-4)">
          <Text weight="medium" role="heading">
            Notes
          </Text>
          <Text tone="muted">{event.description}</Text>
        </View>
      ) : null}
    </View>
  )
}

function GuestRow({ guest }: { guest: CalendarAppGuest }) {
  const response = guest.response ?? "awaiting"
  const note = guest.isOrganizer ? "Organizer" : undefined
  return (
    <View className="min-h-(--density-36) flex-row items-center gap-(--density-10)">
      <Avatar size="sm" src={guest.avatar} alt="" fallback={guest.initials} />
      <Text numberOfLines={1} className="min-w-0 flex-1">
        {`${guest.name}${guest.isYou ? " (you)" : ""}`}
      </Text>
      <Text
        variant="sm"
        tone="muted"
        className={cn(
          "shrink-0",
          guest.isYou && response === "awaiting" && "text-warning-text"
        )}
      >
        {note ?? CALENDAR_APP_RESPONSE_LABELS[response]}
      </Text>
    </View>
  )
}

/** A fact with its icon; the value's own label names it for VoiceOver. */
function DetailsRow({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  return (
    <View className="flex-row items-start gap-(--density-12)">
      <View
        aria-hidden
        className="h-(--density-28) w-(--density-16) shrink-0 items-center justify-center"
      >
        <TextStyle className="text-muted-foreground">
          <IconProvider size={iconSize}>{icon}</IconProvider>
        </TextStyle>
      </View>
      <View className="min-h-(--density-28) min-w-0 flex-1 flex-row items-center">
        {children}
      </View>
    </View>
  )
}
