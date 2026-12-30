// The website draws Mastercard's own mark in the network's colours. Fabricator
// Icons hold Mastercard back until its artwork rules are cleared, so every
// card shows the plain card here; the name beside it says which network it is.
import * as React from "react"
import { CreditCardIcon } from "@fabricator-ui/icons-react-native"

import { type BillingCardBrand } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-card-model"

/** The card network's mark, or a plain card for the ones without one here. */
export function BillingCardBrandMark(_props: { brand: BillingCardBrand }) {
  return <CreditCardIcon />
}
