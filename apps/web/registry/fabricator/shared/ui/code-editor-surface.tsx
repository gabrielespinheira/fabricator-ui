"use client"

// The code itself: the engine, once it has loaded, over a first paint of the
// file's first lines. CodeEditorContent is this with one file in it and
// CodeEditorDiff is this with two.

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import type { CodeDocument } from "@/registry/bases/__base__/lib/code-document"
import type {
  CodeEditorEngine,
  CodeEditorEngineSetup,
} from "@/registry/bases/__base__/lib/code-editor-engine"
import {
  type CodeCaret,
  type CodeLineChange,
  getCodeEditorFont,
  getCodeLineChanges,
  getHang,
  getPreviewLines,
  PREVIEW_LINES,
  type ResolvedCodeEditorSettings,
  toEditedText,
} from "@/registry/bases/__base__/lib/code-editor-model"
import type { CodeEditorViewState } from "@/registry/bases/__base__/lib/code-editor-types"
import {
  type CodeEditorOptions,
  takeTurn,
  useCodeEditor,
  useCodeEditorOptions,
  useCodeEditorStore,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { getSyntaxTokenClassName } from "@/registry/bases/__base__/ui/syntax-highlight-tokens"

const completionsClassName = cva("cn-code-editor-completions")()
const completionClassName = cva("cn-code-editor-completion")()

const unchangedClassName = cva(
  "cn-code-editor-unchanged flex items-center text-start select-none"
)()

const overviewClassName = cva(
  "cn-code-editor-overview pointer-events-none absolute inset-y-0 end-0 z-10 h-full"
)()

type CodeEditorEngineModule = NonNullable<CodeEditorOptions["engineModule"]>
type LoadedLanguage = Awaited<
  ReturnType<CodeEditorEngineModule["loadLanguage"]>
>

const ENGINE_CLASSES = {
  token: getSyntaxTokenClassName,
  completions: completionsClassName,
  completion: completionClassName,
  unchanged: unchangedClassName,
  overview: overviewClassName,
}

type CodeEditorContentProps = React.ComponentProps<"div"> & {
  showLineNumbers?: boolean
  placeholder?: string
}

type CreateEngine = (
  loaded: CodeEditorEngineModule,
  setup: CodeEditorEngineSetup
) => CodeEditorEngine

const createPlainEngine: CreateEngine = (loaded, setup) =>
  loaded.createCodeEditorEngine(setup)

/** Whether an element is on screen, or within a screen of it. */
function isNearScreen(element: HTMLElement) {
  const { top, bottom, left, right, width, height } =
    element.getBoundingClientRect()
  const { innerWidth, innerHeight } = window
  return (
    // Nothing is drawn of what sits in a closed tab.
    (width > 0 || height > 0) &&
    bottom > -innerHeight &&
    top < 2 * innerHeight &&
    right > -innerWidth &&
    left < 2 * innerWidth
  )
}

/** Starts the engine once the code is about to be seen, and says when it isn't. */
function useStartNearScreen(
  ref: React.RefObject<HTMLElement | null>,
  { isStarted, start }: CodeEditorOptions,
  onWait: () => void
) {
  React.useLayoutEffect(() => {
    const element = ref.current
    if (isStarted || !element) return
    if (!("IntersectionObserver" in window) || isNearScreen(element)) {
      start()
      return
    }
    onWait()
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) start()
      },
      // A screen ahead, also inside what scrolls on the page where the browser
      // can tell. That margin is the page's too, so one of them is enough.
      "scrollMargin" in IntersectionObserver.prototype
        ? ({ scrollMargin: "100%" } as IntersectionObserverInit)
        : { rootMargin: "100%" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, isStarted, start, onWait])
}

