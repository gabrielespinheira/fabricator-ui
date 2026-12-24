import { describe, expect, it } from "vitest"

// Tests run outside the app's path aliases, so the website's modules are
// reached by their place in the repository.
import {
  getSampleState,
  SAMPLE_NOW,
} from "../../../../../../apps/web/registry/fabricator/shared/blocks/billing-01/lib/billing-data"
import { getPlanChange } from "../../../../../../apps/web/registry/fabricator/shared/blocks/billing-01/lib/billing-model"
import {
  applyEstimate,
  cancel,
  changePlan,
  keepRunning,
  resume,
  saveCard,
} from "./billing-changes"

const CARD = { brand: "visa", last4: "4242", month: 4, year: 2029 } as const

describe("the website's billing steps", () => {
  it("adds seats now and reports them, with Undo", () => {
    const state = getSampleState("active")
    const change = applyEstimate(state, { seats: 17, extraRuns: "continue" })
    expect(change.state.account).toMatchObject({ seats: 17, addedSeats: 2 })
    expect(change).toMatchObject({ message: "2 seats added", canUndo: true })
  })

  it("schedules fewer seats for the renewal", () => {
    const state = getSampleState("active")
    const change = applyEstimate(state, { seats: 12, extraRuns: "continue" })
    expect(change.state.account.seats).toBe(15)
    expect(change.state.account.scheduled).toEqual({
      planId: "team",
      interval: "month",
      seats: 12,
    })
    expect(change.message).toBe("12 seats from December 1")
  })

  it("charges an upgrade today, adds its invoice and offers no Undo", () => {
    const state = getSampleState("active")
    const selection = {
      planId: "business",
      interval: "month",
      seats: 15,
    } as const
    const plan = getPlanChange(state.account, selection, SAMPLE_NOW)
    const change = changePlan(state, selection, plan)
    expect(change.state.account.planId).toBe("business")
    expect(change.state.invoices[0]).toMatchObject({
      id: "AC-1049",
      status: "processing",
    })
    expect(change).toMatchObject({
      message: "Business is on. $51.66 is being charged",
      canUndo: false,
    })
  })

  it("moves down at the renewal and keeps the plan until then", () => {
    const state = getSampleState("active")
    const selection = {
      planId: "starter",
      interval: "month",
      seats: 3,
    } as const
    const plan = getPlanChange(state.account, selection, SAMPLE_NOW)
    const change = changePlan(state, selection, plan)
    expect(change.state.account.planId).toBe("team")
    expect(change.state.account.scheduled).toEqual(selection)
    expect(change.message).toBe("Starter starts on December 1")
  })

  it("cancels and resumes", () => {
    const canceled = cancel(getSampleState("active"))
    expect(canceled.state.account.status).toBe("canceled")
    expect(canceled.message).toBe("Team ends on December 1")
    const resumed = resume(canceled.state)
    expect(resumed.state.account.status).toBe("active")
    expect(resumed.message).toBe("Team is back on")
  })

  it("settles a declined invoice with the new card", () => {
    const change = saveCard(getSampleState("declined"), CARD)
    expect(change.state.account.status).toBe("active")
    expect(
      change.state.invoices.some(({ status }) => status === "failed")
    ).toBe(false)
    expect(change).toMatchObject({
      message: "Card updated, $304.55 paid",
      canUndo: false,
    })
  })

  it("starts paused automations again", () => {
    const change = keepRunning(getSampleState("limit"))
    expect(change.state.account.extraRuns).toBe("continue")
  })
})
