"use client"

import * as React from "react"

/**
 * Hands a UI SDK view's agent bridge to the console as `window.agent`, to
 * check what an agent sees. Rendered in development only; the bridge loads on
 * its own, so production bundles never carry it.
 */
export function AgentConsole() {
  React.useEffect(() => {
    void import("@/styles/ui-sdk-fabricator/lib/agent").then((module) => {
      Object.assign(window, { agent: module.getAgent() })
    })
  }, [])

  return null
}
