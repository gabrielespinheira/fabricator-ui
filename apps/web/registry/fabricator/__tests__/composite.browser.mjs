// The website's playgrounds and pages. The parts have their own suite, `composite:test`.
// Run with the site up, from apps/web: node registry/fabricator/__tests__/composite.browser.mjs
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import puppeteer from "puppeteer-core"

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath)
  throw new Error("Set CHROME_PATH to an installed Chromium browser.")

const base = process.env.CAPTURE_URL ?? "http://localhost:4000"
const browser = await puppeteer.launch({ executablePath, headless: true })
const page = await browser.newPage()
const errors = []
page.on("pageerror", (error) => errors.push(error.message))
const playground = "[data-composite-lesson]"
const preview = playground + " [data-composite-preview]"
const example = "[data-composite-recipe] [data-composite-preview]"

async function openLesson(path) {
  await page.goto(base + "/composite/docs/" + path, {
    waitUntil: "networkidle2",
    timeout: 90000,
  })
  await page.waitForSelector(example, { visible: true })
  await page.waitForFunction(
    (selector) => {
      const node = document.querySelector(selector)
      return node && !node.textContent.includes("Loading preview")
    },
    {},
    preview
  )
  assert.equal(
    await page.$$eval(
      'pre[aria-label="Example source"]',
      (blocks) => blocks.length
    ),
    2
  )
}

async function choose(label, option) {
  const selector = playground + ' [aria-label="' + label + '"]'
  await page.focus(selector)
  await page.keyboard.press("Enter")
  await page.waitForSelector(selector + '[aria-expanded="true"]')
  const index = await page.$eval(
    selector,
    (trigger, label) => {
      const popup = document.getElementById(
        trigger.getAttribute("aria-controls")
      )
      const items = Array.from(popup.querySelectorAll('[role="option"]'))
      return items.findIndex((item) => item.innerText.trim() === label)
    },
    option
  )
  assert.ok(index >= 0, "Missing option " + option)
  await page.keyboard.press("Home")
  for (let i = 0; i < index; i++) await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Enter")
  await page.waitForSelector(selector + '[aria-expanded="false"]')
  await waitForText(selector, option)
}

const editor = preview + ' [data-slot="input-group-control"]'
async function checkCaret(editing) {
  const state = await page.$eval(editor, (node) => ({
    focused: node === document.activeElement,
    transparent: getComputedStyle(node).caretColor === "rgba(0, 0, 0, 0)",
  }))
  assert.deepEqual(state, { focused: editing, transparent: !editing })
}

async function getAlignment() {
  const { start, center, offsets } = await page.$eval(editor, (field) => {
    const box = field.getBoundingClientRect()
    const style = getComputedStyle(field)
    const center =
      field.localName === "textarea"
        ? parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2
        : box.height / 2
    const group = field.parentElement
    const frame = group.getBoundingClientRect()
    const offsets = Array.from(group.querySelectorAll("svg"), (icon) => {
      const rect = icon.getBoundingClientRect()
      return rect.y + rect.height / 2 - box.y - center
    })
    return {
      start: box.x - frame.x + parseFloat(style.paddingLeft),
      center,
      offsets,
    }
  })
  assert.equal(offsets.length, 2)
  for (const offset of offsets) assert.ok(Math.abs(offset) < 1)
  return { start, center }
}

