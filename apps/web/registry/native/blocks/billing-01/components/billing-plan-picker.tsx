// Plans side by side, what changes, and the exact charge before any of it.
// The website lays it out by the page's width: the plans three across from
// `@3xl`, and what changes beside the charge from `@4xl`; under that, each
// takes the page's width in turn.
import * as React from "react"
import {
  CalendarIcon,
  CheckIcon,
  CircleAlertIcon,
  MinusIcon,
  PlusIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type BillingCard,
  getCardBrandName,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"
import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  BILLING_PLANS,
  type BillingAccount,
  type BillingDifference,
  type BillingPlan,
  type BillingPlanChange,
  type BillingSelection,
  formatDay,
  formatMoney,
  formatQuantity,
  getCharge,
  getPlan,
  getPlanChange,
  getPlanDifferences,
  getYearlySaving,
  isBillingPlanId,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import {
  BillingButton,
  BillingChoiceCards,
  BillingConfirm,
  BillingIntervalChoice,
  BillingSeatsField,
  BillingWell,
} from "@/registry/native/blocks/billing-01/components/billing-controls"
import { reaches } from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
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
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Label } from "@/registry/native/ui/label"
import { toast } from "@/registry/native/ui/sonner"
import { Text, TextStyle } from "@/registry/native/ui/text"

const PAY_TIME = 1200

const DIRECTION_LABELS = {
  more: "More",
  less: "Less",
  same: "",
} satisfies Record<BillingDifference["direction"], string>

function DifferenceMark({
  direction,
  size,
}: Pick<BillingDifference, "direction"> & { size?: number }) {
  if (direction === "more") {
    return (
      <TextStyle className="text-success-mark">
        <PlusIcon size={size} />
      </TextStyle>
    )
  }
  if (direction === "less") {
    return (
      <TextStyle className="text-destructive-mark">
        <MinusIcon size={size} />
      </TextStyle>
    )
  }
  return (
    <TextStyle className="text-muted-foreground">
      <CheckIcon size={size} />
    </TextStyle>
  )
}

/** A line with its mark, the mark held to the line's first row. */
function MarkedLine({
  direction,
  children,
}: {
  direction: BillingDifference["direction"]
  children: React.ReactNode
}) {
  const prefix = DIRECTION_LABELS[direction]
  const size = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <View
      accessible
      accessibilityLabel={
        prefix ? `${prefix}: ${String(children)}` : String(children)
      }
      className="flex-row items-start gap-(--density-8)"
    >
      <View className="mt-1 shrink-0">
        <DifferenceMark direction={direction} size={size} />
      </View>
      <Text className="min-w-0 flex-1">{children}</Text>
    </View>
  )
}

function PlanOption({
  plan,
  account,
  selection,
}: {
  plan: BillingPlan
  account: BillingAccount
  selection: BillingSelection
}) {
  const isCurrent = plan.id === account.planId
  const price = plan.seatPrice[selection.interval]
  return (
    <View className="gap-(--density-16)">
      <View className="gap-0.5">
        <View className="min-h-(--density-24) flex-row items-center gap-(--density-8)">
          <Text variant="h4" weight="medium">
            {plan.name}
          </Text>
          {isCurrent ? <Badge variant="secondary">Current</Badge> : null}
        </View>
        <Text weight="regular" className="text-foreground/70">
          {plan.summary}
        </Text>
      </View>
      <View>
        <Text variant="h2" weight="semibold" tabular>
          {price === 0 ? "Free" : formatMoney(price, { isWhole: true })}
        </Text>
        <Text
          variant="sm"
          weight="regular"
          tabular
          className="text-foreground/70"
        >
          {price === 0
            ? "For up to 3 people"
            : `a seat each ${selection.interval}, ${formatMoney(getCharge({ ...selection, planId: plan.id }), { isWhole: true })} for ${selection.seats}`}
        </Text>
      </View>
      <View className="gap-(--density-6)">
        {getPlanDifferences(account.planId, plan.id).map((difference) => (
          <MarkedLine key={difference.id} direction={difference.direction}>
            {difference.to}
          </MarkedLine>
        ))}
      </View>
    </View>
  )
}

