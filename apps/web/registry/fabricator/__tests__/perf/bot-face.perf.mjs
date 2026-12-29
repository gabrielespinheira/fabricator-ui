// BotFace: thirty agents acting at once. The frames are drawn outside React,
// so acting costs no render, and a face nobody sees costs nothing.
export const stylesheet = true

const COUNT = 30
// The root, the mark, the body, the shape and the eyes, with their paths.
const FACE_NODES = 13

const second = () => new Promise((resolve) => setTimeout(resolve, 1000))

export async function run({ page, measure, settle, results }) {
  const show = (name) =>
    page.evaluate((scene) => window.__perf.show(scene), name)
  const draw = () =>
    page.evaluate(
      () => document.querySelector('[data-slot="bot-face"]').innerHTML
    )

  await measure("mount 30", () => show("roster"))
  const before = await draw()
  await measure("act for a second", second)
  results["act for a second"].isActing = (await draw()) !== before
  await show(null)

  await show("below")
  await settle()
  await measure("below the page for a second", second)
  await show(null)

  await show("still")
  await settle()
  await measure("still for a second", second)
  await show(null)

  // `frameRate={20}`: faces with one rate draw on the same frames.
  for (const scene of ["slow", "three slow"]) {
    await show(scene)
    await settle()
    await measure(`${scene} for a second`, second)
    await show(null)
  }
}

export function check(results) {
  const failures = []
  const mount = results["mount 30"]
  // Plus the roster around them.
  const budget = COUNT * FACE_NODES + 1
  if (mount.nodesAdded > budget)
    failures.push(`30 faces added ${mount.nodesAdded} elements, not ${budget}`)
  const acting = results["act for a second"]
  if (!acting.isActing) failures.push("the faces don't act")
  if (acting.commits > 0)
    failures.push(`acting rendered React ${acting.commits} times`)
  for (const name of ["below the page for a second", "still for a second"])
    if (results[name].styleRecalcs > 2 || results[name].layouts > 2)
      failures.push(
        `${name}: ${results[name].styleRecalcs} style recalcs and ${results[name].layouts} layouts, not 0`
      )
  // Twenty, and the two at the edges of the second.
  for (const name of ["slow for a second", "three slow for a second"]) {
    const { styleRecalcs } = results[name]
    if (styleRecalcs === 0 || styleRecalcs > 22)
      failures.push(`${name}: ${styleRecalcs} style recalcs, not about 20`)
  }
  return failures
}
