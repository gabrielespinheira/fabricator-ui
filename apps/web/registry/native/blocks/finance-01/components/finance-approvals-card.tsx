import * as React from "react"
import { CircleCheckIcon } from "@fabricator-ui/icons-react-native"
import { AccessibilityInfo, findNodeHandle, type View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type FinanceApproval,
  formatMoney,
  getDueStatus,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import {
  FINANCE_CARD_LINK_ACTION,
  FinanceCardLink,
} from "@/registry/native/blocks/finance-01/components/finance-card-link"
import { showFinancePage } from "@/registry/native/blocks/finance-01/components/finance-controls"
import { FinanceCounterpartyMark } from "@/registry/native/blocks/finance-01/components/finance-counterparty"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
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
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

/** Spaces that don't break, so "Due Nov 21, 3 days late" stays on one line. */
const keepTogether = (text: string) => text.replaceAll(" ", " ")

/** Bills and reimbursements waiting on the person, with one way to act. */
export function FinanceApprovalsCard({
  approvals,
  now,
  onApprove,
  className,
}: {
  approvals: readonly FinanceApproval[]
  now: number
  onApprove: (approval: FinanceApproval) => void
  className?: string
}) {
  const { size } = useAppShell()
  // The website's `@container/approvals`: narrow cards move the amount and
  // the button under the text.
  const { width, onLayout } = useContentWidth()
  const isInline = reaches(width, "md")
  const [mark, gap] = useCSSVariable(["--density-32", "--density-10"])
  const textStart = parseNumber(mark, 32) + parseNumber(gap, 10)
  const buttons = React.useRef(
    new Map<string, React.ComponentRef<typeof View> | null>()
  )
  const nextFocus = React.useRef<number | null>(null)

  // The button that was pressed leaves with its row: a screen reader moves
  // to the row that takes its place, or the card once nothing waits.
  React.useEffect(() => {
    const index = nextFocus.current
    if (index === null) return
    nextFocus.current = null
    const next = approvals[Math.min(index, approvals.length - 1)]
    const node = next ? buttons.current.get(next.id) : null
    const handle = node ? findNodeHandle(node) : null
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle)
  }, [approvals])

  const approve = (approval: FinanceApproval, index: number) => {
    nextFocus.current = index
    onApprove(approval)
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Needs your approval</CardTitle>
        {approvals.length > 0 ? (
          <CardDescription>Due soonest first</CardDescription>
        ) : null}
        <CardAction className={FINANCE_CARD_LINK_ACTION}>
          <FinanceCardLink onPress={() => showFinancePage("Approvals")}>
            View all
          </FinanceCardLink>
        </CardAction>
      </CardHeader>
      <CardContent className="flex-1 px-(--density-4)" onLayout={onLayout}>
        {approvals.length === 0 ? (
          <Empty className="flex-1 py-(--density-gap-24)">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CircleCheckIcon />
              </EmptyMedia>
              <EmptyTitle>Nothing to approve</EmptyTitle>
              <EmptyDescription>
                Bills and reimbursements over $1,000 wait here for you.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup>
            {approvals.map((approval, index) => {
              const amount = formatMoney(approval.amount, { cents: true })
              const due = getDueStatus(approval, now)
              const dueLabel = keepTogether(due.label)
              return (
                <Item key={approval.id} role="listitem" size="sm">
                  <ItemMedia>
                    <FinanceCounterpartyMark counterparty={approval.payee} />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle>{approval.payee.name}</ItemTitle>
                    <ItemDescription>
                      {approval.detail} ·{" "}
                      {due.isLate ? (
                        <Text tone="warning">{dueLabel}</Text>
                      ) : (
                        dueLabel
                      )}
                    </ItemDescription>
                  </ItemContent>
                  {/* Narrow cards move the amount and the button under the
                      text, on its edge. */}
                  <ItemActions
                    className={
                      isInline
                        ? "gap-(--density-16)"
                        : "basis-full justify-between gap-(--density-16)"
                    }
                    style={isInline ? undefined : { paddingStart: textStart }}
                  >
                    <Text weight="medium" tabular className="text-foreground">
                      {amount}
                    </Text>
                    <Button
                      ref={(node) => {
                        buttons.current.set(approval.id, node)
                      }}
                      variant="outline"
                      size={size === "phone" ? "default" : "sm"}
                      accessibilityLabel={`Approve ${approval.payee.name}, ${amount}`}
                      onPress={() => approve(approval, index)}
                    >
                      Approve
                    </Button>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}
