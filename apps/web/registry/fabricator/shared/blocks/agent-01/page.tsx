"use client"

import * as React from "react"

import {
  getGoalSection,
  getTasksSection,
} from "@/registry/bases/__base__/blocks/agent-01/components/agent-activity"
import { AgentComposer } from "@/registry/bases/__base__/blocks/agent-01/components/agent-composer"
import { AgentHeader } from "@/registry/bases/__base__/blocks/agent-01/components/agent-header"
import { AgentSidebar } from "@/registry/bases/__base__/blocks/agent-01/components/agent-sidebar"
import { AgentThread } from "@/registry/bases/__base__/blocks/agent-01/components/agent-thread"
import { useAgentSessions } from "@/registry/bases/__base__/blocks/agent-01/hooks/use-agent-sessions"
import { useAgentThread } from "@/registry/bases/__base__/blocks/agent-01/hooks/use-agent-thread"
import {
  type AgentModelSettings,
  DEFAULT_AGENT_EFFORT,
  DEFAULT_AGENT_MODEL,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-models"
import {
  type AgentGoal,
  createAgentGoal,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { type AgentSession } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-sessions"
import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import { type ThreadTree } from "@/registry/bases/__base__/lib/thread-model"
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

export default function AgentPage() {
  return (
    <AppShell storageKey="agent-01">
      <Agent />
    </AppShell>
  )
}

function Agent() {
  const agent = useAgentSessions()
  const { session } = agent

  return (
    <>
      <AgentSidebar
        sessions={agent.entries}
        activeId={agent.isNewSession ? null : session.id}
        onSelect={agent.select}
        onNewSession={agent.startNewSession}
      />
      {/* One thread per session: switching sessions stops the reply that runs. */}
      <AgentSessionView
        key={session.id}
        session={session}
        goal={agent.goal}
        onGoalChange={agent.setGoal}
        stoppedTasks={agent.stoppedTasks}
        onStopTask={agent.stopTask}
        onSave={agent.save}
        onStatus={agent.reportStatus}
        onNewSession={agent.startNewSession}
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
  const { thread, isOpening, tasks, usage } = useAgentThread({
    session,
    goal,
    onGoalChange,
    stoppedTasks,
    onSave,
    onStatus,
  })
  const [settings, setSettings] = React.useState<AgentModelSettings>({
    modelId: DEFAULT_AGENT_MODEL,
    effort: DEFAULT_AGENT_EFFORT,
  })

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
              isOpening={isOpening}
              activity={activity}
              composer={(composer) => (
                <AgentComposer
                  {...composer}
                  onGoal={(objective) =>
                    onGoalChange(createAgentGoal(objective))
                  }
                  usage={usage}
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
