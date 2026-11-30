"use client"

import * as React from "react"

import { BoxIcon, GlobeIcon, ImageIcon, SparklesIcon } from "@/lib/site-icons"
import {
  Blueprint,
  BlueprintGroup,
} from "@/styles/base-fabricator/ui/blueprint"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/styles/base-fabricator/ui/card"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"

const TILES = [
  { label: "Globe", icon: GlobeIcon },
  { label: "Package", icon: BoxIcon },
  { label: "Image", icon: ImageIcon },
  { label: "Spark", icon: SparklesIcon },
]

// The pause on the finished content before the sketch plays again.
const REPLAY_DELAY_MS = 2500
// A reveal that ends sooner than this didn't play (reduced motion, or the
// Motion setting off), so it isn't replayed.
const MIN_PLAYED_MS = 400

export function BlueprintShowcase() {
  const [run, setRun] = React.useState(0)
  const startedAt = React.useRef(0)
  const timer = React.useRef<number | undefined>(undefined)

  React.useEffect(() => {
    startedAt.current = performance.now()
  }, [run])
  React.useEffect(() => () => window.clearTimeout(timer.current), [])

  // Plays again once the last piece has stood alone for a moment. Each run
  // waits for the card to be in view before it starts.
  function replayLater() {
    if (performance.now() - startedAt.current < MIN_PLAYED_MS) return
    timer.current = window.setTimeout(
      () => setRun((current) => current + 1),
      REPLAY_DELAY_MS
    )
  }
  return (
    <div className="@container flex w-full flex-col items-center gap-6 py-6 @lg:gap-8 @lg:py-12">
      <BlueprintGroup
        key={run}
        className="flex w-full flex-col items-center gap-6 @lg:gap-10"
      >
        <div className="grid w-full max-w-lg grid-cols-4 gap-3 @lg:gap-8">
          {TILES.map(({ label, icon: Icon }) => (
            <Blueprint
              key={label}
              className="w-full max-w-24 justify-self-center"
            >
              <div
                role="img"
                aria-label={label}
                className="grid aspect-square w-full place-items-center rounded-[25%] bg-muted p-[8%]"
              >
                <div className="grid size-full place-items-center rounded-[20%] bg-background text-foreground">
                  <Icon className="size-[45%]" strokeWidth={1.25} />
                </div>
              </div>
            </Blueprint>
          ))}
        </div>
        <Blueprint className="w-full max-w-sm" onComplete={replayLater}>
          <Card>
            <CardHeader>
              <CardTitle>Invite your team</CardTitle>
              <CardDescription>
                They get access to every project in this workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Label htmlFor="blueprint-demo-email">Email</Label>
              <Input
                id="blueprint-demo-email"
                type="email"
                placeholder="name@company.com"
              />
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="ghost">Cancel</Button>
              <Button>Send invite</Button>
            </CardFooter>
          </Card>
        </Blueprint>
      </BlueprintGroup>
    </div>
  )
}
