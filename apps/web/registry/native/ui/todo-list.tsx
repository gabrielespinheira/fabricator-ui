import * as React from "react"
import { cn } from "cn"
import { AccessibilityInfo, ScrollView, View } from "react-native"
import Animated from "react-native-reanimated"

import {
  getTodoAnnouncement,
  getTodoId,
  getTodoListStatus,
  getTodoProgress,
  getTodoStatus,
  type TodoItem,
} from "@/registry/fabricator/shared/lib/todo-list-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDuration,
} from "@/registry/native/ui/agent-status"
import { Skeleton, usePulse } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

// Todo List: the agent's plan for this run, as a lifted card. Each task has
// a mark that moves from a ring to a spinner to a check; the current task
// pulses by its active form, done ones step back to grey, cancelled ones
// are struck through. "2 of 5" and a thin bar show how far along it is. The
// list never reorders, keeps the current task in view past eight, and folds
// to "Plan done" once every task is finished.

type TodoListProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  items: readonly TodoItem[]
  /** The card's name. "Plan" by default. */
  title?: string
  /** The agent is still writing the plan: skeleton rows under "Planning". */
  planning?: boolean
  /** The run stopped before the plan finished. */
  stopped?: boolean
  /** When the run started and ended, for "3m 12s" once it's done. */
  startedAt?: number
  endedAt?: number
  /** Folds to one line once every task is done, unless opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function TodoList({
  items,
  title = "Plan",
  planning = false,
  stopped = false,
  startedAt,
  endedAt,
  collapseOnComplete = true,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  ...props
}: TodoListProps) {
  const progress = React.useMemo(() => getTodoProgress(items), [items])
  const status = React.useMemo(
    () => (planning ? "pending" : getTodoListStatus(items, stopped)),
    [items, planning, stopped]
  )
  const duration = useAgentDuration(startedAt, endedAt)
  const pulseStyle = usePulse(planning)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const offsetsRef = React.useRef(new Map<string, number>())
  useTodoAnnouncement(items)

  // Past eight tasks the list scrolls; the current one stays in view.
  React.useEffect(() => {
    if (!progress.currentId) return
    const offset = offsetsRef.current.get(progress.currentId)
    if (offset === undefined) return
    scrollRef.current?.scrollTo({ y: offset, animated: true })
  }, [progress.currentId])

  const summary = [
    stopped ? "Stopped" : undefined,
    `${progress.completed} of ${progress.total}`,
    progress.isDone ? duration : undefined,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <AgentDisclosure
      data-slot="todo-list"
      status={status}
      collapseOnComplete={collapseOnComplete}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-todo-list", className)}
      {...props}
    >
      <AgentDisclosureTrigger className="cn-todo-list-header">
        {progress.isDone ? <AgentStatusIcon status="success" /> : null}
        <Animated.View className="min-w-0 shrink" style={pulseStyle}>
          <Text numberOfLines={1} className="cn-todo-list-title">
            {planning ? "Planning" : progress.isDone ? `${title} done` : title}
          </Text>
        </Animated.View>
        <View className="flex-1" />
        {planning ? null : (
          <Text className="cn-todo-list-summary shrink-0 tabular-nums">
            {summary}
          </Text>
        )}
        <AgentDisclosureChevron />
      </AgentDisclosureTrigger>
      {planning || progress.isDone ? null : (
        <TodoListProgress
          completed={progress.completed}
          total={progress.total}
        />
      )}
      <AgentDisclosurePanel>
        <ScrollView
          ref={scrollRef}
          data-slot="todo-list-items"
          className="cn-todo-list-items"
          nestedScrollEnabled
        >
          {planning
            ? ["70%" as const, "52%" as const].map((width) => (
                <View
                  key={width}
                  aria-hidden
                  className="cn-todo-list-item flex-row items-center"
                >
                  <AgentStatusIcon status="pending" label="" />
                  <Skeleton
                    className="cn-todo-list-skeleton"
                    style={{ width }}
                  />
                </View>
              ))
            : items.map((item) => {
                const id = getTodoId(item)
                return (
                  <TodoListItem
                    key={id}
                    item={item}
                    isCurrent={id === progress.currentId}
                    onLayout={(event) => {
                      offsetsRef.current.set(id, event.nativeEvent.layout.y)
                    }}
                  />
                )
              })}
        </ScrollView>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

/** The latest change to the plan, said once. */
function useTodoAnnouncement(items: readonly TodoItem[]) {
  const previousRef = React.useRef(items)
  React.useEffect(() => {
    const next = getTodoAnnouncement(previousRef.current, items)
    previousRef.current = items
    if (next) AccessibilityInfo.announceForAccessibility(next)
  }, [items])
}

/** "2 of 5" as a 2px bar; no percentage, since tasks aren't equal in size. */
function TodoListProgress({
  completed,
  total,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  completed: number
  total: number
}) {
  const share = total === 0 ? 0 : (completed / total) * 100
  return (
    <View
      data-slot="todo-list-progress"
      role="progressbar"
      accessibilityLabel="Tasks done"
      accessibilityValue={{
        min: 0,
        max: total,
        now: completed,
        text: `${completed} of ${total}`,
      }}
      className={cn("cn-todo-list-progress overflow-hidden", className)}
      {...props}
    >
      <View
        className="cn-todo-list-progress-fill h-full"
        style={{ width: `${share}%` }}
      />
    </View>
  )
}

function TodoListItem({
  item,
  isCurrent = false,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  item: TodoItem
  /** The task the agent is on; it stays in view. */
  isCurrent?: boolean
}) {
  const status = getTodoStatus(item.status)
  const isRunning = item.status === "in_progress"
  const pulseStyle = usePulse(isRunning)
  return (
    <View
      data-slot="todo-list-item"
      data-task={item.status}
      data-current={isCurrent}
      className={cn("cn-todo-list-item flex-row items-start", className)}
      {...props}
    >
      <AgentStatusIcon
        key={status}
        status={status}
        className="cn-todo-list-mark"
      />
      <Animated.View className="min-w-0 flex-1" style={pulseStyle}>
        <Text data-task={item.status} className="cn-todo-list-content">
          {isRunning ? (item.activeForm ?? item.content) : item.content}
          {item.detail ? (
            <Text data-task={item.status} className="cn-todo-list-detail">
              {" · "}
              {item.detail}
            </Text>
          ) : null}
        </Text>
      </Animated.View>
    </View>
  )
}

export { TodoList, TodoListItem, TodoListProgress, type TodoItem }
