"use client"

import { createAgent } from "@ui-sdk/react/agent"

// The agent bridge for UI SDK components. An agent reads them with
// `snapshot()` and `query()` and changes them with `act()`, through each
// component's own API, so change callbacks run with `source: "agent"` and can
// cancel. There is no `allow`: a step on a control marked `data-agent-confirm`
// fails with "Needs a person". To approve steps yourself, pass `allow` here
// and read `step.confirm` in it, or it answers for the person.

type Agent = ReturnType<typeof createAgent>

let agent: Agent | undefined

/** The app's one bridge, created the first time the browser asks for it. */
function getAgent(): Agent {
  agent ??= createAgent()
  return agent
}

export { getAgent, type Agent }
