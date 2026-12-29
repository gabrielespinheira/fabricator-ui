"use client"

// What a Code Editor's root does on every platform: the document around
// `value`, the settings, and the store its parts read. What draws the code is
// the platform's.

import * as React from "react"

import type {
  CodeDocument,
  createCodeDocument,
} from "@/registry/bases/__base__/lib/code-document"
import {
  type CodeCaret,
  type CodeEditorSettings,
  countLines,
  getLineEnding,
  resolveCodeEditorSettings,
  resolveIndent,
  toEditedText,
} from "@/registry/bases/__base__/lib/code-editor-model"
import {
  type CodeEditorStore,
  createCodeEditorStore,
} from "@/registry/bases/__base__/lib/code-editor-store"
import type {
  CodeEditorCommand,
  CodeEditorViewState,
  CodeRevealOptions,
  CodeRevealTarget,
} from "@/registry/bases/__base__/lib/code-editor-types"
import {
  getCodeLanguage,
  getLanguageLabel,
} from "@/registry/bases/__base__/lib/syntax-language-model"

type CodeEditorRootOptions = {
  /** Undefined until the code that makes documents has loaded. */
  createDocument: typeof createCodeDocument | undefined
  document: CodeDocument | undefined
  value: string | undefined
  defaultValue: string
  onValueChange: ((value: string) => void) | undefined
  language: string | undefined
  onLanguageChange: ((language: string) => void) | undefined
  filename: string | undefined
  tabSize: number
  settings: CodeEditorSettings | undefined
  readOnly: boolean
  disabled: boolean
  onSave: ((value: string) => void) | undefined
  onCaretChange: ((caret: CodeCaret) => void) | undefined
}

const START: CodeCaret = { line: 1, column: 1, selected: 0, count: 1 }

/** The settings by value: an object written in the render is a new one each time. */
function useSettings(
  given: CodeEditorSettings | undefined,
  tabSize: number,
  wordWrap: CodeEditorSettings["wordWrap"]
) {
  const key = JSON.stringify({
    tabSize,
    ...given,
    ...(wordWrap && { wordWrap }),
  })
  return React.useMemo(
    () => resolveCodeEditorSettings(JSON.parse(key) as CodeEditorSettings),
    [key]
  )
}

/** The part of a text its indent is read from. */
function getHead(document: CodeDocument) {
  const { doc } = document.engine.state
  return doc.sliceString(0, doc.line(Math.min(200, doc.lines)).to)
}

/** The app's document, or one of our own around `value`. */
function useDocument({
  given,
  createDocument,
  value,
  defaultValue,
  filename,
  language,
  onValueChange,
}: {
  given: CodeDocument | undefined
  createDocument: CodeEditorRootOptions["createDocument"]
  value: string | undefined
  defaultValue: string
  filename: string | undefined
  language: string | undefined
  onValueChange: ((value: string) => void) | undefined
}) {
  const [own, setOwn] = React.useState<CodeDocument | null>(null)
  const [turns, checkValue] = React.useReducer((count: number) => count + 1, 0)
  const latest = React.useRef({ value, onValueChange })
  // The last text both sides agreed on, and the file it's in.
  const agreed = React.useRef({
    document: own,
    filename,
    text: "",
    state: own?.engine.state,
  })

  React.useLayoutEffect(() => {
    latest.current = { value, onValueChange }
  })

  React.useLayoutEffect(() => {
    if (!createDocument || given) return
    const { current } = agreed
    // A new name with a new text is another file, whose undo starts empty. A
    // new name alone renames the one that's open.
    const isAnother =
      current.document !== null &&
      value !== undefined &&
      filename !== current.filename &&
      value !== current.text
    current.filename = filename
    if (current.document && !isAnother) return
    const text = value ?? defaultValue
    const document = createDocument({ text, filename, language })
    agreed.current = { document, filename, text, state: document.engine.state }
    setOwn(document)
  }, [createDocument, given, filename, language, value, defaultValue])

  // After every change the value is asked for again, as a text field does: a
  // parent that turned it down gets its own text back.
  React.useLayoutEffect(() => {
    const { current } = agreed
    if (!own || given || value === undefined || current.document !== own) return
    if (value === own.text || value === current.text) {
      const isSame = own.engine.state.doc === current.state?.doc
      if (value !== own.text && !isSame && current.state) {
        const { state } = current
        own.engine.rewind(state)
      }
    } else {
      own.replaceText(value)
    }
    agreed.current = { ...current, text: value, state: own.engine.state }
  }, [own, given, value, turns])

  const document = given ?? own
  React.useEffect(() => {
    if (!document) return
    const { state } = document.engine
    let last = { doc: state.doc, ending: document.lineEnding }
    return document.subscribe(() => {
      const next = {
        doc: document.engine.state.doc,
        ending: document.lineEnding,
      }
      if (next.doc === last.doc && next.ending === last.ending) return
      last = next
      const { value: shown, onValueChange: tell } = latest.current
      const isControlled = !given && shown !== undefined
      if (!tell && !isControlled) return
      const { text } = document
      // What it was just given isn't news.
      if (isControlled && text === shown) return
      tell?.(text)
      if (isControlled) checkValue()
    })
  }, [document, given])

  return document
}

