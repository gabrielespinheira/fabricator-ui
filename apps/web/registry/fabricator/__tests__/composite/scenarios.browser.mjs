// Composite in use: every Trait and control, driven by a real mouse, finger
// and keyboard in headless Chrome, in StrictMode, with the real stylesheet.
// A React warning, a console error or an exception fails the scenario it
// happens in, whatever the scenario checks.
//
//   bun run --cwd apps/web composite:test [part of a name…] [--package] [--workers 3] [--repeat 1]
//
// `--package` runs them on the built React package instead of the source: the
// prefixed classes and the split stylesheets that an app installs. `--repeat`
// runs each one that many times, to find one that only passes sometimes.
import { strict as assert } from "node:assert"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { buildScenes, openPage } from "./browser.mjs"

const { deepEqual, equal, match, notEqual, ok } = assert

const scenarios = []
/** One use of a scene. `run` gets the page and throws when something is off. */
function scenario(scene, title, run) {
  scenarios.push({ scene, title, run })
}

/** The size and place of a part are whole pixels, give or take the zoom. */
function near(actual, expected, message, slack = 1.5) {
  ok(
    Math.abs(actual - expected) <= slack,
    `${message}: ${actual} is not ${expected}`
  )
}

const axe = readFileSync(
  new URL(import.meta.resolve("axe-core/axe.min.js")),
  "utf8"
)
/** What axe finds wrong with what is on the page. */
async function audit(t) {
  await t.page.evaluate(axe)
  return t.page.evaluate(async () => {
    const { violations } = await window.axe.run(document.body, {
      // The test page has no title or language of its own.
      rules: {
        "document-title": { enabled: false },
        region: { enabled: false },
      },
    })
    return violations.map(
      ({ id, nodes }) =>
        `${id}: ${nodes.map((node) => node.html.slice(0, 160)).join("\n    ")}`
    )
  })
}

// --- Group, Button and Surface ----------------------------------------------

const PANEL = "[role=tabpanel]:not([hidden])"

scenario(
  "tabs",
  "Tab stops at the selected tab, arrows skip one that is off",
  async (t) => {
    await t.focus("#before")
    await t.key("Tab")
    equal(await t.focused(), "two")
    await t.key("ArrowRight")
    equal(await t.focused(), "four")
    deepEqual(await t.log(), [], "arrows only move the focus")
    await t.key("Enter")
    deepEqual(await t.log("tab"), [["four"]])
    equal(await t.text(PANEL), "Panel four")
    await t.key("ArrowRight")
    equal(await t.focused(), "one", "the end wraps to the start")
    await t.key("End")
    equal(await t.focused(), "four")
    await t.key("Shift+Tab")
    equal(await t.focused(), "before", "one stop for the whole list")
    await t.key("Tab", "Tab", "Tab")
    equal(await t.focused(), "after", "then the panel, then what follows")
  }
)

scenario(
  "tabs",
  "a press selects, and a tab that is off stays off",
  async (t) => {
    await t.click("[data-composite-id=one]")
    await t.click("[data-composite-id=three]")
    deepEqual(await t.log("tab"), [["one"]])
    equal(await t.text(PANEL), "Panel one")
    const [tab, fill] = [
      await t.place("[data-composite-id=one]"),
      await t.place("[data-slot=composite-tab-indicator]"),
    ]
    await t.until(
      (x) =>
        Math.abs(
          document
            .querySelector("[data-slot=composite-tab-indicator]")
            .getBoundingClientRect().x - x
        ) < 1,
      tab.x
    )
    ok(fill.height > 0)
  }
)

scenario(
  "automatic tabs",
  "a tab is selected as soon as it has the focus",
  async (t) => {
    await t.focus("[data-composite-id=two]")
    await t.key("ArrowLeft")
    deepEqual(await t.log("tab"), [["one"]])
    equal(await t.text(PANEL), "Panel one")
  }
)

scenario(
  "tabs, right to left",
  "arrows follow the text direction",
  async (t) => {
    await t.focus("[data-composite-id=two]")
    await t.key("ArrowLeft")
    equal(await t.focused(), "four")
    await t.key("ArrowRight")
    equal(await t.focused(), "two")
  }
)

scenario(
  "closing tabs",
  "closing the selected tab shows another",
  async (t) => {
    await t.act("close", "two")
    equal(await t.text(PANEL), "Panel one")
    equal(await t.attribute("[data-composite-id=one]", "tabindex"), "0")
    await t.act("close", "one")
    equal(await t.text(PANEL), "Panel three")
  }
)

scenario(
  "closing controlled tabs",
  "a controlled Group asks once for another tab",
  async (t) => {
    await t.act("close", "two")
    deepEqual(await t.log("tab"), [["one"]])
    equal(await t.text(PANEL), "Panel one")
  }
)

scenario(
  "toggles",
  "limits hold and the arrows move one tab stop",
  async (t) => {
    await t.focus("#before")
    await t.key("Tab")
    equal(await t.focused(), "b", "Tab lands on what is on")
    await t.key("ArrowLeft", "ArrowLeft")
    equal(await t.focused(), "c")
    await t.key("Shift+Tab", "Tab")
    equal(await t.focused(), "c", "Tab comes back to where it was")
    await t.click("[data-composite-id=b]")
    deepEqual(await t.log("pick"), [], "at least one stays on")
    await t.click("[data-composite-id=a]")
    await t.click("[data-composite-id=c]")
    deepEqual(await t.log("pick"), [[["b", "a"]]], "at most two are on")
    equal(await t.attribute("[data-composite-id=a]", "aria-pressed"), "true")
    equal(await t.attribute("[data-composite-id=c]", "aria-pressed"), "false")
  }
)

scenario(
  "toggles",
  "pressable Surfaces toggle, and one that is off doesn't",
  async (t) => {
    await t.click("[data-composite-id=y]")
    equal(await t.attribute("[data-composite-id=y]", "aria-pressed"), "true")
    equal(await t.attribute("[data-composite-id=x]", "aria-pressed"), "false")
    await t.click("[data-composite-id=y]")
    equal(await t.attribute("[data-composite-id=y]", "aria-pressed"), "false")
    await t.click("[data-composite-id=z]")
    deepEqual(await t.log("press"), [["y"], ["y"]])
  }
)

scenario("toggles", "a single choice is one ID, or none", async (t) => {
  await t.click("[data-composite-id=y]")
  await t.click("[data-composite-id=y]")
  deepEqual(await t.log("size"), [["y"], [null]])
})

scenario(
  "fields, attributes",
  "every field takes attributes and tells when the focus leaves",
  async (t) => {
    const fields = await t.page.$$eval("[data-testid]", (nodes) =>
      nodes.map((node) => [
        node.dataset.testid,
        node.title,
        node.getAttribute("role") ?? node.localName,
        // The style goes where the class does, which may be around the control.
        node.closest(".mt-1")?.style.outlineOffset,
      ])
    )
    deepEqual(fields, [
      ["text", "text", "input", "7px"],
      ["notes", "notes", "textarea", "7px"],
      ["count", "count", "input", "7px"],
      ["secret", "secret", "input", "7px"],
      ["phone", "phone", "input", "7px"],
      ["plan", "plan", "combobox", "7px"],
      ["size", "size", "radiogroup", "7px"],
      ["terms", "terms", "checkbox", "7px"],
      ["updates", "updates", "switch", "7px"],
      ["photo", "photo", "img", null],
    ])
    const names = fields.slice(0, -1).map(([name]) => name)
    await t.focus("#before")
    let left = []
    for (let press = 0; press < 20 && left.length < names.length; press++) {
      await t.key("Tab")
      left = (await t.log("left")).flat()
    }
    deepEqual(left, names)
    await t.click("[data-testid=photo]")
    deepEqual(await t.log("pressed"), [["photo"]])
  }
)

scenario(
  "attributes",
  "every Trait takes a ref, a style, a title and events",
  async (t) => {
    await t.wait(400)
    const parts = await t.page.$$eval("[data-ref]", (nodes) =>
      nodes.map((node) => [
        node.dataset.ref,
        node.title,
        node.style.outlineOffset,
        node.dataset.slot.replace("composite-", ""),
      ])
    )
    const slots = {
      transfer: "drag",
      files: "drop",
      docked: "float",
      window: "float",
      anchored: "float",
    }
    deepEqual(
      parts.toSorted(([a], [b]) => a.localeCompare(b)),
      [
        "anchored",
        "docked",
        "drag",
        "drop",
        "fade",
        "files",
        "motion",
        "resize",
        "sort",
        "swipe",
        "transfer",
        "window",
      ].map((name) => [name, name, "7px", slots[name] ?? name])
    )
    equal(await t.attribute("[title=sort]", "role"), "group")
    // An app's handler runs, and the Trait's after it.
    await t.drag("[title=drag]", { x: 20 })
    await t.drag("[title=transfer]", "[title=drop]")
    await t.drag("[title=sort] > :first-child", { y: 40 })
    await t.drag("[title=swipe]", { x: 60 })
    deepEqual(await t.log(), [
      ["down", "drag"],
      ["moved", { x: 20, y: 0 }],
      ["down", "transfer"],
      ["dropped", "card", "inside", null],
      ["down", "sort"],
      ["sorted", ["b", "a"], { id: "a", from: 0, to: 1, after: "b" }],
      ["down", "swipe"],
      ["swiped", "right"],
    ])
    // It can refuse what would follow.
    await t.act("refuse")
    await t.clearLog()
    await t.drag("[title=drag]", { x: 20 })
    await t.drag("[title=sort] > :first-child", { y: 40 })
    await t.drag("[title=swipe]", { x: 60 })
    await t.drag("[title=resize] [role=separator]", { x: -20 })
    const grip = "[title=sort] [data-slot=composite-sort-handle]"
    for (const part of [
      "[title=drag]",
      grip,
      "[title=resize] [role=separator]",
    ]) {
      await t.focus(part)
      await t.key("ArrowRight", "ArrowDown")
    }
    deepEqual(await t.log(), [
      ["down", "drag"],
      ["down", "sort"],
      ["down", "swipe"],
      ["down", "resize"],
      ...["drag", "drag", "sort", "sort", "resize", "resize"].map((name) => [
        "key",
        name,
      ]),
    ])
  }
)

scenario(
  "toggles, none on",
  "Tab skips an item this screen hides",
  async (t) => {
    await t.focus("#before")
    await t.key("Tab")
    equal(await t.focused(), "a")
  }
)

scenario(
  "links",
  "links use the app's router, and one that is off goes nowhere",
  async (t) => {
    await t.click("#link")
    deepEqual(await t.log(), [
      ["press", null],
      ["route", "/a"],
    ])
    await t.click("#card")
    deepEqual((await t.log()).at(-1), ["route", "/c"])
    await t.clearLog()
    await t.click("#link-off")
    await t.click("#card-off")
    await t.click("#off")
    await t.click("#busy")
    deepEqual(await t.log(), [])
    equal(
      await t.get("#fields input", (node) => node.matches(":disabled")),
      true
    )
    equal(await t.attribute("#card-off", "aria-disabled"), "true")
    equal(await t.attribute("#card-off", "href"), null)
    equal(await t.attribute("#busy", "aria-busy"), "true")
    equal(await t.text("#busy"), "Save", "it keeps its name")
  }
)

scenario("layout", "the props set what the browser lays out", async (t) => {
  const at = (id) => t.place("#" + id)
  const [one, wide, tall] = [
    await at("one"),
    await at("wide"),
    await at("tall"),
  ]
  near(one.width, (600 - 2 * 8) / 3, "as many columns as fit")
  near(wide.width, 2 * one.width + 8, "two columns and the gap")
  near(tall.height, 2 * 20 + 8, "two rows and the gap")
  const [row, start, end] = [
    await at("row"),
    await at("start"),
    await at("end"),
  ]
  near(row.height, 40 + 2 * 8, "its padding, up and down")
  near(start.x - row.x, 16, "its padding, sideways")
  near(row.x + row.width - (end.x + end.width), 16, "apart, to both ends")
  near(end.point.y, row.point.y, "centred")
  near((await at("third")).y - (await at("first")).y, 20 + 4, "a second line")
  near((await at("rest")).width, 500, "what is left")
  await t.click("#entry")
  equal((await t.log("click")).length, 1)
  equal(await t.get("#entry", (node) => node.parentElement.tagName), "UL")
})

scenario(
  "layout",
  "your classes win, and corners inside corners share a centre",
  async (t) => {
    equal(await t.style("#own", "paddingTop"), "8px")
    equal(await t.style("#own", "rowGap"), "0px")
    const corner = async (id) =>
      parseFloat(await t.style("#" + id, "borderTopLeftRadius"))
    const card = await corner("card")
    equal(await corner("inner"), card - 8)
    equal(await corner("cover"), card - 12)
    const [pill, round, square] = [
      await corner("pill"),
      await corner("round"),
      await corner("square"),
    ]
    ok(pill > 1000 && round > 1000 && square < 20, "a shape reaches its parts")
  }
)

scenario(
  "corners",
  "a card keeps its own, and a list its straight lines",
  async (t) => {
    const corners = (id) =>
      t.get("#" + id, (node) => {
        const style = getComputedStyle(node)
        return [
          style.borderTopLeftRadius,
          style.borderTopRightRadius,
          style.borderBottomRightRadius,
          style.borderBottomLeftRadius,
        ].map(parseFloat)
      })
    const [[card], [photo], [list], [item]] = await Promise.all(
      ["alone", "photo", "list", "item"].map(corners)
    )
    equal(card, 16, "the air around a card doesn't flatten its corners")
    equal(list, card)
    ok(photo > 2 && photo < card, "inside a card it is smaller, never square")
    deepEqual(await corners("row-a"), [list, list, 0, 0])
    deepEqual(await corners("row-b"), [0, 0, 0, 0], "between two hairlines")
    deepEqual(await corners("row-c"), [0, 0, list, list])
    near((await corners("menu"))[0], item + 4, "they share a centre", 0.01)
    equal((await corners("cover"))[0], 0, "its card cuts it")

    // A Trait's ring or highlight hugs what is inside, or keeps yours.
    for (const [trait, layer] of [
      ["drop", "lane"],
      ["[data-slot=composite-drag]:has(#card)", "card"],
      ["swipe", "slide"],
      ["tool", "button"],
    ])
      equal(
        await t.style(
          trait.startsWith("[") ? trait : "#" + trait,
          "borderTopLeftRadius"
        ),
        await t.style("#" + layer, "borderTopLeftRadius")
      )

    const fill = (id) => t.style("#row-" + id, "backgroundColor")
    ok((await fill("b")) !== (await fill("a")), "the chosen row is filled")
    equal(
      await t.style("#row-b", "boxShadow"),
      await t.style("#row-a", "boxShadow")
    )
  }
)

scenario("words on a fill", "they read whatever is around", async (t) => {
  const color = (id) => t.style("#" + id, "color")
  equal(await color("plain"), "rgb(255, 0, 0)")
  const own = await color("painted")
  ok(own !== "rgb(255, 0, 0)")
  equal(own, await t.style("body", "color"))
  ok((await color("chosen")) !== own)
})

scenario("text cut short", "it keeps to its lines and its box", async (t) => {
  // To a hundredth: a gap under the last line would show.
  const lines = (id) =>
    t.get("#" + id, (node) => {
      const line = Number.parseFloat(getComputedStyle(node).lineHeight)
      return Math.round((node.offsetHeight / line) * 100) / 100
    })
  // What cuts the words, which is the button inside a text to edit.
  const isCut = (id) =>
    t.get("#" + id, (node) => {
      const parts = [node, ...node.querySelectorAll("*")]
      return parts.some(
        (part) =>
          getComputedStyle(part).textOverflow === "ellipsis" &&
          part.scrollWidth > part.clientWidth
      )
    })
  const rows = { truncate: 1, one: 1, two: 2, title: 1, body: 2, beside: 1 }
  for (const [id, count] of Object.entries(rows)) equal(await lines(id), count)
  for (const id of ["truncate", "one", "title", "beside"])
    ok(await isCut(id), `${id} ends in an ellipsis`)
  const width = (id) => t.get("#" + id, (node) => node.offsetWidth)
  equal(await width("title"), 160)
  equal(await width("beside"), 80)

  // Editing shows the text in full, with nothing cutting its outline.
  await t.click("#title [data-slot=composite-text-trigger]")
  equal(
    await t.get("[data-slot=composite-text-editor]", (node) => node.value),
    await t.text("#one")
  )
  ok(
    await t.get("[data-slot=composite-text-editor]", (node) => {
      for (let box = node.parentElement; box; box = box.parentElement)
        if (getComputedStyle(box).overflowX === "hidden") return false
      return true
    }),
    "the editor's outline is whole"
  )
})

scenario("words without a space", "nothing leaves its box", async (t) => {
  const outside = await t.page.evaluate(() => {
    const box = document.querySelector("[data-slot=composite-surface]")
    const { left, right } = box.getBoundingClientRect()
    return [...box.querySelectorAll("*")]
      .filter((node) => {
        const area = node.getBoundingClientRect()
        const isHidden = getComputedStyle(node).clipPath !== "none"
        return !isHidden && (area.right > right + 1 || area.left < left - 1)
      })
      .map((node) => node.dataset.slot ?? node.tagName)
  })
  deepEqual(outside, [])
  // A photo that fails keeps the size it was given, however long its words.
  const photo = await t.place("[data-slot=composite-image]")
  deepEqual([photo.width, photo.height], [40, 40])
  // A choice too long for its field ends in an ellipsis, there and in the list.
  const isCut = (selector) =>
    t.get(
      selector,
      (node) =>
        node.scrollWidth > node.clientWidth &&
        getComputedStyle(node).textOverflow === "ellipsis" &&
        getComputedStyle(node).display === "block"
    )
  ok(await isCut("[data-slot=select-value]"))
  await t.click("[data-slot=select-trigger]")
  await t.until(() => document.querySelector("[role=option]"))
  ok(await isCut("[role=option] > :first-child"))
})
scenario("a strip of tabs", "it scrolls before it squeezes", async (t) => {
  const lines = await t.get("[role=tab]", (node) => {
    const words = document.createRange()
    words.selectNodeContents(node)
    return new Set([...words.getClientRects()].map(({ top }) => top)).size
  })
  equal(lines, 1)
  ok(
    await t.get("#strip", (node) => node.scrollWidth > node.clientWidth * 1.5),
    "there is a strip to scroll"
  )
  // A class still decides.
  const narrow = await t.place("[data-composite-id=narrow]")
  ok(narrow.width < 100, "one that may shrink does")
})

scenario("tabs that unmount", "a panel out of sight is empty", async (t) => {
  deepEqual(await t.texts("[data-probe]"), ["one"])
  await t.click("[data-composite-id=two]")
  deepEqual(await t.texts("[data-probe]"), ["two"])
  equal(await t.count("[role=tabpanel]"), 2)
})

scenario("words", "an app's words replace the built-in ones", async (t) => {
  deepEqual(
    await t.page.$$eval("button[aria-label]", (nodes) =>
      nodes.map((node) => node.ariaLabel)
    ),
    ["Menos", "Mais", "Tirar", "Mais"]
  )
  equal(await t.attribute("[aria-busy] > svg", "aria-label"), "A carregar")
})

scenario(
  "waiting",
  "a button that waits keeps its size, its place and the focus",
  async (t) => {
    const read = () =>
      t.page.$$eval("button", (nodes) =>
        nodes.map((node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return [x, y, width, height]
        })
      )
    const before = await read()
    await t.focus("#save")
    await t.act("setWaiting", true)
    deepEqual(await read(), before)
    equal(await t.focused(), "save", "though the app turns it off as well")
    await t.key("Enter")
    await t.focus("input")
    await t.key("Enter")
    await t.click("[data-composite-id=sync]")
    deepEqual(await t.log(), [])
    await t.focus("[data-composite-id=one]")
    await t.key("ArrowRight", "ArrowRight")
    equal(await t.focused(), "three", "the arrows get past it")
    await t.act("setWaiting", false)
    deepEqual(await read(), before)
    await t.focus("input")
    await t.key("Enter")
    deepEqual(await t.log(), [["submit"]])
  }
)

scenario(
  "tabs with items in a panel",
  "a press on one leaves the tab alone",
  async (t) => {
    await t.click("[data-composite-id=card]")
    await t.click("[data-composite-id=row]")
    deepEqual(await t.log(), [
      ["press", "card"],
      ["press", "row"],
    ])
    equal(await t.attribute("[data-composite-id=one]", "aria-selected"), "true")
    equal(await t.attribute("[data-composite-id=row]", "role"), null)
  }
)

// --- Drag -------------------------------------------------------------------

/** Runs a scenario in slow motion, for what happens while something glides. */
async function slowly(t, run) {
  const set = (scale) =>
    t.page.evaluate(
      (value) =>
        document.documentElement.style.setProperty("--motion-scale", value),
      scale
    )
  await set("8")
  try {
    await run()
  } finally {
    await set("")
  }
}
const middleOf = (t, selector) =>
  t.get(selector, (node) => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  })

const leftOf = async (t, selector) => (await middleOf(t, selector)).x
/** Waits until a part has come to rest with its middle here. */
const restsAt = (t, selector, x) =>
  t.until(
    (query, x) => {
      const box = document.querySelector(query).getBoundingClientRect()
      return Math.abs(box.x + box.width / 2 - x) < 0.5
    },
    selector,
    x
  )
/** Ends what moves a part, as if its time was over. */
const finish = (t, selector) =>
  t.get(selector, (node) => {
    for (const animation of node.getAnimations()) animation.finish()
  })
