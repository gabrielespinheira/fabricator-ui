import assert from "node:assert/strict"

export async function run({ page, measure }) {
  await page.evaluate(() => window.__perf.show("table"))
  await page.waitForSelector("button")
  await page.keyboard.press("Tab")
  await measure("sort 10,000 rows by 1,000 owners", async () => {
    await page.keyboard.press("Enter")
    await page.waitForFunction(
      () => document.querySelector("button")?.textContent === "999 / 0"
    )
  })
  await measure("render 1,000 timestamps", async () => {
    await page.evaluate(() => window.__perf.show("times"))
    await page.waitForFunction(
      () => document.querySelectorAll("time").length === 1000
    )
  })
  const matches = await page.evaluate(() => {
    const day = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    })
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hourCycle: "h23",
    })
    return Array.from(document.querySelectorAll("time")).every((element, i) => {
      const instant = Date.UTC(2026, 0, 1, 0, 17 * i)
      return (
        element.textContent ===
        day.format(instant) + ", " + time.format(instant)
      )
    })
  })
  assert.ok(matches, "Every timestamp must match the browser's local clock")
}
