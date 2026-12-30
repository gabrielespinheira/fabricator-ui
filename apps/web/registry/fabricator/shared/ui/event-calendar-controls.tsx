"use client"

// The parts beside a calendar's grid: Today, the arrows, the period with its
// date picker, the views, Create, the settings, a mini month and the list of
// calendars. Each takes a `calendar`, so it works anywhere on the page.
import * as React from "react"
import { cn } from "cn"

import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  getDayBand,
  getVisibleDays,
  toEventCalendarWeekday,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Calendar } from "@/registry/bases/__base__/ui/calendar"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  EventPanelsContext,
  useCalendarPart,
} from "@/registry/bases/__base__/ui/event-calendar-context"
import { getChipColorStyle } from "@/registry/bases/__base__/ui/event-calendar-event"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// --- Header ------------------------------------------------------------------

type PartProps<TData> = { calendar?: EventViewController<TData> }

function EventCalendarToday<TData>({
  calendar: calendarProp,
  className,
  children,
  ...props
}: PartProps<TData> & React.ComponentProps<typeof Button>) {
  const calendar = useCalendarPart("EventCalendarToday", calendarProp)
  const command = calendar.getCommand("today", { source: "button" })
  if (!command) return null
  return (
    <Button
      data-slot="event-calendar-today"
      variant="outline"
      className={cn("cn-event-calendar-today", className)}
      disabled={!command.canRun}
      onClick={() => calendar.runCommand("today", { source: "button" })}
      {...props}
    >
      {children ?? command.label}
    </Button>
  )
}

function EventCalendarNavigation<TData>({
  calendar: calendarProp,
  className,
  children,
  ...props
}: PartProps<TData> & React.ComponentProps<"div">) {
  const calendar = useCalendarPart("EventCalendarNavigation", calendarProp)
  const previous = calendar.getCommand("previous", { source: "button" })
  const next = calendar.getCommand("next", { source: "button" })
  if (!children && !previous && !next) return null
  return (
    <div
      data-slot="event-calendar-navigation"
      className={cn(
        "cn-event-calendar-navigation flex items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          {previous ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={previous.label}
              disabled={!previous.canRun}
              onClick={() =>
                calendar.runCommand("previous", { source: "button" })
              }
            >
              <IconPlaceholder
                lucide="ChevronLeftIcon"
                tabler="IconChevronLeft"
                hugeicons="ArrowLeft01Icon"
                phosphor="CaretLeftIcon"
                remixicon="RiArrowLeftSLine"
              />
            </Button>
          ) : null}
          {next ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label={next.label}
              disabled={!next.canRun}
              onClick={() => calendar.runCommand("next", { source: "button" })}
            >
              <IconPlaceholder
                lucide="ChevronRightIcon"
                tabler="IconChevronRight"
                hugeicons="ArrowRight01Icon"
                phosphor="CaretRightIcon"
                remixicon="RiArrowRightSLine"
              />
            </Button>
          ) : null}
        </>
      )}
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
        aria-label={calendar.labels.chooseDate}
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
  const items = calendar.views.flatMap((view) => {
    const command = calendar.getCommand(`view-${view}`, { source: "button" })
    return command ? [{ value: view, label: command.label }] : []
  })
  return (
    <Select
      items={items}
      value={calendar.view}
      onValueChange={(value) => {
        calendar.runCommand(`view-${value}`, { source: "button" })
      }}
    >
      <SelectTrigger
        data-slot="event-calendar-view-select"
        aria-label={calendar.labels.view}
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
  const command = calendar.getCommand("create", { source: "button" })
  if (!command) return null
  return (
    <Button
      data-slot="event-calendar-create"
      className={cn("cn-event-calendar-create", className)}
      disabled={!command.canRun}
      onClick={() => calendar.runCommand("create", { source: "button" })}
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
          {command.label}
        </>
      )}
    </Button>
  )
}

const FIRST_WEEKDAYS = [0, 1, 6] as const
const SLOT_LENGTHS = [15, 30, 60] as const

// A Sunday, and one o'clock in the afternoon, to name days and hours from.
const NAMED_SUNDAY = Date.UTC(2026, 10, 1, 13)
const DAY = 24 * 60 * 60_000

/** Sunday, Monday and Saturday, in the calendar's language. */
function getWeekdayItems(locale: string) {
  const format = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    timeZone: "UTC",
  })
  return FIRST_WEEKDAYS.map((day) => ({
    value: String(day),
    label: format.format(NAMED_SUNDAY + day * DAY),
  }))
}

/** One o'clock both ways: "1:00 PM" and "13:00". */
function getHourCycleItems(locale: string) {
  return (["h12", "h23"] as const).map((hourCycle) => ({
    value: hourCycle,
    label: new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      hourCycle,
      timeZone: "UTC",
    }).format(NAMED_SUNDAY),
  }))
}

function EventCalendarSettings<TData>({
  calendar: calendarProp,
  className,
}: PartProps<TData> & { className?: string }) {
  const calendar = useCalendarPart("EventCalendarSettings", calendarProp)
  const { labels, locale, settings, setSettings } = calendar
  const id = React.useId()
  return (
    <Popover>
      <PopoverTriggerButton label={labels.settings} className={className} />
      <PopoverContent
        data-slot="event-calendar-settings"
        align="end"
        className="cn-event-calendar-settings"
      >
        <FieldGroup className="cn-event-calendar-settings-group">
          <Field orientation="horizontal">
            <FieldLabel htmlFor={`${id}-weekends`}>
              {labels.showWeekends}
            </FieldLabel>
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
            <FieldLabel htmlFor={`${id}-weeks`}>
              {labels.showWeekNumbers}
            </FieldLabel>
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
            label={labels.weekStartsOn}
            items={getWeekdayItems(locale)}
            value={String(settings.weekStartsOn)}
            onValueChange={(value) =>
              setSettings({
                weekStartsOn: toEventCalendarWeekday(Number(value)),
              })
            }
          />
          <SettingsSelect
            id={`${id}-cycle`}
            label={labels.timeFormat}
            items={getHourCycleItems(locale)}
            value={settings.hourCycle}
            onValueChange={(value) =>
              setSettings({ hourCycle: value === "h23" ? "h23" : "h12" })
            }
          />
          <SettingsSelect
            id={`${id}-snap`}
            label={labels.snapTo}
            items={SLOT_LENGTHS.map((minutes) => ({
              value: String(minutes),
              label: labels.duration(minutes),
            }))}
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

function PopoverTriggerButton({
  label,
  className,
}: {
  label: string
  className?: string
}) {
  return (
    <PopoverTrigger
      render={
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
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
  const { date, labels, view, range, timeZone, locale } = calendar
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
          return labels.dayName(dayFormat.format(day), {
            isToday: modifiers.today === true,
            isSelected: modifiers.selected === true,
          })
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
      aria-label={calendar.labels.calendars}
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
  EventCalendarCreateButton,
  EventCalendarMiniMonth,
  EventCalendarNavigation,
  EventCalendarSettings,
  EventCalendarSources,
  EventCalendarTitle,
  EventCalendarToday,
  EventCalendarViewSelect,
}
