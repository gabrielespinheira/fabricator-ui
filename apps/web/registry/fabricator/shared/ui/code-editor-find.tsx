"use client"

// The bar ⌘F opens over the code: find, replace, and the line to go to. The
// engine finds; this shows what it found.

import * as React from "react"
import { cn } from "cn"

import type { CodeEditorEngine } from "@/registry/bases/__base__/lib/code-editor-engine"
import { parseLineQuery } from "@/registry/bases/__base__/lib/code-editor-model"
import type {
  CodeSearch,
  CodeSearchResult,
} from "@/registry/bases/__base__/lib/code-editor-search"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  useCodeEditor,
  useCodeEditorAnswer,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { Toggle } from "@/registry/bases/__base__/ui/toggle"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type FindMode = "find" | "replace" | "line"

/** Another ask for a mode that's open focuses it again. */
type FindRequest = { mode: FindMode; turn: number }

/**
 * Find and replace (⌘F and ⌥⌘F, Ctrl+H on Windows) and Go to line (⌃G,
 * Ctrl+G). Without it the keys stay the browser's.
 */
function CodeEditorFind({ className, ...props }: React.ComponentProps<"div">) {
  const [request, setRequest] = React.useState<FindRequest | null>(null)
  const { engine, isReadOnly } = useCodeEditor()
  const open = (mode: FindMode) => {
    setRequest((last) => ({ mode, turn: (last?.turn ?? 0) + 1 }))
    return true
  }
  useCodeEditorAnswer({
    openFind: (mode) => open(isReadOnly ? "find" : mode),
    goToLine: () => open("line"),
  })
  if (!engine || !request) return null
  const close = () => {
    setRequest(null)
    engine.search.clear()
    // The match stays selected, ready to type over.
    engine.focus()
  }
  const bar = {
    engine,
    turn: request.turn,
    onClose: close,
    className: cn(
      "cn-code-editor-find absolute z-20 flex items-start",
      className
    ),
    ...props,
  }
  return request.mode === "line" ? (
    <GoToLineBar {...bar} />
  ) : (
    <FindBar
      {...bar}
      isReplacing={request.mode === "replace" && !isReadOnly}
      onReplacingChange={(isReplacing) =>
        setRequest({ ...request, mode: isReplacing ? "replace" : "find" })
      }
    />
  )
}

type BarProps = Omit<React.ComponentProps<"div">, "children"> & {
  engine: CodeEditorEngine
  turn: number
  onClose: () => void
}

/** Focuses the field and takes what's in it, each time the bar is asked for. */
function useAskedFocus(
  ref: React.RefObject<HTMLInputElement | null>,
  turn: number
) {
  React.useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [ref, turn])
}

/** Gives the code as much room over its first line as the bar around this field covers. */
function useCover(
  engine: CodeEditorEngine,
  ref: React.RefObject<HTMLInputElement | null>
) {
  React.useLayoutEffect(() => {
    const bar = ref.current?.closest<HTMLElement>("[role=search]")
    if (!bar) return
    const { search } = engine
    const measure = () => search.cover(bar.offsetTop + bar.offsetHeight)
    // It grows a row with the fields to replace.
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    return () => {
      observer.disconnect()
      search.cover(0)
    }
  }, [engine, ref])
}

// MARK: Find and replace

/** How long the text rests before its matches are counted again. */
const COUNT_PAUSE = 120

