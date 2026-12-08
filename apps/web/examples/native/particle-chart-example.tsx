import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { ParticleChart } from "@/registry/native/ui/particle-chart"

const weeks = {
  "This week": [
    { channel: "Search", visits: 48.2 },
    { channel: "Social", visits: 31.6 },
    { channel: "Direct", visits: 22.4 },
    { channel: "Email", visits: 12.9 },
    { channel: "Referral", visits: 8.1 },
  ],
  "Last week": [
    { channel: "Search", visits: 39.5 },
    { channel: "Social", visits: 36.8 },
    { channel: "Direct", visits: 18.2 },
    { channel: "Email", visits: 17.4 },
    { channel: "Referral", visits: 5.6 },
  ],
}

type Week = keyof typeof weeks

const WEEKS: Week[] = ["This week", "Last week"]
// The same scale for both weeks, so grains move between bars instead of
// every pile resizing.
const MAX = 50

const thousands = (value: number) => `${value.toFixed(1)}K`

function WeekSwitch() {
  const [week, setWeek] = React.useState<Week>("This week")
  return (
    <>
      <ParticleChart
        data={weeks[week]}
        nameKey="channel"
        valueKey="visits"
        max={MAX}
        label={`Visits by channel, ${week.toLowerCase()}`}
        formatValue={thousands}
      />
      <View className="flex-row gap-1">
        {WEEKS.map((name) => (
          <Button
            key={name}
            size="sm"
            variant={week === name ? "secondary" : "ghost"}
            accessibilityState={{ selected: week === name }}
            onPress={() => setWeek(name)}
          >
            {name}
          </Button>
        ))}
      </View>
    </>
  )
}

export function ParticleChartExample() {
  return (
    <ExampleWrapper>
      <Example title="Rain and square grains" className="items-stretch">
        <ParticleChart
          data={[
            { name: "Mon", value: 12 },
            { name: "Tue", value: 19 },
            { name: "Wed", value: 15 },
            { name: "Thu", value: 24 },
          ]}
          label="Deploys this week"
          pour="rain"
          grain="square"
        />
      </Example>
      <Example title="Changing the data" className="items-stretch">
        <WeekSwitch />
      </Example>
    </ExampleWrapper>
  )
}
