// The HTML a server sends for a scene, for scenarios.browser.mjs to hydrate.
import * as React from "react"
import { renderToString } from "react-dom/server"

import { scenes } from "./scenes"

export function renderScene(name: string) {
  const Scene = scenes[name]
  if (!Scene) throw new Error('There is no scene "' + name + '"')
  return renderToString(
    <React.StrictMode>
      <Scene />
    </React.StrictMode>
  )
}
