// The Code Editor's engine: CodeMirror, set up as our editor. The component
// loads this file when it mounts, so a page pays for it only when it has one.
// Nothing here knows React; the parts talk to what `createCodeEditorEngine`
// returns, and React Native runs the same file in its page.

import {
  autocompletion,
  closeBrackets,
  completeAnyWord,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
  insertBracket,
} from "@codemirror/autocomplete"
import {
  bracketMatching,
  codeFolding,
  foldedRanges,
  foldEffect,
  forceParsing,
  indentOnInput,
  indentUnit,
  unfoldEffect,
} from "@codemirror/language"
import { highlightSelectionMatches } from "@codemirror/search"
import {
  Compartment,
  EditorSelection,
  EditorState,
  type EditorStateConfig,
  type Extension,
} from "@codemirror/state"
import {
  crosshairCursor,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  placeholder as placeholderText,
  rectangularSelection,
  scrollPastEnd,
  tooltips,
} from "@codemirror/view"

import { type CodeDocument, fromDocument } from "./code-document"
import { authorCarets } from "./code-editor-authors"
import {
  conflictLines,
  readPastMarkers,
  settleConflict,
  watchConflicts,
} from "./code-editor-conflicts"
import {
  addMark,
  addWidget,
  codeMarks,
  flashLines,
  getPlace,
  type MarkSpec,
} from "./code-editor-decorations"
import {
  problemNumbers,
  showDiagnostics,
  watchProblems,
} from "./code-editor-diagnostics"
import {
  bracketPairs,
  changeGutter,
  folding,
  indentGuides,
  lineNumbers,
  rulers,
  setOriginal,
  stickyLines,
  whitespace,
  wrappedIndents,
} from "./code-editor-display"
import {
  type GetTokenClass,
  painter,
  readTokens,
  tokenClass,
} from "./code-editor-highlight"
import {
  changeSource,
  editorHost,
  editorKeys,
  getCommandKeys,
  getCommandList,
  getKeyCaps,
  type Platform,
  runCommand,
  stepToChange,
} from "./code-editor-keymap"
import type { LoadedLanguage } from "./code-editor-languages"
import {
  type CodeCaret,
  type CodeConflict,
  type CodeConflictChoice,
  type CodeScroll,
  getCodeEditorFont,
  type ResolvedCodeEditorSettings,
} from "./code-editor-model"
import { type CodeOverview, createOverview } from "./code-editor-overview"
import {
  type CodeEditorSearch,
  codeSearch,
  createSearch,
} from "./code-editor-search"
import { besideSelection, getSelection } from "./code-editor-selection"
import {
  codeEditorTheme,
  codeScrolling,
  density,
  getScrolled,
  getZoom,
  scrollToPlace,
  zoomed,
} from "./code-editor-theme"
import type {
  CodeDiagnostic,
  CodeEditorCommand,
  CodeEditorHost,
  CodeEditorViewState,
  CodeProblem,
  CodeRange,
  CodeRevealOptions,
  CodeRevealTarget,
  CodeWidgetPlace,
} from "./code-editor-types"

/** Class names for what the engine draws and the style map styles. */
type CodeEditorClasses = {
  token: GetTokenClass
  /** The list of completions, and one of them. */
  completions: string
  completion: string
  /** The row a diff folds unchanged lines to. */
  unchanged: string
  /** The marks along the scrollbar. */
  overview: string
}

type CodeEditorEngineOptions = {
  language: LoadedLanguage
  settings: ResolvedCodeEditorSettings
  /** What one step in is: spaces or a tab. */
  indent: string
  hasGutter: boolean
  isReadOnly: boolean
  isDisabled: boolean
  label: string
  describedBy?: string
  placeholder?: string
  original?: string
  extensions?: Extension
  classes: CodeEditorClasses
  /** Where popups go, when the code itself is drawn scaled. */
  popups?: HTMLElement
}

type CodeEditorEvents = {
  caret: (caret: CodeCaret) => void
  focus: (isFocused: boolean) => void
}

