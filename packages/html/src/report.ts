import type { Diagnostic } from "./convert/node-to-element"

const PANEL_STYLE = [
  "position:fixed",
  "z-index:2147483647",
  "left:12px",
  "bottom:12px",
  "max-width:min(480px,calc(100vw - 24px))",
  "max-height:40vh",
  "overflow:auto",
  "margin:0",
  "padding:10px 12px",
  "border-radius:10px",
  "background:#1c1917",
  "color:#fafaf9",
  "font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace",
  "box-shadow:0 8px 30px rgb(0 0 0/.3)",
  "list-style:none",
].join(";")

/**
 * Logs each problem once, and lists errors (and warnings in strict mode) in a
 * corner panel, so a screenshot shows what's wrong with the page.
 */
export function createReporter(isStrict: boolean) {
  const seen = new Set<string>()
  const all: Diagnostic[] = []
  let panel: HTMLUListElement | undefined

  function show(diagnostic: Diagnostic) {
    if (diagnostic.severity === "warning" && !isStrict) return
    if (!panel) {
      panel = document.createElement("ul")
      panel.setAttribute("role", "status")
      panel.setAttribute("aria-label", "Fabricator page problems")
      panel.dataset.fabricatorReport = ""
      panel.style.cssText = PANEL_STYLE
      document.body.append(panel)
    }
    const item = document.createElement("li")
    item.textContent = `${diagnostic.severity === "error" ? "✕" : "!"} ${diagnostic.message}`
    panel.append(item)
  }

  return {
    diagnostics: all as readonly Diagnostic[],
    report(diagnostics: readonly Diagnostic[]) {
      for (const diagnostic of diagnostics) {
        const key = `${diagnostic.severity}:${diagnostic.message}`
        if (seen.has(key)) continue
        seen.add(key)
        all.push(diagnostic)
        const log =
          diagnostic.severity === "error" ? console.error : console.warn
        log(`[fabricator] ${diagnostic.message}`)
        show(diagnostic)
      }
    },
  }
}
