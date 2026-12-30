import * as React from "react"
import { TriangleAlertIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import {
  type BillingCard,
  formatCardExpiry,
  getCardBrandName,
  getExpiryState,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"
import { SAMPLE_NOW } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import { BillingCardBrandMark } from "@/registry/native/blocks/billing-01/components/billing-card-brand"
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
import { Text, TextStyle } from "@/registry/native/ui/text"

function CardExpiry({
  card,
  isDeclined,
}: {
  card: BillingCard
  isDeclined: boolean
}) {
  const state = getExpiryState(card, SAMPLE_NOW)
  const date = formatCardExpiry(card)
  if (isDeclined) return <Badge variant="destructive">Declined</Badge>
  if (state === "expired") {
    return <Badge variant="destructive">Expired {date}</Badge>
  }
  if (state === "soon") {
    return (
      <Badge variant="warning">
        <TriangleAlertIcon />
        Expires {date}
      </Badge>
    )
  }
  return (
    <Text variant="sm" tone="muted" tabular>
      Expires {date}
    </Text>
  )
}

/** The card that pays, and whether it still will. */
export function BillingPaymentCard({
  card,
  canManage,
  isDeclined,
  onUpdateCard,
  className,
}: {
  card: BillingCard | null
  canManage: boolean
  isDeclined: boolean
  onUpdateCard: () => void
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Payment method</CardTitle>
        <CardDescription>
          {card ? "Charged for every invoice" : "Nothing to charge yet"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-row items-center gap-(--density-12)">
        <TextStyle className={cn(!card && "text-muted-foreground")}>
          <View className="corner-curve h-(--density-32) w-(--density-48) shrink-0 items-center justify-center rounded-(--radius-control) bg-hover">
            <BillingCardBrandMark brand={card?.brand ?? "card"} />
          </View>
        </TextStyle>
        {card ? (
          <View className="min-w-0 flex-1 items-start gap-(--density-4)">
            <Text tabular>
              {getCardBrandName(card.brand)} ending {card.last4}
            </Text>
            <CardExpiry card={card} isDeclined={isDeclined} />
          </View>
        ) : (
          <Text tone="muted">No card yet</Text>
        )}
      </CardContent>
      {canManage ? (
        <CardFooter className="mt-auto">
          <Button variant="outline" onPress={onUpdateCard}>
            {card ? "Update card" : "Add card"}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}
