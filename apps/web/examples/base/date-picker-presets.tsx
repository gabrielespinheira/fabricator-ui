"use client"

import * as React from "react"
import {
  endOfMonth,
  format,
  isSameDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns"
import { CalendarIcon } from "lucide-react"
import { type DateRange } from "react-day-picker"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Calendar } from "@/styles/base-fabricator/ui/calendar"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

function getPresets(today: Date) {
  const lastMonth = subMonths(today, 1)
  return [
    { label: "Today", range: { from: today, to: today } },
    { label: "Last 7 days", range: { from: subDays(today, 6), to: today } },
    { label: "Last 30 days", range: { from: subDays(today, 29), to: today } },
    { label: "This month", range: { from: startOfMonth(today), to: today } },
    {
      label: "Last month",
      range: { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) },
    },
    { label: "This year", range: { from: startOfYear(today), to: today } },
  ]
}

function isSameRange(
  first: DateRange | undefined,
  second: { from: Date; to: Date }
) {
  return Boolean(
    first?.from &&
    first.to &&
    isSameDay(first.from, second.from) &&
    isSameDay(first.to, second.to)
  )
}

export function DatePickerPresets() {
  const [today] = React.useState(() => new Date())
  const presets = getPresets(today)
  const [range, setRange] = React.useState<DateRange | undefined>(
    presets[1].range
  )
  // The calendar turns to the end of a picked preset.
  const [month, setMonth] = React.useState(() => subMonths(today, 1))

  return (
    <Field className="mx-auto w-fit">
      <FieldLabel htmlFor="date-picker-presets">Report period</FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              id="date-picker-presets"
              data-empty={!range?.from}
              className="min-w-60 justify-start font-normal tabular-nums data-[empty=true]:text-muted-foreground"
            />
          }
        >
          <CalendarIcon data-icon="inline-start" />
          {range?.from ? (
            range.to && !isSameDay(range.from, range.to) ? (
              <>
                {format(range.from, "LLL d")} – {format(range.to, "LLL d, y")}
              </>
            ) : (
              format(range.from, "LLL d, y")
            )
          ) : (
            "Pick the dates"
          )}
        </PopoverTrigger>
        <PopoverContent
          aria-label="Choose report period"
          className="w-auto flex-row gap-0 overflow-hidden p-0 max-sm:flex-col"
          align="start"
        >
          {/* On a phone the presets scroll in a row as wide as the calendar. */}
          <div
            role="group"
            aria-label="Presets"
            className="flex flex-col gap-0.5 border-e border-border/60 p-2 max-sm:no-scrollbar max-sm:w-0 max-sm:min-w-full max-sm:scroll-fade-x max-sm:flex-row max-sm:overflow-x-auto max-sm:border-e-0 max-sm:border-b"
          >
            {presets.map((preset) => {
              const isActive = isSameRange(range, preset.range)
              return (
                <Button
                  key={preset.label}
                  variant="ghost"
                  size="sm"
                  aria-pressed={isActive}
                  className="shrink-0 justify-start aria-pressed:bg-active aria-pressed:text-foreground"
                  onClick={() => {
                    setRange(preset.range)
                    setMonth(subMonths(startOfMonth(preset.range.to), 1))
                  }}
                >
                  {preset.label}
                </Button>
              )
            })}
          </div>
          <Calendar
            mode="range"
            selected={range}
            onSelect={setRange}
            month={month}
            onMonthChange={setMonth}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
    </Field>
  )
}