type LanguagePick = {
  /** What the app gave the file when it was picked. */
  given: string
  name: string
}

/**
 * The language each file is read in: what a person picked for it, until the
 * app gives another, then the app's, then the file name's.
 */
function useLanguage(
  document: CodeDocument | null,
  language: string | undefined,
  filename: string | undefined,
  onLanguageChange: ((language: string) => void) | undefined
) {
  const [picks, setPicks] = React.useState<
    ReadonlyMap<CodeDocument, LanguagePick>
  >(() => new Map())
  const given = `${language ?? ""}\n${filename ?? ""}`
  const latest = React.useRef({ document, given, onLanguageChange })
  React.useLayoutEffect(() => {
    latest.current = { document, given, onLanguageChange }
  })
  const setLanguage = React.useCallback((name: string) => {
    const { document: file, given, onLanguageChange } = latest.current
    if (!file) return
    setPicks((current) => new Map(current).set(file, { given, name }))
    onLanguageChange?.(name)
  }, [])
  React.useLayoutEffect(() => {
    if (!document) return
    // What the app gives later wins, also when it goes back to what it was.
    setPicks((current) => {
      const pick = current.get(document)
      if (!pick || pick.given === given) return current
      const next = new Map(current)
      next.delete(document)
      return next
    })
  }, [document, given])
  const pick = document ? picks.get(document) : undefined
  const picked = pick?.given === given ? pick.name : undefined
  return {
    language: getCodeLanguage(picked ?? language, filename) ?? null,
    setLanguage,
  }
}

