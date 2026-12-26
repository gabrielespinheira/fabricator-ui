"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  TextMotion,
  type TextMotionBy,
} from "@/styles/base-fabricator/ui/text-motion"

const UNITS: TextMotionBy[] = ["character", "word", "line", "text"]

export function TextMotionUnits() {
  const [run, setRun] = React.useState(0)
  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-16)">
      <dl
        key={run}
        className="grid grid-cols-[5rem_1fr] items-baseline gap-x-(--density-gap-16) gap-y-(--density-gap-16)"
      >
        {UNITS.map((by) => (
          <React.Fragment key={by}>
            <dt className="font-mono type-xs text-muted-foreground">{by}</dt>
            <dd className="type-sm text-foreground">
              <TextMotion by={by} trigger="mount">
                {"Pick a template.\nInvite your team.\nShip the first release."}
              </TextMotion>
            </dd>
          </React.Fragment>
        ))}
      </dl>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => setRun(run + 1)}
      >
        Replay
      </Button>
    </div>
  )
}
