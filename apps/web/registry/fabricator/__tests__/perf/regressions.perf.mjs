// Costs that were fixed once and must stay fixed: a hovered File Tree row
// re-rendering every icon, App Shell measuring itself on every DOM insert, the
// editor walking every block for one offset, Calendar remounting on select, App
// Shell rendering without end when a panel floats while an update waits.

export const css = `
  [data-slot=file-tree] { position: relative; height: 250px; overflow: auto }
  [data-slot=file-tree-item] { height: 24px; display: flex }
`

const frame = () => new Promise(requestAnimationFrame)
const readIconRenders = (page) =>
  page.evaluate(() => Number(document.body.dataset.iconRenders))

export async function run({ page, measure, results }) {
  await page.waitForSelector("[role=treeitem]")
  await page.evaluate(frame)

  const insert = await measure("insert into the shell's content", () =>
    page.evaluate(async () => {
      const shell = document.querySelector("[data-slot=app-shell]")
      const content = document.getElementById("shell-content")
      if (!shell || !content) throw new Error("Missing shell fixture")
      let reads = 0
      const measureShell = shell.getBoundingClientRect.bind(shell)
      shell.getBoundingClientRect = () => {
        reads += 1
        return measureShell()
      }
      content.append(document.createElement("span"))
      await new Promise(requestAnimationFrame)
      shell.getBoundingClientRect = measureShell
      document.body.dataset.shellMeasurements = String(reads)
    })
  )
  insert.shellMeasurements = await page.evaluate(() =>
    Number(document.body.dataset.shellMeasurements)
  )
  insert.editorReads = await page.evaluate(() =>
    Number(document.body.dataset.editorReads)
  )

  await measure("a sidebar joins and leaves the shell", async () => {
    await page.evaluate(() => {
      const wrapper = document.createElement("div")
      wrapper.innerHTML =
        '<div data-slot="sidebar-gap" style="width:123px"></div>'
      document.getElementById("shell-content")?.append(wrapper)
    })
    await page.waitForFunction(
      () =>
        document.getElementById("shell-content")?.dataset.sidebarWidth === "123"
    )
    await page.evaluate(() =>
      document.querySelector('[data-slot="sidebar-gap"]')?.remove()
    )
    await page.waitForFunction(
      () =>
        document.getElementById("shell-content")?.dataset.sidebarWidth === "0"
    )
  })

  const initial = await readIconRenders(page)
  const hover = await measure("hover a File Tree row of 1,000", async () => {
    await page.mouse.move(40, 45)
    await page.waitForFunction(
      (before) =>
        Number(document.body.dataset.iconRenders) > before ||
        document.querySelector("[data-fluid-hover-active]"),
      {},
      initial
    )
  })
  hover.iconRenders = (await readIconRenders(page)) - initial

  const calendar = await page.$("[data-slot=calendar]")
  // Day Picker and React Aria both draw days as table cells.
  const day = await page.$("[data-slot=calendar] td")
  const select = await measure("select a day", () => page.click("#select"))
  select.retained = await page.evaluate(
    (root, cell) => Boolean(root?.isConnected && cell?.isConnected),
    calendar,
    day
  )

  const floated = await measure("a panel floats while an update waits", () =>
    page.evaluate(async () => {
      document.getElementById("wait")?.click()
      await new Promise((resolve) => setTimeout(resolve, 100))
      const shell = document.getElementById("waiting-shell")
      if (shell) shell.style.width = "390px"
      await new Promise((resolve) => setTimeout(resolve, 400))
    })
  )
  floated.isShown = await page.evaluate(
    () => document.getElementById("wait") !== null
  )
}

export function check(results) {
  const failures = []
  const insert = results["insert into the shell's content"]
  if (insert.editorReads > 1000)
    failures.push(
      `the editor read block ids ${insert.editorReads} times for 100 offsets`
    )
  if (insert.shellMeasurements !== 0)
    failures.push(
      `App Shell measured itself ${insert.shellMeasurements} times for an unrelated insert`
    )
  const hover = results["hover a File Tree row of 1,000"]
  if (hover.iconRenders !== 0)
    failures.push(`hovering a row re-rendered ${hover.iconRenders} icons`)
  if (!results["select a day"].retained)
    failures.push("selecting a day remounted the calendar")
  if (!results["a panel floats while an update waits"].isShown)
    failures.push("App Shell crashed as its panel started to float")
  return failures
}
