import { describe, expect, it } from "vitest"

import {
  getTodoAnnouncement,
  getTodoFocus,
  getTodoListStatus,
  getTodoProgress,
  getTodoStatus,
  type TodoItem,
} from "./todo-list-model"

const PLAN: TodoItem[] = [
  { id: "read", content: "Read the model", status: "completed" },
  { id: "groups", content: "Add groups", status: "completed" },
  {
    id: "tests",
    content: "Write tests",
    activeForm: "Writing tests",
    status: "in_progress",
  },
  { id: "port", content: "Port the change", status: "pending" },
  { id: "build", content: "Run the build", status: "pending" },
]

describe("getTodoStatus", () => {
  it("maps the SDK names to the shared statuses", () => {
    expect(getTodoStatus("in_progress")).toBe("running")
    expect(getTodoStatus("completed")).toBe("success")
    expect(getTodoStatus("pending")).toBe("pending")
    expect(getTodoStatus("cancelled")).toBe("cancelled")
    expect(getTodoStatus("failed")).toBe("error")
  })
})

describe("getTodoProgress", () => {
  it("counts finished tasks and finds the current one", () => {
    expect(getTodoProgress(PLAN)).toEqual({
      completed: 2,
      total: 5,
      currentId: "tests",
      isDone: false,
    })
  })

  it("leaves cancelled tasks out of the total", () => {
    const plan: TodoItem[] = [
      { id: "a", content: "A", status: "completed" },
      { id: "b", content: "B", status: "cancelled" },
    ]
    expect(getTodoProgress(plan)).toEqual({
      completed: 1,
      total: 1,
      currentId: undefined,
      isDone: true,
    })
  })

  it("isn't done without tasks", () => {
    expect(getTodoProgress([]).isDone).toBe(false)
  })
})

describe("getTodoListStatus", () => {
  it("is running while tasks are left", () => {
    expect(getTodoListStatus(PLAN, false)).toBe("running")
  })

  it("is a success once every task is done", () => {
    expect(
      getTodoListStatus(
        PLAN.map((item) => ({ ...item, status: "completed" as const })),
        false
      )
    ).toBe("success")
  })

  it("is an error when a task failed", () => {
    expect(
      getTodoListStatus([{ id: "a", content: "A", status: "failed" }], false)
    ).toBe("error")
  })

  it("is cancelled when the run stopped", () => {
    expect(getTodoListStatus(PLAN, true)).toBe("cancelled")
  })
})

describe("getTodoAnnouncement", () => {
  it("announces a started task by its active form", () => {
    const before = PLAN.map((item) =>
      item.id === "tests" ? { ...item, status: "pending" as const } : item
    )
    expect(getTodoAnnouncement(before, PLAN)).toBe("Started: Writing tests")
  })

  it("announces only the latest of a burst", () => {
    const after = PLAN.map((item) =>
      item.id === "tests"
        ? { ...item, status: "completed" as const }
        : item.id === "port"
          ? { ...item, status: "in_progress" as const }
          : item
    )
    expect(getTodoAnnouncement(PLAN, after)).toBe("Started: Port the change")
  })

  it("announces a finished and a failed task", () => {
    const done = PLAN.map((item) =>
      item.id === "tests" ? { ...item, status: "completed" as const } : item
    )
    expect(getTodoAnnouncement(PLAN, done)).toBe("Done: Write tests")
    const failed = PLAN.map((item) =>
      item.id === "tests" ? { ...item, status: "failed" as const } : item
    )
    expect(getTodoAnnouncement(PLAN, failed)).toBe("Failed: Write tests")
  })

  it("says nothing when nothing changed", () => {
    expect(getTodoAnnouncement(PLAN, PLAN)).toBeUndefined()
  })

  it("announces a new task", () => {
    const added = [
      ...PLAN,
      { id: "docs", content: "Update the docs", status: "pending" as const },
    ]
    expect(getTodoAnnouncement(PLAN, added)).toBe("Added: Update the docs")
  })
})

describe("getTodoFocus", () => {
  it("names the running task by its active form", () => {
    expect(getTodoFocus(PLAN)).toEqual({
      id: "tests",
      kind: "current",
      label: "Writing tests",
    })
  })

  it("falls back to the content when there's no active form", () => {
    const plan: TodoItem[] = [{ content: "Write tests", status: "in_progress" }]
    expect(getTodoFocus(plan)?.label).toBe("Write tests")
  })

  it("names a failed task over a running one", () => {
    const plan: TodoItem[] = [
      { id: "apply", content: "Apply it", status: "failed" },
      { id: "fill", content: "Backfill", status: "in_progress" },
    ]
    expect(getTodoFocus(plan)).toEqual({
      id: "apply",
      kind: "failed",
      label: "Apply it",
    })
  })

  it("names nothing once the run stopped or before anything started", () => {
    expect(getTodoFocus(PLAN, true)).toBeUndefined()
    const waiting: TodoItem[] = [{ content: "Read", status: "pending" }]
    expect(getTodoFocus(waiting)).toBeUndefined()
  })
})
