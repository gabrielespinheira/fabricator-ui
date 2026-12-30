// The form for a new event or a changed one, made of parts: leave one out,
// change their order, or put fields of your own between them with
// `useEventForm`. Without children it draws all of them, or the short form.
import * as React from "react"
import { cn } from "cn"
import { ScrollView, useWindowDimensions, View } from "react-native"

import {
  EventFormContext,
  useEventForm,
  useEventFormState,
} from "@/registry/fabricator/shared/hooks/use-event-form"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { Button } from "@/registry/native/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/native/ui/combobox"
import { DatePicker } from "@/registry/native/ui/date-picker"
import {
  type EventPanelResource,
  getFormatOptions,
  useEventPanels,
} from "@/registry/native/ui/event-calendar-context"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { Textarea } from "@/registry/native/ui/textarea"
import { TimeInput } from "@/registry/native/ui/time-input"

type EventCalendarEventFormProps<TData> = {
  /** The event to write; the one the calendar has open when unset. */
  event?: CalendarEvent<TData>
  isNew?: boolean
  /** The short form a new event starts in: title, time and calendar. */
  isQuick?: boolean
  onCancel?: () => void
  /** Opens the full form with what the short one holds so far. */
  onMoreOptions?: (draft: CalendarEvent<TData>) => void
  className?: string
  /** The form's fields, and its actions with `EventFormActions`. */
  children?: React.ReactNode
}

function EventCalendarEventForm<TData>({
  event: eventProp,
  isNew: isNewProp,
  ...props
}: EventCalendarEventFormProps<TData>) {
  const { calendar } = useEventPanels<TData>("EventCalendarEventForm")
  const { panel } = calendar
  const open = panel && panel.kind !== "details" ? panel : undefined
  const event = eventProp ?? open?.event
  if (!event) return null
  return (
    <EventFormBody
      key={event.id}
      event={event}
      isNew={isNewProp ?? (eventProp === undefined && open?.kind === "create")}
      {...props}
    />
  )
}

/** How much of the screen the fields take before they scroll. */
const FIELDS_SHARE = 0.4

function EventFormBody<TData>({
  event,
  isNew,
  isQuick,
  onCancel,
  onMoreOptions,
  className,
  children,
}: EventCalendarEventFormProps<TData> & { event: CalendarEvent<TData> }) {
  const { calendar, resources, resourceLabel, getConflict } =
    useEventPanels<TData>("EventCalendarEventForm")
  const form = useEventFormState<TData>({
    calendar,
    event,
    isNew,
    isQuick,
    resources,
    resourceLabel,
    getConflict,
    onClose: onCancel,
    onMoreOptions,
  })
  // The full form is taller than a phone with its keyboard up: its fields
  // scroll, its actions stay.
  const { height } = useWindowDimensions()
  const parts = React.Children.toArray(children)
  const isAction = (part: React.ReactNode) =>
    React.isValidElement(part) && part.type === EventFormActions
  const fields = parts.filter((part) => !isAction(part))
  const actions = parts.filter(isAction)
  return (
    <EventFormContext
      value={form as unknown as React.ContextType<typeof EventFormContext>}
    >
      <View
        data-slot="event-calendar-event-form"
        data-quick={isQuick}
        className={cn("cn-event-calendar-event-form flex-col", className)}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!isQuick}
          style={isQuick ? undefined : { maxHeight: height * FIELDS_SHARE }}
        >
          <FieldGroup className="cn-event-calendar-event-form-fields">
            {parts.length > 0 ? (
              fields
            ) : isQuick ? (
              <>
                <EventFormTitle />
                <EventFormSummary />
                <EventFormResource />
                <EventFormCalendar />
              </>
            ) : (
              <>
                <EventFormTitle />
                <EventFormTimes />
                <EventFormRepeat />
                <EventFormResource />
                <EventFormCalendar />
                <EventFormLocation />
                <EventFormDescription />
              </>
            )}
            {form.problem ? <FieldError>{form.problem}</FieldError> : null}
          </FieldGroup>
        </ScrollView>
        {parts.length > 0 ? actions : <EventFormActions />}
      </View>
    </EventFormContext>
  )
}

