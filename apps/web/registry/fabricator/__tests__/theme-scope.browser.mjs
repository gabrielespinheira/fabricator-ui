// Run with Bun: bun registry/fabricator/__tests__/theme-scope.browser.mjs
//
// A part of the page with a theme of its own keeps it in every popup it opens,
// and a popup opens where it can be seen: inside the element filling the
// screen, in the other window, over the dialog it came from.
// A scene's name runs it alone. CAPTURE_DIR=<folder> also saves pictures.
import assert from "node:assert/strict"
import path from "node:path"

import { openFixtures, runAxe } from "./fixture-page.mjs"

const only = process.argv[2]
const isAsked = (scene) => !only || only === scene
const fixtures = await openFixtures("theme-scope", { stylesheet: true })
const captureDir = process.env.CAPTURE_DIR
const capture = (name) =>
  captureDir && fixtures.screenshot(path.join(captureDir, `${name}.png`))
const button = (name) => `xpath/.//button[normalize-space()="${name}"]`

/** How an element is drawn, and whether a pointer at its middle reaches it. */
function readDrawn(element) {
  const style = getComputedStyle(element)
  const box = element.getBoundingClientRect()
  const at = element.ownerDocument.elementFromPoint(
    box.x + box.width / 2,
    box.y + box.height / 2
  )
  return {
    background: style.backgroundColor,
    color: style.color,
    corner: style.borderTopLeftRadius,
    surface: style.getPropertyValue("--popover"),
    primary: style.getPropertyValue("--primary-hue"),
    density: style.getPropertyValue("--density-36"),
    isReachable: at !== null && element.contains(at),
    isHidden: element.closest("[aria-hidden=true], [inert]") !== null,
  }
}

const read = async (page, selector) => {
  const element = await page
    .waitForSelector(selector, { visible: true, timeout: 3000 })
    .catch(() => assert.fail(`${selector} never showed`))
  await page.settle?.()
  return element.evaluate(readDrawn)
}

/** Presses a control once nothing is over it: a popup covers the page until it has gone. */
async function press(page, selector) {
  const element = await page.waitForSelector(selector, { visible: true })
  await element.evaluate(async (node) => {
    const isCovered = () => {
      const box = node.getBoundingClientRect()
      const at = node.ownerDocument.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2
      )
      return at && !node.contains(at) ? at : null
    }
    node.scrollIntoView({ block: "nearest" })
    const until = performance.now() + 3000
    while (isCovered()) {
      if (performance.now() > until)
        throw new Error(
          `${node.textContent} is under ${isCovered().outerHTML.slice(0, 200)}`
        )
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  })
  await element.click()
}

/** Opens one overlay, reads it and closes it again. */
async function openAndRead(page, trigger, popup) {
  await press(page, trigger)
  const drawn = await read(page, popup)
  await page.keyboard.press("Escape")
  await page.waitForSelector(popup, { hidden: true })
  return drawn
}

const SELECT = '[data-slot="select-content"][data-open]'
const MENU = '[data-slot="dropdown-menu-content"][data-open]'
const DIALOG = '[data-slot="dialog-content"][data-open]'

async function readPopups(page, name) {
  return {
    select: await openAndRead(page, `[aria-label="${name} plan"]`, SELECT),
    menu: await openAndRead(page, button(`${name} menu`), MENU),
    dialog: await openAndRead(page, button(`${name} dialog`), DIALOG),
    button: await read(page, button(`${name} save`)),
  }
}

const lightness = (color) => Number(/[\d.]+/.exec(color)?.[0])

for (const dark of isAsked("scopes") ? [false, true] : []) {
  const page = await fixtures.open("scopes", { dark, height: 1000 })
  const pageMode = dark ? "dark page" : "light page"
  const shown = {}
  for (const name of ["page", "dark", "light", "brand", "nested", "whole"])
    shown[name] = await readPopups(page, name)
  await capture(`scopes-${dark ? "dark" : "light"}`)

  const isDark = (drawn) => lightness(drawn.color) > 0.6
  const expectDark = {
    page: dark,
    dark: true,
    light: false,
    brand: dark,
    nested: true,
    whole: dark,
  }
  for (const [name, parts] of Object.entries(shown)) {
    for (const part of ["select", "menu", "dialog"]) {
      assert.equal(
        isDark(parts[part]),
        expectDark[name],
        `${pageMode}: the ${part} of ${name} is ${expectDark[name] ? "dark" : "light"}`
      )
      assert.ok(
        parts[part].isReachable,
        `${pageMode}: ${name} ${part} is on top`
      )
      assert.ok(
        !parts[part].isHidden,
        `${pageMode}: ${name} ${part} is not hidden`
      )
    }
  }
  // The brand reaches the button, the popups, and a darker part inside it.
  const { page: base, brand, nested, whole } = shown
  assert.notEqual(brand.button.background, base.button.background)
  assert.equal(nested.button.background, brand.button.background)
  assert.equal(brand.dialog.primary, brand.button.primary)
  assert.equal(nested.dialog.primary, brand.button.primary)
  assert.notEqual(brand.dialog.corner, base.dialog.corner)
  assert.equal(nested.dialog.corner, brand.dialog.corner)
  // A whole theme takes nothing from the page's.
  assert.equal(whole.dialog.primary, "0")
  assert.notEqual(whole.dialog.density, base.dialog.density)
  // A scope that changes no colour declares none.
  assert.equal(
    await page.$eval('[data-panel="shape"]', (panel) =>
      panel.parentElement.hasAttribute("data-theme-scope")
    ),
    false
  )
  assert.deepEqual(await runAxe(page), [])
  console.log(`✓ nested themes reach their popups (${pageMode})`)
}

