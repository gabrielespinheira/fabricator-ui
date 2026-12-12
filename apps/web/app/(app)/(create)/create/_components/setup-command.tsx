"use client"

import * as React from "react"
import { cn } from "cn"

import { getCommandParts } from "@/app/(app)/(create)/lib/setup"

/** A long command wraps between flags, so each one stays with its value. */
export function CommandText({
  command,
  className,
}: {
  command: string
  className?: string
}) {
  const [head, ...flags] = getCommandParts(command)

  return (
    <code
      className={cn(
        "block ps-4 -indent-4 font-mono text-foreground",
        className
      )}
    >
      {head}
      {flags.map((flag) => (
        <React.Fragment key={flag}>
          {" "}
          <span className="inline-block max-w-full indent-0 [overflow-wrap:anywhere] text-foreground/70">
            {flag}
          </span>
        </React.Fragment>
      ))}
    </code>
  )
}