/** The code and what goes over it: the file alone, or against another version. */
function CodeEditorSurface({
  className,
  children,
  showLineNumbers = true,
  placeholder,
  "aria-label": label = "Code",
  createEngine = createPlainEngine,
  hasPreview = true,
  ...props
}: CodeEditorContentProps & {
  /** Null while what makes it is on its way. Another one starts the engine again. */
  createEngine?: CreateEngine | null
  /** Draws the file's first lines until the engine is there. */
  hasPreview?: boolean
}) {
  const options = useCodeEditorOptions()
  const { set, host, store } = useCodeEditorStore()
  const { engine, indent } = useCodeEditor()
  const {
    engineModule: loaded,
    document,
    language,
    filename,
    highlighter,
  } = options
  const hintId = React.useId()
  const popupsRef = React.useRef<HTMLDivElement>(null)
  const hostRef = React.useRef<HTMLDivElement>(null)
  const sizerRef = React.useRef<HTMLDivElement>(null)
  const previewRef = React.useRef<HTMLDivElement>(null)
  const describedBy =
    options.isReadOnly || options.isDisabled ? undefined : hintId

  const engineOptions = {
    settings: options.settings,
    indent,
    hasGutter: showLineNumbers,
    isReadOnly: options.isReadOnly,
    isDisabled: options.isDisabled,
    label,
    describedBy,
    placeholder,
    original: options.original,
    extensions: options.extensions,
    classes: ENGINE_CLASSES,
  }
  const latest = React.useRef(engineOptions)
  React.useLayoutEffect(() => {
    latest.current = engineOptions
  })

  const name =
    language ??
    (loaded && filename ? loaded.findFileLanguage(filename, highlighter) : null)

  // The first lines are drawn while there's no engine. One that is there in the
  // same frame makes them for nothing, so they wait to be needed.
  const [isWaiting, setIsWaiting] = React.useState(!options.isEngineLoaded)
  const wait = React.useCallback(() => setIsWaiting(true), [])
  useStartNearScreen(hostRef, options, wait)

  // The preview's scroll and focus, for the engine to take over.
  const before = React.useRef({ top: 0, isFocused: false })
  // Where someone was in each file, for when they come back to its tab.
  const [viewStates] = React.useState(
    () => new WeakMap<CodeDocument, CodeEditorViewState>()
  )
  React.useLayoutEffect(() => {
    const parent = hostRef.current
    if (!loaded || !document || !parent || !createEngine) return
    let isOn = true
    let created: CodeEditorEngine | null = null
    let leave: (() => void) | null = null
    const create = (language: LoadedLanguage) => {
      // What the preview had goes over before React takes it away. Read before
      // anything is on the page, while its layout stands.
      const preview = previewRef.current
      if (preview) {
        const { activeElement } = preview.ownerDocument
        before.current = {
          top: preview.scrollTop,
          isFocused: activeElement === preview,
        }
      }
      created = createEngine(loaded, {
        document,
        parent,
        host,
        language,
        popups: popupsRef.current ?? undefined,
        events: {
          focus: (isFocused) => set({ isFocused }),
          caret: (caret) => {
            const last = store.get().caret
            const isSame = (Object.keys(caret) as (keyof CodeCaret)[]).every(
              (key) => caret[key] === last[key]
            )
            if (!isSame) set({ caret })
          },
        },
        ...latest.current,
      })
      const viewState = viewStates.get(document)
      if (viewState) created.setViewState(viewState)
      created.prepare()
      setIsWaiting(false)
      set({
        engine: created,
        languageLabel: language.label,
        caret: created.getCaret(),
      })
    }
    const queue = (language: LoadedLanguage) => {
      if (!isOn) return
      leave = takeTurn(() => create(language))
      if (!created) wait()
    }
    const language = loaded.loadLanguage(name, highlighter)
    if (language instanceof Promise) {
      wait()
      void language.then(queue)
    } else queue(language)
    return () => {
      isOn = false
      leave?.()
      if (!created) return
      viewStates.set(document, created.getViewState())
      before.current = { top: 0, isFocused: created.view.hasFocus }
      created.destroy()
      set({ engine: null, isFocused: false })
    }
    // The language is what the file opens with; the effect below changes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, document, createEngine, host, set, store, viewStates, wait])

  React.useLayoutEffect(() => {
    if (!engine || !loaded) return
    let isOn = true
    const apply = (language: LoadedLanguage) => {
      if (!isOn) return
      engine.configure({ language })
      set({ languageLabel: language.label })
    }
    const language = loaded.loadLanguage(name, highlighter)
    if (language instanceof Promise) void language.then(apply)
    else apply(language)
    return () => {
      isOn = false
    }
  }, [engine, loaded, name, highlighter, set])

  React.useLayoutEffect(() => {
    engine?.configure(latest.current)
  }, [
    engine,
    options,
    indent,
    showLineNumbers,
    label,
    describedBy,
    placeholder,
  ])

  const isReady = engine !== null && engine.document === document

  React.useLayoutEffect(() => {
    const sizer = sizerRef.current
    if (!engine || !sizer) return
    const { top, isFocused } = before.current
    before.current = { top: 0, isFocused: false }
    if (top > 0) engine.scrollTo(top)
    if (isFocused) engine.focus()
    let last = 0
    const measure = () =>
      engine.measureHeight((height) => {
        if (height === last) return
        last = height
        sizer.style.height = `${height}px`
      })
    measure()
    return engine.subscribe(measure)
  }, [engine])

  const lineCount = document ? document.lineCount : options.lineCount

  return (
    <div
      data-slot="code-editor-content"
      className={cn(
        "cn-code-editor-content relative flex min-h-0 flex-1",
        className
      )}
      {...props}
    >
      {/* Code reads left to right in every app. */}
      <div
        dir="ltr"
        className="cn-code-editor-frame relative min-w-0 flex-1 overflow-hidden"
      >
        {/* As tall as the code, so an editor with no height of its own fits it. */}
        <div
          ref={sizerRef}
          aria-hidden
          className="cn-code-editor-sizer"
          style={getCodeEditorFont(options.settings)}
        >
          {isReady ? null : <div style={{ height: `${lineCount}lh` }} />}
        </div>
        <div
          ref={hostRef}
          className="cn-code-editor-host absolute start-0 top-0"
        />
        {isWaiting && !isReady && hasPreview ? (
          <CodeEditorPreview
            ref={previewRef}
            text={document ? getHead(document) : options.text}
            count={lineCount}
            original={options.original}
            settings={options.settings}
            showLineNumbers={showLineNumbers}
            label={label}
            onFocus={options.start}
          />
        ) : null}
      </div>
      {/* Out of the code, which is drawn scaled on touch. */}
      <div ref={popupsRef} className="cn-code-editor-popups absolute size-0" />
      {describedBy ? (
        <span id={hintId} className="sr-only">
          Tab indents. Press Escape, then Tab, to leave the editor.
        </span>
      ) : null}
      {children}
    </div>
  )
}

/** The start of a document, as much of it as the first paint draws. */
function getHead({ engine }: CodeDocument) {
  const { doc } = engine.state
  return doc.sliceString(0, doc.line(Math.min(PREVIEW_LINES + 1, doc.lines)).to)
}

/** Wrapped rows under their line's own indent, as the engine draws them. */
function getHangStyle(
  text: string,
  tabSize: number,
  hasGutter: boolean
): React.CSSProperties | undefined {
  const columns = getHang(text, tabSize)
  if (columns === 0) return undefined
  const room = hasGutter ? "0px" : "var(--density-16)"
  return {
    paddingInlineStart: `calc(${columns}ch + ${room})`,
    textIndent: `-${columns}ch`,
  }
}

/** What the gutter says beside a line, from 0, with the caret on the first. */
function getPreviewNumber(
  index: number,
  style: ResolvedCodeEditorSettings["lineNumbers"]
) {
  if (style === "on" || index === 0) return `${index + 1}`
  if (style === "relative") return `${index}`
  return (index + 1) % 10 === 0 ? `${index + 1}` : ""
}

/**
 * The file's first lines where the engine will draw them: what the server
 * sends, and what shows for the moment the engine takes to load. They get
 * their colours from it, so a page doesn't load a second highlighter.
 */
function CodeEditorPreview({
  text,
  count,
  original,
  settings,
  showLineNumbers,
  label,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  text: string
  /** The file's lines, with those that aren't drawn. */
  count: number
  original: string | undefined
  settings: ResolvedCodeEditorSettings
  showLineNumbers: boolean
  label: string
}) {
  const lines = React.useMemo(() => getPreviewLines(toEditedText(text)), [text])
  const changes = React.useMemo(
    () =>
      original === undefined
        ? null
        : getCodeLineChanges(toEditedText(original), toEditedText(text)),
    [original, text]
  )
  const isWrapped = settings.wordWrap !== "off"
  const column = `calc(${settings.wordWrapColumn}ch + var(--density-24))`
  const width =
    settings.wordWrap === "wordWrapColumn"
      ? { flex: "none", width: column }
      : settings.wordWrap === "bounded"
        ? { maxWidth: column }
        : undefined
  // Lines that don't wrap are all as tall as each other, so they're one text
  // beside one column of numbers: ten elements rather than hundreds.
  const rows = isWrapped ? lines.map((line) => [line]) : [lines]
  return (
    <div
      role="textbox"
      aria-label={label}
      aria-multiline
      aria-readonly
      aria-busy
      tabIndex={0}
      data-slot="code-editor-preview"
      className="cn-code-editor-preview absolute inset-0 overflow-auto outline-none"
      style={{ ...getCodeEditorFont(settings), tabSize: settings.tabSize }}
      {...props}
    >
      <div
        className={cn("min-w-full", isWrapped ? "w-full" : "w-max")}
        style={{ paddingBottom: `${count - lines.length}lh` }}
      >
        {rows.map((row, index) => (
          <div
            key={index}
            className="flex"
            style={{ minHeight: `${row.length}lh` }}
          >
            {showLineNumbers ? (
              <PreviewGutter
                first={index}
                length={row.length}
                count={count}
                changes={changes}
                settings={settings}
              />
            ) : null}
            <span
              className={cn(
                "cn-code-editor-line flex-1",
                isWrapped ? "break-words whitespace-pre-wrap" : "whitespace-pre"
              )}
              style={{
                ...width,
                ...(isWrapped &&
                  getHangStyle(
                    row.join(""),
                    settings.tabSize,
                    showLineNumbers
                  )),
              }}
            >
              {row.join("\n")}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The numbers of some lines, and the marks on those that differ from the saved ones. */
function PreviewGutter({
  first,
  length,
  count,
  changes,
  settings,
}: {
  first: number
  length: number
  count: number
  changes: ReadonlyMap<number, CodeLineChange> | null
  settings: ResolvedCodeEditorSettings
}) {
  const hasNumbers = settings.lineNumbers !== "off"
  const indexes = Array.from({ length }, (_, index) => first + index)
  return (
    <span
      aria-hidden
      data-fold={settings.folding || undefined}
      data-numbers={hasNumbers || undefined}
      className="cn-code-editor-gutter sticky start-0 shrink-0 select-none"
    >
      {hasNumbers ? (
        <span
          className="block text-end whitespace-pre"
          style={{ width: `${Math.max(2, `${count}`.length)}ch` }}
        >
          {indexes
            .map((index) => getPreviewNumber(index, settings.lineNumbers))
            .join("\n")}
        </span>
      ) : null}
      {indexes.map((index) => {
        const change = changes?.get(index)
        return change ? (
          <span
            key={index}
            className="absolute inset-x-0 h-[1lh]"
            style={{ top: `${index - first}lh` }}
          >
            <span
              data-change={change}
              className="cn-code-editor-change absolute"
            />
          </span>
        ) : null
      })}
    </span>
  )
}

export { CodeEditorSurface }
export type { CodeEditorContentProps, CreateEngine }
