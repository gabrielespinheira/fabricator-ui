"use client"

import * as React from "react"

import { detourIcons } from "@/registry/bases/__base__/blocks/landing-03/components/detour-icons"
import {
  DAY,
  LEAVES_AT,
  LEAVES_LATE_AT,
  RAIN_UNTIL,
} from "@/registry/bases/__base__/blocks/landing-03/lib/detour-data"
import {
  formatTime,
  planDay,
} from "@/registry/bases/__base__/blocks/landing-03/lib/detour-model"
import { Device } from "@/registry/bases/__base__/ui/device"

export type Weather = { isRaining: boolean; isLate: boolean }

function getNote({ isRaining, isLate }: Weather) {
  if (isRaining && isLate) return "Dry by two. The tiles move to tomorrow."
  if (isRaining) return "Tiles first. The beach is dry by two."
  if (isLate) return "Dinner still holds. The tiles move to tomorrow."
  return "Six stops, and time for a nap at five."
}

/** Saturday on a phone. Rows slide to their new place when the plan changes. */
export function DetourDay({ isRaining, isLate }: Weather) {
  const plan = planDay(DAY, {
    leavesAt: isLate ? LEAVES_LATE_AT : LEAVES_AT,
    rainUntil: isRaining ? RAIN_UNTIL : undefined,
  })

  return (
    <Device variant="iphone" className="w-full max-w-[20rem]">
      <div className="flex h-full flex-col px-[5cqw] pt-[calc(var(--device-inset-top)+3cqw)] pb-[calc(var(--device-inset-bottom)+2cqw)]">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[4.200cqw] leading-tight text-muted-foreground">
              Saturday
            </p>
            <p className="text-[9cqw] leading-none font-semibold tracking-[-0.045em]">
              Lisbon
            </p>
          </div>
          <p
            key={String(isRaining)}
            className="flex animate-in items-center gap-[1.500cqw] text-[4.200cqw] font-medium duration-sheet ease-enter fade-in-0 [&>svg]:size-[5cqw]"
          >
            {isRaining ? detourIcons.rain : detourIcons.sun}
            {isRaining ? "Rain until 14:00" : "26°"}
          </p>
        </div>
        <ol className="relative mt-[5cqw] flex-1">
          {plan
            .map(({ id, startsAt }, index) => {
              const stop = DAY.find((candidate) => candidate.id === id)
              if (!stop) return null
              return { ...stop, startsAt, index }
            })
            .filter((row) => row !== null)
            // One order in the page, so a row is moved and never remounted.
            .sort((a, b) => a.id.localeCompare(b.id))
            .map(({ id, name, place, photo, startsAt, index }) => (
              <li
                key={id}
                aria-posinset={index + 1}
                aria-setsize={plan.length}
                style={{ transform: `translateY(${index * 100}%)` }}
                className="absolute inset-x-0 top-0 flex h-[16.666%] items-center gap-[3.500cqw] transition-transform duration-settle ease-settle"
              >
                <img
                  src={photo}
                  alt=""
                  width={900}
                  height={900}
                  data-tomorrow={startsAt === null || undefined}
                  className="size-[15cqw] shrink-0 rounded-[4.500cqw] object-cover transition-opacity duration-settle ease-settle data-tomorrow:opacity-45"
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[4.500cqw] leading-snug font-semibold tracking-[-0.015em]">
                    {name}
                  </span>
                  <span className="truncate text-[3.800cqw] leading-snug text-muted-foreground">
                    {startsAt === null ? "Moved to tomorrow" : place}
                  </span>
                </span>
                <span
                  key={startsAt}
                  className="animate-in text-[4.200cqw] font-medium tabular-nums duration-sheet ease-enter fade-in-0"
                >
                  {startsAt === null ? "Sun" : formatTime(startsAt)}
                </span>
              </li>
            ))}
        </ol>
        <p
          role="status"
          className="mt-[2cqw] rounded-[5cqw] bg-primary px-[4cqw] py-[3cqw] text-[4cqw] leading-snug font-medium text-pretty text-primary-foreground"
        >
          {getNote({ isRaining, isLate })}
        </p>
      </div>
    </Device>
  )
}
