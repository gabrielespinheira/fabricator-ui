"use client"

import * as React from "react"
import { parseDate } from "chrono-node"
import { CalendarIcon } from "lucide-react"

import { Calendar } from "@/styles/base-fabricator/ui/calendar"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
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

export function DatePickerNaturalLanguage() {
  const [open, setOpen] = React.useState(false)
  const [value, setValue] = React.useState("In 2 days")
  const [date, setDate] = React.useState<Date | undefined>(
    parseDate(value) || undefined
  )
  const groupRef = React.useRef<HTMLDivElement>(null)

  return (
    <Field className="mx-auto max-w-xs">
      <FieldLabel htmlFor="date-picker-natural-language">
        Schedule date
      </FieldLabel>
      <InputGroup ref={groupRef}>
        <InputGroupInput
          id="date-picker-natural-language"
          value={value}
          placeholder="Tomorrow or next week"
          aria-describedby="date-picker-natural-language-description"
          aria-keyshortcuts="Alt+ArrowDown"
          onChange={(event) => {
            setValue(event.target.value)
            const date = parseDate(event.target.value)
            if (date) {
              setDate(date)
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
                captionLayout="dropdown"
                defaultMonth={date}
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
      <FieldDescription id="date-picker-natural-language-description">
        Your post will be published on{" "}
        <span className="font-medium text-foreground tabular-nums">
          {formatDate(date)}
        </span>
        .
      </FieldDescription>
    </Field>
  )
}
