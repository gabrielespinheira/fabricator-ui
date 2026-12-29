// The Code Editor in a real browser, on the perf harness's bundler, so it
// needs no server: keys as in VS Code, find and replace, undo across changes
// from outside, line endings, input methods, and a first paint that sits on
// the pixels the engine will use.
//
// Run: bun registry/fabricator/__tests__/code-editor.browser.mjs [name…]
import { fileURLToPath } from "node:url"

import { bundleFixture, launchBrowser } from "./perf/harness.mjs"
import { buildStylesheet } from "./perf/stylesheet.mjs"

const only = process.argv.slice(2)
const isMac = process.platform === "darwin"
const MOD = isMac ? "Meta" : "Control"
const WORKERS = 4

const script = await bundleFixture(
  fileURLToPath(new URL("code-editor.browser.fixture.tsx", import.meta.url)),
  { minify: false }
)
const css = await buildStylesheet(script)

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The page of one test, with what they all do. */
function createDriver(page) {
  const driver = {
    page,
    show: async (scene) => {
      await page.evaluate((name) => window.show(name), scene)
      if (!scene.startsWith("first")) {
        await page.waitForSelector(".cm-content")
        await wait(60)
      }
    },
    /** A chord: `press("Mod", "d")`. */
    press: async (...keys) => {
      const names = keys.map((key) => (key === "Mod" ? MOD : key))
      const last = names.pop()
      for (const name of names) await page.keyboard.down(name)
      await page.keyboard.press(last)
      for (const name of names.reverse()) await page.keyboard.up(name)
      await wait(100)
    },
    type: async (text) => {
      await page.keyboard.type(text)
      await wait(30)
    },
    /** Puts the caret at a line and column, as a click would, or selects up to `end`. */
    at: async (line, column, end) => {
      await page.evaluate(
        (target) => {
          window.page.actions.reveal(target)
          window.page.actions.focus()
        },
        { line, column, endColumn: end }
      )
      await wait(30)
    },
    read: (key) => page.evaluate((name) => window.page[name], key),
    line: async (number) =>
      (await driver.read("value")).split(/\r?\n/)[number - 1],
    status: () =>
      page.$eval("[data-slot=code-editor-status]", ({ children }) => {
        // What the app and the problems say, then the items in a box of theirs.
        const all = [...children]
        const items = all.pop()
        return [...all, ...items.querySelectorAll("span, button")].map(
          (child) => child.textContent
        )
      }),
    count: async () => {
      await wait(100)
      return page.$eval("[role=status]", (element) => element.textContent)
    },
    focused: () =>
      page.evaluate(
        () =>
          document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent
      ),
  }
  return driver
}

/** Which lines both sides of a diff have stand at different heights, if any. */
const getDiffOff = (page) =>
  page.evaluate(() => {
    const [before, after] = [
      ...document.querySelectorAll(".cm-mergeView .cm-content"),
    ].map(
      (content) =>
        new Map(
          [...content.querySelectorAll(".cm-line")]
            .filter((line) => line.textContent.trim())
            .map((line) => [line.textContent, line.getBoundingClientRect().top])
        )
    )
    const shared = [...before.keys()].filter((text) => after.has(text))
    return [
      shared.length > 10,
      shared.filter((text) => Math.abs(before.get(text) - after.get(text)) > 1),
    ]
  })

