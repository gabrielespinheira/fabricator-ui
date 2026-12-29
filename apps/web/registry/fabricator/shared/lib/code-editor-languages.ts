// The grammars, each loaded the first time a file needs it. Names are Syntax
// Highlight's, so a chat's code fence and a file agree on what `sh` is.

import {
  foldService,
  type Language,
  LanguageDescription,
  LanguageSupport,
  LRLanguage,
} from "@codemirror/language"
import { languages } from "@codemirror/language-data"
import { EditorState, type Extension } from "@codemirror/state"

import {
  type CodeHighlighter,
  lineTokens,
  tokenSource,
  treeTokens,
} from "./code-editor-highlight"
import { createTreeHighlighters, getNodeTags } from "./code-editor-tokens"
import type { CodeLanguage } from "./code-editor-types"
import { getLanguageLabel, resolveLanguage } from "./syntax-language-model"

/** Syntax Highlight's names that the engine has under another. */
const NAMES: Record<string, string> = {
  markup: "HTML",
  bash: "Shell",
  docker: "Dockerfile",
  ini: "Properties files",
  csharp: "C#",
  cpp: "C++",
}

function findDescription(name: string) {
  return LanguageDescription.matchLanguageName(
    languages,
    NAMES[name] ?? name,
    false
  )
}

