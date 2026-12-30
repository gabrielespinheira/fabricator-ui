import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  type BillingAccount,
  formatCount,
  formatDay,
  formatMoney,
  formatQuantity,
  formatStorage,
  getPlan,
  getProration,
  getYearlySaving,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { Text } from "@/registry/native/ui/text"

function PlanStatus({ account }: { account: BillingAccount }) {
  if (account.status === "trial") {
    const { daysLeft } = getProration(account, SAMPLE_NOW)
    return (
      <Badge variant="info">
        Trial, {formatQuantity(daysLeft, "day", "days")} left
      </Badge>
    )
  }
  if (account.status === "canceled") {
    return (
      <Badge variant="warning">
        Ends {formatDay(account.periodEnd, SAMPLE_NOW)}
      </Badge>
    )
  }
  return null
}

/** What the workspace is on, and the way to change it. */
export function BillingPlanCard({
  account,
  canManage,
  isPrimary,
  onChangePlan,
  onKeepPlan,
  onResume,
  className,
}: {
  account: BillingAccount
  canManage: boolean
  /** Its button is the page's filled one. */
  isPrimary: boolean
  onChangePlan: () => void
  onKeepPlan: () => void
  onResume: () => void
  className?: string
}) {
  // The website's `@container/plan` is the card itself: from `@md` the facts
  // stand side by side, each over its value.
  const { width, onLayout } = useContentWidth()
  const isWide = reaches(width, "md")
  const plan = getPlan(account.planId)
  const { interval, scheduled, status } = account
  const saving = getYearlySaving(account.planId, account.seats)
  const canSave = interval === "month" && saving > 0 && status !== "canceled"
  const facts = [
    {
      label: "Price",
      value: `${formatMoney(plan.seatPrice[interval], { isWhole: true })} a seat each ${interval}`,
    },
    {
      label: "Billed",
      value: `${interval === "month" ? "Monthly" : "Yearly"}, next on ${formatDay(account.periodEnd, SAMPLE_NOW).replace(" ", "\u00a0")}`,
    },
    {
      label: "Includes",
      value: `${formatCount(plan.limits.runs)} runs, ${formatStorage(plan.limits.storage)}`,
    },
  ]

  return (
    <Card className={className} onLayout={onLayout}>
      <CardHeader>
        <View className="flex-row flex-wrap items-center gap-(--density-8)">
          <CardTitle>{plan.name}</CardTitle>
          <PlanStatus account={account} />
        </View>
        <CardDescription>{plan.summary}</CardDescription>
      </CardHeader>
      <CardContent
        className={cn(
          isWide ? "flex-row gap-(--density-16)" : "gap-(--density-12)"
        )}
      >
        {facts.map((fact) => (
          <View
            key={fact.label}
            accessible
            accessibilityLabel={`${fact.label}: ${fact.value}`}
            className={cn(
              isWide
                ? "min-w-0 flex-1 gap-(--density-4)"
                : "flex-row items-baseline justify-between gap-(--density-16)"
            )}
          >
            <Text variant="sm" tone="muted">
              {fact.label}
            </Text>
            <Text tabular className={cn(!isWide && "min-w-0 shrink text-end")}>
              {fact.value}
            </Text>
          </View>
        ))}
      </CardContent>
      {canManage ? (
        <CardFooter className="mt-auto flex-row flex-wrap items-center justify-between gap-y-(--density-12)">
          {status === "canceled" ? (
            <Button onPress={onResume}>Resume plan</Button>
          ) : (
            <Button
              variant={isPrimary ? "default" : "outline"}
              onPress={onChangePlan}
            >
              Change plan
            </Button>
          )}
          {scheduled ? (
            <View className="flex-row flex-wrap items-center gap-x-(--density-8)">
              <Text variant="sm" tone="muted" tabular>
                {getPlan(scheduled.planId).name},{" "}
                {formatQuantity(scheduled.seats, "seat", "seats")} from{" "}
                {formatDay(account.periodEnd, SAMPLE_NOW)}
              </Text>
              <Button
                variant="ghost"
                size="sm"
                className="-me-(--density-16)"
                onPress={onKeepPlan}
              >
                Keep {plan.name}
              </Button>
            </View>
          ) : canSave ? (
            <Text variant="sm" tone="muted" tabular>
              Yearly billing saves {formatMoney(saving, { isWhole: true })} a
              year
            </Text>
          ) : null}
        </CardFooter>
      ) : null}
    </Card>
  )
}
