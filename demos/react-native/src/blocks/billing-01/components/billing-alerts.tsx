import * as React from "react"
import {
  CircleAlertIcon,
  ClockIcon,
  LockIcon,
  PauseIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"

import {
  BILLING_OWNER,
  SAMPLE_NOW,
  type BillingState,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  formatCount,
  formatDay,
  formatMoney,
  formatWeekday,
  getExtraRunsRate,
  getPlan,
  getTax,
  getUsageForecast,
  getUsageReset,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/registry/native/ui/alert"
import { Button } from "@/registry/native/ui/button"
import { toast } from "@/registry/native/ui/sonner"

/** The one thing the page depends on right now, worst first, or nothing. */
export function BillingAlert({
  state,
  onUpdateCard,
  onKeepRunning,
  onEditDetails,
  onSeePlans,
}: {
  state: BillingState
  onUpdateCard: () => void
  onKeepRunning: () => void
  onEditDetails: () => void
  onSeePlans: () => void
}) {
  const { account, card, invoices, role } = state
  const { name, limits } = getPlan(account.planId)
  const failed = invoices.find(({ status }) => status === "failed")

  if (role === "member") {
    return (
      <Alert>
        <LockIcon />
        <AlertTitle>{BILLING_OWNER.name} manages billing</AlertTitle>
        <AlertDescription>
          You can see the plan and download invoices.
        </AlertDescription>
        <AlertAction>
          {/* The website's button asks nothing yet: the request opens here. */}
          <Button
            variant="outline"
            size="sm"
            onPress={() => toast("A message to Maya opens here.")}
          >
            Ask Maya
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (failed) {
    return (
      <Alert variant="error" contrast="high">
        <CircleAlertIcon />
        <AlertTitle>
          The card was declined for {formatMoney(failed.total)}
        </AlertTitle>
        <AlertDescription>
          {name} stays on until December 3. We try again on Thursday.
        </AlertDescription>
        <AlertAction>
          <Button size="sm" onPress={onUpdateCard}>
            Update card
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (account.status === "trial" && !card) {
    return (
      <Alert variant="warning">
        <ClockIcon />
        <AlertTitle>
          The trial ends on {formatWeekday(account.periodEnd)}
        </AlertTitle>
        <AlertDescription>
          Add a card to keep {name}. Without one, the workspace moves to Starter
          and {account.people - (getPlan("starter").limits.seats ?? 0)} people
          lose their seat.
        </AlertDescription>
        <AlertAction>
          <Button size="sm" onPress={onUpdateCard}>
            Add card
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  const { level, reachesOn } = getUsageForecast({
    used: account.runsUsed,
    limit: limits.runs,
    perDay: account.runsPerDay,
    now: SAMPLE_NOW,
    resetsOn: getUsageReset(SAMPLE_NOW),
  })
  if (level === "full" && account.extraRuns === "pause") {
    return (
      <Alert variant="error" contrast="high">
        <PauseIcon />
        <AlertTitle>6 automations are paused</AlertTitle>
        <AlertDescription>
          They start again on {formatDay(getUsageReset(SAMPLE_NOW), SAMPLE_NOW)}
          , or now for {getExtraRunsRate()} runs.
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onPress={onKeepRunning}>
            Run now
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (level === "near" && reachesOn) {
    return (
      <Alert variant="warning" contrast="high">
        <TriangleAlertIcon />
        <AlertTitle>
          {formatCount(account.runsUsed)} of {formatCount(limits.runs)} runs
          used
        </AlertTitle>
        <AlertDescription>
          At this pace you reach the limit on {formatWeekday(reachesOn)}.
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onPress={onSeePlans}>
            See plans
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (getTax(account.details).canDrop) {
    return (
      <Alert variant="warning">
        <TriangleAlertIcon />
        <AlertTitle>Invoices carry VAT you may not owe</AlertTitle>
        <AlertDescription>
          With a German VAT ID on file, the next invoice has none.
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onPress={onEditDetails}>
            Add VAT ID
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  return null
}
