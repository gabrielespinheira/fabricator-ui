"use client"

// Editing a file with an agent: its version of the file to go through, what it
// would type next, and a question about what's selected. Each is a child of
// CodeEditorContent or CodeEditorDiff, and none of them knows which model or
// server is behind it: the app gives the text and hears the answers.

import * as React from "react"
import { createPortal } from "react-dom"

import type { CodeEditorEngine } from "@/registry/bases/__base__/lib/code-editor-engine"
import type {
  CodeProposalHandle,
  CodeProposalPart,
} from "@/registry/bases/__base__/lib/code-editor-proposals"
import { createLoader } from "@/registry/bases/__base__/lib/code-editor-store"
import type {
  CodeProposalChoice,
  CodeProposalResult,
  CodeQuestion,
  SuggestCode,
} from "@/registry/bases/__base__/lib/code-editor-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  useCodeEditor,
  useCodeEditorAnswer,
} from "@/registry/bases/__base__/ui/code-editor-context"
import {
  CodeEditorWidget,
  focusAfterPress,
  keepFocus,
} from "@/registry/bases/__base__/ui/code-editor-marks"
import { Kbd, KbdGroup } from "@/registry/bases/__base__/ui/kbd"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { getSyntaxTokenClassName } from "@/registry/bases/__base__/ui/syntax-highlight-tokens"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

function useLatest<Value>(value: Value) {
  const latest = React.useRef(value)
  React.useLayoutEffect(() => {
    latest.current = value
  })
  return latest
}

// MARK: Proposal

const proposalLoader = createLoader(
  () => import("@/registry/bases/__base__/lib/code-editor-proposals")
)

type CodeEditorProposalProps = {
  /** The whole file as it would be. It can grow while it's being written. */
  text: string
  /** Who proposes it: "Claude". */
  author?: string
  /** It's still being written: the buttons wait, and lines not reached yet stay. */
  isStreaming?: boolean
  /** Every part has been kept or undone. */
  onSettle?: (result: CodeProposalResult) => void
}

/**
 * Another version of the open file, drawn inside it. Each part has Keep and
 * Undo; none of it is in the text until it's kept, as one undo step.
 */
function CodeEditorProposal({
  text,
  author,
  isStreaming = false,
  onSettle,
}: CodeEditorProposalProps) {
  const loaded = proposalLoader.useModule()
  const { engine, isReadOnly, isDisabled } = useCodeEditor()
  const [handle, setHandle] = React.useState<CodeProposalHandle | null>(null)
  const [parts, setParts] = React.useState<readonly CodeProposalPart[]>([])
  const latest = useLatest(onSettle)

  React.useLayoutEffect(() => {
    if (!engine || !loaded) return
    const added = loaded.showProposal(engine, {
      getClass: getSyntaxTokenClassName,
      onChange: setParts,
      onSettle: (result) => latest.current?.(result),
    })
    setHandle(added)
    return () => {
      added.remove()
      setHandle(null)
      setParts([])
    }
  }, [engine, loaded, latest])

  React.useLayoutEffect(() => {
    handle?.setText(text, isStreaming)
  }, [handle, text, isStreaming])

  if (!engine || !handle || (parts.length === 0 && !isStreaming)) return null
  const canSettle = !isStreaming && !isReadOnly && !isDisabled
  const settle =
    (choice: CodeProposalChoice, id?: number) => (event: React.MouseEvent) => {
      handle.settle(choice, id === undefined ? undefined : [id])
      focusAfterPress(engine, event)
    }
  const [undoLabel, keepLabel] =
    parts.length > 1 ? ["Undo all", "Keep all"] : ["Undo", "Keep"]
  return (
    <>
      {canSettle
        ? parts.map(({ id, line }, index) => (
            <CodeEditorWidget
              key={id}
              line={line}
              place="above"
              role="group"
              aria-label={`Change ${index + 1} of ${parts.length}`}
              data-slot="code-editor-proposal-part"
              className="cn-code-editor-conflict flex flex-wrap items-center"
              onMouseDown={keepFocus}
            >
              <Button
                size="xs"
                variant="secondary"
                onClick={settle("keep", id)}
              >
                Keep
              </Button>
              <Button
                size="xs"
                variant="secondary"
                onClick={settle("undo", id)}
              >
                Undo
              </Button>
            </CodeEditorWidget>
          ))
        : null}
      <div className="cn-code-editor-proposal-place pointer-events-none absolute z-20 flex justify-center">
        <div
          role="group"
          aria-label="Proposed changes"
          data-slot="code-editor-proposal"
          className="cn-code-editor-proposal pointer-events-auto flex items-center"
          onMouseDown={keepFocus}
        >
          <span
            role="status"
            data-writing={isStreaming || undefined}
            className="cn-code-editor-proposal-label flex min-w-0 items-center"
          >
            {isStreaming ? <Spinner /> : null}
            <span className="truncate">
              {isStreaming
                ? `${author ?? "An agent"} is writing`
                : parts.length === 1
                  ? "1 change"
                  : `${parts.length} changes`}
              {author && !isStreaming ? (
                <span className="cn-code-editor-proposal-author">
                  {" "}
                  from {author}
                </span>
              ) : null}
            </span>
          </span>
          {parts.length > 1 ? (
            <span className="cn-code-editor-proposal-steps shrink-0 items-center">
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Previous change"
                onClick={() => handle.step(-1)}
              >
                <ArrowIcon direction="up" />
              </Button>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Next change"
                onClick={() => handle.step(1)}
              >
                <ArrowIcon direction="down" />
              </Button>
            </span>
          ) : null}
          {canSettle ? (
            <span className="cn-code-editor-proposal-actions flex shrink-0 items-center">
              <Button size="xs" variant="ghost" onClick={settle("undo")}>
                {undoLabel}
              </Button>
              <Button size="xs" onClick={settle("keep")}>
                {keepLabel}
              </Button>
            </span>
          ) : null}
        </div>
      </div>
    </>
  )
}

