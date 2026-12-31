// Switch has three sizes of one shape that follow the density: sm (18 tall at
// the default density, a Checkbox's height), default (24) and lg (36, as tall
// as an Input). Each is 1.75 to 1.85 times as wide as tall, and Input
// type="switch" draws the default track and knob.
// Run against the dev server: node registry/fabricator/__tests__/switch-size.browser.mjs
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

const box = (page, selector) =>
  page.$eval(selector, (node) => {
    const { width, height } = node.getBoundingClientRect()
    return { width, height }
  })

// The track's transition-all animates a density change; measure after it.
const setDensity = async (page, density) => {
  await page.evaluate((name) => {
    document.documentElement.dataset.density = name
  }, density)
  await new Promise((resolve) => setTimeout(resolve, 800))
}

// Heights per density: compact, default, spacious.
const heights = {
  sm: [16, 18, 20],
  default: [22, 24, 26],
  lg: [34, 36, 38],
}
const densities = ["compact", "default", "spacious"]

try {
  const page = await browser.newPage()
  await page.goto(`${origin}/examples/base-fabricator/switch-sizes`, {
    waitUntil: "networkidle2",
  })
  for (const [index, density] of densities.entries()) {
    await setDensity(page, density)
    for (const [size, expected] of Object.entries(heights)) {
      const root = `span[data-slot=switch][data-size=${size}]`
      const track = await box(page, root)
      const thumb = await box(page, `${root} [data-slot=switch-thumb]`)
      assert.equal(track.height, expected[index], `${density} ${size}: height`)
      const ratio = track.width / track.height
      assert.ok(ratio >= 1.75 && ratio <= 1.85, `${density} ${size}: ${ratio}`)
      const inset = (track.height - thumb.height) / 2
      assert.equal(inset, size === "lg" ? 3 : 2, `${density} ${size}: inset`)
    }
  }
  console.log("✓ sm, default and lg follow the density in one proportion")

  await page.goto(`${origin}/examples/base-fabricator/switch-with-input`, {
    waitUntil: "networkidle2",
  })
  for (const density of densities) {
    await setDensity(page, density)
    const sizes = await page.evaluate(() => {
      const measure = (node) => {
        const { width, height } = node.getBoundingClientRect()
        return { width, height }
      }
      const knob = getComputedStyle(
        document.querySelector("#switch-input-digest-on"),
        "::before"
      )
      return {
        track: measure(document.querySelector("span[data-slot=switch]")),
        thumb: measure(
          document.querySelector(
            "span[data-slot=switch] [data-slot=switch-thumb]"
          )
        ),
        nativeTrack: measure(document.querySelector("#switch-input-digest-on")),
        nativeKnob: {
          width: Number.parseFloat(knob.width),
          height: Number.parseFloat(knob.height),
        },
      }
    })
    assert.deepEqual(sizes.nativeTrack, sizes.track, `${density}: Input switch`)
    assert.deepEqual(sizes.nativeKnob, sizes.thumb, `${density}: Input knob`)
  }
  console.log("✓ Input type=switch draws the default Switch")
} finally {
  await browser.close()
}