/** Whether every lifted piece has landed. For the page. */
const isDown = () => !document.querySelector(":popover-open")
/** Where a part has its middle on every frame, until the page agrees. */
async function follow(t, selector, until) {
  await t.page.evaluate((query) => {
    const path = (window.__path = [])
    function read() {
      const box = document.querySelector(query)?.getBoundingClientRect()
      if (box) path.push([box.x + box.width / 2, box.y + box.height / 2])
      if (path === window.__path) requestAnimationFrame(read)
    }
    read()
  }, selector)
  await t.until(until)
  await t.settle()
  return t.page.evaluate(() => {
    const path = window.__path
    window.__path = undefined
    return path
  })
}
/** The longest step between two frames. */
const getLongest = (path) =>
  Math.max(
    ...path
      .slice(1)
      .map(([x, y], index) =>
        Math.hypot(x - path[index][0], y - path[index][1])
      )
  )

const PIECE = "[data-slot=composite-drag]"
const offset = (t) => t.get(PIECE, (node) => node.style.translate)

scenario("drag", "a release reports once, inside the bounds", async (t) => {
  await t.drag(PIECE, { x: 50, y: 30 })
  deepEqual(await t.log("move"), [[{ x: 50, y: 30 }]])
  deepEqual((await t.log("drag")).at(-1), [{ x: 50, y: 30 }])
  equal(await offset(t), "50px 30px")
  await t.drag(PIECE, { x: -300, y: -300 })
  await t.wait(400)
  await t.drag(PIECE, { x: 600, y: 600 })
  deepEqual((await t.log("move")).slice(1), [
    [{ x: 0, y: 0 }],
    [{ x: 300, y: 240 }],
  ])
})

scenario("drag", "Escape puts it back and reports nothing kept", async (t) => {
  await t.press(PIECE)
  await t.moveTo({ x: 200, y: 150 })
  equal(await t.attribute(PIECE, "data-dragging"), "")
  await t.key("Escape")
  equal(await t.attribute(PIECE, "data-dragging"), null)
  equal(await offset(t), "")
  await t.release()
  deepEqual(await t.log("move"), [])
  deepEqual((await t.log("drag")).at(-1), [{ x: 0, y: 0 }])
})

scenario("drag", "the arrow keys move it and Home takes it back", async (t) => {
  await t.focus(PIECE)
  await t.key(
    "ArrowRight",
    "ArrowRight",
    "ArrowDown",
    "ArrowLeft",
    "ArrowUp",
    "ArrowUp"
  )
  deepEqual((await t.log("move")).at(-1), [{ x: 10, y: 0 }])
  equal((await t.log("move")).length, 5, "a key at the edge moves nothing")
  await t.heard("Moved to 10, 0")
  await t.key("Home")
  await t.heard("Moved to 0, 0")
  equal(await offset(t), "")
  equal(await t.attribute(PIECE, "aria-roledescription"), "draggable")
})

scenario(
  "drag, controlled",
  "a value fed back every frame isn't added twice",
  async (t) => {
    await t.drag(PIECE, { x: 50, y: 30 }, { steps: 8 })
    deepEqual(await t.log("move"), [[{ x: 50, y: 30 }]])
    equal(await offset(t), "50px 30px")
    await t.wait(400)
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 90, y: t.pointer.y + 60 })
    await t.key("Escape")
    await t.release()
    equal(await offset(t), "50px 30px", "Escape returns the app's value too")
    equal((await t.log("move")).length, 1)
  }
)

scenario(
  "drag, controlled",
  "it glides to a new value, and a hand catches it on the way",
  async (t) => {
    const start = await leftOf(t, PIECE)
    await slowly(t, async () => {
      await t.act("setValue", 200)
      const early = await leftOf(t, PIECE)
      ok(early < start + 100, `it sets off from where it was: ${early - start}`)
      await t.wait(200)
      const { x, y } = await middleOf(t, PIECE)
      ok(x > early, "it is on its way")
      await t.mouse.move(x, y)
      await t.mouse.down()
      await t.mouse.move(x + 5, y)
      await t.settle()
      near(await leftOf(t, PIECE), x + 5, "it is caught there", 45)
      const caught = await leftOf(t, PIECE)
      await t.wait(150)
      equal(await leftOf(t, PIECE), caught, "and held")
      await t.release()
      near(
        (await t.log("move")).at(-1)[0].x,
        caught - start,
        "where it is let go"
      )
    })
  }
)

scenario(
  "drag",
  "a key held down has it set off again without a stop",
  async (t) => {
    await t.focus(PIECE)
    for (let press = 0; press < 3; press++) {
      const wait = await t.get(PIECE, async (node) => {
        const key = { key: "ArrowRight", bubbles: true, cancelable: true }
        node.dispatchEvent(new KeyboardEvent("keydown", key))
        await Promise.resolve()
        const [{ startTime }] = node.getAnimations()
        return performance.now() - startTime
      })
      // One that has yet to start would draw the last frame again.
      ok(wait >= 0 && wait < 100, String(wait))
      await t.settle()
    }
    equal(await offset(t), "30px")
  }
)

scenario(
  "drag, observed",
  "content that asks if it is held renders twice a drag",
  async (t) => {
    await t.clearLog()
    await t.drag(PIECE, { x: 80, y: 60 }, { steps: 12 })
    const renders = (await t.log("render")).map(([dragging]) => dragging)
    // StrictMode renders everything twice.
    deepEqual(renders, [true, true, false, false])
  }
)

scenario(
  "drag on an axis and a grid",
  "it rests on the grid and keeps to its axis",
  async (t) => {
    await t.drag(PIECE, { x: 70, y: 40 })
    await t.wait(400)
    await t.drag(PIECE, { x: 80, y: 40 })
    await t.focus(PIECE)
    await t.key("ArrowRight", "ArrowDown")
    deepEqual(await t.log("move"), [
      [{ x: 50, y: 0 }],
      [{ x: 150, y: 0 }],
      [{ x: 200, y: 0 }],
    ])
  }
)

for (const [scene, scale] of [
  ["drag, scaled", 0.5],
  ["drag, zoomed", 1.5],
])
  scenario(scene, "it stays under the pointer", async (t) => {
    const before = await t.place(PIECE)
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 60, y: t.pointer.y + 30 })
    const during = await t.place(PIECE)
    near(during.x - before.x, 60, "across")
    near(during.y - before.y, 30, "down")
    await t.release()
    const [[{ x, y }]] = await t.log("move")
    near(x, 60 / scale, "x", 0.1)
    near(y, 30 / scale, "y", 0.1)
  })

scenario(
  "drag, scrolled",
  "it stays under the pointer while its list scrolls",
  async (t) => {
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 50, y: t.pointer.y + 30 })
    await t.mouse.wheel({ deltaY: 100 })
    await t.until(() => document.getElementById("scroller").scrollTop >= 100)
    await t.wait(100)
    await t.settle()
    const { point } = await t.place(PIECE)
    near(point.x, t.pointer.x, "x")
    near(point.y, t.pointer.y, "y")
    await t.release()
    deepEqual(await t.log("move"), [[{ x: 50, y: 130 }]])
  }
)

scenario(
  "drag, removed",
  "a piece can leave the page while it is held",
  async (t) => {
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 50, y: t.pointer.y + 30 })
    await t.act("remove")
    await t.moveTo({ x: t.pointer.x + 20, y: t.pointer.y })
    await t.release()
    deepEqual(await t.log("move"), [])
    await t.click("button")
    equal((await t.log("press")).length, 1, "the next press works")
  }
)

scenario(
  "drag a card",
  "a tap presses the card and travel moves it",
  async (t) => {
    await t.click("#card")
    equal((await t.log("press")).length, 1)
    await t.drag("#card", { x: 60, y: 20 })
    deepEqual(await t.log("move"), [[{ x: 60, y: 20 }]])
    await t.settle()
    equal((await t.log("press")).length, 1, "the drag doesn't press")
    await t.wait(400)
    await t.click("#card")
    equal((await t.log("press")).length, 2, "the next tap does")
  }
)

scenario(
  "drag a card",
  "a finger's short drag doesn't press either",
  async (t) => {
    await t.setTouch(true)
    const { point } = await t.place("#card")
    await t.touch([
      point,
      { x: point.x + 6, y: point.y + 5 },
      { x: point.x + 9, y: point.y + 6 },
    ])
    await t.lift()
    equal((await t.log("move")).length, 1)
    deepEqual(await t.log("press"), [])
  }
)

scenario(
  "drag a form",
  "controls keep their press and fields their caret",
  async (t) => {
    await t.drag("#act", { x: 40, y: 200 })
    await t.drag("input", { x: 40, y: 0 })
    deepEqual(await t.log(), [])
    equal(await t.focused(), "Name")
    await t.click("#act")
    equal((await t.log("press")).length, 1)
    await t.drag("#title", { x: 40, y: 0 })
    deepEqual(await t.log("move"), [[{ x: 40, y: 0 }]])
  }
)

scenario(
  "drag by a handle",
  "only the handle moves it, and the handle has the keys",
  async (t) => {
    await t.drag("#body", { x: 40, y: 0 })
    deepEqual(await t.log("move"), [])
    await t.drag("#title", { x: 40, y: 20 })
    deepEqual(await t.log("move"), [[{ x: 40, y: 20 }]])
    await t.focus("#title")
    await t.key("ArrowRight")
    deepEqual((await t.log("move")).at(-1), [{ x: 50, y: 20 }])
    equal(await t.focused(), "Move Window")
    equal(await t.attribute(PIECE, "tabindex"), null)
    equal(await t.style("#title", "cursor"), "grab")
    await t.press("#title")
    await t.moveTo({ x: t.pointer.x + 20, y: t.pointer.y })
    equal(await t.style("#title", "cursor"), "grabbing")
    await t.release()
  }
)

scenario(
  "drag in a box",
  "it starts where the app says and keeps to its axis and its box",
  async (t) => {
    equal(await t.get("#piece", (node) => node.tagName), "SECTION")
    near((await t.place("#piece")).y - (await t.place("#box")).y, 50, "start")
    await t.press("#piece")
    await t.moveTo({ x: t.pointer.x + 80, y: t.pointer.y + 400 }, 6)
    ok((await t.style("#piece", "opacity")) < 1, "it looks held")
    await t.release()
    deepEqual(await t.log("move"), [[{ x: 0, y: 140 }]])
    await t.focus("#piece")
    await t.key("ArrowUp", "ArrowRight")
    deepEqual((await t.log("move")).slice(1), [[{ x: 0, y: 115 }]])
    await t.key("Home")
    deepEqual((await t.log("move")).at(-1), [{ x: 0, y: 50 }])
  }
)

scenario("drag, off", "it stays, and Tab passes it", async (t) => {
  await t.drag("#piece", { y: 60 })
  deepEqual(await t.log(), [])
  equal(await t.attribute("#piece", "tabindex"), null)
  equal(await t.attribute("#piece", "aria-disabled"), "true")
})

scenario(
  "drag in a list that scrolls",
  "it stays under the pointer, and lands there",
  async (t) => {
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 50, y: t.pointer.y + 30 })
    await t.get("#scroller", (node) => node.scrollBy(0, 80))
    await t.settle()
    near((await t.place(PIECE)).point.y, t.pointer.y, "y")
    await t.release()
    deepEqual(await t.log("move"), [[{ x: 50, y: 110 }]])
  }
)

scenario(
  "drag in a part that sticks",
  "a page that scrolls behind it moves nothing",
  async (t) => {
    await t.press(PIECE)
    await t.moveTo({ x: t.pointer.x + 50, y: t.pointer.y + 30 })
    await t.get("#scroller", (node) => node.scrollBy(0, 80))
    await t.settle()
    near((await t.place(PIECE)).point.y, t.pointer.y, "y")
    await t.release()
    deepEqual(await t.log("move"), [[{ x: 50, y: 30 }]])
  }
)

scenario(
  "layers from inside",
  "a press in a layer opened from a part isn't the part's",
  async (t) => {
    for (const from of ["drag", "card", "swipe", "row"]) {
      await t.press("#from-" + from)
      await t.moveTo({ x: t.pointer.x + 60, y: t.pointer.y + 50 })
      equal(await t.count("[data-dragging], [data-swiping]"), 0, from)
      await t.release()
    }
    deepEqual(await t.log(), [])
    // Its words can be selected, and the field around it doesn't take the focus.
    await t.click("#from-field", { count: 2 })
    equal(await t.focused(), null)
    equal(
      await t.page.evaluate(() => getSelection().toString().trim()),
      "Words"
    )
  }
)

scenario(
  "another window",
  "parts work in a page that isn't the app's",
  async (t) => {
    const frame = t.page.frames().find((one) => one !== t.page.mainFrame())
    async function middle(selector) {
      await t.settle()
      const { x, y, width, height } = await (
        await frame.$(selector)
      ).boundingBox()
      return { x: x + width / 2, y: y + height / 2 }
    }
    async function drag(selector, target) {
      t.pointer = await middle(selector)
      await t.mouse.move(t.pointer.x, t.pointer.y)
      await t.mouse.down()
      await t.moveTo(
        typeof target === "string"
          ? await middle(target)
          : {
              x: t.pointer.x + (target.x ?? 0),
              y: t.pointer.y + (target.y ?? 0),
            },
        6
      )
      await t.release()
      await t.wait(300)
    }
    await drag("[aria-label=Note]", { x: 40, y: 20 })
    await drag("[aria-label=Card]", "#lane")
    await drag(grip("a"), { y: 60 })
    await drag(HANDLE, { x: 30 })
    deepEqual(await t.log(), [
      ["moved", { x: 40, y: 20 }],
      ["drop", "card", "inside", null],
      ["sorted", ["b", "a", "c"]],
      ["value", 130],
    ])

    const phone = await frame.$("[type=tel]")
    await phone.type("123456")
    await phone.press("Backspace")
    await phone.press("Backspace")
    await phone.press("Backspace")
    equal(await phone.evaluate((node) => node.value), "123")
    await (await frame.$("[role=switch]")).click()
    await (await frame.$("[type=reset]")).click()
    await t.settle()
    const isOn = (node) => node.getAttribute("aria-checked")
    equal(await (await frame.$("[role=switch]")).evaluate(isOn), "false")
  }
)

// --- Drag to a Drop ---------------------------------------------------------

const CARD = "[data-slot=composite-drag][aria-label=Card]"
const PHOTO = "[data-slot=composite-drag][aria-label=Photo]"

scenario(
  "transfer",
  "targets hear it come and go, and one takes it",
  async (t) => {
    await t.press(CARD)
    await t.moveTo((await t.place("#First")).point)
    equal(
      await t.count("[data-drop-state=available]"),
      1,
      "the other one offers itself"
    )
    equal(await t.count("[data-slot=composite-drop-indicator]"), 1)
    await t.moveTo((await t.place("#Second")).point)
    await t.release()
    deepEqual(await t.log(), [
      ["enter", "First", "card"],
      ["leave", "First", "card"],
      ["enter", "Second", "card"],
      ["drop", "Second", "card", "inside", "card"],
    ])
    await t.until(() => !document.querySelector(":popover-open"))
    equal(await t.count("[data-drop-state]"), 0)
    equal(await t.count("[data-slot=composite-drag]"), 2, "no stand-in is left")
  }
)

scenario("transfer", "a target that rejects it sends it back", async (t) => {
  const before = await t.place(PHOTO)
  await t.drag(PHOTO, "#First")
  deepEqual(await t.log(), [
    ["enter", "First", "photo"],
    ["reject", "First", "photo"],
  ])
  await t.heard("Photo can't go there")
  await t.until(() => !document.querySelector(":popover-open"))
  const after = await t.place(PHOTO)
  near(after.x, before.x, "x")
  near(after.y, before.y, "y")
})

scenario(
  "transfer",
  "Escape drops nothing and leaves the target",
  async (t) => {
    await t.press(CARD)
    await t.moveTo((await t.place("#First")).point)
    await t.key("Escape")
    await t.release()
    deepEqual(await t.log(), [
      ["enter", "First", "card"],
      ["leave", "First", "card"],
    ])
    await t.until(() => !document.querySelector(":popover-open"))
    equal(await t.count("[data-slot=composite-drag]"), 2)
  }
)

scenario("transfer", "a thrown card goes on before it returns", async (t) => {
  await slowly(t, async () => {
    for (let attempt = 0; attempt < 4; attempt++) {
      await t.press(CARD)
      const { x, y } = t.pointer
      // Without a rest at the end. A loaded machine may still make it one.
      await t.mouse.move(x + 120, y + 330, { steps: 12 })
      await t.mouse.up()
      await t.wait(100)
      const thrown = await leftOf(t, CARD)
      await finish(t, CARD)
      await t.until(isDown)
      near(await leftOf(t, CARD), x, "it is back in its place")
      if (thrown > x + 124) return
    }
    throw new Error("it stopped where it was let go")
  })
})

scenario("transfer", "a card lands in a place that scrolls away", async (t) => {
  await t.get("#root", (node) => (node.style.height = "3000px"))
  await t.press(CARD)
  await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 330 }, 3)
  await t.mouse.up()
  await t.page.evaluate(() => window.scrollTo(0, 60))
  const path = await follow(t, CARD, isDown)
  ok(path.length > 4, "it is still on its way")
  const last = path.slice(-4)
  ok(getLongest(last) < 12, JSON.stringify(last))
})

scenario("transfer", "the keyboard picks up, chooses and drops", async (t) => {
  await t.focus(CARD)
  await t.key(" ")
  await t.heard("Over First")
  await t.key("ArrowDown")
  await t.heard("Over Second")
  await t.key(" ")
  await t.heard("Card dropped")
  deepEqual((await t.log()).at(-1), [
    "drop",
    "Second",
    "card",
    "inside",
    "card",
  ])
  await t.key(" ", "Escape")
  await t.heard("Card returned to its place")
  equal(await t.count("[data-drop-state]"), 0)
  await t.focus(PHOTO)
  await t.key("Enter")
  await t.heard("No destination accepts this item")
})

scenario(
  "transfer to a line",
  "the near edge decides before or after",
  async (t) => {
    await t.drag(CARD, "#Second", { to: { x: 0.5, y: 0.2 } })
    await t.until(() => !document.querySelector(":popover-open"))
    await t.drag(CARD, "#Second", { to: { x: 0.5, y: 0.8 } })
    deepEqual(await t.log("drop"), [
      ["Second", "card", "before", "card"],
      ["Second", "card", "after", "card"],
    ])
  }
)

scenario(
  "transfer to a tree",
  "the middle of a row drops inside it",
  async (t) => {
    for (const y of [0.1, 0.5, 0.9]) {
      await t.drag(CARD, "#First", { to: { x: 0.5, y } })
      await t.until(() => !document.querySelector(":popover-open"))
    }
    deepEqual(
      (await t.log("drop")).map(([, , position]) => position),
      ["before", "inside", "after"]
    )
  }
)

scenario(
  "transfer sideways",
  "targets in a row split into left and right",
  async (t) => {
    await t.press(CARD)
    await t.moveTo((await t.place("#Second", { x: 0.2, y: 0.5 })).point)
    equal(
      await t.attribute("#Second", "class").then((c) => c.includes("is-over")),
      true
    )
    equal(await t.count("section span:not([aria-hidden])"), 2, "both offer")
    const line = await t.place("[data-slot=composite-drop-indicator]")
    const second = await t.place("#Second")
    near(line.height, second.height, "a line along its side")
    near(line.point.x, second.x - 8, "in the middle of the gap")
    await t.release()
    await t.until(() => !document.querySelector(":popover-open"))
    await t.drag(CARD, "#First", { to: { x: 0.8, y: 0.5 } })
    deepEqual(await t.log("drop"), [
      ["Second", "card", "before"],
      ["First", "card", "after"],
    ])
  }
)

const lane = (t, name) => t.texts(`#lane-${name} [data-slot=composite-drag]`)

scenario(
  "lanes",
  "a card leaves a clipped, moved lane and lands in another",
  async (t) => {
    const A = "[aria-label=a]"
    await t.press(A)
    await t.moveTo((await t.place("#lane-right")).point)
    equal(await t.count(":popover-open"), 1, "nothing clips it")
    const { point } = await t.place(A)
    near(point.x, t.pointer.x, "x")
    near(point.y, t.pointer.y, "y")
    await t.release()
    await t.until(() => !document.querySelector(":popover-open"))
    deepEqual(await lane(t, "left"), ["Card b"])
    deepEqual(await lane(t, "right"), ["Card c", "Card a"])
  }
)

scenario(
  "live lanes",
  "a card that moves is never in two places",
  async (t) => {
    const A = "[aria-label=a]"
    /** Where the page shows card a, and how much of it. */
    const seen = () =>
      t.page.evaluate(
        (selector) =>
          [...document.querySelectorAll(selector)]
            .filter((node) => getComputedStyle(node).visibility === "visible")
            .map((node) => node.closest("[id^=lane-]").id),
        A
      )
    await slowDown(t)
    await t.press(A)
    await t.moveTo((await t.place("#lane-right")).point)
    await t.release()
    equal(await t.count(A), 2, "the old one still leaves")
    deepEqual(await seen(), ["lane-right"])
    ok(
      await t.get("#lane-right " + A, (node) => node.matches(":popover-open")),
      "the new one lands"
    )
    // The app takes it back meanwhile.
    await t.act("setLanes", { left: ["a", "b"], right: ["c"] })
    ok((await seen()).includes("lane-left"))
    await speedUp(t)
    await t.until(
      () =>
        !document.querySelector(":popover-open") &&
        document.querySelectorAll("[aria-label=a]").length === 1
    )
    deepEqual(await seen(), ["lane-left"])
  }
)