const tests = {
  "types, and tells the app": async (
    { show, at, type, line, read, status },
    is
  ) => {
    await show("controlled")
    await at(4, 17)
    await type("0, 1")
    is(await line(4), "  const rows = [0, 1]")
    is(await read("changes"), 4)
    is(await status(), ["Ln 4, Col 21", "Spaces: 2", "LF", "TypeScript"])
  },

  "keeps a file's Windows line endings": async (
    { show, at, type, read, status },
    is
  ) => {
    await show("windows")
    await at(1, 1)
    await type("x")
    const value = await read("value")
    is(/[^\r]\n/.test(value), false)
    is(value.startsWith("ximport"), true)
    is((await status())[2], "CRLF")
  },

  "keeps undo and the caret across a change from outside": async (
    { show, at, type, press, page, line, status },
    is
  ) => {
    await show("controlled")
    await at(8, 3)
    await type("// ")
    // As a formatter does: every line in by two more, and one line on top.
    await page.evaluate(() =>
      window.page.setValue(
        `// top\n${window.page.value.replaceAll("  ", "    ")}`
      )
    )
    await wait(60)
    is((await status())[0], "Ln 9, Col 8")
    await press("Mod", "z")
    is(await line(8), "  // return toCsv(rows)")
    await press("Mod", "z")
    is(await line(8), "  return toCsv(rows)")
  },

  "gives a refused change back": async (
    { show, at, type, press, read, page, line },
    is
  ) => {
    await show("controlled")
    await at(4, 17)
    await type("1")
    await page.evaluate(() => {
      window.page.isRefusing = true
    })
    await type("2")
    is(await line(4), "  const rows = [1]")
    is(
      await page.$eval(".cm-content", (e) => e.innerText.includes("[12]")),
      false
    )
    await page.evaluate(() => {
      window.page.isRefusing = false
    })
    // What was refused is in no undo step.
    await press("Mod", "z")
    is(await line(4), "  const rows = []")
    is(await read("changes"), 3)
  },

  "indents, and lets go with Escape and Tab": async (
    { show, at, press, line, focused },
    is
  ) => {
    await show("controlled")
    await at(4, 9)
    await press("Shift", "ArrowDown")
    await press("Tab")
    is(await line(4), "    const rows = []")
    is(await line(5), "    for (const row of await load(account)) {")
    await press("Shift", "Tab")
    is(await line(4), "  const rows = []")
    // A tab inside the line goes to the next stop.
    await at(4, 8)
    await press("Tab")
    is(await line(4), "  const  rows = []")
    await press("Escape")
    await press("Tab")
    is(await focused(), "Language: TypeScript")
    await press("Tab")
    is(await focused(), "After")
  },

  "edits lines as VS Code does": async (
    { show, at, press, type, line },
    is
  ) => {
    await show("controlled")
    await at(4, 5)
    await press("Mod", "/")
    is(await line(4), "  // const rows = []")
    await press("Mod", "/")
    await press("Alt", "ArrowDown")
    is(await line(5), "  const rows = []")
    await press("Alt", "ArrowUp")
    is(await line(4), "  const rows = []")
    if (isMac) {
      await press("Shift", "Alt", "ArrowDown")
      is(await line(5), "  const rows = []")
      await press("Mod", "Shift", "k")
      is(await line(5), "  for (const row of await load(account)) {")
    }
    await at(5, 50)
    await press("Enter")
    await type("log(row)")
    is(await line(6), "    log(row)")
  },

  "edits in several places at once": async (
    { show, at, press, type, read, status },
    is
  ) => {
    await show("controlled")
    await at(4, 9, 13)
    await press("Mod", "d")
    is((await status())[0], "2 selections (8 characters selected)")
    await press("Mod", "Shift", "l")
    is((await status())[0], "3 selections (12 characters selected)")
    await type("list")
    is((await read("value")).match(/list/g)?.length, 3)
    is((await read("value")).includes("rows"), false)
    // The first one closes the suggestions.
    await press("Escape")
    await press("Escape")
    is((await status())[0]?.startsWith("Ln "), true)
  },

  "closes brackets around a selection": async (
    { show, at, type, line },
    is
  ) => {
    await show("controlled")
    await at(8, 10, 21)
    await type("(")
    is(await line(8), "  return (toCsv(rows))")
  },

  "finds, by case, word and pattern": async (
    { show, at, press, type, count, page, status, focused },
    is
  ) => {
    await show("controlled")
    await at(1, 1)
    await press("Mod", "f")
    is(await focused(), "Find")
    await type("row")
    is(await count(), "1 of 5")
    await press("Enter")
    is(await count(), "2 of 5")
    await press("Shift", "Enter")
    await press("Shift", "Enter")
    is(await count(), "5 of 5")
    await page.click("[aria-label='Match whole word']")
    is(await count(), "1 of 2")
    await page.click("[aria-label='Match whole word']")
    await page.click("[aria-label='Use regular expression']")
    await page.focus("[aria-label=Find]")
    // From where the last search was, the third "rows".
    await type("s\\b")
    is(await count(), "3 of 3")
    await type("(")
    is(await count(), "Invalid pattern")
    await press("Escape")
    is(await focused(), "invoices.ts")
    is((await status())[0]?.includes("selected"), true)
    is(await page.$("[data-slot=code-editor-find]"), null)
  },

  "keeps every line clear of the find bar": async (
    { show, at, press, type, page },
    is
  ) => {
    // By how much a line, by its text, is below the bar.
    const below = (text) =>
      page.evaluate((text) => {
        const lines = [...document.querySelectorAll(".cm-line")]
        const line = lines.findLast((line) => line.textContent.includes(text))
        const bar = document.querySelector("[role=search]")
        const end = bar?.getBoundingClientRect().bottom ?? 0
        return Math.round(line.getBoundingClientRect().top - end)
      }, text)
    const scroll = (top) =>
      page.evaluate((top) => {
        const scrollers = [
          ...document.querySelectorAll(".cm-mergeView, .cm-scroller"),
        ]
        const scroller = scrollers.find(
          (element) => element.scrollHeight > element.clientHeight + 1
        )
        // A short diff has nothing to scroll.
        if (scroller) scroller.scrollTop = top
      }, top)
    for (const scene of ["long", "diff-split", "diff-unified"]) {
      await show(scene)
      if (scene === "long") {
        // Under it, the caret's line moves down.
        await at(1, 1)
        await press("Mod", "f")
        is((await below("value1 ")) > 0, true)
        await press("Escape")
        // Anywhere else the code stays where it is.
        await at(9, 1)
        const before = await below("value9 ")
        await press("Mod", "f")
        const bar = await page.$eval(
          "[role=search]",
          (element) => element.getBoundingClientRect().bottom
        )
        is(Math.abs((await below("value9 ")) + bar - before) <= 1, true)
        await scroll(0)
        await wait(60)
        is((await below("value1 ")) > 0, true)
        // A match that would be under the bar comes out from it.
        await at(40, 1)
        await scroll(500)
        await press("Mod", "f")
        await type("value20 ")
        await wait(200)
        is((await below("value20 ")) >= 0, true)
        await press("Escape")
        continue
      }
      await at(1, 1)
      await press("Mod", "f")
      await scroll(0)
      await wait(60)
      const first = await page.evaluate(() => {
        const bar = document.querySelector("[role=search]")
        const { bottom } = bar.getBoundingClientRect()
        const tops = [...document.querySelectorAll(".cm-content")].map(
          (content) =>
            content.querySelector(".cm-line").getBoundingClientRect().top
        )
        return [tops.every((top) => top > bottom), new Set(tops).size]
      })
      is(first, [true, 1])
      await press("Escape")
    }
  },

  "finds what is selected, inside the selection": async (
    { show, at, press, count, page, type },
    is
  ) => {
    await show("controlled")
    await at(4, 9, 13)
    await press("Mod", "f")
    is(await count(), "1 of 3")
    await press("Escape")
    await page.evaluate(() =>
      window.page.actions.reveal({ line: 1, endLine: 4, endColumn: 9 })
    )
    await press("Mod", "f")
    await page.click("[aria-label='Find in selection']")
    await page.focus("[aria-label=Find]")
    await press("Mod", "a")
    await type("rows")
    is(await count(), "1 of 1")
  },

  "replaces one, then all, in one undo step": async (
    { show, at, press, type, read, page, count, line },
    is
  ) => {
    await show("controlled")
    await at(1, 1)
    if (isMac) await press("Alt", "Mod", "f")
    else await press("Control", "h")
    await type("rows")
    await page.focus("[aria-label='Replace with']")
    await type("list")
    await press("Enter")
    is(await line(4), "  const list = []")
    is(await count(), "1 of 2")
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((button) => button.textContent === "Replace all")
        .click()
    )
    is((await read("value")).includes("rows"), false)
    await page.focus(".cm-content")
    await press("Mod", "z")
    is((await read("value")).match(/rows/g)?.length, 2)
  },

  "goes to a line": async ({ show, at, press, type, status, focused }, is) => {
    await show("long")
    await at(1, 1)
    await press("Control", "g")
    await type("212:7")
    await press("Enter")
    is((await status())[0], "Ln 212, Col 7")
    is(await focused(), "invoices.ts")
    await press("Control", "g")
    await type("3")
    await press("Escape")
    is((await status())[0], "Ln 212, Col 7")
  },

  "saves with the file's text": async ({ show, at, type, press, read }, is) => {
    await show("windows")
    await at(1, 1)
    await type("//")
    await press("Mod", "s")
    is((await read("saved"))?.startsWith("//import"), true)
    is((await read("saved"))?.includes("\r\n"), true)
  },

  "takes text from an input method": async (
    { show, at, page, line, press },
    is
  ) => {
    await show("controlled")
    await at(4, 17)
    const client = await page.createCDPSession()
    for (const text of ["に", "にh", "にほ", "にほん"]) {
      await client.send("Input.imeSetComposition", {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      })
      await wait(100)
    }
    await client.send("Input.insertText", { text: "日本" })
    await wait(40)
    is(await line(4), "  const rows = [日本]")
    await press("Mod", "z")
    is(await line(4), "  const rows = []")
  },

  "only reads when it's read-only": async (
    { show, at, type, press, page, read, count },
    is
  ) => {
    await show("controlled")
    await page.evaluate(() => window.page.setProps({ readOnly: true }))
    await wait(60)
    await at(4, 9, 13)
    await type("x")
    is((await read("value")).includes("rows"), true)
    is(await read("changes"), 0)
    await press("Mod", "f")
    is(await count(), "1 of 3")
    is(await page.$("[aria-label=Replace]"), null)
    is(
      await page.$eval(".cm-content", (e) => [
        e.getAttribute("aria-readonly"),
        e.getAttribute("contenteditable"),
        e.tabIndex,
      ]),
      ["true", "false", 0]
    )
  },

  "shares a document between two editors": async (
    { show, at, type, press, page },
    is
  ) => {
    await show("documents")
    const first = (name) =>
      page.$eval(`.${name} .cm-line`, (element) => element.textContent)
    await at(1, 1)
    await type("// ")
    is(await first("two"), '// import { toCsv } from "./csv"')
    await page.focus(".two .cm-content")
    await press("Mod", "z")
    is(await first("one"), 'import { toCsv } from "./csv"')
    is(await page.evaluate(() => window.page.files[0].isDirty), false)
  },

  "comes back to where you were in a file": async (
    { show, at, page, status },
    is
  ) => {
    await show("documents")
    const open = async (index) => {
      // In one frame: the other file is never seen without its colours.
      const seen = await page.evaluate(
        (next) =>
          new Promise((resolve) => {
            window.page.setProps({ index: next })
            requestAnimationFrame(() => {
              const editor = document.querySelector(".one")
              resolve([
                editor.querySelector("[data-slot=code-editor-preview]") !==
                  null,
                editor.querySelector(".cm-line [data-token]") !== null,
              ])
            })
          }),
        index
      )
      await wait(60)
      return seen
    }
    await open(1)
    await at(200, 4)
    // Where its line is on the page: what a person would notice moving.
    const place = () =>
      page.evaluate(() => {
        const line = [...document.querySelectorAll(".one .cm-line")].find(
          (element) => element.textContent.startsWith("const value200 ")
        )
        return line && Math.round(line.getBoundingClientRect().top)
      })
    const before = await place()
    is(typeof before, "number")
    is(await open(0), [false, true])
    is((await status())[0], "Ln 1, Col 1")
    is(await open(1), [false, true])
    is((await status())[0], "Ln 200, Col 4")
    is(await place(), before)
  },

  "draws the first paint where the engine will": async ({ show, page }, is) => {
    for (const scene of ["first", "first-plain", "first-wrapped"]) {
      await show(scene)
      await page.waitForSelector("[data-slot=code-editor-preview]")
      // The first six lines that aren't blank, by the box their text takes.
      const measure = (selector, numbers, bars) =>
        page.evaluate(
          ([lines, gutter, changes]) => {
            const place = (range) => {
              const { left, top, width } = range.getBoundingClientRect()
              return [left, top, width]
            }
            /** Where each line of an element is, one text or many elements. */
            const getLines = (element) => {
              const range = document.createRange()
              const { firstChild } = element
              const isText = firstChild?.nodeType === Node.TEXT_NODE
              if (!isText || !element.textContent.includes("\n")) {
                range.selectNodeContents(element)
                return [{ text: element.textContent, range }]
              }
              let at = 0
              return element.textContent.split("\n").map((text) => {
                const range = document.createRange()
                range.setStart(firstChild, at)
                range.setEnd(firstChild, at + text.length)
                at += text.length + 1
                return { text, range }
              })
            }
            const read = (selector) =>
              [...document.querySelectorAll(selector)].flatMap(getLines)
            const text = read(lines)
              .filter((line) => line.text.trim())
              .slice(0, 6)
              .map(({ range }) => place(range))
            const number = read(gutter).find((line) => line.text === "3")
            const change = document.querySelector(changes)
            const bar = change?.getBoundingClientRect()
            return {
              text,
              number: number ? place(number.range) : null,
              bar: bar && [bar.left, bar.top, bar.width, bar.height],
            }
          },
          [selector, numbers, bars]
        )
      const before = await measure(
        "[data-slot=code-editor-preview] .cn-code-editor-line",
        "[data-slot=code-editor-preview] .text-end",
        "[data-slot=code-editor-preview] [data-change]"
      )
      const height = await page.$eval(
        "[data-slot=code-editor]",
        (element) => element.offsetHeight
      )
      await page.focus("[data-slot=code-editor-preview]")
      await page.evaluate(() => window.page.release())
      await page.waitForSelector(".cm-content")
      await wait(80)
      const after = await measure(
        ".cm-line",
        ".cm-code-numbers [data-slot=code-editor-line-number]",
        ".cm-code-change"
      )
      // Within a third of a pixel, everywhere.
      const flat = [before, after].map((found) =>
        [...found.text, found.number ?? [], found.bar].flat()
      )
      is(flat[1].length, flat[0].length)
      is(
        flat[1].filter(
          (value, index) => Math.abs(value - flat[0][index]) > 0.3
        ),
        []
      )
      is(
        await page.evaluate(() =>
          document.activeElement.className.includes("cm-content")
        ),
        true
      )
      is(
        await page.$eval("[data-slot=code-editor]", (e) => e.offsetHeight),
        height
      )
    }
  },

  "runs commands by name": async (
    { show, at, press, type, page, line, read, focused },
    is
  ) => {
    await show("controlled")
    await at(4, 1)
    await press("F1")
    await page.waitForSelector("[cmdk-input]")
    await wait(80)
    const list = () =>
      page.$$eval("[cmdk-item]", (items) =>
        items.map((item) => item.firstChild.textContent)
      )
    const all = await list()
    is(all[0], "Open file…")
    is(all.includes("Fold all"), true)
    // Nothing on this page asks an agent, and there is no diff.
    is(all.includes("Ask about the selection"), false)
    is(all.includes("Next change"), false)
    await type("toggle line")
    is((await list())[0], "Toggle line comment")
    await press("Enter")
    await wait(250)
    is(await line(4), "  // const rows = []")
    is(await focused(), "invoices.ts")
    // A command that opens something hands focus on to it.
    await press("F1")
    await page.waitForSelector("[cmdk-input]")
    await wait(80)
    await type("go to line")
    await press("Enter")
    await wait(250)
    is(await focused(), "Line, or line and column")
    await press("Escape")
    await press("F1")
    await page.waitForSelector("[cmdk-input]")
    await wait(80)
    await press("Enter")
    is(await read("saved"), "opened")
  },

  "keeps marks and components on their lines": async (
    { show, at, press, type, page, line, focused },
    is
  ) => {
    await show("marks")
    const look = () =>
      page.evaluate(() => {
        const texts = (selector) =>
          [...document.querySelectorAll(selector)].map((e) => e.textContent)
        const widget = document.querySelector(
          "[data-slot=code-editor-widget][data-place=below]"
        )
        return {
          lines: texts(".cm-line[data-tone=warning]").length,
          words: texts(".cm-line [data-tone=destructive]").join(""),
          above: widget?.parentElement.previousElementSibling.textContent,
          end: document.querySelector(".cm-line")?.textContent,
        }
      })
    const first = await look()
    is(first, {
      lines: 3,
      words: "toCsv",
      above: "export async function exportInvoices(account: string) {",
      end: 'import { toCsv } from "./csv"by Ada',
    })
    await at(1, 1)
    await press("Enter")
    await press("ArrowUp")
    await type("// top")
    const moved = await look()
    is([moved.lines, moved.words, moved.above], [3, "toCsv", first.above])
    // Typing in a component is its own, and the code doesn't hear of it.
    await page.focus("[aria-label=Reply]")
    await type("why?")
    is(await page.$eval("[aria-label=Reply]", (e) => e.value), "why?")
    is(await focused(), "Reply")
    is(await line(1), "// top")
    await page.evaluate(() => window.page.setProps({ line: 6 }))
    await wait(50)
    is((await look()).above, "  for (const row of await load(account)) {")
    await page.evaluate(() => window.page.setProps({ isOn: false }))
    await wait(50)
    is((await look()).lines, 0)
    is(await page.$("[data-slot=code-editor-widget]"), null)
  },

  "reads the file in the language picked": async (
    { show, press, type, page, read, status, focused },
    is
  ) => {
    await show("controlled")
    const label = async () => (await status()).at(-1)
    const lit = () =>
      page.$eval(
        "[data-slot=combobox-list] [data-highlighted]",
        (element) => element.textContent
      )
    const open = async () => {
      await page.click("[data-slot=code-editor-language]")
      await page.waitForSelector("[data-slot=combobox-list] [data-highlighted]")
      await wait(100)
    }
    await page.evaluate(() => {
      window.page.setProps({
        onLanguageChange: (name) => window.page.heard.push(name),
      })
    })
    const before = await read("value")
    // The press that loads the list opens it on the language in use, in view.
    await open()
    is(await lit(), "TypeScript")
    is(
      await page.$eval("[data-slot=combobox-list]", (list) => {
        const box = list.getBoundingClientRect()
        const item = list
          .querySelector("[data-highlighted]")
          .getBoundingClientRect()
        return item.top >= box.top - 1 && item.bottom <= box.bottom + 1
      }),
      true
    )
    await type(".py")
    await wait(60)
    is(await lit(), "Python")
    await press("Enter")
    await page.waitForFunction(
      () => !document.querySelector("[data-slot=combobox-list]")
    )
    is(await label(), "Python")
    is(await focused(), "Language: Python")
    is(await read("heard"), ["python"])
    is(await read("value"), before)
    // Escape leaves it, and the app's own answer wins over the pick.
    await open()
    is(await lit(), "Python")
    await press("Escape")
    is(await label(), "Python")
    await page.evaluate(() => window.page.setProps({ language: "json" }))
    await wait(100)
    is(await label(), "JSON")
    await page.evaluate(() => window.page.setProps({}))
    await wait(100)
    is(await label(), "TypeScript")
  },

  "settles merge conflicts": async (
    { show, press, page, read, focused },
    is
  ) => {
    await show("conflicts")
    await wait(100)
    const names = () =>
      page.$$eval("[data-slot=code-editor-conflict] button", (buttons) =>
        buttons.map((button) => button.textContent)
      )
    const click = (label, index = 0) =>
      page.evaluate(
        ([text, at]) =>
          [
            ...document.querySelectorAll(
              "[data-slot=code-editor-conflict] button"
            ),
          ]
            .filter((button) => button.textContent === text)
            .at(at)
            .click(),
        [label, index]
      )
    is(await names(), [
      "Use HEAD",
      "Use feature/b",
      "Keep both",
      "Use HEAD",
      "Use feature/b",
      "Keep both",
    ])
    is(await read("changes"), 2)
    // Nothing covers a button's start: the gutter stays over what scrolls by.
    is(
      await page.$$eval(
        "[data-slot=code-editor-conflict] button",
        (buttons) =>
          buttons.filter((button) => {
            const { left, top, height } = button.getBoundingClientRect()
            const at = document.elementFromPoint(left + 2, top + height / 2)
            return !button.contains(at)
          }).length
      ),
      0
    )
    // The markers don't cost the rest of the file its colours.
    is(
      await page.$$eval(
        ".cm-line",
        (lines) =>
          lines
            .find((line) => line.textContent.startsWith("export function"))
            .querySelectorAll("[data-token]").length > 2
      ),
      true
    )
    const text = await read("value")
    await click("Use feature/b")
    await wait(80)
    is((await read("value")).split("\n").slice(0, 4), [
      "export const a = 1",
      'export const b = "theirs"',
      "export const c = 2",
      "export const d = 3",
    ])
    is(await read("changes"), 1)
    is((await names()).length, 3)
    is(await focused(), "values.ts")
    await press("Mod", "z")
    await wait(50)
    is(await read("value"), text)
    is(await read("changes"), 2)
    await click("Keep both", 1)
    await wait(80)
    is(
      (await read("value")).includes(
        "e = 1\nexport const e = 2\nexport function"
      ),
      true
    )
  },

  ...Object.fromEntries(
    ["split", "unified"].map((view) => [
      `edits, reverts and steps through a ${view} diff`,
      async (
        { show, at, press, type, page, line, read, status, focused },
        is
      ) => {
        await show(`diff-${view}`)
        const look = () =>
          page.evaluate(() => {
            const editor = document.querySelector(".cm-merge-b") ?? document
            const count = (root, selector) =>
              root.querySelectorAll(selector).length
            return {
              removed: count(document, ".cm-content .cm-code-removed"),
              added: count(editor, ".cm-content .cm-code-added"),
              folds: count(editor, "[data-slot=code-editor-unchanged]"),
              words: [
                ...document.querySelectorAll(".cm-content .cm-code-word"),
              ].map((e) => e.textContent),
            }
          })
        const first = await look()
        is(first, { removed: 2, added: 2, folds: 3, words: ["0", "1"] })
        // Both sides of a split diff open together.
        await page.evaluate(() => {
          const row = document.querySelector(
            "[data-slot=code-editor-unchanged]"
          )
          row.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
        })
        await wait(60)
        is(
          await page.$$eval(
            "[data-slot=code-editor-unchanged]",
            (e) => e.length
          ),
          view === "split" ? 4 : 2
        )
        await at(1, 1)
        await press("Alt", "F5")
        is((await status())[0], "Ln 10, Col 1")
        await press("Alt", "F5")
        is((await status())[0], "Ln 20, Col 1")
        await press("Alt", "F5")
        is((await status())[0], "Ln 30, Col 1")
        await press("Alt", "F5")
        is((await status())[0], "Ln 10, Col 1")
        await press("Shift", "Alt", "F5")
        is((await status())[0], "Ln 30, Col 1")

        // An edit is a change; undo takes it away.
        await at(12, 1)
        await type("x")
        is((await look()).added, 3)
        await press("Mod", "z")
        is((await look()).added, 2)

        // Each change goes back, the last one with the file as it was.
        for (const number of [30, 20, 10]) {
          await at(number, 1)
          await page.evaluate(() => window.page.actions.run("revertChange"))
          await wait(30)
        }
        is((await read("value")).split("\n").length, 40)
        is(await line(10), "const v10 = 0")
        is(await line(20), "const v20 = 0")
        const { removed, added } = await look()
        is([removed, added], [0, 0])
        await press("Mod", "z")
        is(await line(10), "const v10 = 1")
        is(await focused(), "values.ts")
      },
    ])
  ),

  "keeps or undoes what an agent proposes": async (
    { show, at, press, type, page, line, read, status },
    is
  ) => {
    await show("proposal")
    await page.waitForSelector("[data-slot=code-editor-proposal]")
    await wait(100)
    const parts = () =>
      page.$$eval("[data-slot=code-editor-proposal-part]", (e) => e.length)
    const bar = () =>
      page.$eval("[data-slot=code-editor-proposal]", (e) =>
        e.innerText.split("\n")
      )
    const click = (label, index = 0) =>
      page.evaluate(
        (name, at) =>
          [...document.querySelectorAll("button")]
            .filter((e) => e.textContent === name)
            .at(at)
            .click(),
        label,
        index
      )
    is(await parts(), 3)
    is(await bar(), ["3 changes from Claude", "Undo all", "Keep all"])
    // Nothing is in the file until it's kept.
    is(await read("value"), "")
    const added = () =>
      page.$$eval(".cm-code-drawn.cm-code-added", (e) =>
        e.map((one) => one.textContent.replaceAll("\u200b", ""))
      )
    is(await added(), [
      "export async function exportCsv(account: string) {",
      "  if (!account) return null",
      "    rows.push(row.id)",
      "  const file = toCsv(rows)",
      "  return file",
    ])

    await click("Keep", 0)
    await wait(80)
    is(await line(3), "export async function exportCsv(account: string) {")
    is(await line(4), "  if (!account) return null")
    is(await parts(), 2)

    // By key, in the part the caret is in; the caret goes on to the next.
    await at(7, 5)
    await press("Mod", "Enter")
    await wait(80)
    is(await line(7), "    rows.push(row.id)")
    is(await parts(), 1)
    is((await status())[0].startsWith("Ln 9"), true)
    is(await read("heard"), [])
    // A line typed over the last one moves it.
    await at(1, 1)
    await type("// top")
    await press("Enter")
    await click("Undo", 0)
    await wait(80)
    is(await line(10), "  return toCsv(rows)")
    is(await parts(), 0)
    is(await page.$("[data-slot=code-editor-proposal]"), null)
    is(await read("heard"), [{ kept: 2, undone: 1 }])
  },

  "draws a proposal as it's written": async (
    { show, press, page, read },
    is
  ) => {
    await show("proposal")
    await page.waitForSelector("[data-slot=code-editor-proposal]")
    const whole = await read("proposed")
    const write = async (props) => {
      await page.evaluate((next) => window.page.setProps(next), props)
      await wait(80)
    }
    const bar = () =>
      page.$eval("[data-slot=code-editor-proposal]", (e) =>
        e.innerText.split("\n")
      )
    const removed = () =>
      page.$$eval(".cm-line.cm-code-removed", (e) => e.length)
    // Halfway: the lines not reached yet stay as they are.
    await write({
      text: whole.slice(0, whole.indexOf("rows.push")),
      isStreaming: true,
    })
    is(await bar(), ["Claude is writing"])
    is(await removed(), 1)
    is(
      await page.$$eval(
        "[data-slot=code-editor-proposal-part]",
        (e) => e.length
      ),
      0
    )
    await write({ text: whole })
    is(await bar(), ["3 changes from Claude", "Undo all", "Keep all"])
    await page.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((e) => e.textContent === "Keep all")
        .click()
    )
    await wait(80)
    is(await read("value"), whole)
    is(await read("heard"), [{ kept: 3, undone: 0 }])
    // One undo step.
    await press("Mod", "z")
    is((await read("value")).includes("exportInvoices"), true)
    is((await read("value")).includes("row.id"), false)
  },

  "suggests what comes next": async (
    { show, at, press, type, page, line, read, status },
    is
  ) => {
    await show("assisted")
    const ghost = () =>
      page.$$eval(".cm-code-suggestion", (e) => e.map((one) => one.textContent))
    const suggest = (text) =>
      page.evaluate((next) => {
        window.page.suggestion = next
      }, text)
    await at(4, 18)
    await suggest("\n  const total = rows.length")
    await type(" ")
    await wait(200)
    is(await ghost(), ["  const total = rows.length"])
    const [asked] = await read("heard")
    is(asked.slice(2), [{ line: 4, column: 19 }, "TypeScript"])
    // Taking one asks for the next, which this time has nothing to say.
    await suggest(null)
    await press("Tab")
    is(await line(5), "  const total = rows.length")
    is((await status())[0], "Ln 5, Col 28")
    is(await ghost(), [])

    // Typed through, taken by the word, and turned down.
    await suggest(" + rows.length / 2")
    await press("Alt", "\\")
    await wait(150)
    is(await ghost(), [" + rows.length / 2"])
    await type(" +")
    is(await ghost(), [" rows.length / 2"])
    await press(isMac ? "Meta" : "Control", "ArrowRight")
    is(await line(5), "  const total = rows.length + rows")
    is(await ghost(), [".length / 2"])
    await press("Escape")
    is(await ghost(), [])
    await press("Tab")
    is((await line(5)).trimEnd(), "  const total = rows.length + rows")
    // Its undo is the text's.
    await suggest(null)
    await press("Mod", "z")
    is((await line(5)).startsWith("  const total = rows.length"), true)
  },

  "asks about what is selected": async (
    { show, at, press, type, page, read },
    is
  ) => {
    await show("assisted")
    await at(8, 10, 15)
    await page.waitForSelector("[data-slot=code-editor-ask] button")
    await page.click("[data-slot=code-editor-ask] button")
    is(await read("heard"), [
      {
        text: "toCsv",
        from: { line: 8, column: 10 },
        to: { line: 8, column: 15 },
        filename: "invoices.ts",
        language: "TypeScript",
      },
    ])
    // With nothing selected, its key asks about the line.
    await at(4, 3)
    await wait(300)
    is(await page.$("[data-slot=code-editor-ask] button"), null)
    await press("Mod", "l")
    const [, asked] = await read("heard")
    is([asked.text, asked.from.line], ["  const rows = []", 4])
    // What find selects on the way isn't asked about.
    await press("Mod", "f")
    await type("rows")
    await wait(400)
    is(await page.$("[data-slot=code-editor-ask] button"), null)
  },

  "shows what a checker found": async (
    { show, at, press, type, page, read, status },
    is
  ) => {
    await show("problems")
    await wait(100)
    const rows = () =>
      page.$$eval("[data-slot=code-editor-problem]", (e) =>
        e.map((one) =>
          one.innerText.replaceAll("\n", " ").replaceAll(/\s+/g, " ")
        )
      )
    const first =
      "Warning: Variable 'rows' implicitly has type 'any[]'. ts(7034) Ln 4, Col 9"
    is(await rows(), [
      first,
      "Error: Expected 2 arguments, but got 1. ts(2554) Ln 8, Col 10",
    ])
    is((await status())[0], "11")
    is(
      await page.$$eval(".cm-lintRange", (e) =>
        e.map((one) => one.textContent)
      ),
      ["rows", "toCsv"]
    )
    // They move with the text, and the parent's next render leaves them there.
    await at(1, 1)
    await press("Enter")
    await wait(60)
    is((await rows())[1].endsWith("Ln 9, Col 10"), true)
    await page.click("[data-slot=code-editor-problem]")
    is((await status())[1], "Ln 5, Col 13 (4 selected)")
    await press("F8")
    is((await status())[1].startsWith("Ln 9, Col 1"), true)
    is(
      await page.$eval(".cm-announced", (e) => e.textContent),
      "Error: Expected 2 arguments, but got 1."
    )
    // Its message and its fix, under the pointer.
    const word = await page.$$(".cm-lintRange")
    await word[1].hover()
    await page.waitForSelector(".cm-tooltip-hover .cm-diagnosticAction")
    await page.click(".cm-tooltip-hover .cm-diagnosticAction")
    is(await read("heard"), ["added"])
    // The code stays where it is as they come and go.
    const place = () =>
      page.$eval(".cm-line", (e) => e.getBoundingClientRect().left)
    const before = await place()
    await page.evaluate(() => window.page.setProps({ isOn: false }))
    await wait(60)
    is(await place(), before)
    is(await rows(), [])
    is(
      await page.$eval("[data-slot=code-editor-problems]", (e) => e.innerText),
      "No problems"
    )
  },

  "works with a language server": async (
    { show, at, press, type, page, line, read, status },
    is
  ) => {
    await show("server")
    await wait(200)
    const text = (selector) =>
      page.$$eval(selector, (e) =>
        e.map((one) => one.innerText.replaceAll(/\s+/g, " ").trim())
      )
    is(await text("[data-slot=code-editor-problem]"), [
      "Warning: Implicitly has type 'any[]'. ts(7034) Ln 4, Col 9",
    ])

    // Documentation, with nothing the server wrote running.
    const box = await page.evaluate(() => {
      const [line] = [...document.querySelectorAll(".cm-line")].filter((e) =>
        e.textContent.includes("return toCsv")
      )
      const range = document.createRange()
      range.selectNodeContents(line)
      const { left, top, width } = range.getBoundingClientRect()
      return [left + (width * 11) / line.textContent.length, top + 8]
    })
    await page.mouse.move(...box)
    await page.waitForSelector(".cm-lsp-documentation")
    is(await text(".cm-lsp-documentation"), [
      "function toCsv(rows: Row[]): string Writes rows as a file. Docs Bad",
    ])
    is(
      await page.$$eval(
        ".cm-lsp-documentation :is(img, script, a:not([href^=https]))",
        (e) => e.length
      ),
      0
    )
    is(await read("saved"), null)
    is(
      await page.$eval(
        ".cm-lsp-documentation pre",
        (e) => e.querySelectorAll("[class]").length > 3
      ),
      true
    )

    // Names as you type, and what a call takes.
    await at(9, 2)
    await press("Enter")
    await type("toCs")
    await page.waitForSelector(".cm-tooltip-autocomplete")
    await wait(150)
    is(
      (await text(".cm-tooltip-autocomplete li"))[0].startsWith("toCsvFile"),
      true
    )
    await press("Enter")
    is(await line(10), "toCsvFile")
    await type("(")
    await page.waitForSelector(".cm-lsp-signature-tooltip")
    is(await text(".cm-lsp-active-parameter"), ["rows: Row[]"])

    // A new name, here and in a file that isn't open.
    await at(8, 11)
    await press("F2")
    await page.waitForSelector("[data-slot=code-editor-rename]")
    await type("write")
    await press("Enter")
    await wait(150)
    is(await line(1), 'import { write } from "./csv"')
    is(await line(8), "  return write(rows)")
    is((await read("heard")).find(Array.isArray), [
      {
        uri: "file:///shop/csv.ts",
        edits: [
          {
            from: { line: 2, column: 17 },
            to: { line: 2, column: 22 },
            text: "write",
          },
        ],
      },
    ])
    await press("Mod", "z")

    // Every use of it, then where it's from, in another tab.
    await press("Shift", "F12")
    await page.waitForSelector(".cm-lsp-reference-panel")
    is((await text(".cm-lsp-reference")).length, 2)
    await press("Escape")
    await press("F12")
    await wait(300)
    is((await status())[0], "Ln 2, Col 17")
  },

  "keeps its place as a diff gets too narrow to split": async (
    { show, at, page, status },
    is
  ) => {
    await show("diff-split")
    await at(30, 7)
    const isSplit = () =>
      page.evaluate(() => document.querySelector(".cm-mergeView") !== null)
    is(await isSplit(), true)
    await page.evaluate(() => window.page.setProps({ width: 500 }))
    await wait(120)
    is(await isSplit(), false)
    is((await status())[0], "Ln 30, Col 7")
    is(
      await page.evaluate(() =>
        document.activeElement.className.includes("cm-content")
      ),
      true
    )
  },

  "takes each type setting as VS Code does": async ({ show, page }, is) => {
    await show("controlled")
    const read = async (settings) => {
      await page.evaluate(
        (next) => window.page.setProps({ settings: next }),
        settings
      )
      await wait(40)
      return page.$eval(".cm-line", (element) => {
        const style = getComputedStyle(element)
        return {
          family: style.fontFamily.split(",")[0],
          size: style.fontSize,
          weight: style.fontWeight,
          features: style.fontFeatureSettings,
          variations: style.fontVariationSettings,
          leading: element.getBoundingClientRect().height,
          spacing: style.letterSpacing,
        }
      })
    }
    const theme = await read({})
    const pick = async (name, settings) => (await read(settings))[name]
    is(await pick("family", { fontFamily: "Fira Code" }), '"Fira Code"')
    is(
      await pick("family", { fontFamily: "'JetBrains Mono', Menlo" }),
      '"JetBrains Mono"'
    )
    is(await pick("size", { fontSize: 18 }), "18px")
    is(await pick("weight", { fontWeight: 300 }), "300")
    is(await pick("weight", { fontWeight: "bold" }), "700")
    is(await pick("features", { fontLigatures: "'ss01'" }), '"ss01"')
    is(await pick("features", { fontLigatures: false }), '"calt" 0, "liga" 0')
    is(await pick("variations", { fontVariations: "'wght' 380" }), '"wght" 380')
    is(await pick("spacing", { letterSpacing: 0.5 }), "0.5px")
    // Pixels from 8 up, a multiple under it, and 0 to work it out.
    is(await pick("leading", { fontSize: 14, lineHeight: 26 }), 26)
    is(await pick("leading", { fontSize: 14, lineHeight: 2 }), 28)
    is(await pick("leading", { fontSize: 14, lineHeight: 0 }), 21)
    // And back to the theme's when they go.
    is(await read({}), theme)
  },

  "takes each indent setting as VS Code does": async (
    { show, at, press, page, line, status },
    is
  ) => {
    const set = async (settings) => {
      await page.evaluate(
        (next) => window.page.setProps({ settings: next }),
        settings
      )
      await wait(40)
    }
    const indent = async () => (await status())[1]
    const tab = async () => {
      await at(1, 1)
      await press("Tab")
      const text = await line(1)
      await press("Mod", "z")
      return text.slice(0, text.search(/\S/))
    }
    // A file with tabs keeps them, whatever the settings say.
    await show("tabs")
    is(await indent(), "Tabs")
    is(await tab(), "\t")
    const width = () =>
      page.$$eval(".cm-line", (lines) => getComputedStyle(lines[1]).tabSize)
    is(await width(), "2")
    await set({ tabSize: 8 })
    is(await width(), "8")
    // Unless the file isn't asked.
    await set({ detectIndentation: false, tabSize: 4 })
    is(await indent(), "Spaces: 4")
    is(await tab(), "    ")
    await set({ detectIndentation: false, insertSpaces: false })
    is(await indent(), "Tabs")
    is(await tab(), "\t")
  },

  "takes each display setting as VS Code does": async (
    { show, at, press, type, page, line },
    is
  ) => {
    const set = async (settings, props = {}) => {
      await page.evaluate((next) => window.page.setProps(next), {
        settings,
        ...props,
      })
      await wait(60)
    }
    const count = (selector) =>
      page.$$eval(selector, (elements) => elements.length)
    const numbers = () =>
      page.$$eval(".cm-code-numbers .cm-gutterElement", (elements) =>
        elements
          .filter((element) => element.offsetHeight > 0)
          .slice(0, 10)
          .map((element) => element.textContent)
      )

    // The minimap is a setting, and one the app puts there itself is enough.
    const maps = () =>
      page.$$eval(
        "[data-slot=code-editor-minimap]",
        (all) => all.filter((map) => map.offsetWidth > 0).length
      )
    await show("auto")
    is(await maps(), 0)
    await show("mapped")
    is(await maps(), 1)
    await show("nested")
    is(await maps(), 1)
    await set({ minimap: true })
    is(await maps(), 1)
    await set({})
    await at(4, 3)
    is((await numbers()).slice(0, 3), ["1", "2", "3"])
    await set({ lineNumbers: "relative" })
    is((await numbers()).slice(0, 6), ["3", "2", "1", "4", "1", "2"])
    await set({ lineNumbers: "interval" })
    is((await numbers()).join("|"), "|||4||||||10")
    await set({ lineNumbers: "off" })
    is(await count(".cm-code-numbers"), 0)

    is(
      [await count(".cm-activeLine"), await count(".cm-activeLineGutter")],
      [1, 0]
    )
    await set({ lineHighlight: "gutter" })
    is(await count(".cm-activeLine"), 0)
    is((await count(".cm-activeLineGutter")) > 0, true)
    await set({ lineHighlight: "all" })
    is(await count(".cm-activeLine"), 1)
    is((await count(".cm-activeLineGutter")) > 0, true)
    await set({ lineHighlight: "none" })
    is(
      [await count(".cm-activeLine"), await count(".cm-activeLineGutter")],
      [0, 0]
    )

    // Each ruler stands right after its column.
    await set({ rulers: [10, 40] })
    is(
      await page.evaluate(() => {
        // The longest line, as Safari rounds the box of a single character.
        const [line] = [...document.querySelectorAll(".cm-line")]
          .filter((element) => /^[\x20-\x7e]+$/.test(element.textContent))
          .toSorted((a, b) => b.textContent.length - a.textContent.length)
        const range = document.createRange()
        range.selectNodeContents(line)
        const { left, width } = range.getBoundingClientRect()
        const column = width / line.textContent.length
        return [...document.querySelectorAll(".cm-code-ruler")].map(
          (ruler) =>
            Math.round(
              ((ruler.getBoundingClientRect().left - left) / column) * 10
            ) / 10
        )
      }),
      [10, 40]
    )

    /** Whether the long line wraps, whether the code scrolls, and its columns. */
    const wrap = async (settings) => {
      await set(settings)
      return page.evaluate(() => {
        const long = [...document.querySelectorAll(".cm-line")].find(
          (element) => element.textContent.includes("a long line")
        )
        const { scrollWidth, clientWidth } =
          document.querySelector(".cm-scroller")
        const pen = document.createElement("canvas").getContext("2d")
        const { fontWeight, fontSize, fontFamily, paddingRight } =
          getComputedStyle(long)
        pen.font = `${fontWeight} ${fontSize} ${fontFamily}`
        const width = pen.measureText("0").width
        const room = long.clientWidth - Number.parseFloat(paddingRight)
        return {
          wraps:
            long.offsetHeight >
            1.5 * document.querySelector(".cm-line").offsetHeight,
          scrolls: scrollWidth > clientWidth + 1,
          columns: Math.round((10 * room) / width) / 10,
        }
      })
    }
    const off = await wrap({ wordWrap: "off" })
    is([off.wraps, off.scrolls], [false, true])
    const on = await wrap({ wordWrap: "on" })
    is([on.wraps, on.scrolls, on.columns < 80], [true, false, true])
    const short = await wrap({ wordWrap: "wordWrapColumn", wordWrapColumn: 40 })
    is([short.wraps, short.scrolls, short.columns], [true, false, 40])
    // A column past the edge scrolls there; bounded stops at the edge.
    const long = await wrap({ wordWrap: "wordWrapColumn", wordWrapColumn: 110 })
    is([long.wraps, long.scrolls, long.columns], [true, true, 110])
    const bounded = await wrap({ wordWrap: "bounded", wordWrapColumn: 110 })
    is(
      [bounded.wraps, bounded.scrolls, bounded.columns],
      [true, false, on.columns]
    )
    is((await wrap({ wordWrap: "bounded", wordWrapColumn: 40 })).columns, 40)

    await set({})
    is((await count(".cm-code-indent")) > 0, true)
    await set({ indentGuides: false })
    is(await count(".cm-code-indent"), 0)

    is(await count(".cm-code-bracket-0"), 0)
    await set({ bracketPairColors: true })
    is(
      await page.$$eval(".cm-line", (lines) =>
        ["class Store {", "  add(name: string) {", "    if (name) {"].map(
          (text) =>
            [
              ...lines
                .find((e) => e.textContent === text)
                .querySelectorAll("[class*=cm-code-bracket]"),
            ]
              .map((e) => `${e.textContent}${e.className.at(-1)}`)
              .join(" ")
        )
      ),
      ["{0", "(1 )1 {1", "(2 )2 {2"]
    )
    // Each depth in its own colour, over the one the syntax gives a bracket.
    is(
      await page.evaluate(() => {
        const colors = [0, 1, 2].map((depth) => {
          const mark = document.querySelector(`.cm-code-bracket-${depth}`)
          const inner = mark.querySelector("code-token") ?? mark
          return getComputedStyle(inner).color
        })
        return new Set(colors).size
      }),
      3
    )

    is(await count(".cm-code-folds"), 1)
    await set({ folding: false })
    is(await count(".cm-code-folds"), 0)

    // Sticky: the class, the method and the `if` stay over their lines.
    const scrollDown = () =>
      page.evaluate(() =>
        document.querySelector(".cm-scroller").scrollTo(0, 500)
      )
    await set({ stickyScroll: true })
    await scrollDown()
    await wait(80)
    is(
      await page.$$eval("[data-slot=code-editor-sticky] [data-line]", (rows) =>
        rows.map((row) => row.dataset.line)
      ),
      ["1", "4", "5"]
    )
    const bottom = () =>
      page.evaluate(() => {
        const scroller = document.querySelector(".cm-scroller")
        scroller.scrollTo(0, 1e6)
        const top = Math.round(
          scroller.scrollTop + scroller.clientHeight - scroller.scrollHeight
        )
        const lines = document.querySelectorAll(".cm-line")
        const last = lines[lines.length - 1].getBoundingClientRect().bottom
        return [
          top,
          Math.round(scroller.getBoundingClientRect().bottom - last) > 200,
        ]
      })
    await set({ scrollPastEnd: false })
    await wait(60)
    is((await bottom())[1], false)
    await set({ scrollPastEnd: true })
    await bottom()
    await wait(60)
    is((await bottom())[1], true)

    // Spaces and tabs, where each says.
    await show("tabs")
    const drawn = async (where) => {
      await set({ whitespace: where })
      return page.$$eval(".cm-line", (lines) => [
        lines[1].querySelectorAll(".cm-code-tab").length,
        lines[1].querySelectorAll(".cm-code-space").length,
      ])
    }
    await at(1, 1)
    is(await drawn("none"), [0, 0])
    is(await drawn("all"), [1, 4])
    is(await drawn("boundary"), [1, 3])
    is(await drawn("trailing"), [0, 1])
    is(await drawn("selection"), [0, 0])
    await at(2, 1, 9)
    is(await drawn("selection"), [1, 1])

    // Off, a bracket is one key, and words aren't offered.
    await set({ closeBrackets: false, suggestions: false })
    await at(1, 1)
    await type("(")
    is((await line(1)).startsWith("(function"), true)
    await type("retu")
    await wait(300)
    is(await count(".cm-tooltip-autocomplete"), 0)
    await set({})
    await type("r")
    await page.waitForSelector(".cm-tooltip-autocomplete")

    // A screen reader's mode has the text and nothing in its way.
    await set({
      accessibilitySupport: "on",
      stickyScroll: true,
      wordWrap: "on",
    })
    is(await count(".cm-code-folds"), 0)
    is(await count(".cm-lineWrapping"), 0)
    is(await count("[data-slot=code-editor-sticky]"), 0)
  },

  "marks the scrollbar with changes, matches and marks": async (
    { show, press, type, page, at },
    is
  ) => {
    await show("long")
    const read = () =>
      page.evaluate(() => {
        const strip = document.querySelector("[data-slot=code-editor-overview]")
        if (!strip) return null
        const box = strip.getBoundingClientRect()
        return Object.fromEntries(
          [...strip.querySelectorAll("path")].map((path) => {
            const { top } = path.getBoundingClientRect()
            return [
              path.dataset.tone,
              Math.round((100 * (top - box.top)) / box.height),
            ]
          })
        )
      })
    is(await read(), {})
    await page.evaluate(() =>
      window.page.setProps({
        original: window.page.value.replace(
          "const value200 = 199",
          "const old = 1"
        ),
      })
    )
    await wait(300)
    is(await read(), { info: 50 })
    await at(1, 1)
    await press("Mod", "f")
    await type("value300 ")
    await wait(300)
    is(await read(), { info: 50, match: 75 })
    await page.evaluate(() =>
      window.page.setProps({ settings: { overviewMarks: false } })
    )
    await wait(60)
    is(await read(), null)
  },

  "on touch, keeps its places while drawn at half its size": async (
    { show, at, page, press, type, status },
    is
  ) => {
    await show("auto")
    const box = (selector) =>
      page.$eval(selector, (element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return [x, y, width, height].map(Math.round)
      })
    const line = (await box(".cm-line"))[3]
    // Drawn at the theme's size from text an iPhone won't zoom into.
    is(
      await page.$eval(".cm-content", (element) => [
        parseFloat(getComputedStyle(element).fontSize) >= 24,
        element.getBoundingClientRect().height * 2 === element.offsetHeight,
      ]),
      [true, true]
    )
    is(
      (await box(".cm-scroller"))[3],
      (await box("[data-slot=code-editor-content]"))[3]
    )
    is(
      await page.$eval(
        ".cm-scroller",
        (element) => element.scrollHeight - element.clientHeight
      ),
      0
    )
    await page.focus(".cm-content")
    await press("Enter")
    await wait(60)
    const [, , width, height] = await box(".cm-cursor-primary")
    is([width, height <= line && height > line / 2], [2, true])

    await show("nested")
    await page.evaluate(() =>
      window.page.setProps({ settings: { stickyScroll: true } })
    )
    await at(20, 1)
    await page.$eval(".cm-scroller", (element) => element.scrollTo(0, 200))
    await wait(120)
    const [sticky, row] = [
      await box(".cm-code-sticky"),
      await box(".cm-code-sticky-line"),
    ]
    is([row[3], sticky[3] % line], [line, 0])

    await show("long")
    await page.evaluate(() =>
      window.page.setProps({
        original: window.page.value.replace(
          "const value200 = 199",
          "const old = 1"
        ),
      })
    )
    await wait(300)
    is(
      await page.$eval("[data-slot=code-editor-overview]", (strip) => {
        const { top, height } = strip.getBoundingClientRect()
        const mark = strip.querySelector("path").getBoundingClientRect()
        return Math.round((100 * (mark.top - top)) / height)
      }),
      50
    )
    // A match out of sight goes to the middle.
    await at(1, 1)
    await press("Mod", "f")
    await type("value300 ")
    await wait(300)
    is((await status())[0].startsWith("Ln 300"), true)
    const scroller = await box(".cm-scroller")
    const match = await box(".cm-searchMatch-selected")
    const middle = (scroller[1] + scroller[3] / 2 - match[1]) / line
    is(Math.abs(middle) < 2 ? "middle" : [scroller, match, middle], "middle")
  },

  "on touch, settles a review without the keyboard": async (
    { show, page },
    is
  ) => {
    const isFocused = () =>
      page.evaluate(() =>
        document.activeElement.classList.contains("cm-content")
      )
    const tap = async (label) => {
      const [x, y, height] = await page.evaluate((name) => {
        const box = [...document.querySelectorAll("button")]
          .find((button) => button.textContent === name)
          .getBoundingClientRect()
        return [box.x + box.width / 2, box.y + box.height / 2, box.height]
      }, label)
      await page.touchscreen.tap(x, y)
      await wait(100)
      return height
    }
    await show("conflicts")
    await page.evaluate(() => document.activeElement.blur())
    is(await tap("Keep both"), 32)
    is(await isFocused(), false)
    // Who was typing goes on typing.
    await page.focus(".cm-content")
    await tap("Keep both")
    is(await isFocused(), true)
    await show("proposal")
    await page.evaluate(() => document.activeElement.blur())
    await wait(300)
    // Its bar keeps to a narrow editor.
    const left = await page.evaluate(() => {
      const editor = document.querySelector("[data-slot=code-editor]")
      const bar = document.querySelector("[data-slot=code-editor-proposal]")
      const words = bar.querySelector("[role=status] > span")
      return [300, 400, 700].map((width) => {
        editor.style.width = `${width}px`
        return [
          editor.getBoundingClientRect().right >
            bar.getBoundingClientRect().right,
          words.scrollWidth <= words.clientWidth,
        ]
      })
    })
    is(left, [
      [true, true],
      [true, true],
      [true, true],
    ])
    await tap("Keep all")
    is(await isFocused(), false)
    is(await page.$("[data-slot=code-editor-proposal]"), null)
  },

  "on touch, reads left to right in a page that doesn't": async (
    { show, page },
    is
  ) => {
    await page.evaluate(() => {
      document.documentElement.dir = "rtl"
    })
    await show("marks")
    await wait(100)
    is(
      await page.evaluate(() => {
        const box = (selector) =>
          document.querySelector(selector).getBoundingClientRect()
        const getDirection = (selector) =>
          getComputedStyle(document.querySelector(selector)).direction
        const [frame, host, gutter, line, widget] = [
          ".cn-code-editor-frame",
          ".cm-editor",
          ".cm-gutters",
          ".cm-line",
          "[data-slot=code-editor-widget][data-place=below]",
        ].map(box)
        return {
          fills: Math.abs(host.left - frame.left) + (host.width - frame.width),
          isBesideNumbers: line.left >= gutter.right - 1,
          widgetIsBesideNumbers: Math.abs(widget.left - gutter.right) < 2,
          code: getDirection(".cm-line"),
          widget: getDirection("[data-slot=code-editor-widget]"),
          status: getDirection("[data-slot=code-editor-status]"),
        }
      }),
      {
        fills: 0,
        isBesideNumbers: true,
        widgetIsBesideNumbers: true,
        code: "ltr",
        widget: "rtl",
        status: "rtl",
      }
    )
  },

  "lines a diff's two sides up when it scrolls into sight": async (
    { show, page },
    is
  ) => {
    // Out of sight, the engine guesses how tall a line is.
    await page.evaluate(() => {
      document.body.style.paddingBlock = "3000px"
    })
    await show("diff-split-eager")
    await wait(200)
    for (const block of ["center", "end", "start"]) {
      await page.evaluate((to) => {
        document
          .querySelector(".cm-mergeView")
          .scrollIntoView({ block: to, behavior: "instant" })
      }, block)
      await wait(200)
      is(await getDiffOff(page), [true, []])
      await page.evaluate(() => window.scrollTo(0, 0))
      await wait(100)
    }
  },

  "draws the same minimap a piece at a time as in one go": async (
    { show, page },
    is
  ) => {
    await show("long")
    await page.evaluate(() =>
      window.page.setProps({ settings: { minimap: true } })
    )
    await wait(300)
    const scroll = (by) =>
      page.evaluate((step) => {
        document.querySelector(".cm-scroller").scrollTop += step
      }, by)
    /** The picture as it is, and drawn anew: the theme may have changed. */
    const compare = async () => {
      const read = () =>
        page.$eval("[data-slot=code-editor-minimap] canvas", (canvas) => {
          const { data } = canvas
            .getContext("2d")
            .getImageData(0, 0, canvas.width, canvas.height)
          window.pictures = [data, ...(window.pictures ?? [])].slice(0, 2)
          return data.some((value) => value > 0)
        })
      is(await read(), true)
      await page.evaluate(() =>
        document.documentElement.toggleAttribute("data-again")
      )
      await wait(60)
      await read()
      return page.evaluate(() => {
        const [now, before] = window.pictures
        return now.filter((value, at) => Math.abs(value - before[at]) > 2)
          .length
      })
    }
    for (const steps of [
      [40, 40, 40, 300, 7],
      [900, 4000, 120],
      [-60, -300, -11],
    ]) {
      for (const step of steps) {
        await scroll(step)
        await wait(40)
      }
      is(await compare(), 0)
    }
  },

  "scrolls a split diff inside its own height": async (
    { show, page, at, press },
    is
  ) => {
    await show("diff-split")
    await page.evaluate(() =>
      window.page.setProps({ width: 960, className: "h-60 w-full" })
    )
    await wait(200)
    const read = () =>
      page.$eval("[data-slot=code-editor-scroller]", (scroller) => {
        const box = scroller
          .closest("[data-slot=code-editor-content]")
          .getBoundingClientRect()
        const carets = [...document.querySelectorAll(".cm-activeLine")]
        const caret = carets.at(-1)?.getBoundingClientRect()
        return {
          isInBox: scroller.getBoundingClientRect().bottom <= box.bottom + 1,
          scrolls: scroller.scrollHeight > scroller.clientHeight + 50,
          isCaretInSight:
            !!caret && caret.top >= box.top && caret.bottom <= box.bottom + 1,
        }
      })
    await at(1, 1)
    await press(...(isMac ? ["Mod", "ArrowDown"] : ["Mod", "End"]))
    await wait(100)
    is(await read(), { isInBox: true, scrolls: true, isCaretInSight: true })
  },

  "starts an editor as it comes near the screen": async (
    { show, page },
    is
  ) => {
    /** Which of the ten have their engine. */
    const getStarted = () =>
      page.evaluate(() =>
        Array.from({ length: 10 }, (_, index) => index).filter((index) =>
          document.querySelector(`#editor-${index} .cm-content`)
        )
      )
    const getText = (index) =>
      page.$eval(`#editor-${index}`, (element) =>
        element.textContent.includes("File ")
      )
    await show("many")
    await wait(300)
    // The window is 900px tall, so what starts within 1800px has been started.
    is(await getStarted(), [0, 1, 2, 3, 4, 5])
    is(await getText(9), true)
    // Asked for by the app, wherever it is.
    await page.evaluate(() => window.page.many[8].focus())
    await page.waitForSelector("#editor-8 .cm-focused")
    is((await getStarted()).includes(9), false)
    await show("many")
    await wait(200)
    // Reached with the keyboard: the code takes the focus over.
    await page.focus("#editor-9 [tabindex='0']")
    await page.waitForSelector("#editor-9 .cm-focused")
    await show("many")
    await wait(200)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForSelector("#editor-9 .cm-content")
    await page.waitForSelector("#editor-7 .cm-content")
  },

  "starts at once when told to, one editor a task": async (
    { show, page },
    is
  ) => {
    // The engine's code loads with the first one.
    await show("auto")
    await page.evaluate(() => {
      window.added = []
      new MutationObserver((records) => {
        const editors = records
          .flatMap(({ addedNodes }) => [...addedNodes])
          .filter((node) => node.classList?.contains("cm-editor"))
        if (editors.length > 0) window.added.push(editors.length)
      }).observe(document.body, { childList: true, subtree: true })
    })
    await show("many-eager")
    await page.waitForFunction(
      () => document.querySelectorAll(".cm-content").length === 10
    )
    is(await page.evaluate(() => window.added), Array(10).fill(1))
  },

  "colours a language the engine has no grammar for": async (
    { show, page, type, press },
    is
  ) => {
    await show("schema")
    const read = (line) =>
      page.evaluate((index) => {
        const element = document.querySelectorAll(".cm-line")[index]
        return [...element.querySelectorAll("code-token")].map(
          (token) => token.textContent
        )
      }, line)
    await page.waitForSelector(".cm-line code-token")
    is((await read(1)).join("").trim(), "# What the customer owes")
    is((await read(0)).includes("type"), true)
    // Typed into, the lines below keep their colours and this one gets its own.
    const before = await read(3)
    await page.evaluate(() =>
      window.page.actions?.reveal({ line: 1, column: 1 })
    )
    await page.focus(".cm-content")
    await type("# Billing")
    await press("Enter")
    await wait(100)
    is((await read(0)).join(""), "# Billing")
    is(await read(4), before)
  },

  "tells what only a fill said in forced colours": async (
    { show, page, press, type },
    is
  ) => {
    const cdp = await page.createCDPSession()
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "forced-colors", value: "active" }],
    })
    const read = (selector, name) =>
      page.$eval(selector, (e, key) => getComputedStyle(e)[key], name)
    await show("controlled")
    await page.focus(".cm-content")
    await press("Mod", "f")
    await type("rows")
    await wait(100)
    is(await read(".cm-searchMatch-selected", "outlineWidth"), "2px")
    is(
      await read(
        ".cm-searchMatch:not(.cm-searchMatch-selected)",
        "outlineWidth"
      ),
      "1px"
    )
    await show("proposal")
    await wait(300)
    is(
      await read(".cm-line.cm-code-removed", "textDecorationLine"),
      "line-through"
    )
  },

  "on touch, lines a diff's two sides up": async (
    { show, page, at, type },
    is
  ) => {
    const getOff = () => getDiffOff(page)
    await show("diff-split")
    await wait(200)
    is(await getOff(), [true, []])
    await at(3, 1)
    await type("const one = 1\nconst two = 2\n")
    await wait(200)
    is(await getOff(), [true, []])
  },

  "is as tall as its code": async ({ show, page, press, type }, is) => {
    await show("auto")
    const read = () =>
      page.$eval(".cm-scroller", (element) => [
        element.clientHeight,
        element.scrollHeight,
      ])
    const [height, scroll] = await read()
    is(height, scroll)
    await page.focus(".cm-content")
    await press("Enter")
    await type("x")
    await wait(60)
    const line = await page.$eval(".cm-line", (e) => e.offsetHeight)
    is(await read(), [height + line, scroll + line])
  },
}

