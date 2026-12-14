"use client"

import * as React from "react"
import { addDays, format } from "date-fns"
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

export function DatePickerWithRange() {
  const [date, setDate] = React.useState<DateRange | undefined>({
    from: new Date(new Date().getFullYear(), 0, 20),
    to: addDays(new Date(new Date().getFullYear(), 0, 20), 20),
  })

  return (
    <Field className="mx-auto w-fit">
      <FieldLabel htmlFor="date-picker-range">Stay</FieldLabel>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              id="date-picker-range"
              data-empty={!date?.from}
              className="min-w-60 justify-start font-normal tabular-nums data-[empty=true]:text-muted-foreground"
            />
          }
        >
          <CalendarIcon data-icon="inline-start" />
          {date?.from ? (
            date.to ? (
              <>
                {format(date.from, "LLL d, y")} – {format(date.to, "LLL d, y")}
              </>
            ) : (
              format(date.from, "LLL d, y")
            )
          ) : (
            "Pick the dates"
          )}
        </PopoverTrigger>
        <PopoverContent
          aria-label="Choose dates"
          className="w-auto overflow-hidden p-0"
          align="start"
        >
          <Calendar
            mode="range"
            defaultMonth={date?.from}
            selected={date}
            onSelect={setDate}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
    </Field>
  )
}
