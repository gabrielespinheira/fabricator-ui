import * as React from "react"
import { ReceiptTextIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  formatCount,
  formatDay,
  formatMoney,
  formatQuantity,
  getExtraRunsRate,
  getInvoiceDate,
  getPlan,
  getProration,
  toEstimateDiff,
  type BillingAccount,
  type BillingEstimate,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/registry/native/ui/field"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

import {
  BillingExtraRunsChoice,
  BillingSeatsField,
  BillingWell,
} from "./billing-controls"
import { BillingInvoiceLines } from "./billing-invoice-lines"

function getActionLabel(seatsAdded: number, draft: BillingEstimate) {
  if (seatsAdded > 0)
    return `Add ${formatQuantity(seatsAdded, "seat", "seats")}`
  if (seatsAdded < 0) {
    return `Remove ${formatQuantity(-seatsAdded, "seat", "seats")}`
  }
  return draft.extraRuns === "pause" ? "Pause at the limit" : "Keep running"
}

/**
 * The page's signature: what the next invoice is made of, and what it becomes
 * as the seats and the limit change, before anything is applied.
 */
export function BillingNextInvoiceCard({
  account,
  draft,
  canManage,
  isLoading,
  isWide,
  onDraftChange,
  onApply,
  className,
}: {
  account: BillingAccount
  draft: BillingEstimate
  canManage: boolean
  isLoading: boolean
  /** The page reaches the website's `@2xl`: the choices stand side by side. */
  isWide: boolean
  onDraftChange: (draft: BillingEstimate) => void
  onApply: () => void
  className?: string
}) {
  const diff = toEstimateDiff(account, draft, SAMPLE_NOW)
  const { limits, name } = getPlan(account.planId)
  const date = formatDay(getInvoiceDate(account, SAMPLE_NOW), SAMPLE_NOW)
  const { daysLeft } = getProration(account, SAMPLE_NOW)
  const isEnding = account.status === "canceled"
  const isTooFew = draft.seats < account.people
  const canTry = canManage && !account.scheduled && !isEnding && !isLoading
  const seatsHelp =
    draft.seats <= account.people
      ? `${account.people} people have one, so this is the fewest.`
      : `${account.people} people have one.`
  const runsHelp =
    draft.extraRuns === "continue"
      ? `Extra runs cost ${getExtraRunsRate()}.`
      : `Automations wait until ${date}.`
  // Beside the choices, the buttons keep their room while there is nothing to
  // apply, so trying a change moves nothing; under them, they come and go.
  const isActionHidden = !diff.hasChanged

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Next invoice</CardTitle>
        <CardDescription>
          {isEnding
            ? `None after ${date}`
            : `${date}, estimated from the last 7 days`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 gap-(--density-16)">
        {isLoading ? (
          <View
            accessible
            role="progressbar"
            aria-busy
            accessibilityLabel="Loading the next invoice"
            className="min-h-112 flex-1"
          >
            <Skeleton className="flex-1" />
          </View>
        ) : null}
        {!isLoading && isEnding ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ReceiptTextIcon />
              </EmptyMedia>
              <EmptyTitle>Nothing more to pay</EmptyTitle>
              <EmptyDescription>
                {name} stays on until {date}. Projects, customers and reports
                stay for 90 days after that, read only.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}
        {!isLoading && !isEnding ? (
          <BillingInvoiceLines
            label="Next invoice"
            invoice={diff.next}
            before={diff.hasChanged ? diff.current : undefined}
          />
        ) : null}
        {canTry ? (
          <BillingWell
            className={cn(
              "mt-auto gap-(--density-16)",
              isWide && "flex-row items-start"
            )}
          >
            <Field className={cn(isWide && "min-w-0 flex-1")}>
              <FieldLabel>Seats</FieldLabel>
              <BillingSeatsField
                label="Seats"
                hint={seatsHelp}
                value={draft.seats}
                min={account.people}
                max={limits.seats ?? undefined}
                onValueChange={(seats) => onDraftChange({ ...draft, seats })}
              />
              <FieldDescription className="text-foreground/70">
                {seatsHelp}
              </FieldDescription>
            </Field>
            <Field className={cn(isWide && "min-w-0 flex-1")}>
              <FieldTitle>At {formatCount(limits.runs)} runs</FieldTitle>
              <BillingExtraRunsChoice
                label={`At ${formatCount(limits.runs)} runs`}
                value={draft.extraRuns}
                onValueChange={(extraRuns) =>
                  onDraftChange({ ...draft, extraRuns })
                }
              />
              <FieldDescription className="text-foreground/70">
                {runsHelp}
              </FieldDescription>
            </Field>
          </BillingWell>
        ) : null}
      </CardContent>
      {canTry ? (
        <CardFooter className="min-h-(--density-36) flex-wrap justify-between gap-x-(--density-16) gap-y-(--density-12)">
          <Text
            variant="sm"
            tone="muted"
            tabular
            accessibilityLiveRegion="polite"
            className="min-w-0 grow basis-60"
          >
            {!diff.hasChanged &&
              "Try a change to see its price. Nothing is charged until you apply it."}
            {diff.hasChanged &&
              diff.seatsAdded > 0 &&
              `${formatMoney(diff.addedNow)} for the ${daysLeft} days left, added to this invoice.`}
            {diff.hasChanged &&
              diff.seatsAdded < 0 &&
              `Your ${account.seats} seats stay until ${date}.`}
            {diff.hasChanged &&
              diff.seatsAdded === 0 &&
              "Applies now. You can change it back."}
          </Text>
          {isActionHidden && !isWide ? null : (
            <View
              aria-hidden={isActionHidden}
              pointerEvents={isActionHidden ? "none" : "auto"}
              className={cn(
                "flex-row gap-(--density-8)",
                isActionHidden && "opacity-0"
              )}
            >
              <Button
                variant="ghost"
                onPress={() =>
                  onDraftChange({
                    seats: account.seats,
                    extraRuns: account.extraRuns,
                  })
                }
              >
                Reset
              </Button>
              <Button disabled={isTooFew} onPress={onApply}>
                {getActionLabel(diff.seatsAdded, draft)}
              </Button>
            </View>
          )}
        </CardFooter>
      ) : null}
    </Card>
  )
}
