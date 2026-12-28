// Spinner: a spinner mounts the look's pattern alone. It used to mount all 22
// and hide 21, about 480 elements for each loading row.

// The page's look is flip (index 10); one region sets ring (6) for itself, the
// way `getSpinnerVariables` writes a look.
const look = (index, name) =>
  `--spinner-variant: ${index}; --spinner-orbit: none; --spinner-orbit-animation: none; --spinner-${name}: inline; --spinner-${name}-animation: fabricator-spinner-${name};`

export const css = `
  :root { ${look(10, "flip")} }
  :root[data-themed] { ${look(4, "pulse")} --spinner-flip: none; --spinner-flip-animation: none; }
  [data-look-region] { ${look(6, "ring")} --spinner-flip: none; --spinner-flip-animation: none; }
`

const COUNT = 200
// flip draws 4 dots, each in a group: 1 svg + 1 pattern group + 8.
const FLIP_NODES = 10

const shown = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-slot=spinner]")].map((spinner) =>
      [...spinner.querySelectorAll("[data-slot=spinner-pattern]")]
        .filter((pattern) => getComputedStyle(pattern).display !== "none")
        .map((pattern) => pattern.getAttribute("data-variant"))
    )
  )

export async function run({ page, measure, results }) {
  await measure("mount 200 with the look's pattern", () =>
    page.evaluate(() => window.__perf.show("defaults"))
  )
  results["mount 200 with the look's pattern"].shown = await shown(page)
  await measure("the look changes", () =>
    page.evaluate(() => {
      const style = document.documentElement.style
      style.setProperty("--spinner-variant", "3")
      style.setProperty("--spinner-flip", "none")
      style.setProperty("--spinner-flip-animation", "none")
      style.setProperty("--spinner-wave", "inline")
      style.setProperty("--spinner-wave-animation", "fabricator-spinner-wave")
    })
  )
  results["the look changes"].shown = await shown(page)
  await measure("unmount", () => page.evaluate(() => window.__perf.show(null)))
  // The root's own styles above would win over the theme's.
  await page.evaluate(() => document.documentElement.removeAttribute("style"))
  await measure("a root that writes its theme on mount", () =>
    page.evaluate(() => window.__perf.show("themed"))
  )
  results["a root that writes its theme on mount"].shown = await shown(page)
  await page.evaluate(() => window.__perf.show(null))
  await measure("mount 200 with a named pattern", () =>
    page.evaluate(() => window.__perf.show("named"))
  )
  await measure("a region with its own look", () =>
    page.evaluate(() => window.__perf.show("region"))
  )
  results["a region with its own look"].shown = await shown(page)
}

const isAll = (lists, variant) =>
  lists.length > 0 &&
  lists.every((list) => list.length === 1 && list[0] === variant)

export function check(results) {
  const failures = []
  const mount = results["mount 200 with the look's pattern"]
  // Plus the wrapper and the one shared <style>.
  const budget = COUNT * FLIP_NODES + 2
  if (mount.nodesAdded > budget)
    failures.push(
      `200 default spinners added ${mount.nodesAdded} elements; one pattern each is ${budget}`
    )
  if (mount.commits > 1)
    failures.push(`mounting took ${mount.commits} commits, not 1`)
  if (results["the look changes"].commits > 1)
    failures.push(
      `a look change took ${results["the look changes"].commits} commits, not 1`
    )
  if (!isAll(mount.shown, "flip"))
    failures.push("a default spinner doesn't show the page's look (flip)")
  if (!isAll(results["the look changes"].shown, "wave"))
    failures.push("spinners didn't follow a look change on <html> (wave)")
  if (!isAll(results["a root that writes its theme on mount"].shown, "pulse"))
    failures.push("a spinner missed the theme its root wrote on mount")
  if (!isAll(results["a region with its own look"].shown, "ring"))
    failures.push("a spinner in a region with its own look doesn't show it")
  return failures
}
