// Input's checkbox, radio and switch types behave as native form inputs:
// labels toggle them, the keyboard moves between radios of one name, required
// blocks the submit, the form sends name=value and reset restores defaults.
// Run against the dev server: node registry/fabricator/__tests__/input-toggles.browser.mjs
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
assert.ok(executablePath, "Set CHROME_PATH to an installed Chromium browser")
const origin = process.env.CAPTURE_URL ?? "http://localhost:4000"
const browser = await puppeteer.launch({ executablePath, headless: true })

const isChecked = (page, selector) =>
  page.$eval(selector, (input) => input.checked)
const output = (page) =>
  page.$eval("[data-testid=input-toggles-output]", (node) => node.textContent)

try {
  const page = await browser.newPage()
  await page.goto(`${origin}/examples/base-fabricator/input-toggles`, {
    waitUntil: "networkidle2",
  })

  // Starts from defaultChecked.
  assert.equal(await isChecked(page, "#input-toggles-alerts"), false)
  assert.equal(await isChecked(page, "#input-toggles-digest"), true)
  assert.equal(await isChecked(page, "#input-toggles-plan-pro"), true)
  assert.equal(
    await page.$eval("#input-toggles-alerts", (input) =>
      input.getAttribute("role")
    ),
    "switch"
  )
  console.log("✓ starts from defaultChecked, the switch has its role")

  // The label toggles its control.
  await page.click('label[for="input-toggles-alerts"]')
  assert.equal(await isChecked(page, "#input-toggles-alerts"), true)
  console.log("✓ a label toggles its switch")

  // Arrow keys move between radios that share a name.
  await page.focus("#input-toggles-plan-pro")
  await page.keyboard.press("ArrowDown")
  assert.equal(await isChecked(page, "#input-toggles-plan-team"), true)
  assert.equal(await isChecked(page, "#input-toggles-plan-pro"), false)
  console.log("✓ arrow keys check the next radio of the name")

  // Required blocks the submit and marks the box invalid.
  await page.click("button[type=submit]")
  assert.equal(await output(page), "")
  assert.equal(
    await page.$eval("#input-toggles-terms", (input) =>
      input.matches(":invalid")
    ),
    true
  )
  console.log("✓ a required checkbox blocks the submit")

  // Space toggles the focused checkbox; the form sends name=value.
  await page.focus("#input-toggles-terms")
  await page.keyboard.press("Space")
  assert.equal(await isChecked(page, "#input-toggles-terms"), true)
  await page.click("button[type=submit]")
  assert.equal(
    await output(page),
    "Sent: alerts=on, digest=on, plan=team, terms=on"
  )
  console.log("✓ the form submits name=value for each checked control")

  // Reset restores every default.
  await page.click("button[type=reset]")
  assert.equal(await isChecked(page, "#input-toggles-alerts"), false)
  assert.equal(await isChecked(page, "#input-toggles-plan-pro"), true)
  assert.equal(await isChecked(page, "#input-toggles-terms"), false)
  console.log("✓ reset restores the defaults")

  // The switch knob travels when it is on.
  const knob = () =>
    page.$eval(
      "#input-toggles-alerts",
      (input) => getComputedStyle(input, "::before").translate
    )
  const offKnob = await knob()
  await page.click("#input-toggles-alerts")
  await page.waitForFunction(
    (off) =>
      getComputedStyle(
        document.querySelector("#input-toggles-alerts"),
        "::before"
      ).translate !== off,
    {},
    offKnob
  )
  console.log("✓ the switch knob travels when on")

  // Indeterminate follows the prop; onCheckedChange reports the new state.
  await page.goto(`${origin}/examples/base-fabricator/input-toggle-states`, {
    waitUntil: "networkidle2",
  })
  const all = "#input-state-all"
  assert.equal(await page.$eval(all, (input) => input.indeterminate), true)
  await page.click(all)
  assert.equal(await page.$eval(all, (input) => input.indeterminate), false)
  assert.equal(await isChecked(page, all), true)
  assert.equal(await isChecked(page, "#input-state-file-1"), true)
  await page.click("#input-state-file-0")
  assert.equal(await page.$eval(all, (input) => input.indeterminate), true)
  console.log("✓ indeterminate follows the prop and onCheckedChange")
} finally {
  await browser.close()
}
