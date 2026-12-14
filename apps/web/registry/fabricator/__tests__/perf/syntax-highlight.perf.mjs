import assert from "node:assert/strict"

export const stylesheet = true

export async function run({ page, measure }) {
  await measure("mount 5,000 lines", async () => {
    await page.evaluate(() => window.__perf.show("code"))
    await page.waitForSelector('[data-slot="syntax-highlight-line-number"]')
  })
  await measure("scroll to last line", async () => {
    await page.$eval("pre", (viewer) => {
      viewer.scrollTop = viewer.scrollHeight
    })
    await page.waitForFunction(
      () =>
        document
          .querySelectorAll('[data-slot="syntax-highlight-line-number"]')
          .item(
            document.querySelectorAll(
              '[data-slot="syntax-highlight-line-number"]'
            ).length - 1
          )?.textContent === "5000"
    )
  })
  assert.equal(await page.$eval("pre", (viewer) => viewer.scrollTop > 0), true)
  await page.evaluate(async () => {
    await window.__perf.show(null)
    window.__perf.prepareTokens()
  })
  await measure("mount 5,000 pretokenized lines", async () => {
    await page.evaluate(() => window.__perf.show("prepared"))
    await page.waitForFunction(() =>
      document.querySelector("pre")?.textContent.includes("entry0")
    )
  })
}

export function check(results) {
  return Object.entries(results).flatMap(([name, result]) =>
    result.nodes > 1000
      ? [`${name} mounted ${result.nodes} elements in a 16-line viewport`]
      : []
  )
}