scenario(
  "live lanes",
  "a card that goes away does so where it was let go",
  async (t) => {
    const A = "[aria-label=a]"
    const lift = async () => {
      await t.press(A)
      await t.moveTo((await t.place("#lane-bin")).point)
      await t.release()
    }
    await slowDown(t)
    await lift()
    const { point } = await t.place(A)
    near(point.x, t.pointer.x, "x")
    near(point.y, t.pointer.y, "y")
    equal(await t.count(":popover-open"), 1, "nothing clips it")
    // An undo finds it there.
    await speedUp(t)
    await t.act("setLanes", { left: ["a", "b"], right: ["c"] })
    await t.until(() => !document.querySelector(":popover-open"))
    deepEqual(await lane(t, "left"), ["Card a", "Card b"])
    equal(await t.style(A, "opacity"), "1")

    await lift()
    await t.until(() => !document.querySelector("[aria-label=a]"))
    equal(await t.count(":popover-open, [popover]"), 0)
    deepEqual(await lane(t, "left"), ["Card b"])
  }
)

scenario("lanes", "a keyboard move keeps the focus on the card", async (t) => {
  await t.focus("[aria-label=a]")
  await t.key(" ", " ")
  deepEqual(await lane(t, "right"), ["Card c", "Card a"])
  equal(await t.focused(), "a")
  await t.key(" ", " ")
  deepEqual(await lane(t, "left"), ["Card b", "Card a"])
  equal(await t.focused(), "a")
})

scenario("lanes", "a finger holds a card to move it", async (t) => {
  await t.setTouch(true)
  const from = (await t.place("[aria-label=a]")).point
  const to = (await t.place("#lane-right")).point
  await t.touch([
    from,
    { x: from.x + 20, y: from.y + 20, after: 350 },
    { x: (from.x + to.x) / 2, y: to.y },
    to,
  ])
  await t.lift()
  deepEqual(await lane(t, "right"), ["Card c", "Card a"])
})

scenario(
  "far target",
  "the list under the pointer scrolls to reach a row",
  async (t) => {
    await t.press(CARD)
    await t.moveTo((await t.place("#scroller", { x: 0.5, y: 0.97 })).point)
    await t.until(() => document.getElementById("scroller").scrollTop > 400)
    await t.release()
    const [[index]] = await t.log("drop")
    ok(index > 10, `it dropped on row ${index}`)
  }
)

scenario(
  "covered target",
  "a panel over a target takes the drop, which goes nowhere",
  async (t) => {
    const { point } = await t.place("#palette")
    await t.press(CARD)
    await t.moveTo(point)
    equal(await t.count("[data-drop-state=accepted]"), 0)
    await t.release()
    await t.until(() => !document.querySelector(":popover-open"))
    deepEqual(await t.log("drop"), [])
    await t.drag(CARD, "#lane", { to: { x: 0.9, y: 0.9 } })
    equal((await t.log("drop")).length, 1, "beside it, the target does")
  }
)

scenario(
  "covered target, broken",
  "an app's error is reported and the card still lands",
  async (t) => {
    await t.press(CARD)
    await t.moveTo((await t.place("#lane", { x: 0.9, y: 0.9 })).point)
    await t.moveTo({ x: t.pointer.x + 300, y: t.pointer.y })
    await t.moveTo({ x: t.pointer.x - 300, y: t.pointer.y })
    await t.release()
    await t.until(() => !document.querySelector(":popover-open"))
    equal(await t.count("[data-dragging], [data-drop-state]"), 0)
    equal((await t.log("drop")).length, 1)
    await t.until(() => true)
    equal(t.errors.length, 3, "in, out and in again")
    ok(t.errors.every((error) => error.includes("broken")))
    t.errors.length = 0
  }
)

scenario(
  "changing targets",
  "the keyboard offers what is there now",
  async (t) => {
    await t.focus(CARD)
    await t.key(" ")
    await t.heard("Over one")
    await t.act("setNames", ["one", "three"])
    await t.key("ArrowDown")
    await t.heard("Over three")
    await t.key("ArrowDown")
    await t.heard("Over one")
    // Gone before the card is put down: there is nothing to put it on.
    await t.act("setNames", ["three"])
    await t.key(" ")
    await t.heard("Card returned to its place")
    deepEqual(await t.log("drop"), [])
    equal(await t.attribute(CARD, "data-dragging"), null)
    await t.key(" ", " ")
    deepEqual(await t.log("drop"), [["three"]])
  }
)

scenario(
  "changing targets",
  "a card that is turned off is put back",
  async (t) => {
    await t.focus(CARD)
    await t.key(" ")
    await t.heard("Over one")
    await t.act("setOff", true)
    await t.heard("Card returned to its place")
    equal(await t.count("[data-dragging], [data-drop-state]"), 0)
    await t.act("setOff", false)
    await t.focus(CARD)
    await t.key(" ", " ")
    deepEqual(await t.log("drop"), [["one"]])
  }
)

// --- Files from the device --------------------------------------------------

const ZONE = "[data-slot=composite-drop]"
const PICKER = ZONE + " > input"
const desktop = mkdtempSync(path.join(tmpdir(), "composite-files-"))
function file(name, size = 10) {
  const target = path.join(desktop, name)
  writeFileSync(target, Buffer.alloc(size))
  return target
}
const beach = file("beach.png")
const forest = file("forest.png")
const poster = file("poster.png", 4000)
const letter = file("letter.pdf")

scenario("files", "a press and a key open the picker", async (t) => {
  await t.pick(() => t.click(ZONE), [beach])
  await t.heard("Added beach.png")
  equal((await t.log("click")).length, 1, "one press is one click")
  equal(await t.text("#count"), "1")
  const ring = () => t.style(ZONE, "boxShadow")
  const plain = await ring()
  await t.key("Shift+Tab", "Tab")
  notEqual(
    await ring(),
    plain,
    "a key shows where the focus is, a press didn't"
  )
  await t.setMedia({ "forced-colors": "active" })
  equal(await t.style(ZONE, "outlineStyle"), "solid", "in a contrast theme too")
  await t.setMedia({ "forced-colors": "none" })
  const root = await t.page.$(PICKER)
  const { name, focused } = await t.page.accessibility.snapshot({ root })
  deepEqual([name, focused], ["Choose 1", true], "the zone's words name it")
  await t.pick(() => t.key("Enter"), [forest])
  await t.pick(() => t.key(" "), [forest])
  deepEqual(
    await t.log("files"),
    [["beach.png"], ["forest.png"], ["forest.png"]],
    "a new one replaces the last, and the same one counts again"
  )
})

scenario("files", "dropped files are checked, and it says why", async (t) => {
  const { point, x } = await t.place(ZONE)
  const files = [letter, poster, beach, forest]
  await t.carry("dragEnter", point, files)
  equal(await t.text("#prompt"), "Release")
  equal(await t.attribute(ZONE, "data-drop-state"), "active")
  // Over the words inside it, then out and back.
  await t.carry("dragOver", (await t.place("#prompt")).point, files)
  equal(await t.text("#prompt"), "Release")
  await t.carry("dragOver", { x: x + 2, y: 700 }, files)
  equal(await t.text("#prompt"), "Choose")
  await t.carry("dragOver", point, files)
  await t.carry("drop", point, files)
  equal(await t.text("#prompt"), "Choose")
  deepEqual(await t.log(), [
    ["files", "beach.png"],
    ["reject", "letter.pdf type", "poster.png size", "forest.png count"],
  ])
  await t.heard("letter.pdf not added: wrong type")
})

scenario(
  "files",
  "a leave that doesn't say where to only counts when nothing follows",
  async (t) => {
    const { point } = await t.place(ZONE)
    // What Safari sends on the way to a child, and every browser when Escape
    // cancels the drag or the files leave the window.
    const leave = () =>
      t.get(ZONE, (node) => {
        node.dispatchEvent(new DragEvent("dragleave", { bubbles: true }))
      })
    await t.carry("dragEnter", point, [beach])
    await leave()
    await t.carry("dragOver", point, [beach])
    await t.wait(250)
    equal(await t.text("#prompt"), "Release")
    await leave()
    await t.until(
      () => document.getElementById("prompt").textContent === "Choose"
    )
    deepEqual(await t.log(), [])
  }
)

scenario("several files", "the app removes one and adds more", async (t) => {
  await t.pick(() => t.click("#prompt"), [beach, forest])
  await t.heard("Added 2 files")
  await t.click("button::text=Remove")
  equal(await t.text("#count"), "1", "and the picker stayed closed")
  await t.pick(() => t.click("#prompt"), [poster, beach])
  deepEqual(await t.log(), [
    ["files", "beach.png", "forest.png"],
    ["files", "forest.png", "beach.png"],
    ["reject", "poster.png size"],
  ])
  await t.pick(() => t.click("#prompt"), [beach, forest])
  deepEqual((await t.log()).slice(3), [
    ["files", "forest.png", "beach.png", "beach.png"],
    ["reject", "forest.png count"],
  ])
  deepEqual(await audit(t), [])
})

scenario("files, off", "takes nothing and can't be reached", async (t) => {
  const { point } = await t.place(ZONE)
  await t.carry("dragEnter", point, [beach])
  equal(await t.text("#prompt"), "Choose")
  await t.carry("dragOver", point, [beach])
  await t.carry("drop", point, [beach])
  await t.key("Tab")
  equal(await t.focused(), null)
  equal(await t.get(PICKER, (node) => node.disabled), true)
  deepEqual(await t.log(), [])
})

// --- Sort -------------------------------------------------------------------

const row = (id) => `[data-slot=composite-sort-item][data-composite-id=${id}]`
const grip = (id) => `${row(id)} [data-slot=composite-sort-handle]`

/** The order people see: a held row counts where its stand-in is. */
function readOrder(list, expected) {
  const order = [
    ...document.querySelectorAll(`${list} [data-slot=composite-sort]`),
  ]
    .flatMap((sort) => {
      const held = sort.querySelector(":scope > [data-dragging]")
      return [...sort.children]
        .filter((child) => child !== held)
        .map((child) => (child.dataset.compositeId ? child : held))
    })
    .map((row) => row?.dataset.compositeId ?? "")
    .join("")
  return expected === undefined ? order : order === expected
}
const order = (t, list = "body") => t.page.evaluate(readOrder, list)
/** When each row mounted: a new number means React built it again. */
function births(t) {
  return t.page.$$eval("[data-born]", (nodes) =>
    Object.fromEntries(
      nodes.map((node) => [node.textContent.trim(), node.dataset.born])
    )
  )
}
async function landed(t) {
  await t.until(() => !document.querySelector("[data-dragging], :popover-open"))
  await t.settle()
}
/** Drags a row onto another and waits for the list to make room. */
async function carry(t, id, target, { via = grip, at, room } = {}) {
  await t.press(via(id))
  await t.moveTo((await t.place(target, at)).point, 6)
  if (room) await t.until(readOrder, "body", room)
  await t.release()
  await landed(t)
}

scenario(
  "sort",
  "a row lands where it is dropped and none mounts again",
  async (t) => {
    const before = await births(t)
    await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
    deepEqual(await t.log("move"), [
      [
        ["b", "c", "a", "d"],
        { id: "a", from: 0, to: 2, before: "d", after: "c" },
      ],
    ])
    equal(await order(t), "bcad")
    deepEqual(await births(t), before)
    await carry(t, "d", row("b"), { at: { x: 0.5, y: 0.2 }, room: "dbca" })
    equal(await order(t), "dbca")
    deepEqual(await births(t), before)
  }
)

scenario("sort", "Escape during a drag keeps the order", async (t) => {
  await t.press(grip("a"))
  await t.moveTo((await t.place(row("c"))).point, 6)
  await t.key("Escape")
  await t.release()
  await landed(t)
  equal(await order(t), "abcd")
  deepEqual(await t.log("move"), [])
})

scenario(
  "sort",
  "the keyboard picks up, moves, drops and takes back",
  async (t) => {
    await t.focus(grip("a"))
    await t.key(" ", "ArrowDown", "ArrowDown")
    await t.heard("a moved to position 3 of 4")
    equal(await order(t), "bcad")
    equal(await t.focused(), "Move a", "the focus goes with it")
    equal(await t.attribute(grip("a"), "aria-pressed"), "true")
    await t.key("Escape")
    equal(await order(t), "abcd")
    await t.heard("a returned to its place")
    await t.key("ArrowDown", " ")
    equal(await order(t), "bacd", "arrows work without picking up")
    await t.key("Shift+Alt+ArrowUp")
    equal(await order(t), "abcd")
  }
)

scenario("sort", "rows can join and leave after a drag", async (t) => {
  await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
  await t.act("setItems", ["e", "b", "a", "f"])
  equal(await order(t), "ebaf")
  await carry(t, "f", row("e"), { at: { x: 0.5, y: 0.2 }, room: "feba" })
  equal(await order(t), "feba")
})

scenario("sort sideways", "a strip sorts across", async (t) => {
  await carry(t, "a", row("b"), { at: { x: 0.8, y: 0.5 }, room: "bacd" })
  equal(await order(t), "bacd")
  await t.focus(grip("a"))
  await t.key("ArrowRight")
  equal(await order(t), "bcad")
})

scenario(
  "sort sideways, right to left",
  "the left arrow moves a row on",
  async (t) => {
    await t.focus(grip("a"))
    await t.key("ArrowLeft")
    equal(await order(t), "bacd")
    await carry(t, "b", row("a"), { at: { x: 0.2, y: 0.5 }, room: "abcd" })
    equal(await order(t), "abcd")
  }
)

scenario("sort a grid", "a tile moves by columns and rows", async (t) => {
  await t.focus(grip("a"))
  await t.key("ArrowDown")
  equal(await order(t), "bcdae")
  await t.key("ArrowRight")
  equal(await order(t), "bcdea")
  await t.key("ArrowRight")
  equal(await order(t), "bcdea", "the last one has nowhere to go")
  await carry(t, "b", row("e"), { room: "cdeba" }).catch(() => {
    throw new Error("the grid never made room")
  })
  equal(await order(t), "cdeba")
})

scenario("sort around a pin", "nothing crosses a pinned row", async (t) => {
  await t.focus(grip("a"))
  await t.key("ArrowDown")
  await t.heard("a can't move past b")
  await carry(t, "c", row("a"))
  equal(await order(t), "abcd")
  equal(await t.count(grip("b")), 0)
  await carry(t, "c", row("d"), { at: { x: 0.5, y: 0.8 }, room: "abdc" })
  equal(await order(t), "abdc")
})

scenario("sort, off", "a list that is off has no grips", async (t) => {
  equal(await t.count("[data-slot=composite-sort-handle]"), 0)
  await t.drag(row("a"), row("c"))
  equal(await order(t), "abcd")
})

scenario(
  "sort, refused",
  "an app that keeps its order gets it back",
  async (t) => {
    const before = await births(t)
    await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
    equal(await order(t), "abcd")
    deepEqual(await births(t), before)
    await carry(t, "d", row("b"), { at: { x: 0.5, y: 0.2 }, room: "adbc" })
    equal(await order(t), "abcd")
    equal((await t.log("move")).length, 2)
  }
)

scenario(
  "sort, reversed",
  "an app that chooses another order gets that one",
  async (t) => {
    await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
    equal(await order(t), "dacb")
    await carry(t, "d", row("a"), { at: { x: 0.5, y: 0.8 }, room: "adcb" })
    equal(await order(t), "bcda")
  }
)

scenario(
  "sort whole rows",
  "a row moves by any part but its fields",
  async (t) => {
    await t.click(`${row("a")} button`)
    deepEqual(await t.log("press"), [["a"]])
    await t.click(`${row("a")} input`)
    await t.key("End")
    await t.type("!")
    equal(await t.get(`${row("a")} input`, (node) => node.value), "text a!")
    await t.drag(`${row("a")} input`, `${row("c")} input`)
    equal(await order(t), "abc")
    await carry(t, "a", row("b"), {
      via: (id) => `${row(id)} button`,
      at: { x: 0.2, y: 0.9 },
      room: "bac",
    })
    equal(await order(t), "bac")
    equal((await t.log("press")).length, 1, "the drag doesn't press")
    await t.focus(`${row("a")} input`)
    await t.key("Shift+Alt+ArrowDown")
    equal(await order(t), "bca")
    await t.focus(`${row("a")} button`)
    await t.key("Shift+Alt+ArrowUp")
    equal(await order(t), "bac")
  }
)

scenario(
  "sort between lanes",
  "a row crosses over and the others stay",
  async (t) => {
    const { a, ...others } = await births(t)
    ok(a)
    await carry(t, "a", "#lane-right", { at: { x: 0.5, y: 0.8 } })
    equal(await order(t, "#lane-left"), "bc")
    equal(await order(t, "#lane-right"), "da")
    const after = await births(t)
    for (const id of Object.keys(others)) equal(after[id], others[id], id)
    await carry(t, "a", "#lane-left", { at: { x: 0.5, y: 0.8 } })
    equal(await order(t, "#lane-left"), "bca")
    await carry(t, "c", row("b"), { at: { x: 0.5, y: 0.2 }, room: "cbad" })
    equal(await order(t, "#lane-left"), "cba")
  }
)

scenario(
  "sort between lanes",
  "a target that rejects a row sends it back",
  async (t) => {
    await carry(t, "a", "#bin")
    deepEqual(await t.log(), [["reject", "a"]])
    equal(await order(t, "#lane-left"), "abc")
    equal(await t.count("[data-drop-state]"), 0)
  }
)

scenario(
  "sort rows of all sizes",
  "a small row and a tall one pass each other once",
  async (t) => {
    // Far enough for the small row to cover half of the tall one.
    const { height } = await t.place(row("b"))
    await t.press(grip("a"))
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y + height / 2 - 10 }, 6)
    equal(await order(t), "abcd")
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 20 }, 4)
    equal(await order(t), "bacd")
    // Resting there, nothing swaps back.
    await t.wait(300)
    equal(await order(t), "bacd")
    await t.release()
    await landed(t)
    equal(await order(t), "bacd")
    await carry(t, "b", row("d"), { at: { x: 0.5, y: 0.9 }, room: "acdb" })
    equal(await order(t), "acdb")
  }
)

scenario(
  "sort within bounds",
  "a held row stays inside the list",
  async (t) => {
    const list = await t.place("[data-slot=composite-sort]")
    await t.press(grip("b"))
    for (const [x, y] of [
      [-300, -300],
      [400, 500],
    ]) {
      await t.moveTo({ x: t.pointer.x + x, y: t.pointer.y + y }, 4)
      const held = await t.place(row("b"))
      const isInside =
        held.x >= list.x - 0.5 &&
        held.y >= list.y - 0.5 &&
        held.x + held.width <= list.x + list.width + 0.5 &&
        held.y + held.height <= list.y + list.height + 0.5
      ok(isInside, JSON.stringify({ held, list }))
    }
    equal(await order(t), "acdb")
    await t.release()
    await landed(t)
    equal(await order(t), "acdb")
  }
)

scenario(
  "sort a scaled list",
  "a row stays under the pointer and keeps its size",
  async (t) => {
    const before = await t.place(row("a"))
    await t.press(grip("a"))
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 53 }, 6)
    const held = await t.place(row("a"))
    near(held.y - before.y, 53, "travel")
    near(held.width, before.width, "width")
    near(held.height, before.height, "height")
    equal(await order(t), "bcad")
    await t.release()
    await landed(t)
    equal(await order(t), "bcad")
  }
)

scenario(
  "sort by your own grip",
  "the grip goes where the app puts it, and shows what it draws",
  async (t) => {
    const own = (id) => `${row(id)} .own-grip`
    deepEqual(await t.texts(".own-grip"), ["1", "2", "3", "4"])
    await carry(t, "a", row("b"), {
      via: own,
      at: { x: 0.5, y: 0.8 },
      room: "bacd",
    })
    equal(await order(t), "bacd")
    deepEqual(await t.texts(".own-grip"), ["1", "2", "3", "4"])
    await t.drag(`${row("b")} [data-born]`, row("d"))
    equal(await order(t), "bacd", "only the grip moves a row")
  }
)

scenario(
  "sort with a grip inside",
  "the row fills the list and the grip is over its end",
  async (t) => {
    const [list, item, handle] = [
      await t.place("[data-slot=composite-sort]"),
      await t.place(row("a")),
      await t.place(grip("a")),
    ]
    near(item.width, list.width, "the row's width")
    near(
      (await t.place(`${row("a")} [data-slot=composite-surface]`)).width,
      list.width,
      "and its content's"
    )
    near(handle.x + handle.width, item.x + item.width - 4, "the grip's end")
    near(handle.point.y, item.point.y, "halfway up")
    await carry(t, "a", row("b"), { room: "bacd", at: { x: 0.95, y: 0.6 } })
    equal(await order(t), "bacd")
  }
)

scenario(
  "sort chips that wrap",
  "a chip changes lines, and rests where a hand holds it",
  async (t) => {
    const list = await t.place("[data-slot=composite-sort]")
    await t.press(row("d"))
    await t.moveTo({ x: list.x + 50, y: list.y + 169 }, 8)
    const shown = await order(t)
    ok(shown.indexOf("d") > 4, shown)
    // A hand that trembles changes nothing.
    for (const by of [2, -2, 3, -3, 1]) {
      await t.moveTo({ x: t.pointer.x + by, y: t.pointer.y - by }, 1)
      equal(await order(t), shown)
    }
    await t.release()
    await landed(t)
    equal(await order(t), shown)
    await carry(t, "d", row("a"), { via: row, at: { x: 0.1, y: 0.5 } })
    equal((await order(t))[0], "d", "and back to the first line")
  }
)

