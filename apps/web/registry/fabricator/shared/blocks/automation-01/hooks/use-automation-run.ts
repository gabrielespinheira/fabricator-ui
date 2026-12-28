"use client"

import * as React from "react"

import {
  type AutomationRun,
  type AutomationSample,
  planTestRun,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-model"
import { commitRunEvents } from "@/registry/bases/__base__/lib/canvas-automation-model"
import { type CanvasController } from "@/registry/bases/__base__/lib/canvas-controller"

/**
 * Plays a sample through the workflow: each step runs in turn, the lines into
 * it flow, and what the run never reached ends skipped. Replace the timer with
 * your run's events, streamed from your backend into `commitRunEvents`.
 */
export function useAutomationRun(canvas: CanvasController) {
  const [run, setRun] = React.useState<AutomationRun | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const { api } = canvas

  React.useEffect(() => () => clearTimeout(timer.current), [])

  function start(
    sample: AutomationSample,
    onFinish: (run: AutomationRun) => void
  ) {
    clearTimeout(timer.current)
    const { path, durationMs, beats } = planTestRun(
      api.getNodes(),
      api.getEdges(),
      sample
    )
    const started: AutomationRun = { status: "running", path, durationMs }
    setRun(started)

    const play = (index: number) => {
      const beat = beats[index]
      if (!beat) {
        const done: AutomationRun = { ...started, status: "success" }
        setRun(done)
        onFinish(done)
        return
      }
      const show = () => {
        commitRunEvents(api, beat.events)
        play(index + 1)
      }
      if (beat.afterMs === 0) show()
      else timer.current = setTimeout(show, beat.afterMs)
    }
    play(0)
  }

  function stop() {
    clearTimeout(timer.current)
    commitRunEvents(api, [{ type: "run-finish" }])
    setRun((current) => current && { ...current, status: "stopped" })
  }

  return { run, isRunning: run?.status === "running", start, stop }
}
