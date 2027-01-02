import * as React from "react"

import { createRouteIndex } from "@/registry/bases/__base__/lib/canvas-route-index"
import {
  Canvas,
  type CanvasEdgeRecord,
  CanvasHandle,
  CanvasNode,
  CanvasNodeHeader,
  type CanvasNodeProps,
  type CanvasNodeRecord,
  CanvasNodeStatus,
  CanvasNodeTitle,
  CanvasToolbar,
  defineCanvasKit,
  defineCanvasNode,
  useCanvasController,
} from "@/registry/bases/__base__/ui/canvas"
import { diagramKit } from "@/registry/bases/__base__/ui/canvas-diagram"
import { CanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"

import { Counted, mountFixture } from "./mount"

const COLUMNS = 40
const COUNT = 1_000

function getPlace(index: number) {
  return {
    x: (index % COLUMNS) * 260,
    y: Math.floor(index / COLUMNS) * 140,
  }
}

const rendered = new Set<string>()
window.__perf.takeRendered = () => {
  const ids = [...rendered]
  rendered.clear()
  return ids
}

/** A step that says which one it is each time it renders. */
function Step({ id, data }: CanvasNodeProps<{ title: string }>) {
  return (
    <React.Profiler id={id} onRender={(name) => rendered.add(name)}>
      <CanvasNode>
        <CanvasHandle kind="target" side="left" />
        <CanvasHandle kind="source" side="right" />
        <CanvasNodeHeader>
          <CanvasNodeTitle>{data.title}</CanvasNodeTitle>
          <CanvasNodeStatus />
        </CanvasNodeHeader>
      </CanvasNode>
    </React.Profiler>
  )
}

const runKit = defineCanvasKit({
  name: "run",
  nodes: [
    defineCanvasNode<{ title: string }>({
      type: "step",
      label: "Step",
      component: Step,
      size: { width: 200, height: 60 },
    }),
  ],
})

const steps: CanvasNodeRecord[] = Array.from({ length: COUNT }, (_, index) => ({
  id: `n${index}`,
  type: "step",
  position: getPlace(index),
  data: { title: `Step ${index + 1}` },
}))

const lines: CanvasEdgeRecord[] = steps.slice(1).map((step, index) => ({
  id: `e${index}`,
  source: `n${index}`,
  target: step.id,
}))

/** A thousand steps, all of them drawn: a run reports one at a time. */
function Run() {
  const canvas = useCanvasController({
    kits: [runKit],
    defaultNodes: steps,
    defaultEdges: lines,
  })
  React.useEffect(() => {
    window.canvas = canvas.api
  }, [canvas.api])
  return (
    <Canvas
      controller={canvas}
      label="A long run"
      fitView={{ minZoom: 0.05 }}
      minZoom={0.05}
      style={{ width: 1280, height: 900 }}
      minimap={false}
    />
  )
}

/** The same run opened on a view of its own, as a saved canvas is. */
function Opened() {
  const canvas = useCanvasController({
    kits: [runKit],
    defaultNodes: steps,
    defaultEdges: lines,
  })
  React.useEffect(() => {
    window.canvas = canvas.api
  }, [canvas.api])
  return (
    <Canvas
      controller={canvas}
      label="A long run, where it was left"
      defaultViewport={{ x: -2600, y: -1400, zoom: 1 }}
      minZoom={0.05}
      style={{ width: 1280, height: 900 }}
      minimap={false}
    />
  )
}

const shapes: CanvasNodeRecord[] = Array.from({ length: 24 }, (_, index) => ({
  id: `s${index}`,
  type: "rectangle",
  position: { x: (index % 6) * 200, y: Math.floor(index / 6) * 140 },
  data: { text: `Step ${index + 1}` },
}))

const joins: CanvasEdgeRecord[] = shapes.slice(1).map((shape, index) => ({
  id: `j${index}`,
  source: `s${index}`,
  target: shape.id,
  type: "orthogonal",
}))

/** A toolbar and an inspector beside the canvas, not on it. */
function Beside() {
  const canvas = useCanvasController({
    kits: [diagramKit],
    defaultNodes: shapes,
    defaultEdges: joins,
  })
  React.useEffect(() => {
    window.canvas = canvas.api
  }, [canvas.api])
  return (
    <div style={{ display: "flex" }}>
      <Canvas
        controller={canvas}
        label="A process"
        style={{ width: 960, height: 700 }}
      >
        {null}
      </Canvas>
      <div style={{ width: 300 }}>
        <Counted>
          <CanvasToolbar controller={canvas} items={["select", "shape"]} />
        </Counted>
        <Counted>
          <CanvasInspector controller={canvas} variant="panel" />
        </Counted>
      </div>
    </div>
  )
}

declare global {
  interface Window {
    canvas: ReturnType<typeof useCanvasController>["api"]
  }
}

mountFixture({ run: Run, opened: Opened, beside: Beside })

const SIZE = { width: 200, height: 60 }

/**
 * Drags one of 1,000 nodes with eight lines on it, and times what each frame
 * spends on finding those lines a way round the others.
 */
window.__perf.route = (frames: number) => {
  // No clock: past its budget a drag draws simpler lines, which would hide
  // what the search costs.
  const index = createRouteIndex({ now: () => 0, schedule: () => {} })
  const boxes = new Map(
    steps.map(({ id }, at) => [id, { ...getPlace(at), ...SIZE }] as const)
  )
  const held = `n${12 * COLUMNS + 20}`
  const ends = [-83, -42, -38, -2, 3, 39, 81, 122].map(
    (step) => `n${12 * COLUMNS + 20 + step}`
  )
  const getEnd = (id: string, side: "left" | "right") => {
    const box = boxes.get(id) ?? { x: 0, y: 0, ...SIZE }
    return {
      id,
      anchor: {
        box,
        handle: {
          x: side === "left" ? box.x : box.x + box.width,
          y: box.y + box.height / 2,
          side,
        },
      },
    }
  }
  const draw = () => {
    for (const end of ends)
      index.draw(`${held}-${end}`, getEnd(held, "right"), getEnd(end, "left"), {
        type: "orthogonal",
      })
  }
  index.update(boxes)
  draw()
  const times: number[] = []
  const start = getPlace(12 * COLUMNS + 20)
  for (let frame = 0; frame < frames; frame++) {
    boxes.set(held, {
      x: start.x + frame * 6,
      y: start.y + frame * 3,
      ...SIZE,
    })
    const began = performance.now()
    index.update(new Map(boxes), new Set([held]))
    draw()
    times.push(performance.now() - began)
  }
  times.sort((a, b) => a - b)
  return {
    p50: times[Math.floor(times.length * 0.5)],
    p95: times[Math.floor(times.length * 0.95)],
  }
}