scenario(
  "sort a long list",
  "it scrolls under a row held at its edge, to the last place",
  async (t) => {
    const scroller = await t.place("#scroller")
    await t.press(grip("r0"))
    await t.moveTo({ x: t.pointer.x, y: scroller.y + scroller.height - 6 }, 6)
    const atEnd = (node) =>
      node.scrollTop >= node.scrollHeight - node.clientHeight - 1
    await t.until(`() => (${atEnd})(document.getElementById("scroller"))`)
    await t.settle()
    await t.release()
    await landed(t)
    const [[next]] = await t.log("move")
    ok(next.indexOf("r0") >= 57, next.indexOf("r0"))
    ok(await t.get("#scroller", atEnd), "and stays there")
  }
)

scenario(
  "sort lists",
  "a press belongs to the innermost list that takes it",
  async (t) => {
    await carry(t, "x1", row("x2"), { at: { x: 0.5, y: 0.9 } })
    deepEqual((await t.log("move")).at(-1)[0], ["x2", "x1", "x3"])
    // The inner rows have grips, so the rest of one carries the whole group.
    await carry(t, "x", row("y"), {
      via: () => `${row("x3")} [data-born]`,
      at: { x: 0.5, y: 0.9 },
    })
    deepEqual((await t.log("move")).at(-1)[0], ["y", "x"])
    equal((await t.log("move")).length, 2)
  }
)

scenario("sort", "a dropped row glides to its place", async (t) => {
  await slowly(t, async () => {
    await t.press(grip("a"))
    await t.moveTo((await t.place(row("c"), { x: 0.5, y: 0.8 })).point, 5)
    // Held still for a moment, so that it isn't thrown.
    await t.wait(100)
    const held = await middleOf(t, row("a"))
    await t.release()
    // It starts from where it was let go, and is still on its way.
    const early = await middleOf(t, row("a"))
    const end = await middleOf(t, row("d"))
    ok(Math.abs(early.y - held.y) < 12, JSON.stringify({ held, early }))
    ok(early.y < end.y)
    equal(await t.count(":popover-open"), 1)
  })
  await landed(t)
  equal(await order(t), "bcad")
})

scenario("sort", "the keyboard's moves glide too", async (t) => {
  const start = await middleOf(t, row("a"))
  const end = await middleOf(t, row("b"))
  await slowly(t, async () => {
    await t.focus(grip("a"))
    await t.keyboard.press("ArrowDown")
    const early = await middleOf(t, row("a"))
    ok(early.y < (start.y + end.y) / 2, JSON.stringify({ start, early, end }))
    equal(await order(t), "bacd")
  })
})

scenario("sort", "what the app moves, adds or drops glides", async (t) => {
  /** Where the rows are drawn at a share of their way. */
  const placesAt = (share) =>
    t.page.evaluate((share) => {
      const rows = [
        ...document.querySelectorAll("[data-slot=composite-sort-item]"),
      ]
      for (const animation of rows.flatMap((node) => node.getAnimations())) {
        animation.pause()
        animation.currentTime =
          animation.effect.getComputedTiming().endTime * share
      }
      return Object.fromEntries(
        rows.map((node) => [
          node.textContent.at(-1),
          Math.round(node.getBoundingClientRect().top),
        ])
      )
    }, share)
  const start = await placesAt(0)
  await slowDown(t)
  await t.act("setItems", ["a", "c", "d"])
  const { b: _, ...others } = start
  deepEqual(await placesAt(0), others, "they start from where they were")
  const { d } = await placesAt(0.2)
  ok(d < start.d && d > start.c, `it is on its way: ${d}`)
  // A change halfway turns them around from there.
  await t.act("setItems", ["d", "a", "b", "c"])
  const now = await placesAt(0)
  equal(now.d, d)
  equal(now.a, start.a)
  equal(now.b, start.c, "a new one is just there")
  await speedUp(t)
  deepEqual(await placesAt(1), {
    d: start.a,
    a: start.b,
    b: start.c,
    c: start.d,
  })
})

scenario("sort", "drags follow each other without waiting", async (t) => {
  const second = await middleOf(t, grip("b"))
  await slowly(t, async () => {
    await t.press(grip("a"))
    await t.moveTo((await t.place(row("d"), { x: 0.5, y: 0.8 })).point, 5)
    await t.release()
    // Row b is caught while a still lands and the others make room.
    equal(await t.count(":popover-open"), 1)
    t.pointer = await middleOf(t, grip("b"))
    await t.mouse.move(t.pointer.x, t.pointer.y)
    await t.mouse.down()
    await t.moveTo({ x: t.pointer.x, y: second.y + 60 }, 3)
    await t.moveTo(second, 3)
    equal(await t.count(":popover-open"), 1, "only one row is up")
    equal(await order(t), "cbda")
    await t.release()
  })
  await landed(t)
  equal(await order(t), "cbda")
  equal(await t.count("[data-slot=composite-sort] > *"), 4)
})

scenario(
  "sort",
  "a held row stays up while the list changes around it",
  async (t) => {
    const isUp = () => t.get(row("b"), (node) => node.matches(":popover-open"))
    await t.press(grip("b"))
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 20 })
    const { y } = await t.place(row("b"))
    // One that joins, then one that jumps ahead, which moves the held row.
    await t.act("setItems", ["a", "b", "c", "d", "e"])
    ok(await isUp())
    await t.act("setItems", ["d", "a", "b", "c", "e"])
    ok(await isUp())
    near((await t.place(row("b"))).y, y, "it stays under the pointer")
    await t.moveTo((await t.place(row("e"), { x: 0.5, y: 0.9 })).point, 6)
    equal(await order(t), "daceb")
    await t.release()
    await landed(t)
    equal(await order(t), "daceb")
  }
)

scenario("sort", "a held row that the app removes is let go", async (t) => {
  await t.press(grip("a"))
  await t.moveTo((await t.place(row("b"))).point)
  await t.act("setItems", ["b", "c", "d"])
  equal(await order(t), "bcd")
  equal(await t.count("[data-slot=composite-sort] > *"), 3)
  await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 60 })
  await t.release()
  deepEqual(await t.log("move"), [])
  await carry(t, "b", row("c"), { at: { x: 0.5, y: 0.8 }, room: "cbd" })
  equal(await order(t), "cbd")
})

scenario("sort", "the pointer shows that it holds the row", async (t) => {
  await t.press(grip("a"))
  await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 20 })
  equal(
    await t.get(
      grip("a"),
      (node) => node.hasPointerCapture(1) && getComputedStyle(node).cursor
    ),
    "grabbing"
  )
  await t.release()
})

scenario(
  "sort",
  "with motion reduced, rows jump to their places",
  async (t) => {
    await t.setMedia({ "prefers-reduced-motion": "reduce" })
    const running = () =>
      t.page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (animation) =>
                "translate" in (animation.effect.getKeyframes()[0] ?? {})
            ).length
      )
    await t.press(grip("a"))
    await t.moveTo((await t.place(row("c"), { x: 0.5, y: 0.8 })).point, 4)
    equal(await order(t), "bcad")
    equal(await running(), 0)
    await t.release()
    equal(await running(), 0)
    equal(await t.count(":popover-open"), 0)
    equal(await order(t), "bcad")
  }
)

scenario("sort", "a finger on the grip moves a row at once", async (t) => {
  await t.setTouch(true)
  const { point } = await t.place(grip("a"))
  const target = await t.place(row("c"), { x: 0.5, y: 0.8 })
  await t.touch([
    point,
    { x: point.x, y: point.y + 10 },
    { x: point.x, y: target.point.y - 10 },
    { x: point.x, y: target.point.y },
  ])
  equal(await order(t), "bcad")
  await t.lift()
  await landed(t)
  equal(await order(t), "bcad")
})

scenario(
  "sort whole rows",
  "a finger rests on a row to pick it up, and passes over it otherwise",
  async (t) => {
    await t.setTouch(true)
    const { point } = await t.place(`${row("a")} button`)
    const target = await t.place(row("b"), { x: 0.5, y: 0.9 })
    const way = [
      { x: point.x, y: point.y + 12 },
      { x: point.x, y: target.point.y },
    ]
    await t.touch([point, ...way])
    equal(await t.count("[data-dragging]"), 0)
    await t.lift()
    equal(await order(t), "abc")
    await t.touch([point, { ...way[0], after: 330 }, way[1]])
    equal(await order(t), "bac")
    await t.lift()
    await landed(t)
    equal(await order(t), "bac")
    deepEqual(await t.log("press"), [])
  }
)

scenario(
  "sort",
  "Escape takes a move back and leaves what changed meanwhile",
  async (t) => {
    await t.focus(grip("a"))
    await t.key(" ", "ArrowDown", "ArrowDown")
    equal(await order(t), "bcad")
    await t.act("setItems", ["b", "a", "d", "e"])
    await t.key("Escape")
    equal(await order(t), "abde", "none comes back and none is lost")
  }
)

scenario(
  "sort",
  "a row picked up in a list that is turned off is let go",
  async (t) => {
    await t.focus(grip("a"))
    await t.key(" ", "ArrowDown")
    equal(await t.count("[data-grabbed]"), 1)
    await t.act("setOff", true)
    await t.act("setOff", false)
    equal(await t.count("[data-grabbed]"), 0)
    equal(await order(t), "bacd")
    // The same goes for one that leaves the list and comes back.
    await t.focus(grip("a"))
    await t.key(" ")
    await t.act("setItems", ["b", "c"])
    await t.act("setItems", ["a", "b", "c"])
    equal(await t.count("[data-grabbed]"), 0)
  }
)

scenario(
  "sort chips from the keyboard",
  "arrows go by what is beside and what is below",
  async (t) => {
    equal(await order(t), "abcdef")
    const lines = await t.page.evaluate(() =>
      Object.values(
        Object.groupBy(
          document.querySelectorAll("[data-slot=composite-sort-item]"),
          (node) => node.offsetTop
        )
      ).map((line) => line.map((node) => node.dataset.compositeId).join(""))
    )
    deepEqual(lines, ["abc", "def"], "two lines to move between")
    await t.focus(grip("a"))
    await t.key("ArrowRight")
    equal(await order(t), "bacdef")
    await t.focus(grip("b"))
    await t.key("ArrowDown")
    equal(await order(t), "acdbef", "under it")
    await t.focus(grip("f"))
    await t.key("ArrowRight")
    equal(await order(t), "acdbef", "the last one has nowhere to go")
  }
)

scenario(
  "sort whole rows",
  "a text field keeps the keys that move its caret",
  async (t) => {
    const field = `${row("a")} input`
    await t.focus(field)
    await t.key("End", "Shift+Alt+ArrowLeft")
    equal(await order(t), "abc")
  }
)

scenario(
  "sort, saved later",
  "the list shows the new order at once, and keeps it",
  async (t) => {
    await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
    equal(await order(t), "bcad")
    await t.act("save")
    await t.wait(50)
    equal(await order(t), "bcad")
  }
)

scenario("sort, not saved", "the old order comes back", async (t) => {
  await carry(t, "a", row("c"), { at: { x: 0.5, y: 0.8 }, room: "bcad" })
  equal(await order(t), "bcad")
  await t.act("save")
  await t.until(readOrder, "body", "abcd")
})

// --- Scroll -----------------------------------------------------------------

scenario(
  "growing scroll",
  "it is a tab stop only while there is more to see",
  async (t) => {
    equal(await t.attribute("#scroller", "tabindex"), null)
    await t.act("setCount", 20)
    await t.until(() => document.getElementById("scroller").tabIndex === 0)
    await t.get("#scroller", (node) => (node.scrollTop = 9999))
    await t.until(
      () =>
        JSON.stringify(window.__log.at(-1)?.[1]) ===
        '{"start":true,"end":false}'
    )
    deepEqual(await t.log("edges"), [
      [{ start: false, end: false }],
      [{ start: false, end: true }],
      [{ start: true, end: false }],
    ])
    equal(await t.attribute("#scroller", "role"), "region")
    await t.act("setCount", 1)
    await t.until(
      () => !document.getElementById("scroller").hasAttribute("tabindex")
    )
  }
)

async function spin(t, deltaY) {
  t.pointer = (await t.place("#strip")).point
  await t.mouse.move(t.pointer.x, t.pointer.y)
  await t.mouse.wheel({ deltaY })
  await t.wait(500)
}
const scrolled = (t) => t.get("#strip", (node) => Math.round(node.scrollLeft))

scenario(
  "strip",
  "the wheel moves a strip that nothing else scrolls",
  async (t) => {
    await spin(t, 120)
    near(await scrolled(t), 120, "right")
    await spin(t, -120)
    near(await scrolled(t), 0, "back")
  }
)

scenario("strip on a tall page", "the wheel stays the page's", async (t) => {
  await spin(t, 120)
  equal(await scrolled(t), 0)
  ok((await t.page.evaluate(() => window.scrollY)) > 0)
})

scenario(
  "snap stops",
  "each child stops, or each child of one wrapper, and an item may differ",
  async (t) => {
    const stop = (id) =>
      t.get("#" + id, (node) => getComputedStyle(node).scrollSnapAlign)
    equal(await stop("one"), "start")
    equal(await stop("two"), "center")
    equal(await stop("one-inside"), "none")
    equal(await stop("three"), "start")
    equal(await stop("three-inside"), "none")
    equal(await stop("inner"), "start")
    equal(await stop("four"), "start")
    equal(await stop("four-inside"), "none")
  }
)

/** Sends notches of a mouse wheel at once, and says whether the strip took the last. */
const notch = (t, count = 1, init = { deltaY: 100, wheelDeltaY: -120 }) =>
  t.get(
    "#strip",
    (node, count, init) => {
      let isTaken = false
      for (let sent = 0; sent < count; sent++)
        isTaken = !node.dispatchEvent(
          new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init })
        )
      return isTaken
    },
    count,
    init
  )

scenario("strip", "a notch counted in lines glides too", async (t) => {
  ok(await notch(t, 1, { deltaMode: 1, deltaY: 3 }))
  equal(await t.get("#strip", (node) => node.scrollLeft < 48), true)
  await t.wait(500)
  near(await scrolled(t), 48, "three lines")
})

scenario("strip that snaps", "a notch moves on to the next stop", async (t) => {
  await spin(t, 120)
  near(await scrolled(t), 200, "one stop")
  // Each of these comes while the strip still glides.
  for (let sent = 0; sent < 3; sent++) {
    await notch(t)
    await t.wait(250)
  }
  await t.wait(500)
  near(await scrolled(t), 800, "three more")
  await notch(t, 1, { deltaY: -100, wheelDeltaY: 120 })
  await t.wait(500)
  near(await scrolled(t), 600, "one back")
  // At 125% the same notch is a shorter way.
  await t.wait(200)
  await notch(t, 1, { deltaY: 80, wheelDeltaY: -120 })
  await t.wait(500)
  near(await scrolled(t), 800, "one on a zoomed page")
})

scenario("strip that snaps", "a quick spin goes as far as it", async (t) => {
  await notch(t, 5)
  await t.wait(700)
  near(await scrolled(t), 600, "500 pixels, and on to a stop")
  // A trackpad's small steps get as far as the stop they are nearest to.
  await t.wait(700)
  await notch(t, 9, { deltaY: 10 })
  await t.wait(500)
  near(await scrolled(t), 600, "less than half way")
  await notch(t, 11, { deltaY: 10 })
  await t.wait(500)
  near(await scrolled(t), 800, "more than half way")
})

scenario("strip that snaps", "the last stop hands the wheel on", async (t) => {
  equal(await notch(t, 1, { deltaY: -100, wheelDeltaY: 120 }), false)
  equal(await notch(t, 30), false)
  await t.wait(900)
  near(await scrolled(t), 1700, "the end")
  equal(await notch(t), false)
})

scenario(
  "strip that snaps, padded",
  "its stops count the padding",
  async (t) => {
    for (const place of [160, 360, 560]) {
      await notch(t, 1, { deltaMode: 1, deltaY: 1 })
      await t.wait(650)
      near(await scrolled(t), place, "a short notch")
    }
  }
)

scenario("strip that settles nearby", "it follows the wheel", async (t) => {
  for (let sent = 0; sent < 4; sent++) {
    await notch(t)
    await t.wait(300)
  }
  await t.wait(500)
  ok((await scrolled(t)) >= 400)
})

scenario(
  "strip that snaps, right to left",
  "a notch moves on to the left",
  async (t) => {
    await notch(t)
    await t.wait(250)
    await notch(t)
    await t.wait(650)
    near(await scrolled(t), -400, "two stops")
  }
)

scenario(
  "strip, right to left",
  "the wheel moves on to the left",
  async (t) => {
    await spin(t, 120)
    near(await scrolled(t), -120, "left")
  }
)

// --- Resize -----------------------------------------------------------------

const PANE = "[data-slot=composite-resize]"
const HANDLE = "[data-slot=composite-resize-handle]"
async function size(t) {
  // Keys and snapping glide.
  await t.until(
    () =>
      document.querySelector("[data-slot=composite-resize]").getAnimations()
        .length === 0
  )
  return t.get(PANE, (node) => [node.offsetWidth, node.offsetHeight])
}
const values = async (t) => (await t.log("value")).map(([value]) => value)

scenario("resize", "it reports each frame and commits once", async (t) => {
  await t.press(HANDLE)
  await t.moveTo({ x: t.pointer.x + 60, y: t.pointer.y }, 6)
  equal(await t.attribute(HANDLE, "aria-valuenow"), "300")
  deepEqual(await values(t), [])
  await t.release()
  deepEqual((await t.log("resize")).at(-1), [300])
  deepEqual(await values(t), [300])
  await t.press(HANDLE)
  await t.moveTo({ x: t.pointer.x - 90, y: t.pointer.y })
  await t.key("Escape")
  await t.release()
  deepEqual(await values(t), [300])
  equal((await size(t))[0], 300)
  await t.click(HANDLE, { count: 2 })
  deepEqual(await values(t), [300, 240])
})

scenario(
  "resize",
  "keys step, and Home and End reach the limits",
  async (t) => {
    await t.focus(HANDLE)
    await t.key("ArrowRight", "ArrowLeft", "End", "ArrowRight", "Home")
    deepEqual(await values(t), [250, 240, 400, 100])
    equal((await size(t))[0], 100)
  }
)

scenario("resize, controlled", "it waits for the app's value", async (t) => {
  await t.drag(HANDLE, { x: 60 })
  deepEqual(await values(t), [300])
  await t.act("setWidth", 150)
  equal((await size(t))[0], 150)
})

scenario(
  "resize to stops",
  "it snaps near a stop and rests between two",
  async (t) => {
    await t.drag(HANDLE, { x: 50 })
    await size(t)
    await t.drag(HANDLE, { x: 35 })
    await size(t)
    await t.focus(HANDLE)
    await t.key("ArrowLeft", "ArrowLeft")
    deepEqual(await values(t), [250, 300, 200, 150])
  }
)

scenario(
  "resize to nothing",
  "it collapses past halfway and Enter opens it",
  async (t) => {
    await t.drag(HANDLE, { x: -190 })
    deepEqual(await values(t), [40])
    equal(await t.attribute(PANE, "data-collapsed"), "")
    equal(await t.attribute(HANDLE, "aria-valuetext"), "Collapsed")
    await size(t)
    await t.focus(HANDLE)
    await t.key("Enter")
    deepEqual(await values(t), [40, 240])
    await t.key("Enter")
    deepEqual(await values(t), [40, 240, 40])
  }
)

scenario("resize both", "a corner sets the width and the height", async (t) => {
  await t.drag(HANDLE, { x: 60, y: 40 })
  deepEqual(await values(t), [{ width: 300, height: 200 }])
  deepEqual(await size(t), [300, 200])
  await t.focus(HANDLE)
  await t.key("ArrowDown")
  deepEqual((await values(t)).at(-1), { width: 300, height: 210 })
})

scenario(
  "resize, right to left",
  "the grip and the keys follow the text",
  async (t) => {
    const [pane, handle] = [await t.place(PANE), await t.place(HANDLE)]
    near(handle.x, pane.x, "the grip is on the left")
    await t.drag(HANDLE, { x: -60 })
    await t.focus(HANDLE)
    await t.key("ArrowLeft")
    deepEqual(await values(t), [300, 310])
  }
)

scenario(
  "resize, no room",
  "a drag starts from what is on screen",
  async (t) => {
    equal((await size(t))[0], 200)
    await t.drag(HANDLE, { x: -50 })
    deepEqual(await values(t), [150])
  }
)

scenario("resize upwards", "a grip on the top edge grows it up", async (t) => {
  const [pane, handle] = [await t.place(PANE), await t.place(HANDLE)]
  near(handle.point.y, pane.y, "half of the grip is outside")
  equal(await t.attribute(HANDLE, "aria-orientation"), "horizontal")
  equal(await t.focused(), null)
  await t.drag(HANDLE, { y: -40 })
  await t.focus(HANDLE)
  await t.key("ArrowUp", "ArrowDown", "ArrowDown")
  deepEqual(await values(t), [140, 165, 140, 115])
})

scenario("resize, off", "it keeps its size and has no grip", async (t) => {
  equal((await size(t))[1], 100)
  equal(await t.count(HANDLE), 0)
})

