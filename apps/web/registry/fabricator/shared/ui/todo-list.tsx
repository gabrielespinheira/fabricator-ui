"use client"

// Todo List: the agent's plan for this run. In a message it's a plain list
// (`variant="plain"`): a mark and a name per task, no card around them. On its
// own it's a lifted agent card that folds to one 40px row: a ring that fills
// as tasks finish, the title, the task the agent is on, and "2 of 5". Each
// mark moves from a ring to a spinner to a check; the current task shimmers
// by its active form, done ones step back to grey, cancelled ones are struck
// through. The list never reorders, keeps the current task in view past
// eight, and the card folds to "Plan done" once every task is finished.
import * as React from "react"
import { cn } from "cn"

import {
  getTodoAnnouncement,
  getTodoFocus,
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
  /** `plain` is the list alone, for a message; `card` adds the fold. */
  variant?: "card" | "plain"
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
  variant = "card",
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

  // Past eight tasks the list scrolls; the current one stays in view. Only
  // the list scrolls, never the page around it.
  React.useEffect(() => {
    if (!progress.currentId) return
    const list = listRef.current
    const current = list?.querySelector("[data-current]")
    if (!list || !current) return
    const bounds = list.getBoundingClientRect()
    const row = current.getBoundingClientRect()
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top
    else if (row.bottom > bounds.bottom) {
      list.scrollTop += row.bottom - bounds.bottom
    }
  }, [progress.currentId])

  if (variant === "plain") {
    return (
      <div
        data-slot="todo-list"
        data-variant="plain"
        data-status={status}
        className={cn("cn-todo-list-plain", className)}
        {...props}
      >
        <TodoListItems
          ref={listRef}
          items={items}
          planning={planning}
          currentId={progress.currentId}
        />
        <span className="sr-only" aria-live="polite">
          {announcement}
        </span>
      </div>
    )
  }

  const focus = planning ? undefined : getTodoFocus(items, stopped)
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
      <div
        data-slot="todo-list-header"
        className="cn-todo-list-header flex min-w-0 items-center"
      >
        <AgentDisclosureTrigger className="cn-todo-list-trigger flex-1">
          {planning ? (
            <AgentStatusIcon status="running" label="" />
          ) : status === "pending" || status === "running" ? (
            <TodoListProgress
              variant="ring"
              completed={progress.completed}
              total={progress.total}
              aria-hidden
            />
          ) : (
            <AgentStatusIcon
              key={status}
              status={status}
              label=""
              className="cn-todo-list-mark"
            />
          )}
          <span className="cn-todo-list-heading flex min-w-0 flex-1 items-center">
            <span
              className={cn(
                "cn-todo-list-title min-w-0 truncate",
                planning && "motion-shimmer"
              )}
            >
              {planning ? (
                "Planning"
              ) : progress.isDone ? (
                <>{title} done</>
              ) : (
                title
              )}
            </span>
            {focus ? (
              <>
                <span aria-hidden className="cn-todo-list-separator shrink-0">
                  ·
                </span>
                <span
                  key={focus.id}
                  data-slot="todo-list-focus"
                  data-task={focus.kind === "failed" ? "failed" : "in_progress"}
                  className="cn-todo-list-focus min-w-0 flex-1 truncate"
                >
                  {/* The shimmer has its own box: the focus fades in on its
                      own animation, and one element holds only one. */}
                  <span
                    className={cn(focus.kind === "current" && "motion-shimmer")}
                  >
                    {focus.label}
                  </span>
                </span>
              </>
            ) : null}
          </span>
          {planning ? null : (
            <span className="cn-todo-list-summary shrink-0 tabular-nums">
              {summary}
            </span>
          )}
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
      </div>
      <AgentDisclosurePanel>
        <div className="cn-todo-list-body">
          <TodoListItems
            ref={listRef}
            items={items}
            planning={planning}
            currentId={progress.currentId}
          />
        </div>
      </AgentDisclosurePanel>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </AgentDisclosure>
  )
}

