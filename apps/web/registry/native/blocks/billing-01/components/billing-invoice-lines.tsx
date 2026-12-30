// An invoice as a sum people can follow: each bar starts where the one above
// it ended, and the total is where they arrive. The website lays each line
// out by its list's width (`@container/lines`): from `@md` the bar stands
// between the label and the amount, joined to the next by a thin rule; under
// it, the bar takes its own row under the line.
import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated from "react-native-reanimated"
import Svg, { Defs, Line, Pattern, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import {
  type BillingInvoiceSum,
  type BillingWaterfallStep,
  formatMoney,
  formatSignedMoney,
  getWaterfall,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useMotion } from "@/registry/native/lib/motion"
import { Badge } from "@/registry/native/ui/badge"
import { Text } from "@/registry/native/ui/text"

/** A credit takes away, so it is drawn as the part that is missing: hatched. */
// The website's stripes repeat every 5px across their own direction, which is
// 5√2 along each side of a square tile.
const HATCH_GAP = 5
const HATCH_STROKE = 1.5
const HATCH_TILE = HATCH_GAP * Math.SQRT2

function CreditHatch() {
  const id = `credit${React.useId().replace(/\W/g, "")}`
  const { backgroundColor } = useResolveClassNames("bg-chart-series-1")
  const color =
    typeof backgroundColor === "string" ? backgroundColor : undefined
  const tile = HATCH_TILE
  // A rotated pattern leaves gaps between its tiles on iOS, so each tile
  // draws its diagonal, plus the corners its neighbours' diagonals cross.
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern
          id={id}
          width={tile}
          height={tile}
          patternUnits="userSpaceOnUse"
        >
          {[-tile, 0, tile].map((offset) => (
            <Line
              key={offset}
              x1={offset - 1}
              y1={tile + 1}
              x2={offset + tile + 1}
              y2={-1}
              stroke={color}
              strokeWidth={HATCH_STROKE}
            />
          ))}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  )
}

function useMove() {
  const { enterMs } = useMotion("move")
  return {
    transitionProperty: ["left", "right"] as ("left" | "right")[],
    transitionDuration: enterMs,
  }
}

function StepBar({
  step,
  isWide,
}: {
  step: BillingWaterfallStep
  isWide: boolean
}) {
  const move = useMove()
  if (step.end === step.start) return null
  return (
    <Animated.View
      className={cn(
        "absolute min-w-0.5 overflow-hidden rounded-(--radius-mark)",
        isWide ? "top-1/2 h-(--density-10) -translate-y-1/2" : "inset-y-0",
        step.isTotal && "bg-primary-mark",
        !step.isTotal && !step.isCredit && "bg-chart-series-1"
      )}
      style={{
        left: `${step.start}%`,
        right: `${100 - step.end}%`,
        ...move,
      }}
    >
      {step.isCredit ? <CreditHatch /> : null}
    </Animated.View>
  )
}

/** The running sum, carried from one row's bar down to the next. */
function StepLink({
  at,
  isShown,
  className,
}: {
  at: number
  isShown: boolean
  className: string
}) {
  const move = useMove()
  if (!isShown || at === 0) return null
  return (
    <Animated.View
      className={cn("absolute w-px bg-border", className)}
      style={{ left: `${at}%`, ...move, transitionProperty: "left" }}
    />
  )
}

export function BillingInvoiceLines({
  invoice,
  before,
  label,
}: {
  invoice: BillingInvoiceSum
  before?: BillingInvoiceSum
  label: string
}) {
  const { width, onLayout } = useContentWidth()
  const isWide = reaches(width, "md")
  const steps = getWaterfall(invoice, before)
  const previous = before ? getWaterfall(before) : []
  // The website's amounts sit in a 5.5rem column. The native total, in its
  // larger type, can need more, so it sets the column for every row and the
  // bars keep one track.
  const [totalWidth, setTotalWidth] = React.useState(0)

  return (
    <View role="list" accessibilityLabel={label} onLayout={onLayout}>
      {width > 0
        ? steps.map((step) => {
            const old = previous.find(({ id }) => id === step.id)
            const change = before ? step.amount - (old?.amount ?? 0) : 0
            const amount = formatMoney(step.amount)
            const bar = (
              <View
                aria-hidden
                className={cn(
                  "relative",
                  isWide
                    ? "min-w-0 flex-1 self-stretch"
                    : "h-(--density-8) self-stretch",
                  isWide &&
                    (step.isTotal ? "-my-(--density-12)" : "-my-(--density-8)")
                )}
              >
                {isWide ? (
                  <>
                    <StepLink
                      at={step.before}
                      isShown={step.id !== steps[0]?.id}
                      className="top-0 bottom-1/2"
                    />
                    <StepLink
                      at={step.after}
                      isShown={!step.isTotal}
                      className="top-1/2 bottom-0"
                    />
                  </>
                ) : null}
                <StepBar step={step} isWide={isWide} />
              </View>
            )
            return (
              <View
                key={step.id}
                role="listitem"
                accessible
                accessibilityLabel={[
                  step.label,
                  step.detail,
                  amount,
                  change !== 0 && `${formatSignedMoney(change)} from now`,
                ]
                  .filter(Boolean)
                  .join(", ")}
                className={cn(
                  "gap-y-(--density-6)",
                  step.isTotal ? "py-(--density-12)" : "py-(--density-8)"
                )}
              >
                <View className="flex-row items-center gap-x-(--density-16)">
                  <View
                    className={cn("min-w-0", isWide ? "w-48 shrink" : "flex-1")}
                  >
                    <View className="min-h-(--density-24) flex-row flex-wrap items-center gap-(--density-8)">
                      <Text weight={step.isTotal ? "semibold" : undefined}>
                        {step.label}
                      </Text>
                      {change !== 0 ? (
                        <Badge variant="outline">
                          {formatSignedMoney(change)}
                        </Badge>
                      ) : null}
                    </View>
                    {step.detail ? (
                      <Text variant="sm" tone="muted" tabular>
                        {step.detail}
                      </Text>
                    ) : null}
                  </View>
                  {isWide ? bar : null}
                  <Text
                    tabular
                    variant={step.isTotal ? "h3" : undefined}
                    weight={step.isTotal ? "semibold" : undefined}
                    className={cn("shrink-0 text-end", isWide && "min-w-22")}
                    style={
                      isWide && !step.isTotal
                        ? { minWidth: totalWidth }
                        : undefined
                    }
                    onLayout={
                      step.isTotal
                        ? (event) =>
                            setTotalWidth(event.nativeEvent.layout.width)
                        : undefined
                    }
                  >
                    {amount}
                  </Text>
                </View>
                {isWide ? null : bar}
              </View>
            )
          })
        : null}
    </View>
  )
}
