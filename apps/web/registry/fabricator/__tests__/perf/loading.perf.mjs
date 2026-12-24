// A loading state never changes a component's size: the next press lands where
// it was aimed. Each component is measured in every state a wait takes it
// through, and neither it, what stands around it nor the parts its case names
// may move. Nor may what frames a page turn a section the server already sent
// back into its loading state.

export const stylesheet = true

// Sizes at rest, not on the way there.
export const css =
  "*, *::before, *::after { transition: none !important; animation: none !important; }"

// Below half a pixel nothing is drawn anywhere else.
const TOLERANCE = 0.5

export async function run({ page, results }) {
  for (const name of await page.evaluate(() => window.__perf.names)) {
    const seen = await page.evaluate((name) => window.__perf.read(name), name)
    const states = Object.entries(seen)
    const [start, first] = states[0]
    const result = { moved: 0 }
    for (const [state, { boxes, isMissingParts }] of states) {
      if (isMissingParts) result.missing = state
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
    results[name] = result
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
