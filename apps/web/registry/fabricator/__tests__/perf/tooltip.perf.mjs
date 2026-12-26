// One tooltip at a time: crossing a toolbar at speed, a second one never
// shows, and none jumps between two frames. A scroll closes the tooltip of a
// row it carries away and opens none on the way, and leaves a sticky one be.

export const stylesheet = true

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Every painted frame's visible tooltips, until the returned function reads
// them. The message lands after the frame's own animations have started.
async function watchFrames(page) {
  await page.evaluate(() => {
    const frames = []
    const channel = new MessageChannel()
    let isOn = true
    channel.port1.onmessage = () => {
      const popups = [
        ...document.querySelectorAll("[data-slot=tooltip-content]"),
      ].filter((popup) => {
        const { visibility, opacity } = getComputedStyle(popup)
        return visibility !== "hidden" && Number(opacity) > 0.05
      })
      frames.push(
        popups.map((popup) => {
          const { left, right } = popup.getBoundingClientRect()
          return { name: popup.textContent, x: (left + right) / 2 }
        })
      )
    }
    const tick = () => {
      if (!isOn) return
      channel.port2.postMessage(null)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    window.__perf.readFrames = () => {
      isOn = false
      return frames
    }
  })
  return () => page.evaluate(() => window.__perf.readFrames())
}

const centres = (page, selector) =>
  page.$$eval(selector, (elements) =>
    elements.map((element) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      return { x: left + width / 2, y: top + height / 2 }
    })
  )

const TRIGGER = "[data-slot=tooltip-trigger]"

export async function run({ page, measure, results }) {
  const show = (scene) =>
    page.evaluate((name) => window.__perf.show(name), scene)
  const record = async (name, action) => {
    const read = await watchFrames(page)
    await measure(name, action)
    const frames = await read()
    results[name].tooltips = Math.max(...frames.map((frame) => frame.length))
    return frames
  }

  await show("toolbar")
  const buttons = await centres(page, TRIGGER)
  await record("cross it before any opened", async () => {
    for (const { x, y } of buttons) {
      await page.mouse.move(x, y, { steps: 3 })
      await pause(16)
    }
    await page.mouse.move(900, 900)
    await pause(200)
  })
  await page.mouse.move(buttons[0].x, buttons[0].y)
  await pause(700)
  const sweep = await record("cross it with one open", async () => {
    for (const { x, y } of buttons.slice(1)) {
      await page.mouse.move(x, y, { steps: 3 })
      await pause(16)
    }
    await pause(500)
  })
  results["cross it with one open"].end = sweep.at(-1)
  results["cross it with one open"].target = buttons.at(-1).x
  await page.mouse.move(900, 900)
  await pause(600)

  await show("list")
  const [sticky, , , , row] = await centres(page, TRIGGER)
  const scroll = async () => {
    for (let step = 0; step < 10; step += 1) {
      await page.mouse.wheel({ deltaY: 24 })
      await pause(25)
    }
    await pause(300)
  }
  await page.mouse.move(row.x, row.y)
  await pause(700)
  const scrolled = await record("scroll under the pointer", scroll)
  const shown = new Set(scrolled.flat().map(({ name }) => name))
  results["scroll under the pointer"].opened = shown.size
  results["scroll under the pointer"].left = scrolled.at(-1).length
  const back = await record("move after the scroll", async () => {
    for (let step = 0; step < 6; step += 1) {
      await page.mouse.move(row.x + step, row.y)
      await pause(20)
    }
    await pause(900)
  })
  results["move after the scroll"].left = back.at(-1).length
  await page.mouse.move(sticky.x, sticky.y)
  await pause(700)
  const top = () => page.$eval("[data-scroller]", ({ scrollTop }) => scrollTop)
  const before = await top()
  const held = await record("scroll under a sticky trigger", scroll)
  results["scroll under a sticky trigger"].scrolled = (await top()) - before
  results["scroll under a sticky trigger"].left = held.at(-1).length
}

export function check(results) {
  const failures = []
  const expect = (isMet, failure) => {
    if (!isMet) failures.push(failure)
  }
  expect(
    results["cross it before any opened"].tooltips === 0,
    "crossing a toolbar opened a tooltip before its delay"
  )
  const sweep = results["cross it with one open"]
  expect(sweep.tooltips === 1, `${sweep.tooltips} tooltips showed at once`)
  expect(
    sweep.end.length === 1 && Math.abs(sweep.end[0].x - sweep.target) < 1,
    "the tooltip didn't land on the last trigger"
  )
  const scroll = results["scroll under the pointer"]
  expect(
    scroll.opened === 1 && scroll.left === 0,
    `scrolling showed ${scroll.opened} tooltips and left ${scroll.left}`
  )
  expect(
    results["move after the scroll"].left === 1,
    "moving after a scroll opened nothing"
  )
  expect(
    results["scroll under a sticky trigger"].scrolled > 0 &&
      results["scroll under a sticky trigger"].left === 1,
    "scrolling closed a sticky trigger's tooltip"
  )
  return failures
}
