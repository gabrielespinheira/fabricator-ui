"use client"

import * as React from "react"

import {
  type AgentGoal,
  type AgentTask,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import {
  ChatInputButton,
  ChatInputTray,
  ChatInputTrayContent,
  ChatInputTrayEntry,
  ChatInputTrayItem,
  ChatInputTrayMeta,
  ChatInputTrayTrigger,
  formatChatInputDuration,
} from "@/registry/bases/__base__/ui/chat-input"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Above the composer, furthest back first: the goal the person set (level 3)
// and the commands the agent left running (level 2). Thread keeps the queue
// in front of them at level 1.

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

export function AgentGoalTray({
  goal,
  onPauseChange,
  onClear,
}: {
  goal: AgentGoal
  onPauseChange: (isPaused: boolean) => void
  onClear: () => void
}) {
  const isMet = goal.metAt !== undefined
  return (
    <ChatInputTray level={3} aria-label="Goal">
      <ChatInputTrayEntry>
        <ChatInputTrayItem>
          <ChatInputTrayTrigger title={goal.objective}>
            {isMet ? (
              <IconPlaceholder
                lucide="CircleCheckIcon"
                tabler="IconCircleCheck"
                hugeicons="CheckmarkCircle02Icon"
                phosphor="CheckCircleIcon"
                remixicon="RiCheckboxCircleLine"
                aria-hidden="true"
                className="text-success-mark"
              />
            ) : (
              <IconPlaceholder
                lucide="TargetIcon"
                tabler="IconTarget"
                hugeicons="Target02Icon"
                phosphor="TargetIcon"
                remixicon="RiFocus3Line"
                aria-hidden="true"
              />
            )}
            <span className="min-w-0 flex-1 truncate">{goal.objective}</span>
            <ChatInputTrayMeta>
              {isMet ? (
                <>
                  Met in <Elapsed since={goal.startedAt} until={goal.metAt} />
                </>
              ) : goal.isPaused ? (
                "Paused"
              ) : (
                <>
                  Working · <Elapsed since={goal.startedAt} />
                </>
              )}
            </ChatInputTrayMeta>
          </ChatInputTrayTrigger>
          {!isMet && (
            <ChatInputButton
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
            </ChatInputButton>
          )}
          <ChatInputButton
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
          </ChatInputButton>
        </ChatInputTrayItem>
        <ChatInputTrayContent>
          <p className="whitespace-pre-wrap text-foreground">
            {goal.objective}
          </p>
          <p className="text-muted-foreground">{goal.reason}</p>
        </ChatInputTrayContent>
      </ChatInputTrayEntry>
    </ChatInputTray>
  )
}

export function AgentTasksTray({
  tasks,
  onStop,
}: {
  tasks: readonly AgentTask[]
  onStop: (taskId: string) => void
}) {
  return (
    <ChatInputTray level={2} role="list" aria-label="Background tasks">
      {tasks.map((task) => (
        <ChatInputTrayEntry key={task.id} role="listitem">
          <ChatInputTrayItem>
            <ChatInputTrayTrigger title={task.command}>
              <IconPlaceholder
                lucide="TerminalIcon"
                tabler="IconTerminal"
                hugeicons="ComputerTerminal01Icon"
                phosphor="TerminalWindowIcon"
                remixicon="RiTerminalLine"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">
                {task.description}
              </span>
              <ChatInputTrayMeta>
                <Elapsed since={task.startedAt} />
              </ChatInputTrayMeta>
            </ChatInputTrayTrigger>
            <ChatInputButton
              aria-label={`Stop: ${task.description}`}
              title="Stop this task"
              onClick={() => onStop(task.id)}
            >
              <IconPlaceholder
                lucide="SquareIcon"
                tabler="IconSquare"
                hugeicons="SquareIcon"
                phosphor="SquareIcon"
                remixicon="RiStopLine"
              />
            </ChatInputButton>
          </ChatInputTrayItem>
          <ChatInputTrayContent>
            <SyntaxHighlight variant="well" code={task.command} language="bash">
              <SyntaxHighlightContent wrap aria-label="Command" />
              <SyntaxHighlightCopy aria-label="Copy command" />
            </SyntaxHighlight>
          </ChatInputTrayContent>
        </ChatInputTrayEntry>
      ))}
    </ChatInputTray>
  )
}
