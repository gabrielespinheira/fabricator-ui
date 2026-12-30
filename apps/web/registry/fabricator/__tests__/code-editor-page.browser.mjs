// The page a React Native Code Editor draws its code in, against the app's
// side of it, in a real browser: what is typed reaches the document, what the
// app does reaches the page, and both end with one text however they cross.
//
// Run: bun registry/fabricator/__tests__/code-editor-page.browser.mjs [name…]
import { fileURLToPath } from "node:url"

import { buildCodeEditorPage } from "../../../scripts/code-editor-page/build.mts"
import { bundleFixture, launchBrowser } from "./perf/harness.mjs"

const only = process.argv.slice(2)
const MOD = process.platform === "darwin" ? "Meta" : "Control"
const WORKERS = 3

const [script, { html }] = await Promise.all([
  bundleFixture(
    fileURLToPath(
      new URL("code-editor-page.browser.fixture.tsx", import.meta.url)
    ),
    { minify: false }
  ),
  buildCodeEditorPage(),
])

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
/** Longer than a message takes there and back. */
const settle = () => wait(300)

const CODE = 'import { a } from "a"\n\nconst rows = [1]\nexport { rows }\n'

function createDriver(page) {
  const driver = {
    page,
    /** Opens a file with the options given, and waits until it's drawn. */
    open: async (text = CODE, options = {}, parts = []) => {
      await page.evaluate(
        ({ text, options, parts }) => {
          window.file = window.createCodeDocument({ text, filename: "a.ts" })
          window.given = { ...window.OPTIONS, ...options }
          window.page.setParts(parts)
          window.page.update(window.file, window.given)
        },
        { text, options, parts }
      )
      await driver.drawn()
    },
    drawn: async () => {
      await page.waitForFunction("window.app.remote !== null")
      const element = await page.$("iframe")
      driver.frame = await element.contentFrame()
    },
    /** Puts the caret at a line and column, from the app. */
    at: async (line, column) => {
      await page.evaluate(
        (target) =>
          window.app.remote.reveal(target, { focus: true, select: true }),
        { line, column }
      )
      await driver.frame.waitForSelector(".cm-focused")
      await settle()
    },
    press: async (...keys) => {
      const names = keys.map((key) => (key === "Mod" ? MOD : key))
      const last = names.pop()
      for (const name of names) await page.keyboard.down(name)
      await page.keyboard.press(last)
      for (const name of names.reverse()) await page.keyboard.up(name)
    },
    app: (read) => page.evaluate(read),
    text: () => page.evaluate(() => window.file.text),
    /** The text as the page has it. */
    shown: () =>
      driver.frame.$$eval(".cm-line", (lines) =>
        lines
          .map((line) => {
            const copy = line.cloneNode(true)
            // An author's caret has a name on it.
            for (const drawn of copy.querySelectorAll(
              "[contenteditable=false]"
            ))
              drawn.remove()
            return copy.textContent.replaceAll("\u200b", "")
          })
          .join("\n")
      ),
  }
  return driver
}

