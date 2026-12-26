"use client"

import * as React from "react"

import {
  DetourHeading,
  DetourSection,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-section"
import { TRIP_DAYS } from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import { Calendar } from "@/registry/bases/__base__/ui/calendar"
import { Card, CardContent } from "@/registry/bases/__base__/ui/card"

const MONTH = new Date(2027, 8, 1)
const DAY_LENGTH = 24 * 60 * 60 * 1000

type Range = { from: Date | undefined; to?: Date | undefined }

/** Pick the dates and the trip fills itself, one photo a day. */
export function DetourDates() {
  const [range, setRange] = React.useState<Range | undefined>({
    from: new Date(2027, 8, 2),
    to: new Date(2027, 8, 5),
  })
  const from = range?.from
  const nights =
    from && range.to
      ? Math.round((range.to.getTime() - from.getTime()) / DAY_LENGTH)
      : 0
  const days = from ? nights + 1 : 0

  return (
    <DetourSection id="dates" className="sm:pt-20">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[1fr_auto] lg:items-end lg:gap-20">
        <div className="flex flex-col gap-(--density-gap-40)">
          <DetourHeading id="dates" title="Tell it when. It works out what.">
            Pick your dates and you get a trip you could leave with. Change any
            of it later.
          </DetourHeading>
          <p
            role="status"
            className="flex items-baseline gap-(--density-gap-16) font-semibold tracking-[-0.06em]"
          >
            <span
              key={days}
              className="animate-in text-[128px] leading-[0.8] tabular-nums duration-sheet ease-enter fade-in-0 slide-in-from-bottom-2 sm:text-[200px]"
            >
              {days}
            </span>
            <span className="text-[32px] sm:text-[44px]">
              {days === 1 ? "day" : "days"}
            </span>
          </p>
        </div>
        <Card className="max-w-full justify-self-center lg:justify-self-end">
          <CardContent>
            <Calendar
              mode="range"
              defaultMonth={MONTH}
              selected={range}
              onSelect={setRange}
              max={TRIP_DAYS.length - 1}
              className="[--cell-size:min(2.750rem,11vw)]"
            />
          </CardContent>
        </Card>
      </div>
      <ol
        aria-label="The trip, day by day"
        tabIndex={0}
        className="-mx-5 mt-12 flex snap-x scroll-px-5 [scrollbar-width:none] gap-(--density-gap-12) overflow-x-auto px-5 pb-2 outline-none focus-visible:ring-1 focus-visible:ring-ring sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {TRIP_DAYS.slice(0, days).map(({ title, text, photo, alt }, index) => (
          <li
            key={title}
            className="flex min-w-[15rem] flex-1 animate-in snap-start flex-col gap-(--density-gap-12) duration-sheet ease-enter fade-in-0 slide-in-from-bottom-2 lg:min-w-0"
          >
            <img
              src={photo}
              alt={alt}
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              className="h-[22rem] w-full rounded-(--radius-card) object-cover"
            />
            <div className="px-1">
              <p className="text-muted-foreground">
                {from && formatDay(from, index)}
              </p>
              <p className="text-[19px] font-semibold tracking-[-0.025em]">
                {title}
              </p>
              <p className="text-pretty text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </DetourSection>
  )
}

function formatDay(from: Date, index: number) {
  const day = new Date(from)
  day.setDate(day.getDate() + index)
  return day.toLocaleDateString("en-GB", { weekday: "long" })
}
