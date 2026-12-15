"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  TextMotion,
  TextMotionGroup,
} from "@/styles/base-fabricator/ui/text-motion"

// A headline by character, then its line fading up, as one group.
export function TextMotionShowcase() {
  const [run, setRun] = React.useState(0)
  return (
    <div className="flex max-w-xs flex-col items-center gap-5 text-center">
      <TextMotionGroup key={run} className="flex flex-col gap-2">
        <h3 className="text-2xl font-semibold tracking-tight text-balance">
          <TextMotion by="character">
            Interfaces that move with intent
          </TextMotion>
        </h3>
        <p className="text-sm text-balance text-muted-foreground">
          <TextMotion effect={["fade", "rise"]}>
            Every effect is a layer. Combine them, and the motion roles time the
            rest.
          </TextMotion>
        </p>
      </TextMotionGroup>
      <Button variant="outline" size="sm" onClick={() => setRun(run + 1)}>
        Replay
      </Button>
    </div>
  )
}
