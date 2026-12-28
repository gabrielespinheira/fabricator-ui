"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  SignalMap,
  type SignalMapActions,
} from "@/styles/base-fabricator/ui/signal-map"

const points = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14 },
  { id: "nyc", label: "New York", lat: 40.71, lng: -74.01 },
  { id: "bom", label: "Mumbai", lat: 19.08, lng: 72.88 },
  { id: "tyo", label: "Tokyo", lat: 35.68, lng: 139.69 },
  { id: "cpt", label: "Cape Town", lat: -33.92, lng: 18.42 },
]

// Signals only when something happens: autoplay off, and buttons that send
// one signal or burst several through `actionsRef`.
export function SignalMapActionsExample() {
  const actions = React.useRef<SignalMapActions>(null)

  return (
    <div className="flex w-full max-w-3xl flex-col gap-(--density-gap-12)">
      <div className="flex flex-wrap gap-(--density-gap-4)">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => actions.current?.send("lis", "tyo")}
        >
          Lisbon to Tokyo
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => actions.current?.burst("lis")}
        >
          Burst from Lisbon
        </Button>
      </div>
      <SignalMap
        points={points}
        label="Deploy fan-out"
        autoplay={false}
        actionsRef={actions}
      />
    </div>
  )
}
