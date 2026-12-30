"use client"

// The form for a new event or a changed one, made of parts: leave one out,
// change their order, or put fields of your own between them with
// `useEventForm`. Without children it draws all of them, or the short form.
import * as React from "react"
import { cn } from "cn"

import {
  EventFormContext,
  useEventForm,
  useEventFormState,
} from "@/registry/bases/__base__/hooks/use-event-form"
import {
  type CalendarEvent,
  formatEventDay,
  formatEventTimeRange,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/registry/bases/__base__/ui/combobox"
import { DatePicker } from "@/registry/bases/__base__/ui/date-picker"
import {
  type EventPanelResource,
  getFormatOptions,
  useEventPanels,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import { Input } from "@/registry/bases/__base__/ui/input"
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
  // Actions close the form; everything else is a field.
  const parts = React.Children.toArray(children)
  const isAction = (part: React.ReactNode) =>
    React.isValidElement(part) && part.type === EventFormActions
  const fields = parts.filter((part) => !isAction(part))
  const actions = parts.filter(isAction)
  return (
    <EventFormContext.Provider
      value={form as unknown as React.ContextType<typeof EventFormContext>}
    >
      <form
        data-slot="event-calendar-event-form"
        data-quick={isQuick || undefined}
        className={cn("cn-event-calendar-event-form flex flex-col", className)}
        onSubmit={(submit) => {
          submit.preventDefault()
          form.save()
        }}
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
        {parts.length > 0 ? actions : <EventFormActions />}
      </form>
    </EventFormContext.Provider>
  )
}

/** The short form shows no labels; a screen reader still reads them. */
function FormLabel({
  className,
  ...props
}: React.ComponentProps<typeof FieldLabel>) {
  const { isQuick } = useEventForm()
  return (
    <FieldLabel className={cn(isQuick && "sr-only", className)} {...props} />
  )
}

function EventFormTitle({
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  const { calendar, id, setTitle, title } = useEventForm()
  return (
    <Field>
      <FormLabel htmlFor={`${id}-title`}>{calendar.labels.title}</FormLabel>
      <Input
        id={`${id}-title`}
        autoFocus
        placeholder={calendar.labels.addTitle}
        value={title}
        onChange={(input) => setTitle(input.target.value)}
        className={cn("cn-event-calendar-event-form-title", className)}
        {...props}
      />
    </Field>
  )
}

/** The day and time in one line, with an app's notice about them below. */
function EventFormSummary({ className, ...props }: React.ComponentProps<"p">) {
  const { renderDraftNotice } = useEventPanels("EventFormSummary")
  const { allDay, calendar, endsAt, event, startsAt } = useEventForm()
  const format = getFormatOptions(calendar)
  return (
    <>
      <p
        className={cn("cn-event-calendar-event-form-summary", className)}
        {...props}
      >
        {`${formatEventDay(startsAt, format)} · ${formatEventTimeRange(
          { start: startsAt, end: endsAt, allDay },
          format
        )}`}
      </p>
      {renderDraftNotice?.(event)}
    </>
  )
}

/** All day or not, and when it starts and ends. */
function EventFormTimes() {
  const form = useEventForm()
  const { allDay, calendar, id, isOrdered } = form
  const { labels, settings } = calendar
  const time = {
    hourCycle: settings.hourCycle === "h23" ? 24 : 12,
    step: settings.slotMinutes,
  } as const
  return (
    <>
      <Field orientation="horizontal">
        <FieldLabel htmlFor={`${id}-all-day`}>{labels.allDay}</FieldLabel>
        <Switch
          id={`${id}-all-day`}
          checked={allDay}
          onCheckedChange={form.setAllDay}
        />
      </Field>
      <div className="cn-event-calendar-event-form-times grid">
        <Field>
          <FieldLabel htmlFor={`${id}-start-date`}>{labels.starts}</FieldLabel>
          <DatePicker
            id={`${id}-start-date`}
            value={form.startDay}
            onValueChange={(value) => value && form.setStartDay(value)}
          />
        </Field>
        {allDay ? null : (
          <Field>
            <FieldLabel htmlFor={`${id}-start-time`}>
              {labels.startTime}
            </FieldLabel>
            <TimeInput
              id={`${id}-start-time`}
              {...time}
              value={form.startTime}
              onValueChange={(value) => value && form.setStartTime(value)}
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor={`${id}-end-date`}>{labels.ends}</FieldLabel>
          <DatePicker
            id={`${id}-end-date`}
            value={form.endDay}
            aria-invalid={!isOrdered || undefined}
            onValueChange={(value) => value && form.setEndDay(value)}
          />
        </Field>
        {allDay ? null : (
          <Field data-invalid={!isOrdered || undefined}>
            <FieldLabel htmlFor={`${id}-end-time`}>{labels.endTime}</FieldLabel>
            <TimeInput
              id={`${id}-end-time`}
              {...time}
              value={form.endTime}
              aria-invalid={!isOrdered || undefined}
              onValueChange={(value) => value && form.setEndTime(value)}
            />
          </Field>
        )}
      </div>
    </>
  )
}

function FormSelect({
  field,
  label,
  items,
  value,
  onValueChange,
}: {
  field: string
  label: string
  items: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
}) {
  const { id } = useEventForm()
  return (
    <Field>
      <FormLabel htmlFor={`${id}-${field}`}>{label}</FormLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onValueChange(next)
        }}
      >
        <SelectTrigger id={`${id}-${field}`}>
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
      field="repeat"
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
      field="calendar"
      label={calendar.labels.calendar}
      items={calendarItems}
      value={calendarId}
      onValueChange={setCalendarId}
    />
  )
}

/** The row it takes, in a Resource Timeline. */
function EventFormResource() {
  const { id, resourceIds, resourceLabel, resources, setResourceIds } =
    useEventForm()
  if (!resources?.length) return null
  return (
    <Field>
      <FormLabel htmlFor={`${id}-resource`}>{resourceLabel}</FormLabel>
      <EventResourceSelect
        id={`${id}-resource`}
        resources={resources}
        value={resourceIds}
        onValueChange={setResourceIds}
      />
    </Field>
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
  const { calendar } = useEventForm()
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
  props: Omit<React.ComponentProps<typeof Input>, "value" | "onChange">
) {
  const { calendar, id, location, setLocation } = useEventForm()
  return (
    <Field>
      <FormLabel htmlFor={`${id}-location`}>
        {calendar.labels.location}
      </FormLabel>
      <Input
        id={`${id}-location`}
        placeholder={calendar.labels.addLocation}
        value={location}
        onChange={(input) => setLocation(input.target.value)}
        {...props}
      />
    </Field>
  )
}

function EventFormDescription(
  props: Omit<React.ComponentProps<typeof Textarea>, "value" | "onChange">
) {
  const { calendar, description, id, setDescription } = useEventForm()
  return (
    <Field>
      <FormLabel htmlFor={`${id}-description`}>
        {calendar.labels.description}
      </FormLabel>
      <Textarea
        id={`${id}-description`}
        placeholder={calendar.labels.addDescription}
        value={description}
        onChange={(input) => setDescription(input.target.value)}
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
}: React.ComponentProps<"div">) {
  const { calendar, cancel, isQuick, isValid, showMoreOptions } = useEventForm()
  const { labels } = calendar
  return (
    <div
      className={cn(
        "cn-event-calendar-event-form-actions flex items-center justify-end",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          {isQuick && showMoreOptions ? (
            <Button type="button" variant="ghost" onClick={showMoreOptions}>
              {labels.moreOptions}
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={cancel}>
              {labels.cancel}
            </Button>
          )}
          <Button type="submit" disabled={!isValid}>
            {labels.save}
          </Button>
        </>
      )}
    </div>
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
