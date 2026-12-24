// The export's progress. The website keeps it in the Data card, which stays
// on its long page; here a section is a page that closes, so the export runs
// in the screen and carries on while another section is open, as the
// website's "You can leave this page" promises.
import * as React from "react"

import type { ExportState } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-model"

export const EXPORT_SECONDS = 8
export const EXPORT_TICK = 120

/** One tick of a running export; ready once it reaches 100. */
export function advanceExport(
  state: ExportState,
  tick = EXPORT_TICK,
  seconds = EXPORT_SECONDS
): ExportState {
  if (state.kind !== "running") return state
  const progress = state.progress + (100 * tick) / (seconds * 1000)
  return progress >= 100 ? { kind: "ready" } : { kind: "running", progress }
}

export function useSettingsExport() {
  const [state, setState] = React.useState<ExportState>({ kind: "idle" })
  const isRunning = state.kind === "running"

  // Swap for the progress your server reports.
  React.useEffect(() => {
    if (!isRunning) return
    const timer = setInterval(
      () => setState((current) => advanceExport(current)),
      EXPORT_TICK
    )
    return () => clearInterval(timer)
  }, [isRunning])

  const start = React.useCallback(
    () => setState({ kind: "running", progress: 0 }),
    []
  )
  const cancel = React.useCallback(() => setState({ kind: "idle" }), [])

  return { state, start, cancel }
}

export type SettingsExport = ReturnType<typeof useSettingsExport>
