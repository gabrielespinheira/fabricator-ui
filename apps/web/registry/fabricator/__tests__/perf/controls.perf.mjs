// What a control costs to mount, a hundred at a time: elements, commits and
// style passes. Milliseconds are printed for comparing revisions.

export const stylesheet = true

const SCENES = [
  "raw button",
  "base button",
  "Button",
  "Badge",
  "Label",
  "Skeleton",
  "Card",
  "base checkbox",
  "Checkbox",
  "base switch",
  "Switch",
  "base input",
  "Input",
  "Toggle",
  "Avatar",
  "Progress",
  "Slider",
  "base tabs",
  "Tabs",
  "base tooltip",
  "Tooltip",
  "base menu",
  "DropdownMenu",
  "base select",
  "Select",
  "base accordion",
  "Accordion",
  "ScrollArea",
]

export async function run({ page, measure }) {
  // The first scene pays for warming the compiler and the style engine.
  await page.evaluate(() => window.__perf.show("warm"))
  for (const scene of SCENES) {
    await page.evaluate(() => window.__perf.show(null))
    await measure(scene, () =>
      page.evaluate((name) => window.__perf.show(name), scene)
    )
  }
}

// Per control: the elements it may mount.
const MAX_ELEMENTS = { ScrollArea: 2, Tabs: 8, Accordion: 9 }
// A size container is styled once its own layout is known, so each of these
// is a pass of its own, as are Base UI's find-in-page panels.
const CONTAINERS = new Set([
  "Skeleton",
  "Card",
  "Progress",
  "base accordion",
  "Accordion",
  "ScrollArea",
])

export function check(results) {
  const failures = []
  for (const [name, max] of Object.entries(MAX_ELEMENTS)) {
    const elements = Math.floor(results[name].nodesAdded / 100)
    if (elements > max)
      failures.push(`${name} mounts ${elements} elements, at most ${max}`)
  }
  for (const [name, result] of Object.entries(results)) {
    if (result.commits > 3)
      failures.push(`${name} took ${result.commits} commits to mount`)
    // One pass for each of the 100 controls is what this catches. A slow
    // machine spreads a mount over more frames, each with a pass of its own.
    const passes = CONTAINERS.has(name) ? 150 : 50
    if (result.styleRecalcs > passes)
      failures.push(`${name} forced ${result.styleRecalcs} style passes`)
  }
  return failures
}
