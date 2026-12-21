// Page chrome for the Chat expansion wireframes: icons, theme, prev/next.
const PAGES = [
  ["tool-approval", "Tool Approval"],
  ["tool-call", "Tool Call"],
  ["file-diff", "File Diff"],
  ["todo-list", "Todo List"],
  ["citations", "Citations"],
  ["image-generation", "Image Generation"],
  ["streaming-response", "Streaming Response"],
  ["test-results", "Test Results"],
  ["context-window", "Context Window"],
  ["slash-commands", "Slash Command Menu"],
  ["mention-menu", "Mention Menu"],
  ["selection-actions", "Selection Actions"],
  ["publish-review", "Publish Review"],
  ["workflow-canvas", "Workflow Canvas"],
  ["workflow-step", "Workflow Step"],
  ["image-results", "Image Results"],
  ["trace-waterfall", "Trace Waterfall"],
]

const THEME_KEY = "chat-wireframes-theme"
// file:// pages can have an opaque origin where storage throws; the theme then just isn't remembered.
function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}
function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Ignore storage errors in sandboxed frames.
  }
}
const requested = new URLSearchParams(location.search).get("theme")
if ((requested ?? readTheme()) === "dark")
  document.documentElement.classList.add("dark")

function renderIcons(root = document) {
  root.querySelectorAll("i.ic[data-i]").forEach((node) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("class", node.className)
    if (node.getAttribute("style"))
      svg.setAttribute("style", node.getAttribute("style"))
    svg.setAttribute("aria-hidden", "true")
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use")
    // f- file types and b- brands keep their prefix; plain names are interface icons.
    const name = node.dataset.i
    use.setAttribute("href", /^(f|b)-/.test(name) ? `#${name}` : `#i-${name}`)
    svg.append(use)
    node.replaceWith(svg)
  })
}

function renderTopBar() {
  const slug = document.body.dataset.page
  const index = PAGES.findIndex(([s]) => s === slug)
  const bar = document.createElement("nav")
  bar.className = "wf-top"
  bar.setAttribute("aria-label", "Wireframes")
  const previous = index > 0 ? PAGES[index - 1] : null
  const next = index >= 0 && index < PAGES.length - 1 ? PAGES[index + 1] : null
  bar.innerHTML = `
    <a href="index.html" class="hstack gap-4"><i class="ic ic-sm" data-i="layers"></i>Chat expansion</a>
    ${index >= 0 ? `<span class="caption">${index + 1} of ${PAGES.length}</span>` : ""}
    <span class="end hstack">
      ${previous ? `<a class="btn ghost sm" href="${previous[0]}.html" aria-label="Previous: ${previous[1]}">←<span class="label"> ${previous[1]}</span></a>` : ""}
      ${next ? `<a class="btn ghost sm" href="${next[0]}.html" aria-label="Next: ${next[1]}"><span class="label">${next[1]} </span>→</a>` : ""}
      <button class="btn outline sm" type="button" data-theme-toggle>Dark</button>
    </span>`
  document.body.prepend(bar)
  const toggle = bar.querySelector("[data-theme-toggle]")
  const sync = () => {
    toggle.textContent = document.documentElement.classList.contains("dark")
      ? "Light"
      : "Dark"
  }
  sync()
  toggle.addEventListener("click", () => {
    const isDark = document.documentElement.classList.toggle("dark")
    saveTheme(isDark ? "dark" : "light")
    sync()
  })
}

// Collapsible headers: any [data-toggle] flips .open on its closest [data-disclosure].
document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-toggle]")
  if (!trigger) return
  const host = trigger.closest("[data-disclosure]")
  host.classList.toggle("open")
  trigger.setAttribute("aria-expanded", host.classList.contains("open"))
})

renderTopBar()
renderIcons()
