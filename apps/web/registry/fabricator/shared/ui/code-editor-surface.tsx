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
  getCodeEditorFont,
  getCodeLineChanges,
  getHang,
  highlightCodePreview,
  type ResolvedCodeEditorSettings,
  toEditedText,
} from "@/registry/bases/__base__/lib/code-editor-model"
import type { CodeEditorViewState } from "@/registry/bases/__base__/lib/code-editor-types"
import {
  type CodeEditorOptions,
  useCodeEditor,
  useCodeEditorOptions,
  useCodeEditorStore,
} from "@/registry/bases/__base__/ui/code-editor-context"
import {
  getSyntaxTokenClassName,
  SyntaxHighlightTokens,
} from "@/registry/bases/__base__/ui/syntax-highlight"

const completionsClassName = cva("cn-code-editor-completions")()
const completionClassName = cva("cn-code-editor-completion")()

const unchangedClassName = cva(
  "cn-code-editor-unchanged flex items-center text-start select-none"
)()

const overviewClassName = cva(
  "cn-code-editor-overview pointer-events-none absolute inset-y-0 end-0 z-10 h-full"
)()

type CodeEditorEngineModule = NonNullable<CodeEditorOptions["engineModule"]>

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
    const create = (
      language: Awaited<ReturnType<CodeEditorEngineModule["loadLanguage"]>>
    ) => {
      if (!isOn) return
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
      // What the preview had goes over before React takes it away.
      const preview = previewRef.current
      if (preview) {
        const { activeElement } = preview.ownerDocument
        before.current = {
          top: preview.scrollTop,
          isFocused: activeElement === preview,
        }
      }
      set({
        engine: created,
        languageLabel: language.label,
        caret: created.getCaret(),
      })
    }
    const language = loaded.loadLanguage(name, highlighter)
    if (language instanceof Promise) void language.then(create)
    else create(language)
    return () => {
      isOn = false
      if (!created) return
      viewStates.set(document, created.getViewState())
      before.current = { top: 0, isFocused: created.view.hasFocus }
      created.destroy()
      set({ engine: null, isFocused: false })
    }
    // The language is what the file opens with; the effect below changes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, document, createEngine, host, set, store, viewStates])

  React.useLayoutEffect(() => {
    if (!engine || !loaded) return
    let isOn = true
    const apply = (
      language: Awaited<ReturnType<CodeEditorEngineModule["loadLanguage"]>>
    ) => {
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

  const previewText = document ? document.text : options.text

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
          {isReady ? null : <CodeEditorSpace count={countLines(previewText)} />}
        </div>
        <div
          ref={hostRef}
          className={cn(
            "cn-code-editor-host absolute start-0 top-0",
            !isReady && "invisible"
          )}
        />
        {isReady || !hasPreview ? null : (
          <CodeEditorPreview
            ref={previewRef}
            text={previewText}
            language={name}
            original={options.original}
            settings={options.settings}
            showLineNumbers={showLineNumbers}
            label={label}
          />
        )}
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

function countLines(text: string) {
  let count = 1
  for (
    let at = text.indexOf("\n");
    at !== -1;
    at = text.indexOf("\n", at + 1)
  ) {
    count += 1
  }
  return count
}

function CodeEditorSpace({ count }: { count: number }) {
  return <div style={{ height: `${count}lh` }} />
}

/** Wrapped rows under their line's own indent, as the engine draws them. */
function getHangStyle(
  { tokens }: ReturnType<typeof highlightCodePreview>[number],
  { wordWrap, tabSize }: ResolvedCodeEditorSettings,
  hasGutter: boolean
): React.CSSProperties | undefined {
  if (wordWrap === "off") return undefined
  const text = tokens.map(({ content }) => content).join("")
  const columns = getHang(text, tabSize)
  if (columns === 0) return undefined
  const room = hasGutter ? "0px" : "var(--density-16)"
  return {
    paddingInlineStart: `calc(${columns}ch + ${room})`,
    textIndent: `-${columns}ch`,
  }
}

/**
 * The file's first lines where the engine will draw them: what the server
 * sends, and what shows for the moment the engine takes to load.
 */
function CodeEditorPreview({
  ref,
  text,
  language,
  original,
  settings,
  showLineNumbers,
  label,
}: {
  ref: React.Ref<HTMLDivElement>
  text: string
  language: string | null
  original: string | undefined
  settings: ResolvedCodeEditorSettings
  showLineNumbers: boolean
  label: string
}) {
  const edited = toEditedText(text)
  const count = countLines(edited)
  const lines = React.useMemo(
    () => highlightCodePreview(edited, language),
    [edited, language]
  )
  const changes = React.useMemo(
    () =>
      original === undefined
        ? null
        : getCodeLineChanges(toEditedText(original), edited),
    [original, edited]
  )
  const hasNumbers = settings.lineNumbers !== "off"
  const column = `calc(${settings.wordWrapColumn}ch + var(--density-24))`
  const width =
    settings.wordWrap === "wordWrapColumn"
      ? { flex: "none", width: column }
      : settings.wordWrap === "bounded"
        ? { maxWidth: column }
        : undefined
  return (
    <div
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline
      aria-readonly
      aria-busy
      tabIndex={0}
      data-slot="code-editor-preview"
      className="cn-code-editor-preview absolute inset-0 overflow-auto outline-none"
      style={{ ...getCodeEditorFont(settings), tabSize: settings.tabSize }}
    >
      <div
        className={cn(
          "min-w-full",
          settings.wordWrap === "off" ? "w-max" : "w-full"
        )}
        style={{ paddingBottom: `${count - lines.length}lh` }}
      >
        {lines.map((line, index) => (
          <div key={index} className="flex">
            {showLineNumbers ? (
              <span
                aria-hidden
                data-fold={settings.folding || undefined}
                data-numbers={hasNumbers || undefined}
                className="cn-code-editor-gutter sticky start-0 shrink-0 select-none"
              >
                {hasNumbers ? (
                  <span
                    className="block text-end"
                    style={{ width: `${Math.max(2, `${count}`.length)}ch` }}
                  >
                    {settings.lineNumbers === "on" || index === 0
                      ? index + 1
                      : settings.lineNumbers === "relative"
                        ? index
                        : (index + 1) % 10 === 0
                          ? index + 1
                          : ""}
                  </span>
                ) : null}
                <span
                  data-change={changes?.get(index)}
                  className="cn-code-editor-change absolute"
                />
              </span>
            ) : null}
            <span
              className={cn(
                "cn-code-editor-line min-h-[1lh] flex-1",
                settings.wordWrap === "off"
                  ? "whitespace-pre"
                  : "break-words whitespace-pre-wrap"
              )}
              style={{
                ...width,
                ...getHangStyle(line, settings, showLineNumbers),
              }}
            >
              <SyntaxHighlightTokens tokens={line.tokens} />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { CodeEditorSurface }
export type { CodeEditorContentProps, CreateEngine }
