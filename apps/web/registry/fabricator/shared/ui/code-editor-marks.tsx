"use client"

// What an app puts on the code: colour on lines, a component between two of
// them, and the buttons that settle a merge conflict. Each is a child of
// CodeEditorContent or CodeEditorDiff; its place is given once and then
// follows the text.

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { createPortal } from "react-dom"

import type { CodeWidgetHandle } from "@/registry/bases/__base__/lib/code-editor-decorations"
import type { CodeEditorEngine } from "@/registry/bases/__base__/lib/code-editor-engine"
import type { CodeConflict } from "@/registry/bases/__base__/lib/code-editor-model"
import type {
  CodeRange,
  CodeTone,
  CodeWidgetPlace,
} from "@/registry/bases/__base__/lib/code-editor-types"
import { Button } from "@/registry/bases/__base__/ui/button"
import { useCodeEditor } from "@/registry/bases/__base__/ui/code-editor-context"

type CodeEditorMarkProps = CodeRange & {
  /** Default: `info`. */
  tone?: CodeTone
  /** Shown beside the scrollbar as well. Default: true. */
  isInOverview?: boolean
  /** Over the tone's look, for a mark of your own. */
  className?: string
}

/**
 * Colours lines (`lines={[80, 84]}`), or words (`from` and `to`, by line and
 * column). Another place moves it; edits to the text take it along.
 */
function CodeEditorMark({
  tone = "info",
  isInOverview = true,
  className,
  ...range
}: CodeEditorMarkProps) {
  const { engine } = useCodeEditor()
  const place = JSON.stringify(range)
  React.useLayoutEffect(
    () =>
      engine?.addMark(JSON.parse(place) as CodeRange, {
        tone,
        isInOverview,
        className,
      }),
    [engine, place, tone, isInOverview, className]
  )
  return null
}

const widgetVariants = cva("cn-code-editor-widget", {
  variants: {
    isBetweenLines: {
      true: "cn-code-editor-widget-block sticky left-(--code-editor-gutter)",
      false: "cn-code-editor-widget-end inline-flex align-baseline",
    },
  },
})

type CodeEditorWidgetProps = React.ComponentProps<"div"> & {
  /** The line it goes with, from 1. It stays with that line as the text changes. */
  line: number
  /** Default: `below`. `end` is after the line's last character. */
  place?: CodeWidgetPlace
}

/**
 * A component between two lines: a comment, an explanation, a button. The
 * code makes room for whatever height it has.
 */
function CodeEditorWidget({
  line,
  place = "below",
  className,
  ...props
}: CodeEditorWidgetProps) {
  const { engine } = useCodeEditor()
  const [element, setElement] = React.useState<HTMLElement | null>(null)
  const handle = React.useRef<CodeWidgetHandle | null>(null)
  const latest = React.useRef(line)

  // One element for as long as the engine is there; React fills it before the
  // engine is given it, so its height is known from the first frame.
  React.useLayoutEffect(() => {
    if (!engine) return
    const { ownerDocument } = engine.view.dom
    setElement(ownerDocument.createElement(place === "end" ? "span" : "div"))
    return () => setElement(null)
  }, [engine, place])

  React.useLayoutEffect(() => {
    if (!engine || !element) return
    const added = engine.addWidget(latest.current, place, element)
    handle.current = added
    return () => {
      handle.current = null
      added.remove()
    }
  }, [engine, element, place])

  React.useLayoutEffect(() => {
    latest.current = line
    handle.current?.move(line)
  }, [line])

  return element
    ? createPortal(
        <div
          data-slot="code-editor-widget"
          data-place={place}
          className={cn(
            widgetVariants({ isBetweenLines: place !== "end" }),
            className
          )}
          {...props}
        />,
        element
      )
    : null
}

// MARK: Buttons in the code

/**
 * Back to the code after a button in it, which goes away with its press. A
 * finger's press gives the code no focus it didn't have: that would open the
 * on-screen keyboard over what is being reviewed.
 */
function focusAfterPress(
  engine: CodeEditorEngine,
  { detail }: Pick<React.MouseEvent, "detail">
) {
  const isFromKeyboard = detail === 0
  if (
    isFromKeyboard ||
    engine.view.hasFocus ||
    !window.matchMedia("(pointer: coarse)").matches
  ) {
    engine.focus()
  }
}

/** For what holds such buttons: a press takes no focus from the code. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault()

// MARK: Conflicts

type CodeEditorConflictsProps = {
  /** What each side is called. Default: what Git wrote on the markers. */
  current?: string
  incoming?: string
  /** How many are left, when that changes. */
  onCountChange?: (count: number) => void
}

/**
 * Colours merge conflicts and puts "Use main", "Use feature" and "Keep both"
 * over each one. Taking a side is one undo step.
 */
function CodeEditorConflicts({
  current,
  incoming,
  onCountChange,
}: CodeEditorConflictsProps) {
  const { engine, isReadOnly, isDisabled } = useCodeEditor()
  const [conflicts, setConflicts] = React.useState<
    readonly CodeConflict[] | null
  >(null)
  React.useLayoutEffect(() => {
    if (!engine) return
    const stop = engine.showConflicts(setConflicts)
    return () => {
      stop()
      setConflicts(null)
    }
  }, [engine])

  const latest = React.useRef(onCountChange)
  React.useLayoutEffect(() => {
    latest.current = onCountChange
  })
  const count = conflicts?.length
  React.useEffect(() => {
    if (count !== undefined) latest.current?.(count)
  }, [count])

  if (!engine || !conflicts || isReadOnly || isDisabled) return null
  return conflicts.map((conflict, index) => {
    const { from } = conflict
    const settle =
      (choice: "current" | "incoming" | "both") =>
      (event: React.MouseEvent) => {
        engine.settleConflict(from, choice)
        focusAfterPress(engine, event)
      }
    return (
      <CodeEditorWidget
        // By order: settling one moves the next ones' buttons up.
        key={index}
        line={from}
        place="above"
        role="group"
        aria-label={`Conflict ${index + 1} of ${count}`}
        data-slot="code-editor-conflict"
        className="cn-code-editor-conflict flex flex-wrap items-center"
        onMouseDown={keepFocus}
      >
        <SideButton
          tone="success"
          name={current ?? conflict.current.label ?? "current"}
          onClick={settle("current")}
        />
        <SideButton
          tone="info"
          name={incoming ?? conflict.incoming.label ?? "incoming"}
          onClick={settle("incoming")}
        />
        <Button size="xs" variant="secondary" onClick={settle("both")}>
          Keep both
        </Button>
      </CodeEditorWidget>
    )
  })
}

/** Takes one side, with the colour its lines have. */
function SideButton({
  tone,
  name,
  onClick,
}: {
  tone: CodeTone
  name: string
  onClick: (event: React.MouseEvent) => void
}) {
  return (
    <Button
      size="xs"
      variant="secondary"
      title={`Use ${name}`}
      className="max-w-full min-w-0"
      onClick={onClick}
    >
      <span
        aria-hidden
        data-tone={tone}
        className="cn-code-editor-conflict-side shrink-0"
      />
      {/* `truncate` would cut the letters that hang below the line too. */}
      <span className="min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap">
        Use {name}
      </span>
    </Button>
  )
}

export {
  CodeEditorConflicts,
  CodeEditorMark,
  CodeEditorWidget,
  focusAfterPress,
  keepFocus,
}
export type {
  CodeEditorConflictsProps,
  CodeEditorMarkProps,
  CodeEditorWidgetProps,
}
