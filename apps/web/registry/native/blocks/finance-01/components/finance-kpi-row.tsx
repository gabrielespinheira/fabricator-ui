import * as React from "react"
import { View } from "react-native"
import Animated from "react-native-reanimated"

import { type FinanceMetric } from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import { FinanceDelta } from "@/registry/native/blocks/finance-01/components/finance-delta"
import { useMotion } from "@/registry/native/lib/motion"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardValue,
  CardValueCaption,
} from "@/registry/native/ui/card"

function FinanceKpiCard({
  metric,
  isComparing,
  isLoading,
}: {
  metric: FinanceMetric
  isComparing: boolean
  isLoading: boolean
}) {
  const { enterMs } = useMotion("feedback")
  return (
    <Card className="min-w-0 flex-1">
      <CardHeader>
        {/* Two to a row on a phone: the change wraps under the label rather
            than breaking it. */}
        <View className="flex-row flex-wrap items-center justify-between gap-(--density-8)">
          <CardTitle numberOfLines={1}>{metric.label}</CardTitle>
          {isComparing ? (
            <FinanceDelta
              change={metric.change}
              isGoodWhenUp={metric.isGoodWhenUp}
              unit={metric.unit}
            />
          ) : null}
        </View>
      </CardHeader>
      <CardContent>
        {/* Dimmed while new numbers load, as the charts are. */}
        <Animated.View
          className="gap-(--density-6)"
          style={{
            opacity: isLoading ? 0.5 : 1,
            transitionProperty: "opacity",
            transitionDuration: enterMs,
          }}
        >
          <CardValue>{metric.value}</CardValue>
          {metric.scope || isComparing ? (
            <CardValueCaption>
              {[metric.scope, isComparing && `from ${metric.previous}`]
                .filter(Boolean)
                .join(", ")}
            </CardValueCaption>
          ) : null}
        </Animated.View>
      </CardContent>
    </Card>
  )
}

/**
 * The flows behind the balance as stat cards, on the page's thirds. Under the
 * website's `@lg` the first two share a row and the last takes its own.
 */
export function FinanceKpiRow({
  metrics,
  isComparing,
  isLoading,
  isThreeAcross,
}: {
  metrics: readonly FinanceMetric[]
  isComparing: boolean
  isLoading: boolean
  isThreeAcross: boolean
}) {
  const cards = metrics.map((metric) => (
    <FinanceKpiCard
      key={metric.id}
      metric={metric}
      isComparing={isComparing}
      isLoading={isLoading}
    />
  ))
  const split = isThreeAcross ? cards.length : 2
  return (
    <View className="gap-(--density-16)">
      <View className="flex-row gap-(--density-16)">
        {cards.slice(0, split)}
      </View>
      {cards.slice(split).map((card) => (
        <View key={card.key} className="flex-row">
          {card}
        </View>
      ))}
    </View>
  )
}
