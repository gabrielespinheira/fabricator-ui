import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { AccessibilityInfo, ScrollView, View } from "react-native"
import Animated, {
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated"
import Svg, { Circle } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  getTodoAnnouncement,
  getTodoFocus,
  getTodoId,
  getTodoListStatus,
  getTodoProgress,
  getTodoStatus,
  type TodoItem,
} from "@/registry/fabricator/shared/lib/todo-list-model"
import { useMotion } from "@/registry/native/lib/motion"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentCardRadius,
  useAgentDisclosure,
  useAgentDuration,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Skeleton, usePulse } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

// Todo List: the agent's plan for this run, as a lifted agent card. Folded,
// it is one 40pt row: a ring that fills as tasks finish, the title, the task
// the agent is on, and "2 of 5". Open, each task has a mark that moves from
// a ring to a spinner to a check; the current task is lit and pulses by its
// active form, done ones step back to grey, cancelled ones are struck
// through. The list never reorders, keeps the current task in view past
// eight, and folds to "Plan done" once every task is finished.

type TodoListProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  items: readonly TodoItem[]
  /** `plain` is the list alone, for a message; `card` adds the fold. */
  variant?: "card" | "plain"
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
  style,
  ...props
}: TodoListProps) {
  const corners = useAgentCardRadius()
  const progress = React.useMemo(() => getTodoProgress(items), [items])
  const status = React.useMemo(
    () => (planning ? "pending" : getTodoListStatus(items, stopped)),
    [items, planning, stopped]
  )
  const duration = useAgentDuration(startedAt, endedAt)
  const focus = planning ? undefined : getTodoFocus(items, stopped)
  const titlePulse = usePulse(planning)
  useTodoAnnouncement(items)

  if (variant === "plain") {
    return (
      <View
        data-slot="todo-list"
        data-variant="plain"
        data-status={status}
        className={cn("cn-todo-list-plain", className)}
        style={style}
        {...props}
      >
        <TodoListItems
          items={items}
          planning={planning}
          currentId={progress.currentId}
          isPlain
        />
      </View>
    )
  }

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
      style={[{ borderRadius: corners.card }, style]}
      {...props}
    >
      <View
        data-slot="todo-list-header"
        className="cn-todo-list-header min-w-0 flex-row items-center"
      >
        <AgentDisclosureTrigger
          className="cn-todo-list-trigger flex-1"
          style={{ borderRadius: corners.row }}
        >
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
            <AgentStatusIcon key={status} status={status} label="" />
          )}
          <View className="cn-todo-list-heading min-w-0 flex-1 flex-row items-center">
            <Animated.View className="min-w-0 shrink" style={titlePulse}>
              <Text numberOfLines={1} className="cn-todo-list-title">
                {planning
                  ? "Planning"
                  : progress.isDone
                    ? `${title} done`
                    : title}
              </Text>
            </Animated.View>
            {focus ? <TodoListFocus key={focus.id} focus={focus} /> : null}
          </View>
          {planning ? null : (
            <Text className="cn-todo-list-summary shrink-0 tabular-nums">
              {summary}
            </Text>
          )}
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
      </View>
      <AgentDisclosurePanel>
        <View className="cn-todo-list-body">
          <TodoListItems
            items={items}
            planning={planning}
            currentId={progress.currentId}
          />
        </View>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

/** The task in hand, said while the list is folded. Open, the list says it. */
function TodoListFocus({
  focus,
}: {
  focus: NonNullable<ReturnType<typeof getTodoFocus>>
}) {
  const { isOpen } = useAgentDisclosure()
  const pulseStyle = usePulse(focus.kind === "current" && !isOpen)
  if (isOpen) return null
  return (
    <>
      <Text aria-hidden className="cn-todo-list-separator shrink-0">
        ·
      </Text>
      <Animated.View className="min-w-0 flex-1" style={pulseStyle}>
        <Text
          numberOfLines={1}
          data-slot="todo-list-focus"
          data-task={focus.kind === "failed" ? "failed" : "in_progress"}
          className="cn-todo-list-focus"
        >
          {focus.label}
        </Text>
      </Animated.View>
    </>
  )
}

