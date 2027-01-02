"use client"

// A Calendar for a popup: it loads when the page is idle, or as the popup
// opens, and keeps its own size free until it's there. On the page itself, use
// `Calendar`.
import * as React from "react"
import { cn } from "cn"

import {
  defer,
  useDeferred,
  usePreload,
} from "@/registry/bases/__base__/lib/deferred"
import { getWeekStart, useLocale } from "@/registry/bases/__base__/lib/locale"
import { type Calendar } from "@/registry/bases/__base__/ui/calendar"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

const calendarFile = defer(
  () => import("@/registry/bases/__base__/ui/calendar")
)

/** Loads the calendar ahead of the press, for what opens one. */
function usePreloadCalendar(isOn?: boolean) {
  usePreload(calendarFile, isOn)
}

/** How many weeks a month is drawn in, with the days around it. */
function getWeekCount(month: Date, weekStartsOn: number) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return Math.ceil((((first.getDay() - weekStartsOn + 7) % 7) + days) / 7)
}

type PlaceholderStyle = React.CSSProperties & { "--calendar-weeks": number }

function DeferredCalendar(props: React.ComponentProps<typeof Calendar>) {
  const file = useDeferred(calendarFile, true)
  const tag = useLocale()
  if (file) return <file.Calendar {...props} />
  const { className, month, defaultMonth, locale, weekStartsOn } = props
  const weekStart =
    weekStartsOn ?? locale?.options?.weekStartsOn ?? getWeekStart(tag)
  const style: PlaceholderStyle = {
    "--calendar-weeks": getWeekCount(
      month ?? defaultMonth ?? new Date(),
      weekStart
    ),
  }
  return (
    <div
      data-slot="calendar"
      aria-busy
      className={cn("cn-calendar w-fit", className)}
    >
      <Skeleton style={style} className="cn-calendar-loading" />
    </div>
  )
}

export { DeferredCalendar, usePreloadCalendar }
