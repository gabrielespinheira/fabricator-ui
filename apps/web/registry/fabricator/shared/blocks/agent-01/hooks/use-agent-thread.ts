"use client"

import * as React from "react"

import { runAgentReply } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-script"
import {
  type AgentGoal,
  getAgentTasks,
  hasPassingTests,
  toSessionStatus,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { type AgentSession } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import {
  getThreadUsage,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"

// The open session's thread. It plays the opening prompt, reports where the
// agent stands, and marks the goal met once the tests pass. Give each session
// its own with a `key`. runAgentReply stands in for your agent.

export function useAgentThread({
  session,
  goal,
  onGoalChange,
  stoppedTasks,
  onSave,
  onStatus,
}: {
  session: AgentSession
  goal?: AgentGoal
  onGoalChange: (goal: AgentGoal | undefined) => void
  stoppedTasks?: ReadonlySet<string>
  onSave: (sessionId: string, tree: ThreadTree) => void
  onStatus: (sessionId: string, status: AgentStatus) => void
}) {
  const thread = useLocalThread({
    // Read once: the key gives each session its own thread.
    initial: session.tree ? { tree: session.tree } : undefined,
    run: runAgentReply,
    onChange: (tree) => onSave(session.id, tree),
  })

  // A session that opens on its prompt plays it, then queues the follow-up
  // the person typed while it worked. A beat later, so a remount in
  // development doesn't send it twice.
  const { opening } = session
  const hasMessages = thread.messages.length > 0
  const send = thread.send
  React.useEffect(() => {
    if (!opening || hasMessages) return
    const timer = setTimeout(() => {
      void send({ text: opening.prompt })
      void send({ text: opening.followUp })
    }, 400)
    return () => clearTimeout(timer)
    // Only on opening: the messages it sends would otherwise re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Leaving a session stops its reply, so it's saved stopped, not running.
  const stop = React.useEffectEvent(() => thread.stop?.())
  React.useEffect(() => () => stop(), [])

  const status = toSessionStatus(thread.status)
  React.useEffect(() => {
    if (hasMessages) onStatus(session.id, status)
  }, [hasMessages, onStatus, session.id, status])

  // Once the work settles with every test passing, the goal holds: the agent
  // stops working toward it. A real agent reports this from its own check.
  const isSettled = thread.status === "ready" && !thread.queue?.length
  const isMet = isSettled && hasPassingTests(thread.messages)
  const markMet = React.useEffectEvent(() => {
    if (goal && !goal.isPaused && goal.metAt === undefined) {
      onGoalChange({ ...goal, metAt: Date.now() })
    }
  })
  React.useEffect(() => {
    if (isMet) markMet()
  }, [isMet])

  return {
    thread,
    /** The session opens on a prompt about to be sent, so nothing greets. */
    isOpening: opening !== undefined && !hasMessages,
    /** The commands the agent left running. */
    tasks: getAgentTasks(thread.messages, stoppedTasks),
    usage: getThreadUsage(thread.messages),
  }
}
