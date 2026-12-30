import * as React from "react"
import {
  CreditCardIcon,
  LandmarkIcon,
  PiggyBankIcon,
  TrendingUpIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  type FinanceAccount,
  type FinanceAccountId,
  type FinanceCard,
  formatMoney,
  formatMoneyCompact,
  getAccountShares,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import {
  FINANCE_CARD_LINK_ACTION,
  FinanceCardLink,
} from "@/registry/native/blocks/finance-01/components/finance-card-link"
import { showFinancePage } from "@/registry/native/blocks/finance-01/components/finance-controls"
import {
  Card,
  CardAction,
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
import { Progress } from "@/registry/native/ui/progress"
import { Text, TextStyle } from "@/registry/native/ui/text"

const ACCOUNT_ICONS: Record<FinanceAccountId, React.ReactNode> = {
  checking: <LandmarkIcon />,
  treasury: <TrendingUpIcon />,
  savings: <PiggyBankIcon />,
  card: <CreditCardIcon />,
}

/** One account or card: what it is, its amount, and what the amount is of. */
function FinanceAccountRow({
  id,
  name,
  detail,
  amount,
  scope,
}: {
  id: FinanceAccountId
  name: string
  detail: string
  amount: number
  scope: string
}) {
  return (
    <Item role="listitem" size="sm">
      <TextStyle className="text-muted-foreground">
        <ItemMedia variant="icon">{ACCOUNT_ICONS[id]}</ItemMedia>
      </TextStyle>
      <ItemContent className="min-w-0">
        <ItemTitle>{name}</ItemTitle>
        <ItemDescription>{detail}</ItemDescription>
      </ItemContent>
      <ItemContent className="items-end">
        <ItemTitle className="tabular-nums">{formatMoney(amount)}</ItemTitle>
        <ItemDescription className="tabular-nums">{scope}</ItemDescription>
      </ItemContent>
    </Item>
  )
}

/** Where the cash sits, then how much of the card's limit is used. */
export function FinanceAccountsCard({
  accounts,
  card,
  cardSpent,
  className,
}: {
  accounts: readonly FinanceAccount[]
  card: FinanceCard
  cardSpent: number
  className?: string
}) {
  const shares = getAccountShares(accounts)
  const used = Math.round((cardSpent / card.limit) * 100)

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Accounts</CardTitle>
        <CardDescription>Share of cash</CardDescription>
        <CardAction className={FINANCE_CARD_LINK_ACTION}>
          <FinanceCardLink onPress={() => showFinancePage("Accounts")}>
            View all
          </FinanceCardLink>
        </CardAction>
      </CardHeader>
      {/* The rows' own padding lines their text up with the card's inset. */}
      <CardContent className="flex-1 px-(--density-4)">
        <ItemGroup>
          {accounts.map((account) => (
            <FinanceAccountRow
              key={account.id}
              id={account.id}
              name={account.name}
              detail={account.detail}
              amount={account.balance}
              scope={`${shares[account.id]}%`}
            />
          ))}
        </ItemGroup>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-(--density-8)">
        <View className="flex-row flex-wrap items-baseline justify-between gap-x-(--density-8)">
          <Text weight="medium">{card.name} utilization</Text>
          <Text tabular>
            {formatMoney(cardSpent)} of {formatMoneyCompact(card.limit)}
          </Text>
        </View>
        <Progress value={used} accessibilityLabel={`${card.name} limit used`} />
      </CardFooter>
    </Card>
  )
}
