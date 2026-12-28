// Run with the dev server up: node registry/fabricator/__tests__/bot-face.browser.mjs
import assert from "node:assert/strict"
import { existsSync, mkdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import puppeteer from "puppeteer-core"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((candidate) => candidate && existsSync(candidate))
if (!executablePath)
  throw new Error("Set CHROME_PATH to an installed Chromium browser.")
const baseUrl = process.env.CAPTURE_URL ?? "http://localhost:4000"
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // A microphone that beeps, granted without asking, for the voice example.
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
})
await browser.defaultBrowserContext().overridePermissions(baseUrl, [
  "clipboard-read",
  "clipboard-write",
  // What Chrome checks for navigator.clipboard.writeText.
  "clipboard-sanitized-write",
  "microphone",
])
const preview = '[data-testid="bot-face-preview"]'
const shots = new URL("../../../../../tmp/bot-face/browser/", import.meta.url)
mkdirSync(shots, { recursive: true })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Opens a page and waits until the button called `label` answers. A long page
 * hydrates in parts, so another button being live says nothing about this one.
 */
async function open(page, path, label) {
  await page.goto(`${baseUrl}${path}`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  })
  await page.waitForFunction(
    (name) =>
      [...document.querySelectorAll("button")].some(
        (button) =>
          (button.ariaLabel ?? button.textContent.trim()) === name &&
          Object.keys(button).some((key) => key.startsWith("__reactProps"))
      ),
    { timeout: 60000 },
    label
  )
  // The standalone examples route has a transparent canvas. Match the docs'
  // explicit surface so axe can resolve the background in both themes.
  await page.addStyleTag({
    content:
      "body { background: var(--background); color: var(--foreground); }",
  })
}

const pressState = (page, label) =>
  page.click(
    `[data-testid="bot-face-state-controls"] button[aria-label="${label}"]`
  )

const pressText = (page, label) =>
  page.evaluate((text) => {
    const button = [...document.querySelectorAll("button")].find(
      (element) => element.textContent.trim() === text
    )
    if (!button) throw new Error(`Missing button ${text}`)
    button.click()
  }, label)

/** What a face shows over `duration` milliseconds, a sample a frame. */
const watch = (page, selector, duration) =>
  page.$eval(
    selector,
    async (root, length) => {
      const samples = []
      const start = performance.now()
      while (performance.now() - start < length) {
        await new Promise(requestAnimationFrame)
        const { width, height } = root.getBoundingClientRect()
        const [left] = root.querySelectorAll('[data-slot="bot-face-eye"]')
        const box = left.getBBox()
        samples.push({
          width,
          height,
          body: root.querySelector('[data-slot="bot-face-body"]').style
            .transform,
          mark: root.querySelector('[data-slot="bot-face-mark"] path')
            .attributes.d.value,
          eye: left.getAttribute("d"),
          eyeX: box.x + box.width / 2,
          eyeHeight: box.height,
        })
      }
      return samples
    },
    duration
  )

async function checkAxe(page, selector, message) {
  await page.evaluate(axeSource)
  const violations = await page.evaluate(async (scope) => {
    const result = await globalThis.axe.run(
      document.querySelector(scope) ?? document.body,
      { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] }
    )
    return result.violations.map(({ id, nodes }) => ({
      id,
      nodes: nodes.map(({ html, failureSummary }) => ({
        html,
        failureSummary,
      })),
    }))
  }, selector)
  assert.deepEqual(violations, [], message)
}

const setDark = (page, isDark) =>
  page.evaluate((dark) => {
    document.documentElement.classList.toggle("dark", dark)
    document.documentElement.style.colorScheme = dark ? "dark" : "light"
  }, isDark)

