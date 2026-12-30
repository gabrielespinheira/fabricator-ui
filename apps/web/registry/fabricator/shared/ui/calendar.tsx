"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  type ChevronProps,
  type DayButton,
  DayPicker,
  type DayProps,
  type DropdownProps,
  getDefaultClassNames,
  type Locale,
  type RootProps,
  useDayPicker,
  type WeekNumberProps,
} from "react-day-picker"

import { CONTROL_LABELS } from "@/registry/bases/__base__/lib/control-labels"
import { useDateLocale } from "@/registry/bases/__base__/lib/date-locale"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const defaultClassNames = getDefaultClassNames()

// DayPicker takes its parts' classes as a map, and the style map reaches
// only JSX classNames and cva: each part is a cva.
const calendarMonthsVariants = cva(
  "cn-calendar-months relative flex flex-col md:flex-row"
)
const calendarMonthVariants = cva("cn-calendar-month flex w-full flex-col")
const calendarNavVariants = cva(
  "cn-calendar-nav pointer-events-none absolute inset-x-0 top-0 flex w-full items-center justify-between"
)
const calendarNavButtonVariants = cva("cn-calendar-nav-button select-none")
const calendarMonthCaptionVariants = cva(
  "cn-calendar-month-caption flex w-full items-center justify-center"
)
const calendarDropdownsVariants = cva(
  "cn-calendar-dropdowns flex w-full items-center justify-center"
)
const calendarCaptionVariants = cva("cn-calendar-caption select-none")
const calendarCaptionLabelVariants = cva(
  "cn-calendar-caption-label flex items-center select-none"
)
const calendarWeekdayVariants = cva(
  "cn-calendar-weekday flex flex-1 items-center justify-center select-none"
)
const calendarWeekNumberVariants = cva(
  "cn-calendar-week-number flex flex-none items-center justify-center select-none"
)
const calendarDayVariants = cva(
  "cn-calendar-day relative aspect-square flex-1 text-center select-none"
)
const calendarFooterVariants = cva("cn-calendar-footer")

// Fabricator override of the upstream calendar: the month and year dropdowns
// (captionLayout="dropdown") are the library's Select instead of a native
// <select>, so their list looks and moves like every other popup. Every day
// state is drawn on the day's button; the cell only draws the range band.

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  locale: localeProp,
  formatters,
  labels,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"]
}) {
  const words = useLabels(CONTROL_LABELS)
  const rootLocale = useDateLocale()
  const locale = localeProp ?? rootLocale
  // "dezembro de 2026", where a date-fns pattern would drop the "de".
  const formatMonth =
    locale && locale === rootLocale
      ? (date: Date) =>
          date.toLocaleDateString(locale.code, {
            month: "long",
            year: "numeric",
          })
      : undefined
  // A DayPicker locale can bring its own words, and keeps them.
  const hasOwnWords = localeProp !== undefined && "labels" in localeProp
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "cn-calendar group/calendar bg-background in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      locale={locale}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString(locale?.code, { month: "long" }),
        ...(formatMonth ? { formatCaption: formatMonth } : {}),
        ...formatters,
      }}
      labels={{
        labelDayButton: (date, modifiers, options) => {
          // A day is named with the number it shows ("December 18", not
          // "18th"), so voice control can say what it sees.
          const name = date.toLocaleDateString(options?.locale?.code, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
            timeZone: options?.timeZone,
          })
          const named = modifiers.today ? words.today(name) : name
          return modifiers.selected ? words.selected(named) : named
        },
        ...(formatMonth ? { labelGrid: formatMonth } : {}),
        ...(hasOwnWords
          ? {}
          : {
              labelNav: () => words.calendarNavigation,
              labelPrevious: () => words.previousMonth,
              labelNext: () => words.nextMonth,
              labelMonthDropdown: () => words.monthMenu,
              labelYearDropdown: () => words.yearMenu,
              labelWeekNumber: (week: number) => words.weekNumber(week),
              labelWeekNumberHeader: () => words.weekNumberHeader,
            }),
        ...labels,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn(calendarMonthsVariants(), defaultClassNames.months),
        month: cn(calendarMonthVariants(), defaultClassNames.month),
        nav: cn(calendarNavVariants(), defaultClassNames.nav),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant, size: "icon" }),
          calendarNavButtonVariants(),
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant, size: "icon" }),
          calendarNavButtonVariants(),
          defaultClassNames.button_next
        ),
        month_caption: cn(
          calendarMonthCaptionVariants(),
          defaultClassNames.month_caption
        ),
        dropdowns: cn(calendarDropdownsVariants(), defaultClassNames.dropdowns),
        dropdown_root: cn("relative", defaultClassNames.dropdown_root),
        dropdown: cn("absolute inset-0 opacity-0", defaultClassNames.dropdown),
        caption_label: cn(
          captionLayout === "label"
            ? calendarCaptionVariants()
            : calendarCaptionLabelVariants(),
          defaultClassNames.caption_label
        ),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(calendarWeekdayVariants(), defaultClassNames.weekday),
        week: cn("flex w-full", defaultClassNames.week),
        week_number_header: cn(
          calendarWeekNumberVariants(),
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          calendarWeekNumberVariants(),
          defaultClassNames.week_number
        ),
        day: cn(calendarDayVariants(), defaultClassNames.day),
        range_start: defaultClassNames.range_start,
        range_middle: defaultClassNames.range_middle,
        range_end: defaultClassNames.range_end,
        today: defaultClassNames.today,
        outside: defaultClassNames.outside,
        disabled: defaultClassNames.disabled,
        hidden: cn("invisible", defaultClassNames.hidden),
        footer: cn(calendarFooterVariants(), defaultClassNames.footer),
        ...classNames,
      }}
      components={{
        Root: CalendarRoot,
        Chevron: CalendarChevron,
        Day: CalendarDayCell,
        DayButton: CalendarDay,
        WeekNumber: CalendarWeekNumber,
        Dropdown: CalendarDropdown,
        ...components,
      }}
      {...props}
    />
  )
}

