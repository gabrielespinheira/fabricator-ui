import * as React from "react"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import { getStripDays } from "@/registry/bases/__base__/blocks/calendar-app-01/lib/calendar-app-model"
import { type EventCalendarWeekday } from "@/registry/bases/__base__/lib/event-calendar-model"
import { Text } from "@/registry/native/ui/text"

const DAY = 24 * 60 * 60 * 1000
/** A sideways drag past this many points turns the week, as on the website. */
const SWIPE = 40

/**
 * The phone's way between days: the week around the day on screen. Swiping it
 * turns the week; VoiceOver's actions move a week either way.
 */
export function CalendarAppWeekStrip({
  date,
  now,
  weekStartsOn,
  locale,
  onDateChange,
}: {
  date: Date
  now: Date
  weekStartsOn: EventCalendarWeekday
  locale: string
  onDateChange: (date: Date) => void
}) {
  const start = React.useRef<number | undefined>(undefined)
  // A swipe that ends over a day is the week's, not that day's press.
  const isSwiping = React.useRef(false)
  const days = getStripDays(date, weekStartsOn)
  const formats = React.useMemo(
    () => ({
      narrow: new Intl.DateTimeFormat(locale, { weekday: "narrow" }),
      full: new Intl.DateTimeFormat(locale, { dateStyle: "full" }),
    }),
    [locale]
  )
  const move = (from: Date, by: number) =>
    onDateChange(
      new Date(from.getFullYear(), from.getMonth(), from.getDate() + by)
    )

  return (
    <View
      role="group"
      accessibilityLabel="Days of the week"
      accessibilityActions={[
        { name: "previous", label: "Previous week" },
        { name: "next", label: "Next week" },
      ]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "previous") move(date, -7)
        if (nativeEvent.actionName === "next") move(date, 7)
      }}
      className="shrink-0 flex-row px-(--density-8) pb-(--density-8)"
      onTouchStart={(event) => {
        start.current = event.nativeEvent.pageX
        isSwiping.current = false
      }}
      onTouchMove={(event) => {
        if (start.current === undefined) return
        const moved = event.nativeEvent.pageX - start.current
        if (Math.abs(moved) >= SWIPE) isSwiping.current = true
      }}
      onTouchEnd={(event) => {
        if (start.current === undefined) return
        const moved = event.nativeEvent.pageX - start.current
        start.current = undefined
        if (Math.abs(moved) < SWIPE) return
        move(date, moved > 0 ? -7 : 7)
      }}
    >
      {days.map((day) => {
        const isSelected = day.toDateString() === date.toDateString()
        const isToday = day.toDateString() === now.toDateString()
        return (
          <Pressable
            key={Math.round(+day / DAY)}
            role="button"
            accessibilityLabel={`${formats.full.format(day)}${isToday ? ", today" : ""}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              if (!isSwiping.current) onDateChange(day)
            }}
            className="min-w-0 flex-1 items-center gap-(--density-4) py-(--density-4)"
          >
            <Text aria-hidden variant="xs" tone="muted">
              {formats.narrow.format(day)}
            </Text>
            <View
              aria-hidden
              className={cn(
                "size-(--density-36) items-center justify-center rounded-full",
                isSelected && "bg-primary"
              )}
            >
              <Text
                variant="h3"
                tabular
                weight={isToday || isSelected ? "semibold" : "regular"}
                className={cn(
                  isSelected
                    ? "text-primary-foreground"
                    : isToday
                      ? "text-primary-text"
                      : "text-foreground"
                )}
              >
                {day.getDate()}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
