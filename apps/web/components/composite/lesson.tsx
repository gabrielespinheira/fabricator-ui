import { readFile } from "node:fs/promises"
import path from "node:path"

import { getLessonName, type CompositeId } from "@/lib/composite"

import { Playground } from "./playground"

export async function readLesson(id: CompositeId, example = false) {
  return readFile(
    path.join(
      process.cwd(),
      "examples/base",
      getLessonName(id, example) + ".tsx"
    ),
    "utf8"
  )
}

export async function CompositeLesson({
  id,
  example = false,
}: {
  id: CompositeId
  example?: boolean
}) {
  const source = await readLesson(id, example)
  if (!example) return <Playground defaultCodeOpen id={id} source={source} />

  const { getDemoComponent } = await import("@/lib/registry")
  const Example = getDemoComponent(getLessonName(id, true), "base")
  if (!Example) throw new RangeError("Missing Composite example for " + id)
  return (
    <Playground defaultCodeOpen id={id} source={source} example={<Example />} />
  )
}
