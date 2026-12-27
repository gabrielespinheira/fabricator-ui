import * as React from "react"

import { Spinner } from "@/registry/bases/__base__/ui/spinner"

import { mountFixture } from "./mount"

const COUNT = 200
const rows = Array.from({ length: COUNT }, (_, index) => index)

/** An app's root: its theme reaches <html> after the first render. */
function ThemedRoot({ children }: { children: React.ReactNode }) {
  React.useLayoutEffect(() => {
    document.documentElement.setAttribute("data-themed", "")
    return () => document.documentElement.removeAttribute("data-themed")
  }, [])
  return children
}

mountFixture({
  // What a list of loading rows mounts: the look picks the pattern.
  defaults: () => (
    <div id="spinners">
      {rows.map((row) => (
        <Spinner key={row} />
      ))}
    </div>
  ),
  named: () => (
    <div id="spinners">
      {rows.map((row) => (
        <Spinner key={row} variant="wave" />
      ))}
    </div>
  ),
  themed: () => (
    <ThemedRoot>
      <div id="spinners">
        <Spinner />
      </div>
    </ThemedRoot>
  ),
  // A region with its own look, inside a page with another.
  region: () => (
    <div id="spinners" data-look-region="">
      <Spinner />
    </div>
  ),
})
