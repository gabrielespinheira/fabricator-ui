"use client"

// A month beside a calendar's grid, or behind its title: it marks the days in
// view and moves the calendar to the day picked.
import * as React from "react"
import { cn } from "cn"

import { type EventViewController } from "@/registry/bases/__base__/hooks/use-event-store"
import {
  getDayBand,
  getVisibleDays,
} from "@/registry/bases/__base__/lib/event-calendar-model"
import { Calendar } from "@/registry/bases/__base__/ui/calendar"
import { useCalendarPart } from "@/registry/bases/__base__/ui/event-calendar-context"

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
}: {
  calendar?: EventViewController<TData>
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

export { EventCalendarMiniMonth }
