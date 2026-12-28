"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { SlideToConfirm } from "@/styles/base-fabricator/ui/slide-to-confirm"
import { sweep } from "@/styles/base-fabricator/ui/sweep"

const wait = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds))

export function SweepSlideToConfirm() {
  const [isSent, setIsSent] = React.useState(false)
  const track = React.useRef<HTMLButtonElement>(null)

  const send = async () => {
    await wait(900)
    // The track shows its check first.
    void wait(500).then(() =>
      sweep(() => setIsSent(true), { from: track, colors: "success" })
    )
  }

  return (
    <div className="flex min-h-44 w-full max-w-sm flex-col items-center justify-center gap-(--density-gap-16) text-center">
      <p className="type-2xl tabular-nums">$240.00</p>
      <p className="type-sm text-muted-foreground">
        {isSent ? "Maya has it now" : "To Maya Collins, today"}
      </p>
      {isSent ? (
        <Button variant="outline" onClick={() => setIsSent(false)}>
          Send another
        </Button>
      ) : (
        <SlideToConfirm
          ref={track}
          confirmingLabel="Sending"
          confirmedLabel="Sent"
          onConfirm={send}
        >
          Slide to send
        </SlideToConfirm>
      )}
    </div>
  )
}
