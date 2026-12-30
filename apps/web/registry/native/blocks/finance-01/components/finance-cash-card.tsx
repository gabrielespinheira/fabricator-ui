import * as React from "react"
import { cn } from "cn"

import {
  type CashPoint,
  type FinanceOverview,
  formatMoney,
  formatMoneyCompact,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import {
  type ChartActive,
  type ChartConfig,
} from "@/registry/bases/__base__/lib/chart-model"
import { FinanceDelta } from "@/registry/native/blocks/finance-01/components/finance-delta"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/native/ui/card"
import { LineChart } from "@/registry/native/ui/line-chart"

const CURRENT: ChartConfig = { current: { label: "This period" } }

const WITH_PREVIOUS: ChartConfig = {
  ...CURRENT,
  previous: {
    label: "Previous period",
    color: "var(--muted-foreground)",
    dashed: true,
  },
}

const formatValue = (value: number) => formatMoney(value)

/** The cash across every account over the period; its total leads the page. */
export function FinanceCashCard({
  overview,
  balance,
  isComparing,
  isLoading,
  isFilling,
  className,
}: {
  overview: FinanceOverview
  balance: number
  isComparing: boolean
  isLoading: boolean
  /** Beside the accounts on a wide page, the line fills the card's height. */
  isFilling: boolean
  className?: string
}) {
  const [active, setActive] = React.useState<ChartActive<CashPoint> | null>(
    null
  )

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Cash balance</CardTitle>
        <CardDescription>{overview.grain}, across all accounts</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 gap-(--density-16)">
        {/* The headline follows the finger along the line. */}
        <CardValue className="min-h-(--density-32)">
          {formatMoney(active ? active.datum.current : balance)}
          {active ? (
            <CardValueCaption>on {active.datum.date}</CardValueCaption>
          ) : null}
          {!active && isComparing ? (
            <>
              <FinanceDelta
                change={overview.cashChange}
                isGoodWhenUp
                unit="%"
              />
              <CardValueCaption>
                from {formatMoneyCompact(overview.previousCash)}
              </CardValueCaption>
            </>
          ) : null}
        </CardValue>
        <LineChart
          className={cn(isFilling ? "min-h-64 flex-1" : "h-60")}
          data={overview.cash}
          index="date"
          config={isComparing ? WITH_PREVIOUS : CURRENT}
          label="Cash balance"
          formatValue={formatValue}
          loading={isLoading}
          onActiveChange={setActive}
        />
      </CardContent>
    </Card>
  )
}