scenario(
  "resize upwards",
  "something that scrolls elsewhere doesn't move it",
  async (t) => {
    await t.press(HANDLE)
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y - 40 })
    await t.page.evaluate(() => document.dispatchEvent(new Event("scroll")))
    await t.settle()
    await t.release()
    deepEqual(await values(t), [140])
  }
)

scenario(
  "resize, controlled to nothing",
  "it opens to the size it had",
  async (t) => {
    await t.drag(HANDLE, { x: 60 })
    await size(t)
    await t.focus(HANDLE)
    await t.key("Enter")
    await size(t)
    await t.key("Enter")
    deepEqual(await values(t), [300, 40, 300])
    // The app can close it too.
    await t.act("setWidth", 220)
    await t.act("setWidth", 40)
    await t.key("Enter")
    deepEqual((await values(t)).at(-1), 220)
  }
)

scenario("resize, scaled", "it reports hundredths at most", async (t) => {
  await t.drag(HANDLE, { x: 1 })
  deepEqual(await values(t), [241.67])
})

// --- Swipe ------------------------------------------------------------------

const SWIPE = "[data-slot=composite-swipe]"

scenario("swipe", "enough travel swipes, a little doesn't", async (t) => {
  await t.press(SWIPE)
  await t.moveTo({ x: t.pointer.x - 80, y: t.pointer.y })
  equal(await t.get(SWIPE, (node) => node.style.translate), "-80px")
  await t.release()
  deepEqual(await t.log(), [["start"], ["swipe", "left"]])
  await t.clearLog()
  await t.press(SWIPE)
  await t.moveTo({ x: t.pointer.x + 20, y: t.pointer.y })
  await t.wait(150)
  await t.release()
  deepEqual(await t.log(), [["start"], ["cancel"]])
  equal(await t.get(SWIPE, (node) => node.style.translate), "")
})

scenario(
  "swipe",
  "a quick flick counts, and flicking back takes it back",
  async (t) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      await t.clearLog()
      await t.press(SWIPE)
      const { x, y } = t.pointer
      // One frame apart: a loaded machine may still take too long for a flick.
      await t.mouse.move(x - 8, y)
      await t.settle()
      await t.mouse.move(x - 36, y)
      await t.release()
      const [, end] = await t.log()
      if (end[0] === "swipe") return deepEqual(end, ["swipe", "left"])
    }
    throw new Error("no flick was fast enough")
  }
)

scenario("swipe", "buttons and links inside keep their press", async (t) => {
  await t.click("#inside")
  equal((await t.log("press")).length, 1)
  await t.drag("#inside", { x: -90 })
  await t.drag("#anchor", { x: 90 })
  deepEqual(await t.log("swipe"), [["left"], ["right"]])
  equal((await t.log("press")).length, 1, "a swipe doesn't press")
  equal(await t.page.evaluate(() => location.hash), "")
})

scenario("swipe, blocked", "an end resists and fires nothing", async (t) => {
  await t.press(SWIPE)
  await t.moveTo({ x: t.pointer.x - 120, y: t.pointer.y })
  const travel = parseFloat(await t.get(SWIPE, (node) => node.style.translate))
  ok(travel < 0 && travel > -90, `it resists: ${travel}`)
  await t.release()
  await t.focus(SWIPE)
  await t.key("ArrowRight")
  deepEqual(await t.log(), [["start"], ["cancel"]])
})

scenario("swipe", "arrow keys swipe a named group", async (t) => {
  await t.focus(SWIPE)
  await t.key("ArrowRight", "ArrowLeft")
  deepEqual(await t.log("swipe"), [["left"], ["right"]])
  equal(await t.attribute(SWIPE, "role"), "group")
})

scenario("swipe", "a finger that scrolls the page doesn't swipe", async (t) => {
  await t.setTouch(true)
  await t.get("#root", (node) => (node.style.height = "3000px"))
  const { point } = await t.place(SWIPE)
  await t.touch([
    point,
    ...[20, 50, 90, 130].map((by) => ({ x: point.x - 2, y: point.y - by })),
  ])
  await t.lift()
  deepEqual(await t.log("swipe"), [])
  await t.until(() => window.scrollY > 0)
})

scenario(
  "swipe down",
  "it keeps to its axis and asks for the distance the app chose",
  async (t) => {
    equal(await t.style("#reel", "cursor"), "grab")
    await t.press("#reel")
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y - 60 })
    equal(await t.text("#reel"), "Moving")
    deepEqual((await t.log("travel")).at(-1), [-60])
    equal(await t.style("#reel", "translate"), "none", "it doesn't follow")
    await t.wait(150)
    await t.release()
    equal(await t.text("#reel"), "Still")
    equal((await t.log("cancel")).length, 1)
    await t.drag("#reel", { x: 200, y: 20 })
    deepEqual(await t.log("swipe"), [], "sideways is another gesture")
    await t.drag("#reel", { y: -110 })
    deepEqual(await t.log("swipe"), [["up"]])
  }
)

scenario(
  "swipe",
  "content that stays comes back from where it was let go",
  async (t) => {
    const rest = await leftOf(t, SWIPE)
    await slowly(t, async () => {
      await t.press(SWIPE)
      await t.moveTo({ x: t.pointer.x - 120, y: t.pointer.y })
      await t.wait(150)
      await t.release()
      deepEqual(await t.log("swipe"), [["left"]])
      ok((await leftOf(t, SWIPE)) < rest - 90, "it doesn't jump back")
      await t.wait(150)
      const { x, y } = await middleOf(t, SWIPE)
      ok(x < rest - 20, `it is on its way: ${x - rest}`)
      await t.mouse.move(x, y)
      await t.mouse.down()
      await t.mouse.move(x - 6, y)
      await t.settle()
      const caught = await leftOf(t, SWIPE)
      ok(caught < rest - 10, `it is caught where it is: ${caught - rest}`)
      await t.wait(150)
      equal(await leftOf(t, SWIPE), caught, "and held")
      await t.release()
    })
    await restsAt(t, SWIPE, rest)
    equal(await t.get(SWIPE, (node) => node.style.translate), "")
  }
)

scenario(
  "swipe, observed",
  "content that reads the offset comes back with it",
  async (t) => {
    const read = async () => Number(await t.text("output"))
    await slowly(t, async () => {
      await t.press(SWIPE)
      await t.moveTo({ x: t.pointer.x - 100, y: t.pointer.y })
      equal(await read(), -100)
      await t.wait(150)
      await t.release()
      const early = await read()
      ok(early < -70, `it doesn't jump: ${early}`)
      await t.wait(200)
      const late = await read()
      ok(late > early && late < 0, `it is on its way: ${late}`)
    })
    await t.until(() => document.querySelector("output").textContent === "0")
  }
)

scenario(
  "swiped slides",
  "a slide leaves from where it was let go, and turns back from there",
  async (t) => {
    const [old, next] = ["[data-probe='slide 0']", "[data-probe='slide 1']"]
    const rest = await leftOf(t, old)
    await t.mark(old)
    await slowly(t, async () => {
      await t.press(SWIPE)
      await t.moveTo({ x: t.pointer.x - 120, y: t.pointer.y })
      await t.wait(150)
      await t.release()
      ok((await leftOf(t, old)) < rest - 100, "it goes on from there")
      ok((await leftOf(t, next)) > rest, "the next comes from the other side")
      equal(await t.get(SWIPE, (node) => node.style.translate), "")
      await t.act("setKey", 0)
      ok(await t.isMarked(old), "it is the same slide that turns back")
      ok((await leftOf(t, old)) < rest - 60, "and it does from where it is")
    })
    await gone(t, next)
    await restsAt(t, old, rest)
  }
)

scenario(
  "swiped pages",
  "content that takes another's place comes from the other side",
  async (t) => {
    const rest = await leftOf(t, SWIPE)
    await slowly(t, async () => {
      await t.press(SWIPE)
      await t.moveTo({ x: t.pointer.x - 120, y: t.pointer.y })
      await t.wait(150)
      await t.release()
      equal(await t.count("[data-probe]"), 1)
      ok((await leftOf(t, SWIPE)) > rest + 60)
    })
    await restsAt(t, SWIPE, rest)
  }
)

for (const scene of ["swiped notice", "swiped notice, inside"])
  scenario(
    scene,
    "a card leaves the way it was swiped, and can come back",
    async (t) => {
      const content = "[data-probe=content]"
      const rest = await leftOf(t, content)
      await slowDown(t)
      await t.press(content)
      await t.moveTo({ x: t.pointer.x + 120, y: t.pointer.y })
      await t.wait(150)
      await t.release()
      ok((await leftOf(t, content)) > rest + 100, "it doesn't turn back")
      await t.act("setVisible", true)
      ok((await leftOf(t, content)) > rest + 60, "it comes from where it was")
      await speedUp(t)
      await t.act("setVisible", false)
      await gone(t, content)
      await t.act("setVisible", true)
      await restsAt(t, content, rest)
    }
  )

scenario("swipe, off", "nothing moves and nothing is heard", async (t) => {
  await t.drag("#reel", { y: -200 })
  deepEqual(await t.log(), [])
  equal(await t.style("#reel", "cursor"), "auto")
})

// --- Motion -----------------------------------------------------------------

const MOTION = "[data-slot=composite-motion]"
const gone = (t, selector) =>
  t.until((query) => !document.querySelector(query), selector)

/** Gives motion so long that a slow machine can't miss it. */
const slowDown = (t) =>
  t.page.evaluate(() =>
    document.documentElement.style.setProperty("--motion-scale", "50")
  )
const speedUp = (t) =>
  t.page.evaluate(() =>
    document.documentElement.style.removeProperty("--motion-scale")
  )
/** Stops a part at a share of its way, and says how it looks there. */
const holdAt = (t, selector, share) =>
  t.get(
    selector,
    (node, share) => {
      for (const animation of node.getAnimations()) {
        animation.pause()
        animation.currentTime =
          animation.effect.getComputedTiming().endTime * share
      }
      const { opacity, transform } = getComputedStyle(node)
      const { m41: x, m42: y } = new DOMMatrix(transform)
      return [Number(opacity), x, y].map((value) => Number(value.toFixed(2)))
    },
    share
  )

scenario(
  "presence",
  "content leaves with its exit and can turn back",
  async (t) => {
    await t.mark("[data-probe]")
    await finish(t, MOTION)
    await slowDown(t)
    await t.act("setVisible", false)
    equal(await t.get(MOTION, (node) => node.inert), true)
    await t.act("setVisible", true)
    ok(await t.isMarked("[data-probe]"), "the same element comes back")
    equal(await t.get(MOTION, (node) => node.inert), false)
    await speedUp(t)
    await t.act("setVisible", false)
    await gone(t, MOTION)
    await t.act("setVisible", true)
    equal(await t.isMarked("[data-probe]"), false)
  }
)

for (const [scene, selector, leave, comeBack] of [
  ["presence", MOTION, ["setVisible", false], ["setVisible", true]],
  ["float with a preview", MOTION, ["setVisible", false], ["setVisible", true]],
  ["swap", `${MOTION} > :first-child`, ["setKey", 1], ["setKey", 0]],
])
  scenario(
    scene,
    "turned back part-way, it goes on from where it is",
    async (t) => {
      if (scene.startsWith("float")) await t.act("setVisible", true)
      await finish(t, selector)
      await slowDown(t)
      await t.mark(selector)
      await t.act(...leave)
      const there = await holdAt(t, selector, 0.2)
      ok(there[0] > 0 && there[0] < 1, `it is on its way: ${there}`)
      await t.act(...comeBack)
      deepEqual(await holdAt(t, selector, 0), there)
      ok(await t.isMarked(selector))
      equal(await t.get(selector, (node) => node.inert), false)
      await speedUp(t)
    }
  )

scenario("swap", "what is there first doesn't arrive", async (t) => {
  await slowDown(t)
  await t.show("swap")
  equal((await holdAt(t, `${MOTION} > *`, 0))[0], 1)
  await t.act("setKey", 1)
  equal((await holdAt(t, `${MOTION} > :last-child`, 0))[0], 0)
  await speedUp(t)
})

scenario(
  "float, a long dialog",
  "it stays inside the window, and only its long part scrolls",
  async (t) => {
    await t.page.waitForSelector("[role=dialog]")
    const [box, height, isScrolling] = await t.page.evaluate(() => {
      const { top, bottom } = document
        .querySelector("[role=dialog]")
        .getBoundingClientRect()
      const list = document.querySelector("[data-slot=composite-scroll]")
      return [
        [top, window.innerHeight - bottom],
        list.clientHeight,
        list.scrollHeight > list.clientHeight,
      ]
    })
    deepEqual(box, [16, 16])
    ok(height > 100 && isScrolling, `the list has what is left: ${height}`)
  }
)

for (const [scene, from] of [
  ["float with a preview", 8],
  ["float with a preview, no room above", -8],
])
  scenario(scene, "its slide starts from the anchor", async (t) => {
    await slowDown(t)
    await t.act("setVisible", true)
    deepEqual(await holdAt(t, MOTION, 0), [0, 0, from])
    await speedUp(t)
  })

scenario("presence, instant", "an instant exit is over at once", async (t) => {
  await t.act("setVisible", false)
  equal(await t.count(MOTION), 0)
})

scenario(
  "collapse",
  "a collapse closes the space before it goes",
  async (t) => {
    const isOpen = (full) =>
      document.querySelector("[data-slot=composite-motion]").offsetHeight >=
      full
    await t.until(isOpen, 20)
    await t.act("setVisible", false)
    await gone(t, MOTION)
    await t.act("setVisible", true)
    await t.until(isOpen, 20)
  }
)

scenario("collapse", "it clips a card on the way only", async (t) => {
  const inner = `${MOTION} > div`
  await t.until(
    (query) =>
      getComputedStyle(document.querySelector(query)).overflow === "visible",
    inner
  )
  await slowDown(t)
  await t.act("setVisible", false)
  equal(await t.style(inner, "overflow"), "visible clip")
  await t.act("setVisible", true)
  equal(await t.style(inner, "overflow"), "visible clip")
  await finish(t, inner)
  equal(await t.style(inner, "overflow"), "visible")
  await speedUp(t)
})

scenario("folding rows", "a row takes the list's gap with it", async (t) => {
  const row = "[data-row='1']"
  const next = () =>
    t.get("[data-row='2']", (node) => {
      const { top } = node.parentElement.getBoundingClientRect()
      return Number((node.getBoundingClientRect().top - top).toFixed(1))
    })
  /** Where the next row is at a share of this one's way. */
  const nextAt = async (share) => {
    await holdAt(t, row, share)
    return next()
  }
  const open = 2 * (40 + 16)
  const closed = 40 + 16
  await t.until(
    (rows) =>
      [...document.querySelectorAll(rows)].every(
        (row) => row.offsetHeight === 40 && !row.style.length
      ),
    "[data-row]"
  )
  equal(await next(), open)
  await t.act("setGone", [1])
  await gone(t, row)
  equal(await next(), closed)

  await slowDown(t)
  await t.act("setGone", [])
  equal(await nextAt(0), closed, "it opens from nothing")
  const halfway = await nextAt(0.2)
  ok(halfway > closed && halfway < open, `it is on its way: ${halfway}`)
  await t.act("setGone", [1])
  equal(await nextAt(0), halfway, "it turns back from there")
  equal(await nextAt(0.999), closed, "nothing jumps as it goes")
  await t.act("setGone", [])
  equal(await nextAt(0.999), open, "nothing jumps as it settles")
  await finish(t, row)
  await t.until(
    (query) =>
      !document.querySelector(query).style.getPropertyValue("--composite-fold"),
    row
  )
  equal(await next(), open)
  await t.act("setGone", [1])
  equal(await nextAt(0), open, "it closes from where it was")
  await speedUp(t)
})

/** The size a part is drawn at, to a pixel. */
const sizeOf = (t, selector) =>
  t.get(selector, (node) => {
    const { width, height } = node.getBoundingClientRect()
    return [Math.round(width), Math.round(height)]
  })
const STEPS = "[data-steps]"

