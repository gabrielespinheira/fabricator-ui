import {
  COPILOT_NOW,
  COPILOT_PROJECT,
  type CopilotChange,
  type CopilotTask,
  describeChange,
  getOwnerLoad,
  isOpen,
  isOverdue,
  planRebalance,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import {
  applyChainEvent,
  type ChainEvent,
  type ChainRun,
} from "@/registry/bases/__base__/lib/chain-of-thought-model"
import { type LocalThreadRun } from "@/registry/bases/__base__/lib/local-thread"

// A stand-in for your model: it reads the page it's given, answers about
// it, and proposes changes the person applies or discards. Swap
// createCopilotRun for a call to your agent with the page as context and
// proposeChange among its tools.

export const PROPOSE_CHANGE = "propose_change"

export type CopilotProposalInput = {
  summary: string
  changes: CopilotChange[]
}

export type CopilotProposalOutput = { applied: boolean }

type Update = LocalThreadRun["update"]

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Stopped", "AbortError"))
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(new DOMException("Stopped", "AbortError"))
    })
  })
}

function emit(update: Update, event: ChainEvent) {
  update((run: ChainRun, now: number) => applyChainEvent(run, event, now))
}

async function say(
  update: Update,
  signal: AbortSignal,
  id: string,
  text: string
) {
  emit(update, { type: "step-start", step: { id, type: "message", text: "" } })
  for (const word of text.match(/\S+\s*/g) ?? []) {
    await wait(26, signal)
    emit(update, { type: "step-delta", id, text: word })
  }
  emit(update, { type: "step-end", id })
}

/** Looks at the page, which the reply says in words. */
async function readTasks(
  update: Update,
  signal: AbortSignal,
  id: string,
  count: number
) {
  emit(update, {
    type: "step-start",
    step: {
      id,
      type: "tool",
      name: "read_tasks",
      kind: "read",
      phrase: "Checking who has room this week",
    },
  })
  await wait(900, signal)
  emit(update, {
    type: "step-update",
    id,
    patch: {
      phrase: "Checked who has room this week",
      output: `${count} tasks`,
    },
  })
  emit(update, { type: "step-end", id })
}

function formatDue(iso: string) {
  const days = Math.round((Date.parse(iso) - COPILOT_NOW) / 86_400_000)
  if (days === 0) return "today"
  if (days === -1) return "yesterday"
  if (days === 1) return "tomorrow"
  return days < 0 ? `${-days} days ago` : `in ${days} days`
}

function first(name: string) {
  return name.split(" ")[0] ?? name
}

export function createCopilotRun({
  getTasks,
  onApply,
}: {
  /** The page as it is when the reply starts. */
  getTasks: () => readonly CopilotTask[]
  onApply: (changes: readonly CopilotChange[]) => void
}) {
  return async function run({
    messages,
    reply,
    update,
    signal,
    waitForResponse,
  }: LocalThreadRun) {
    const last = messages.at(-1)
    const text = last?.role === "user" ? last.text : ""
    const id = (name: string) => `${reply.id}-${name}`
    const tasks = getTasks()
    await wait(350, signal)

    if (/rebalance|load|move|reassign/i.test(text)) {
      const changes = planRebalance(tasks)
      if (changes.length === 0) {
        await say(
          update,
          signal,
          id("answer"),
          "Everyone carries about the same now, so there's nothing to move."
        )
        return
      }
      const load = getOwnerLoad(tasks)
      const busiest = [...load].sort((a, b) => b[1] - a[1])[0]!
      await readTasks(update, signal, id("read"), tasks.length)
      const helpers = [...new Set(changes.map((change) => first(change.to)))]
      await say(
        update,
        signal,
        id("why"),
        `${first(busiest[0])} has ${busiest[1]} of the ${tasks.filter(isOpen).length} open tasks. ${helpers.join(" and ")} can ${helpers.length === 1 ? "take some" : "each take one"}, and the launch-critical work stays put.`
      )
      const proposal = id("proposal")
      emit(update, {
        type: "step-start",
        step: {
          id: proposal,
          type: "tool",
          name: PROPOSE_CHANGE,
          kind: "custom",
          status: "pending",
          awaiting: true,
          input: {
            summary: `Move ${changes.length} of ${first(busiest[0])}'s tasks`,
            changes,
          } satisfies CopilotProposalInput,
        },
      })
      const response = await waitForResponse(proposal)
      const applied =
        response.type === "answer" &&
        (response.value as CopilotProposalOutput | undefined)?.applied === true
      if (applied) onApply(changes)
      emit(update, {
        type: "step-update",
        id: proposal,
        patch: {
          status: "success",
          awaiting: false,
          output: { applied } satisfies CopilotProposalOutput,
        },
      })
      emit(update, { type: "step-end", id: proposal })
      const moved = changes.map((change) => {
        const line = describeChange(tasks, change)
        return `- **${line.title}** to ${first(line.to)}`
      })
      await say(
        update,
        signal,
        id("answer"),
        applied
          ? `Done. ${first(busiest[0])} keeps the launch-critical work, and these moved:\n\n${moved.join("\n")}`
          : "Left as it was. Ask again any time, or tell me who should take what."
      )
      return
    }

    if (/overdue|late|slipping/i.test(text)) {
      const late = tasks.filter((task) => isOverdue(task))
      const lines = late.map(
        (task) =>
          `- **${task.title}**, ${first(task.owner)}'s, was due ${formatDue(task.due)}.`
      )
      await say(
        update,
        signal,
        id("answer"),
        late.length
          ? `${late.length === 1 ? "One task is" : `${late.length} tasks are`} overdue:\n\n${lines.join("\n")}\n\n${first(late[0]!.owner)} also has the most open work, which is likely why. Rebalancing would help.`
          : "Nothing is overdue."
      )
      return
    }

    const open = tasks.filter(isOpen)
    const byStatus = (status: CopilotTask["status"]) =>
      open.filter((task) => task.status === status).length
    await say(
      update,
      signal,
      id("answer"),
      `${COPILOT_PROJECT} has ${open.length} open tasks: ${byStatus("in-progress")} in progress, ${byStatus("review")} in review and ${byStatus("todo")} not started. The next due is **${open.sort((a, b) => Date.parse(a.due) - Date.parse(b.due))[0]?.title}**.`
    )
  }
}
