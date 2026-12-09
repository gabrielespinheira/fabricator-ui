// Records layout shift (see shift.md). Install it before the page loads
// (Playwright `addInitScript`, Puppeteer `evaluateOnNewDocument`), then read
// `shiftReport()` after the load and after each step of a flow. Chromium only.
// Prepend `window.shiftOptions = { highlight: true }` to outline what moved,
// for videos: red where it landed, dashed where it was.
;(() => {
  if (window.shiftReport) return
  const options = window.shiftOptions || {}
  const events = []
  const recent = []
  let lastInput
  const overlay = "data-shift-overlay"
  const describe = (node) => {
    if (!node || node.nodeType !== 1) return node ? node.nodeName : "gone"
    const id = node.id ? `#${node.id}` : ""
    const slot = node.dataset.slot ? `[data-slot=${node.dataset.slot}]` : ""
    const label = (
      node.getAttribute("aria-label") ||
      node.textContent ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40)
    return `${node.localName}${id}${slot}${label ? ` "${label}"` : ""}`
  }
  const rect = ({ x, y, width, height }) =>
    [x, y, width, height].map(Math.round)
  const draw = ({ previousRect, currentRect }) => {
    for (const [box, style] of [
      [previousRect, "1px dashed #e11d48"],
      [currentRect, "2px solid #e11d48"],
    ]) {
      const mark = document.createElement("div")
      mark.setAttribute(overlay, "")
      mark.style.cssText = `position:fixed;left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px;outline:${style};background:rgb(225 29 72 / 0.08);pointer-events:none;z-index:2147483647`
      document.documentElement.append(mark)
      setTimeout(() => mark.remove(), 900)
    }
  }

  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const nodes = entry.sources.map((source) => source.node).filter(Boolean)
      while (recent.length && entry.startTime - recent[0].at > 1000)
        recent.shift()
      recent.push({ at: entry.startTime, nodes })
      events.push({
        kind: "shift",
        at: Math.round(entry.startTime),
        score: Number(entry.value.toFixed(4)),
        afterInput: entry.hadRecentInput,
        sinceInput: lastInput
          ? Math.round(entry.startTime - lastInput.at)
          : null,
        moved: entry.sources.map((source) => ({
          element: describe(source.node),
          from: rect(source.previousRect),
          to: rect(source.currentRect),
        })),
      })
      if (options.highlight) entry.sources.forEach(draw)
    }
  }).observe({ type: "layout-shift", buffered: true })

  // A press on something that moved in the second before it: the person
  // aimed at where it was.
  for (const type of ["pointerdown", "keydown"])
    addEventListener(
      type,
      (event) => {
        const at = performance.now()
        lastInput = { at }
        const target = event.target
        const moved = recent.filter(
          ({ at: shiftAt, nodes }) =>
            at - shiftAt < 1000 &&
            nodes.some(
              (node) =>
                node.isConnected &&
                (node.contains(target) || target.contains?.(node))
            )
        )
        events.push({
          kind: "input",
          at: Math.round(at),
          type,
          target: describe(target),
          ...(moved.length && {
            movedBefore: Math.round(at - moved.at(-1).at),
          }),
        })
      },
      true
    )

  document.fonts?.addEventListener("loadingdone", (event) =>
    events.push({
      kind: "font",
      at: Math.round(performance.now()),
      families: event.fontfaces.map((face) => face.family),
    })
  )

  // Text with figures that changes width when its value changes.
  const widths = new WeakMap()
  const hasFigures = (element) =>
    element.children.length === 0 && /\d/.test(element.textContent)
  const measure = (element) =>
    widths.set(element, {
      width: element.getBoundingClientRect().width,
      text: element.textContent,
    })
  const scan = (root) => {
    if (root.nodeType !== 1 || root.closest(`[${overlay}]`)) return
    if (hasFigures(root)) measure(root)
    root.querySelectorAll("*").forEach((element) => {
      if (hasFigures(element)) measure(element)
    })
  }
  new MutationObserver((mutations) => {
    const touched = new Set()
    for (const mutation of mutations) {
      const element =
        mutation.type === "characterData"
          ? mutation.target.parentElement
          : mutation.target
      if (element && !element.closest(`[${overlay}]`)) touched.add(element)
      mutation.addedNodes.forEach((node) => node.isConnected && scan(node))
    }
    for (const element of touched) {
      const before = widths.get(element)
      if (!element.isConnected || !hasFigures(element)) continue
      const width = element.getBoundingClientRect().width
      const isWider = before && Math.abs(before.width - width) > 0.5
      if (isWider && before.text !== element.textContent)
        events.push({
          kind: "text",
          at: Math.round(performance.now()),
          element: describe(element),
          from: [before.text.trim(), Math.round(before.width * 10) / 10],
          to: [element.textContent.trim(), Math.round(width * 10) / 10],
          tabular: getComputedStyle(element).fontVariantNumeric.includes(
            "tabular-nums"
          ),
        })
      measure(element)
    }
  }).observe(document, { subtree: true, childList: true, characterData: true })
  addEventListener("DOMContentLoaded", () => scan(document.documentElement))

  // Marks name the steps of a flow, so each shift reads against its step.
  window.shiftMark = (label) =>
    events.push({ kind: "mark", at: Math.round(performance.now()), label })

  // The load score is Chromium's CLS: the worst one-second-gap, five-second
  // window of shifts that no input explains.
  window.shiftReport = () => {
    let worst = 0
    let total = 0
    let first = 0
    let previous = 0
    for (const shift of events.filter(
      (event) => event.kind === "shift" && !event.afterInput
    )) {
      if (shift.at - previous > 1000 || shift.at - first > 5000) {
        total = 0
        first = shift.at
      }
      total += shift.score
      previous = shift.at
      worst = Math.max(worst, total)
    }
    return {
      score: Number(worst.toFixed(4)),
      jumps: events.filter((event) => event.kind === "shift").length,
      pressedAfterMove: events.filter((event) => event.movedBefore != null)
        .length,
      events,
    }
  }
})()
