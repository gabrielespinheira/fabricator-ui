import * as React from "react"
import { cn } from "cn"
import { createRoot } from "react-dom/client"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { Uniwind } from "uniwind"
import { FabricatorRoot, examples, layouts } from "virtual:native-examples"

import "./preview.css"

// React Native Web handles Space for buttons, but only Enter for switches.
document.addEventListener("keydown", (event) => {
  const target = event.target
  if (
    event.key !== " " ||
    event.defaultPrevented ||
    !(target instanceof HTMLElement) ||
    target.role !== "switch"
  )
    return
  event.preventDefault()
  if (!event.repeat && target.ariaDisabled !== "true") target.click()
})

function reportFailure() {
  window.parent.postMessage("native-preview-error", location.origin)
}

function Preview({
  Example,
  layout,
}: {
  Example: React.ComponentType
  layout?: string
}) {
  React.useEffect(() => {
    window.parent.postMessage("native-preview-ready", location.origin)
  }, [])
  return layout === undefined ? (
    <Example />
  ) : (
    <div
      data-showcase=""
      className={cn(
        "relative flex h-72 w-full shrink-0 items-center justify-center p-10",
        layout
      )}
    >
      <Example />
    </div>
  )
}

async function renderPreview() {
  const params = new URLSearchParams(location.search)
  const name = params.get("example")
  const root = document.getElementById("root")
  if (!root || !name || !Object.hasOwn(examples, name)) return reportFailure()
  Uniwind.setTheme(params.get("theme") === "dark" ? "dark" : "light")
  // A different color-scheme in the parent can make a transparent iframe white.
  const figure = window.frameElement?.closest("figure")
  document.body.style.backgroundColor = figure
    ? getComputedStyle(figure).backgroundColor
    : "var(--background)"
  // Native chart reveals can stay at frame zero under React Native Web.
  if (
    name.endsWith("-chart") ||
    name === "treemap" ||
    name === "heat-calendar" ||
    name === "status-bar"
  ) {
    document.documentElement.style.setProperty("--motion-scale", "0")
  }
  const Example = await examples[name]()
  createRoot(root, {
    onUncaughtError(error, info) {
      console.error("Native preview render failed", info.componentStack, error)
      reportFailure()
    },
  }).render(
    <SafeAreaProvider>
      <FabricatorRoot>
        <Preview Example={Example} layout={layouts[name]} />
      </FabricatorRoot>
    </SafeAreaProvider>
  )
}

renderPreview().catch((error) => {
  console.error("Native preview failed to load", error)
  reportFailure()
})