async function startDrag(selector, dx, dy) {
  const { x, y } = await getCenter(selector)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 10 })
}
// Drag eases back to rest, so measure after its own transitions finish.
async function settle(selector) {
  await page.$eval(selector, (element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished))
  )
}
async function getCenter(selector) {
  return page.$eval(selector, (element) => {
    const box = element.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
}
async function scrollToExample() {
  await page.$eval(example, (node) =>
    node.scrollIntoView({ block: "center", behavior: "instant" })
  )
}
async function waitForText(selector, text) {
  await page.waitForFunction(
    (target, value) =>
      document.querySelector(target)?.innerText.includes(value),
    {},
    selector,
    text
  )
}

try {
  page.setDefaultTimeout(15000)
  await page.setViewport({ width: 1280, height: 960 })
  await page.goto(base + "/docs/composite?from=bookmark", {
    waitUntil: "networkidle2",
    timeout: 90000,
  })
  assert.equal(page.url(), base + "/composite/docs?from=bookmark")
  assert.equal(await page.$$eval("main", (landmarks) => landmarks.length), 1)
  const shell = "[data-slot=docs-shell]"
  const sidebar = shell + " [data-sidebar=menu-button]"
  assert.ok(await page.$(sidebar + '[href^="/composite/docs"]'))
  assert.equal(await page.$(sidebar + '[href^="/docs"]'), null)
  await page.focus(shell + " [data-trigger=sidebar]")
  await page.keyboard.press("Enter")
  const search = 'input[placeholder="Search Composite..."]'
  await page.waitForSelector(search, { visible: true })
  const response = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === "/api/search" &&
      url.searchParams.get("tag") === "composite" &&
      url.searchParams.get("query") === "button"
    )
  })
  await page.type(search, "button")
  const results = await (await response).json()
  assert.ok(results.length > 0)
  assert.ok(results.every((result) => result.url.startsWith("/composite/docs")))
  await page.keyboard.press("Enter")
  await page.waitForFunction(
    () => location.pathname === "/composite/docs/primitives/button"
  )

  await openLesson("primitives/surface")
  const layers = preview + " [data-slot=composite-surface]"
  const radii = () =>
    page.$$eval(layers, (nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node)
        return {
          radius: parseFloat(style.borderTopLeftRadius),
          inset: parseFloat(style.paddingLeft),
        }
      })
    )
  /** Each layer shares a centre with the one around it. */
  const checkNesting = (corners) => {
    assert.equal(corners.length, 3)
    for (const [outer, inner] of [
      [0, 1],
      [1, 2],
    ]) {
      const { radius, inset } = corners[outer]
      assert.ok(Math.abs(corners[inner].radius - (radius - inset)) < 0.01)
    }
  }
  const roomy = await radii()
  checkNesting(roomy)
  await choose("Padding", "1")
  const tight = await radii()
  checkNesting(tight)
  // A layer that holds things as close as a menu does hugs them.
  assert.ok(tight[0].radius < roomy[0].radius)
  const scheme = () =>
    page.$eval(
      preview + " > div",
      (element) => getComputedStyle(element).colorScheme
    )
  const initial = await scheme()
  const inverted = await page.$eval("html", (root) =>
    root.classList.contains("dark") ? "light" : "dark"
  )
  const layer = preview + ' [data-composite-theme="inverse"]'
  await page.click(playground + ' [aria-label="Invert"]')
  await page.waitForSelector(layer, { visible: true })
  assert.equal(await scheme(), inverted)
  await page.click(playground + ' [aria-label="Invert"]')
  await page.waitForSelector(layer, { hidden: true })
  assert.equal(await scheme(), initial)
  await scrollToExample()
  const layout = () =>
    page.$eval(
      example + " > div > :last-child",
      (element) => getComputedStyle(element).display
    )
  assert.equal(await layout(), "grid")
  await page.click(example + " button")
  await waitForText(example, "Split")
  assert.equal(await layout(), "flex")

  await openLesson("primitives/group")
  assert.equal(await page.$(preview + ' [data-slot="tabs"]'), null)
  await page.focus(preview + ' [role="tab"]')
  await page.keyboard.press("ArrowLeft")
  await page.waitForSelector(preview + ' [data-composite-id="Activity"]:focus')
  await page.keyboard.press("Home")
  await page.waitForSelector(preview + ' [data-composite-id="Design"]:focus')
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Enter")
  await waitForText(preview, "3 branches in progress")
  assert.equal(
    await page.$eval(preview + ' [role="tab"][aria-selected="true"]', (tab) => {
      const panel = document.getElementById(tab.getAttribute("aria-controls"))
      return (
        tab.tabIndex === 0 &&
        !panel.hidden &&
        panel.getAttribute("aria-labelledby") === tab.id &&
        !tab.hasAttribute("aria-pressed")
      )
    }),
    true
  )
  await page.keyboard.press("End")
  await page.keyboard.press("Space")
  await waitForText(preview, "Ana published a new version")
  // The sliding fill sits under the selected tab.
  await page.waitForFunction(
    (selector) => {
      const mark = document.querySelector(
        selector + " [data-slot=composite-tab-indicator]"
      )
      const tab = document.querySelector(
        selector + ' [role="tab"][aria-selected="true"]'
      )
      if (!mark || !tab || getComputedStyle(mark).opacity !== "1") return false
      const a = mark.getBoundingClientRect()
      const b = tab.getBoundingClientRect()
      return Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1
    },
    {},
    preview
  )
  await scrollToExample()
  const option = (id) => example + ' [data-composite-id="' + id + '"]'
  const isSelected = (id) =>
    page.$eval(
      option(id),
      (element) => element.getAttribute("aria-pressed") === "true"
    )
  await page.click(option("push"))
  await page.click(option("weekly"))
  assert.equal(await isSelected("push"), true)
  assert.equal(await isSelected("email"), true)
  assert.equal(await isSelected("daily"), false)
  assert.equal(await isSelected("weekly"), true)

  await openLesson("primitives/icon")
  const stroke = () =>
    page.$eval(preview + " svg", (icon) =>
      parseFloat(getComputedStyle(icon).strokeWidth)
    )
  assert.equal(await stroke(), 1.5625)
  await choose("Size", "16 px")
  assert.equal(await stroke(), 2.125)
  await choose("Stroke", "1.5")
  await choose("Size", "48 px")
  assert.equal(await stroke(), 1.5)
  await choose("Stroke", "Auto")
  assert.equal(await stroke(), 1.375)
  await choose("Icon set", "Animated")
  assert.equal(
    await page.$$eval(preview + ' svg[role="img"]', (nodes) => nodes.length),
    6
  )
  await scrollToExample()
  await page.click(example + ' [aria-label="Save article"]')
  await waitForText(example, "In reading list")

  await openLesson("primitives/button")
  await page.click(playground + ' [aria-label="Render as link"]')
  const link = preview + " a"
  assert.equal(
    await page.$eval(link, (element) => element.getAttribute("role") ?? "link"),
    "link"
  )
  await page.click(playground + ' [aria-label="Disabled"]')
  assert.equal(await page.$(link + "[href]"), null)

  await openLesson("primitives/text")
  await page.click(preview + " button")
  await page.keyboard.type("Cancelled")
  await page.keyboard.press("Escape")
  await waitForText(preview, "Design review")
  await page.click(preview + " button")
  await page.keyboard.press("Backspace")
  await page.keyboard.press("Enter")
  await waitForText(preview, "Untitled project")
  await page.click(preview + " button")
  await page.keyboard.type("New name")
  await page.keyboard.press("Enter")
  await waitForText(preview, "New name")

  await openLesson("primitives/input")
  const sourcePanel = playground + ' pre[aria-label="Example source"]'
  assert.equal(
    await page.$eval(sourcePanel, (node) =>
      node.innerText.includes("@fab-js/react/composite")
    ),
    false
  )
  const imports = playground + ' button[aria-label="Imports"]'
  await page.click(imports)
  await waitForText(sourcePanel, "@fab-js/react/composite")
  await page.click(imports)
  await checkCaret(false)
  const leadingIcon = preview + ' [data-align="inline-start"] svg'
  await page.click(leadingIcon)
  await checkCaret(true)
  await page.keyboard.type("Draft")
  await page.$eval(editor, (node) => {
    node.setSelectionRange(1, 3)
    node.addEventListener("blur", () => (node.dataset.blurred = "true"), {
      once: true,
    })
  })
  await page.click(leadingIcon)
  assert.deepEqual(
    await page.$eval(editor, (node) => [
      node.hasAttribute("data-blurred"),
      node.selectionStart,
      node.selectionEnd,
    ]),
    [false, 1, 3]
  )
  const singleLine = await getAlignment()
  await page.keyboard.press("Tab")
  await page.waitForSelector(preview + ' [aria-label="Clear field"]:focus')
  await checkCaret(false)
  await choose("Type", "Textarea")
  await page.waitForSelector(preview + " textarea")
  await checkCaret(false)
  const multiline = await getAlignment()
  assert.equal(multiline.start, singleLine.start)
  assert.ok(Math.abs(multiline.center - singleLine.center) < 0.5)
  assert.equal(
    await page.$eval(preview + " textarea", (field) => field.value),
    "Draft"
  )
  await page.waitForSelector(playground + " [data-highlighted]")
  await page.focus(editor)
  await checkCaret(true)
  await page.keyboard.press("Tab")
  await checkCaret(false)
  await page.keyboard.press("Enter")
  await page.waitForSelector(editor + ":focus")
  await checkCaret(true)
  assert.equal(await page.$eval(editor, (node) => node.value), "")
  const resizeGrip =
    preview + ' [role="separator"][aria-orientation="horizontal"]'
  const height = () => page.$eval(editor, (node) => node.offsetHeight)
  const initialHeight = await height()
  await startDrag(resizeGrip, 0, 60)
  await page.mouse.up()
  const resizedHeight = await height()
  assert.ok(resizedHeight >= initialHeight + 55)
  await page.focus(resizeGrip)
  await page.keyboard.press("ArrowUp")
  assert.ok((await height()) < resizedHeight)
  await page.keyboard.press("Home")
  assert.equal(await height(), initialHeight)
  await startDrag(resizeGrip, 0, 40)
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.equal(await height(), initialHeight)

  const value = () => page.$eval(editor, (node) => node.value)
  await choose("Type", "Number")
  const more = preview + ' [aria-label="Increase"]'
  const less = preview + ' [aria-label="Decrease"]'
  await page.type(editor, "4")
  await page.click(more)
  assert.equal(await value(), "5")
  await page.click(less)
  assert.equal(await value(), "4")
  await page.focus(editor)
  await page.keyboard.press("ArrowUp")
  assert.equal(await value(), "5")
  await page.type(editor, "0")
  assert.equal(await value(), "50")
  await page.click(more)
  assert.equal(await value(), "50")
  assert.ok(await page.$(more + '[aria-disabled="true"]'))

  await choose("Type", "Password")
  await page.type(editor, "Example")
  await page.click(preview + ' [aria-label="Show password"]')
  assert.equal(await page.$eval(editor, (field) => field.type), "text")
  await page.focus(preview + ' [aria-label="Hide password"]')
  await page.keyboard.press("Space")
  assert.equal(await page.$eval(editor, (field) => field.type), "password")
  assert.equal(await value(), "Example")
  await page.click(preview + ' [aria-label="Show password"]')
  const disabledSwitch = playground + ' [aria-label="Disabled"]'
  await page.click(disabledSwitch)
  await page.click(disabledSwitch)
  assert.equal(await page.$eval(editor, (field) => field.type), "password")

  await choose("Type", "Tel")
  const country = preview + ' select[aria-label="Country code"]'
  await page.type(editor, "912345678")
  assert.equal(await value(), "912 345 678")
  await page.select(country, "+1")
  assert.equal(await value(), "(912) 345-678")
  await page.type(editor, "9")
  assert.equal(await value(), "(912) 345-6789")
  await page.click(disabledSwitch)
  assert.ok(await page.$(country + ":disabled"))
  await page.click(disabledSwitch)
  for (const [type, role] of [
    ["Switch", "switch"],
    ["Checkbox", "checkbox"],
    ["Radio", "radio"],
  ]) {
    await choose("Type", type)
    const control = preview + ' [role="' + role + '"][aria-checked="false"]'
    await page.focus(control)
    await page.keyboard.press("Space")
    await page.waitForSelector(
      preview + ' [role="' + role + '"][aria-checked="true"]:focus'
    )
  }
  await choose("Type", "Email")
  await page.waitForSelector(preview + ' input[type="email"]')
  await scrollToExample()
  await page.type(example + " input", "xyz")
  await waitForText(example + " output", "No matching cities")
  await page.click(example + ' [aria-label="Clear filter"]')
  assert.equal(
    await page.$eval(
      example + " input",
      (field) => field.value === "" && field === document.activeElement
    ),
    true
  )

  await openLesson("primitives/image")
  await scrollToExample()
  await page.click(example + " button")
  await waitForText(example, "AM")
  await page.click(example + " button")
  await page.waitForFunction(
    (selector) => document.querySelector(selector)?.naturalWidth > 0,
    {},
    example + " img"
  )

  await openLesson("traits/float")
  const badge = 'body > [data-placement^="bottom"]'
  await waitForText(preview, "Saved")
  await choose("Relative to", "Anchor")
  await waitForText(badge, "Saved")
  await choose("Relative to", "Viewport")
  await page.waitForSelector(badge + ' [aria-label="Close notice"]')
  await page.keyboard.press("Escape")
  await page.waitForSelector(badge, { hidden: true })
  await page.click(preview + ' [aria-label="Show notice"]')
  await page.click(badge + ' [aria-label="Close notice"]')
  await page.waitForSelector(badge, { hidden: true })

  await openLesson("traits/scroll")
  const collection = preview + ' [aria-label="Photo collection"]'
  const mask = () =>
    page.$eval(collection, (node) => getComputedStyle(node).maskImage)
  assert.notEqual(await mask(), "none")
  await page.click(playground + ' [aria-label="Fade"]')
  assert.equal(await mask(), "none")
  await scrollToExample()
  await page.$eval(example + ' [aria-label="Shot list"]', (region) => {
    region.scrollTop = region.scrollHeight
  })
  await waitForText(example, "100%")
  await page.click(example + " button")
  await waitForText(example, "· 0%")

  await openLesson("traits/fade")
  await waitForText(preview, "Photo details")
  const overlay = preview + " [data-slot=composite-fade]"
  assert.match(
    await page.$eval(overlay, (node) => getComputedStyle(node).backdropFilter),
    /blur/
  )
  await page.click(preview + " button")
  await waitForText(preview, "Show details")
  assert.equal(await page.$(overlay), null)
  await page.click(preview + " button")
  await waitForText(preview, "Photo details")

  await openLesson("traits/drag")
  const note = preview + ' [aria-label="Studio note"]'
  await page.focus(note)
  await page.keyboard.press("ArrowRight")
  await waitForText(preview, "X 10")
  await settle(note)
  const position = await getCenter(note)
  await startDrag(note, 42, 16)
  assert.ok(await page.$(note + "[data-dragging]"))
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.equal(await page.$(note + "[data-dragging]"), null)
  await settle(note)
  assert.deepEqual(await getCenter(note), position)
  await page.focus(note)
  await page.keyboard.press("Home")
  await waitForText(preview, "X 0")

  await openLesson("traits/motion")
  await page.click(playground + ' [aria-label="Effects"]')
  await page.keyboard.type("Blur")
  await page.waitForSelector('[role="option"]', { visible: true })
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("Enter")
  await page.keyboard.press("Escape")
  await waitForText(sourcePanel, '["rise","blur"]')
  await scrollToExample()
  await page.click(example + " button")
  await page.waitForFunction(
    (selector) =>
      !document.querySelector(selector)?.textContent.includes("12 photos"),
    {},
    example
  )
  await page.click(example + " button")
  await waitForText(example, "12 photos ready to download")

  await openLesson("traits/sort")
  const grip = preview + ' [aria-label="Move Cover"]'
  assert.ok(await page.$(grip + " svg"))
  // Moves are announced in one polite region per document.
  const announcer = "[data-slot=composite-announcer]"
  await page.focus(grip)
  await page.keyboard.press("ArrowDown")
  await waitForText(announcer, "position 2")
  await page.click(playground + ' [aria-label="Pin first item"]')
  assert.equal(await page.$(preview + ' [aria-label="Move Gallery"]'), null)
  await page.focus(grip)
  await page.keyboard.press("ArrowUp")
  await waitForText(announcer, "can't move past")

  await page.click(playground + ' [aria-label="Pin first item"]')
  await choose("Axis", "Grid")
  await page.focus(grip)
  await page.keyboard.press("ArrowDown")
  await waitForText(announcer, "position 4")
  assert.ok(await page.$(grip + ":focus"))
  await page.keyboard.press("ArrowRight")
  await waitForText(announcer, "position 4")
  await choose("Axis", "Horizontal")
  await page.focus(grip)
  await page.keyboard.press("ArrowLeft")
  await waitForText(announcer, "position 3")

  await openLesson("traits/context-menu")
  const outline = preview + ' [data-composite-id="Outline"]'
  await page.focus(outline)
  await page.keyboard.down("Shift")
  await page.keyboard.press("F10")
  await page.keyboard.up("Shift")
  await page.waitForSelector('[role="menuitem"]', { visible: true })
  assert.ok(await page.$('[role="menuitem"] svg'))
  await page.click('[role="menuitem"]')
  await waitForText(preview, "Pinned Outline")
  await page.waitForFunction(
    (selector) => document.activeElement === document.querySelector(selector),
    {},
    outline
  )
  await scrollToExample()
  await page.click(example + ' [data-composite-id="Later"]', {
    button: "right",
  })
  await page.waitForSelector('[role="menuitem"]', { visible: true })
  await page.click('[role="menuitem"]')
  await waitForText(example, "Open: Inbox · Pinned: Later")

  await openLesson("traits/swipe")
  assert.equal(
    await page.$eval(preview + " img", (node) => getComputedStyle(node).cursor),
    "grab"
  )
  await startDrag(preview + " img", -100, 0)
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.match(await page.$eval(preview, (node) => node.innerText), /1 \/ 3/)
  await startDrag(preview + " img", -100, 0)
  await page.mouse.up()
  await waitForText(preview, "2 / 3")
  await scrollToExample()
  await startDrag(example + " button", -88, 0)
  await page.mouse.up()
  await waitForText(example, "2 in your inbox")
  // The swipe took the message, and starting on its button didn't press it.
  const messages = example + " [role=listitem]"
  await page.waitForFunction(
    (selector) => document.querySelectorAll(selector).length === 2,
    {},
    messages
  )
  await page.click(example + " button::-p-text(Undo)")
  await waitForText(example, "3 in your inbox")
  assert.equal((await page.$$(messages)).length, 3)

  await openLesson("traits/drop")
  const zone = preview + " [data-slot=composite-drop]:has(> input)"
  async function sendFile(event, name, type) {
    await page.$eval(
      zone,
      (node, kind, filename, mime) => {
        const dataTransfer = new DataTransfer()
        dataTransfer.items.add(new File(["sample"], filename, { type: mime }))
        node.dispatchEvent(
          new DragEvent(kind, { bubbles: true, cancelable: true, dataTransfer })
        )
      },
      event,
      name,
      type
    )
  }
  await sendFile("dragenter", "photo.png", "image/png")
  await waitForText(zone, "Release to add")
  await sendFile("drop", "photo.png", "image/png")
  await waitForText(zone, "photo.png")
  await sendFile("drop", "notes.txt", "text/plain")
  await waitForText(zone, "Choose images only")
  await page.click(playground + ' [role="tab"]::-p-text(Line)')
  const card = preview + " [data-slot=composite-drag]"
  const row = preview + " [data-slot=composite-drop]"
  const from = await getCenter(card)
  const to = await getCenter(row)
  await startDrag(card, to.x - from.x, to.y - from.y - 9)
  await page.waitForSelector(row + '[data-drop-position="before"]')
  await page.mouse.move(to.x, to.y + 9)
  await page.waitForSelector(row + '[data-drop-position="after"]')
  await page.mouse.up()
  await waitForText(preview, "after Cover")
  assert.equal(await page.$(row + "[data-drop-state]"), null)
  await scrollToExample()
  const target = example + " [data-slot=composite-drop]"
  const end = await getCenter(target)
  for (const [name, state, result] of [
    ["Video", "rejected", "A video cannot be a cover"],
    ["Beach", "accepted", "Cover set to Beach"],
  ]) {
    const source =
      example + " [data-slot=composite-drag]::-p-text(" + name + ")"
    const start = await getCenter(source)
    await startDrag(source, end.x - start.x, end.y - start.y)
    await page.waitForSelector(target + '[data-drop-state="' + state + '"]')
    await page.mouse.up()
    await waitForText(example, result)
    assert.equal(await page.$(target + "[data-drop-state]"), null)
  }

  await openLesson("traits/resize")
  const corner = preview + ' [role="separator"]'
  await choose("Axis", "Both")
  const panel = preview + " [data-slot=composite-resize]"
  // Keyboard steps and layout changes glide, so read sizes at rest.
  const dimensions = async () => {
    await settle(panel)
    return page.$eval(panel, (node) => [node.offsetWidth, node.offsetHeight])
  }
  const initialSize = await dimensions()
  await startDrag(corner, -32, -20)
  await page.mouse.up()
  assert.deepEqual(await dimensions(), [
    initialSize[0] - 32,
    initialSize[1] - 20,
  ])
  await page.focus(corner)
  await page.keyboard.press("ArrowUp")
  assert.deepEqual(await dimensions(), [
    initialSize[0] - 32,
    initialSize[1] - 30,
  ])
  await choose("Axis", "Horizontal")
  await page.focus(corner)
  await page.keyboard.press("End")
  assert.equal(
    await page.$eval(corner, (node) => node.getAttribute("aria-valuenow")),
    "280"
  )
  await scrollToExample()
  const handle = example + ' [role="separator"]'
  await page.focus(handle)
  await page.keyboard.press("ArrowLeft")
  await waitForText(example, "200 px")
  await startDrag(handle, -30, 0)
  await page.keyboard.press("Escape")
  await page.mouse.up()
  assert.equal(
    await page.$eval(handle, (node) => node.getAttribute("aria-valuenow")),
    "200"
  )
  await page.click(example + " button")
  await waitForText(example, "184 px")

  async function openExample(id) {
    await page.goto(base + "/composite/docs/examples/" + id, {
      waitUntil: "networkidle2",
      timeout: 90000,
    })
    const frame = '[data-composite-preview="' + id + '"]'
    await page.waitForFunction(
      (selector) => {
        const node = document.querySelector(selector)
        return node && !node.textContent.includes("Loading preview")
      },
      {},
      frame
    )
    return frame
  }

  // Keyboard transfer: pick up, target the other lane, drop, keep focus.
  const board = await openExample("kanban")
  const lanes = board + " [data-slot=composite-drop]"
  const cover = board + ' [aria-label="Cover photo"]'
  await page.focus(cover)
  await page.keyboard.press("Space")
  await page.waitForSelector(lanes + '[data-drop-state="accepted"]')
  assert.match(
    await page.$eval(
      lanes + '[data-drop-state="accepted"]',
      (n) => n.innerText
    ),
    /Review/
  )
  await page.keyboard.press("Space")
  await waitForText(board, "Cover photo moved to Review")
  await page.waitForFunction(
    (selector) => document.activeElement === document.querySelector(selector),
    {},
    cover
  )
  assert.equal(await page.$(lanes + "[data-drop-state]"), null)

  // Float dismissal: Escape hides the hint and drops the description link.
  const tip = await openExample("tooltip")
  const save = tip + " button"
  await page.focus(save)
  await page.waitForSelector('[role="tooltip"]', { visible: true })
  assert.ok(await page.$eval(save, (n) => n.getAttribute("aria-describedby")))
  await page.keyboard.press("Escape")
  await page.waitForSelector('[role="tooltip"]', { hidden: true })
  assert.equal(
    await page.$eval(save, (n) => n.getAttribute("aria-describedby")),
    null
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
