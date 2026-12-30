// The parts beside a calendar's grid: Today, the arrows, the period with its
// date picker, the views, Create, the settings, a mini month and the list of
// calendars. Each takes a `calendar`, so it works anywhere on the screen.
import * as React from "react"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  SettingsIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { type EventViewController } from "@/registry/fabricator/shared/hooks/use-event-store"
import {
  type CalendarSource,
  type EventCalendarView,
  getDayBand,
  getVisibleDays,
  toEventCalendarWeekday,
} from "@/registry/fabricator/shared/lib/event-calendar-model"
import { Button } from "@/registry/native/ui/button"
import { Calendar } from "@/registry/native/ui/calendar"
import { Checkbox } from "@/registry/native/ui/checkbox"
import {
  EventPanelsContext,
  useCalendarPart,
} from "@/registry/native/ui/event-calendar-context"
import {
  ChipPaletteContext,
  ChipPaletteProvider,
} from "@/registry/native/ui/event-calendar-event"
import { Field, FieldGroup, FieldLabel } from "@/registry/native/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import { Switch } from "@/registry/native/ui/switch"
import { Text, TextStyle } from "@/registry/native/ui/text"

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
      onPress={() => calendar.runCommand("today", { source: "button" })}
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
}: PartProps<TData> & React.ComponentProps<typeof View>) {
  const calendar = useCalendarPart("EventCalendarNavigation", calendarProp)
  const previous = calendar.getCommand("previous", { source: "button" })
  const next = calendar.getCommand("next", { source: "button" })
  if (!children && !previous && !next) return null
  return (
    <View
      data-slot="event-calendar-navigation"
      className={cn(
        "cn-event-calendar-navigation flex-row items-center",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          {previous ? (
            <Button
              data-sound="page"
              variant="ghost"
              size="icon"
              accessibilityLabel={previous.label}
              disabled={!previous.canRun}
              onPress={() =>
                calendar.runCommand("previous", { source: "button" })
              }
            >
              <ChevronLeftIcon />
            </Button>
          ) : null}
          {next ? (
            <Button
              data-sound="page"
              variant="ghost"
              size="icon"
              accessibilityLabel={next.label}
              disabled={!next.canRun}
              onPress={() => calendar.runCommand("next", { source: "button" })}
            >
              <ChevronRightIcon />
            </Button>
          ) : null}
        </>
      )}
    </View>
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
}: PartProps<TData> & React.ComponentProps<typeof View>) {
  const calendar = useCalendarPart("EventCalendarTitle", calendarProp)
  const [open, setOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <View
        data-slot="event-calendar-title"
        role="heading"
        accessibilityLiveRegion="polite"
        className={cn("cn-event-calendar-title min-w-0 shrink", className)}
        {...props}
      >
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              data-slot="event-calendar-title-trigger"
              accessibilityHint={calendar.labels.chooseDate}
              className="cn-event-calendar-title-trigger"
            />
          }
        >
          <Text
            numberOfLines={1}
            className="cn-event-calendar-title-text min-w-0 shrink"
          >
            {calendar.title}
          </Text>
          <View data-slot="event-calendar-title-icon" className="shrink-0">
            <TextStyle className="cn-event-calendar-title-icon">
              <ChevronDownIcon />
            </TextStyle>
          </View>
        </PopoverTrigger>
      </View>
      <PopoverContent
        data-slot="event-calendar-date-picker"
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
    <Select<EventCalendarView>
      items={items}
      value={calendar.view}
      onValueChange={(value) => {
        calendar.runCommand(`view-${value}`, { source: "button" })
      }}
    >
      <SelectTrigger
        data-slot="event-calendar-view-select"
        accessibilityLabel={calendar.labels.view}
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
  const context = React.use(EventPanelsContext)
  const command = calendar.getCommand("create", { source: "button" })
  if (!command) return null
  return (
    <Button
      data-slot="event-calendar-create"
      className={cn("cn-event-calendar-create", className)}
      disabled={!command.canRun}
      onPress={() => {
        context?.setAnchor(null)
        // As from the grid: a new event starts in the short form here.
        calendar.runCommand("create", { source: "button", surface: "grid" })
      }}
      {...props}
    >
      {children ?? (
        <>
          <PlusIcon />
          <Text>{command.label}</Text>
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
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={labels.settings}
            className={cn("cn-event-calendar-settings-trigger", className)}
          />
        }
      >
        <SettingsIcon />
      </PopoverTrigger>
      <PopoverContent
        data-slot="event-calendar-settings"
        align="end"
        className="cn-event-calendar-settings"
      >
        <FieldGroup className="cn-event-calendar-settings-group">
          <Field orientation="horizontal">
            <FieldLabel>{labels.showWeekends}</FieldLabel>
            <Switch
              size="sm"
              accessibilityLabel={labels.showWeekends}
              checked={settings.showWeekends}
              onCheckedChange={(checked) =>
                setSettings({ showWeekends: checked })
              }
            />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>{labels.showWeekNumbers}</FieldLabel>
            <Switch
              size="sm"
              accessibilityLabel={labels.showWeekNumbers}
              checked={settings.showWeekNumbers}
              onCheckedChange={(checked) =>
                setSettings({ showWeekNumbers: checked })
              }
            />
          </Field>
          <SettingsSelect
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
            label={labels.timeFormat}
            items={getHourCycleItems(locale)}
            value={settings.hourCycle}
            onValueChange={(value) =>
              setSettings({ hourCycle: value === "h23" ? "h23" : "h12" })
            }
          />
          <SettingsSelect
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

function SettingsSelect({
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
    <Field orientation="horizontal">
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string") onValueChange(next)
        }}
      >
        <SelectTrigger
          size="sm"
          accessibilityLabel={label}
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
  const { date, labels, locale, range, timeZone, view } = calendar
  const dayFormat = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "full" }),
    [locale]
  )
  const { weekStartsOn } = calendar.settings
  const [month, setMonth] = React.useState(date)
  // The shown month follows the calendar when it moves elsewhere.
  const [shownDate, setShownDate] = React.useState(date)
  if (shownDate !== date) {
    setShownDate(date)
    setMonth(date)
  }
  const visible = getVisibleDays(view, date, range, timeZone)
  const bandOf = (day: Date) => getDayBand(day, visible, weekStartsOn, timeZone)
  return (
    <Calendar
      data-slot="event-calendar-mini-month"
      mode="single"
      selected={calendar.date}
      onSelect={(day: Date | undefined) => {
        if (!day) return
        calendar.goTo(day)
        onDateSelect?.(day)
      }}
      month={month}
      onMonthChange={setMonth}
      weekStartsOn={weekStartsOn}
      labels={{
        labelDayButton: (day, modifiers) =>
          labels.dayName(dayFormat.format(day), {
            isToday: modifiers.today === true,
            isSelected: modifiers.selected === true,
          }),
      }}
      modifiers={{
        inView: (day: Date) => bandOf(day).isInView,
        inViewStart: (day: Date) => bandOf(day).isStart,
        inViewEnd: (day: Date) => bandOf(day).isEnd,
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
}: PartProps<TData> & React.ComponentProps<typeof View>) {
  const calendar = useCalendarPart("EventCalendarSources", calendarProp)
  if (calendar.calendars.length === 0) return null
  return (
    <ChipPaletteProvider>
      <View
        data-slot="event-calendar-sources"
        role="group"
        accessibilityLabel={calendar.labels.calendars}
        className={cn("cn-event-calendar-sources flex-col", className)}
        {...props}
      >
        {calendar.calendars.map((source) => (
          <EventCalendarSource
            key={source.id}
            source={source}
            onToggle={() => calendar.toggleCalendar(source.id)}
          />
        ))}
      </View>
    </ChipPaletteProvider>
  )
}

function EventCalendarSource({
  source,
  onToggle,
}: {
  source: CalendarSource
  onToggle: () => void
}) {
  const resolve = React.use(ChipPaletteContext)
  const fill = resolve?.(source.color).mark
  const isVisible = source.visible !== false
  return (
    <Field orientation="horizontal" className="cn-event-calendar-source">
      <Checkbox
        accessibilityLabel={source.name}
        checked={isVisible}
        onCheckedChange={onToggle}
        className="cn-event-calendar-source-checkbox"
      />
      <View
        aria-hidden
        className="cn-event-calendar-source-swatch shrink-0"
        style={fill ? { backgroundColor: fill } : undefined}
      />
      <FieldLabel onPress={onToggle} className="min-w-0 flex-1">
        {source.name}
      </FieldLabel>
    </Field>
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
