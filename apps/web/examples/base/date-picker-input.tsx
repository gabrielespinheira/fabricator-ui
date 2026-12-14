"use client"

import * as React from "react"
import { CalendarIcon } from "lucide-react"

import { Calendar } from "@/styles/base-fabricator/ui/calendar"
import { Field, FieldLabel } from "@/styles/base-fabricator/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/styles/base-fabricator/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

function formatDate(date: Date | undefined) {
  if (!date) {
    return ""
  }

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function isValidDate(date: Date | undefined) {
  if (!date) {
    return false
  }
  return !isNaN(date.getTime())
}

export function DatePickerInput() {
  const [open, setOpen] = React.useState(false)
  const [date, setDate] = React.useState<Date | undefined>(new Date(2025, 5, 1))
  const [month, setMonth] = React.useState<Date | undefined>(date)
  const [value, setValue] = React.useState(formatDate(date))
  const groupRef = React.useRef<HTMLDivElement>(null)

  return (
    <Field className="mx-auto max-w-60">
      <FieldLabel htmlFor="date-picker-input">Subscription date</FieldLabel>
      <InputGroup ref={groupRef}>
        <InputGroupInput
          id="date-picker-input"
          value={value}
          placeholder="June 1, 2025"
          aria-keyshortcuts="Alt+ArrowDown"
          onChange={(event) => {
            const date = new Date(event.target.value)
            setValue(event.target.value)
            if (isValidDate(date)) {
              setDate(date)
              setMonth(date)
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && event.altKey) {
              event.preventDefault()
              setOpen(true)
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <InputGroupButton
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Choose date"
                />
              }
            >
              <CalendarIcon />
            </PopoverTrigger>
            <PopoverContent
              aria-label="Choose date"
              anchor={groupRef}
              align="end"
              className="w-auto overflow-hidden p-0"
            >
              <Calendar
                mode="single"
                selected={date}
                month={month}
                onMonthChange={setMonth}
                onSelect={(date) => {
                  setDate(date)
                  setValue(formatDate(date))
                  setOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  )
}
