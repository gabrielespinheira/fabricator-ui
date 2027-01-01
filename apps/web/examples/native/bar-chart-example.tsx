import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { BarChart } from "@/registry/native/ui/bar-chart"
import { Button } from "@/registry/native/ui/button"
import {
  type ChartConfig,
  ChartReferenceArea,
  ChartReferenceLine,
} from "@/registry/native/ui/chart-kit"

const regions = [
  {
    region: "NA",
    subscriptions: 66_000,
    services: 75_000,
    marketplace: 31_000,
  },
  {
    region: "EU",
    subscriptions: 102_000,
    services: 61_000,
    marketplace: 36_000,
  },
  {
    region: "APAC",
    subscriptions: 72_000,
    services: 50_000,
    marketplace: 36_000,
  },
  {
    region: "LATAM",
    subscriptions: 29_000,
    services: 23_000,
    marketplace: 25_000,
  },
]

const regionsConfig = {
  subscriptions: { label: "Subscriptions" },
  services: { label: "Services" },
  marketplace: { label: "Marketplace" },
} satisfies ChartConfig

const pages = [
  { page: "/pricing", visits: 18_420 },
  { page: "/docs", visits: 15_310 },
  { page: "/blog", visits: 11_870 },
  { page: "/changelog", visits: 8_240 },
  { page: "/careers", visits: 3_160 },
]

const signups = [
  { month: "May", signups: 312 },
  { month: "Jun", signups: 348 },
  { month: "Jul", signups: 296 },
  { month: "Aug", signups: 271 },
  { month: "Sep", signups: 405 },
  { month: "Oct", signups: 438 },
]

function StackedSwitch() {
  const [stack, setStack] = React.useState<"none" | "stacked">("none")
  return (
    <>
      <BarChart
        data={regions}
        index="region"
        config={regionsConfig}
        label="Revenue by region"
        formatValue={(value) => `$${Math.round(value / 1000)}K`}
        stack={stack}
        className="h-60 w-full"
      />
      <View className="flex-row gap-1">
        <Button
          size="sm"
          variant={stack === "none" ? "secondary" : "ghost"}
          accessibilityState={{ selected: stack === "none" }}
          onPress={() => setStack("none")}
        >
          Grouped
        </Button>
        <Button
          size="sm"
          variant={stack === "stacked" ? "secondary" : "ghost"}
          accessibilityState={{ selected: stack === "stacked" }}
          onPress={() => setStack("stacked")}
        >
          Stacked
        </Button>
      </View>
    </>
  )
}

export function BarChartExample() {
  return (
    <ExampleWrapper>
      <Example title="Grouped" className="items-stretch">
        <BarChart
          data={regions}
          index="region"
          config={regionsConfig}
          label="Revenue by region"
          className="h-60 w-full"
        />
      </Example>
      <Example title="Grouped and stacked" className="items-stretch">
        <StackedSwitch />
      </Example>
      <Example title="Horizontal" className="items-stretch">
        <BarChart
          data={pages}
          index="page"
          config={{ visits: { label: "Visits" } }}
          label="Top pages by visits"
          layout="horizontal"
          className="h-56 w-full"
        />
      </Example>
      <Example title="Against a goal" className="items-stretch">
        <BarChart
          data={signups}
          index="month"
          config={{ signups: { label: "Sign-ups" } }}
          label="Sign-ups by month"
          className="h-60 w-full"
        >
          <ChartReferenceArea x={["Jul", "Aug"]} label="Ads paused" />
          <ChartReferenceLine y={350} label="Goal" color="foreground" dashed />
        </BarChart>
      </Example>
    </ExampleWrapper>
  )
}
