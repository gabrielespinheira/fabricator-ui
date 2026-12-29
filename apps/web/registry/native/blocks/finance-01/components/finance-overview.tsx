// The overview itself, without the App Shell around it. The website lays its
// cards out on a 12-column grid with container queries; here the overview
// measures its own width and makes the same rows: cash beside the accounts
// from `@2xl`, the approvals beside the spending from `@4xl`.
import * as React from "react"
import { CircleAlertIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  FINANCE_ACCOUNTS,
  FINANCE_APPROVALS,
  FINANCE_CARD,
  FINANCE_TRANSACTIONS,
  getFinanceEntries,
  SAMPLE_NOW,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-data"
import {
  type FinanceAccountId,
  type FinanceApproval,
  type FinancePeriod,
  type FinanceTransaction,
  formatMoney,
  getApprovalsLead,
  getCardSpent,
  getComparisonLabel,
  getFinanceOverview,
  getRecentTransactions,
  getTotalCash,
  getWaitingApprovals,
  toPayment,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import { FinanceAccountsCard } from "@/registry/native/blocks/finance-01/components/finance-accounts-card"
import { FinanceApprovalsCard } from "@/registry/native/blocks/finance-01/components/finance-approvals-card"
import { FinanceCashCard } from "@/registry/native/blocks/finance-01/components/finance-cash-card"
import {
  FinancePeriodTabs,
  FinanceRefreshButton,
  notifyFinance,
} from "@/registry/native/blocks/finance-01/components/finance-controls"
import { FinanceKpiRow } from "@/registry/native/blocks/finance-01/components/finance-kpi-row"
import { FinanceSpendingCard } from "@/registry/native/blocks/finance-01/components/finance-spending-card"
import { FinanceTransactionsCard } from "@/registry/native/blocks/finance-01/components/finance-transactions-card"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { Alert, AlertAction, AlertTitle } from "@/registry/native/ui/alert"
import { AppShellPageTitle } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

const REFRESH_TIME = 900
const RECENT_COUNT = 8

const BALANCE = getTotalCash(FINANCE_ACCOUNTS)

const ACCOUNT_NAMES: Record<FinanceAccountId, string> = {
  checking: "Checking",
  treasury: "Treasury",
  savings: "Savings",
  card: `Card ${FINANCE_CARD.number}`,
}

/** Two cards side by side on the grid's columns, or one under the other. */
function GridRow({
  isRow,
  children,
}: {
  isRow: boolean
  children: React.ReactNode
}) {
  return (
    <View
      className={isRow ? "flex-row gap-(--density-16)" : "gap-(--density-16)"}
    >
      {children}
    </View>
  )
}

export function FinanceOverview({ isComparing }: { isComparing: boolean }) {
  const [period, setPeriod] = React.useState<FinancePeriod>("30d")
  const [isRefreshing, setRefreshing] = React.useState(false)
  const [updatedLabel, setUpdatedLabel] = React.useState("Updated 2 min ago")
  const [approvedIds, setApprovedIds] = React.useState<readonly string[]>([])
  const [transactions, setTransactions] = React.useState(FINANCE_TRANSACTIONS)
  const refreshTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  // The website's `@container`: the cards' rows follow this width.
  const { width, onLayout } = useContentWidth()
  const hasColumns = reaches(width, "2xl")
  const isWide = reaches(width, "4xl")

  const entries = React.useMemo(
    () => getFinanceEntries(transactions),
    [transactions]
  )
  const overview = React.useMemo(
    () =>
      getFinanceOverview({
        period,
        entries,
        balance: BALANCE,
        now: SAMPLE_NOW,
      }),
    [period, entries]
  )
  const waiting = React.useMemo(
    () => getWaitingApprovals(FINANCE_APPROVALS, approvedIds),
    [approvedIds]
  )
  const recent = React.useMemo(() => {
    const payments = FINANCE_APPROVALS.filter(({ id }) =>
      approvedIds.includes(id)
    ).map((approval) => toPayment(approval, SAMPLE_NOW))
    return getRecentTransactions({
      transactions,
      payments,
      count: RECENT_COUNT,
    })
  }, [transactions, approvedIds])
  const declined = transactions.find(({ status }) => status === "declined")

  React.useEffect(() => () => clearTimeout(refreshTimer.current), [])

  // Swap the timer for your data refetch; the content stays on screen.
  const refresh = () => {
    setRefreshing(true)
    refreshTimer.current = setTimeout(() => {
      setRefreshing(false)
      setUpdatedLabel("Updated just now")
    }, REFRESH_TIME)
  }

  const approve = ({ id, payee, amount }: FinanceApproval) => {
    setApprovedIds((current) => [...current, id])
    notifyFinance(
      `Approved ${formatMoney(amount, { cents: true })} to ${payee.name}`,
      () =>
        setApprovedIds((current) =>
          current.filter((approvedId) => approvedId !== id)
        )
    )
  }

  const retryPayment = ({ id, payee, amount }: FinanceTransaction) => {
    setTransactions((current) =>
      current.map((transaction): FinanceTransaction =>
        transaction.id === id
          ? { ...transaction, status: "pending" }
          : transaction
      )
    )
    notifyFinance(
      `Retrying ${formatMoney(-amount, { cents: true })} to ${payee.name}`
    )
  }

  return (
    <View className="gap-(--density-gap-24)" onLayout={onLayout}>
      <View className="gap-(--density-4)">
        <AppShellPageTitle>Overview</AppShellPageTitle>
        <Text tone="muted">{getApprovalsLead(waiting)}</Text>
      </View>
      <FinancePeriodTabs
        value={period}
        onValueChange={setPeriod}
        toolbar={
          // Beside the tabs where it fits, under them as one row where not.
          <View className="min-w-0 grow basis-72 flex-row items-center gap-(--density-4)">
            {isComparing ? (
              <Text variant="sm" tone="muted">
                {getComparisonLabel(period)}
              </Text>
            ) : null}
            <Text
              variant="sm"
              tone="muted"
              accessibilityLiveRegion="polite"
              className="ms-auto"
            >
              {isRefreshing ? "Updating…" : updatedLabel}
            </Text>
            <FinanceRefreshButton
              isRefreshing={isRefreshing}
              onRefresh={refresh}
            />
          </View>
        }
      >
        {/* Laid out once the width is known, so a tablet never shows the
            phone's single column first. */}
        {width > 0 ? (
          <View className="gap-(--density-16)">
            {declined ? (
              <Alert variant="error">
                <CircleAlertIcon />
                <AlertTitle>
                  {declined.payee.name} declined{" "}
                  {formatMoney(-declined.amount, { cents: true })} on card{" "}
                  {FINANCE_CARD.number}
                </AlertTitle>
                <AlertAction>
                  <Button
                    variant="outline"
                    size="sm"
                    accessibilityLabel={`Retry ${declined.payee.name}`}
                    onPress={() => retryPayment(declined)}
                  >
                    Retry
                  </Button>
                </AlertAction>
              </Alert>
            ) : null}
            <GridRow isRow={hasColumns}>
              <FinanceCashCard
                overview={overview}
                balance={BALANCE}
                isComparing={isComparing}
                isLoading={isRefreshing}
                isFilling={isWide}
                className={
                  isWide
                    ? "min-w-0 flex-8"
                    : hasColumns
                      ? "min-w-0 flex-7"
                      : undefined
                }
              />
              <FinanceAccountsCard
                accounts={FINANCE_ACCOUNTS}
                card={FINANCE_CARD}
                cardSpent={getCardSpent(entries, SAMPLE_NOW)}
                className={
                  isWide
                    ? "min-w-0 flex-4"
                    : hasColumns
                      ? "min-w-0 flex-5"
                      : undefined
                }
              />
            </GridRow>
            <FinanceKpiRow
              metrics={overview.metrics}
              isComparing={isComparing}
              isLoading={isRefreshing}
              isThreeAcross={reaches(width, "lg")}
            />
            <GridRow isRow={isWide}>
              <FinanceApprovalsCard
                approvals={waiting}
                now={SAMPLE_NOW}
                onApprove={approve}
                className={isWide ? "min-w-0 flex-8" : undefined}
              />
              <FinanceSpendingCard
                spending={overview.spending}
                payroll={overview.payroll}
                isLoading={isRefreshing}
                className={isWide ? "min-w-0 flex-4" : undefined}
              />
            </GridRow>
            <FinanceTransactionsCard
              transactions={recent}
              accountNames={ACCOUNT_NAMES}
            />
          </View>
        ) : null}
      </FinancePeriodTabs>
    </View>
  )
}