/** The short form shows no labels; its controls still say theirs. */
function FormLabel(props: React.ComponentProps<typeof FieldLabel>) {
  const { isQuick } = useEventForm()
  return isQuick ? null : <FieldLabel {...props} />
}

function EventFormTitle({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChangeText">) {
  const { calendar, save, setTitle, title } = useEventForm()
  const { labels } = calendar
  return (
    <Field>
      <FormLabel>{labels.title}</FormLabel>
      <Input
        autoFocus
        placeholder={labels.addTitle}
        accessibilityLabel={labels.title}
        value={title}
        returnKeyType="done"
        onChangeText={setTitle}
        onSubmitEditing={save}
        className={cn("cn-event-calendar-event-form-title", className)}
        {...props}
      />
    </Field>
  )
}

/** The day and time in one line, with an app's notice about them below. */
function EventFormSummary({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { renderDraftNotice } = useEventPanels("EventFormSummary")
  const { allDay, calendar, endsAt, event, startsAt } = useEventForm()
  const format = getFormatOptions(calendar)
  return (
    <>
      <Text
        className={cn("cn-event-calendar-event-form-summary", className)}
        {...props}
      >
        {`${formatEventDay(startsAt, format)} · ${formatEventTimeRange(
          { start: startsAt, end: endsAt, allDay },
          format
        )}`}
      </Text>
      {renderDraftNotice?.(event)}
    </>
  )
}

/** All day or not, and when it starts and ends. */
function EventFormTimes() {
  const form = useEventForm()
  const { allDay, calendar, isOrdered } = form
  const { labels, settings } = calendar
  const time = {
    hourCycle: settings.hourCycle === "h23" ? 24 : 12,
    step: settings.slotMinutes,
  } as const
  return (
    <>
      <Field orientation="horizontal">
        <FieldLabel>{labels.allDay}</FieldLabel>
        <Switch
          accessibilityLabel={labels.allDay}
          checked={allDay}
          onCheckedChange={form.setAllDay}
        />
      </Field>
      <View className="cn-event-calendar-event-form-times flex-row flex-wrap">
        <Field className="cn-event-calendar-event-form-time">
          <FieldLabel>{labels.starts}</FieldLabel>
          <DatePicker
            accessibilityLabel={labels.starts}
            value={form.startDay}
            onValueChange={(value) => value && form.setStartDay(value)}
          />
        </Field>
        {allDay ? null : (
          <Field className="cn-event-calendar-event-form-time">
            <FieldLabel>{labels.startTime}</FieldLabel>
            <TimeInput
              accessibilityLabel={labels.startTime}
              {...time}
              value={form.startTime}
              onValueChange={(value) => value && form.setStartTime(value)}
            />
          </Field>
        )}
        <Field className="cn-event-calendar-event-form-time">
          <FieldLabel>{labels.ends}</FieldLabel>
          <DatePicker
            accessibilityLabel={labels.ends}
            value={form.endDay}
            aria-invalid={!isOrdered}
            onValueChange={(value) => value && form.setEndDay(value)}
          />
        </Field>
        {allDay ? null : (
          <Field
            data-invalid={!isOrdered}
            className="cn-event-calendar-event-form-time"
          >
            <FieldLabel>{labels.endTime}</FieldLabel>
            <TimeInput
              accessibilityLabel={labels.endTime}
              {...time}
              value={form.endTime}
              aria-invalid={!isOrdered}
              onValueChange={(value) => value && form.setEndTime(value)}
            />
          </Field>
        )}
      </View>
    </>
  )
}

function FormSelect({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string
  items: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
}) {
  return (
    <Field>
      <FormLabel>{label}</FormLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onValueChange(next)
        }}
      >
        <SelectTrigger accessibilityLabel={label}>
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

function EventFormRepeat() {
  const { calendar, recurrence, repeatItems, setRecurrence } = useEventForm()
  return (
    <FormSelect
      label={calendar.labels.repeat}
      items={repeatItems}
      value={recurrence}
      onValueChange={setRecurrence}
    />
  )
}

/** Which calendar it's in. Nothing to choose with one. */
function EventFormCalendar() {
  const { calendar, calendarId, calendarItems, setCalendarId } = useEventForm()
  if (calendarItems.length < 2) return null
  return (
    <FormSelect
      label={calendar.labels.calendar}
      items={calendarItems}
      value={calendarId}
      onValueChange={setCalendarId}
    />
  )
}

/** The row it takes, in a Resource Timeline. */
function EventFormResource() {
  const { resourceIds, resourceLabel, resources, setResourceIds } =
    useEventForm()
  if (!resources?.length) return null
  return (
    <Field>
      <FormLabel>{resourceLabel}</FormLabel>
      <EventResourceSelect
        label={resourceLabel}
        resources={resources}
        value={resourceIds}
        onValueChange={setResourceIds}
      />
    </Field>
  )
}

/** Rows shown at once; typing finds the rest. */
const MAX_RESOURCES_SHOWN = 50

/**
 * The row an event takes. An event in several rows keeps the others when one
 * is picked here.
 */
function EventResourceSelect({
  label,
  resources,
  value,
  onValueChange,
}: {
  label: string
  resources: readonly EventPanelResource[]
  value: string[]
  onValueChange: (value: string[]) => void
}) {
  const { calendar } = useEventForm()
  const items = resources.filter((item) => item.editable !== false)
  const selected = resources.find((item) => item.id === value[0]) ?? null
  return (
    <Combobox<EventPanelResource>
      items={items}
      limit={MAX_RESOURCES_SHOWN}
      value={selected}
      itemToStringLabel={(item) => item.title}
      onValueChange={(item) => {
        if (item) onValueChange([item.id, ...value.slice(1)])
      }}
    >
      <ComboboxInput accessibilityLabel={label} placeholder={label} />
      <ComboboxContent>
        <ComboboxEmpty>{calendar.labels.nothingMatches}</ComboboxEmpty>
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

function EventFormLocation(
  props: Omit<React.ComponentProps<typeof Input>, "value" | "onChangeText">
) {
  const { calendar, location, setLocation } = useEventForm()
  const { labels } = calendar
  return (
    <Field>
      <FormLabel>{labels.location}</FormLabel>
      <Input
        placeholder={labels.addLocation}
        accessibilityLabel={labels.location}
        value={location}
        onChangeText={setLocation}
        {...props}
      />
    </Field>
  )
}

function EventFormDescription(
  props: Omit<React.ComponentProps<typeof Textarea>, "value" | "onChangeText">
) {
  const { calendar, description, setDescription } = useEventForm()
  const { labels } = calendar
  return (
    <Field>
      <FormLabel>{labels.description}</FormLabel>
      <Textarea
        placeholder={labels.addDescription}
        accessibilityLabel={labels.description}
        value={description}
        onChangeText={setDescription}
        {...props}
      />
    </Field>
  )
}

/** Save, beside Cancel or, in the short form, More options. */
function EventFormActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { calendar, cancel, isQuick, isValid, save, showMoreOptions } =
    useEventForm()
  const { labels } = calendar
  return (
    <View
      className={cn(
        "cn-event-calendar-event-form-actions flex-row items-center justify-end",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          {isQuick && showMoreOptions ? (
            <Button variant="ghost" onPress={showMoreOptions}>
              {labels.moreOptions}
            </Button>
          ) : (
            <Button variant="ghost" onPress={cancel}>
              {labels.cancel}
            </Button>
          )}
          <Button disabled={!isValid} onPress={save}>
            {labels.save}
          </Button>
        </>
      )}
    </View>
  )
}

export {
  EventCalendarEventForm,
  EventFormActions,
  EventFormCalendar,
  EventFormDescription,
  EventFormLocation,
  EventFormRepeat,
  EventFormResource,
  EventFormSummary,
  EventFormTimes,
  EventFormTitle,
  type EventCalendarEventFormProps,
}