function getSummary(
  account: BillingAccount,
  selection: BillingSelection,
  change: BillingPlanChange
) {
  const plan = getPlan(selection.planId)
  const date = formatDay(change.renewsOn, SAMPLE_NOW)
  const amount = formatMoney(change.today.total)
  switch (change.kind) {
    case "none":
      return { title: "No change", action: "Change plan", verb: "" }
    case "downgrade":
      return {
        title: `${plan.name} from ${date}`,
        action: `Move to ${plan.name}`,
        verb: `Move to ${plan.name}`,
      }
    case "seats":
      return selection.seats < account.seats
        ? {
            title: `${selection.seats} seats from ${date}`,
            action: "Remove seats",
            verb: "Remove seats",
          }
        : {
            title: "Due today",
            action: `Pay ${amount}`,
            verb: "Pay and add seats",
          }
    case "monthly":
      return {
        title: `Monthly from ${date}`,
        action: "Switch to monthly",
        verb: "Switch to monthly",
      }
    case "yearly":
      return {
        title: "Due today",
        action: `Pay ${amount}`,
        verb: "Pay and switch to yearly",
      }
    case "upgrade":
      return {
        title: "Due today",
        action: `Pay ${amount}`,
        verb: "Pay and upgrade",
      }
  }
}

function getConfirmTitle(
  selection: BillingSelection,
  change: BillingPlanChange
) {
  const { name } = getPlan(selection.planId)
  if (change.kind === "upgrade") return `Upgrade to ${name}?`
  if (change.kind === "downgrade") return `Move to ${name}?`
  if (change.kind === "yearly") return "Switch to yearly?"
  if (change.kind === "monthly") return "Switch to monthly?"
  return `Change to ${formatQuantity(selection.seats, "seat", "seats")}?`
}