function CalendarRoot({ className, rootRef, ...props }: RootProps) {
  return (
    <div
      data-slot="calendar"
      ref={rootRef}
      className={cn(className)}
      {...props}
    />
  )
}

function CalendarChevron({ className, orientation, ...props }: ChevronProps) {
  if (orientation === "left") {
    return (
      <IconPlaceholder
        lucide="ChevronLeftIcon"
        tabler="IconChevronLeft"
        hugeicons="ArrowLeftIcon"
        phosphor="CaretLeftIcon"
        remixicon="RiArrowLeftSLine"
        className={cn(
          "cn-rtl-flip size-(--density-icon-16) [stroke-width:var(--density-icon-stroke-16)]",
          className
        )}
        {...props}
      />
    )
  }

  if (orientation === "right") {
    return (
      <IconPlaceholder
        lucide="ChevronRightIcon"
        tabler="IconChevronRight"
        hugeicons="ArrowRightIcon"
        phosphor="CaretRightIcon"
        remixicon="RiArrowRightSLine"
        className={cn(
          "cn-rtl-flip size-(--density-icon-16) [stroke-width:var(--density-icon-stroke-16)]",
          className
        )}
        {...props}
      />
    )
  }

  return (
    <IconPlaceholder
      lucide="ChevronDownIcon"
      tabler="IconChevronDown"
      hugeicons="ArrowDownIcon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      className={cn("size-4", className)}
      {...props}
    />
  )
}

function CalendarDay(props: React.ComponentProps<typeof DayButton>) {
  const { dayPickerProps } = useDayPicker()
  return <CalendarDayButton locale={dayPickerProps.locale} {...props} />
}

// DayPicker hands the week number a row header's props (`scope="row"`).
function CalendarWeekNumber({
  week: _week,
  children,
  ...props
}: WeekNumberProps) {
  return <th {...props}>{children}</th>
}

// The range band runs behind the days, one run per week row. Each cell says
// whether a run starts or ends on it, so the band's corners round there and
// only there: at the range's ends, at the row's edges, and at the month's
// edges when the days around it are hidden.
function CalendarDayCell({ day, modifiers, ...props }: DayProps) {
  const { dayPickerProps } = useDayPicker()
  const { date } = day
  const isSameDayRange = modifiers.range_start && modifiers.range_end
  const isInBand =
    !modifiers.hidden &&
    !isSameDayRange &&
    Boolean(
      modifiers.range_start || modifiers.range_middle || modifiers.range_end
    )
  const weekStartsOn = dayPickerProps.ISOWeek
    ? 1
    : (dayPickerProps.weekStartsOn ??
      dayPickerProps.locale?.options?.weekStartsOn ??
      0)
  const column = (date.getDay() - weekStartsOn + 7) % 7
  const hidesOutside = !dayPickerProps.showOutsideDays
  const isMonthStart = date.getDate() === 1
  const isMonthEnd =
    new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1
    ).getDate() === 1

  return (
    <td
      {...props}
      data-band={isInBand || undefined}
      data-band-start={
        (isInBand &&
          (modifiers.range_start ||
            column === 0 ||
            (hidesOutside && isMonthStart))) ||
        undefined
      }
      data-band-end={
        (isInBand &&
          (modifiers.range_end ||
            column === 6 ||
            (hidesOutside && isMonthEnd))) ||
        undefined
      }
    />
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <Button
      // Upstream's base calendar leaves the ref off, so arrow keys never move
      // focus between days; radix attaches it.
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code)}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      data-today={(modifiers.today && !modifiers.selected) || undefined}
      data-outside={day.outside || undefined}
      className={cn(
        "cn-calendar-day-button relative flex size-full flex-col items-center justify-center",
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

function CalendarDropdown({
  options = [],
  value,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: DropdownProps) {
  // DayPicker's handler reads the event's target value. A single hidden
  // option carries the selected value without duplicating the popup's list.
  const nativeSelectRef = React.useRef<HTMLSelectElement>(null)
  const nativeOptionRef = React.useRef<HTMLOptionElement>(null)
  const items = React.useMemo(
    () =>
      options.map((option) => ({
        value: String(option.value),
        label: option.label,
      })),
    [options]
  )

  return (
    <span data-slot="calendar-dropdown" className="relative">
      <Select
        items={items}
        value={String(value)}
        disabled={disabled}
        onValueChange={(nextValue) => {
          const nativeSelect = nativeSelectRef.current
          const nativeOption = nativeOptionRef.current
          if (nextValue === null || !nativeSelect || !nativeOption) return
          nativeOption.value = nextValue
          nativeSelect.selectedIndex = 0
          nativeSelect.dispatchEvent(new Event("change", { bubbles: true }))
        }}
      >
        <SelectTrigger
          size="sm"
          aria-label={ariaLabel}
          className="cn-calendar-dropdown-root"
        >
          <SelectValue />
        </SelectTrigger>
        {/* A year list holds a century: open it below the trigger, a few rows
            tall, rather than stretched over the window around the year. */}
        <SelectContent
          alignItemWithTrigger={false}
          className="max-h-[calc(var(--density-32)*7.5)] min-w-24"
        >
          <SelectGroup>
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={String(option.value)}
                disabled={option.disabled}
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <select
        ref={nativeSelectRef}
        hidden
        aria-hidden
        tabIndex={-1}
        value={value}
        onChange={onChange}
      >
        <option ref={nativeOptionRef} value={value} />
      </select>
    </span>
  )
}

export { Calendar, CalendarDayButton }