/** The tasks, or skeleton rows while the plan is being written. */
function TodoListItems({
  items,
  planning,
  currentId,
  isPlain = false,
}: {
  items: readonly TodoItem[]
  planning: boolean
  currentId?: string
  isPlain?: boolean
}) {
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const offsetsRef = React.useRef(new Map<string, number>())

  // Past eight tasks the list scrolls; the current one stays in view.
  React.useEffect(() => {
    if (!currentId) return
    const offset = offsetsRef.current.get(currentId)
    if (offset === undefined) return
    scrollRef.current?.scrollTo({ y: offset, animated: true })
  }, [currentId])

  return (
    <ScrollView
      ref={scrollRef}
      data-slot="todo-list-items"
      data-plain={isPlain}
      className="cn-todo-list-items"
      nestedScrollEnabled
    >
      {planning
        ? (["70%", "52%", "61%"] as const).map((width) => (
            <View
              key={width}
              aria-hidden
              data-plain={isPlain}
              className="cn-todo-list-item flex-row items-center"
            >
              <AgentStatusIcon status="pending" label="" />
              <Skeleton className="cn-todo-list-skeleton" style={{ width }} />
            </View>
          ))
        : items.map((item) => {
            const id = getTodoId(item)
            return (
              <TodoListItem
                key={id}
                item={item}
                isCurrent={id === currentId}
                data-plain={isPlain}
                onLayout={(event) => {
                  offsetsRef.current.set(id, event.nativeEvent.layout.y)
                }}
              />
            )
          })}
    </ScrollView>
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

const progressTrackVariants = cva("cn-todo-list-progress-track")
const progressPieVariants = cva("cn-todo-list-progress-pie")

// The pie's radius and the stroke that fills it from the centre, in the
// icon grid's 24 units: a 7-unit pie inside the 19-unit ring.
const RING_PIE_RADIUS = 3.5
const RING_PIE_LENGTH = 2 * Math.PI * RING_PIE_RADIUS

/**
 * "2 of 5" as a 2pt bar, or as a ring that fills like a pie beside a title.
 * No percentage, since tasks aren't equal in size.
 */
function TodoListProgress({
  completed,
  total,
  variant = "bar",
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  completed: number
  total: number
  /** A full-width bar, or a ring at icon size for a header row. */
  variant?: "bar" | "ring"
}) {
  const share = total === 0 ? 0 : (completed / total) * 100
  return (
    <View
      data-slot="todo-list-progress"
      data-variant={variant}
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
      {variant === "ring" ? (
        <TodoListProgressRing share={share} />
      ) : (
        <View
          className="cn-todo-list-progress-fill h-full"
          style={{ width: `${share}%` }}
        />
      )}
    </View>
  )
}

function TodoListProgressRing({ share }: { share: number }) {
  const size = useIconSize()
  const { color: trackColor } = useResolveClassNames(progressTrackVariants())
  const { color: pieColor } = useResolveClassNames(progressPieVariants())
  const filled = (share / 100) * RING_PIE_LENGTH
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle
        cx={12}
        cy={12}
        r={9.5}
        stroke={typeof trackColor === "string" ? trackColor : undefined}
        strokeWidth={2}
      />
      {filled > 0 ? (
        <Circle
          cx={12}
          cy={12}
          r={RING_PIE_RADIUS}
          stroke={typeof pieColor === "string" ? pieColor : undefined}
          strokeWidth={RING_PIE_RADIUS * 2}
          strokeDasharray={[filled, RING_PIE_LENGTH]}
          rotation={-90}
          origin="12, 12"
        />
      ) : null}
    </Svg>
  )
}

function TodoListItem({
  item,
  isCurrent = false,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Animated.View>, "children"> & {
  item: TodoItem
  /** The task the agent is on; it stays in view. */
  isCurrent?: boolean
}) {
  const status = getTodoStatus(item.status)
  const isRunning = item.status === "in_progress"
  const pulseStyle = usePulse(isRunning)
  const label = isRunning ? (item.activeForm ?? item.content) : item.content
  const motion = useMotion("move")
  // A task's wording changes as it starts and finishes; when that rewraps
  // it, the rows below slide to their new place on the move timing.
  return (
    <Animated.View
      data-slot="todo-list-item"
      data-task={item.status}
      data-current={isCurrent}
      layout={
        motion.isReduced || motion.isOff
          ? undefined
          : LinearTransition.duration(motion.enterMs)
              .easing(motion.moveEasing)
              .reduceMotion(ReduceMotion.Never)
      }
      className={cn("cn-todo-list-item flex-row items-start", className)}
      {...props}
    >
      <View className="cn-todo-list-mark justify-center">
        <AgentStatusIcon key={status} status={status} />
      </View>
      <Animated.View
        className="cn-todo-list-text min-w-0 flex-1"
        style={pulseStyle}
      >
        <Text data-task={item.status} className="cn-todo-list-content">
          {label}
        </Text>
        {item.detail ? (
          <Text data-task={item.status} className="cn-todo-list-detail">
            {item.detail}
          </Text>
        ) : null}
      </Animated.View>
    </Animated.View>
  )
}

export { TodoList, TodoListItem, TodoListProgress, type TodoItem }
