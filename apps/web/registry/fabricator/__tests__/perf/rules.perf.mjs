// The rules rewritten to keep `:has()` off the page's restyle path draw what
// they drew: every element of each scene, in each state the rules answer to,
// computes the same style as on HEAD.

export const stylesheet = true
/** It only has something to say next to HEAD: `bun run perf rules --compare`. */
export const needsBaseline = true

// A state is read when it has landed, not on its way there.
export const css = `
  *, *::before, *::after { transition: none !important; animation: none !important }
  #root { min-height: 1000px }
`

/** Every computed property of every element, and of its two pseudo-elements. */
function readStyles(wantsAll) {
  const KEY = [
    "display",
    "position",
    "z-index",
    "opacity",
    "visibility",
    "pointer-events",
    "width",
    "height",
    "top",
    "left",
    "margin-top",
    "padding-inline-start",
    "padding-inline-end",
    "text-align",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-right-radius",
    "border-bottom-left-radius",
    "background-color",
    "color",
    "box-shadow",
    "scale",
    "translate",
    "app-region",
  ]
  const describe = (element) => {
    const slot = element.getAttribute("data-slot")
    const role = element.getAttribute("role")
    return `${element.tagName.toLowerCase()}${slot ? `[${slot}]` : ""}${role ? `(${role})` : ""}`
  }
  // Outside a desktop window nothing is a drag region, so "none" and
  // "no-drag" are the same answer there. Custom properties count through the
  // properties that read them.
  const isWindow =
    document.querySelector("[data-slot=app-shell][data-window-controls]") !==
    null
  const read = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo)
    const value = (name) => {
      const text = style.getPropertyValue(name)
      return !isWindow && name.endsWith("app-region") && text === "none"
        ? "no-drag"
        : text
    }
    const names = Array.from(style).filter((name) => !name.startsWith("--"))
    let hash = 5381
    for (const name of names) {
      const text = value(name)
      for (let at = 0; at < text.length; at += 1) {
        hash = ((hash << 5) + hash + text.charCodeAt(at)) | 0
      }
      hash = (hash * 31) | 0
    }
    return {
      hash,
      key: KEY.map(value),
      all:
        wantsAll && !pseudo
          ? Object.fromEntries(names.map((name) => [name, value(name)]))
          : undefined,
    }
  }
  const rows = []
  for (const element of document.body.querySelectorAll("*")) {
    if (element.tagName === "SCRIPT" || element.tagName === "STYLE") continue
    rows.push({
      name: describe(element),
      element: read(element),
      before: read(element, "::before"),
      after: read(element, "::after"),
    })
  }
  return { keys: KEY, rows }
}

const centre = async (handle) => {
  const box = await handle.boundingBox()
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null
}

