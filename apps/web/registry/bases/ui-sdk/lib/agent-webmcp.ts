"use client"

import { registerTools } from "@ui-sdk/react/agent"

import { getAgent } from "@/registry/bases/ui-sdk/lib/agent"

/**
 * Offers the bridge's `snapshot`, `query` and `act` to the browser's own agent
 * through WebMCP, and returns the cleanup. A step on a control marked
 * `data-agent-confirm` is refused, so it stays with the person. In a browser
 * without WebMCP it does nothing.
 */
function registerAgentTools() {
  return registerTools(getAgent(), { allow: (step) => !step.confirm })
}

export { registerAgentTools }
