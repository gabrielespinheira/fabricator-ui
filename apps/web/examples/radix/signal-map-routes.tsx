"use client"

import { SignalMap } from "@/styles/radix-fabricator/ui/signal-map"

const points = [
  { id: "rtm", label: "Rotterdam", lat: 51.92, lng: 4.48 },
  { id: "sha", label: "Shanghai", lat: 31.23, lng: 121.47 },
  { id: "sin", label: "Singapore", lat: 1.35, lng: 103.82 },
  { id: "lax", label: "Los Angeles", lat: 33.74, lng: -118.27 },
  { id: "san", label: "Santos", lat: -23.96, lng: -46.33 },
]

const routes = [
  ["sha", "rtm"],
  ["sin", "rtm"],
  ["sha", "lax"],
  ["san", "rtm"],
] as const

// Fixed routes on an Equal Earth map, with the sea dotted to show its
// rounded outline and every port named.
export function SignalMapRoutes() {
  return (
    <SignalMap
      className="max-w-3xl"
      points={points}
      routes={routes}
      label="Container shipping lanes"
      projection="natural"
      grid="square"
      ocean
      labels="always"
      color="chart-series-6"
    />
  )
}
