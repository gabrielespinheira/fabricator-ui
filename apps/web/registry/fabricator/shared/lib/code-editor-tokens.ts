// What each piece of code is, for the editor's colours. The engine's grammars
// name things their own way (`definition(propertyName)`); here each name
// becomes one of Syntax Highlight's kinds, so a file in the editor and the same
// file in a chat look alike. A few rules read the text itself, for what a
// grammar doesn't say: a call, a name whose casing makes it a type.

import { type Language, languageDataProp } from "@codemirror/language"
import type { NodeType, Tree } from "@lezer/common"
import {
  type Highlighter,
  highlightTree,
  styleTags,
  type Tag,
  tagHighlighter,
  tags as t,
} from "@lezer/highlight"

import {
  getNameKind,
  isTypedLanguage,
  type SyntaxTokenKind,
} from "./syntax-language-model"

/** A run of characters that look alike, at offsets into the text. */
type CodeToken = {
  from: number
  to: number
  kind: SyntaxTokenKind
  isStrong: boolean
  isEmphasis: boolean
}

// MARK: Rules

/** `name` is an identifier, which the language's word rules look at. */
type TagKind = SyntaxTokenKind | "name" | "strong" | "emphasis"

type TagRules = readonly (readonly [TagKind, ...Tag[]])[]

/** Tried in order where a word starts, so each needs the `y` flag. */
type WordRules = readonly (readonly [SyntaxTokenKind, RegExp])[]

type LanguageRules = {
  /** The grammar's nodes that need another tag than the one they come with. */
  nodes?: Parameters<typeof styleTags>[0]
  tags?: TagRules
  /** For names, and for text the grammar said nothing about. */
  words?: WordRules
  /** Which symbols the grammar left alone are punctuation. Default: all. */
  symbols?: RegExp
  /** A capitalised name is a type, a SCREAMING_CASE one a constant. */
  isTyped?: boolean
  /** Text rather than code: what the grammar left alone stays plain. */
  isProse?: boolean
  /** `"a": 1` names a value, as `a: 1` does. */
  hasStringKeys?: boolean
  /**
   * Stretches read by their words alone, whatever the grammar made of them:
   * Tailwind's `@apply`, which CSS grammars trip over.
   */
  region?: { pattern: RegExp; kind: SyntaxTokenKind; words: WordRules }
}

const BASE_TAGS: TagRules = [
  ["comment", t.comment],
  ["keyword", t.keyword, t.modifier, t.self, t.null, t.annotation, t.meta],
  ["string", t.string, t.character, t.attributeValue, t.escape],
  ["string", t.docString, t.monospace],
  ["constant", t.literal, t.number, t.bool, t.atom, t.unit, t.color],
  ["constant", t.constant(t.name), t.constant(t.variableName)],
  ["regex", t.regexp],
  ["type", t.typeName, t.className, t.namespace],
  ["function", t.function(t.variableName), t.function(t.propertyName)],
  ["function", t.function(t.definition(t.variableName)), t.macroName],
  ["function", t.function(t.definition(t.propertyName))],
  ["name", t.name, t.variableName, t.propertyName, t.labelName],
  ["property", t.definition(t.propertyName)],
  ["tag", t.tagName],
  ["attribute", t.attributeName],
  ["operator", t.operator],
  ["punctuation", t.punctuation, t.processingInstruction, t.documentMeta],
  ["inserted", t.inserted],
  ["deleted", t.deleted],
  ["heading", t.heading],
  ["link", t.link, t.url],
  ["strong", t.strong],
  ["emphasis", t.emphasis],
]

