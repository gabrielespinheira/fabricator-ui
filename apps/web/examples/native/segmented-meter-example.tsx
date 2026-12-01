import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { SegmentedMeter } from "@/registry/native/ui/segmented-meter"

const STORAGE = [
  { label: "Photos", value: 31.4 },
  { label: "Apps", value: 22.6 },
  { label: "Video", value: 20.2 },
]

const BUDGET = [
  { label: "Design", value: 18000 },
  { label: "Engineering", value: 42000 },
  { label: "Marketing", value: 12500 },
  { label: "Support", value: 6400 },
  { label: "Sales", value: 9800 },
]

function formatGigabytes(value: number) {
  return `${Math.round(value * 10) / 10} GB`
}

function formatEuros(value: number) {
  return `€${Math.round(value / 100) / 10}k`
}

function SegmentedMeterExample() {
  const [isFreed, setIsFreed] = React.useState(false)
  const storage = isFreed
    ? STORAGE.map((segment) =>
        segment.label === "Video" ? { ...segment, value: 16 } : segment
      )
    : STORAGE
  return (
    <ExampleWrapper>
      <Example title="Storage">
        <View className="gap-4 self-stretch">
          <SegmentedMeter
            label="Storage"
            segments={storage}
            max={128}
            formatValue={formatGigabytes}
          />
          <Button
            variant="outline"
            className="self-start"
            onPress={() => setIsFreed((value) => !value)}
          >
            {isFreed ? "Restore the recording" : "Delete a screen recording"}
          </Button>
        </View>
      </Example>
      <Example title="Budget by team">
        <SegmentedMeter
          label="Acme Inc budget"
          segments={BUDGET}
          max={100000}
          formatValue={formatEuros}
        />
      </Example>
      <Example title="Over the limit">
        <SegmentedMeter
          label="Seats"
          segments={[
            { label: "Admins", value: 4 },
            { label: "Members", value: 9 },
          ]}
          max={10}
        />
      </Example>
      <Example title="Empty">
        <SegmentedMeter
          label="Uploads"
          segments={[{ label: "Files", value: 0 }]}
          max={50}
          formatValue={formatGigabytes}
        />
      </Example>
    </ExampleWrapper>
  )
}

export { SegmentedMeterExample }
