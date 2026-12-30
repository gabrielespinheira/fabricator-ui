// What Syntax Highlight calls things, without the grammars that read them:
// a token's kinds, and a language by its name, its aliases, its files and its
// label. The Code Editor starts from this alone, and Syntax Highlight's reader
// (syntax-highlight-model, with Prism's grammars) builds on it.

// --- Tokens ------------------------------------------------------------------

export const SYNTAX_TOKEN_KINDS = [
  "plain",
  "comment",
  "keyword",
  "string",
  "constant",
  "function",
  "type",
  "tag",
  "attribute",
  "property",
  "variable",
  "regex",
  "operator",
  "punctuation",
  "inserted",
  "deleted",
  "heading",
  "link",
] as const

export type SyntaxTokenKind = (typeof SYNTAX_TOKEN_KINDS)[number]

export type SyntaxToken = {
  content: string
  kind: SyntaxTokenKind
  /** Markdown's **bold**. */
  isStrong: boolean
  /** Markdown's _italic_. */
  isEmphasis: boolean
}

export type SyntaxLineDiff = "inserted" | "deleted"

export type SyntaxLine = {
  tokens: SyntaxToken[]
  /** Set on a diff's added and removed lines. */
  diff: SyntaxLineDiff | null
}

// Languages where a bare PascalCase name is a type and a SCREAMING_CASE one
// a constant. Prism only spots types after keywords like `class` or `new`.
const TYPED_LANGUAGES = new Set([
  "javascript",
  "jsx",
  "typescript",
  "tsx",
  "java",
  "kotlin",
  "swift",
  "csharp",
  "go",
  "rust",
  "c",
  "cpp",
  "python",
  "php",
  "ruby",
])

const SCREAMING_CASE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$|^[A-Z][A-Z0-9]{2,}$/

/** Whether casing tells a type or a constant from other names in a language. */
export function isTypedLanguage(language: string) {
  return TYPED_LANGUAGES.has(language)
}

/** What a capitalised name is, by its casing. */
export function getNameKind(name: string): SyntaxTokenKind {
  return SCREAMING_CASE.test(name) ? "constant" : "type"
}

// --- Languages ---------------------------------------------------------------

/**
 * The languages every install reads, each with its other names. A test holds
 * them to what the grammars register.
 */
const LANGUAGE_NAMES: Record<string, readonly string[]> = {
  bash: [
    "sh",
    "shell",
    "zsh",
    "console",
    "terminal",
    "shellscript",
    "env",
    "dotenv",
  ],
  clike: [],
  c: [],
  cpp: [],
  csharp: ["cs", "dotnet"],
  css: [],
  diff: [],
  docker: ["dockerfile", "containerfile"],
  go: [],
  graphql: [],
  ignore: ["gitignore", "hgignore", "npmignore"],
  ini: [],
  java: [],
  json: ["webmanifest", "jsonc", "json5"],
  kotlin: ["kt", "kts"],
  lua: [],
  makefile: [],
  markup: ["html", "mathml", "svg"],
  xml: ["ssml", "atom", "rss"],
  markdown: ["md", "mdx"],
  "markup-templating": [],
  php: [],
  python: ["py", "python3"],
  regex: [],
  ruby: ["rb"],
  rust: ["rs"],
  scss: [],
  sql: [],
  swift: [],
  toml: [],
  javascript: ["js", "mjs", "cjs"],
  jsx: [],
  typescript: ["ts", "mts", "cts"],
  tsx: [],
  yaml: ["yml"],
}

/** Every name and alias, to the language it stands for. */
const LANGUAGES = new Map(
  Object.entries(LANGUAGE_NAMES).flatMap(([name, aliases]) =>
    [name, ...aliases].map((alias) => [alias, name] as const)
  )
)

/** Adds a name for a language: what `registerLanguage` does for its grammar's. */
export function registerLanguageName(name: string, language: string) {
  LANGUAGES.set(name, language)
}

export const DIFF_PREFIX = "diff-"

// Prism's own names for no highlighting.
const PLAIN_TEXT = new Set(["plain", "plaintext", "text", "txt"])

/** The registered language a name or alias stands for, or null. */
export function resolveLanguage(language?: string | null): string | null {
  if (!language) return null
  const name = language.trim().toLowerCase()
  if (name.startsWith(DIFF_PREFIX)) {
    const inner = resolveLanguage(name.slice(DIFF_PREFIX.length))
    return inner ? `${DIFF_PREFIX}${inner}` : "diff"
  }
  return PLAIN_TEXT.has(name) ? null : (LANGUAGES.get(name) ?? null)
}

