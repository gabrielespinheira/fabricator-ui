import * as React from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type FinanceCounterparty } from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Avatar } from "@/registry/native/ui/avatar"

/** A company's logo on a quiet tile, or initials, at one size. */
export function FinanceCounterpartyMark({
  counterparty,
}: {
  counterparty: FinanceCounterparty
}) {
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  if (counterparty.kind === "initials") {
    return <Avatar aria-hidden fallback={counterparty.initials} />
  }

  // The sample's brand marks come from the website's icons, which Metro
  // swaps for the native package: `color="brand"` paints the brand's own.
  const Logo = counterparty.logo
  return (
    <View
      aria-hidden
      className="size-(--density-32) shrink-0 items-center justify-center rounded-full bg-hover"
    >
      <Logo color="brand" size={iconSize} />
    </View>
  )
}