function useCodeEditorRoot<Engine>({
  createDocument,
  document: givenDocument,
  value,
  defaultValue,
  onValueChange,
  language: languageProp,
  onLanguageChange,
  filename: filenameProp,
  tabSize,
  settings: givenSettings,
  readOnly,
  disabled,
  onSave,
  onCaretChange,
}: CodeEditorRootOptions) {
  const document = useDocument({
    given: givenDocument,
    createDocument,
    value,
    defaultValue,
    filename: filenameProp,
    language: languageProp,
    onValueChange,
  })
  const [wordWrap, setWordWrap] = React.useState<{
    given: CodeEditorSettings["wordWrap"]
    value: CodeEditorSettings["wordWrap"]
  } | null>(null)
  const settings = useSettings(
    givenSettings,
    tabSize,
    // ⌥Z holds until the app asks for something else.
    wordWrap?.given === givenSettings?.wordWrap ? wordWrap?.value : undefined
  )
  const filename = filenameProp ?? givenDocument?.filename
  const { language, setLanguage } = useLanguage(
    document,
    languageProp ?? givenDocument?.language,
    filename,
    onLanguageChange
  )
  const text = document ? "" : (value ?? defaultValue)
  // Until there is a document to ask.
  const lineCount = React.useMemo(() => countLines(toEditedText(text)), [text])

  const [store] = React.useState<CodeEditorStore<Engine>>(() => {
    const head = givenDocument ? getHead(givenDocument) : toEditedText(text)
    return createCodeEditorStore<Engine>({
      engine: null,
      document: givenDocument ?? null,
      filename,
      languageLabel: getLanguageLabel(language),
      setLanguage,
      caret: START,
      isFocused: false,
      isReadOnly: readOnly,
      isDisabled: disabled,
      lineCount: givenDocument?.lineCount ?? lineCount,
      lineEnding: givenDocument?.lineEnding ?? getLineEnding(text) ?? "\n",
      indent: resolveIndent(head, settings),
      settings,
      problems: [],
    })
  })

  React.useLayoutEffect(() => {
    store.set({
      document,
      filename,
      settings,
      isReadOnly: readOnly,
      isDisabled: disabled,
    })
  }, [store, document, filename, settings, readOnly, disabled])

  // The file's own numbers, as it changes.
  React.useLayoutEffect(() => {
    if (!document) return
    let isFound = false
    const read = () => {
      const { lineCount, lineEnding } = document
      store.set({ lineCount, lineEnding })
      // Read once, as VS Code does; a blank file until it has an indent.
      if (isFound) return
      const head = getHead(document)
      const indent = resolveIndent(head, settings)
      isFound = /^[\t ]/m.test(head)
      store.set({ indent })
    }
    read()
    return document.subscribe(read)
  }, [store, document, settings])

  const callbacks = React.useRef({ onSave, onCaretChange })
  React.useLayoutEffect(() => {
    callbacks.current = { onSave, onCaretChange }
  })
  React.useEffect(() => {
    let last = store.store.get().caret
    return store.store.subscribe(() => {
      const { caret } = store.store.get()
      if (caret === last) return
      last = caret
      callbacks.current.onCaretChange?.(caret)
    })
  }, [store])

  const canSave = onSave !== undefined
  React.useEffect(() => {
    if (!canSave) return
    return store.answer({
      save: () => {
        const { document: file } = store.store.get()
        if (!file || !callbacks.current.onSave) return false
        callbacks.current.onSave(file.text)
        return true
      },
    })
  }, [store, canSave])

  const givenWrap = givenSettings?.wordWrap
  React.useEffect(
    () =>
      store.answer({
        toggleWordWrap: () => {
          const isOff = store.store.get().settings.wordWrap === "off"
          setWordWrap({ given: givenWrap, value: isOff ? "on" : "off" })
          return true
        },
      }),
    [store, givenWrap]
  )

  return { store, document, text, lineCount, filename, language, settings }
}

// MARK: From code

/** Controls an editor from code. What is asked before the engine has loaded runs then. */
type CodeEditorActions = {
  focus: () => void
  /** Scrolls to a place and selects it. */
  reveal: (target: CodeRevealTarget, options?: CodeRevealOptions) => void
  run: (command: CodeEditorCommand) => void
  /** Where the person was in the file: carets, scroll and folds, as plain data. */
  getViewState: () => CodeEditorViewState | null
  setViewState: (state: CodeEditorViewState) => void
  /** The open file, to read and edit from code. Null until the engine has loaded. */
  readonly document: CodeDocument | null
}

type ActionEngine = Omit<CodeEditorActions, "document"> & {
  readonly document: CodeDocument
}

function useCodeEditorActions<Engine extends ActionEngine>(
  { store }: CodeEditorStore<Engine>,
  ref: React.Ref<CodeEditorActions> | undefined,
  /** Something was asked of an engine that isn't there. */
  onWait?: () => void
) {
  // Opening a file at a line is asked for before the editor is there.
  const waiting = React.useRef<((engine: Engine) => void)[]>([])
  React.useEffect(
    () =>
      store.subscribe(() => {
        const { engine } = store.get()
        if (!engine || waiting.current.length === 0) return
        const calls = waiting.current
        waiting.current = []
        for (const call of calls) call(engine)
      }),
    [store]
  )
  React.useImperativeHandle(ref, () => {
    const withEngine = (call: (engine: Engine) => void) => {
      const { engine, document: file } = store.get()
      if (engine && engine.document === file) call(engine)
      else {
        waiting.current.push(call)
        onWait?.()
      }
    }
    return {
      focus: () => withEngine((engine) => engine.focus()),
      reveal: (target, options) =>
        withEngine((engine) => engine.reveal(target, options)),
      run: (command) => withEngine((engine) => engine.run(command)),
      getViewState: () => store.get().engine?.getViewState() ?? null,
      setViewState: (state) =>
        withEngine((engine) => engine.setViewState(state)),
      get document() {
        return store.get().document
      },
    }
  }, [store, onWait])
}

export { useCodeEditorActions, useCodeEditorRoot }
export type { CodeEditorActions }
