"use client"

import * as React from "react"
import { differenceInCalendarDays } from "date-fns"
import { type DateRange } from "react-day-picker"

import { Calendar } from "@/styles/base-fabricator/ui/calendar"
import { Card, CardContent } from "@/styles/base-fabricator/ui/card"

export function CalendarFooter() {
  const year = new Date().getFullYear()
  const [range, setRange] = React.useState<DateRange | undefined>({
    from: new Date(year, 5, 9),
    to: new Date(year, 5, 14),
  })
  const nights =
    range?.from && range.to ? differenceInCalendarDays(range.to, range.from) : 0

  return (
    <Card className="mx-auto w-fit p-0">
      <CardContent className="p-0">
        <Calendar
          mode="range"
          defaultMonth={range?.from}
          selected={range}
          onSelect={setRange}
          footer={
            !range?.from
              ? "Pick your check-in date."
              : !range.to
                ? "Now pick your check-out date."
                : `${nights} ${nights === 1 ? "night" : "nights"}, ${range.from.toLocaleDateString(undefined, { month: "short", day: "numeric" })} to ${range.to.toLocaleDateString(undefined, { month: "short", day: "numeric" })}.`
          }
        />
      </CardContent>
    </Card>
  )
}