/** The tasks, or skeleton rows while the plan is being written. */
function TodoListItems({
  ref,
  items,
  planning,
  currentId,
}: {
  ref: React.Ref<HTMLOListElement>
  items: readonly TodoItem[]
  planning: boolean
  currentId?: string
}) {
  return (
    <ol
      ref={ref}
      data-slot="todo-list-items"
      className="cn-todo-list-items flex flex-col"
    >
      {planning
        ? ["70%", "52%", "61%"].map((width) => (
            <li
              key={width}
              aria-hidden
              className="cn-todo-list-item flex items-center"
            >
              <AgentStatusIcon status="pending" label="" />
              <Skeleton className="cn-todo-list-skeleton" style={{ width }} />
            </li>
          ))
        : items.map((item) => (
            <TodoListItem
              key={getTodoId(item)}
              item={item}
              isCurrent={getTodoId(item) === currentId}
            />
          ))}
    </ol>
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

// The pie's radius and the stroke that fills it from the centre, in the
// icon grid's 24 units: a 7-unit pie inside the 19-unit ring.
const RING_PIE_RADIUS = 3.5

/**
 * "2 of 5" as a 2px bar, or as a ring that fills like a pie beside a title.
 * No percentage, since tasks aren't equal in size.
 */
function TodoListProgress({
  completed,
  total,
  variant = "bar",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  completed: number
  total: number
  /** A full-width bar, or a ring at icon size for a header row. */
  variant?: "bar" | "ring"
}) {
  const share = total === 0 ? 0 : (completed / total) * 100
  return (
    <div
      data-slot="todo-list-progress"
      data-variant={variant}
      role="progressbar"
      aria-label="Tasks done"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={completed}
      aria-valuetext={`${completed} of ${total}`}
      className={cn("cn-todo-list-progress overflow-hidden", className)}
      {...props}
    >
      {variant === "ring" ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden
          className="block size-full"
        >
          <circle
            className="cn-todo-list-progress-track"
            cx="12"
            cy="12"
            r="9.5"
          />
          <circle
            className="cn-todo-list-progress-pie"
            cx="12"
            cy="12"
            r={RING_PIE_RADIUS}
            pathLength={100}
            strokeWidth={RING_PIE_RADIUS * 2}
            strokeDasharray={`${share} 100`}
            transform="rotate(-90 12 12)"
          />
        </svg>
      ) : (
        <span
          className="cn-todo-list-progress-fill block h-full"
          style={{ "--meter-fill": `${share}%` } as React.CSSProperties}
        />
      )}
    </div>
  )
}

/**
 * A task's wording changes as it starts ("Writing tests") and finishes
 * ("Write tests"). When that rewraps it, the row eases to its new height on
 * its own transition, so the rows below slide instead of jumping. Reduced
 * motion turns the transition off and the row resizes at once.
 */
function useHeightTransition(
  ref: React.RefObject<HTMLElement | null>,
  content: string
) {
  const heightRef = React.useRef<number | undefined>(undefined)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const previous = heightRef.current
    const next = element.getBoundingClientRect().height
    heightRef.current = next
    if (previous === undefined || Math.abs(previous - next) < 1) return
    const style = getComputedStyle(element)
    if (!style.transitionProperty.includes("height")) return
    const duration = Number.parseFloat(style.transitionDuration) * 1000
    if (!duration) return
    element.animate(
      { height: [`${previous}px`, `${next}px`] },
      { duration, easing: style.transitionTimingFunction }
    )
  }, [ref, content])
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
  const label = isRunning ? (item.activeForm ?? item.content) : item.content
  const labelRef = React.useRef<HTMLSpanElement>(null)
  useHeightTransition(labelRef, label)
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
      <span className="cn-todo-list-text flex min-w-0 flex-1 flex-col">
        <span
          ref={labelRef}
          className={cn("cn-todo-list-content", isRunning && "motion-shimmer")}
        >
          {label}
        </span>
        {item.detail ? (
          <span className="cn-todo-list-detail">{item.detail}</span>
        ) : null}
      </span>
    </li>
  )
}

export { TodoList, TodoListItem, TodoListProgress, type TodoItem }
