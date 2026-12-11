"use client"

import * as React from "react"

// Every docs page shares one route bundle, so the UI SDK form and its bridge
// load on their own, only on the page that shows them.
const AgentBridgeDemoContent = React.lazy(() =>
  import("@/components/agent-bridge-demo-content").then((module) => ({
    default: module.AgentBridgeDemoContent,
  }))
)

export function AgentBridgeDemo() {
  return (
    <React.Suspense fallback={<div className="h-[30rem] rounded-xl border" />}>
      <AgentBridgeDemoContent />
    </React.Suspense>
  )
}
