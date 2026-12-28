"use client"

import * as React from "react"
import { cn } from "cn"

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/**
 * An amount whose digits roll to their next value. Screen readers get the
 * amount as plain text; what shows is a picture of it.
 */
export function AlderAmount({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  const characters = Array.from(value)

  return (
    <span className={cn("inline-flex tabular-nums", className, "leading-none")}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex">
        {characters.map((character, index) => {
          // Counted from the end, so a digit keeps its column as the amount
          // grows or shrinks at the front.
          const place = characters.length - index
          const digit = Number.parseInt(character, 10)
          if (Number.isNaN(digit)) {
            return <span key={`${place}-${character}`}>{character}</span>
          }
          return (
            <span
              key={place}
              className="relative inline-block h-[1em] overflow-hidden"
            >
              <span
                className="flex flex-col transition-transform duration-soft-spring ease-soft-spring"
                style={{ transform: `translateY(${digit * -10}%)` }}
              >
                {DIGITS.map((option) => (
                  <span key={option} className="h-[1em]">
                    {option}
                  </span>
                ))}
              </span>
            </span>
          )
        })}
      </span>
    </span>
  )
}