type CodeEditorEngineSetup = CodeEditorEngineOptions & {
  document: CodeDocument
  parent: HTMLElement
  host: Partial<CodeEditorHost>
  events: Partial<CodeEditorEvents>
  /** In place of the bars on changed lines. */
  gutter?: Extension
  /** What stays for as long as the engine does. */
  parts?: Extension
  /** Puts the view on the page, when something larger holds it and scrolls it. */
  mount?: (config: EditorStateConfig) => {
    view: EditorView
    scroller: HTMLElement
  }
}

type CodeEditorEngine = ReturnType<typeof createCodeEditorEngine>

function getCaret(state: EditorState): CodeCaret {
  const { main, ranges } = state.selection
  const line = state.doc.lineAt(main.head)
  return {
    line: line.number,
    column: main.head - line.from + 1,
    selected: ranges.reduce((sum, range) => sum + range.to - range.from, 0),
    count: ranges.length,
  }
}

// MARK: Settings

/** The file's words, without the one being typed and what the language offers. */
async function completeWords(
  context: CompletionContext
): Promise<CompletionResult | null> {
  const words = await completeAnyWord(context)
  if (!words) return null
  const known = new Set([context.state.sliceDoc(words.from, context.pos)])
  const sources = context.state.languageDataAt<
    CompletionSource | readonly { label: string }[]
  >("autocomplete", context.pos)
  for (const source of sources) {
    if (source === completeWords) continue
    const found =
      typeof source === "function"
        ? await source(context)
        : { options: source as readonly { label: string }[] }
    for (const { label } of found?.options ?? []) known.add(label)
  }
  const options = words.options.filter(({ label }) => !known.has(label))
  return options.length > 0 ? { ...words, options } : null
}

/**
 * Where popups may go. On iOS they're placed in the editor rather than on the
 * window, so what hangs over its edge is cut off.
 */
function getPopupSpace({ dom, scrollDOM }: EditorView) {
  const { clientWidth, clientHeight } = dom.ownerDocument.documentElement
  const page = { left: 0, top: 0, right: clientWidth, bottom: clientHeight }
  if (!CSS.supports("-webkit-touch-callout", "none")) return page
  const { left, top, right, bottom } = scrollDOM.getBoundingClientRect()
  return {
    left: Math.max(page.left, left),
    top: Math.max(page.top, top),
    right: Math.min(page.right, right),
    bottom: Math.min(page.bottom, bottom),
  }
}

/** Prose, where offering words from the file on every key is in the way. */
const PROSE = new Set(["Markdown", "MDX", "Plain text"])

function getDisplay(
  { settings, indent, hasGutter, language, classes }: CodeEditorEngineOptions,
  changes: Extension
): Extension {
  const step = indent === "\t" ? settings.tabSize : indent.length
  const gutters: Extension = hasGutter
    ? [
        lineNumbers(settings.lineNumbers),
        changes,
        settings.folding ? folding : codeFolding({ placeholderText: "…" }),
      ]
    : [
        codeFolding({ placeholderText: "…" }),
        EditorView.editorAttributes.of({ class: "cm-code-bare" }),
      ]
  const wraps = settings.wordWrap !== "off"
  // The column's own width, with the room every line keeps after its end.
  const column = `calc(${settings.wordWrapColumn}ch + ${density(24)})`
  const width =
    settings.wordWrap === "wordWrapColumn"
      ? { width: column, maxWidth: "none", flexShrink: "0", flexGrow: "0" }
      : settings.wordWrap === "bounded"
        ? { maxWidth: column }
        : {}
  return [
    gutters,
    EditorState.tabSize.of(settings.tabSize),
    indentUnit.of(indent),
    settings.lineHighlight === "none" || settings.lineHighlight === "gutter"
      ? []
      : highlightActiveLine(),
    settings.lineHighlight === "gutter" || settings.lineHighlight === "all"
      ? [
          highlightActiveLineGutter(),
          EditorView.editorAttributes.of({ class: "cm-code-gutter-line" }),
        ]
      : [],
    settings.indentGuides ? indentGuides(step) : [],
    wraps ? [EditorView.lineWrapping, wrappedIndents] : [],
    EditorView.contentAttributes.of({
      style: Object.entries(width)
        .map(([name, value]) => `${toKebab(name)}:${value}`)
        .join(";"),
    }),
    rulers(settings.rulers),
    whitespace(settings.whitespace),
    settings.stickyScroll && hasGutter ? stickyLines : [],
    settings.bracketPairColors ? bracketPairs : [],
    settings.scrollPastEnd ? scrollPastEnd() : [],
    settings.closeBrackets ? closeBrackets() : [],
    settings.suggestions
      ? [
          autocompletion({
            icons: false,
            activateOnTyping: !PROSE.has(language.label),
            tooltipClass: () => classes.completions,
            optionClass: () => classes.completion,
          }),
          EditorState.languageData.of(() => [{ autocomplete: completeWords }]),
        ]
      : [],
  ]
}

const toKebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** The person's own type, over the theme's, on the element around the code. */
function applyFont(element: HTMLElement, settings: ResolvedCodeEditorSettings) {
  const font = getCodeEditorFont(settings)
  for (const name of [
    "fontFamily",
    "fontSize",
    "fontWeight",
    "fontFeatureSettings",
    "fontVariantLigatures",
    "fontVariationSettings",
    "letterSpacing",
    "lineHeight",
  ]) {
    const value = (font[name] ?? "").replace(/[\d.]+px/g, (length) =>
      zoomed(length)
    )
    element.style.setProperty(toKebab(name), value)
  }
}

function getAccess({
  isReadOnly,
  isDisabled,
  label,
  describedBy,
}: CodeEditorEngineOptions): Extension {
  const isLocked = isReadOnly || isDisabled
  const attributes: Record<string, string> = {
    "aria-label": label,
    "data-slot": "code-editor-input",
    spellcheck: "false",
    autocapitalize: "off",
    autocorrect: "off",
  }
  if (describedBy) attributes["aria-describedby"] = describedBy
  // Read-only text is still text to put a caret in, search and copy. Editable
  // text is reached without this, but checkers don't all know that.
  if (!isDisabled) attributes.tabindex = "0"
  if (isLocked) attributes["aria-readonly"] = "true"
  if (isDisabled) attributes["aria-disabled"] = "true"
  return [
    EditorState.readOnly.of(isLocked),
    // A read-only file shouldn't open a phone's keyboard.
    EditorView.editable.of(!isLocked),
    EditorView.contentAttributes.of(attributes),
  ]
}

function getPlatform({ dom }: EditorView): Platform {
  const { platform = "" } = dom.ownerDocument.defaultView?.navigator ?? {}
  if (/Mac|iP(?:hone|ad|od)/.test(platform)) return "mac"
  return /Linux|Android/.test(platform) ? "linux" : "win"
}

// MARK: The engine