try {
  const page = await browser.newPage()
  await page.evaluateOnNewDocument(() => localStorage.setItem("theme", "light"))
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewport({ width: 1280, height: 1000 })
  await open(page, "/examples/base/bot-face-states", "Working")
  await page.evaluate((selector) => {
    globalThis.botFaceIdentity = document.querySelector(selector)
    globalThis.botEyeIdentity = document.querySelector(
      `${selector} [data-slot="bot-face-eye"]`
    )
  }, preview)

  // The playground: one face, appearance on the left, states on the right.
  assert.deepEqual(
    await page.evaluate(() => {
      const appearance = document.querySelector(
        '[data-testid="bot-face-appearance-controls"]'
      )
      const state = document.querySelector(
        '[data-testid="bot-face-state-controls"]'
      )
      return {
        isAppearanceLeft:
          appearance.getBoundingClientRect().right <
          state.getBoundingClientRect().left,
        appearance: ["Face shape", "Face color", "Eye style", "Energy"].every(
          (name) => appearance.querySelector(`[aria-label="${name}"]`)
        ),
        states: state.querySelectorAll("button[aria-pressed]").length,
        hasThemeColors: document.querySelector('[aria-label="Color source"]'),
        hasGray: Boolean(
          appearance.querySelector('[aria-label="Use gray color"]')
        ),
      }
    }),
    {
      isAppearanceLeft: true,
      appearance: true,
      states: 26,
      hasThemeColors: null,
      hasGray: true,
    }
  )
  await page.click('[aria-label="Use heart shape"]')
  await page.click('[aria-label="Use green color"]')
  await page.click('[aria-label="Dots"]')
  await pressState(page, "Working")
  await page.waitForFunction(
    (selector) => document.querySelector(selector).dataset.state === "working",
    {},
    preview
  )
  assert.deepEqual(
    await page.$eval(preview, ({ dataset }) => [
      dataset.shape,
      dataset.color,
      dataset.eyes,
      dataset.state,
    ]),
    ["heart", "green", "dots", "working"],
    "one preview composes appearance and state"
  )

  // It moves, without moving anything around it.
  for (const label of ["Speaking", "Thinking", "Listening", "Working"]) {
    await pressState(page, label)
    const frames = await watch(page, preview, 1400)
    assert.ok(
      new Set(frames.map((frame) => frame.body)).size > 15,
      `${label} moves the body`
    )
    assert.ok(
      new Set(frames.map((frame) => frame.eye)).size > 15,
      `${label} moves the eyes`
    )
    assert.ok(
      frames.every(
        ({ width, height, eye, body, mark }) =>
          width === 192 &&
          height === 192 &&
          !/NaN|Infinity/.test(eye + body + mark)
      ),
      `${label} keeps its box and draws real numbers`
    )
  }
  for (const label of [
    "Working",
    "Happy",
    "Surprised",
    "Awaiting permission",
    "Sleeping",
    "Celebrating",
    "Error",
    "Idle",
  ]) {
    await pressState(page, label)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    assert.equal(
      await page.$eval(
        preview,
        (root) =>
          root === globalThis.botFaceIdentity &&
          root.querySelector('[data-slot="bot-face-eye"]') ===
            globalThis.botEyeIdentity
      ),
      true,
      `${label} keeps the same face and eyes`
    )
  }
  assert.equal(
    await page.$eval(preview, async (root) => {
      const body = root.querySelector('[data-slot="bot-face-body"]')
      const changes = []
      const observer = new MutationObserver(() =>
        changes.push(body.style.transform)
      )
      observer.observe(body, { attributes: true, attributeFilter: ["style"] })
      root.classList.add("unrelated-audit-class")
      for (let index = 0; index < 8; index++)
        await new Promise(requestAnimationFrame)
      observer.disconnect()
      root.classList.remove("unrelated-audit-class")
      return changes.includes("")
    }),
    false,
    "an unrelated class does not reset the pose"
  )

  // Idle eyes follow the pointer, and lose interest once it rests.
  await page.click('[aria-label="Use squircle shape"]')
  const face = await page.$eval(preview, (root) => {
    const { x, y, width, height } = root.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  })
  await page.mouse.move(face.x + 400, face.y)
  await sleep(500)
  const right = (await watch(page, preview, 100)).at(-1).eyeX
  await page.mouse.move(face.x - 400, face.y)
  await sleep(500)
  const left = (await watch(page, preview, 100)).at(-1).eyeX
  assert.ok(right - left > 25, `eyes follow the pointer (${left} to ${right})`)

  // A press squeezes it, and four in a hurry make it dizzy.
  await page.mouse.move(face.x, face.y)
  await page.mouse.down()
  await sleep(160)
  const squeezed = (await watch(page, preview, 60)).at(-1).body
  await page.mouse.up()
  const getHeight = (transform) =>
    Number(transform.match(/matrix\(([^)]+)\)/)[1].split(",")[3])
  assert.ok(getHeight(squeezed) < 0.9, `a press squeezes it (${squeezed})`)
  await sleep(1400)
  const calm = (await watch(page, preview, 100)).at(-1).eyeHeight
  for (let press = 0; press < 4; press++) {
    await page.mouse.down()
    await page.mouse.up()
    await sleep(90)
  }
  await sleep(300)
  const dizzy = (await watch(page, preview, 700)).map((frame) => frame.eye)
  assert.ok(calm > 0 && new Set(dizzy).size > 15, "four presses make it dizzy")
  await page.mouse.move(2, 2)
  await sleep(2200)

  // Gestures play once and hand the face back.
  await pressText(page, "Greet")
  const greeting = await watch(page, preview, 900)
  assert.ok(
    new Set(greeting.map((frame) => frame.body)).size > 15,
    "a gesture moves the body"
  )
  assert.equal(
    await page.$eval(preview, (root) => root.dataset.state),
    "idle",
    "a gesture is not a state"
  )

  // A colour of the person's own, and the code for it.
  await page.click('[aria-label="Slanted"]')
  await page.click('[data-slot="color-picker-trigger"]')
  await page.waitForSelector('[aria-label="Hex"]')
  const hex = await page.$('[aria-label="Hex"]')
  await hex.click({ clickCount: 3 })
  await hex.type("123456")
  await page.keyboard.press("Enter")
  await page.waitForFunction(
    (selector) => document.querySelector(selector).dataset.color === "#123456",
    {},
    preview
  )
  await sleep(500)
  await checkAxe(
    page,
    '[aria-label="Color picker"]',
    "custom picker accessibility"
  )
  await page.keyboard.press("Escape")
  await page.waitForFunction(
    () => !document.querySelector('[aria-label="Hex"]')
  )
  await pressState(page, "Questioning")
  await pressText(page, "Playful")
  // Syntax Highlight draws each line as its own row: join them back up.
  const code = await page.$eval(
    '[data-testid="bot-face-configuration"]',
    (element) =>
      [
        ...element.querySelectorAll(
          '[data-slot="syntax-highlight-line-content"]'
        ),
      ]
        .map((line) => line.textContent.replace(/\n$/, ""))
        .join("\n")
  )
  for (const line of [
    'shape="squircle"',
    'color="#123456"',
    'eyes="slant"',
    'state="questioning"',
    'energy="playful"',
  ])
    assert.ok(code.includes(line), `the code has ${line}`)
  await page.click(
    '[data-testid="bot-face-playground"] button[aria-label="Copy code"]'
  )
  await page.waitForSelector(
    '[data-testid="bot-face-playground"] button[aria-label="Copied"]'
  )
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    code,
    "copied code matches the preview"
  )
  assert.equal(
    await page.$eval(preview, (root) => root.style.color),
    "rgb(18, 52, 86)",
    "hex paints the face"
  )
  await page.click('[aria-label="Use violet color"]')

  // Keyboard only.
  await page.focus(
    '[data-testid="bot-face-state-controls"] button[aria-label="Happy"]'
  )
  await page.keyboard.press("Space")
  await page.waitForFunction(
    (selector) => document.querySelector(selector).dataset.state === "happy",
    {},
    preview
  )
  assert.equal(
    await page.evaluate(() =>
      document.activeElement.getAttribute("aria-label")
    ),
    "Happy",
    "keyboard keeps its focus"
  )

  for (const width of [1280, 640, 390]) {
    await page.setViewport({ width, height: 1000 })
    for (const isDark of [false, true]) {
      await setDark(page, isDark)
      await sleep(700)
      const name = `playground-${width}-${isDark ? "dark" : "light"}`
      await page.screenshot({
        path: new URL(`${name}.png`, shots).pathname,
        fullPage: true,
      })
      await checkAxe(page, "main", `axe ${name}`)
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        ),
        true,
        `${name} fits`
      )
    }
  }

  // Reduced motion: every state still reads, and nothing moves.
  await page.setViewport({ width: 1280, height: 1000 })
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ])
  const stills = new Set()
  for (const label of ["Idle", "Thinking", "Happy", "Error", "Sleeping"]) {
    await pressState(page, label)
    await sleep(80)
    await pressText(page, "Hop")
    const frames = await watch(page, preview, 250)
    const drawings = new Set(
      frames.map(({ body, eye, mark }) => body + eye + mark)
    )
    assert.equal(drawings.size, 1, `${label} is still`)
    stills.add([...drawings][0])
  }
  assert.equal(stills.size, 5, "still states differ")
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "no-preference" },
  ])
  process.stdout.write("Passed the playground.\n")

  // The voice example, with a microphone that beeps.
  await open(page, "/examples/base/bot-face-voice", "Talk to it")
  const voiced = '[data-slot="bot-face"]'
  await pressText(page, "Talk to it")
  await page.waitForFunction(
    (selector) =>
      document.querySelector(selector).dataset.state === "listening",
    { timeout: 10000 },
    voiced
  )
  await sleep(1000)
  const heard = (await watch(page, voiced, 2500)).map(({ body }) =>
    getHeight(body)
  )
  assert.ok(
    Math.max(...heard) - Math.min(...heard) > 0.05,
    "a voice moves the body"
  )
  await pressText(page, "Stop")
  await page.waitForFunction(
    (selector) => document.querySelector(selector).dataset.state === "idle",
    {},
    voiced
  )
  process.stdout.write("Passed the voice.\n")

  // The session example, to its cheer.
  await open(page, "/examples/base/bot-face-session", "Write the release notes")
  const inState = (state) =>
    page.waitForFunction(
      (expected) =>
        document.querySelector('[data-slot="bot-face"]').dataset.state ===
        expected,
      { timeout: 20000 },
      state
    )
  await pressText(page, "Write the release notes")
  await inState("thinking")
  await inState("writing")
  await inState("awaiting-permission")
  await pressText(page, "Publish")
  await inState("happy")
  await inState("idle")
  process.stdout.write("Passed the session.\n")

  await open(page, "/docs/components/bot-face", "Use star shape")
  await page.waitForSelector(preview)
  await page.click('[aria-label="Use star shape"]')
  await page.click('[aria-label="Use gray color"]')
  await pressState(page, "Love")
  await page.waitForFunction(
    (selector) => {
      const { dataset } = document.querySelector(selector)
      return (
        dataset.shape === "star" &&
        dataset.color === "gray" &&
        dataset.state === "love"
      )
    },
    {},
    preview
  )
  for (const width of [1280, 390]) {
    await page.setViewport({ width, height: 1000 })
    for (const isDark of [false, true]) {
      await setDark(page, isDark)
      await sleep(700)
      await checkAxe(page, '[data-slot="docs"]', `docs axe ${width} ${isDark}`)
    }
  }
  process.stdout.write("Passed the docs page.\n")
  assert.deepEqual(errors, [], "no browser errors")
  await page.close()
  process.stdout.write("Passed all BotFace browser checks.\n")
} finally {
  await browser.close()
}