// File names, then extensions, and the language each one is.
const FILE_NAMES: Record<string, string> = {
  dockerfile: "docker",
  containerfile: "docker",
  makefile: "makefile",
  gnumakefile: "makefile",
  ".gitignore": "ignore",
  ".npmignore": "ignore",
  ".dockerignore": "ignore",
  ".prettierignore": "ignore",
  ".eslintignore": "ignore",
  ".env": "bash",
  ".bashrc": "bash",
  ".zshrc": "bash",
  ".editorconfig": "ini",
  ".npmrc": "ini",
}

const EXTENSIONS: Record<string, string> = {
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  tsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  json: "json",
  jsonc: "json",
  json5: "json",
  webmanifest: "json",
  css: "css",
  scss: "scss",
  html: "markup",
  htm: "markup",
  xml: "markup",
  svg: "markup",
  plist: "markup",
  md: "markdown",
  mdx: "markdown",
  markdown: "markdown",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  ini: "ini",
  cfg: "ini",
  conf: "ini",
  py: "python",
  rb: "ruby",
  go: "go",
  rs: "rust",
  java: "java",
  kt: "kotlin",
  kts: "kotlin",
  swift: "swift",
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  cs: "csharp",
  php: "php",
  sql: "sql",
  graphql: "graphql",
  gql: "graphql",
  lua: "lua",
  diff: "diff",
  patch: "diff",
  dockerfile: "docker",
}

/** The language a file is written in, from its name, or null. */
export function getLanguageFromFilename(filename: string) {
  const name = filename.split(/[\\/]/).pop()?.toLowerCase() ?? ""
  if (name in FILE_NAMES) return FILE_NAMES[name]
  if (name.startsWith(".env")) return "bash"
  const extension = name.includes(".") ? name.split(".").pop() : undefined
  return (extension && EXTENSIONS[extension]) || null
}

/**
 * The language to read code in: the one given, else the file's. A diff of a
 * file is read in that file's language, so its lines keep their colours.
 */
export function getCodeLanguage(language?: string, filename?: string) {
  const fileLanguage = filename ? getLanguageFromFilename(filename) : null
  if (language === "diff" && fileLanguage && fileLanguage !== "diff") {
    return `${DIFF_PREFIX}${fileLanguage}`
  }
  return language ?? fileLanguage
}

const LABELS: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  mts: "TypeScript",
  cts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
  jsx: "JSX",
  json: "JSON",
  jsonc: "JSON",
  json5: "JSON5",
  css: "CSS",
  scss: "SCSS",
  html: "HTML",
  markup: "HTML",
  xml: "XML",
  svg: "SVG",
  md: "Markdown",
  markdown: "Markdown",
  mdx: "MDX",
  sh: "Shell",
  shell: "Shell",
  bash: "Bash",
  zsh: "Zsh",
  console: "Terminal",
  terminal: "Terminal",
  env: "Env",
  dotenv: "Env",
  yml: "YAML",
  yaml: "YAML",
  toml: "TOML",
  ini: "INI",
  py: "Python",
  python: "Python",
  rb: "Ruby",
  ruby: "Ruby",
  go: "Go",
  rs: "Rust",
  rust: "Rust",
  java: "Java",
  kt: "Kotlin",
  kotlin: "Kotlin",
  swift: "Swift",
  c: "C",
  cpp: "C++",
  cs: "C#",
  csharp: "C#",
  php: "PHP",
  sql: "SQL",
  graphql: "GraphQL",
  lua: "Lua",
  diff: "Diff",
  docker: "Dockerfile",
  dockerfile: "Dockerfile",
  makefile: "Makefile",
  ignore: "Ignore",
  gitignore: "Ignore",
}

/** A language's name as people write it: "TypeScript", "C#", "Plain text". */
export function getLanguageLabel(language?: string | null) {
  if (!language) return "Plain text"
  const name = language.trim().toLowerCase()
  const key = name.startsWith(DIFF_PREFIX) ? "diff" : name
  const label = key in LABELS ? LABELS[key] : undefined
  if (label !== undefined) return label
  if (PLAIN_TEXT.has(name)) return "Plain text"
  return name.charAt(0).toUpperCase() + name.slice(1)
}
