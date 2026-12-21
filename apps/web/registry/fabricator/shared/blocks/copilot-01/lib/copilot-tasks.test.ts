import { describe, expect, it } from "vitest"

import {
  applyChanges,
  COPILOT_TASKS,
  describeChange,
  getOwnerLoad,
  getPageSuggestions,
  isOverdue,
  planRebalance,
} from "./copilot-tasks"

describe("copilot tasks", () => {
  it("counts open tasks per person, including people with none", () => {
    const load = getOwnerLoad(COPILOT_TASKS)
    expect(load.get("Priya Raman")).toBe(5)
    expect(load.get("Maya Chen")).toBe(1)
  })

  it("rebalances until no one carries two more than another", () => {
    const changes = planRebalance(COPILOT_TASKS)
    expect(changes.length).toBeGreaterThan(0)
    const after = getOwnerLoad(applyChanges(COPILOT_TASKS, changes))
    const counts = [...after.values()]
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThan(2)
    // The least urgent tasks move first; the urgent one stays.
    expect(changes.map((change) => change.id)).not.toContain("t-1")
    expect(changes[0]?.id).toBe("t-6")
  })

  it("plans nothing for a balanced page", () => {
    const balanced = applyChanges(COPILOT_TASKS, planRebalance(COPILOT_TASKS))
    expect(planRebalance(balanced)).toEqual([])
  })

  it("describes a change against the rows it applies to", () => {
    expect(
      describeChange(COPILOT_TASKS, {
        id: "t-4",
        field: "owner",
        to: "Maya Chen",
      })
    ).toEqual({
      title: "Press kit screenshots",
      from: "Priya Raman",
      to: "Maya Chen",
    })
  })

  it("suggests from the page", () => {
    expect(COPILOT_TASKS.some((task) => isOverdue(task))).toBe(true)
    expect(getPageSuggestions(COPILOT_TASKS)).toEqual([
      "What's overdue, and why?",
      "Rebalance Priya's tasks",
      "Summarise what's left before launch",
    ])
    const balanced = applyChanges(COPILOT_TASKS, planRebalance(COPILOT_TASKS))
    expect(getPageSuggestions(balanced)).not.toContain(
      "Rebalance Priya's tasks"
    )
  })
})