scenario("steps", "their space moves to the size of the new one", async (t) => {
  /** How large the space is at a share of its way. */
  const spaceAt = async (share) => {
    await holdAt(t, STEPS, share)
    return sizeOf(t, STEPS)
  }
  deepEqual(await sizeOf(t, STEPS), [200, 40])
  await slowDown(t)
  await t.act("setStep", 1)
  deepEqual(await spaceAt(0), [200, 40], "it starts from where it was")
  deepEqual(await sizeOf(t, "[data-step='0']"), [200, 40])
  deepEqual(await sizeOf(t, "[data-step='1']"), [200, 120])
  const [, halfway] = await spaceAt(0.2)
  ok(halfway > 40 && halfway < 120, `it is on its way: ${halfway}`)
  // What is below goes with it, and nothing covers it.
  const top = (selector) =>
    t.get(selector, (node) => Math.round(node.getBoundingClientRect().top))
  equal((await top("[data-below]")) - (await top(STEPS)), halfway)
  match(await t.style(STEPS, "clipPath"), /^inset\(.+ -4px\b/)

  // The next step is narrower. Its words keep the width they end up with.
  await t.act("setStep", 2)
  deepEqual(await spaceAt(0), [200, halfway], "it turns from where it is")
  equal((await sizeOf(t, `${STEPS} > :last-child`))[0], 100)
  equal((await sizeOf(t, `${STEPS} > :first-child`))[0], 200)
  await finish(t, STEPS)
  deepEqual(await sizeOf(t, STEPS), [100, 40])

  // One that comes back takes its space again.
  await t.act("setStep", 1)
  await speedUp(t)
  await t.act("setStep", 0)
  await t.until((query) => {
    const space = document.querySelector(query)
    return space.children.length === 1 && space.getAnimations().length === 0
  }, STEPS)
  deepEqual(await sizeOf(t, STEPS), [200, 40])
  equal(await t.get(`${STEPS} > *`, (node) => node.style.cssText), "")
})

scenario(
  "steps, taller than the window",
  "a page keeps its space until the old one is gone",
  async (t) => {
    await slowDown(t)
    await t.act("setStep", 1)
    deepEqual(await sizeOf(t, STEPS), [200, 2000])
    await speedUp(t)
    await finish(t, `${STEPS} > :first-child`)
    await gone(t, "[data-step='0']")
    deepEqual(await sizeOf(t, STEPS), [200, 40])
    // Straight to it, or the page couldn't scroll back to where it was.
    await t.act("setStep", 0)
    deepEqual(await sizeOf(t, STEPS), [200, 2000])
  }
)

scenario("swap", "what leaves is the same element, out of reach", async (t) => {
  const old = '[data-probe="slide 0"]'
  await t.mark(old)
  await slowDown(t)
  await t.act("setKey", 1)
  equal(await t.count("[data-probe]"), 2)
  ok(await t.isMarked(old), "it isn't built again")
  equal(await t.get(old, (node) => node.parentElement.inert), true)
  await finish(t, `${MOTION} > :first-child`)
  await gone(t, old)
  equal(await t.text(MOTION), "slide 1")
  await speedUp(t)
})

scenario(
  "stagger",
  "a list leaves as one and keeps its rows until then",
  async (t) => {
    await t.mark('[data-probe="row 5"]')
    await finish(t, `${MOTION} > *`)
    await slowDown(t)
    await t.act("setVisible", false)
    ok(await t.isMarked('[data-probe="row 5"]'))
    await finish(t, MOTION)
    await gone(t, MOTION)
    await speedUp(t)
  }
)

const LIST = "[data-list]"
/** Where the items of a list are drawn, from its own corner. */
const itemsOf = (t) =>
  t.page.evaluate(() => {
    const list = document.querySelector("[data-list]").getBoundingClientRect()
    return Object.fromEntries(
      [...document.querySelectorAll("[data-id]")].map((node) => {
        const { x, y } = node.getBoundingClientRect()
        return [
          node.dataset.id,
          [Math.round(x - list.x), Math.round(y - list.y)],
        ]
      })
    )
  })
/** What is below the list, from its top. */
const belowList = (t) =>
  t.get("[data-below]", (node) => {
    const list = document.querySelector("[data-list]").getBoundingClientRect()
    return Math.round(node.getBoundingClientRect().top - list.top)
  })
/** Stops a list and all in it at a share of the way. */
const holdList = (t, share) =>
  t.page.evaluate((share) => {
    const list = document.querySelector("[data-list]")
    for (const node of [list, ...list.children])
      for (const animation of node.getAnimations()) {
        animation.pause()
        animation.currentTime =
          animation.effect.getComputedTiming().endTime * share
      }
  }, share)
/** Has a list and all in it at its end, and waits for what that takes away. */
const settleList = async (t) => {
  await t.until(() => {
    const list = document.querySelector("[data-list]")
    const moving = [list, ...list.children].flatMap((node) =>
      node.getAnimations()
    )
    for (const animation of moving) animation.finish()
    return moving.length === 0 && !list.querySelector(":scope > [inert]")
  })
  await t.settle()
}
const wrapperOf = (id) => `${LIST} > :has([data-id="${id}"])`

scenario("live list", "it makes room for a new item", async (t) => {
  deepEqual(await itemsOf(t), { a: [0, 0], b: [0, 48], c: [0, 96] })
  equal(
    await t.get(LIST, (node) => node.getAnimations({ subtree: true }).length),
    0,
    "the first ones are just there"
  )
  await t.mark('[data-id="b"]')
  await slowDown(t)
  await t.act("setIds", ["a", "new", "b", "c"])
  await holdList(t, 0)
  deepEqual(
    await itemsOf(t),
    { a: [0, 0], new: [0, 48], b: [0, 48], c: [0, 96] },
    "the others start from where they were"
  )
  equal(await belowList(t), 136, "and so does what is below")
  equal(await t.style(wrapperOf("new"), "opacity"), "0")
  await holdList(t, 0.3)
  const { b } = await itemsOf(t)
  ok(b[1] > 48 && b[1] < 96, `it is on its way: ${b[1]}`)
  // What is below keeps its distance to the last one.
  near((await belowList(t)) - (await itemsOf(t)).c[1], 40)
  await speedUp(t)
  await settleList(t)
  deepEqual(await itemsOf(t), {
    a: [0, 0],
    new: [0, 48],
    b: [0, 96],
    c: [0, 144],
  })
  equal(await belowList(t), 184)
  ok(await t.isMarked('[data-id="b"]'), "the same elements")
})

scenario(
  "live list",
  "what the app drops leaves from its place, and can come back",
  async (t) => {
    await t.mark('[data-id="b"]')
    await slowDown(t)
    await t.act("setIds", ["a", "c"])
    ok(await t.isMarked('[data-id="b"]'), "it is still there")
    equal(await t.get(wrapperOf("b"), (node) => node.inert), true)
    await holdList(t, 0)
    deepEqual(await itemsOf(t), { a: [0, 0], b: [0, 48], c: [0, 96] })
    equal(await belowList(t), 136)
    await holdList(t, 0.3)
    const { b, c } = await itemsOf(t)
    equal(b[1], 48, "it stays where it was")
    ok(c[1] < 96 && c[1] > 48, `the next one takes its place: ${c[1]}`)
    const below = await belowList(t)

    await t.act("setIds", ["a", "b", "c"])
    await holdList(t, 0)
    deepEqual(await itemsOf(t), { a: [0, 0], b: [0, 48], c }, "from there")
    equal(await belowList(t), below)
    ok(await t.isMarked('[data-id="b"]'), "the same one comes back")
    equal(await t.get(wrapperOf("b"), (node) => node.inert), false)
    equal(
      await t.get(wrapperOf("b"), (node) => node.style.cssText),
      "",
      "with its place in the layout"
    )

    await speedUp(t)
    await t.act("setIds", ["a"])
    await settleList(t)
    equal(await t.count("[data-id]"), 1)
    equal(await belowList(t), 40)
  }
)

scenario("live list", "items glide to a new order", async (t) => {
  await t.mark('[data-id="c"]')
  await t.act("setIds", ["a", "x", "b", "c"])
  await settleList(t)
  await slowDown(t)
  await t.act("setIds", ["c", "x", "a", "b"])
  await holdList(t, 0)
  const { a, b, c } = await itemsOf(t)
  deepEqual([a[1], c[1]], [0, 144], "from where they were")
  equal(await belowList(t), 184)
  // One that React moved in the page doesn't enter again.
  for (const id of ["a", "b", "c", "x"])
    equal(await t.style(wrapperOf(id), "opacity"), "1", id)
  await holdList(t, 0.4)
  const now = await itemsOf(t)
  ok(now.a[1] > a[1] && now.c[1] < c[1] && now.b[1] > b[1])
  ok(await t.isMarked('[data-id="c"]'))
  await speedUp(t)
})

scenario("live grid", "the others close up around a card", async (t) => {
  const places = await itemsOf(t)
  const [right] = places.b
  deepEqual(places, {
    a: [0, 0],
    b: [right, 0],
    c: [0, 48],
    d: [right, 48],
    e: [0, 96],
  })
  await slowDown(t)
  await t.act("setIds", ["a", "c", "d", "e"])
  await holdList(t, 0)
  deepEqual(await itemsOf(t), places)
  equal(await belowList(t), 136, "it keeps the row that goes")
  await holdList(t, 0.3)
  const { c, d } = await itemsOf(t)
  ok(c[0] > 0 && c[1] < 48, `up and to the right: ${c}`)
  ok(d[0] < right && d[1] === 48, `to the left: ${d}`)
  await speedUp(t)
  await settleList(t)
  deepEqual(await itemsOf(t), {
    a: [0, 0],
    c: [right, 0],
    d: [0, 48],
    e: [right, 48],
  })
  equal(await belowList(t), 88)
})

scenario(
  "live list that opens",
  "new items unfold from where the list opens",
  async (t) => {
    await slowDown(t)
    await t.act("setIds", ["a", "x", "y", "b", "c"])
    await holdList(t, 0)
    const { x, y, b } = await itemsOf(t)
    deepEqual([x[1], y[1], b[1]], [48, 48, 48])
    match(await t.style(wrapperOf("y"), "clipPath"), /^inset\(.+ 100%\)/)
    // One that grows meanwhile takes the list along.
    const before = await belowList(t)
    await t.get('[data-id="c"]', (node) => (node.style.height = "60px"))
    equal((await belowList(t)) - before, 20)
    await speedUp(t)
    await t.act("setIds", ["a", "x", "b", "c"])
    await settleList(t)
    deepEqual(await itemsOf(t), {
      a: [0, 0],
      x: [0, 48],
      b: [0, 96],
      c: [0, 144],
    })
    equal(await belowList(t), 204)
    equal(await t.style(wrapperOf("x"), "clipPath"), "none")
  }
)

scenario("live list, no exit", "the others still close up", async (t) => {
  await slowDown(t)
  await t.act("setIds", ["b", "c"])
  equal(await t.count("[data-id]"), 2)
  await holdList(t, 0)
  deepEqual(await itemsOf(t), { b: [0, 48], c: [0, 96] })
  equal(await belowList(t), 136)
  await speedUp(t)
})

scenario(
  "live list, revealed",
  "the first ones come one after another, and later ones too",
  async (t) => {
    const delays = () =>
      t.page.$$eval("[data-list] > *", (nodes) =>
        nodes.map(
          (node) => node.style.transitionDelay.match(/\d+/)?.[0] ?? null
        )
      )
    await settleList(t)
    await slowDown(t)
    await t.act("setIds", ["x", "a", "b", "c", "y"])
    deepEqual(await delays(), [null, null, null, null, "40"])
    await speedUp(t)
  }
)

scenario(
  "list measured first",
  "a render before the first frame keeps the waits",
  async (t) => {
    await slowDown(t)
    await t.show("list measured first")
    deepEqual(
      await t.page.$$eval("[data-id]", (nodes) =>
        nodes.map(
          (node) => getComputedStyle(node.parentElement).transitionDelay
        )
      ),
      ["0s", "2s", "4s"]
    )
    await speedUp(t)
  }
)

scenario(
  "live list, swiped",
  "an item leaves from where someone let go of it",
  async (t) => {
    await t.mark('[data-id="b"]')
    await slowDown(t)
    const { point } = await t.place('[data-id="b"]')
    await t.press('[data-id="b"]')
    await t.moveTo({ x: point.x - 90, y: point.y })
    await t.release()
    ok(await t.isMarked('[data-id="b"]'))
    const { b, c } = await itemsOf(t)
    ok(b[0] <= -80, `it goes on to the left: ${b[0]}`)
    equal(b[1], 48)
    ok(c[1] > 48, "the next one is on its way")
    await speedUp(t)
    await t.act("setIds", ["a", "c"])
    await t.until(() => document.querySelectorAll("[data-id]").length === 2)
  }
)

/** Scrolls the list's own window, and says where an item is on the page. */
const VIEWPORT = "[data-scroller]"
const scrollListTo = (t, top) =>
  t.page.evaluate((top) => {
    const list = document.querySelector("[data-list]")
    let scroller = list
    while (scroller.scrollHeight <= scroller.clientHeight + 1)
      scroller = scroller.parentElement
    scroller.scrollTop = top
    window.__scroller = scroller
    return scroller.scrollTop
  }, top)
const topOf = (t, id) =>
  t.get(`[data-id="${id}"]`, (node) =>
    Math.round(node.getBoundingClientRect().top)
  )

scenario(
  "live list, scrolled",
  "it closes up at its end without a jump",
  async (t) => {
    ok(await t.count(VIEWPORT))
    const end = await scrollListTo(t, 10_000)
    await t.settle()
    const [h, j] = [await topOf(t, "h"), await topOf(t, "j")]
    await slowDown(t)
    await t.act("setIds", ["a", "b", "c", "d", "e", "f", "g", "h", "j"])
    await holdList(t, 0)
    deepEqual([await topOf(t, "h"), await topOf(t, "j")], [h, j])
    equal(await t.page.evaluate(() => window.__scroller.scrollTop), end)
    await holdList(t, 0.5)
    await t.settle()
    near(await topOf(t, "j"), j, "its end stays at the end")
    ok((await topOf(t, "h")) > h, "and what is above comes down")
    await speedUp(t)
  }
)

scenario(
  "live list, scrolled",
  "a change out of sight moves nothing",
  async (t) => {
    await scrollListTo(t, 200)
    await t.settle()
    const f = await topOf(t, "f")
    await slowDown(t)
    const all = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]
    await t.act("setIds", ["new", ...all])
    equal(await t.get(wrapperOf("f"), (node) => node.getAnimations().length), 0)
    await t.settle()
    equal(await topOf(t, "f"), f)
    await speedUp(t)
  }
)

scenario(
  "live list, scrolled",
  "items out of sight go at once, and may come right back",
  async (t) => {
    await slowDown(t)
    const isShown = (id) =>
      t.page.evaluate((id) => {
        const item = document.querySelector(`[data-id="${id}"]`)
        return item ? item.checkVisibility() : null
      }, id)
    const all = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]
    await t.page.evaluate((all) => {
      window.__act.setIds(["a"])
      return Promise.resolve().then(() => window.__act.setIds(all))
    }, all)
    equal(await isShown("j"), true)
    equal(await isShown("b"), true)
    await t.act("setIds", ["a"])
    await t.until(() => !document.querySelector('[data-id="j"]'))
    equal(await isShown("b"), true, "one in sight takes its time")
    await speedUp(t)
  }
)

scenario("live list", "it hides as one, with its items in place", async (t) => {
  await t.mark('[data-id="c"]')
  await slowDown(t)
  await t.act("setVisible", false)
  await holdAt(t, LIST, 0.2)
  deepEqual(await itemsOf(t), { a: [0, 0], b: [0, 48], c: [0, 96] })
  equal(await t.style(wrapperOf("c"), "opacity"), "1")
  // The last one goes with it, as after items.length > 0.
  await t.act("setIds", [])
  ok(await t.isMarked('[data-id="c"]'))
  await finish(t, LIST)
  await gone(t, LIST)
  await t.act("setIds", ["a", "b"])
  await t.act("setVisible", true)
  equal((await holdAt(t, LIST, 0))[0], 0, "and comes back as one")
  equal(await t.style(wrapperOf("b"), "opacity"), "1")
  await speedUp(t)
})

scenario("live list", "Reduce Motion changes it at once", async (t) => {
  await t.setMedia({ "prefers-reduced-motion": "reduce" })
  await t.act("setIds", ["c", "x", "a"])
  await t.settle()
  deepEqual(await itemsOf(t), { c: [0, 0], x: [0, 48], a: [0, 96] })
  equal(await belowList(t), 136)
})

scenario(
  "cleared as it hides",
  "content the app drops with it leaves as it was",
  async (t) => {
    await t.act("setName", "Ada")
    equal(await t.text(".cleared"), "Ada")
    equal(await t.text(".reset"), "step 1")
    await t.mark("[data-probe]")
    await slowDown(t)
    await t.act("setName", undefined)
    ok(await t.isMarked("[data-probe]"))
    equal(await t.text(".cleared"), "Ada")
    equal(await t.text(".reset"), "step 1", "no step changes on the way out")
    await finish(t, ".cleared")
    await finish(t, ".reset")
    await gone(t, ".cleared")
    await gone(t, ".reset")
    await speedUp(t)
  }
)

scenario("stagger", "Reduce Motion skips the wait", async (t) => {
  await t.setMedia({ "prefers-reduced-motion": "reduce" })
  await t.show("stagger")
  const delays = await t.page.$$eval("[data-probe]", (nodes) =>
    nodes.map((node) => getComputedStyle(node.parentElement).transitionDelay)
  )
  deepEqual(new Set(delays), new Set(["0s"]))
  await t.act("setVisible", false)
  await t.settle()
  equal(await t.count(MOTION), 0)
})

scenario("slow entry", "it waits, unless motion is reduced", async (t) => {
  equal(await t.style(".entry", "transitionDelay"), "0.2s")
  const pace = parseFloat(await t.style(".entry", "transitionDuration"))
  ok(pace > 0.2, `it takes its time: ${pace}`)
  await t.setMedia({ "prefers-reduced-motion": "reduce" })
  equal(await t.style(".entry", "transitionDelay"), "0s")
})

// --- Float ------------------------------------------------------------------

const LAYER = "#layer"

scenario(
  "words in motion, right to left",
  "they keep their order",
  async (t) => {
    const places = await t.page.$$eval(
      "[data-slot=text-motion-piece]",
      (nodes) => nodes.map((node) => node.getBoundingClientRect().x)
    )
    equal(places.length, 3)
    ok(places[0] < places[1] && places[1] < places[2])
  }
)

scenario("float", "it sits by its anchor and leaves on Escape", async (t) => {
  await t.click("#anchor")
  await t.until(
    () =>
      document.querySelector("[data-slot=composite-float]").style.visibility !==
      "hidden"
  )
  const [anchor, layer] = [await t.place("#anchor"), await t.place(LAYER)]
  near(layer.y, anchor.y + anchor.height + 8, "below it")
  near(layer.point.x, anchor.point.x, "centred")
  equal(await t.focused(), "anchor", "the focus isn't taken")
  await t.key("Escape")
  deepEqual(await t.log(), [["dismiss", "escape"]])
  equal(await t.count(LAYER), 0)
})

scenario("float", "a press outside closes it and still counts", async (t) => {
  await t.click("#anchor")
  await t.click("#first")
  deepEqual(await t.log(), [], "a press inside is no reason")
  await t.click("#outside")
  deepEqual(await t.log(), [
    ["dismiss", "outside"],
    ["outside", null],
  ])
  await t.click("#anchor")
  await t.click("#anchor")
  equal(await t.count(LAYER), 0, "its own anchor closes it once")
  equal((await t.log("dismiss")).length, 1)
})

scenario("float at the edge", "it turns to the side with room", async (t) => {
  await t.click("#anchor")
  await t.until(
    () =>
      document.querySelector("[data-slot=composite-float]").dataset
        .placement === "left"
  )
  const [anchor, layer] = [await t.place("#anchor"), await t.place(LAYER)]
  near(layer.x + layer.width, anchor.x - 8, "left of it")
})

scenario(
  "float, trapped",
  "Tab stays inside and the focus goes back",
  async (t) => {
    await t.click("#anchor")
    await t.until(() => document.activeElement?.id === "first")
    await t.key("Tab")
    equal(await t.focused(), "last")
    await t.key("Tab")
    equal(await t.focused(), "first")
    await t.key("Shift+Tab")
    equal(await t.focused(), "last")
    await t.key("Escape")
    equal(await t.focused(), "anchor")
  }
)

scenario(
  "float, closed",
  "it leaves Escape alone until it is open",
  async (t) => {
    await t.focus("#own")
    await t.key("Escape")
    await t.focus("[data-slot=composite-sort-handle]")
    await t.key(" ", "ArrowDown", "Escape")
    await t.heard("a returned to its place")
    await t.mouse.click(400, 400)
    deepEqual(await t.log(), [["own", "Escape"]])
    await t.click("#open")
    equal(await t.focused(), "more")
    await t.key("Tab")
    equal(await t.focused(), "editor")
    await t.key("Tab")
    equal(await t.focused(), "more", "text to edit is the last stop")
    await t.key("Escape")
    deepEqual(await t.log("dismiss"), [["escape"]])
    equal(await t.focused(), "open")
    // On its way out it is closed as well.
    await t.key("Escape")
    equal((await t.log("dismiss")).length, 1)
  }
)

scenario(
  "float with a tip",
  "it is as wide as its anchor, starts with it and points at it",
  async (t) => {
    await t.click("#anchor")
    const [anchor, layer, tip] = [
      await t.place("#anchor"),
      await t.place(LAYER),
      await t.place("[data-slot=composite-float-arrow]"),
    ]
    near(layer.width, anchor.width, "its width")
    near(layer.x, anchor.x, "its start")
    near(tip.point.x, anchor.point.x, "the tip")
    near(tip.point.y, layer.y + 1, "half under the edge")
    equal(await t.style("[data-slot=composite-float]", "zIndex"), "70")
  }
)

scenario(
  "float, scrolled",
  "it follows its anchor and goes out of sight with it",
  async (t) => {
    const scrollTo = (top) =>
      t.get("#scroller", (node, to) => node.scrollTo(0, to), top)
    const isSeen = (expected) =>
      t.until(
        (visibility) =>
          getComputedStyle(document.querySelector("#layer")).visibility ===
          visibility,
        expected
      )
    await isSeen("visible")
    const { y } = await t.place(LAYER)
    await scrollTo(20)
    near((await t.place(LAYER)).y, y - 20, "it follows")
    await scrollTo(400)
    await isSeen("hidden")
    await scrollTo(0)
    await isSeen("visible")
  }
)

scenario("float in a float", "each layer answers for itself", async (t) => {
  await t.click("#anchor")
  await t.click("#inner-anchor")
  await t.click("#inner-button")
  deepEqual(await t.log(), [["inner press", null]])
  await t.key("Escape")
  deepEqual((await t.log()).at(-1), ["dismiss inner", "escape"])
  equal(await t.count(LAYER), 1)
  await t.key("Escape")
  equal(await t.count(LAYER), 0)
})

scenario(
  "dialog with a tip",
  "a closed tip leaves the keys to the dialog",
  async (t) => {
    await t.click("#open")
    await t.until(() => document.activeElement?.id === "first")
    await t.wait(100)
    await t.key("Tab")
    equal(await t.focused(), "last")
    await t.key("Tab")
    equal(await t.focused(), "first", "past what Tab can't reach")
    await t.key("Shift+Tab")
    equal(await t.focused(), "last")
    // Open, it comes first, and Tab moves on inside it.
    await t.click("#first")
    await t.until(() => document.getElementById("one"))
    await t.focus("#one")
    await t.key("Tab")
    equal(await t.focused(), "two")
    await t.key("Escape")
    await t.until(() => !document.getElementById("one"))
    await t.key("Escape")
    deepEqual(await t.log(), [
      ["dismiss", "tip"],
      ["dismiss", "dialog"],
    ])
    equal(await t.focused(), "open")
  }
)

/** A closed Select keeps its list in the page, out of sight. */
const closed = (t) =>
  t.until(
    () =>
      document
        .querySelector("[role=combobox]")
        .getAttribute("aria-expanded") === "false"
  )

scenario(
  "dialog",
  "a Select inside opens over it and closes alone",
  async (t) => {
    await t.click("#open")
    await t.until(() => document.activeElement?.id === "name")
    await t.click("[role=combobox]")
    await t.until(() => document.querySelector("[role=option]"))
    await t.click("[role=option]::text=Video")
    await closed(t)
    deepEqual(await t.log(), [["kind", "Video"]])
    await t.click("[role=combobox]")
    await t.until(() => document.querySelector("[role=option]"))
    await t.wait(100)
    await t.key("Escape")
    await closed(t)
    equal(await t.count("[role=dialog]"), 1, "Escape closed the list only")
    await t.key("Escape")
    await gone(t, "[role=dialog]")
    deepEqual((await t.log()).at(-1), ["dismiss", "escape"])
    equal(await t.focused(), "open")
    await t.key("Escape")
    equal((await t.log("dismiss")).length, 1, "closed, it doesn't answer again")
  }
)

scenario("dialog", "a press on the backdrop closes it", async (t) => {
  await t.click("#open")
  await t.until(() => document.activeElement?.id === "name")
  await t.mouse.click(20, 700)
  await gone(t, "[role=dialog]")
  equal(await t.focused(), "open")
})

// --- In the library's own overlays ------------------------------------------

const isDialogOpen = async (t) =>
  (await t.count("[role=dialog]:not([data-closed])")) > 0
const TITLE = "[data-slot=drawer-title]"

scenario(
  "in the library's dialog",
  "Escape and a press outside answer to what is on top",
  async (t) => {
    await t.click("#tip")
    await t.until(() => document.getElementById("tip-content"))
    await t.click("#tip-content input")
    await t.type("hi")
    equal(await t.focused(), "Inside", "a layer over the dialog takes focus")
    await t.key("Escape")
    equal(await t.count("#tip-content"), 0)

    await t.click("#card", { button: "right" })
    await t.until(() => document.querySelector("[role=menu]"))
    await t.key("Escape")
    await t.until(() => !document.querySelector("[role=menu]"))

    await t.press("[data-composite-id=a] [data-slot=composite-sort-handle]")
    await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 60 })
    await t.key("Escape")
    await t.release()

    await t.click("[data-slot=composite-text-trigger]")
    await t.type("x")
    await t.key("Escape")

    ok(await isDialogOpen(t))
    deepEqual(await t.log(), [["float", "escape"]])
    await t.key("Escape")
    deepEqual(await t.log("dialog"), [[false]])
  }
)

/** Draws a finger over the page, and says how far the drawer went with it. */
async function sweep(t, selector, by) {
  const { point } = await t.place(selector)
  const at = (part) => ({
    x: point.x + (by.x ?? 0) * part,
    y: point.y + (by.y ?? 0) * part,
  })
  // By the edges it slides out of: its content may grow away from them.
  const place = () =>
    t.get("[data-slot=drawer-popup]", (node) => {
      const { right, bottom } = node.getBoundingClientRect()
      return { x: right, y: bottom }
    })
  const before = await place()
  await t.touch([point, at(0.25), at(0.5), at(0.75), at(1)])
  const after = await place()
  await t.lift()
  return Math.round(Math.hypot(after.x - before.x, after.y - before.y))
}