export async function run({ page, measure, settle, results }) {
  const wantsAll = Boolean(process.env.RULES_ALL)
  // RULES_SCENE=card,tabs runs those scenes alone, while working on one.
  const only = process.env.RULES_SCENE?.split(",")
  const wants = (scene) => !only || only.includes(scene)
  const snapshot = async (name, action = async () => {}) => {
    await measure(name, async () => {
      await action()
      await settle()
    })
    await settle()
    // Motion driven from script (a highlight gliding, an icon morphing) is
    // read where it lands: when two readings in a row agree.
    let styles = await page.evaluate(readStyles, wantsAll)
    for (let attempt = 0; attempt < 30; attempt += 1) {
      await page.evaluate(
        () => new Promise((resolve) => setTimeout(resolve, 150))
      )
      const next = await page.evaluate(readStyles, wantsAll)
      const isSame =
        next.rows.length === styles.rows.length &&
        next.rows.every(
          (row, index) =>
            row.element.hash === styles.rows[index].element.hash &&
            row.before.hash === styles.rows[index].before.hash &&
            row.after.hash === styles.rows[index].after.hash
        )
      styles = next
      if (isSame) break
    }
    results[name].styles = styles
  }
  const show = async (scene) => {
    await page.mouse.move(1270, 990)
    await page.evaluate((name) => window.__perf.show(name), scene)
    await page.waitForSelector("#root section *")
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(resolve, 400))
    )
    await settle()
  }
  const hoverEach = async (scene, label, selector, limit = 8) => {
    const handles = (await page.$$(selector)).slice(0, limit)
    for (const [index, handle] of handles.entries()) {
      const point = await centre(handle)
      if (!point) continue
      await snapshot(`${scene}: pointer over ${label} ${index + 1}`, () =>
        page.mouse.move(point.x, point.y)
      )
    }
    await page.mouse.move(1270, 990)
  }
  const focusEach = async (scene, label, selector, limit = 8) => {
    const count = Math.min(limit, (await page.$$(selector)).length)
    for (let index = 0; index < count; index += 1) {
      await snapshot(`${scene}: keyboard focus on ${label} ${index + 1}`, () =>
        page.evaluate(
          (selector, index) => {
            const element = document.querySelectorAll(selector)[index]
            element.focus({ focusVisible: true })
          },
          selector,
          index
        )
      )
    }
    await page.evaluate(() => document.activeElement?.blur())
  }

  for (const scene of [
    "card",
    "avatars",
    "group",
    "number",
    "field",
    "inputs",
  ]) {
    if (!wants(scene)) continue
    await show(scene)
    await snapshot(`${scene}: at rest`)
  }

  if (wants("tabs")) {
    await show("tabs")
    await snapshot("tabs: at rest")
    await hoverEach("tabs", "tab", "[data-slot=tab-strip-tab]")
    await focusEach("tabs", "tab", "[data-slot=tab-strip-tab] [role=tab]")
    await focusEach("tabs", "close", "[data-slot=tab-strip-close]")
  }
  if (wants("nav")) {
    await show("nav")
    await snapshot("nav: at rest")
    await hoverEach("nav", "row", "[data-sidebar=menu-button]", 6)
    await hoverEach("nav", "sub row", "[data-sidebar=menu-sub-button]", 3)
    await hoverEach("nav", "toggle", "[data-slot=app-nav-toggle]", 4)
    await focusEach("nav", "row", "[data-sidebar=menu-button]", 6)
    await focusEach("nav", "toggle", "[data-slot=app-nav-toggle]", 4)
  }
  if (wants("multi")) {
    await show("multi")
    await snapshot("multi: at rest")
    const trigger = await page.$("[data-slot=multi-select-trigger]")
    if (trigger) {
      await snapshot("multi: open", () => trigger.click())
      const item = await page.$("[data-slot=multi-select-item]")
      const point = item ? await centre(item) : null
      if (point) {
        await snapshot("multi: pointer over an option", () =>
          page.mouse.move(point.x, point.y)
        )
        await snapshot("multi: pressing an option", () => page.mouse.down())
        await page.mouse.up()
      }
      await page.keyboard.press("Escape")
    }
  }
  if (wants("sidebar")) {
    await show("sidebar")
    await snapshot("sidebar: at rest")
    await snapshot("sidebar: its current row lifted", () =>
      page.evaluate(() => {
        const row = document.querySelector(
          "[data-slot=sidebar-menu] > *:not([data-slot^=fluid-hover])"
        )
        row?.setAttribute("data-dragging", "")
        row?.firstElementChild?.setAttribute("data-active", "true")
      })
    )
  }
  if (wants("window")) {
    await show("window")
    const press = (selector, index = 0) =>
      page.evaluate(
        (selector, index) =>
          document.querySelectorAll(selector)[index]?.click(),
        selector,
        index
      )
    const windowStates = async (mode) => {
      await snapshot(`window (${mode}): at rest`)
      await snapshot(
        `window (${mode}): something portalled outside the shell`,
        () =>
          page.evaluate(() => {
            const layer = document.createElement("div")
            layer.dataset.perf = "layer"
            layer.append(document.createElement("button"))
            document.body.append(layer)
          })
      )
      await page.evaluate(() =>
        document.querySelector("[data-perf=layer]")?.remove()
      )
      await snapshot(`window (${mode}): right panel open`, () =>
        press("[data-slot=app-shell-panel-trigger]")
      )
      await snapshot(`window (${mode}): sidebar collapsed, panel open`, () =>
        press("[data-slot=sidebar-trigger]")
      )
      await snapshot(`window (${mode}): sidebar collapsed`, () =>
        press("[data-slot=app-shell-panel-trigger]")
      )
      await press("[data-slot=sidebar-trigger]")
      await settle()
    }
    await windowStates("macOS")
    const modes = await page.$$("[data-slot=toggle-group-item]")
    for (const [index, mode] of [
      [1, "Windows"],
      [2, "fullscreen"],
    ]) {
      if (!modes[index]) continue
      await modes[index].click()
      await settle()
      await windowStates(mode)
    }
  }
}

export function check(results, before) {
  if (!before) return []
  const failures = []
  for (const [name, result] of Object.entries(results)) {
    const now = result.styles
    const then = before[name]?.styles
    if (!now) continue
    if (!then) {
      failures.push(`${name}: HEAD has no such state`)
      continue
    }
    if (now.rows.length !== then.rows.length) {
      failures.push(
        `${name}: ${now.rows.length} elements, HEAD has ${then.rows.length}`
      )
      continue
    }
    const changed = []
    now.rows.forEach((row, index) => {
      const old = then.rows[index]
      for (const part of ["element", "before", "after"]) {
        if (row[part].hash === old[part].hash) continue
        const all = row[part].all
        const keys = all
          ? Object.keys(all)
              .filter((key) => all[key] !== old[part].all?.[key])
              .slice(0, 8)
              .map((key) => `${key} ${old[part].all?.[key]} → ${all[key]}`)
          : now.keys
              .map((key, at) =>
                row[part].key[at] === old[part].key[at]
                  ? null
                  : `${key} ${old[part].key[at]} → ${row[part].key[at]}`
              )
              .filter(Boolean)
        changed.push(
          `${row.name}${part === "element" ? "" : `::${part}`} #${index} (${keys.join(", ") || "another property"})`
        )
      }
    })
    if (changed.length > 0)
      failures.push(
        `${name}: ${changed.length} styles changed: ${changed.slice(0, 6).join("; ")}`
      )
  }
  return failures
}
