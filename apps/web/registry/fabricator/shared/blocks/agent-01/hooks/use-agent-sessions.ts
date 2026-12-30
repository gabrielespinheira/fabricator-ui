"use client"

import * as React from "react"

import {
  type AgentGoal,
  type AgentSessionEntry,
  toSessionTitle,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import {
  AGENT_SESSIONS,
  type AgentSession,
  createSessionId,
  DEFAULT_SESSION_ID,
  NEW_SESSION,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import {
  getThreadPath,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"

// The person's sessions and the open one: its goal, and the background tasks
// they stopped. Everything lives in the page; load and save yours through
// your API instead.

export function useAgentSessions() {
  const [sessions, setSessions] = React.useState(AGENT_SESSIONS)
  const [activeId, setActiveId] = React.useState(DEFAULT_SESSION_ID)
  const [statuses, setStatuses] = React.useState<Record<string, AgentStatus>>(
    {}
  )
  // Started a few minutes before the page opened; set in the browser, so the
  // server's clock never shows.
  const [goals, setGoals] = React.useState<Record<string, AgentGoal>>(() => {
    const now = Date.now()
    return Object.fromEntries(
      AGENT_SESSIONS.flatMap((session) =>
        session.goal
          ? [
              [
                session.id,
                {
                  objective: session.goal.objective,
                  reason: session.goal.reason,
                  startedAt: now - session.goal.startedAgo,
                  isPaused: false,
                },
              ],
            ]
          : []
      )
    )
  })
  const [stoppedTasks, setStoppedTasks] = React.useState<
    Record<string, ReadonlySet<string>>
  >({})

  const existing = sessions.find((session) => session.id === activeId)
  const session: AgentSession = existing ?? { id: activeId, ...NEW_SESSION }

  const entries: AgentSessionEntry[] = sessions.map((entry) => ({
    id: entry.id,
    title: entry.title,
    status: statuses[entry.id] ?? "success",
  }))

  /** Stores a session's thread; the first message of a new one adds it. */
  const save = React.useCallback((sessionId: string, tree: ThreadTree) => {
    setSessions((current) => {
      if (current.some((entry) => entry.id === sessionId)) {
        return current.map((entry) =>
          entry.id === sessionId ? { ...entry, tree } : entry
        )
      }
      const first = getThreadPath(tree)[0]
      if (first?.role !== "user") return current
      return [
        {
          id: sessionId,
          ...NEW_SESSION,
          title: toSessionTitle(first.text),
          tree,
        },
        ...current,
      ]
    })
  }, [])

  const reportStatus = React.useCallback(
    (sessionId: string, status: AgentStatus) =>
      setStatuses((current) =>
        current[sessionId] === status
          ? current
          : { ...current, [sessionId]: status }
      ),
    []
  )

  return {
    entries,
    /** The open session: one of the list, or a new one that isn't in it yet. */
    session,
    isNewSession: existing === undefined,
    select: setActiveId,
    startNewSession: () => setActiveId(createSessionId()),
    save,
    reportStatus,
    goal: goals[session.id],
    /** Sets the open session's goal, or clears it. */
    setGoal: (goal: AgentGoal | undefined) =>
      setGoals((current) => {
        const next = { ...current }
        if (goal) next[session.id] = goal
        else delete next[session.id]
        return next
      }),
    stoppedTasks: stoppedTasks[session.id],
    stopTask: (taskId: string) =>
      setStoppedTasks((current) => ({
        ...current,
        [session.id]: new Set([...(current[session.id] ?? []), taskId]),
      })),
  }
}
