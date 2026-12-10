import * as React from "react"
import { createRoot } from "react-dom/client"

declare global {
  interface Window {
    __perf: {
      /** The base the fixture was bundled for, where their props differ. */
      base: "base" | "radix" | "aria"
      commits: number
      renders: number
      /** Time React spent rendering under the fixture, from its Profiler. */
      renderMs: number
      show: (name: string | null) => Promise<void>
      [key: string]: unknown
    }
  }
}

type Scene = () => React.ReactNode

function countRender() {
  window.__perf.renders += 1
}

/**
 * Counts the times anything inside it renders, into the `renders` column. Put
 * one around each row or item a change shouldn't reach.
 */
export function Counted({ children }: { children: React.ReactNode }) {
  return (
    <React.Profiler id="counted" onRender={countRender}>
      {children}
    </React.Profiler>
  )
}

/**
 * Mounts a fixture: `window.__perf.show(name)` renders one of its scenes and
 * resolves a frame later. Every React commit under it is counted.
 */
export function mountFixture(scenes: Record<string, Scene>) {
  let setScene: (name: string | null) => void = () => {}
  function Fixture() {
    const [name, setName] = React.useState<string | null>(null)
    setScene = setName
    const scene = name === null ? undefined : scenes[name]
    return (
      <React.Profiler
        id="fixture"
        onRender={(_id, _phase, actualDuration) => {
          window.__perf.commits += 1
          window.__perf.renderMs += actualDuration
        }}
      >
        {scene ? React.createElement(scene) : null}
      </React.Profiler>
    )
  }
  window.__perf.show = (name) =>
    new Promise<void>((resolve) => {
      setScene(name)
      requestAnimationFrame(() => resolve())
    })
  const root = document.getElementById("root")
  if (!root) throw new Error("The fixture page has no #root")
  createRoot(root).render(<Fixture />)
}
