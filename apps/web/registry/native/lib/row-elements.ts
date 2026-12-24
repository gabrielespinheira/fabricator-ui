// The rows of a filtered list, kept between keystrokes.

import * as React from "react"

type RenderRow = (item: unknown, index: number) => React.ReactNode

/**
 * `render`, giving an item it has drawn before the element it gave last time,
 * so a search that keeps a row doesn't render it again. A new `render` starts
 * over, and one that takes the index draws every time, since filtering moves
 * the rows.
 */
export function useRowElements(render: RenderRow): RenderRow {
  return React.useMemo(() => {
    if (render.length !== 1) return render
    const elements = new Map<unknown, React.ReactNode>()
    return (item, index) => {
      if (!elements.has(item)) elements.set(item, render(item, index))
      return elements.get(item)
    }
  }, [render])
}
