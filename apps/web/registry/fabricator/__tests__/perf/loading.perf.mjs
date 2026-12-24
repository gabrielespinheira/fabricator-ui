// A loading state never changes a component's size: the next press lands where
// it was aimed. Each component is measured in every state a wait takes it
// through, in its own room and in a phone's, and neither it, what stands around it nor the parts its case names
// may move. The first of those states is the server's drawing, before the page
// runs. Nor may what frames a page turn a section the server already sent back
// into its loading state.

export const stylesheet = true

// Sizes at rest, not on the way there.
export const css =
  "*, *::before, *::after { transition: none !important; animation: none !important; }"

// Below half a pixel nothing is drawn anywhere else.
const TOLERANCE = 0.5

/** The furthest any part gets from where the first state has it. */
function compare(seen) {
  const states = Object.entries(seen)
  const [start, first] = states[0]
  const result = { moved: 0 }
  for (const [state, { boxes, isMissingParts }] of states) {
    // The server can't draw what is measured first, such as a chart's marks.
    if (isMissingParts && state !== DRAWN) result.missing = state
    for (const [part, box] of Object.entries(boxes)) {
      const before = first.boxes[part]
      // A stand-in may have fewer rows than what arrives.
      if (!before) continue
      const moved = Math.max(
        ...Object.entries(box).map(([side, value]) =>
          Math.abs(value - before[side])
        )
      )
      if (moved <= result.moved) continue
      result.moved = Math.round(moved * 100) / 100
      result.where = `${part}, from "${start}" to "${state}"`
    }
  }
  return result
}

const DRAWN = "the server's drawing"

export async function run({ page, results }) {
  const { names, drawings, narrow } = await page.evaluate(() => {
    const { names, drawings, isWide } = window.__perf
    return { names, drawings, narrow: drawings.filter(isWide) }
  })
  const measure = async (how, name, isNarrow) =>
    compare(
      await page.evaluate(
        (how, name, isNarrow) => window.__perf[how](name, isNarrow),
        how,
        name,
        isNarrow
      )
    )
  for (const name of names) {
    results[name] = await measure("read", name, false)
    if (narrow.includes(name))
      results[`${name}, on a phone`] = await measure("read", name, true)
  }
  for (const name of drawings) {
    results[`${name}, drawn by the server`] = await measure("draw", name, false)
    if (narrow.includes(name))
      results[`${name}, drawn by the server for a phone`] = await measure(
        "draw",
        name,
        true
      )
  }
  for (const name of await page.evaluate(() => window.__perf.frames)) {
    const isKept = await page.evaluate(
      (name) => window.__perf.streamsInto(name),
      name
    )
    results[`${name}, streamed into`] = { dropped: isKept ? 0 : 1 }
  }
}

// A provider that changes on purpose, to know a dropped section is seen.
const CONTROL = "A restless provider, streamed into"

export function check(results) {
  return Object.entries(results).flatMap(
    ([name, { moved, where, missing, dropped }]) => [
      ...(moved > TOLERANCE ? [`${name} moved ${moved}px: ${where}`] : []),
      ...(missing ? [`${name} has none of its parts in "${missing}"`] : []),
      ...(name === CONTROL
        ? dropped
          ? []
          : ["The check no longer sees a section fall back"]
        : dropped
          ? [`${name}: the section went back to its fallback`]
          : []),
    ]
  )
}
