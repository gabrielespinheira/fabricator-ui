import * as React from "react"
import { View } from "react-native"

import {
  canHaveVatId,
  getCountryName,
  type BillingDetails,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import { Text } from "@/registry/native/ui/text"

/** Who the invoices are made out to. */
export function BillingDetailsCard({
  details,
  canManage,
  onEdit,
  className,
}: {
  details: BillingDetails
  canManage: boolean
  onEdit: () => void
  className?: string
}) {
  const { company, address, country, vatId, email } = details
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Billing details</CardTitle>
        <CardDescription>On every invoice</CardDescription>
        {canManage ? (
          // Pulled out by the button's padding, so "Edit" ends on the card's
          // inset; on the button the margin would narrow it and wrap it.
          <CardAction className="-me-(--density-16)">
            <Button
              variant="ghost"
              size="sm"
              accessibilityLabel="Edit billing details"
              onPress={onEdit}
            >
              Edit
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="gap-(--density-16)">
        <View accessible className="gap-0.5">
          <Text variant="sm" tone="muted">
            Company
          </Text>
          <Text>{company}</Text>
          <Text>
            {address}, {getCountryName(country)}
          </Text>
        </View>
        {canHaveVatId(country) ? (
          <View accessible className="items-start gap-0.5">
            <Text variant="sm" tone="muted">
              VAT ID
            </Text>
            {vatId ? (
              <Text tabular>{vatId}</Text>
            ) : (
              <Badge variant="warning">Missing</Badge>
            )}
          </View>
        ) : null}
        <View accessible className="gap-0.5">
          <Text variant="sm" tone="muted">
            Sent to
          </Text>
          <Text>{email}</Text>
        </View>
      </CardContent>
    </Card>
  )
}
