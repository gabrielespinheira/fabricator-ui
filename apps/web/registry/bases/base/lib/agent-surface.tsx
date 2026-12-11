import type * as React from "react"

// A component's actions for an agent bridge (lib/agent-surface on UI SDK).
// Base UI has no bridge, so the surface renders its root unchanged. Shared
// components import it from here, so each base supplies its own.

/** Typed as a method, so an action with typed parameters still fits. */
type AgentAction = { call(...args: unknown[]): unknown }["call"]

type AgentSurfaceProps = {
  /** The component's name in a snapshot, in kebab case: `rating`. */
  name: string
  /** What a snapshot reads as the component's value. */
  value: unknown
  /** What an agent can call, each through the component's own change path. */
  actions: Record<string, AgentAction>
  /** The component's root element. */
  render: React.ReactElement
}

function AgentSurface({ render }: AgentSurfaceProps) {
  return render
}

export { AgentSurface, type AgentAction, type AgentSurfaceProps }
