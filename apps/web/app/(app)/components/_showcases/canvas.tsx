"use client"

import { GlobeIcon, ServerIcon, SmartphoneIcon } from "@fabricator-ui/icons"

import {
  Canvas,
  type CanvasEdgeRecord,
} from "@/styles/base-fabricator/ui/canvas"

// A diagram at rest, two columns wide so it fits a card at full size: the web
// and iOS apps both call one API.
const nodes = [
  {
    id: "web",
    position: { x: 0, y: 0 },
    data: { title: "Web app", icon: <GlobeIcon /> },
    color: "blue" as const,
  },
  {
    id: "ios",
    position: { x: 0, y: 120 },
    data: { title: "iOS app", icon: <SmartphoneIcon /> },
    color: "orange" as const,
  },
  {
    id: "api",
    position: { x: 240, y: 60 },
    data: { title: "API", icon: <ServerIcon /> },
    color: "purple" as const,
  },
]

const edges: CanvasEdgeRecord[] = [
  { id: "1", source: "web", target: "api", label: "HTTPS" },
  { id: "2", source: "ios", target: "api", label: "HTTPS" },
]

export function CanvasShowcase() {
  return (
    <Canvas
      defaultNodes={nodes}
      defaultEdges={edges}
      mode="static"
      background="dots"
      label="Two apps calling one API"
      className="h-56 min-h-0 w-full rounded-xl"
    />
  )
}