/** What was found, counted again when the search, the text or the caret changes. */
function useSearchResult(engine: CodeEditorEngine, search: CodeSearch) {
  const [result, setResult] = React.useState<CodeSearchResult | null>(null)
  const { caret } = useCodeEditor()
  React.useEffect(() => {
    setResult(engine.search.getResult())
  }, [engine, search, caret])
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = engine.subscribe(() => {
      clearTimeout(timer)
      timer = setTimeout(
        () => setResult(engine.search.getResult()),
        COUNT_PAUSE
      )
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [engine])
  return result
}

function getResultLabel(search: CodeSearch, result: CodeSearchResult | null) {
  if (!search.text || !result) return ""
  if (result.isInvalid) return "Invalid pattern"
  if (result.count === 0) return "No results"
  const count = `${result.count}${result.isCapped ? "+" : ""}`
  if (result.index !== null) return `${result.index + 1} of ${count}`
  return result.count === 1 ? "1 result" : `${count} results`
}

const isMac = () => /Mac|iP(?:hone|ad|od)/.test(navigator.platform)

function FindBar({
  engine,
  turn,
  onClose,
  isReplacing,
  onReplacingChange,
  ...props
}: BarProps & {
  isReplacing: boolean
  onReplacingChange: (isReplacing: boolean) => void
}) {
  const { isReadOnly } = useCodeEditor()
  const [search, setSearch] = React.useState<CodeSearch>(() => ({
    text: engine.search.getSeed(),
    replacement: "",
    matchCase: false,
    wholeWord: false,
    isRegex: false,
  }))
  const [isInSelection, setInSelection] = React.useState(false)
  const queryRef = React.useRef<HTMLInputElement>(null)
  // Where the search starts from: the caret when the bar opened, then the
  // match stepped to.
  const originRef = React.useRef(0)
  useAskedFocus(queryRef, turn)
  useCover(engine, queryRef)

  const change = (changes: Partial<CodeSearch>) => {
    const next = { ...search, ...changes }
    setSearch(next)
    engine.search.set(next, originRef.current)
  }

  // Asked for with other words selected, it looks for those.
  const searchRef = React.useRef(search)
  React.useEffect(() => {
    searchRef.current = search
  })
  React.useEffect(() => {
    originRef.current = engine.getSelectionStart()
    const text = engine.search.getSeed()
    const next = { ...searchRef.current, text }
    setSearch(next)
    engine.search.set(next)
  }, [engine, turn])

  const result = useSearchResult(engine, search)
  const hasMatches = (result?.count ?? 0) > 0

  const step = (run: () => void) => {
    run()
    originRef.current = engine.getSelectionStart()
  }

  const options = [
    {
      key: "matchCase",
      code: "KeyC",
      label: "Match case",
      icon: (
        <IconPlaceholder
          lucide="CaseSensitiveIcon"
          tabler="IconLetterCase"
          hugeicons="TextFontIcon"
          phosphor="TextAaIcon"
          remixicon="RiFontSize"
        />
      ),
    },
    {
      key: "wholeWord",
      code: "KeyW",
      label: "Match whole word",
      icon: (
        <IconPlaceholder
          lucide="WholeWordIcon"
          tabler="IconSquareLetterW"
          hugeicons="TextUnderlineIcon"
          phosphor="TextUnderlineIcon"
          remixicon="RiCharacterRecognitionLine"
        />
      ),
    },
    {
      key: "isRegex",
      code: "KeyR",
      label: "Use regular expression",
      icon: (
        <IconPlaceholder
          lucide="RegexIcon"
          tabler="IconRegex"
          hugeicons="RegexIcon"
          phosphor="AsteriskIcon"
          remixicon="RiAsterisk"
        />
      ),
    },
  ] as const

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isImeComposing(event.nativeEvent)) return
    const { key, code, altKey, shiftKey } = event
    const isModified = event.metaKey || event.ctrlKey
    const isOption = altKey && (isMac() ? event.metaKey : !event.ctrlKey)
    const option = isOption
      ? options.find((other) => other.code === code)
      : undefined
    if (option) {
      change({ [option.key]: !search[option.key] })
    } else if (key === "Escape") {
      onClose()
    } else if (key === "F3" || (isModified && key.toLowerCase() === "g")) {
      step(shiftKey ? engine.search.previous : engine.search.next)
    } else if (isModified && !altKey && key === "f") {
      queryRef.current?.select()
    } else if (
      !isReadOnly &&
      ((isMac() && event.metaKey && altKey && code === "KeyF") ||
        (!isMac() && event.ctrlKey && key === "h"))
    ) {
      onReplacingChange(true)
    } else {
      return
    }
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      role="search"
      aria-label={isReplacing ? "Find and replace in code" : "Find in code"}
      data-slot="code-editor-find"
      onKeyDown={onKeyDown}
      {...props}
    >
      {isReadOnly ? null : (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Replace"
          aria-expanded={isReplacing}
          onClick={() => onReplacingChange(!isReplacing)}
        >
          <IconPlaceholder
            lucide="ChevronRightIcon"
            tabler="IconChevronRight"
            hugeicons="ArrowRight01Icon"
            phosphor="CaretRightIcon"
            remixicon="RiArrowRightSLine"
            className={cn(
              "cn-code-editor-find-chevron",
              isReplacing && "rotate-90"
            )}
          />
        </Button>
      )}
      <div className="cn-code-editor-find-rows flex min-w-0 flex-1 flex-col">
        <div className="cn-code-editor-find-row flex flex-wrap items-center">
          <div className="cn-code-editor-find-field flex min-w-0 flex-1 basis-40 items-center">
            <input
              ref={queryRef}
              type="text"
              aria-label="Find"
              aria-invalid={result?.isInvalid || undefined}
              placeholder="Find"
              value={search.text}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="cn-code-editor-find-input min-w-0 flex-1 outline-none"
              onChange={(event) => change({ text: event.currentTarget.value })}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || isImeComposing(event.nativeEvent))
                  return
                event.preventDefault()
                if (event.altKey) {
                  engine.search.selectAll()
                  engine.focus()
                } else {
                  step(
                    event.shiftKey ? engine.search.previous : engine.search.next
                  )
                }
              }}
            />
            {options.map((option) => (
              <Toggle
                key={option.key}
                size="sm"
                aria-label={option.label}
                title={option.label}
                pressed={search[option.key] ?? false}
                onPressedChange={(isPressed) =>
                  change({ [option.key]: isPressed })
                }
                className="cn-code-editor-find-option"
              >
                {option.icon}
              </Toggle>
            ))}
          </div>
          <div className="ms-auto flex shrink-0 items-center">
            <span
              role="status"
              className="cn-code-editor-find-count cn-code-editor-find-result shrink-0 tabular-nums"
            >
              {getResultLabel(search, result)}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous match"
              disabled={!hasMatches}
              onClick={() => step(engine.search.previous)}
            >
              <IconPlaceholder
                lucide="ArrowUpIcon"
                tabler="IconArrowUp"
                hugeicons="ArrowUp02Icon"
                phosphor="ArrowUpIcon"
                remixicon="RiArrowUpLine"
              />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next match"
              disabled={!hasMatches}
              onClick={() => step(engine.search.next)}
            >
              <IconPlaceholder
                lucide="ArrowDownIcon"
                tabler="IconArrowDown"
                hugeicons="ArrowDown02Icon"
                phosphor="ArrowDownIcon"
                remixicon="RiArrowDownLine"
              />
            </Button>
            <Toggle
              size="sm"
              aria-label="Find in selection"
              title="Find in selection"
              pressed={isInSelection}
              onPressedChange={(isPressed) => {
                setInSelection(isPressed)
                engine.search.setInSelection(isPressed)
                setSearch({ ...search })
              }}
              className="cn-code-editor-find-toggle"
            >
              <IconPlaceholder
                lucide="ScanTextIcon"
                tabler="IconListSearch"
                hugeicons="TextSelectionIcon"
                phosphor="SelectionIcon"
                remixicon="RiMenuSearchLine"
              />
            </Toggle>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close find"
              onClick={onClose}
            >
              <IconPlaceholder
                lucide="XIcon"
                tabler="IconX"
                hugeicons="Cancel01Icon"
                phosphor="XIcon"
                remixicon="RiCloseLine"
              />
            </Button>
          </div>
        </div>
        {isReplacing ? (
          <div className="cn-code-editor-find-row flex flex-wrap items-center">
            <div className="cn-code-editor-find-field flex min-w-0 flex-1 basis-40 items-center">
              <input
                type="text"
                aria-label="Replace with"
                placeholder="Replace"
                value={search.replacement}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                className="cn-code-editor-find-input min-w-0 flex-1 outline-none"
                onChange={(event) => {
                  const next = {
                    ...search,
                    replacement: event.currentTarget.value,
                  }
                  setSearch(next)
                  engine.search.set(next)
                }}
                onKeyDown={(event) => {
                  if (
                    event.key !== "Enter" ||
                    isImeComposing(event.nativeEvent)
                  )
                    return
                  event.preventDefault()
                  if (event.metaKey || (event.ctrlKey && event.altKey)) {
                    engine.search.replaceAll()
                  } else {
                    step(engine.search.replace)
                  }
                }}
              />
            </div>
            <div className="ms-auto flex shrink-0 items-center">
              <Button
                variant="ghost"
                size="sm"
                disabled={!hasMatches}
                onClick={() => step(engine.search.replace)}
              >
                Replace
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!hasMatches}
                onClick={() => engine.search.replaceAll()}
              >
                Replace all
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

// MARK: Go to line

function GoToLineBar({ engine, turn, onClose, ...props }: BarProps) {
  const { lineCount, caret } = useCodeEditor()
  const [query, setQuery] = React.useState("")
  const [before] = React.useState(() => engine.getViewState())
  const fieldRef = React.useRef<HTMLInputElement>(null)
  useAskedFocus(fieldRef, turn)
  useCover(engine, fieldRef)
  const target = parseLineQuery(query, lineCount)

  return (
    <div
      role="search"
      aria-label="Go to line"
      data-slot="code-editor-go-to-line"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || isImeComposing(event.nativeEvent)) return
        event.preventDefault()
        event.stopPropagation()
        // Looking at a line isn't going there.
        engine.setViewState(before)
        onClose()
      }}
      {...props}
    >
      <div className="cn-code-editor-find-field flex min-w-0 flex-1 items-center">
        <input
          ref={fieldRef}
          type="text"
          inputMode="numeric"
          aria-label="Line, or line and column"
          placeholder={`Line 1 to ${lineCount}, now ${caret.line}`}
          value={query}
          autoComplete="off"
          className="cn-code-editor-find-input min-w-0 flex-1 outline-none"
          onChange={(event) => {
            const { value } = event.currentTarget
            setQuery(value)
            const next = parseLineQuery(value, lineCount)
            if (next)
              engine.reveal(next, {
                select: false,
                align: "center",
                flash: true,
              })
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || isImeComposing(event.nativeEvent))
              return
            event.preventDefault()
            if (target) engine.reveal(target, { align: "center" })
            onClose()
          }}
        />
      </div>
      <span
        role="status"
        className="cn-code-editor-find-count shrink-0 self-center tabular-nums"
      >
        {query === "" ? "" : target ? `Line ${target.line}` : "Not a line"}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close go to line"
        onClick={onClose}
      >
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      </Button>
    </div>
  )
}

export { CodeEditorFind }
