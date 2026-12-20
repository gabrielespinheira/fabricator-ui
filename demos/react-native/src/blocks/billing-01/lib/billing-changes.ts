// What each of the website's useBilling steps does to the account, and the
// toast it reports, without React: the demo's useBilling commits these and
// shows the toast. The steps and their words are the website's.
import { type BillingCard } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"
import {
  SAMPLE_NOW,
  type BillingInvoiceRecord,
  type BillingState,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  formatDay,
  formatMoney,
  formatQuantity,
  getPlan,
  type BillingAccount,
  type BillingDetails,
  type BillingEstimate,
  type BillingPlanChange,
  type BillingSelection,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"

export type BillingChange = {
  state: BillingState
  message: string
  /** Whether the toast offers Undo: a charge can't be taken back. */
  canUndo: boolean
}

const FIRST_NEW_NUMBER = 1044

function toInvoice(
  state: BillingState,
  change: BillingPlanChange
): BillingInvoiceRecord {
  return {
    ...change.today,
    id: `AC-${FIRST_NEW_NUMBER + state.invoices.length}`,
    date: SAMPLE_NOW,
    status: "processing",
  }
}

function withAccount(
  state: BillingState,
  patch: Partial<BillingAccount>,
  message: string
): BillingChange {
  return {
    state: { ...state, account: { ...state.account, ...patch } },
    message,
    canUndo: true,
  }
}

const getPlanName = ({ account }: BillingState) => getPlan(account.planId).name

export function applyEstimate(
  state: BillingState,
  draft: BillingEstimate
): BillingChange {
  const { account } = state
  const added = draft.seats - account.seats
  const runs = { extraRuns: draft.extraRuns }
  if (added > 0) {
    return withAccount(
      state,
      { ...runs, seats: draft.seats, addedSeats: account.addedSeats + added },
      `${formatQuantity(added, "seat", "seats")} added`
    )
  }
  if (added < 0) {
    const { planId, interval } = account
    return withAccount(
      state,
      { ...runs, scheduled: { planId, interval, seats: draft.seats } },
      `${draft.seats} seats from ${formatDay(account.periodEnd, SAMPLE_NOW)}`
    )
  }
  return withAccount(
    state,
    runs,
    draft.extraRuns === "pause"
      ? "Automations pause at the limit"
      : "Automations keep running past the limit"
  )
}

export function changePlan(
  state: BillingState,
  selection: BillingSelection,
  change: BillingPlanChange
): BillingChange {
  const { account } = state
  const { name } = getPlan(selection.planId)
  if (change.timing === "renewal") {
    return withAccount(
      state,
      { scheduled: selection },
      `${name} starts on ${formatDay(change.renewsOn, SAMPLE_NOW)}`
    )
  }
  return {
    state: {
      ...state,
      account: {
        ...account,
        ...selection,
        status: "active",
        scheduled: null,
        addedSeats: 0,
        periodEnd: change.renewsOn,
        ...(change.renewsOn !== account.periodEnd && {
          periodStart: SAMPLE_NOW,
        }),
      },
      invoices: [toInvoice(state, change), ...state.invoices],
    },
    message: `${name} is on. ${formatMoney(change.today.total)} is being charged`,
    canUndo: false,
  }
}

export function keepPlan(state: BillingState) {
  return withAccount(
    state,
    { scheduled: null },
    `${getPlanName(state)} stays as it is`
  )
}

export function cancel(state: BillingState) {
  return withAccount(
    state,
    { status: "canceled", scheduled: null },
    `${getPlanName(state)} ends on ${formatDay(state.account.periodEnd, SAMPLE_NOW)}`
  )
}

export function resume(state: BillingState) {
  return withAccount(
    state,
    { status: "active" },
    `${getPlanName(state)} is back on`
  )
}

/** A new card also settles what the old one couldn't pay. */
export function saveCard(
  state: BillingState,
  card: BillingCard
): BillingChange {
  const { account } = state
  const failed = state.invoices.find(({ status }) => status === "failed")
  return {
    state: {
      ...state,
      card,
      account: {
        ...account,
        status: account.status === "past-due" ? "active" : account.status,
      },
      invoices: state.invoices.map((invoice) =>
        invoice.status === "failed" ? { ...invoice, status: "paid" } : invoice
      ),
    },
    message: failed
      ? `Card updated, ${formatMoney(failed.total)} paid`
      : "Card updated",
    canUndo: false,
  }
}

export function saveDetails(state: BillingState, details: BillingDetails) {
  return withAccount(state, { details }, "Billing details saved")
}

export function keepRunning(state: BillingState) {
  return withAccount(
    state,
    { extraRuns: "continue" },
    "Automations are running again"
  )
}