function createCodeEditorEngine({
  document: file,
  parent,
  host,
  events,
  gutter: changes = changeGutter,
  parts = [],
  mount,
  ...initial
}: CodeEditorEngineSetup) {
  let options: CodeEditorEngineOptions = initial
  const language = new Compartment()
  const display = new Compartment()
  const access = new Compartment()
  const hint = new Compartment()
  const extra = new Compartment()
  const added = new Compartment()
  /** What parts add while they're there: conflicts, proposals. */
  const additions = new Map<symbol, Extension>()
  const listeners = new Set<() => void>()
  const languageListeners = new Set<() => void>()

  const config: EditorStateConfig = {
    doc: file.engine.state.doc,
    extensions: [
      // The document hears of an edit before anyone else does.
      EditorView.updateListener.of(({ transactions, view: target }) => {
        for (const transaction of transactions) {
          if (transaction.annotation(fromDocument)) continue
          if (transaction.docChanged || transaction.selection) {
            file.engine.receive(transaction, target)
          }
        }
      }),
      extra.of(options.extensions ?? []),
      editorHost.of({
        ...host,
        undo: () => file.engine.undo(view),
        redo: () => file.engine.redo(view),
        undoSelection: () => file.engine.undoSelection(view),
        stepChange: (direction) =>
          (host.stepChange?.(direction) ?? false) ||
          stepToChange(view, direction),
      }),
      EditorView.domEventHandlers({
        beforeinput: (event) => {
          if (event.inputType === "historyUndo") {
            event.preventDefault()
            return file.engine.undo(view)
          }
          if (event.inputType === "historyRedo") {
            event.preventDefault()
            return file.engine.redo(view)
          }
          return false
        },
      }),
      access.of(getAccess(options)),
      editorKeys,
      added.of([]),
      parts,
      codeEditorTheme,
      tokenClass.of(options.classes.token),
      language.of(options.language.extension),
      display.of(getDisplay(options, changes)),
      painter,
      codeMarks,
      authorCarets,
      problemNumbers,
      codeSearch,
      EditorState.allowMultipleSelections.of(true),
      // As in VS Code: Alt adds a caret, Shift and Alt drag a column.
      EditorView.clickAddsSelectionRange.of(
        (event) => event.altKey && !event.shiftKey
      ),
      rectangularSelection({
        eventFilter: (event) => event.altKey && event.shiftKey,
      }),
      crosshairCursor({ key: "Alt" }),
      codeScrolling,
      options.popups
        ? tooltips({ parent: options.popups, tooltipSpace: getPopupSpace })
        : [],
      drawSelection(),
      dropCursor(),
      highlightSpecialChars(),
      highlightSelectionMatches({
        highlightWordAroundCursor: true,
        wholeWords: true,
      }),
      bracketMatching(),
      indentOnInput(),
      hint.of(placeholderText(options.placeholder ?? "")),
      EditorView.updateListener.of((update) => {
        if (update.focusChanged) events.focus?.(update.view.hasFocus)
        if (update.selectionSet || update.docChanged) {
          events.caret?.(getCaret(update.state))
        }
        const isOnlyCaret =
          (update.selectionSet || update.focusChanged) &&
          !update.docChanged &&
          !update.geometryChanged &&
          !update.viewportChanged
        if (!isOnlyCaret) for (const listener of listeners) listener()
      }),
    ],
  }
  const mounted = mount?.(config)
  const view: EditorView =
    mounted?.view ??
    new EditorView({ parent, state: EditorState.create(config) })
  const scroller = mounted?.scroller ?? view.scrollDOM
  const detach = file.engine.attach(view)
  applyFont(view.dom, options.settings)
  if (options.original !== undefined) {
    view.dispatch({ effects: setOriginal.of(options.original) })
  }

  let overview: CodeOverview | null = null
  const setOverview = ({ settings, classes }: CodeEditorEngineOptions) => {
    if (settings.overviewMarks === (overview !== null)) return
    overview?.destroy()
    overview = settings.overviewMarks
      ? createOverview({ view, scroller, parent, className: classes.overview })
      : null
  }
  setOverview(options)
  listeners.add(() => overview?.refresh())

  const setParts = () =>
    view.dispatch({ effects: added.reconfigure([...additions.values()]) })
  const extend = (extension: Extension) => {
    const key = Symbol()
    additions.set(key, extension)
    setParts()
    return () => {
      additions.delete(key)
      setParts()
    }
  }

  const search: CodeEditorSearch = createSearch(view)

  scroller.dataset.slot = "code-editor-scroller"

  return {
    /** The file it shows. */
    document: file,
    view,
    search,

    /** Changes what is given and leaves the rest. */
    configure: (next: Partial<CodeEditorEngineOptions>) => {
      const before = options
      options = { ...options, ...next }
      const has = (...keys: (keyof CodeEditorEngineOptions)[]) =>
        keys.some((key) => options[key] !== before[key])
      const effects = [
        has("language")
          ? language.reconfigure(options.language.extension)
          : null,
        has("settings", "indent", "hasGutter", "language")
          ? display.reconfigure(getDisplay(options, changes))
          : null,
        has("isReadOnly", "isDisabled", "label", "describedBy")
          ? access.reconfigure(getAccess(options))
          : null,
        has("placeholder")
          ? hint.reconfigure(placeholderText(options.placeholder ?? ""))
          : null,
        has("extensions") ? extra.reconfigure(options.extensions ?? []) : null,
        has("original") ? setOriginal.of(options.original ?? null) : null,
      ].filter((effect) => effect !== null)
      if (has("settings")) {
        applyFont(view.dom, options.settings)
        setOverview(options)
      }
      if (effects.length > 0) view.dispatch({ effects })
      if (has("language")) for (const listener of languageListeners) listener()
    },

    /** Adds what a part needs, until what it returns is called. */
    extend,
    getLanguage: () => options.language,
    onLanguage: (listener: () => void) => {
      languageListeners.add(listener)
      return () => {
        languageListeners.delete(listener)
      }
    },

    /** Colours lines or words. They follow the text, until what it returns is called. */
    addMark: (range: CodeRange, spec: MarkSpec) => addMark(view, range, spec),
    /** Puts an element of the page's between two lines, or at the end of one. */
    addWidget: (line: number, place: CodeWidgetPlace, element: HTMLElement) => {
      element.classList.add("cm-code-widget")
      return addWidget(view, line, place, element)
    },

    /** What is selected and where, or the caret's line. */
    readSelection: () => getSelection(view.state),
    /** Shows an element of the page's under what is selected, until what it returns is called. */
    addToSelection: (element: HTMLElement) => extend(besideSelection(element)),

    /** Underlines what a checker found, in place of what it found before. */
    setDiagnostics: (given: readonly CodeDiagnostic[]) =>
      showDiagnostics(view, given),
    /** Calls back with the problems on the text, whoever found them, as they change. */
    watchProblems: (listener: (found: readonly CodeProblem[]) => void) =>
      extend(watchProblems(listener)),

    /** Colours the merge conflicts and says where they are, as they change. */
    showConflicts: (listener: (found: readonly CodeConflict[]) => void) => {
      const reader = new Compartment()
      const read = () =>
        options.language.language
          ? readPastMarkers(options.language.language).extension
          : []
      const remove = extend([
        conflictLines,
        watchConflicts(listener),
        reader.of(read()),
      ])
      const follow = () =>
        view.dispatch({ effects: reader.reconfigure(read()) })
      languageListeners.add(follow)
      return () => {
        languageListeners.delete(follow)
        remove()
      }
    },
    /** Takes a side of the conflict that starts on a line. One undo step. */
    settleConflict: (line: number, choice: CodeConflictChoice) =>
      settleConflict(view, line, choice),

    /** Reads the first screen before it shows, so its colours are there. */
    prepare: () => {
      forceParsing(view, view.viewport.to, 60)
    },

    focus: () => view.focus(),
    getCaret: () => getCaret(view.state),
    /** Where the main selection starts, as an offset. */
    getSelectionStart: () => view.state.selection.main.from,
    run: (command: CodeEditorCommand) => runCommand(view, command),
    /** Types text at the carets, as a key would: a bracket closes itself. */
    insert: (text: string) => {
      const { state } = view
      if (state.readOnly) return
      view.dispatch(
        (options.settings.closeBrackets && insertBracket(state, text)) ||
          state.update(state.replaceSelection(text), {
            scrollIntoView: true,
            userEvent: "input.type",
          })
      )
    },
    /** What the command menu lists, with this computer's keys. */
    getCommands: () => getCommandList(view, getPlatform(view)),
    /** A command's key as this keyboard prints it, one cap each. */
    getKeys: (command: CodeEditorCommand) => {
      const platform = getPlatform(view)
      const [key] = getCommandKeys(command, platform)
      return key ? getKeyCaps(key, platform) : null
    },

    /** Called when the text, its height, its colours or its marks change. */
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /**
     * The height all of the code takes on the page, with a scrollbar under it.
     * Read along with the engine's own measuring, so a key lays out once.
     */
    measureHeight: (listener: (height: number) => void) =>
      view.requestMeasure({
        key: listeners,
        read: ({ scrollDOM, contentHeight, scaleY, dom }) => {
          const bar = scrollDOM.offsetHeight - scrollDOM.clientHeight
          return (contentHeight / scaleY + bar) / getZoom(dom)
        },
        write: (height) => listener(height),
      }),

    getScroll: (): CodeScroll => {
      const zoom = getZoom(view.dom)
      return {
        top: scroller.scrollTop / zoom,
        height: scroller.scrollHeight / zoom,
        visible: scroller.clientHeight / zoom,
      }
    },
    scrollTo: (top: number) =>
      scroller.scrollTo({ top: top * getZoom(view.dom) }),
    onScroll: (listener: () => void) => {
      scroller.addEventListener("scroll", listener, { passive: true })
      return () => scroller.removeEventListener("scroll", listener)
    },

    /** A stretch of lines, from 1, with what is read of their colours. */
    readLines: (first: number, last: number) => {
      const { doc } = view.state
      const from = doc.line(Math.max(1, Math.min(doc.lines, first))).from
      const to = doc.line(Math.max(1, Math.min(doc.lines, last))).to
      return {
        from,
        text: view.state.sliceDoc(from, to),
        tokens: readTokens(view, from, to),
      }
    },
    /** Lines that differ from the original, by number, for the overview. */
    getChangedLines: () =>
      view.state
        .facet(changeSource)
        .flatMap(({ getLines }) => getLines(view.state)),

    reveal: (
      { line, column, endLine = line, endColumn }: CodeRevealTarget,
      { select = true, align, flash, focus }: CodeRevealOptions = {}
    ) => {
      const at = getPlace(view.state, { line, column })
      const end =
        endColumn === undefined
          ? at
          : getPlace(view.state, { line: endLine, column: endColumn })
      // Whatever folds it away opens.
      const folds: { from: number; to: number }[] = []
      foldedRanges(view.state).between(at, at, (from, to) => {
        if (from < at && to > at) folds.push({ from, to })
      })
      view.dispatch({
        selection: select ? EditorSelection.range(at, end) : undefined,
        effects: [
          ...folds.map((fold) => unfoldEffect.of(fold)),
          scrollToPlace(view, at, align),
        ],
        userEvent: select ? "select.reveal" : undefined,
      })
      if (flash) flashLines(view, at, end)
      if (focus) view.focus()
    },

    getViewState: (): CodeEditorViewState => {
      const { scrollLeft } = view.scrollDOM
      const height = getScrolled(view, scroller).top - view.documentPadding.top
      const block = view.lineBlockAtHeight(Math.max(0, height))
      // To the letters, which is what the engine scrolls to.
      const letters = view.coordsAtPos(block.from)
      const edge = scroller.getBoundingClientRect().top
      const folds: [number, number][] = []
      foldedRanges(view.state).between(0, view.state.doc.length, (from, to) => {
        folds.push([from, to])
      })
      return {
        selection: view.state.selection.toJSON(),
        top: {
          line: view.state.doc.lineAt(block.from).number,
          offset: letters ? edge - letters.top : 0,
        },
        left: scrollLeft,
        folds,
      }
    },
    setViewState: ({ selection, top, left, folds }: CodeEditorViewState) => {
      const { doc } = view.state
      const isInside = ({ to }: { to: number }) => to <= doc.length
      const restored = EditorSelection.fromJSON(selection)
      const line = doc.line(Math.min(doc.lines, Math.max(1, top.line)))
      view.dispatch({
        selection: restored.ranges.every(isInside) ? restored : undefined,
        effects: [
          ...folds
            .map(([from, to]) => ({ from, to }))
            .filter(isInside)
            .map((fold) => foldEffect.of(fold)),
          EditorView.scrollIntoView(line.from, {
            y: "start",
            yMargin: -top.offset,
          }),
        ],
        userEvent: "select.restore",
      })
      if (left === 0) return
      // Once more, after the one that scrolls to the line.
      const scroll = () => {
        view.scrollDOM.scrollLeft = left
      }
      view.requestMeasure({
        read: () => {},
        write: () => view.requestMeasure({ read: () => {}, write: scroll }),
      })
    },

    destroy: () => {
      overview?.destroy()
      detach()
      view.destroy()
    },
  }
}

export {
  findFileLanguage,
  getLanguages,
  loadLanguage,
} from "./code-editor-languages"
export { createCodeDocument } from "./code-document"
export { createCodeEditorEngine }
export type {
  CodeEditorClasses,
  CodeEditorEngine,
  CodeEditorEngineOptions,
  CodeEditorEngineSetup,
  CodeEditorEvents,
}
