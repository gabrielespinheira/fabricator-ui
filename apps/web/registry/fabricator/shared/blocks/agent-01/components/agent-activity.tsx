"use client"

import * as React from "react"

import {
  type AgentGoal,
  type AgentTask,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { formatChatInputDuration } from "@/registry/bases/__base__/ui/chat-input"
import {
  ThreadActivityRow,
  type ThreadActivitySection,
} from "@/registry/bases/__base__/ui/thread"
import { ToolCallOutput } from "@/registry/bases/__base__/ui/tool-call"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The session's own parts of the line over the composer: the goal the person
// set, above the plan, and the commands the agent left running, under it.
// Thread adds the plan, the request that waits and the queue.

/**
 * Time since `since`, ticking each second, or the span to `until` once it
 * has one. Empty until it mounts, so the server's clock never shows.
 */
function Elapsed({ since, until }: { since: number; until?: number }) {
  const [now, setNow] = React.useState<number | null>(null)
  React.useEffect(() => {
    setNow(Date.now())
    if (until !== undefined) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [until])
  if (now === null) return null
  return <>{formatChatInputDuration(Math.max(0, (until ?? now) - since))}</>
}

export function getGoalSection({
  goal,
  onPauseChange,
  onClear,
}: {
  goal: AgentGoal
  onPauseChange: (isPaused: boolean) => void
  onClear: () => void
}): ThreadActivitySection {
  const isMet = goal.metAt !== undefined
  return {
    id: "goal",
    title: "Goal",
    label: goal.objective,
    placement: "before",
    content: (
      <ThreadActivityRow
        title={goal.reason}
        actions={
          <>
            <span className="pe-(--density-8) tabular-nums">
              {isMet ? (
                <>
                  Met in <Elapsed since={goal.startedAt} until={goal.metAt} />
                </>
              ) : goal.isPaused ? (
                "Paused"
              ) : (
                <Elapsed since={goal.startedAt} />
              )}
            </span>
            {!isMet && (
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={goal.isPaused ? "Resume goal" : "Pause goal"}
                title={
                  goal.isPaused
                    ? "Resume: the agent carries on toward it"
                    : "Pause: the agent stops working toward it until you resume"
                }
                onClick={() => onPauseChange(!goal.isPaused)}
              >
                {goal.isPaused ? (
                  <IconPlaceholder
                    lucide="PlayIcon"
                    tabler="IconPlayerPlay"
                    hugeicons="PlayIcon"
                    phosphor="PlayIcon"
                    remixicon="RiPlayLine"
                  />
                ) : (
                  <IconPlaceholder
                    lucide="PauseIcon"
                    tabler="IconPlayerPause"
                    hugeicons="PauseIcon"
                    phosphor="PauseIcon"
                    remixicon="RiPauseLine"
                  />
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Clear goal"
              title="Clear: stop the goal and forget it"
              onClick={onClear}
            >
              <IconPlaceholder
                lucide="XIcon"
                tabler="IconX"
                hugeicons="Cancel01Icon"
                phosphor="XIcon"
                remixicon="RiCloseLine"
              />
            </Button>
          </>
        }
      >
        {goal.objective}
      </ThreadActivityRow>
    ),
  }
}

export function getTasksSection({
  tasks,
  onStop,
}: {
  tasks: readonly AgentTask[]
  onStop: (taskId: string) => void
}): ThreadActivitySection {
  return {
    id: "tasks",
    title: "Running",
    summary: `${tasks.length} running`,
    content: (
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <AgentTaskRow task={task} onStop={() => onStop(task.id)} />
          </li>
        ))}
      </ul>
    ),
  }
}

/** A command that still runs; Log opens what it printed. */
function AgentTaskRow({
  task,
  onStop,
}: {
  task: AgentTask
  onStop: () => void
}) {
  const [isOpen, setOpen] = React.useState(false)
  const logId = React.useId()
  return (
    <>
      <ThreadActivityRow
        title={task.command}
        actions={
          <>
            <span className="pe-(--density-8) tabular-nums">
              <Elapsed since={task.startedAt} />
            </span>
            {task.output ? (
              <Button
                variant="ghost"
                size="xs"
                aria-label={`Log: ${task.description}`}
                aria-expanded={isOpen}
                aria-controls={isOpen ? logId : undefined}
                onClick={() => setOpen((value) => !value)}
              >
                Log
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="xs"
              aria-label={`Stop: ${task.description}`}
              onClick={onStop}
            >
              Stop
            </Button>
          </>
        }
      >
        {task.description}
      </ThreadActivityRow>
      {isOpen && task.output ? (
        <div id={logId} className="px-(--density-8) pb-(--density-4)">
          <ToolCallOutput output={task.output} />
        </div>
      ) : null}
    </>
  )
}
