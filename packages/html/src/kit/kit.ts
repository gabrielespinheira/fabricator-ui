import { getFrameUrl } from "../page"

/** The kit's look, in Fabricator's tokens so it follows theme and fidelity. */
export const KIT_CSS = `
wf-placeholder{display:flex;align-items:center;justify-content:center;min-height:4rem;border:1px dashed var(--border);border-radius:var(--radius-surface,8px);background:repeating-linear-gradient(135deg,transparent 0 10px,color-mix(in oklab,var(--foreground) 4%,transparent) 10px 11px),var(--muted);color:var(--muted-foreground);font:500 12px/1.3 var(--font-sans,system-ui);text-align:center;padding:12px}
wf-note{display:block;max-width:40ch;margin:8px 0;padding:8px 10px;border-radius:8px;border:1px solid color-mix(in oklab,var(--warning,#d97706) 35%,transparent);background:color-mix(in oklab,var(--warning,#d97706) 10%,var(--background));color:var(--foreground);font:400 12px/1.45 var(--font-sans,system-ui)}
wf-note::before{content:"Note";display:block;margin-bottom:2px;font-weight:600;color:var(--muted-foreground)}
wf-note[label]::before{content:attr(label)}
html[data-wf-notes=off] wf-note{display:none}
wf-states{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--wf-state-width,320px)),1fr))}
.wf-state{display:flex;flex-direction:column;gap:8px;min-width:0}
.wf-state-label{font:600 11px/1.2 var(--font-sans,system-ui);letter-spacing:.04em;text-transform:uppercase;color:var(--muted-foreground)}
html[data-wf-frames-view] body>:not(wf-frames){display:none!important}
html[data-wf-frame] wf-frames{display:none}
wf-frames{display:flex;gap:32px;align-items:flex-start;overflow-x:auto;padding:24px;min-height:100vh;box-sizing:border-box;background:var(--muted)}
.wf-frame{display:flex;flex-direction:column;gap:8px;flex:none}
.wf-frame-label{font:500 12px/1.2 var(--font-sans,system-ui);color:var(--muted-foreground)}
.wf-frame iframe{display:block;border:0;border-radius:12px;background:var(--background);box-shadow:0 0 0 1px var(--border),0 8px 24px -12px rgb(0 0 0/.25);min-height:240px}
@media print{wf-frames{display:none}html[data-wf-frames-view] body>:not(wf-frames){display:revert!important}}
`

type FrameMessage = {
  source: "fabricator-frame"
  width: number
  height: number
}

function isFrameMessage(data: unknown): data is FrameMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    "source" in data &&
    data.source === "fabricator-frame"
  )
}

class PlaceholderElement extends HTMLElement {
  connectedCallback() {
    const ratio = this.getAttribute("ratio")
    if (ratio) this.style.aspectRatio = ratio.replace(":", "/")
    const height = this.getAttribute("height")
    if (height)
      this.style.height = /^\d+$/.test(height) ? `${height}px` : height
    if (!this.textContent?.trim())
      this.textContent = this.getAttribute("label") ?? "Placeholder"
    this.setAttribute("role", "img")
    this.setAttribute(
      "aria-label",
      this.getAttribute("label") ?? this.textContent ?? "Placeholder"
    )
  }
}

class NoteElement extends HTMLElement {
  connectedCallback() {
    this.setAttribute("role", "note")
  }
}

/** Every `<template state="…">` child shown at once, each under its label. */
class StatesElement extends HTMLElement {
  connectedCallback() {
    if (this.dataset.rendered !== undefined) return
    this.dataset.rendered = ""
    for (const template of Array.from(this.children)) {
      if (!(template instanceof HTMLTemplateElement)) continue
      const state =
        template.getAttribute("label") ??
        template.getAttribute("state") ??
        "State"
      const section = document.createElement("section")
      section.className = "wf-state"
      section.dataset.state = template.getAttribute("state") ?? ""
      const label = document.createElement("p")
      label.className = "wf-state-label"
      label.textContent = state
      const body = document.createElement("div")
      body.append(template.content.cloneNode(true))
      section.append(label, body)
      template.replaceWith(section)
    }
  }
}

/** The page itself at several widths, side by side, for browsers that can't resize. */
export class FramesElement extends HTMLElement {
  connectedCallback() {
    if (document.documentElement.dataset.wfFrame !== undefined) return
    if (this.dataset.rendered !== undefined) return
    this.dataset.rendered = ""
    document.documentElement.dataset.wfFramesView = ""
    const widths = (this.getAttribute("widths") ?? "390,768,1440")
      .split(",")
      .map((width) => Number(width.trim()))
      .filter((width) => Number.isFinite(width) && width > 0)
    const frames = new Map<number, HTMLIFrameElement>()
    for (const width of widths) {
      const figure = document.createElement("figure")
      figure.className = "wf-frame"
      const label = document.createElement("figcaption")
      label.className = "wf-frame-label"
      label.textContent = `${width} px`
      const iframe = document.createElement("iframe")
      iframe.src = getFrameUrl(location.href, width)
      iframe.title = `This page at ${width} pixels wide`
      iframe.width = String(width)
      iframe.style.width = `${width}px`
      frames.set(width, iframe)
      figure.append(label, iframe)
      this.append(figure)
    }
    window.addEventListener("message", (event) => {
      if (!isFrameMessage(event.data)) return
      const iframe = frames.get(event.data.width)
      if (iframe) iframe.style.height = `${Math.ceil(event.data.height)}px`
    })
  }
}

/** Inside a frame: report the page's height so the frame grows to fit it. */
export function reportFrameHeight(width: number) {
  const post = () =>
    window.parent.postMessage(
      {
        source: "fabricator-frame",
        width,
        height: document.documentElement.scrollHeight,
      } satisfies FrameMessage,
      "*"
    )
  post()
  new ResizeObserver(post).observe(document.body)
}

export function defineKit() {
  const elements: Array<[string, CustomElementConstructor]> = [
    ["wf-placeholder", PlaceholderElement],
    ["wf-note", NoteElement],
    ["wf-states", StatesElement],
    ["wf-frames", FramesElement],
  ]
  for (const [tag, element] of elements)
    if (!customElements.get(tag)) customElements.define(tag, element)
}
