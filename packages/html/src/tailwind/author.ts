import { compile } from "tailwindcss"
import themeCss from "tailwindcss/theme.css" with { type: "text" }
import utilitiesCss from "tailwindcss/utilities.css" with { type: "text" }

const STYLESHEETS: Readonly<Record<string, string>> = {
  "tailwindcss/theme.css": themeCss,
  "tailwindcss/utilities.css": utilitiesCss,
}

/**
 * Compiles the Tailwind classes the page's own HTML uses, against Fabricator's
 * theme, so `grid gap-4 text-muted-foreground` behaves as in an app. Classes
 * added later (React rendering, DevTools, kit elements) compile as they appear.
 */
export async function startAuthorStyles(fabricatorCss: string) {
  const compiler = await compile(
    [
      "@layer theme, base, components, utilities;",
      '@import "tailwindcss/theme.css" layer(theme);',
      '@import "tailwindcss/utilities.css" layer(utilities);',
      "@custom-variant dark (&:where(.dark, .dark *));",
      fabricatorCss,
    ].join("\n"),
    {
      base: "/",
      async loadStylesheet(id, base) {
        const content = STYLESHEETS[id]
        if (content === undefined)
          throw new Error(`Can't load ${id} in the browser.`)
        return { path: id, base, content }
      },
    }
  )

  const style = document.createElement("style")
  style.dataset.fabricatorAuthor = ""
  document.head.append(style)
  const seen = new Set<string>()

  function update(root: ParentNode) {
    const before = seen.size
    const elements = root.querySelectorAll("[class]")
    for (const element of Array.from(elements)) addClasses(element)
    if (root instanceof Element) addClasses(root)
    if (seen.size !== before) style.textContent = compiler.build([...seen])
  }

  function addClasses(element: Element) {
    for (const name of Array.from(element.classList))
      if (!name.startsWith("fab:")) seen.add(name)
  }

  update(document.documentElement)
  let isScheduled = false
  const pending = new Set<ParentNode>()
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes" && record.target instanceof Element)
        pending.add(record.target)
      for (const node of Array.from(record.addedNodes))
        if (node instanceof Element) pending.add(node)
    }
    if (isScheduled) return
    isScheduled = true
    queueMicrotask(() => {
      isScheduled = false
      for (const node of pending) update(node)
      pending.clear()
    })
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class"],
  })
}
