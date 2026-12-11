"use client"

import type * as React from "react"
import { definePrimitive } from "@ui-sdk/core"
import { usePart, usePrimitive } from "@ui-sdk/react/primitive"

// A component's actions for UI SDK's agent bridge. The component keeps its
// own state and handlers; this binds a primitive to its root, whose `agent`
// key lists the actions, so a snapshot shows the component with its label
// and value and `act` calls the component's own change path. Shared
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

type SurfaceOptions = {
  value?: unknown
  actions?: Record<string, AgentAction>
}

function defineSurface(name: string, actionNames: string[]) {
  return definePrimitive({
    name,
    options: { value: "value", actions: "value" },
    state: (options: SurfaceOptions) => ({ value: options.value }),
    sync: (options) => ({ value: options.value }),
    api: (context) =>
      Object.fromEntries(
        actionNames.map((action) => [
          action,
          (...args: unknown[]) =>
            context.options().actions?.[action]?.(...args),
        ])
      ),
    slots: (slot) => ({ root: slot({}) }),
    agent: { actions: actionNames },
  })
}

// One primitive per component and set of actions, made the first time one
// renders.
const surfaces = new Map<string, ReturnType<typeof defineSurface>>()

function getSurface(name: string, actionNames: string[]) {
  const key = `${name}:${actionNames.join(",")}`
  const surface = surfaces.get(key) ?? defineSurface(name, actionNames)
  surfaces.set(key, surface)
  return surface
}

function AgentSurface({ name, value, actions, render }: AgentSurfaceProps) {
  const handle = usePrimitive(getSurface(name, Object.keys(actions)), {
    value,
    actions,
  })
  return usePart(handle, "root", {}, { render })
}

export { AgentSurface, type AgentAction, type AgentSurfaceProps }