function ArrowIcon({ direction }: { direction: "up" | "down" }) {
  return direction === "up" ? (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUp01Icon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
    />
  ) : (
    <IconPlaceholder
      lucide="ArrowDownIcon"
      tabler="IconArrowDown"
      hugeicons="ArrowDown01Icon"
      phosphor="ArrowDownIcon"
      remixicon="RiArrowDownLine"
    />
  )
}

// MARK: Suggestions

const suggestionLoader = createLoader(
  () => import("@/registry/bases/__base__/lib/code-editor-suggestions")
)

type CodeEditorSuggestionsProps = {
  /** What would be typed at the caret next, or nothing. Asked for as typing rests. */
  suggest: SuggestCode
  /** Milliseconds typing rests before it's asked for. Default: 300. */
  delay?: number
}

/**
 * Grey text at the caret, from any model: Tab takes it, Escape turns it down,
 * and typing what it says goes through it. ⌥\ asks right away.
 */
function CodeEditorSuggestions({ suggest, delay }: CodeEditorSuggestionsProps) {
  const loaded = suggestionLoader.useModule()
  const { engine } = useCodeEditor()
  const latest = useLatest(suggest)
  React.useEffect(() => {
    if (!engine || !loaded) return
    return loaded.showSuggestions(engine, () => latest.current, delay)
  }, [engine, loaded, delay, latest])
  return null
}

// MARK: Ask

type CodeEditorAskProps = {
  onAsk: (question: CodeQuestion) => void
  /** What the button says. Default: "Ask". */
  label?: string
}

/**
 * A button under what's selected, and ⌘L (Ctrl+L): the code, the file and its
 * lines go to `onAsk`, for a chat to take as a reference.
 */
function CodeEditorAsk({ onAsk, label = "Ask" }: CodeEditorAskProps) {
  const { engine, filename, languageLabel } = useCodeEditor()
  const ask = () => {
    if (!engine) return false
    onAsk({ ...engine.readSelection(), filename, language: languageLabel })
    return true
  }
  useCodeEditorAnswer({ ask })
  return engine ? <AskButton engine={engine} label={label} onAsk={ask} /> : null
}

function AskButton({
  engine,
  label,
  onAsk,
}: {
  engine: CodeEditorEngine
  label: string
  onAsk: () => void
}) {
  const [element, setElement] = React.useState<HTMLElement | null>(null)
  React.useLayoutEffect(() => {
    const next = engine.view.dom.ownerDocument.createElement("div")
    next.dataset.slot = "code-editor-ask"
    setElement(next)
    return engine.addToSelection(next)
  }, [engine])
  const keys = engine.getKeys("ask")
  return element
    ? createPortal(
        <Button
          size="sm"
          variant="outline"
          className="cn-code-editor-ask"
          // The selection stays, and with it what is asked about.
          onPointerDown={(event) => event.preventDefault()}
          onClick={onAsk}
        >
          {label}
          {keys ? (
            <KbdGroup className="cn-code-editor-ask-keys">
              <Kbd>{keys.join("")}</Kbd>
            </KbdGroup>
          ) : null}
        </Button>,
        element
      )
    : null
}

export { CodeEditorAsk, CodeEditorProposal, CodeEditorSuggestions }
export type {
  CodeEditorAskProps,
  CodeEditorProposalProps,
  CodeEditorSuggestionsProps,
}
