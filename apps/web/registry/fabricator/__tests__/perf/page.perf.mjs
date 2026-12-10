// A whole page: the workbench shell around every component's demo. One node
// added anywhere should restyle what it touches, not the page: a rule that
// puts `:has()` on an ancestor, or ends in a universal selector, makes every
// insert (a streamed word, a row scrolled in, a toast) restyle everything
// under it.

export const stylesheet = true
export const countsRestyles = true

export const css = `
  #root { height: 1000px }
  [data-slot=app-shell] { height: 1000px }
`

// What a product inserts all day: text, a part of a component, a control.
const INSERTS = {
  "a plain element": (parent) => {
    parent.append(document.createElement("div"))
  },
  "a component part": (parent) => {
    const node = document.createElement("div")
    node.dataset.slot = "message"
    node.dataset.variant = "ghost"
    node.dataset.size = "sm"
    node.dataset.state = "open"
    parent.append(node)
  },
  "a control": (parent) => {
    const node = document.createElement("button")
    node.disabled = true
    node.setAttribute("aria-expanded", "true")
    node.setAttribute("role", "checkbox")
    parent.append(node)
  },
}

export async function run({ page, measure, settle, results }) {
  await measure("mount the page", async () => {
    await page.evaluate(() => window.__perf.show("page"))
    await page.waitForSelector("[data-perf=feed] section:last-child *")
  })
  // Entrances and measuring effects finish before anything is counted.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1500)))
  await measure("sit idle for half a second", () =>
    page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)))
  )
  for (const [name, insert] of Object.entries(INSERTS)) {
    await measure(`insert ${name} in the content, 10 times`, async () => {
      for (let step = 0; step < 10; step += 1) {
        await page.evaluate(
          (source) =>
            new Function(`return (${source})`)()(
              document.querySelector("[data-perf=feed] section:nth-child(3)")
            ),
          insert.toString()
        )
        await settle()
      }
    })
  }
  results["mount the page"].elements = await page.evaluate(
    () => document.querySelectorAll("*").length
  )
}

// One insert may restyle a seventh of the page: what still answers to it is
// every <input> and label (Input Group's and Field's rules end at them) and
// the classes named after `:has()`. A rule with `:has()` on an ancestor that
// ends at a tag, an attribute or `*` goes far past that: before these rules
// were rewritten each insert restyled the whole page, 2,600 elements.
const SHARE = 1 / 7

export function check(results) {
  const failures = []
  const elements = results["mount the page"].elements
  for (const name of Object.keys(INSERTS)) {
    const scenario = `insert ${name} in the content, 10 times`
    const each = results[scenario].restyled / 10
    if (each > elements * SHARE)
      failures.push(
        `inserting ${name} restyles ${Math.round(each)} of the page's ${elements} elements`
      )
  }
  return failures
}
