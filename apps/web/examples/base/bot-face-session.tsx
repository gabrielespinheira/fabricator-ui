"use client"

import * as React from "react"

import {
  type BotFaceSessionSnapshot,
  useBotFaceState,
} from "@/styles/base-fabricator/hooks/use-bot-face-state"
import { BotFace } from "@/styles/base-fabricator/ui/bot-face"
import { Button } from "@/styles/base-fabricator/ui/button"

// A run the way an app reports one: what the agent is doing, in the words
// people read. A step without `ms` waits for a person.
type Step = Pick<BotFaceSessionSnapshot, "lifecycle" | "activity"> & {
  words: string
  ms?: number
  next?: StepName
}
type StepName =
  "ready" | "plan" | "search" | "read" | "write" | "ask" | "publish" | "done"
const running = { lifecycle: "running" } as const
const steps: Record<StepName, Step> = {
  ready: { lifecycle: "idle", activity: "idle", words: "Ready when you are" },
  plan: {
    ...running,
    activity: "thinking",
    words: "Planning the release notes",
    ms: 2600,
    next: "search",
  },
  search: {
    ...running,
    activity: "searching",
    words: "Searching 214 commits",
    ms: 3400,
    next: "read",
  },
  read: {
    ...running,
    activity: "reading",
    words: "Reading the changelog",
    ms: 3400,
    next: "write",
  },
  write: {
    ...running,
    activity: "writing",
    words: "Writing the notes",
    ms: 4000,
    next: "ask",
  },
  ask: { ...running, activity: "waiting", words: "Publish version 2.4?" },
  publish: {
    ...running,
    activity: "working",
    words: "Publishing",
    ms: 2600,
    next: "done",
  },
  done: {
    lifecycle: "succeeded",
    activity: "idle",
    words: "Version 2.4 is out",
  },
}

export function BotFaceSession() {
  const [{ name, run, revision }, setStep] = React.useState({
    name: "ready" as StepName,
    run: 0,
    revision: 0,
  })
  const { lifecycle, activity, words, ms, next } = steps[name]
  const go = (to: StepName) =>
    setStep((step) => ({
      name: to,
      run: to === "plan" ? step.run + 1 : step.run,
      revision: step.revision + 1,
    }))

  React.useEffect(() => {
    if (!ms || !next) return
    const timer = window.setTimeout(() => go(next), ms)
    return () => window.clearTimeout(timer)
  }, [ms, next])

  const state = useBotFaceState({
    sessionId: "release-notes",
    runId: `run-${run}`,
    revision,
    lifecycle,
    activity,
    pendingPermissions: name === "ask" ? 1 : 0,
    pendingQuestions: 0,
  })

  return (
    <div className="flex flex-col items-center gap-(--density-gap-24) py-4">
      <BotFace state={state} shape="blob" color="teal" size="lg" />
      <p role="status" className="type-base font-medium">
        {words}
      </p>
      <div className="flex h-9 items-center gap-(--density-gap-8)">
        {name === "ask" ? (
          <>
            <Button variant="outline" onClick={() => go("ready")}>
              Not yet
            </Button>
            <Button onClick={() => go("publish")}>Publish</Button>
          </>
        ) : lifecycle === "running" ? (
          <Button variant="outline" onClick={() => go("ready")}>
            Stop
          </Button>
        ) : (
          <Button onClick={() => go("plan")}>Write the release notes</Button>
        )}
      </div>
    </div>
  )
}