scenario(
  "in a drawer",
  "a finger that moves a part leaves the drawer where it is",
  async (t) => {
    equal(await sweep(t, "#piece", { x: 30, y: 60 }), 0)
    const grip = "[data-composite-id=a] [data-slot=composite-sort-handle]"
    equal(await sweep(t, grip, { y: 60 }), 0)
    equal(await sweep(t, "[data-slot=composite-textarea-grip]", { y: 60 }), 0)
    equal(await sweep(t, "#swipe", { x: 100, y: 10 }), 0)
    deepEqual(
      (await t.log()).map(([name]) => name),
      ["moved", "move", "swipe"]
    )
    // Anywhere else, and across the way a part goes, it moves the drawer.
    ok((await sweep(t, "#swipe", { y: 40 })) > 10)
    ok((await sweep(t, TITLE, { y: 40 })) > 10)
    ok(await isDialogOpen(t))
  }
)

scenario(
  "in a drawer from the side",
  "a swipe the way the drawer goes is the part's",
  async (t) => {
    equal(await sweep(t, "#swipe", { x: 100 }), 0)
    deepEqual(await t.log(), [["swipe", "right"]])
    ok((await sweep(t, TITLE, { x: 40 })) > 10)
  }
)

// --- Menus ------------------------------------------------------------------

const item = (id) => `[data-slot=composite-surface][data-composite-id=${id}]`
const entry = (text) => `[role^=menuitem]::text=${text}`

async function openMenu(t, selector) {
  await t.click(selector, { button: "right" })
  await t.until(() => document.querySelector("[role=menu]"))
  await t.wait(250)
}

scenario("menus", "a right click offers what fits its target", async (t) => {
  await openMenu(t, item("a"))
  deepEqual(
    await t.texts(
      "[role=menu] > [role^=menuitem], [role=menu] [role=group] [role^=menuitem]"
    ),
    ["Rename", "Open⌘O", "Move to", "Pinned", "Locked", "Delete"]
  )
  equal(
    await t.count("[role=menu] [role=separator]"),
    1,
    "no line is left over"
  )
  equal(await t.attribute("[role=menuitemcheckbox]", "aria-checked"), "false")
  await t.click(entry("Open"))
  await gone(t, "[role=menu]")
  deepEqual(await t.log(), [
    ["menu", true, "a"],
    ["open", "a"],
    ["menu", false, "a"],
  ])
})

scenario(
  "menus",
  "the browser's own menu opens where there is nothing to offer",
  async (t) => {
    // The root goes with the scene, and its listeners with it.
    await t.get("#root", (root) => {
      root.addEventListener("contextmenu", (event) => {
        window.__log.push(["native", !event.defaultPrevented])
      })
    })
    await t.click(item("none"), { button: "right" })
    await t.click("input", { button: "right" })
    deepEqual(await t.log(), [
      ["native", true],
      ["native", true],
    ])
    equal(await t.count("[role=menu]"), 0)
  }
)

scenario("menus", "Rename puts the caret in the name", async (t) => {
  await openMenu(t, item("a"))
  await t.click(entry("Rename"))
  await gone(t, "[role=menu]")
  equal(await t.focused(), "Edit text")
  await t.type("New")
  await t.key("Enter")
  deepEqual(await t.log("commit"), [["New"]])
})

scenario(
  "menus",
  "the keyboard opens it and gets its place back",
  async (t) => {
    await t.focus(item("b"))
    await t.key("Shift+F10")
    await t.until(() => document.querySelector("[role=menu]"))
    deepEqual(await t.log(), [["menu", true, "b"]])
    equal(await t.attribute("[role=menuitemcheckbox]", "aria-checked"), "true")
    await t.key("Escape")
    await gone(t, "[role=menu]")
    equal(await t.focused(), "b")
  }
)

scenario("menus", "a submenu acts on the same target", async (t) => {
  await openMenu(t, item("b"))
  await t.click(entry("Move to"))
  await t.until(() => document.querySelectorAll("[role=menu]").length === 2)
  await t.wait(250)
  await t.click(entry("Right"))
  await gone(t, "[role=menu]")
  deepEqual(await t.log("right"), [["b"]])
})

scenario(
  "menus",
  "a long press opens it and the finger can lift",
  async (t) => {
    await t.setTouch(true)
    const { point } = await t.place(item("a"))
    await t.touch([point])
    await t.until(() => document.querySelector("[role=menu]"))
    await t.lift()
    await t.wait(300)
    equal(await t.count("[role=menu]"), 1)
    deepEqual(await t.log(), [["menu", true, "a"]])
  }
)

scenario("menus", "a visible trigger opens the same actions", async (t) => {
  await t.click("#more")
  await t.until(() => document.querySelector("[role=menu]"))
  await t.wait(250)
  await t.click(entry("Delete"))
  await gone(t, "[role=menu]")
  deepEqual(await t.log(), [
    ["dropdown", true, "b"],
    ["delete", "b"],
    ["dropdown", false, "b"],
  ])
  await t.click("#empty")
  await t.wait(200)
  equal(await t.count("[role=menu]"), 0, "nothing to offer, nothing opens")
})

scenario("menus, long words", "a phone shows a row's end", async (t) => {
  await t.page.setViewport({ width: 320, height: 600 })
  /** Rows that take more than one line, or whose last part is out of sight. */
  const check = () =>
    t.page.evaluate(() => {
      const popup = document.querySelector("[role=menu]")
      const { left, right } = popup.getBoundingClientRect()
      return [
        left >= 0 && right <= window.innerWidth,
        ...[...popup.querySelectorAll("[role=menuitem]")].map((row) => {
          const end = row.lastElementChild.getBoundingClientRect()
          return end.right <= right && row.scrollHeight <= row.clientHeight
        }),
      ]
    })
  await t.click("[data-slot=composite-surface] [data-slot=composite-surface]", {
    button: "right",
  })
  await t.until(() => document.querySelector("[role=menu]"))
  deepEqual(await check(), [true, true, true])
  await t.key("Escape")
  await t.until(() => !document.querySelector("[role=menu]"))
  await t.click("button::text=More")
  await t.until(() => document.querySelector("[role=menu]"))
  deepEqual(await check(), [true, true, true])
  await t.page.setViewport({ width: 1000, height: 800 })
})
scenario("menus", "one turned off while it is open says so", async (t) => {
  await t.click(item("a"), { button: "right" })
  await t.until(() => document.querySelector("[role=menu]"))
  await t.act("setOff", true)
  await t.until(() => !document.querySelector("[role=menu]"))
  deepEqual(await t.log(), [
    ["menu", true, "a"],
    ["menu", false, "a"],
  ])
  await t.act("setOff", false)
  await t.wait(100)
  equal(await t.count("[role=menu]"), 0)
})

scenario("menus, off", "a menu that is off stays closed", async (t) => {
  await t.click(item("a"), { button: "right" })
  await t.wait(200)
  equal(await t.count("[role=menu]"), 0)
  deepEqual(await t.log(), [])
})

scenario("menu, aligned", "it ends where its trigger does", async (t) => {
  await t.click("#more")
  await t.until(() => document.querySelector("[role=menu]"))
  const [trigger, menu] = [await t.place("#more"), await t.place("[role=menu]")]
  near(menu.x + menu.width, trigger.x + trigger.width, "their ends")
  ok(menu.width > trigger.width)
})

scenario("nested menus", "the innermost region answers", async (t) => {
  await openMenu(t, item("card"))
  deepEqual(await t.texts("[role=menuitem]"), ["Inner"])
  await t.key("Escape")
  await gone(t, "[role=menu]")
  await t.wait(200)
  const { x, y } = await t.place(item("page"))
  await t.mouse.click(x + 10, y + 10, { button: "right" })
  await t.until(() => document.querySelector("[role=menu]"))
  deepEqual(await t.texts("[role=menuitem]"), ["Outer"])
})

scenario(
  "sort with a menu",
  "a tab drags, presses and has a menu",
  async (t) => {
    await t.click(`${row("a")} button`)
    deepEqual(await t.log("press"), [["a"]])
    await openMenu(t, `${row("b")} button`)
    await t.click(entry("Close"))
    await gone(t, "[role=menu]")
    deepEqual(await t.log("close"), [["b"]])
    await carry(t, "a", row("b"), {
      via: (id) => `${row(id)} button`,
      at: { x: 0.8, y: 0.5 },
      room: "bac",
    })
    equal(await order(t), "bac")
    equal((await t.log("press")).length, 1)
  }
)

scenario(
  "sort with a menu",
  "a finger that rests gets the menu, one that moves the tab",
  async (t) => {
    await t.setTouch(true)
    const { point } = await t.place(`${row("b")} button`)
    await t.touch([point])
    await t.until(() => document.querySelector("[role=menu]"))
    await t.lift()
    await landed(t)
    equal(await order(t), "abc")
    deepEqual(await t.log("press"), [])
    await t.key("Escape")
    await gone(t, "[role=menu]")
    await t.wait(300)
    const target = await t.place(row("a"), { x: 0.2, y: 0.5 })
    await t.touch([
      point,
      { x: point.x - 10, y: point.y, after: 330 },
      { x: point.x - 30, y: point.y },
      { x: target.point.x + 10, y: point.y },
      target.point,
    ])
    await t.wait(250)
    await t.lift()
    await landed(t)
    equal(await order(t), "bac")
    equal(await t.count("[role=menu]"), 0)
  }
)

// --- Text, Input and Image --------------------------------------------------

const TRIGGER = "[data-slot=composite-text-trigger]"
const EDITOR = "[data-slot=composite-text-editor]"

scenario("editable", "Enter keeps the text, Escape doesn't", async (t) => {
  await t.click(TRIGGER)
  equal(await t.focused(), "Edit text")
  await t.type("Bye")
  await t.key("Enter")
  equal(await t.text(TRIGGER), "Bye")
  equal(await t.focused(), "Bye", "the focus goes back to the text")
  await t.key("Enter")
  await t.type("No")
  await t.key("Escape")
  equal(await t.text(TRIGGER), "Bye")
  await t.click(TRIGGER)
  await t.key("Enter")
  deepEqual(await t.log(), [
    ["editing", true],
    ["commit", "Bye"],
    ["editing", false],
    ["editing", true],
    ["editing", false],
    ["cancel"],
    ["editing", true],
    ["editing", false],
  ])
})

scenario("editable", "leaving the field keeps the text", async (t) => {
  await t.click(TRIGGER)
  await t.type("Left")
  await t.mouse.click(500, 600)
  await t.settle()
  equal(await t.text(TRIGGER), "Left")
  equal(await t.focused(), null, "the focus stays where it went")
})

scenario(
  "editable",
  "Enter that ends a composition doesn't commit",
  async (t) => {
    await t.click(TRIGGER)
    await t.client.send("Input.imeSetComposition", {
      text: "に",
      selectionStart: 1,
      selectionEnd: 1,
    })
    await t.get(EDITOR, (node) =>
      node.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
          isComposing: true,
        })
      )
    )
    equal(await t.count(EDITOR), 1)
    deepEqual(await t.log("commit"), [])
  }
)

scenario("editable, lines", "Shift and Enter add a line", async (t) => {
  await t.click(TRIGGER)
  await t.type("One")
  await t.key("Shift+Enter")
  await t.type("Two")
  await t.key("Enter")
  deepEqual(await t.log("commit"), [["One\nTwo"]])
})

scenario(
  "editable, checked",
  "a refused text says why and stays open",
  async (t) => {
    await t.click(TRIGGER)
    await t.key("Backspace", "Enter")
    equal(await t.text("[role=alert]"), "Write a name")
    equal(await t.attribute(EDITOR, "aria-invalid"), "true")
    deepEqual(await t.log("commit"), [])
    await t.type("Ana")
    equal(await t.count("[role=alert]"), 0)
    await t.key("Enter")
    deepEqual(await t.log("commit"), [["Ana"]])
  }
)

scenario(
  "editable, slow",
  "it waits for the app before it closes",
  async (t) => {
    await t.click(TRIGGER)
    await t.type("Later")
    await t.key("Enter")
    equal(await t.attribute(EDITOR, "aria-busy"), "true")
    await t.key("Enter")
    equal((await t.log("commit")).length, 1, "it commits once")
    await t.act("settle")
    equal(await t.text(TRIGGER), "Later")
    equal(await t.focused(), "Later")
  }
)

scenario("editable, failing", "a failed save keeps the draft", async (t) => {
  await t.click(TRIGGER)
  await t.type("Draft")
  await t.key("Enter")
  await t.act("settle")
  equal(await t.text("[role=alert]"), "offline")
  equal(await t.get(EDITOR, (node) => node.value), "Draft")
  equal(await t.attribute(EDITOR, "aria-busy"), null)
})

scenario(
  "editable names",
  "a save that ends late leaves the next editor open",
  async (t) => {
    const edit = (name) => t.click(`#${name} ${TRIGGER}`)
    await edit("First")
    await t.type("One")
    await t.key("Enter")
    await edit("Second")
    await t.type("Two")
    await t.act("save")
    await t.wait(50)
    equal(await t.get(EDITOR, (node) => node.value), "Two")
    await t.key("Enter")
    await edit("First")
    await t.act("fail")
    await t.until(() => true)
    equal(await t.count(EDITOR), 1)
    equal(await t.count("[role=alert]"), 0, "an error it can't show")
    await t.wait(50)
    ok(t.errors[0]?.includes("offline"), "reaches the app")
    t.errors.length = 0
  }
)

scenario(
  "editable, centred",
  "the words stay centred on the page and in the editor",
  async (t) => {
    equal(await t.style(TRIGGER, "text-align"), "center")
    await t.click(TRIGGER)
    equal(
      await t.style("[data-slot=composite-text-editor]", "text-align"),
      "center"
    )
  }
)

scenario(
  "editable, empty",
  "it asks for text, limits it and says each change",
  async (t) => {
    equal(await t.focused(), "Title", "an open editor takes the focus")
    equal(await t.text("#name"), "Name it")
    await t.click(`#name ${TRIGGER}`)
    equal(await t.focused(), "Name")
    await t.type("Anabel")
    deepEqual(await t.log("value"), [["A"], ["An"], ["Ana"]])
    await t.key("Enter")
    deepEqual(await t.log("commit"), [["Ana"]])
    equal(await t.text("#name"), "Ana")
    await t.click("label")
    equal(await t.focused(), "target", "a label is one for its field")
  }
)

const field = (label) => "::label=" + label
const value = (t, label) => t.get(field(label), (node) => node.value)

scenario(
  "fields",
  "a mask shapes what is typed and the caret keeps its place",
  async (t) => {
    await t.click(field("Card"))
    await t.type("12345678")
    equal(await value(t, "Card"), "1234 5678")
    await t.key("Home", "ArrowRight", "Delete")
    equal(await value(t, "Card"), "1345 678")
    await t.type("2")
    equal(await value(t, "Card"), "1234 5678")
    equal(await t.get(field("Card"), (node) => node.selectionStart), 2)
    await t.key("End", ...Array(4).fill("Backspace"))
    equal(await value(t, "Card"), "1234", "the gap goes with its digit")
  }
)

scenario(
  "fields",
  "a press on an icon reaches the field, a button keeps its own",
  async (t) => {
    await t.click(field("Looking glass"))
    equal(await t.focused(), "Search")
    await t.click("#clear")
    equal((await t.log("clear")).length, 1)
    equal(await t.focused(), "clear")
    const shape = await t.get(
      field("Search"),
      (node) =>
        getComputedStyle(node.closest("[data-slot=input-group]"))
          .borderTopLeftRadius
    )
    ok(parseFloat(shape) > 1000)
  }
)

scenario(
  "fields",
  "choices follow the app, and one that is off can't be made",
  async (t) => {
    await t.click(field("Alerts"))
    deepEqual(await t.log("alerts"), [[true]])
    equal(await t.attribute(field("Alerts"), "aria-checked"), "false")
    equal(await t.attribute("[role=checkbox]", "aria-checked"), "mixed")
    await t.click("label::text=M")
    deepEqual(await t.log("size"), [])
    await t.click("[role=radiogroup] label::text=S")
    await t.key("ArrowRight")
    deepEqual(await t.log("size"), [["S"], ["L"]])
    equal(
      await t.get(
        field("Kind"),
        (node) => node.querySelector("[data-slot=select-value]").textContent
      ),
      "Choose"
    )
    await t.get(field("Country code"), (node) => {
      node.value = "+351"
      node.dispatchEvent(new Event("change", { bubbles: true }))
    })
    deepEqual(await t.log("code"), [["+351"]])
    equal(await value(t, "Country code"), "+1", "the app hasn't agreed")
  }
)

scenario(
  "fields, their rows",
  "a textarea starts at its rows and grows to its limit",
  async (t) => {
    const heightOf = (label) =>
      t.get(field(label), (node) => Math.round(node.offsetHeight))
    const line = await heightOf("Line")
    equal(await heightOf("One row"), line)
    const [one, three] = [
      await heightOf("One row"),
      await heightOf("Three rows"),
    ]
    ok(three > one * 2 && three < one * 3, `three lines, one padding: ${three}`)
    await t.click(field("Limited"))
    await t.keyboard.type("a\nb\nc\nd\ne\nf\ng\nh")
    const [height, isScrolling] = await t.get(field("Limited"), (node) => [
      node.closest("[data-slot=composite-field]").offsetHeight,
      node.scrollHeight > node.clientHeight,
    ])
    equal(height, 128)
    ok(isScrolling, "the rest scrolls inside it")
  }
)

scenario(
  "fields, their words",
  "they press the control, and only its label names it",
  async (t) => {
    await t.click("label::text=Plan")
    equal(await t.focused(), "Plan")
    equal(await t.attribute("[role=combobox]", "aria-expanded"), "false")
    // A class on a field places all of it, and a hint doesn't change a row.
    const grid = await t.place("#grid")
    equal((await t.place("[data-slot=composite-field]")).width, grid.width)
    const toggle = await t.place("[role=switch]")
    near(toggle.x + toggle.width, grid.x + grid.width)

    const read = (selector, name) =>
      t.get(
        selector,
        (node, key) =>
          (node.getAttribute(key) ?? "")
            .split(" ")
            .map((id) => document.getElementById(id)?.textContent)
            .join(", "),
        name
      )
    equal(await read("[role=switch]", "aria-labelledby"), "Alerts")
    equal(
      await read("[role=switch]", "aria-describedby"),
      "For mentions. Read more"
    )
    equal(await read("[role=radiogroup]", "aria-labelledby"), "Delivery")
    equal(await read("[role=radiogroup]", "aria-describedby"), "Choose one")

    await t.click("[data-slot=composite-field-label]::text=Alerts")
    await t.click("a")
    deepEqual(await t.log("alerts"), [[true]], "a link in a hint is a link")
    equal(await t.page.evaluate(() => location.hash), "#more")
  }
)

scenario("fields", "one that is off is off as a whole", async (t) => {
  equal(await t.get(field("Off"), (node) => node.disabled), true)
  equal(await t.get(field("Show password"), (node) => node.disabled), true)
  equal(await t.attribute(field("Wrong"), "aria-invalid"), "true")
  equal(
    await t.get(field("Wrong"), (node) =>
      node
        .getAttribute("aria-describedby")
        .split(" ")
        .map((id) => document.getElementById(id).textContent)
        .join(", ")
    ),
    "From elsewhere, Hint"
  )
})

scenario("fields", "a textarea's grip sets its height", async (t) => {
  equal(await t.count("[aria-label='Resize Fixed']"), 0)
  const grip = field("Resize Notes")
  const height = () => t.get(field("Notes"), (node) => node.offsetHeight)
  const before = await height()
  await t.drag(grip, { y: 40 })
  equal(await height(), before + 40)
  await t.until(
    (now) =>
      document.querySelector("[aria-label='Resize Notes']").ariaValueNow ===
      String(now),
    before + 40
  )
  await t.focus(grip)
  await t.key("ArrowUp")
  ok((await height()) < before + 40)
  await t.press(grip)
  await t.moveTo({ x: t.pointer.x, y: t.pointer.y + 60 })
  await t.key("Escape")
  await t.release()
  ok((await height()) < before + 40, "Escape puts it back")
  await t.click(grip, { count: 2 })
  equal(await height(), before)
})

const submitted = async (t) =>
  Object.fromEntries(
    (await t.log("submit")).at(-1)[0].map((pair) => pair.split(/,(.*)/s))
  )

