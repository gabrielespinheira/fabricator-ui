// App Shell: the window resizes one pixel at a time. The shell's parts care
// about the breakpoints it crosses, not about every width on the way.

export const css = `
  #root { width: 1200px }
  [data-slot=app-shell] { display: flex; flex-direction: column; height: 800px; overflow: hidden }
  [data-slot=sidebar-wrapper] { display: flex; flex: 1; min-height: 0; --sidebar-width: 16rem }
  [data-slot=sidebar-gap] { width: var(--sidebar-width); flex: none }
  [data-slot=sidebar-container] { position: absolute; inset-block: 0; left: 0; width: var(--sidebar-width) }
`

// What the shell's parts show for a width: sizes, placements, open states
// and the widths a handle allows.
function readShell(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-slot^=app-shell], [role=separator]")]
      .map((node) =>
        [
          "data-size",
          "data-placement",
          "data-state",
          "data-open",
          "inert",
          "aria-valuemax",
          "aria-valuenow",
        ]
          .filter((name) => node.hasAttribute(name))
          .map((name) => `${name}=${node.getAttribute(name)}`)
          .join(",")
      )
      .filter(Boolean)
      .join(" ")
  )
}

export async function run({ page, measure, settle, results }) {
  await measure("mount the workbench", async () => {
    await page.evaluate(() => window.__perf.show("shell"))
    await page.waitForSelector("[data-slot=app-shell]")
  })
  await settle()
  await measure("resize 60 pixels inside one breakpoint", async () => {
    for (let step = 1; step <= 60; step += 1) {
      await page.evaluate((width) => {
        document.getElementById("root").style.width = `${width}px`
      }, 1200 + step)
      await settle()
    }
  })
  const states = []
  await measure("shrink to a phone and back", async () => {
    const widths = []
    for (let width = 1260; width >= 360; width -= 30) widths.push(width)
    for (let width = 360; width <= 1260; width += 90) widths.push(width)
    for (const width of widths) {
      await page.evaluate((next) => {
        document.getElementById("root").style.width = `${next}px`
      }, width)
      await settle()
      await settle()
      states.push(`${width}: ${await readShell(page)}`)
    }
  })
  results["shrink to a phone and back"].states = states.join("\n")
}

export function check(results, before) {
  const failures = []
  if (!before) return failures
  const resize = "resize 60 pixels inside one breakpoint"
  // Counts can't see this one: the shell commits per pixel either way, and
  // what changed is how much of it renders.
  if (results[resize].renderMs > before[resize].renderMs / 3)
    failures.push(
      `a resize rendered for ${results[resize].renderMs} ms, ${before[resize].renderMs} ms at HEAD`
    )
  const shrink = "shrink to a phone and back"
  if (before[shrink].states !== results[shrink].states)
    failures.push("the shell's sizes and panel placements changed")
  return failures
}
