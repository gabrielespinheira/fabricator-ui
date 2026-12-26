// Mounts one scene at a time for scenarios.browser.mjs, as an app under
// development does: in StrictMode, over the server's HTML when it is given it.
import * as React from "react"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"

import { scenes } from "./scenes"

declare global {
  interface Window {
    showScene: (name: string | null, html?: string) => void
  }
}

let root: Root | undefined

window.showScene = (name, html) => {
  root?.unmount()
  root = undefined
  document.getElementById("root")?.remove()
  window.__log = []
  window.__act = {}
  if (name === null) return
  const Scene = scenes[name]
  if (!Scene) throw new Error('There is no scene "' + name + '"')
  const container = document.createElement("div")
  container.id = "root"
  document.body.prepend(container)
  const page = (
    <React.StrictMode>
      <Scene />
    </React.StrictMode>
  )
  if (html === undefined) {
    root = createRoot(container)
    root.render(page)
  } else {
    container.innerHTML = html
    root = hydrateRoot(container, page)
  }
}
