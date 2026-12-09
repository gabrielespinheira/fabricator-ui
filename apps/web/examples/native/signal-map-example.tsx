import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  SignalMap,
  type SignalMapActions,
} from "@/registry/native/ui/signal-map"

const points = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14, value: 18 },
  { id: "lon", label: "London", lat: 51.51, lng: -0.13, value: 14 },
  { id: "nyc", label: "New York", lat: 40.71, lng: -74.01, value: 74 },
  { id: "sfo", label: "San Francisco", lat: 37.77, lng: -122.42, value: 141 },
  { id: "gru", label: "São Paulo", lat: -23.55, lng: -46.63, value: 182 },
  { id: "jnb", label: "Johannesburg", lat: -26.2, lng: 28.05, value: 168 },
  { id: "bom", label: "Mumbai", lat: 19.08, lng: 72.88, value: 121 },
  { id: "sin", label: "Singapore", lat: 1.35, lng: 103.82, value: 162 },
  { id: "tyo", label: "Tokyo", lat: 35.68, lng: 139.69, value: 228 },
  { id: "syd", label: "Sydney", lat: -33.87, lng: 151.21, value: 254 },
]

const routes = [
  ["lis", "nyc"],
  ["lis", "lon"],
  ["lis", "gru"],
  ["lon", "bom"],
  ["bom", "sin"],
  ["sin", "syd"],
  ["sin", "tyo"],
  ["nyc", "sfo"],
] as const

const latency = (value: number) => `${value} ms`

// Few enough places that their names fit beside them on a phone.
const hubs = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14 },
  { id: "nyc", label: "New York", lat: 40.71, lng: -74.01 },
  { id: "bom", label: "Mumbai", lat: 19.08, lng: 72.88 },
  { id: "tyo", label: "Tokyo", lat: 35.68, lng: 139.69 },
  { id: "cpt", label: "Cape Town", lat: -33.92, lng: 18.42 },
]

function Actions() {
  const actions = React.useRef<SignalMapActions>(null)
  return (
    <>
      <SignalMap
        actionsRef={actions}
        points={hubs}
        label="Deploy fan-out"
        autoplay={false}
        labels="always"
      />
      <View className="flex-row gap-1">
        <Button
          size="sm"
          variant="secondary"
          onPress={() => actions.current?.send("lis", "tyo")}
        >
          Lisbon to Tokyo
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onPress={() => actions.current?.burst("lis")}
        >
          Burst from Lisbon
        </Button>
      </View>
    </>
  )
}

export function SignalMapExample() {
  return (
    <ExampleWrapper>
      <Example title="Autoplay" className="items-stretch">
        <SignalMap
          points={points}
          label="Edge network latency"
          formatValue={latency}
        />
      </Example>
      <Example title="Routes on Equal Earth" className="items-stretch">
        <SignalMap
          points={points}
          routes={routes}
          projection="natural"
          ocean
          label="Backbone routes"
          formatValue={latency}
        />
      </Example>
      <Example title="Actions" className="items-stretch">
        <Actions />
      </Example>
    </ExampleWrapper>
  )
}
