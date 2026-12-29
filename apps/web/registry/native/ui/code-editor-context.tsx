// What the parts of a Code Editor share on React Native, and how one that the
// page draws hands it what it was given.

import * as React from "react"

import type { CodeDocument } from "@/registry/fabricator/shared/lib/code-document"
import type { ResolvedCodeEditorSettings } from "@/registry/fabricator/shared/lib/code-editor-model"
import {
  createCodeEditorContext,
  createLoader,
} from "@/registry/fabricator/shared/lib/code-editor-store"
import type { CodeDiagnostic } from "@/registry/fabricator/shared/lib/code-editor-types"
import type {
  CodePagePart,
  CodePagePartName,
} from "@/registry/native/lib/code-editor-messages"
import type { CodeEditorRemote } from "@/registry/native/lib/code-editor-page"

const {
  CodeEditorContext,
  useCodeEditor,
  useCodeEditorAnswer,
  useCodeEditorStore,
} = createCodeEditorContext<CodeEditorRemote>()

type CodePageFile = typeof import("@fabricator-ui/code-editor-native")

/** The page: two megabytes, with every language in it. */
const engineLoader = createLoader(
  () => import("@fabricator-ui/code-editor-native")
)

// MARK: What the root was given

type CodeEditorOptions = {
  pageFile: CodePageFile | null
  document: CodeDocument | null
  /** What the document will hold, until there is one. */
  text: string
  filename: string | undefined
  language: string | null
  original: string | undefined
  settings: ResolvedCodeEditorSettings
  diagnostics: readonly CodeDiagnostic[] | undefined
  isReadOnly: boolean
  isDisabled: boolean
  canSave: boolean
  /** The editor's own fill, for what the page draws over the code. */
  surface: string | undefined
  /** How tall a bar of ours over the keyboard is, or null without one. */
  barHeight: number | null
  setBarHeight: (height: number | null) => void
}

const CodeEditorOptionsContext = React.createContext<CodeEditorOptions | null>(
  null
)

function useCodeEditorOptions() {
  const options = React.use(CodeEditorOptionsContext)
  if (!options) {
    throw new Error("CodeEditor parts must be used within <CodeEditor>.")
  }
  return options
}

// MARK: Parts on the page

/** Any function a part was given, by its name. */
type PartCall = (given: unknown) => unknown

type CodeEditorParts = {
  set: (
    part: CodePagePart,
    call: (name: string) => PartCall | undefined
  ) => void
  remove: (id: string) => void
}

const CodeEditorPartsContext = React.createContext<CodeEditorParts | null>(null)

/**
 * Puts a part of the website's on the page for as long as this is mounted: its
 * props go over as they are, and its functions are called back here.
 */
function usePagePart(name: CodePagePartName, props: Record<string, unknown>) {
  const parts = React.use(CodeEditorPartsContext)
  if (!parts) {
    throw new Error(
      "Find, conflicts, marks and proposals go inside <CodeEditorContent>."
    )
  }
  const id = React.useId()
  const latest = React.useRef(props)
  React.useLayoutEffect(() => {
    latest.current = props
  })
  const given = Object.entries(props).filter(([, value]) => value !== undefined)
  const calls = given.flatMap(([key, value]) =>
    typeof value === "function" ? [key] : []
  )
  // By value: props written in the render are new ones each time.
  const part = JSON.stringify({
    id,
    name,
    props: Object.fromEntries(given),
    calls,
  })
  React.useLayoutEffect(
    () =>
      parts.set(
        JSON.parse(part),
        (key) => latest.current[key] as PartCall | undefined
      ),
    [parts, part]
  )
  React.useLayoutEffect(() => () => parts.remove(id), [parts, id])
}

export {
  CodeEditorContext,
  CodeEditorOptionsContext,
  CodeEditorPartsContext,
  engineLoader,
  useCodeEditor,
  useCodeEditorAnswer,
  useCodeEditorOptions,
  useCodeEditorStore,
  usePagePart,
}
export type { CodeEditorOptions, CodeEditorParts, CodePageFile }