const CALL = /[\p{L}_$][\w$]*(?=\s*\()/uy
const LOWER_CALL = /[\p{Ll}_][\w]*(?=\s*(?:::\s*<|\())/uy

/** `run = (a) => …`, `run: (a) => …` and `run<T>(a)`: names of functions. */
const FUNCTION_NAME =
  /[\p{L}_$][\w$]*(?=\s*[=:]\s*(?:async\s*)?(?:function\b|(?:\((?:[^()]|\([^()]{0,200}\)){0,400}\)|[a-z_$][\w$]*)\s*=>)|<(?:[^<>()]|<[^<>]{0,200}>){0,200}>\s*\()/uy

const SCRIPT_WORDS: WordRules = [
  [
    "keyword",
    /(?:undefined|satisfies|as|from|of)\b(?!\s*[:=(,.])|undefined\b/y,
  ],
  ["function", CALL],
  ["function", FUNCTION_NAME],
]

const TYPESCRIPT: LanguageRules = {
  isTyped: true,
  hasStringKeys: true,
  // A key looks like any other name; the ones in quotes don't.
  tags: [["name", t.definition(t.propertyName)]],
  words: [
    ["keyword", /type\b(?=\s+[\w{*])/y],
    ["type", /(?:console|Array|Function|Promise)\b/y],
    ...SCRIPT_WORDS,
  ],
}

const TSX: LanguageRules = {
  ...TYPESCRIPT,
  // `<Card.Header>` is a component, `<div>` a tag.
  tags: [
    ["name", t.definition(t.propertyName), t.tagName],
    ["tag", t.standard(t.tagName)],
  ],
}

const CSS_WORDS: WordRules = [
  ["property", /[-\w]+(?=\s*:)/y],
  ["function", /[-\w]+(?=\()/y],
]

const CSS: LanguageRules = {
  nodes: {
    Callee: t.function(t.variableName),
    "AttributeSelector!": t.tagName,
    "ChildOp SiblingOp UniversalSelector": t.tagName,
    "PseudoClassSelector/:": t.tagName,
    "ClassSelector/. IdSelector/#": t.tagName,
    NestingSelector: t.keyword,
  },
  tags: [
    ["property", t.propertyName],
    ["variable", t.special(t.variableName)],
    ["tag", t.className, t.labelName, t.namespace, t.constant(t.className)],
    ["plain", t.atom, t.number, t.color, t.unit],
  ],
  words: CSS_WORDS,
  symbols: /[(){};:,*/+-]/,
  region: {
    pattern: /@[\w-]+[^;{}]*/g,
    kind: "keyword",
    words: [
      ["string", /"[^"]*"|'[^']*'/y],
      ["punctuation", /[(){};:,]/y],
      ...CSS_WORDS,
    ],
  },
}

/** What Syntax Highlight knows as a command, of what people run most. */
const SHELL_COMMANDS =
  /(?<![-\w./])(?:awk|bash|cargo|cat|chmod|chown|cp|curl|cut|date|df|diff|dirname|docker|du|env|file|find|git|grep|gzip|head|host|hostname|id|import|install|ip|jobs|join|kill|less|link|ln|ls|make|man|mkdir|more|mount|mv|node|open|paste|ping|pnpm|npm|ps|rm|rmdir|rsync|scp|sed|service|sh|sleep|sort|split|ssh|stat|su|sudo|sum|sync|tail|tar|tee|time|touch|tr|uname|uniq|unzip|users|wait|watch|wc|wget|which|who|whoami|write|xargs|yarn|yes|zip|zsh)(?=[\s;|&)]|$)/my

const SHELL_BUILTINS =
  /(?<![-\w./])(?:alias|bind|break|builtin|cd|command|continue|declare|echo|eval|exec|exit|export|getopts|hash|help|let|local|printf|pwd|read|readonly|return|set|shift|shopt|source|test|times|trap|type|typeset|ulimit|umask|unalias|unset)(?=[\s;|&)]|$)/my

const PYTHON_BUILTINS =
  /(?:abs|all|any|bin|bool|bytearray|bytes|callable|chr|classmethod|compile|complex|delattr|dict|dir|divmod|enumerate|eval|file|filter|float|format|frozenset|getattr|globals|hasattr|hash|help|hex|id|input|int|isinstance|issubclass|iter|len|list|locals|map|max|memoryview|min|next|object|oct|open|ord|pow|property|range|repr|reversed|round|set|setattr|slice|sorted|staticmethod|str|sum|super|tuple|type|vars|zip)\b/y

const RUST_PRIMITIVES =
  /(?:bool|char|f32|f64|i8|i16|i32|i64|i128|isize|str|u8|u16|u32|u64|u128|usize|Self)\b/y

const GO_BUILTINS =
  /(?:append|cap|clear|close|complex|copy|delete|imag|len|make|max|min|new|panic|print|println|real|recover)(?=\()/y

const SHELL_WORDS: WordRules = [
  [
    "keyword",
    /(?<![-\w./])(?:case|do|done|elif|else|esac|fi|for|function|if|in|select|then|until|while)(?=[\s;|&)]|$)/my,
  ],
  ["variable", /-{1,2}\w+(?=[=\s)]|$)/my],
  ["variable", /\w+(?=\+?=)/y],
  ["type", SHELL_BUILTINS],
  ["function", SHELL_COMMANDS],
]

const SHELL: LanguageRules = {
  symbols: /[()[\]{};|&<>=!]/,
  tags: [
    ["variable", t.definition(t.variableName), t.special(t.variableName)],
    ["name", t.standard(t.variableName), t.keyword, t.attributeName],
    ["comment", t.meta],
  ],
  words: SHELL_WORDS,
  // `$(…)`, also inside a string, where the grammar only sees the string.
  region: {
    pattern: /(?<!^[\t ]*#.*)\$\((?:[^()]|\([^()]*\))*\)/gm,
    kind: "variable",
    words: [
      ["string", /"[^"]*"|'[^']*'/y],
      ["punctuation", /[[\]{};|&<>=!\\]/y],
      ...SHELL_WORDS,
    ],
  },
}

const LANGUAGES: Record<string, LanguageRules> = {
  typescript: TYPESCRIPT,
  tsx: TSX,
  javascript: {
    isTyped: true,
    hasStringKeys: true,
    words: SCRIPT_WORDS,
  },
  jsx: {
    ...TSX,
    tags: [
      ["name", t.tagName],
      ["tag", t.standard(t.tagName)],
    ],
  },
  json: { hasStringKeys: true },
  css: CSS,
  scss: CSS,
  less: CSS,
  markdown: {
    isProse: true,
    nodes: {
      "InlineCode/...": t.monospace,
      ListMark: t.keyword,
      HardBreak: t.content,
      "CodeInfo LinkLabel": t.content,
    },
  },
  python: {
    isTyped: true,
    // Prism names only what is defined; a call is as plain as any name.
    nodes: { "Decorator/At Decorator/VariableName": t.punctuation },
    tags: [
      ["constant", t.null],
      ["name", t.function(t.variableName), t.function(t.propertyName)],
    ],
    words: [
      ["type", PYTHON_BUILTINS],
      ["keyword", /(?:match|print|exec)\b/y],
    ],
  },
  rust: {
    isTyped: true,
    nodes: {
      "MetaItem!": t.attributeName,
      '"#" AttributeItem/"[" AttributeItem/"]"': t.attributeName,
      'InnerAttribute/"!" InnerAttribute/"[" InnerAttribute/"]"':
        t.attributeName,
    },
    tags: [
      ["name", t.typeName, t.namespace],
      ["name", t.function(t.variableName), t.function(t.propertyName)],
    ],
    words: [
      ["keyword", RUST_PRIMITIVES],
      ["type", /\p{Ll}\w*(?=::(?!<))/uy],
      ["function", LOWER_CALL],
    ],
  },
  go: {
    isTyped: true,
    tags: [
      ["constant", t.null],
      ["name", t.typeName, t.function(t.variableName)],
      ["name", t.function(t.propertyName)],
    ],
    words: [
      ["type", GO_BUILTINS],
      [
        "type",
        /(?:any|bool|byte|comparable|complex64|complex128|error|float32|float64|int|int8|int16|int32|int64|rune|string|uint|uint8|uint16|uint32|uint64|uintptr)\b/y,
      ],
      ["function", CALL],
    ],
  },
  swift: {
    isTyped: true,
    words: [
      [
        "keyword",
        /(?:self|Self|super|async|await|init|deinit|default|left|right|throws|rethrows|some|any|weak|unowned|lazy|override|convenience|required|final|mutating|indirect)\b/y,
      ],
      ["function", LOWER_CALL],
    ],
  },
  bash: SHELL,
  yaml: {
    symbols: /[[\]{},]/,
    nodes: {
      BlockLiteralContent: t.string,
      BlockLiteralHeader: t.punctuation,
      Literal: t.content,
    },
    tags: [["constant", t.null]],
  },
  toml: {
    tags: [["name", t.atom]],
    words: [
      ["constant", /(?:true|false)\b/y],
      ["property", /[-\w]+(?=[-.\w]*\s*=)/y],
      ["type", /[-\w]+(?=[-."'\w]*\]+[\t ]*(?:#.*)?$)/my],
    ],
  },
}

/** The language's own rules, or none. */
function getRules(language: string): LanguageRules {
  return LANGUAGES[language] ?? { isTyped: isTypedLanguage(language) }
}

function createHighlighter(
  rules: TagRules,
  scope?: (type: NodeType) => boolean
): Highlighter {
  const map = new Map<Tag, TagKind>()
  // The later rules win, so a language's own come after the base ones.
  for (const [kind, ...tags] of [...BASE_TAGS, ...rules]) {
    for (const tag of tags) map.set(tag, kind)
  }
  const { style } = tagHighlighter(
    Array.from(map, ([tag, kind]) => ({ tag, class: kind }))
  )
  return { style, scope }
}

/** The grammars that are found inside others, by the name of their top node. */
const NESTED: Record<string, string> = {
  Script: "javascript",
  StyleSheet: "css",
}

/** The tags our rules need on a grammar's nodes, to configure it with. */
function getNodeTags(name: string) {
  const { nodes } = getRules(name)
  return nodes ? [styleTags(nodes)] : []
}

/** The kinds of a language's own code, and of the languages inside it. */
function createTreeHighlighters(language: Language, name: string) {
  const isOwn = (type: NodeType) =>
    type.prop(languageDataProp) === language.data
  return [
    createHighlighter(getRules(name).tags ?? [], isOwn),
    ...Object.entries(NESTED).map(([top, nested]) =>
      createHighlighter(
        getRules(nested).tags ?? [],
        (type) => !isOwn(type) && type.name === top
      )
    ),
    createHighlighter([], (type) => !isOwn(type) && !(type.name in NESTED)),
  ]
}

// MARK: Reading

/** What holds other pieces, and colours them too. */
const CONTAINERS = ["heading", "string", "link"] as const

type Look = Omit<CodeToken, "from" | "to" | "kind"> & {
  kind: Exclude<TagKind, "strong" | "emphasis">
}

/** What each list of names comes to: a file has some dozens, over and over. */
const looks = new Map<string, Look>()

function getLook(classes: string) {
  const look = looks.get(classes) ?? readClasses(classes)
  looks.set(classes, look)
  return look
}

/** A run's kind from its nodes' names, the outer ones first. */
function readClasses(classes: string): Look {
  const names = classes.split(" ") as TagKind[]
  const isStrong = names.includes("strong")
  const isEmphasis = names.includes("emphasis")
  const kinds = names.filter(
    (name) => name !== "strong" && name !== "emphasis"
  ) as Look["kind"][]
  const container = CONTAINERS.find((name) => kinds.includes(name))
  const last = kinds.at(-1) ?? "plain"
  // A heading's own `#` stays apart from its words.
  const isMark = last === "punctuation" && kinds.length === 2
  const kind =
    container && !(container === "heading" && isMark) ? container : last
  return { kind, isStrong, isEmphasis }
}

type TreeSource = {
  tree: Tree
  slice: (from: number, to: number) => string
  /** The resolved language name, as Syntax Highlight has it. */
  language: string
  highlighters: readonly Highlighter[]
}

/** How far before the first token a region that covers it may start. */
const REGION_REACH = 2000

const WORD_OR_SYMBOL = /[\p{L}\p{N}_$][\p{L}\p{N}_$]*|[^\s\p{L}\p{N}_$]/gu
/** Where a name may hold a hyphen: CSS, a shell. */
const KEBAB_OR_SYMBOL =
  /-*[\p{L}\p{N}_$][-\p{L}\p{N}_$]*|"[^"\n]*"|'[^'\n]*'|\S/gu
const HAS_HYPHENS = new Set(["css", "scss", "less", "bash", "toml", "ini"])

/** The tokens between two offsets, in order. Plain text is left out. */
function readTreeTokens(
  { tree, slice, language, highlighters }: TreeSource,
  from: number,
  to: number
): CodeToken[] {
  const tokens: CodeToken[] = []
  const rules = getRules(language)
  const { isTyped, isProse, region } = rules
  // Rules look back and ahead, past what is asked for.
  const start = Math.max(0, from - (region ? REGION_REACH : 0))
  const text = slice(start, to + 200)

  const pattern = HAS_HYPHENS.has(language) ? KEBAB_OR_SYMBOL : WORD_OR_SYMBOL

  const add = (
    tokenFrom: number,
    tokenTo: number,
    kind: SyntaxTokenKind,
    isStrong = false,
    isEmphasis = false
  ) => {
    const last = tokens.at(-1)
    if (
      last?.to === tokenFrom &&
      last.kind === kind &&
      last.isStrong === isStrong &&
      last.isEmphasis === isEmphasis
    ) {
      last.to = tokenTo
    } else {
      tokens.push({ from: tokenFrom, to: tokenTo, kind, isStrong, isEmphasis })
    }
  }

  const getWordKind = (
    at: number,
    word: string,
    words: WordRules
  ): SyntaxTokenKind => {
    const kind = words.find(([, pattern]) => {
      pattern.lastIndex = at - start
      return pattern.test(text)
    })?.[0]
    if (kind) return kind
    if (!/^-*[\p{L}\p{N}_$]/u.test(word)) {
      if (words === region?.words) return "plain"
      return !rules.symbols || rules.symbols.test(word)
        ? "punctuation"
        : "plain"
    }
    return isTyped && /^\p{Lu}/u.test(word) ? getNameKind(word) : "plain"
  }

  /** Names, and text the grammar said nothing about, by its words. */
  const addWords = (
    wordsFrom: number,
    wordsTo: number,
    words = rules.words ?? [],
    rest: SyntaxTokenKind = "plain"
  ) => {
    if (isProse || wordsFrom >= wordsTo) return
    const part = text.slice(wordsFrom - start, wordsTo - start)
    for (const match of part.matchAll(pattern)) {
      const at = wordsFrom + match.index
      const kind = getWordKind(at, match[0], words)
      const shown = kind === "plain" ? rest : kind
      if (shown !== "plain") add(at, at + match[0].length, shown)
    }
  }

  /** Whether a string is what names a value: `{ "a": 1 }`, not `b ? "a" : 1`. */
  const isKey = (keyFrom: number, keyTo: number) =>
    /^\s*:/.test(text.slice(keyTo - start, keyTo - start + 20)) &&
    /(?:^|[\n,{])[\t ]*$/.test(
      text.slice(Math.max(0, keyFrom - start - 80), keyFrom - start)
    )

  const addTree = (treeFrom: number, treeTo: number) => {
    let at = treeFrom
    highlightTree(
      tree,
      highlighters,
      (tokenFrom, tokenTo, classes) => {
        const { kind, isStrong, isEmphasis } = getLook(classes)
        // A name joins the text around it, whose rules may need it whole.
        if (kind === "name") return
        addWords(at, tokenFrom)
        at = tokenTo
        const shown =
          kind === "string" && rules.hasStringKeys && isKey(tokenFrom, tokenTo)
            ? "property"
            : kind
        if (shown !== "plain" || isStrong || isEmphasis) {
          add(tokenFrom, tokenTo, shown, isStrong, isEmphasis)
        }
      },
      treeFrom,
      treeTo
    )
    addWords(at, treeTo)
  }

  let at = from
  if (region) {
    for (const match of text.matchAll(region.pattern)) {
      const regionFrom = Math.max(from, start + match.index)
      const regionTo = Math.min(to, start + match.index + match[0].length)
      if (regionTo <= at) continue
      if (regionFrom >= to) break
      addTree(at, regionFrom)
      addWords(regionFrom, regionTo, region.words, region.kind)
      at = regionTo
    }
  }
  addTree(at, to)
  return tokens
}

export { createTreeHighlighters, getNodeTags, readTreeTokens }
export type { CodeToken }
