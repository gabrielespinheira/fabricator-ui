import {
  createSampleSketches,
  FAILING_ID,
  VISITORS,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-data"
import {
  type Sketch,
  type SketchAccess,
  type SketchSummary,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { createSampleRoom } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-room"
import { type CanvasLivePort } from "@/registry/bases/__base__/lib/canvas-live-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/sketch-data, and keeps what's drawn until the page closes. Point these
// functions at yours, and the loading and failed states follow.

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

const stored = new Map(
  createSampleSketches().map((sketch) => [sketch.id, sketch])
)
/** One sketch fails the first time it's opened, to show what that looks like. */
const failing = new Set([FAILING_ID])

/** Every sketch the person can open, by name. */
export async function listSketches(): Promise<SketchSummary[]> {
  await wait(300)
  return [...stored.values()].map(({ id, name }) => ({ id, name }))
}

/** What's drawn on one of them. */
export async function loadSketch(id: string): Promise<Sketch> {
  await wait(500)
  const sketch = stored.get(id)
  if (!sketch || failing.delete(id)) throw new Error("The sketch didn't load.")
  return sketch
}

/** Keeps a new sketch, or all of one that changed. */
export async function saveSketch(sketch: Sketch): Promise<void> {
  await wait(250)
  stored.set(sketch.id, sketch)
}

export async function deleteSketch(id: string): Promise<void> {
  await wait(250)
  stored.delete(id)
}

/** Who a link lets in. */
export async function setAccess(
  _id: string,
  _access: SketchAccess
): Promise<void> {
  await wait(250)
}

export function getShareLink(id: string) {
  return `https://sketch.acme.com/${id}`
}

/** Carries what others do on a sketch here, and what you do to them. */
export function joinSketch(id: string): CanvasLivePort {
  return createSampleRoom(VISITORS[id])
}