let failures = 0
const queue = Object.entries(tests).filter(
  ([name]) => only.length === 0 || only.some((word) => name.includes(word))
)
const work = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, run] = next
    const browser = await launchBrowser()
    const wrong = []
    try {
      const page = await browser.newPage()
      page.setDefaultTimeout(8000)
      page.on("pageerror", (error) => wrong.push(String(error.stack ?? error)))
      const isTouch = name.startsWith("on touch")
      await page.setViewport({
        width: 1100,
        height: 900,
        isMobile: isTouch,
        hasTouch: isTouch,
      })
      await page.setContent(
        `<!doctype html><html class="style-fabricator" style="--font-mono: ui-monospace, monospace"><head><style>${css}</style></head><body><div id="root"></div></body></html>`
      )
      await page.addScriptTag({ content: script })
      let step = 0
      await run(createDriver(page), (actual, expected) => {
        step += 1
        const [got, want] = [actual, expected].map((value) =>
          JSON.stringify(value)
        )
        if (got !== want) wrong.push(`${step}: got ${got}, wanted ${want}`)
      })
    } catch (error) {
      wrong.push(String(error.message ?? error).split("\n")[0])
    } finally {
      await browser.close()
    }
    failures += wrong.length > 0 ? 1 : 0
    console.log(wrong.length === 0 ? `ok    ${name}` : `FAIL  ${name}`)
    for (const message of wrong) console.log(`      ${message.slice(0, 600)}`)
  }
}
await Promise.all(Array.from({ length: WORKERS }, work))
console.log(failures === 0 ? "All passed." : `${failures} failed.`)
process.exit(failures === 0 ? 0 : 1)