scenario(
  "form",
  "every field reaches the form, and a reset undoes them",
  async (t) => {
    const start = {
      name: "Ana",
      seats: "2",
      password: "secret",
      notes: "One",
      country: "+351",
      phone: "",
      plan: "free",
      billing: "monthly",
    }
    await t.click("[type=submit]")
    deepEqual(await submitted(t), start)
    await t.click(field("Phone"))
    await t.type("912345678")
    deepEqual((await t.log("phone")).at(-1), [
      "912 345 678",
      { e164: "+351912345678", countryCode: "+351" },
    ])
    await t.click("[aria-label=Increase]")
    await t.click("[aria-label=Increase]")
    equal(await t.attribute("[aria-label=Increase]", "aria-disabled"), "true")
    await t.click("[aria-label=Increase]")
    deepEqual(await t.log("seats"), [["3"], ["4"]])
    await t.click("[aria-label='Show password']")
    equal(await t.attribute("[name=password]", "type"), "text")
    await t.click("label::text=yearly")
    await t.click("label::text=Terms")
    await t.click("label::text=News")
    await t.click("[role=combobox]")
    await t.until(() => document.querySelector("[role=option]"))
    await t.wait(100)
    await t.click("[role=option]::text=pro")
    await closed(t)
    await t.click("[type=submit]")
    deepEqual(await submitted(t), {
      ...start,
      seats: "4",
      phone: "912 345 678",
      plan: "pro",
      billing: "yearly",
      terms: "yes",
      news: "on",
    })
    await t.click("#reset")
    equal(await t.attribute("[name=password]", "type"), "password")
    deepEqual(
      await t.page.$$eval(
        "[role=radio], [role=checkbox], [role=switch]",
        (nodes) => nodes.map((node) => node.getAttribute("aria-checked"))
      ),
      ["true", "false", "false", "false"],
      "what is drawn is what is sent"
    )
    equal(await t.text("[role=combobox] [data-slot=select-value]"), "free")
    await t.click("[type=submit]")
    deepEqual(await submitted(t), start)
  }
)

/** Puts text in a field at once, as a paste does. */
const paste = (t, text) => t.client.send("Input.insertText", { text })
const selectAll = (t) => t.page.evaluate(() => document.activeElement.select())
const PHONE = field("Phone")
const valueOf = (t, selector) => t.get(selector, (node) => node.value)
const last = async (t, name) => (await t.log(name)).at(-1)

scenario("phones", "a whole number brings its country", async (t) => {
  await t.click(PHONE)
  await paste(t, "+1 415 555 0123")
  equal(await valueOf(t, PHONE), "(415) 555-0123")
  equal(await valueOf(t, "[name=country]"), "US")
  deepEqual(await t.log(), [
    ["country", "US"],
    ["phone", "(415) 555-0123", { e164: "+14155550123", countryCode: "US" }],
  ])
  // Two countries share the code, so the chosen one stays.
  await t.page.select("[name=country]", "CA")
  deepEqual((await last(t, "phone"))[1].countryCode, "CA")
  await selectAll(t)
  await paste(t, "001 (416) 555-0123")
  equal(await valueOf(t, "[name=country]"), "CA")
  deepEqual(await last(t, "phone"), [
    "(416) 555-0123",
    { e164: "+14165550123", countryCode: "CA" },
  ])
  // Typed, one key at a time.
  await selectAll(t)
  await t.type("+351912345678")
  equal(await valueOf(t, PHONE), "912 345 678")
  deepEqual(await last(t, "country"), ["+351"])
  deepEqual(await last(t, "phone"), [
    "912 345 678",
    { e164: "+351912345678", countryCode: "+351" },
  ])
})

scenario("phones", "a number from elsewhere stays whole", async (t) => {
  await t.click(PHONE)
  await paste(t, "+33 6 12 34 56 78")
  const whole = "+33612345678"
  equal(await valueOf(t, PHONE), whole)
  // A listener reads the missing country as undefined, the log as null.
  deepEqual((await last(t, "phone"))[1], { e164: whole })
  await t.key("ArrowLeft", "Backspace")
  equal(await valueOf(t, PHONE), "+3361234568")
  await t.type("7")
  equal(await valueOf(t, PHONE), whole, "the caret stayed where it was")
  equal((await t.log("country")).length, 0)

  await t.click(field("One country"))
  await paste(t, "+44 7700 900123")
  deepEqual((await last(t, "one"))[1], { e164: "+447700900123" })
  await selectAll(t)
  await paste(t, "+351 912 345 678")
  equal(await valueOf(t, field("One country")), "912 345 678")

  await t.click(field("Mask"))
  await paste(t, "912345678")
  deepEqual(await last(t, "mask"), ["912 345 678", { e164: "" }])
  await selectAll(t)
  await paste(t, "+351 912 345 678")
  deepEqual(await last(t, "mask"), ["+351912345678", { e164: "+351912345678" }])
})

scenario("phones", "a stored number goes back in", async (t) => {
  const stored = field("Stored")
  const country = () => valueOf(t, "[name=stored-country]")
  equal(await valueOf(t, stored), "7700900123")
  equal(await country(), "+44")
  await t.click(stored)
  await t.key("End", "Backspace")
  await t.type("9")
  deepEqual(await last(t, "stored"), [
    { e164: "+447700900129", countryCode: "+44" },
  ])
  await selectAll(t)
  await t.key("Backspace")
  equal(await valueOf(t, stored), "")
  equal(await country(), "+44", "clearing it leaves the country")
  await t.page.select("[name=stored-country]", "+351")
  await t.click(stored)
  await t.type("912345678")
  equal(await valueOf(t, stored), "912 345 678")
  deepEqual(await last(t, "stored"), [
    { e164: "+351912345678", countryCode: "+351" },
  ])
  await t.page.select("[name=stored-country]", "+44")
  deepEqual(await last(t, "stored"), [
    { e164: "+44912345678", countryCode: "+44" },
  ])
  equal(await country(), "+44")

  equal(await valueOf(t, field("Default")), "(415) 555-0123")
  equal(await valueOf(t, "[name=default-country]"), "CA")
  await t.click(field("Default"))
  await t.key("End", "Backspace")
  equal(await valueOf(t, "[name=default-country]"), "CA", "an edit keeps it")
  await t.page.select("[name=default-country]", "+351")
  equal(await valueOf(t, field("Default")), "415 555 012")
  await t.click("[type=reset]")
  await t.settle()
  equal(await valueOf(t, field("Default")), "(415) 555-0123")
  equal(await valueOf(t, "[name=default-country]"), "CA")
})

scenario("phones", "a code typed key by key stays as typed", async (t) => {
  // The app keeps E.164 alone, which is empty until the number has begun.
  const stored = field("Stored")
  for (const [first, ...rest] of ["001", "+1"]) {
    await t.click(stored)
    await selectAll(t)
    await t.type(first)
    equal(await valueOf(t, stored), first)
    await t.type(rest.join("") + "4155550123")
    equal(await valueOf(t, stored), "(415) 555-0123")
    deepEqual(await last(t, "stored"), [
      { e164: "+14155550123", countryCode: "US" },
    ])
  }
  await t.key("Home")
  await t.type("+44")
  await t.key("Tab")
  equal(await valueOf(t, "[name=stored-country]"), "+44", "put in front")
  equal(await valueOf(t, stored), "4155550123")
})

scenario("phones", "one country, or a list that comes later", async (t) => {
  equal(await t.count("select"), 3, "a country that is set has no menu")
  const code = await t.get(
    field("One country"),
    (node) => node.previousElementSibling.textContent
  )
  ok(code.includes("+351"))

  await t.click(field("Later"))
  await t.type("912345678")
  await t.mark(field("Later"))
  await t.act("load")
  ok(await t.isMarked(field("Later")))
  equal(await t.focused(), "Later")
  equal(await valueOf(t, field("Later")), "912 345 678")
})

scenario(
  "phones",
  "digits of any script, and a browser that fills",
  async (t) => {
    await t.click(PHONE)
    await paste(t, "٩١٢٣٤٥٦٧٨")
    deepEqual(await last(t, "phone"), [
      "912 345 678",
      { e164: "+351912345678", countryCode: "+351" },
    ])
    await selectAll(t)
    await paste(t, "＋４４７７００９００１２３")
    equal((await last(t, "phone"))[1].e164, "+447700900123")
    // As autofill and password managers do it.
    await t.get(PHONE, (node) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      ).set.call(node, "+14155550123")
      node.dispatchEvent(new Event("input", { bubbles: true }))
    })
    await t.settle()
    equal(await valueOf(t, PHONE), "(415) 555-0123")
    equal(await valueOf(t, "[name=country]"), "US")
    // Its digits keep their order on a page that reads from the right.
    equal(await t.style(PHONE, "direction"), "ltr")
    await t.page.evaluate(() => (document.documentElement.dir = "rtl"))
    equal(await t.style(PHONE, "direction"), "ltr")
    await t.page.evaluate(() => (document.documentElement.dir = "ltr"))
  }
)

scenario("phones", "an input method composes in peace", async (t) => {
  await t.click(PHONE)
  const compose = (text) =>
    t.client.send("Input.imeSetComposition", {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    })
  for (const text of ["９", "９１", "９１２", "９１２３"]) await compose(text)
  equal(await valueOf(t, PHONE), "９１２３")
  await t.client.send("Input.insertText", { text: "９１２３" })
  await t.settle()
  equal(await valueOf(t, PHONE), "912 3")
  deepEqual(await last(t, "phone"), [
    "912 3",
    { e164: "+3519123", countryCode: "+351" },
  ])
  await t.type("4")
  equal(await valueOf(t, PHONE), "912 34")
})

scenario("choices", "a form elsewhere resets them in place", async (t) => {
  const drawn = () =>
    t.page.$$eval(
      "[role=combobox], [role=radio], [role=checkbox], [role=switch]",
      (nodes) =>
        nodes
          .filter((node) => node.checkVisibility())
          .map(
            (node) =>
              node.ariaChecked ??
              node.querySelector("[data-slot=select-value]").textContent
          )
    )
  const sent = () =>
    t.get("form", (form) => Object.fromEntries(new FormData(form)))
  const start = [await drawn(), await sent()]
  deepEqual(start, [
    ["free", "false", "false", "true", "false"],
    { note: "", plan: "free", terms: "on" },
  ])
  await t.click("label::text=yearly")
  await t.click("label::text=Terms")
  await t.click("label::text=News")
  await t.focus("[role=combobox]")
  await t.key("Enter")
  await t.until(() => document.querySelector("[role=option]"))
  await t.wait(100)
  await t.key("ArrowDown", "Enter")
  // The list keeps the focus until it has faded.
  await t.until(() => document.activeElement.matches("[role=combobox]"))
  deepEqual(await sent(), {
    note: "",
    plan: "pro",
    billing: "yearly",
    news: "on",
  })
  await t.get("form", (form) => form.reset())
  await t.wait(50)
  deepEqual([await drawn(), await sent()], start)
  equal(await t.focused(), "Plan", "the focus stays")
})

scenario("choices", "each tells of a visit once, and its words", async (t) => {
  const told = async () => {
    const log = await t.log()
    await t.clearLog()
    return log.map((entry) => entry.join(" "))
  }
  await t.click("[role=combobox]")
  await t.until(() => document.querySelector("[role=option]"))
  await t.wait(100)
  deepEqual(
    await told(),
    ["focus plan", "click plan"],
    "its list is part of it"
  )
  await t.click("[role=option]::text=pro")
  await closed(t)
  deepEqual(await told(), [])
  await t.click("label::text=monthly")
  await t.key("ArrowDown")
  const moves = (await told()).filter((entry) => !entry.startsWith("click"))
  deepEqual(moves, ["blur plan", "focus billing"])
  await t.click("label::text=Terms")
  await t.click("[name=note]")
  deepEqual(await told(), [
    "blur billing",
    "click terms",
    "focus terms",
    "blur terms",
  ])
})

scenario("choices", "a hidden field is hidden as a whole", async (t) => {
  const left = await t.page.$$eval("#root *", (nodes) =>
    nodes
      .filter((node) => node.checkVisibility() && !node.childElementCount)
      .map((node) => node.textContent.trim())
      .filter(Boolean)
  )
  deepEqual(left, [
    ...["Note", "Plan", "free", "Billing", "monthly", "yearly"],
    ...["Terms", "News"],
  ])
})

scenario("form", "hints and errors belong to their field", async (t) => {
  const describe = (label) =>
    t.get(field(label), (node) =>
      (node.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent)
        .join(" ")
    )
  equal(await describe("Password"), "Eight characters or more")
  equal(await describe("Email"), "Not an address")
  equal(await t.attribute(field("Email"), "aria-invalid"), "true")
})

scenario("form", "a held step repeats and stops at the limit", async (t) => {
  await t.press("[aria-label=Increase]")
  await t.until(() => document.querySelector("[name=seats]").value === "4")
  await t.wait(200)
  await t.release()
  equal(await t.get("[name=seats]", (node) => node.value), "4")
})

scenario(
  "photos",
  "a broken source shows the fallback, a new one tries again",
  async (t) => {
    await t.until(() => window.__log.length > 0)
    equal(await t.attribute("#photo", "data-loading"), null)
    const good = await t.attribute("#photo", "src")
    await t.act("setSrc", "data:image/png;base64,AA==")
    await t.until(
      () =>
        document.querySelector("[role=img][aria-label=Swatch]")?.textContent ===
        "?"
    )
    await t.act("setSrc", good)
    await t.until(() => document.querySelector("#photo")?.naturalWidth === 40)
    equal(await t.text("[role=img][aria-label=Nobody]"), "N")
  }
)

scenario("pictures", "a photo is cropped and tinted as asked", async (t) => {
  near((await t.place("#crop")).height, 100, "twice as wide as tall")
  equal(await t.style("#crop", "objectFit"), "contain")
  equal(await t.style("#crop", "objectPosition"), "0% 0%")
  ok(parseFloat(await t.style("#crop", "borderTopLeftRadius")) > 1000)
  equal(await t.style(".tint", "backgroundColor"), "color(srgb 1 0 0 / 0.5)")
  equal(await t.style(".glass", "backdropFilter"), "blur(8px)")
  await t.setMedia({ "prefers-reduced-transparency": "reduce" })
  equal(await t.style(".glass", "backdropFilter"), "none")
})

scenario("private photo", "a blur without a tint still hides it", async (t) => {
  // Chrome's styles say it is blurred whether or not it draws the blur.
  await t.until(() =>
    document.getAnimations().every((one) => one.playState === "finished")
  )
  const { point } = await t.place("#private")
  const clip = { x: point.x - 40, y: point.y - 5, width: 80, height: 10 }
  const shot = await t.page.screenshot({ clip, encoding: "base64" })
  const spread = await t.page.evaluate(async (shot) => {
    const image = new Image()
    image.src = `data:image/png;base64,${shot}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext("2d")
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    const reds = data.filter((_, at) => at % 4 === 0)
    return Math.max(...reds) - Math.min(...reds)
  }, shot)
  ok(spread < 60, `the stripes show: ${spread} apart`)
})

scenario(
  "frames",
  "a photo keeps the size it was given, and so does its fallback",
  async (t) => {
    await t.until(() => [...document.images].every((one) => one.complete))
    const sizes = await t.page.$$eval("[data-size]", (nodes) =>
      nodes.map((node) => {
        const { width, height } = node.getBoundingClientRect()
        const size = `${Math.round(width)}x${Math.round(height)}`
        return [node.tagName, size, node.dataset.size]
      })
    )
    for (const [tag, size, wanted] of sizes) equal(size, wanted, tag)
  }
)

scenario("tight", "words, fields and lists give way first", async (t) => {
  const parts = await t.page.$$eval("[data-whole]", (nodes) =>
    nodes.map((node) => {
      const size = () => {
        const { width, height } = node.getBoundingClientRect()
        return `${Math.round(width)}x${Math.round(height)}`
      }
      const given = size()
      node.style.flex = "none"
      const wanted = size()
      node.style.flex = ""
      return [node.outerHTML.slice(0, 80), given, wanted]
    })
  )
  for (const [part, given, wanted] of parts) equal(given, wanted, part)
  const spills = await t.page.$$eval("[data-tight] > *", (nodes) =>
    nodes
      .filter((node) => {
        const part = node.getBoundingClientRect()
        const row = node.parentElement.getBoundingClientRect()
        return part.right > row.right + 1 || part.bottom > row.bottom + 1
      })
      .map((node) => node.outerHTML.slice(0, 80))
  )
  deepEqual(spills, [], "nothing sticks out")
  const isCut = ([length, size]) => length > size
  ok(isCut(await t.get("#cut", (it) => [it.scrollWidth, it.clientWidth])))
  for (const list of ["#list", "#deep"])
    ok(isCut(await t.get(list, (it) => [it.scrollHeight, it.clientHeight])))
  ok((await t.place("#narrow")).width > 60, "a field stays of use")
})

// --- Everything at once -----------------------------------------------------

scenario(
  "everything",
  "the server's HTML is what the browser draws",
  async (t) => {
    await t.show("everything", t.renderScene("everything"))
    await t.settle()
    await t.click("[data-composite-id=one]")
    equal(await t.text(PANEL), "Panel one")
  }
)

scenario(
  "everything",
  "a contrast theme keeps every edge and what is chosen",
  async (t) => {
    await t.setMedia({ "forced-colors": "active" })
    await t.wait(400)
    for (const part of [
      "[data-slot=composite-surface][data-level]",
      "[data-slot=button]",
      "[data-slot=input-group]",
      "[data-slot=select-trigger]",
    ])
      equal(await t.style(part, "outlineStyle"), "solid", part)
    const page = await t.style("body", "backgroundColor")
    const fill = (part) => t.style(part, "backgroundColor")
    for (const [on, off] of [
      ["[role=tab][data-selected]", "[role=tab]:not([data-selected])"],
      ["[aria-pressed=true]", "[aria-pressed=false]"],
    ])
      notEqual(await fill(on), await fill(off), on)
    notEqual(
      await fill("[role=radio][data-checked] [data-slot$=indicator] > span"),
      page
    )
    equal(
      await t.style("[aria-busy]", "webkitTextFillColor"),
      "rgba(0, 0, 0, 0)",
      "a spinner isn't drawn over its label"
    )
  }
)

scenario("transfer", "a contrast theme shows where it drops", async (t) => {
  await t.setMedia({ "forced-colors": "active" })
  await t.press(CARD)
  await t.moveTo((await t.place("#First")).point)
  const mark = "[data-slot=composite-drop-indicator]"
  equal(await t.style(mark, "borderTopWidth"), "2px")
  notEqual(
    await t.style(mark, "borderTopColor"),
    await t.style("body", "backgroundColor")
  )
  await t.release()
})

/** What a press around the middle of each part misses, `reach` pixels away. */
function findSmall(query, reach) {
  return [...document.querySelectorAll(query)]
    .filter(
      (node) =>
        node.checkVisibility({ visibilityProperty: true }) &&
        !node.closest("[aria-hidden=true], [data-disabled], :disabled")
    )
    .filter((node) => {
      node.scrollIntoView({ block: "center", inline: "center" })
      const { x, y, width, height } = node.getBoundingClientRect()
      return [
        [0, 0],
        [-reach, 0],
        [reach, 0],
        [0, -reach],
        [0, reach],
      ].some(([dx, dy]) => {
        const hit = document.elementFromPoint(
          x + width / 2 + dx,
          y + height / 2 + dy
        )
        return !node.contains(hit) && !hit?.closest("label")?.contains(node)
      })
    })
    .map((node) => node.ariaLabel || node.id || node.outerHTML.slice(0, 120))
}

scenario("everything", "a finger has room to hit each control", async (t) => {
  await t.setTouch(true)
  const parts = {
    // 24 pixels, the least WCAG 2.2 asks for.
    "button, a[href], input:not([type=hidden]), textarea, [role=radio], [role=checkbox], [role=switch]": 11,
    // Grips are held and moved, so they get more.
    "[data-slot=composite-sort-handle], [data-slot$=resize-handle]": 19,
  }
  for (const [query, reach] of Object.entries(parts))
    deepEqual(await t.page.evaluate(findSmall, query, reach), [])
})

for (const theme of ["light", "dark"])
  scenario("everything", `axe finds nothing, ${theme}`, async (t) => {
    await t.page.evaluate(
      (name) =>
        document.documentElement.classList.toggle("dark", name === "dark"),
      theme
    )
    try {
      await t.wait(600)
      deepEqual(await audit(t), [])
    } finally {
      await t.page.evaluate(() =>
        document.documentElement.classList.remove("dark")
      )
    }
  })

// --- Running them -----------------------------------------------------------

const args = process.argv.slice(2)
function takeNumber(name, fallback) {
  const flag = args.indexOf(name)
  return flag < 0 ? fallback : Number(args.splice(flag, 2)[1])
}
const workers = takeNumber("--workers", 3)
const repeat = takeNumber("--repeat", 1)
const isPackaged = args.includes("--package")
if (isPackaged) args.splice(args.indexOf("--package"), 1)
const picked = scenarios.filter(
  ({ scene, title }) =>
    args.length === 0 ||
    args.some((part) =>
      `${scene}: ${title}`.toLowerCase().includes(part.toLowerCase())
    )
)
const queue = Array.from({ length: repeat }, () => picked).flat()
const total = queue.length
const started = Date.now()
const built = await buildScenes({ isPackaged })
console.log(`Built in ${((Date.now() - started) / 1000).toFixed(1)} s`)

const failures = []
async function work() {
  let page = await openPage(built)
  page.renderScene = built.renderScene
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { scene, title, run } = next
    try {
      await page.setMedia({})
      await page.setTouch(false)
      await page.show(scene)
      await run(page)
      await page.settle()
      if (page.errors.length > 0) throw new Error(page.errors.join("\n"))
    } catch (error) {
      const said = page.errors.length > 0 ? `\n${page.errors.join("\n")}` : ""
      failures.push(`${scene}: ${title}`)
      console.log(
        `\n✗ ${scene}: ${title}\n${error.message}${said.slice(0, 1500)}`
      )
      // What a failure left behind stays with it.
      await page.close()
      page = await openPage(built)
      page.renderScene = built.renderScene
    }
  }
  await page.close()
}
await Promise.all(Array.from({ length: Math.min(workers, total) }, work))
console.log(
  `\n${total - failures.length} of ${total} scenarios passed in ${((Date.now() - started) / 1000).toFixed(0)} s`
)
process.exit(failures.length > 0 ? 1 : 0)