const tests = {
  "types into the app's document": async (
    { open, at, page, text, app },
    is
  ) => {
    await open()
    await at(3, 16)
    await page.keyboard.type(", 2")
    await settle()
    is((await text()).split("\n")[2], "const rows = [1, 2]")
    is(await app(() => window.app.state.caret), {
      line: 3,
      column: 19,
      selected: 0,
      count: 1,
    })
    is(await app(() => window.app.state.isFocused), true)
    is(await app(() => window.app.state.languageLabel), "TypeScript")
    is(await app(() => window.app.height > 100), true)
  },

  "undoes from the page, the app and across an agent's edit": async (
    { open, at, page, press, text, shown, app },
    is
  ) => {
    await open()
    await at(3, 16)
    await page.keyboard.type(", 2")
    await settle()
    await app(() =>
      window.file.edit([{ from: 0, insert: "// agent\n" }], {
        author: { id: "agent", name: "Claude" },
      })
    )
    await settle()
    is((await shown()).split("\n")[0], "// agent")
    await press("Mod", "z")
    await settle()
    is(
      (await text()).split("\n").slice(0, 4).join("|"),
      ["// agent", 'import { a } from "a"', "", "const rows = [1]"].join("|")
    )
    is(await shown(), await text())
    is(await app(() => window.app.state.caret.line), 4)
    await app(() => window.file.redo())
    await settle()
    is((await shown()).split("\n")[3], "const rows = [1, 2]")
  },

  "ends with one text when both write at once": async (
    { open, at, page, text, shown, app },
    is
  ) => {
    await open("")
    await at(1, 1)
    await app(() => {
      let count = 0
      window.writing = setInterval(() => {
        const at = Math.floor((count * 7919) % (window.file.text.length + 1))
        window.file.edit([{ from: at, insert: "#" }], {
          author: { id: "agent", name: "Claude" },
        })
        count += 1
        if (count === 40) clearInterval(window.writing)
      }, 17)
    })
    await page.keyboard.type("the person keeps typing in the meantime", {
      delay: 15,
    })
    await wait(800)
    const ended = await text()
    is(await shown(), ended)
    is(ended.length, 79)
    is(ended.replaceAll("#", ""), "the person keeps typing in the meantime")
  },

  "runs commands, types brackets and saves": async (
    { open, at, press, text, app },
    is
  ) => {
    await open(CODE, { canSave: true })
    await at(3, 1)
    await app(() => window.app.remote.run("moveLineDown"))
    await settle()
    is((await text()).split("\n")[3], "const rows = [1]")
    await app(() => window.app.remote.insert("("))
    await settle()
    is((await text()).split("\n")[3], "(const rows = [1]")
    await press("Mod", "s")
    await press("F1")
    await settle()
    is(await app(() => window.app.saves), 1)
    is(await app(() => window.app.openings), 1)
    is(await app(() => window.app.remote.getCommands().length > 40), true)
  },

  "wears the app's theme": async ({ open, frame, page }, is) => {
    await open()
    const element = await page.$("iframe")
    const inside = await element.contentFrame()
    is(
      await inside.evaluate(() => [
        getComputedStyle(document.body).color,
        document.documentElement.className,
        document.documentElement.dataset.motion,
      ]),
      ["rgb(1, 2, 3)", "dark", "none"]
    )
  },

  "changes its options in place": async ({ open, app, page }, is) => {
    await open()
    // The app lists the languages the page has, and says which one was picked.
    const languages = await app(() => window.app.remote.getLanguages())
    const python = languages.find(({ label }) => label === "Python")
    is([python?.name, python?.keywords.includes("py")], ["python", true])
    await app(() => {
      window.given = { ...window.given, language: "python" }
      window.page.update(window.file, window.given)
    })
    await wait(300)
    is(await app(() => window.app.state.languageLabel), "Python")
    const element = await page.$("iframe")
    const inside = await element.contentFrame()
    await app(() => {
      window.given = { ...window.given, isReadOnly: true, original: "" }
      window.page.update(window.file, window.given)
    })
    await settle()
    is(
      await inside.$eval(".cm-content", (e) => e.getAttribute("aria-readonly")),
      "true"
    )
    is(await app(() => window.app.messages.filter((t) => t === "drawn")), [
      "drawn",
    ])
    await app(() => {
      window.given = {
        ...window.given,
        diff: { view: "unified", collapseUnchanged: true },
      }
      window.page.update(window.file, window.given)
    })
    await wait(600)
    is(await inside.$eval("[data-view]", (e) => e.dataset.view), "unified")
  },

  "opens another file and comes back to the same place": async (
    { open, at, page, app, drawn },
    is
  ) => {
    await open("one\n".repeat(200))
    await at(150, 2)
    await page.keyboard.type("x")
    // Gone at once, with the key still on its way.
    await app(() => {
      window.first = window.file
      window.file = window.createCodeDocument({ text: "two" })
      window.page.update(window.file, window.OPTIONS)
    })
    await settle()
    await drawn()
    is(await app(() => window.first.text.split("\n")[149]), "oxne")
    is(await app(() => window.app.remote.document === window.file), true)
    await app(() => window.page.update(window.first, window.OPTIONS))
    await settle()
    await drawn()
    is(await app(() => window.app.state.caret.line), 150)
    const element = await page.$("iframe")
    const inside = await element.contentFrame()
    is(await inside.$eval(".cm-scroller", (e) => e.scrollTop > 1000), true)
  },

  "loses nothing when the system throws the page away": async (
    { open, at, page, press, app, drawn, text },
    is
  ) => {
    await open()
    await at(3, 16)
    await page.keyboard.type(", 2")
    await settle()
    await app(() => {
      window.page.lose()
      window.load()
    })
    await drawn()
    is((await text()).split("\n")[2], "const rows = [1, 2]")
    is(await app(() => window.app.state.caret.line), 3)
    await at(3, 1)
    await press("Mod", "z")
    await settle()
    is((await text()).split("\n")[2], "const rows = [1]")
  },

  "reads its languages when a file first needs one": async (
    { open, page, app },
    is
  ) => {
    const inside = async () => (await page.$("iframe")).contentFrame()
    /** The languages that are still only text. */
    const getPacked = async () =>
      (await inside()).$$eval("[data-languages]", (all) =>
        all.flatMap(({ dataset }) => dataset.languages.split(" "))
      )
    const getTokens = async () =>
      (await inside()).$$eval("code-token", (tokens) =>
        tokens.map(({ textContent }) => textContent)
      )
    await open("const a = 1\n")
    await settle()
    is((await getTokens()).includes("const"), true)
    const packed = await getPacked()
    is(packed.length > 100, true)
    is(packed.includes("@codemirror/lang-javascript"), false)
    is(packed.includes("@codemirror/lang-python"), true)
    for (const [name, text, token] of [
      ["python", "def pay(total):\n  return total\n", "def"],
      ["rust", "fn main() {}\n", "fn"],
      ["php", "<?php\nfunction pay() {}\n", "function"],
      ["vue", '<template><p :id="a">x</p></template>\n', "template"],
      ["ruby", "def pay\nend\n", "def"],
      ["sql", "select total from invoices\n", "select"],
      ["graphql", "type Invoice { total: Float }\n", "type"],
    ]) {
      await open(text, { language: name })
      await (await inside()).waitForSelector("code-token")
      is([name, (await getTokens()).includes(token)], [name, true])
    }
    // Each of them can be made out of what the page shares with it.
    const broken = await (
      await inside()
    ).evaluate(
      (names) =>
        names.flatMap((name) => {
          try {
            const made = window.readCodeLanguage(name)
            return Object.keys(made).length > 0 ? [] : [name]
          } catch (error) {
            return [`${name}: ${error.message}`]
          }
        }),
      packed
    )
    is(broken, [])
    is(await getPacked(), [])
    is(await app(() => window.app.state.languageLabel), "GraphQL")
  },

  "colours lines, moved by a new render": async ({ open, page, app }, is) => {
    const mark = (lines) => ({
      id: "1",
      name: "mark",
      props: { lines, tone: "info" },
      calls: [],
    })
    await open(CODE, {}, [mark(3)])
    const element = await page.$("iframe")
    const inside = await element.contentFrame()
    const read = () =>
      inside.$$eval(".cm-line", (lines) =>
        lines.flatMap((line, index) =>
          line.classList.contains("cm-code-line-mark") ? [index + 1] : []
        )
      )
    is(await read(), [3])
    // From a colour the engine's own look reads.
    is(
      await inside.$eval(
        ".cm-code-line-mark",
        (line) => getComputedStyle(line).backgroundColor === "rgba(0, 0, 0, 0)"
      ),
      false
    )
    await page.evaluate((part) => window.page.setParts([part]), mark([1, 2]))
    await settle()
    is(await read(), [1, 2])
  },

  "draws the parts and calls what they were given": async (
    { open, app, page, text },
    is
  ) => {
    const ours = "<<<<<<< main\na\n=======\nb\n>>>>>>> next\nconst c = 1\n"
    await open(ours, {}, [
      {
        id: "1",
        name: "conflicts",
        props: { current: "ours" },
        calls: ["onCountChange"],
      },
      { id: "2", name: "find", props: {}, calls: [] },
      {
        id: "3",
        name: "suggestions",
        props: { delay: 20 },
        calls: ["suggest"],
      },
      { id: "4", name: "ask", props: {}, calls: ["onAsk"] },
    ])
    const element = await page.$("iframe")
    const inside = await element.contentFrame()
    is(await app(() => window.app.calls), [
      { part: "1", name: "onCountChange", given: 1 },
    ])
    await inside.evaluate(() =>
      [...document.querySelectorAll("button")]
        .find((button) => button.textContent === "Use ours")
        .click()
    )
    await settle()
    is(await text(), "a\nconst c = 1\n")
    await app(() => {
      window.app.reply = "23"
    })
    await app(() =>
      window.app.remote.reveal({ line: 2, column: 12 }, { focus: true })
    )
    await settle()
    await page.keyboard.type("1")
    await wait(500)
    await page.keyboard.press("Tab")
    await settle()
    is(await text(), "a\nconst c = 1123\n")
    await app(() => window.app.remote.run("find"))
    await settle()
    is(
      await inside.$eval("[data-slot=code-editor-find]", (e) => e.role),
      "search"
    )
    await app(() => window.app.remote.run("ask"))
    await settle()
    const asked = await app(() => window.app.calls.at(-1))
    is(
      [asked.name, asked.given.text, asked.given.language],
      ["onAsk", "const c = 1123", "TypeScript"]
    )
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
      page.on("console", (message) => {
        if (message.type() === "error") wrong.push(message.text())
      })
      await page.setViewport({ width: 800, height: 600 })
      await page.setContent("<!doctype html><html><body></body></html>")
      await page.addScriptTag({ content: script })
      await page.evaluate((page) => window.start(page), html)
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
    for (const message of wrong) console.log(`      ${message.slice(0, 500)}`)
  }
}
await Promise.all(Array.from({ length: WORKERS }, work))
console.log(failures === 0 ? "All passed." : `${failures} failed.`)
process.exit(failures === 0 ? 0 : 1)