export function BillingPlanPicker({
  account,
  card,
  width,
  selection,
  onSelectionChange,
  onCancel,
  onConfirm,
}: {
  account: BillingAccount
  card: BillingCard | null
  /** The page's width, which the website's container queries read. */
  width: number
  /** The choice being made, kept by the page so a turn of the device keeps it. */
  selection: BillingSelection
  onSelectionChange: (selection: BillingSelection) => void
  onCancel: () => void
  onConfirm: (selection: BillingSelection, change: BillingPlanChange) => void
}) {
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const [isConfirming, setConfirming] = React.useState(false)
  const [isPaying, setPaying] = React.useState(false)

  React.useEffect(() => () => clearTimeout(timer.current), [])

  const isTopRow = reaches(width, "2xl")
  const isPlansRow = reaches(width, "3xl")
  const isGrid = reaches(width, "4xl")

  const plan = getPlan(selection.planId)
  const change = getPlanChange(account, selection, SAMPLE_NOW)
  const summary = getSummary(account, selection, change)
  const renewal = formatDay(change.renewsOn, SAMPLE_NOW)
  const isCharged = change.today.total > 0
  const isBlocked = change.blockers.length > 0
  const saving = getYearlySaving(selection.planId, selection.seats)
  const payer = card
    ? `${getCardBrandName(card.brand)} ending ${card.last4}`
    : "The card you add"
  const setSelection = onSelectionChange

  const confirm = () => {
    if (!isCharged) {
      onConfirm(selection, change)
      return
    }
    setPaying(true)
    timer.current = setTimeout(() => onConfirm(selection, change), PAY_TIME)
  }

  const then =
    change.recurring.total === 0
      ? "Free after that."
      : `${formatMoney(change.recurring.total)} a ${selection.interval} from ${renewal}, VAT included.`

  const differences = getPlanDifferences(
    account.planId,
    selection.planId
  ).filter(({ direction }) => direction !== "same")

  return (
    <View
      accessibilityLabel="Change plan"
      aria-disabled={isPaying}
      pointerEvents={isPaying ? "none" : "auto"}
      className="min-w-0 gap-(--density-gap-24)"
    >
      <View className="flex-row flex-wrap items-center gap-x-(--density-12) gap-y-(--density-8)">
        <BillingIntervalChoice
          value={selection.interval}
          onValueChange={(interval) => setSelection({ ...selection, interval })}
        />
        <Text
          variant="sm"
          tone="muted"
          tabular
          accessibilityLiveRegion="polite"
        >
          {saving === 0
            ? "Starter is free either way"
            : selection.interval === "year"
              ? `Saves ${formatMoney(saving, { isWhole: true })} a year`
              : `Yearly saves ${formatMoney(saving, { isWhole: true })} a year`}
        </Text>
        <View
          className={cn(
            "flex-row items-center gap-(--density-12)",
            isTopRow && "ms-auto"
          )}
        >
          <Label aria-hidden>Seats</Label>
          <View className="w-32">
            <BillingSeatsField
              label="Seats"
              value={selection.seats}
              min={1}
              max={plan.limits.seats ?? undefined}
              onValueChange={(seats) => setSelection({ ...selection, seats })}
            />
          </View>
        </View>
      </View>
      <View className="gap-(--density-16)">
        <BillingChoiceCards
          label="Plan"
          value={selection.planId}
          isDisabled={isPaying}
          onValueChange={(planId) => {
            if (!isBillingPlanId(planId)) return
            const max = getPlan(planId).limits.seats ?? selection.seats
            setSelection({
              ...selection,
              planId,
              seats: Math.min(
                max,
                planId === "starter"
                  ? max
                  : Math.max(selection.seats, account.seats)
              ),
            })
          }}
          options={BILLING_PLANS.map((option) => ({
            value: option.id,
            label: option.name,
            content: (
              <PlanOption
                plan={option}
                account={account}
                selection={selection}
              />
            ),
          }))}
          className={cn(
            "gap-(--density-16)",
            isPlansRow && "flex-row items-stretch"
          )}
          renderOption={(option) =>
            isPlansRow ? (
              <View className="min-w-0 flex-1">{option}</View>
            ) : (
              option
            )
          }
        />
        <View
          className={cn(
            "gap-(--density-16)",
            isGrid && "flex-row items-stretch"
          )}
        >
          <Card className={cn(isGrid && "min-w-0 shrink grow-8 basis-0")}>
            <CardHeader>
              <CardTitle>
                {isBlocked ? "Before you can change" : "What changes"}
              </CardTitle>
              <CardDescription>
                {isBlocked
                  ? `${plan.name} has no room for ${formatQuantity(change.blockers.length, "thing", "things")}`
                  : change.kind === "none"
                    ? "Pick another plan, billing or number of seats"
                    : `From ${change.timing === "now" ? "today" : renewal}`}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-(--density-12)">
              <ItemGroup role="list">
                {change.blockers.map((blocker) => (
                  <Item role="listitem" key={blocker.id} size="sm">
                    <ItemMedia variant="icon">
                      <TextStyle className="text-destructive-mark">
                        <CircleAlertIcon />
                      </TextStyle>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{blocker.title}</ItemTitle>
                      {/* The website shows the whole reason, unclamped. */}
                      <ItemDescription numberOfLines={0}>
                        {blocker.detail}
                      </ItemDescription>
                    </ItemContent>
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() =>
                        toast(
                          blocker.id === "people"
                            ? "The members page opens here."
                            : "Your files open here."
                        )
                      }
                    >
                      {blocker.id === "people" ? "See members" : "See files"}
                    </Button>
                  </Item>
                ))}
                {differences.map((difference) => (
                  <Item role="listitem" key={difference.id} size="sm">
                    <ItemMedia variant="icon">
                      <DifferenceMark direction={difference.direction} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{difference.label}</ItemTitle>
                      <ItemDescription className="tabular-nums">
                        {difference.from}, then {difference.to}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ))}
                {change.kind !== "none" &&
                selection.interval !== account.interval ? (
                  <Item role="listitem" size="sm">
                    <ItemMedia variant="icon">
                      <TextStyle className="text-muted-foreground">
                        <CalendarIcon />
                      </TextStyle>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Billing</ItemTitle>
                      <ItemDescription className="tabular-nums">
                        {selection.interval === "year"
                          ? `One charge a year, next on ${renewal}`
                          : `A charge each month, from ${renewal}`}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ) : null}
                {selection.seats !== account.seats ? (
                  <Item role="listitem" size="sm">
                    <ItemMedia variant="icon">
                      <TextStyle className="text-muted-foreground">
                        <UsersIcon />
                      </TextStyle>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>Seats you pay for</ItemTitle>
                      <ItemDescription className="tabular-nums">
                        {account.seats}, then {selection.seats}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ) : null}
              </ItemGroup>
            </CardContent>
          </Card>
          <Card className={cn(isGrid && "min-w-0 shrink grow-4 basis-0")}>
            <CardHeader>
              <CardTitle>{summary.title}</CardTitle>
              <CardDescription>
                {change.timing === "renewal" && change.kind !== "none"
                  ? "Nothing to pay today"
                  : payer}
              </CardDescription>
            </CardHeader>
            <CardContent
              accessibilityLiveRegion="polite"
              className="flex-1 gap-(--density-8)"
            >
              {isCharged ? (
                <>
                  {[
                    ...change.today.lines,
                    {
                      id: "tax",
                      label: "VAT",
                      detail: change.today.tax.detail,
                      amount: change.today.tax.amount,
                    },
                  ].map((line) => (
                    <View
                      key={line.id}
                      accessible
                      className="flex-row justify-between gap-(--density-12)"
                    >
                      <View className="min-w-0 flex-1">
                        <Text tabular>{line.label}</Text>
                        <Text variant="sm" tone="muted" tabular>
                          {line.detail}
                        </Text>
                      </View>
                      <Text tabular>{formatMoney(line.amount)}</Text>
                    </View>
                  ))}
                  <View
                    accessible
                    className="flex-row items-baseline justify-between gap-(--density-12) pt-(--density-8)"
                  >
                    <Text variant="h3" weight="semibold">
                      Total today
                    </Text>
                    <Text variant="h3" weight="semibold" tabular>
                      {formatMoney(change.today.total)}
                    </Text>
                  </View>
                </>
              ) : null}
              <Text variant="sm" tone="muted" tabular>
                {change.kind === "none"
                  ? `You stay on ${plan.name} at ${formatMoney(change.recurring.total)} a ${selection.interval}, VAT included.`
                  : isCharged
                    ? `Then ${then}`
                    : then}
              </Text>
            </CardContent>
            <CardFooter className="mt-auto flex-col items-stretch">
              <BillingButton
                isDisabled={change.kind === "none" || isBlocked}
                isPending={isPaying}
                onPress={() => setConfirming(true)}
              >
                {summary.action}
              </BillingButton>
              <Button variant="ghost" disabled={isPaying} onPress={onCancel}>
                Back to billing
              </Button>
            </CardFooter>
          </Card>
        </View>
      </View>
      <BillingConfirm
        open={isConfirming}
        onOpenChange={setConfirming}
        title={getConfirmTitle(selection, change)}
        description={
          isCharged
            ? `${payer} is charged ${formatMoney(change.today.total)} today, then ${then}`
            : `It starts on ${renewal}. Until then everything stays as it is. ${then}`
        }
        cancelLabel={`Keep ${getPlan(account.planId).name}`}
        actionLabel={summary.verb}
        onConfirm={confirm}
      >
        {change.kind === "downgrade" ? (
          <BillingWell className="gap-(--density-6)">
            {change.losses.map((loss) => (
              <MarkedLine key={loss.id} direction="less">
                {loss.to}
              </MarkedLine>
            ))}
          </BillingWell>
        ) : null}
      </BillingConfirm>
    </View>
  )
}
