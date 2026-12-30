import * as React from "react"

import { Button } from "@/registry/native/ui/button"

export const FINANCE_CARD_LINK_ACTION = "-me-(--density-16)"

/**
 * A card header's "View all": a small ghost button. Its CardAction takes
 * `FINANCE_CARD_LINK_ACTION`, which pulls it out by the button's padding so
 * the text ends on the card's inset. On the button itself the margin would
 * narrow what it's laid out in, and wrap its label.
 */
export function FinanceCardLink({
  onPress,
  children,
}: {
  onPress: () => void
  children: string
}) {
  return (
    <Button variant="ghost" size="sm" role="link" onPress={onPress}>
      {children}
    </Button>
  )
}
