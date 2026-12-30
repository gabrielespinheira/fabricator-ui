"use client"

// Two versions of a file to review: `original` on one side, the open file on
// the other, still an editor. It takes CodeEditorContent's place, so find, the
// status bar and marks work as they do there.

import * as React from "react"

import { createLoader } from "@/registry/bases/__base__/lib/code-editor-store"
import type { CodeDiffView } from "@/registry/bases/__base__/lib/code-editor-types"
import { useCodeEditorOptions } from "@/registry/bases/__base__/ui/code-editor-context"
import {
  type CodeEditorContentProps,
  CodeEditorSurface,
  type CreateEngine,
} from "@/registry/bases/__base__/ui/code-editor-surface"

const diffLoader = createLoader(
  () => import("@/registry/bases/__base__/lib/code-editor-merge")
)

/** Split view needs room for two columns of code, as in File Diff. */
const SPLIT_MIN_WIDTH = 720

/** Whether an element is wide enough, or null until it's on the page. */
function useIsWide(ref: React.RefObject<HTMLElement | null>, width: number) {
  const [isWide, setIsWide] = React.useState<boolean | null>(null)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setIsWide(element.clientWidth >= width)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, width])
  return isWide
}

type CodeEditorDiffProps = Omit<
  CodeEditorContentProps,
  "placeholder" | "ref"
> & {
  /** Split shows old beside new where the diff is 720px wide or more. */
  view?: CodeDiffView
  /** Folds long runs that didn't change to one row each. */
  collapseUnchanged?: boolean
}

/**
 * The editor's `original` against the open file. Edits go to the file, so
 * `value` and `document` are the new side; `readOnly` makes it a review.
 */
function CodeEditorDiff({
  view = "split",
  collapseUnchanged = true,
  "aria-label": label = "Changes",
  ...props
}: CodeEditorDiffProps) {
  const contentRef = React.useRef<HTMLDivElement>(null)
  const loaded = diffLoader.useModule()
  const { original = "" } = useCodeEditorOptions()
  const isWide = useIsWide(contentRef, SPLIT_MIN_WIDTH)
  const shown = view === "split" && isWide === false ? "unified" : view

  const latest = React.useRef(original)
  React.useLayoutEffect(() => {
    latest.current = original
  })
  const isMeasured = isWide !== null
  const createEngine = React.useMemo<CreateEngine | null>(
    () =>
      loaded && isMeasured
        ? (_engine, setup) =>
            loaded.createCodeDiffEngine({
              ...setup,
              original: latest.current,
              view: shown,
              isFolded: collapseUnchanged,
            })
        : null,
    [loaded, isMeasured, shown, collapseUnchanged]
  )
  return (
    <CodeEditorSurface
      ref={contentRef}
      data-view={shown}
      aria-label={label}
      createEngine={createEngine}
      hasPreview={false}
      {...props}
    />
  )
}

export { CodeEditorDiff }
export type { CodeEditorDiffProps }