if (isAsked("fullscreen")) {
  const page = await fixtures.open("fullscreen")
  // Used before, so its list is mounted already.
  await openAndRead(page, '[aria-label="full plan"]', SELECT)
  await press(page, button("Present"))
  await page.waitForFunction(() => document.fullscreenElement !== null)
  await page.settle()
  for (const name of ["full", "inside"]) {
    const { button: _, ...popups } = await readPopups(page, name)
    for (const [part, drawn] of Object.entries(popups))
      assert.ok(drawn.isReachable, `the ${part} of ${name} shows in fullscreen`)
  }
  // A list inside a dialog.
  await press(page, button("full dialog"))
  await page.waitForSelector(DIALOG, { visible: true })
  const inner = await openAndRead(
    page,
    '[aria-label="full dialog plan"]',
    SELECT
  )
  assert.ok(inner.isReachable, "a list in a fullscreen dialog shows")
  await page.keyboard.press("Escape")
  await page.waitForSelector(DIALOG, { hidden: true })
  await press(page, button("Notify"))
  await page.waitForSelector('[data-slot="toast"]', { visible: true })
  assert.ok(
    await page.$eval('[data-slot="toast"]', (toast) =>
      document.fullscreenElement.contains(toast)
    ),
    "a toast shows in fullscreen"
  )
  await capture("fullscreen")
  await page.evaluate(() => document.exitFullscreen())
  await page.waitForFunction(() => document.fullscreenElement === null)
  const { select } = await readPopups(page, "full")
  assert.ok(select.isReachable, "and the page's popups go back to the page")
  console.log("✓ popups, nested ones and toasts show in fullscreen")
}

if (isAsked("popout")) {
  const page = await fixtures.open("popout")
  const opened = new Promise((resolve) => page.once("popup", resolve))
  await press(page, button("Open window"))
  const other = await opened
  const { button: save, ...popups } = await readPopups(other, "away")
  for (const [part, drawn] of Object.entries(popups)) {
    assert.ok(drawn.isReachable, `the ${part} opens in the other window`)
    assert.equal(drawn.primary, save.primary)
  }
  assert.notEqual(save.primary, "0", "the other window has the page's brand")
  if (captureDir)
    await other.screenshot({ path: path.join(captureDir, "popout.png") })
  assert.equal(
    await page.evaluate(
      (selector) => document.querySelectorAll(selector).length,
      MENU
    ),
    0
  )
  await other.close()
  console.log("✓ a second window has the theme, and its popups open in it")
}

if (isAsked("dialog")) {
  const page = await fixtures.open("dialog")
  await press(page, button("Preview"))
  await page.waitForSelector(DIALOG, { visible: true })
  await page.settle()
  await press(page, '[aria-label="dialog scope plan"]')
  const drawn = await read(page, SELECT)
  assert.ok(drawn.isReachable, "the list is over the dialog")
  assert.ok(!drawn.isHidden, "and screen readers reach it")
  assert.ok(lightness(drawn.color) > 0.6, "and it is dark")
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Enter")
  await page.waitForFunction(
    () =>
      document.querySelector('[aria-label="dialog scope plan"]').textContent ===
      "Business"
  )
  assert.ok(await page.$(DIALOG), "choosing leaves the dialog open")
  console.log("✓ a scope in a dialog opens its popups over the dialog")
}

if (isAsked("self")) {
  const page = await fixtures.open("self")
  await press(page, button("self dialog"))
  await page.waitForSelector(DIALOG, { visible: true })
  await page.settle()
  const isInside = await page.$eval(DIALOG, (dialog) => {
    const frame = document
      .querySelector('[data-slot="fabricator-scope"]')
      .getBoundingClientRect()
    const box = dialog.getBoundingClientRect()
    return box.left >= frame.left && box.right <= frame.right
  })
  await capture("self")
  assert.ok(isInside, "the dialog stays in its panel")
  console.log("✓ container=self keeps popups in the panel")
}

if (isAsked("start")) {
  const page = await fixtures.open("start")
  const first = await read(page, DIALOG)
  assert.ok(first.isReachable)
  assert.equal(
    await page.$eval(DIALOG, (dialog) =>
      dialog.closest("[data-radius]").getAttribute("data-radius")
    ),
    "large",
    "a dialog open from the first render has the scope's theme"
  )
  await page.keyboard.press("Escape")
  await page.waitForSelector(DIALOG, { hidden: true })
  await press(page, button("Restyle"))
  await page.waitForSelector('[data-theme-name="xlarge"]')
  const styled = await openAndRead(page, button("Welcome"), DIALOG)
  assert.notEqual(styled.primary, first.primary, "setTheme reaches the popups")
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.radius),
    "small",
    "and leaves the page's theme"
  )
  await press(page, button("Unmount"))
  await page.waitForFunction(
    () => !document.querySelector('[data-slot="fabricator-scope-popups"]')
  )
  console.log("✓ open from the start, changed from inside, and cleaned up")
}

await fixtures.close()
