"use client"

// Todo List: the agent's plan for this run, as a lifted card. Each task has
// a mark that moves from a ring to a spinner to a check; the current task
// shimmers by its active form, done ones step back to grey, cancelled ones
// are struck through. "2 of 5" and a thin bar show how far along it is. The
// list never reorders, keeps the current task in view past eight, and folds
// to "Plan done" once every task is finished.
import * as React from "react"
import { cn } from "cn"

import {
  getTodoAnnouncement,
  getTodoId,
  getTodoListStatus,
  getTodoProgress,
  getTodoStatus,
  type TodoItem,
} from "@/registry/bases/__base__/lib/todo-list-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentDuration,
} from "@/registry/bases/__base__/ui/agent-status"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

type TodoListProps = Omit<React.ComponentProps<"div">, "title"> & {
  items: readonly TodoItem[]
  /** The card's name. "Plan" by default. */
  title?: React.ReactNode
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
  const announcement = useTodoAnnouncement(items)
  const listRef = React.useRef<HTMLOListElement>(null)

  // Past eight tasks the list scrolls; the current one stays in view.
  React.useEffect(() => {
    if (!progress.currentId) return
    const current = listRef.current?.querySelector("[data-current]")
    current?.scrollIntoView({ block: "nearest" })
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
      data-planning={planning ? "" : undefined}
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
        <span
          className={cn(
            "cn-todo-list-title min-w-0 truncate",
            planning && "shimmer"
          )}
        >
          {planning ? "Planning" : progress.isDone ? <>{title} done</> : title}
        </span>
        {planning ? null : (
          <span className="cn-todo-list-summary ms-auto shrink-0 tabular-nums">
            {summary}
          </span>
        )}
        <AgentDisclosureChevron className={cn(planning && "ms-auto")} />
      </AgentDisclosureTrigger>
      {planning || progress.isDone ? null : (
        <TodoListProgress
          completed={progress.completed}
          total={progress.total}
        />
      )}
      <AgentDisclosurePanel>
        <ol
          ref={listRef}
          data-slot="todo-list-items"
          className="cn-todo-list-items flex flex-col"
        >
          {planning
            ? ["70%", "52%"].map((width) => (
                <li
                  key={width}
                  aria-hidden
                  className="cn-todo-list-item flex items-center"
                >
                  <AgentStatusIcon status="pending" label="" />
                  <Skeleton
                    className="cn-todo-list-skeleton"
                    style={{ width }}
                  />
                </li>
              ))
            : items.map((item) => (
                <TodoListItem
                  key={getTodoId(item)}
                  item={item}
                  isCurrent={getTodoId(item) === progress.currentId}
                />
              ))}
        </ol>
      </AgentDisclosurePanel>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </AgentDisclosure>
  )
}

/** The latest change to the plan, said once. */
function useTodoAnnouncement(items: readonly TodoItem[]) {
  const [announcement, setAnnouncement] = React.useState("")
  const previousRef = React.useRef(items)
  React.useEffect(() => {
    const next = getTodoAnnouncement(previousRef.current, items)
    previousRef.current = items
    if (next) setAnnouncement(next)
  }, [items])
  return announcement
}

/** "2 of 5" as a 2px bar; no percentage, since tasks aren't equal in size. */
function TodoListProgress({
  completed,
  total,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  completed: number
  total: number
}) {
  const share = total === 0 ? 0 : (completed / total) * 100
  return (
    <div
      data-slot="todo-list-progress"
      role="progressbar"
      aria-label="Tasks done"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={completed}
      aria-valuetext={`${completed} of ${total}`}
      className={cn("cn-todo-list-progress overflow-hidden", className)}
      {...props}
    >
      <span
        className="cn-todo-list-progress-fill block h-full"
        style={{ width: `${share}%` }}
      />
    </div>
  )
}

function TodoListItem({
  item,
  isCurrent = false,
  className,
  ...props
}: Omit<React.ComponentProps<"li">, "children"> & {
  item: TodoItem
  /** The task the agent is on; it stays in view. */
  isCurrent?: boolean
}) {
  const status = getTodoStatus(item.status)
  const isRunning = item.status === "in_progress"
  return (
    <li
      data-slot="todo-list-item"
      data-task={item.status}
      data-current={isCurrent ? "" : undefined}
      className={cn("cn-todo-list-item flex items-start", className)}
      {...props}
    >
      <AgentStatusIcon
        key={status}
        status={status}
        className="cn-todo-list-mark"
      />
      <span
        className={cn(
          "cn-todo-list-content min-w-0 flex-1",
          isRunning && "shimmer"
        )}
      >
        {isRunning ? (item.activeForm ?? item.content) : item.content}
        {item.detail ? (
          <span className="cn-todo-list-detail"> · {item.detail}</span>
        ) : null}
      </span>
    </li>
  )
}

export { TodoList, TodoListItem, TodoListProgress, type TodoItem }
