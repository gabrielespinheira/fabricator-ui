// Chat Input: a keystroke changes the draft. It commits once, and the pill
// stacks and unstacks at the same drafts as before.

const WORDS = "Summarise the changes in this branch ok. "

function readField(page) {
  return page.evaluate(() => {
    const card = document.querySelector("[data-slot=chat-input]")
    const field = card.querySelector("textarea")
    return `${card.hasAttribute("data-stacked") ? "stacked" : "inline"}:${field.style.height}`
  })
}

export async function run({ page, measure, settle, results }) {
  await page.evaluate(() => window.__perf.show("composer"))
  await page.waitForSelector("[data-slot=chat-input] textarea")
  await settle()
  await page.click("[data-slot=chat-input] textarea")
  await page.keyboard.type("Hi")
  await settle()
  await measure("type 40 characters", async () => {
    await page.keyboard.type(WORDS.trim(), { delay: 5 })
  })
  // React would write the draft into the textarea as its default, and each
  // write makes the browser recheck the page's `:has()` rules.
  results["type 40 characters"].fieldText = await page.$eval(
    "[data-slot=chat-input] textarea",
    (field) => field.textContent
  )
  const states = []
  await measure("wrap the draft, then delete it", async () => {
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.type(WORDS)
      await settle()
      states.push(await readField(page))
    }
    await page.keyboard.down("Shift")
    await page.keyboard.press("Enter")
    await page.keyboard.up("Shift")
    await settle()
    states.push(await readField(page))
    for (let step = 0; step < 290; step += 1) {
      await page.keyboard.press("Backspace")
      if (step % 30 !== 29) continue
      await settle()
      states.push(await readField(page))
    }
  })
  results["wrap the draft, then delete it"].states = states.join(" ")
}

export function check(results, before) {
  const failures = []
  const typing = results["type 40 characters"]
  // One commit per keystroke. The caret and the selection used to add two.
  if (typing.commits > 48)
    failures.push(`typing 40 characters committed ${typing.commits} times`)
  if (typing.fieldText)
    failures.push(`typing wrote "${typing.fieldText}" into the textarea`)
  const wrapping = "wrap the draft, then delete it"
  if (!results[wrapping].states.includes("stacked"))
    failures.push("the pill never stacked")
  if (before && before[wrapping].states !== results[wrapping].states)
    failures.push(
      `the field's height or stacking changed: ${before[wrapping].states} became ${results[wrapping].states}`
    )
  return failures
}
