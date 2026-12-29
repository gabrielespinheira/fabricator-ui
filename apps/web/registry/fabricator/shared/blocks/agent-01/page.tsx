"use client"

import * as React from "react"

import {
  getGoalSection,
  getTasksSection,
} from "@/registry/bases/__base__/blocks/agent-01/components/agent-activity"
import {
  AgentComposer,
  type AgentModelSettings,
} from "@/registry/bases/__base__/blocks/agent-01/components/agent-composer"
import { AgentHeader } from "@/registry/bases/__base__/blocks/agent-01/components/agent-header"
import {
  type AgentSessionEntry,
  AgentSidebar,
} from "@/registry/bases/__base__/blocks/agent-01/components/agent-sidebar"
import { AgentThread } from "@/registry/bases/__base__/blocks/agent-01/components/agent-thread"
import {
  DEFAULT_AGENT_EFFORT,
  DEFAULT_AGENT_MODEL,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-models"
import { runAgentReply } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-script"
import {
  type AgentGoal,
  getAgentTasks,
  hasPassingTests,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import {
  AGENT_SESSIONS,
  type AgentSession,
  createSessionId,
  DEFAULT_SESSION_ID,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import {
  getThreadPath,
  getThreadUsage,
  type ThreadStatus,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
} from "@/registry/bases/__base__/ui/app-shell"

// A coding agent: sessions in the sidebar, the open one's conversation in the
// main area. Each reply says what it does as it goes, a line per piece of work
// that opens onto its output, and asks for approvals in place. One line over
// the composer holds what is happening now: the plan, the goal, the commands
// left running and the queue. runAgentReply stands in for your agent; the
// first session plays it as soon as it opens.

const NEW_SESSION = {
  title: "New session",
  repository: "acme/web",
  branch: "main",
}

const GOAL_REASON =
  "Set with /goal. The agent checks it after each turn and keeps going until it holds."

function toSidebarStatus(status: ThreadStatus): AgentStatus {
  if (status === "awaiting") return "pending"
  if (status === "submitted" || status === "streaming") return "running"
  if (status === "error") return "error"
  return "success"
}

function toTitle(text: string) {
  const line = text.trim().split("\n")[0] ?? ""
  return line.length > 48 ? `${line.slice(0, 47).trimEnd()}…` : line
}

export default function AgentPage() {
  return (
    <AppShell storageKey="agent-01">
      <Agent />
    </AppShell>
  )
}

function Agent() {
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
        { id: sessionId, ...NEW_SESSION, title: toTitle(first.text), tree },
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

  return (
    <>
      <AgentSidebar
        sessions={entries}
        activeId={existing ? activeId : null}
        onSelect={setActiveId}
        onNewSession={() => setActiveId(createSessionId())}
      />
      {/* One thread per session: switching sessions stops the reply that runs. */}
      <AgentSessionView
        key={session.id}
        session={session}
        goal={goals[session.id]}
        onGoalChange={(goal) =>
          setGoals((current) => {
            const next = { ...current }
            if (goal) next[session.id] = goal
            else delete next[session.id]
            return next
          })
        }
        stoppedTasks={stoppedTasks[session.id]}
        onStopTask={(taskId) =>
          setStoppedTasks((current) => ({
            ...current,
            [session.id]: new Set([...(current[session.id] ?? []), taskId]),
          }))
        }
        onSave={save}
        onStatus={reportStatus}
        onNewSession={() => setActiveId(createSessionId())}
      />
    </>
  )
}

function AgentSessionView({
  session,
  goal,
  onGoalChange,
  stoppedTasks,
  onStopTask,
  onSave,
  onStatus,
  onNewSession,
}: {
  session: AgentSession
  goal?: AgentGoal
  onGoalChange: (goal: AgentGoal | undefined) => void
  stoppedTasks?: ReadonlySet<string>
  onStopTask: (taskId: string) => void
  onSave: (sessionId: string, tree: ThreadTree) => void
  onStatus: (sessionId: string, status: AgentStatus) => void
  onNewSession: () => void
}) {
  const thread = useLocalThread({
    // Read once: the key gives each session its own thread.
    initial: session.tree ? { tree: session.tree } : undefined,
    run: runAgentReply,
    onChange: (tree) => onSave(session.id, tree),
  })
  const [settings, setSettings] = React.useState<AgentModelSettings>({
    modelId: DEFAULT_AGENT_MODEL,
    effort: DEFAULT_AGENT_EFFORT,
  })

  // A session that opens on its prompt plays it, then queues the follow-up
  // the person typed while it worked. A beat later, so a remount in
  // development doesn't send it twice.
  const { opening } = session
  const hasMessages = thread.messages.length > 0
  const send = thread.send
  React.useEffect(() => {
    if (!opening || hasMessages) return
    const timer = window.setTimeout(() => {
      void send({ text: opening.prompt })
      void send({ text: opening.followUp })
    }, 400)
    return () => window.clearTimeout(timer)
    // Only on opening: the messages it sends would otherwise re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Leaving a session stops its reply, so it's saved stopped, not running.
  const stop = React.useEffectEvent(() => thread.stop?.())
  React.useEffect(() => () => stop(), [])

  const status = toSidebarStatus(thread.status)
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

  const tasks = getAgentTasks(thread.messages, stoppedTasks)
  const usage = getThreadUsage(thread.messages)

  const activity = [
    ...(goal
      ? [
          getGoalSection({
            goal,
            onPauseChange: (isPaused) => onGoalChange({ ...goal, isPaused }),
            onClear: () => onGoalChange(undefined),
          }),
        ]
      : []),
    ...(tasks.length > 0
      ? [getTasksSection({ tasks, onStop: onStopTask })]
      : []),
  ]

  return (
    <AppShellMain>
      <AgentHeader
        title={session.title}
        repository={session.repository}
        branch={session.branch}
        onNewSession={onNewSession}
      />
      <AppShellContent className="flex flex-col overflow-hidden">
        <div className="@container flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col [--agent-column:calc(48rem+2*var(--agent-gutter))] [--agent-gutter:var(--density-16)] @2xl:[--agent-gutter:var(--density-gap-24)]">
            <AgentThread
              controller={thread}
              repository={session.repository}
              isOpening={opening !== undefined && !hasMessages}
              activity={activity}
              composer={(composer) => (
                <AgentComposer
                  {...composer}
                  onGoal={(objective) =>
                    onGoalChange({
                      objective,
                      reason: GOAL_REASON,
                      startedAt: Date.now(),
                      isPaused: false,
                    })
                  }
                  usage={
                    usage
                      ? {
                          used: usage.used,
                          limit: usage.limit,
                          categories: usage.categories,
                        }
                      : undefined
                  }
                  settings={settings}
                  onSettingsChange={setSettings}
                />
              )}
            />
          </div>
        </div>
      </AppShellContent>
    </AppShellMain>
  )
}
