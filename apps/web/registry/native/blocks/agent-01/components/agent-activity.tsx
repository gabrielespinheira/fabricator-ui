// The session's own parts of the line over the composer: the goal the person
// set, above the plan, and the commands the agent left running, under it.
// Thread adds the plan, the request that waits and the queue.
import * as React from "react"
import { PauseIcon, PlayIcon, XIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type AgentGoal,
  type AgentTask,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { Button } from "@/registry/native/ui/button"
import { formatChatInputDuration } from "@/registry/native/ui/chat-input"
import { Text } from "@/registry/native/ui/text"
import {
  ThreadActivityRow,
  type ThreadActivitySection,
} from "@/registry/native/ui/thread"
import { ToolCallOutput } from "@/registry/native/ui/tool-call"

/** Time since `since`, ticking each second, or the span to `until`. */
function Elapsed({
  since,
  until,
  prefix = "",
}: {
  since: number
  until?: number
  prefix?: string
}) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (until !== undefined) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [until])
  return (
    <Text className="pe-(--density-8) text-muted-foreground tabular-nums">
      {prefix}
      {formatChatInputDuration(Math.max(0, (until ?? now) - since))}
    </Text>
  )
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
      <>
        <ThreadActivityRow
          actions={
            <>
              {isMet ? (
                <Elapsed
                  since={goal.startedAt}
                  until={goal.metAt}
                  prefix="Met in "
                />
              ) : goal.isPaused ? (
                <Text className="pe-(--density-8) text-muted-foreground">
                  Paused
                </Text>
              ) : (
                <Elapsed since={goal.startedAt} />
              )}
              {isMet ? null : (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  accessibilityLabel={
                    goal.isPaused ? "Resume goal" : "Pause goal"
                  }
                  accessibilityHint={
                    goal.isPaused
                      ? "The agent carries on toward it"
                      : "The agent stops working toward it until you resume"
                  }
                  onPress={() => onPauseChange(!goal.isPaused)}
                >
                  {goal.isPaused ? <PlayIcon /> : <PauseIcon />}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                accessibilityLabel="Clear goal"
                accessibilityHint="Stops the goal and forgets it"
                onPress={onClear}
              >
                <XIcon />
              </Button>
            </>
          }
        >
          {goal.objective}
        </ThreadActivityRow>
        {/* The website says it in the row's title, which a finger can't
            reach. */}
        <Text variant="sm" tone="muted" className="pb-(--density-4)">
          {goal.reason}
        </Text>
      </>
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
      <View role="list">
        {tasks.map((task) => (
          <AgentTaskRow
            key={task.id}
            task={task}
            onStop={() => onStop(task.id)}
          />
        ))}
      </View>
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
  return (
    <View role="listitem">
      <ThreadActivityRow
        actions={
          <>
            <Elapsed since={task.startedAt} />
            {task.output ? (
              <Button
                variant="ghost"
                size="sm"
                accessibilityLabel={`Log: ${task.description}`}
                aria-expanded={isOpen}
                onPress={() => setOpen((value) => !value)}
              >
                Log
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              accessibilityLabel={`Stop: ${task.description}`}
              onPress={onStop}
            >
              Stop
            </Button>
          </>
        }
      >
        {task.description}
      </ThreadActivityRow>
      {isOpen && task.output ? (
        <View className="pb-(--density-4)">
          <ToolCallOutput output={task.output} />
        </View>
      ) : null}
    </View>
  )
}
