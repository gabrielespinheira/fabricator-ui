import * as React from "react"
import {
  ArrowDownRightIcon,
  ArrowUpRightIcon,
} from "@fabricator-ui/icons-react-native"

import {
  formatDelta,
  getDeltaTone,
  type DeltaUnit,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import { Badge } from "@/registry/native/ui/badge"
import { Text } from "@/registry/native/ui/text"

/** A signed change with its arrow, green when it moved the way it should. */
export function FinanceDelta({
  change,
  isGoodWhenUp,
  unit,
}: {
  change: number
  isGoodWhenUp: boolean
  unit: DeltaUnit
}) {
  const tone = getDeltaTone(change, isGoodWhenUp)
  const label = formatDelta(change, unit)
  if (tone === "neutral") return <Badge variant="outline">{label}</Badge>

  return (
    <Badge variant={tone}>
      {change > 0 ? <ArrowUpRightIcon /> : <ArrowDownRightIcon />}
      <Text tabular>{label}</Text>
    </Badge>
  )
}