/** The grammars that aren't the engine's as they come. */
const LOADERS: Record<string, () => Promise<LanguageSupport>> = {
  // JavaScript's, which reads the comments and trailing commas that settings
  // files have, where the JSON one stops at them.
  json: async () => {
    const { javascriptLanguage } = await import("@codemirror/lang-javascript")
    return new LanguageSupport(
      javascriptLanguage.configure({ top: "SingleExpression" }, "json")
    )
  },
  markdown: async () => {
    const { markdown, markdownLanguage } =
      await import("@codemirror/lang-markdown")
    return markdown({
      base: markdownLanguage,
      extensions: { props: getNodeTags("markdown") },
      codeLanguages: (info) => {
        const name = info.split(/[\s{]/, 1)[0] ?? ""
        return findDescription(resolveLanguage(name) ?? name)
      },
    })
  },
}

/** A language's grammar, or null when the engine has none. */
async function loadCodeLanguage(name: string): Promise<LanguageSupport | null> {
  // A diff's lines keep their own language's colours, which only Syntax
  // Highlight's reader does.
  if (/^diff(?:-|$)/.test(name)) return null
  const support = await (LOADERS[name]?.() ?? findDescription(name)?.load())
  if (!support) return null
  const { language } = support
  if (!(language instanceof LRLanguage)) return support
  const tagged = language.configure({ props: getNodeTags(name) })
  return new LanguageSupport(tagged, support.support)
}

// MARK: Without a grammar

/** How a comment is written where no grammar says so. */
const COMMENTS: Record<string, { line?: string; block?: [string, string] }> = {
  svelte: { block: ["<!--", "-->"] },
  astro: { block: ["<!--", "-->"] },
  prisma: { line: "//" },
  makefile: { line: "#" },
  graphql: { line: "#" },
  ignore: { line: "#" },
  fish: { line: "#" },
}

/** Typing help for a language whose colours come from elsewhere. */
function getPlainSupport(name: string): Extension {
  const comment = COMMENTS[name]
  const commentTokens = comment && {
    line: comment.line,
    block: comment.block && { open: comment.block[0], close: comment.block[1] },
  }
  return [
    EditorState.languageData.of(() => [{ commentTokens }]),
    foldService.of(getIndentFold),
  ]
}

const getIndent = (text: string, tabSize: number) => {
  let columns = 0
  for (const character of text) {
    if (character === "\t") columns += tabSize - (columns % tabSize)
    else if (character === " ") columns += 1
    else return columns
  }
  // A blank line belongs to whatever is around it.
  return null
}

/** Folds the lines that are further in than this one, as VS Code does. */
function getIndentFold(state: EditorState, from: number, to: number) {
  const { doc, tabSize } = state
  const indent = getIndent(state.sliceDoc(from, to), tabSize)
  if (indent === null) return null
  let end = -1
  for (
    let number = doc.lineAt(from).number + 1;
    number <= doc.lines;
    number += 1
  ) {
    const line = doc.line(number)
    const inner = getIndent(line.text, tabSize)
    if (inner === null) continue
    if (inner <= indent) break
    end = line.to
  }
  return end === -1 ? null : { from: to, to: end }
}

// MARK: Loading

type LoadedLanguage = {
  /** As a person writes it: "TypeScript". */
  label: string
  /** The engine's grammar, when that is what reads the file. */
  language: Language | null
  extension: Extension
}

const PLAIN: LoadedLanguage = {
  label: getLanguageLabel(null),
  language: null,
  extension: getPlainSupport(""),
}

async function readLanguage(
  given: string,
  highlighter: CodeHighlighter | undefined
): Promise<LoadedLanguage> {
  const known = resolveLanguage(given)
  const name = known ?? given.trim().toLowerCase()
  if (highlighter?.reads(name)) {
    return {
      label: getLanguageLabel(given),
      language: null,
      extension: [
        tokenSource.of(lineTokens(await highlighter.load(name))),
        getPlainSupport(name),
      ],
    }
  }
  const support = await loadCodeLanguage(name)
  if (support) {
    const { language } = support
    const highlighters = createTreeHighlighters(language, name)
    return {
      label: known
        ? getLanguageLabel(given)
        : (findDescription(name)?.name ?? given),
      language,
      extension: [support, tokenSource.of(treeTokens(name, highlighters))],
    }
  }
  // Known by name, for its comments and folds, with nothing to colour it.
  if (!known && !(name in COMMENTS)) return PLAIN
  const prism = known ? await import("./code-editor-prism") : null
  return {
    label: getLanguageLabel(given),
    language: null,
    extension: [
      known && prism ? tokenSource.of(prism.prismTokens(known)) : [],
      getPlainSupport(name),
    ],
  }
}

type Loading = LoadedLanguage | Promise<LoadedLanguage>

const loaded = new WeakMap<object, Map<string, Loading>>()
const BUILT_IN = {}

/**
 * Everything a language brings: its colours, folding, indents, comments and
 * completions. The app's `highlighter` goes first, then the engine's grammars,
 * then Syntax Highlight's. One that is loaded comes back at once, so opening
 * another file shows it in the same frame.
 */
function loadLanguage(
  given: string | null,
  highlighter?: CodeHighlighter
): Loading {
  if (!given) return PLAIN
  const cache =
    loaded.get(highlighter ?? BUILT_IN) ?? new Map<string, Loading>()
  loaded.set(highlighter ?? BUILT_IN, cache)
  const known = cache.get(given)
  if (known) return known
  const loading = readLanguage(given, highlighter).then(
    (language) => {
      cache.set(given, language)
      return language
    },
    () => {
      // Offline, or a chunk that is gone: the text is still there to edit,
      // and the next file asks again.
      cache.delete(given)
      return PLAIN
    }
  )
  cache.set(given, loading)
  return loading
}

/**
 * A file's language by its name: of every language the engine knows, then of
 * those whose extension is their name (`.svelte`, or what `highlighter` reads).
 */
function findFileLanguage(filename: string, highlighter?: CodeHighlighter) {
  const name = filename.split(/[\\/]/).pop() ?? ""
  const found = LanguageDescription.matchFilename(languages, name)
  if (found) return found.name.toLowerCase()
  const extension = /\.(\w+)$/.exec(name)?.[1]?.toLowerCase()
  if (!extension) return null
  return extension in COMMENTS || highlighter?.reads(extension)
    ? extension
    : null
}

// MARK: The list

/** The engine's languages under the name and label a file of theirs shows. */
const LISTED = new Map<string, CodeLanguage>()

function getListed(): ReadonlyMap<string, CodeLanguage> {
  if (LISTED.size > 0) return LISTED
  const names = new Map(Object.entries(NAMES).map(([name, own]) => [own, name]))
  for (const description of languages) {
    const name = names.get(description.name) ?? description.name.toLowerCase()
    LISTED.set(name, {
      name,
      label: resolveLanguage(name) ? getLanguageLabel(name) : description.name,
      keywords: [...description.alias, ...description.extensions],
    })
  }
  return LISTED
}

const isRare = ({ name }: CodeLanguage) =>
  name !== "text" && resolveLanguage(name) === null

/**
 * Every language a file can be read in: the engine's, Syntax Highlight's own,
 * and those `highlighter` brings. By label, after the ones most files are in,
 * which are those Syntax Highlight knows.
 */
function getLanguages(highlighter?: CodeHighlighter): CodeLanguage[] {
  const others = Object.keys(COMMENTS).filter(
    (name) => resolveLanguage(name) !== null || highlighter?.reads(name)
  )
  return [
    { name: "text", label: getLanguageLabel(null), keywords: ["txt"] },
    ...getListed().values(),
    ...others.map((name) => ({
      name,
      label: getLanguageLabel(name),
      keywords: [],
    })),
  ].sort(
    (a, b) =>
      Number(isRare(a)) - Number(isRare(b)) ||
      a.label.localeCompare(b.label, "en")
  )
}

export { findFileLanguage, getLanguages, loadCodeLanguage, loadLanguage }
export type { LoadedLanguage }
