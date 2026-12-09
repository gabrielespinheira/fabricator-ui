"use client"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/styles/radix-fabricator/ui/card"
import { SignalMap } from "@/styles/radix-fabricator/ui/signal-map"

const points = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14, value: 18 },
  { id: "fra", label: "Frankfurt", lat: 50.11, lng: 8.68, value: 12 },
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

export function SignalMapDemo() {
  return (
    <Card className="w-full max-w-3xl">
      <CardHeader>
        <CardTitle>Edge network</CardTitle>
        <CardDescription>Requests from Lisbon, median latency</CardDescription>
      </CardHeader>
      <CardContent>
        <SignalMap
          points={points}
          label="Edge network latency"
          formatValue={(value) => `${value} ms`}
        />
      </CardContent>
    </Card>
  )
}
