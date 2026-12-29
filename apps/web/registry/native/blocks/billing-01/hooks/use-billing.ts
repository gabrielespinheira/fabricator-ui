// The website's useBilling, with the same API, for React Native. The
// website's reports each change in its own toasts, imported from its
// billing-controls with the website's components; this one reports in the
// native toasts. What each step does to the account is the website's
// (lib/billing-changes).
import * as React from "react"

import { type BillingCard } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"
import { type BillingState } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  type BillingDetails,
  type BillingEstimate,
  type BillingPlanChange,
  type BillingSelection,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { notifyBilling } from "@/registry/native/blocks/billing-01/components/billing-controls"
import * as steps from "@/registry/native/blocks/billing-01/lib/billing-changes"

/** The account and what people do to it. Swap each step for your API call. */
export function useBilling(initial: BillingState) {
  const [state, setState] = React.useState(initial)

  const commit = ({ state: next, message, canUndo }: steps.BillingChange) => {
    setState(next)
    notifyBilling(message, canUndo ? () => setState(state) : undefined)
  }

  return {
    state,
    applyEstimate(draft: BillingEstimate) {
      commit(steps.applyEstimate(state, draft))
    },
    changePlan(selection: BillingSelection, change: BillingPlanChange) {
      commit(steps.changePlan(state, selection, change))
    },
    keepPlan() {
      commit(steps.keepPlan(state))
    },
    cancel() {
      commit(steps.cancel(state))
    },
    resume() {
      commit(steps.resume(state))
    },
    /** A new card also settles what the old one couldn't pay. */
    saveCard(card: BillingCard) {
      commit(steps.saveCard(state, card))
    },
    saveDetails(details: BillingDetails) {
      commit(steps.saveDetails(state, details))
    },
    keepRunning() {
      commit(steps.keepRunning(state))
    },
  }
}
