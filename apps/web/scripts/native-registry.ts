// The pure parts of the native registry build, so they can be tested without
// touching the file system. See build-native-registry.mts. The web build
// (build-registry.mts) expands placeholders with the same functions.

import { twMerge } from "cn"
import {
  Node,
  type NoSubstitutionTemplateLiteral,
  Project,
  ScriptKind,
  type StringLiteral,
} from "ts-morph"

// The token modules, by their name in registry/fabricator. shadcn's CLI rewrites
// imports by a file's last path segment, so an installed module can't share one
// with a component or another lib.
const TOKEN_MODULES: Record<string, string> = {
  "css-object": "css-object",
  "surface-tint": "surface-tint",
  "color-roles": "color-roles",
  "syntax-colors": "syntax-colors",
  "chart-colors": "chart-colors",
  density: "density-scale",
  "type-scale": "type-scale",
  "density-variables": "density-variables",
  motion: "motion-speeds",
  loader: "loaders",
  typeface: "typeface",
  radius: "radius",
  "foundation-tokens": "foundation-tokens",
  "look-presets": "look-presets",
  look: "look",
  "native-theme": "native-theme",
  theme: "theme",
}

/** The installed path of a token module. */
export function getTokenFile(name: string) {
  const installed = TOKEN_MODULES[name]
  if (!installed) throw new Error(`Unknown token module: ${name}`)
  return `lib/fabricator/${installed}.ts`
}

/** Files every native theme installs from the shared tokens. */
export const SHARED_TOKEN_FILES = Object.keys(TOKEN_MODULES).map(getTokenFile)

const SHARED_LIB_FILES = [
  "attachment-model",
  "avatar-model",
  "bottom-nav-model",
  "command-model",
  "input-number-model",
  "theme-toggle-model",
  "menu-stagger-model",
  "delta-model",
  "bot-face-model",
  "bot-face-motion",
  "bot-face-acting",
  "bot-face-body",
  "bot-face-contour",
  "bot-face-eye-morph",
  "bot-face-marks",
  "bot-face-session",
  "color-model",
  "file-tree-model",
  "file-upload-model",
  "time-input-model",
  "time-wheel-model",
  "app-shell-model",
  "chat-input-model",
  "mention-model",
  "message-model",
  "questionnaire-model",
  "message-scroller-controls-model",
  "chat-input-commands-model",
  "chat-input-mentions-model",
  "spinner-model",
  "date-picker-model",
  "sidebar-model",
  "sound-recipes",
  "syntax-highlight-model",
  "video-player-model",
  "audio-player-model",
  "image-compare-model",
  "image-generation-model",
  "spring-model",
  "sweep-light",
  "sweep-model",
  "preview-rail-model",
  "rating-model",
  "folder-model",
  "toolbar-model",
  "device-model",
  "agent-status-model",
  "tool-call-model",
  "reasoning-model",
  "chat-component-model",
  "mcp-app-model",
  "chain-of-thought-model",
  "chain-of-thought-ai-sdk",
  "chain-of-thought-acp",
  "chain-of-thought-claude-agent",
  "chain-of-thought-codex",
  "thread-model",
  "local-thread",
  "thread-ai-sdk",
  "agent-ui-message",
  "agent-client",
  "todo-list-model",
  "file-diff-model",
  "test-results-model",
  "tool-approval-model",
  "chart-dial-model",
  "chart-particle-model",
  "chart-signal-map-model",
  "signal-map-land",
  "radio-glide-model",
  "input-type-model",
  "accordion-model",
  "toast-stack-model",
  "editor-model",
  "editor-transaction",
  "editor-input",
  "editor-commands",
  "editor-kit",
  "editor-store",
  "editor-native-content",
  "editor-table",
  "markdown-parse",
  "markdown-serialize",
  "markdown-stream",
  "message-actions-model",
  "citation-model",
  "context-window-model",
  "markdown-tree",
  "model-picker-model",
  "event-calendar-model",
  "palette-model",
  "canvas-agent-model",
  "canvas-agent-schema",
  "canvas-anchors",
  "canvas-arrange",
  "canvas-automation-model",
  "canvas-automation-svg",
  "canvas-base-kinds",
  "canvas-clipboard",
  "canvas-command-model",
  "canvas-controller",
  "canvas-diagram-model",
  "canvas-diagram-svg",
  "canvas-diff",
  "canvas-document",
  "canvas-drag",
  "canvas-edge-bends",
  "canvas-edge-model",
  "canvas-export-model",
  "canvas-format",
  "canvas-geometry",
  "canvas-glide",
  "canvas-guides",
  "canvas-history",
  "canvas-insert",
  "canvas-inspector-model",
  "canvas-json-canvas",
  "canvas-keyboard",
  "canvas-kit-model",
  "canvas-labels",
  "canvas-layout",
  "canvas-layout-dagre",
  "canvas-layout-flow",
  "canvas-layout-tree",
  "canvas-live-doc",
  "canvas-live-kit",
  "canvas-live-model",
  "canvas-markup-model",
  "canvas-marquee",
  "canvas-mermaid",
  "canvas-model",
  "canvas-node-meta",
  "canvas-outline",
  "canvas-picker-model",
  "canvas-route-index",
  "canvas-routing",
  "canvas-rules",
  "canvas-safety",
  "canvas-shades",
  "canvas-space",
  "canvas-stroke",
  "canvas-structure",
  "canvas-svg",
  "canvas-tool-model",
  "canvas-validation",
  "canvas-viewport",
  "canvas-whiteboard-model",
  "canvas-wireframe-elements",
  "canvas-wireframe-model",
  "canvas-wireframe-svg",
  "canvas-wireframe-tree",
  "canvas-wireframe-layout",
  "data-table-model",
  "kanban-model",
  "property-model",
  "property-types",
  "phone-model",
  "record-view-model",
  "event-calendar-recurrence",
  "event-calendar-loader",
  "timeline-axis-model",
  "resource-timeline-model",
  "chart-model",
  "chart-cartesian-model",
  "chart-line-model",
  "chart-bar-model",
  "chart-treemap-model",
  "chart-funnel-model",
  "chart-sankey-model",
  "chart-heat-calendar-model",
  "chart-status-bar-model",
  "chart-pie-model",
  "chart-radial-model",
  "chart-radar-model",
  "chart-composition-model",
  "chart-candlestick-model",
  "chart-bump-model",
  "hold-button-model",
  "slide-to-confirm-model",
  "password-strength-model",
  "stepper-model",
  "segmented-meter-model",
  "morph-island-model",
  "text-motion-model",
  "blueprint-model",
  "carousel-nav-model",
  "tracked-store",
  "controls-model",
  "control-gradient-model",
  "control-motion-model",
] as const

// React-only hooks the website and native share, from shared/hooks.
const SHARED_HOOK_FILES = [
  "use-data-table",
  "use-canvas",
  "use-controls",
  "use-event-calendar",
  "use-event-store",
  "use-resource-timeline",
  "use-bot-face-state",
  "use-kanban",
  "use-kanban-pages",
  "use-property-types",
  "use-delayed-save",
  "use-local-thread",
  "use-ai-sdk-thread",
  "use-agent-chat",
] as const

const SHARED_LIB_NAMES: ReadonlySet<string> = new Set(SHARED_LIB_FILES)

/**
 * Where a native item's file comes from. Most live in registry/native; the
 * token modules, the shared models and the shared hooks are the same files
 * the website compiles from, installed under lib/ and hooks/.
 */
export function getNativeSourcePath(filePath: string) {
  const tokenMatch = /^lib\/fabricator\/(.+)\.ts$/.exec(filePath)
  if (tokenMatch) {
    const source = Object.entries(TOKEN_MODULES).find(
      ([, installed]) => installed === tokenMatch[1]
    )
    if (!source) throw new Error(`Unknown token module: ${filePath}`)
    return `registry/fabricator/${source[0]}.ts`
  }
  const sharedLib = SHARED_LIB_FILES.find(
    (name) => filePath === `lib/${name}.ts`
  )
  if (sharedLib) return `registry/fabricator/shared/lib/${sharedLib}.ts`
  const sharedHook = SHARED_HOOK_FILES.find(
    (name) => filePath === `hooks/${name}.ts`
  )
  if (sharedHook) return `registry/fabricator/shared/hooks/${sharedHook}.ts`
  return `registry/native/${filePath}`
}

/** Points imports of the shared modules at their installed copies. */
export function rewriteSharedImports(source: string) {
  return source
    .replace(
      // The shared modules import each other relatively; installed, they
      // sit side by side under lib/, as the alias says.
      /from "\.\/([a-z0-9-]+)"/g,
      (match, name: string) =>
        SHARED_LIB_NAMES.has(name)
          ? `from "@/registry/native/lib/${name}"`
          : match
    )
    .replace(
      /@\/registry\/fabricator\/shared\/lib\//g,
      "@/registry/native/lib/"
    )
    .replace(
      /@\/registry\/fabricator\/shared\/hooks\//g,
      "@/registry/native/hooks/"
    )
    .replace(
      // A shared hook imports the libs as each website base installs them.
      /@\/registry\/bases\/__base__\/(lib|hooks|ui)\//g,
      "@/registry/native/$1/"
    )
    .replace(
      /@\/registry\/fabricator\/([a-z-]+)/g,
      (_match, name: string) =>
        `@/registry/native/${getTokenFile(name).replace(/\.ts$/, "")}`
    )
}

const PLACEHOLDER_PATTERN = /\bcn-[a-z][a-z0-9-]*/g

/** Markers the CLI resolves when an item is installed, so a build keeps them. */
const INSTALL_MARKERS = new Set([
  "cn-font-heading",
  "cn-logical-sides",
  "cn-menu-target",
  "cn-menu-translucent",
  "cn-rtl-flip",
])

/** Every placeholder left in a source, sorted. */
export function findPlaceholders(source: string) {
  return [...new Set(source.match(PLACEHOLDER_PATTERN) ?? [])].sort()
}

/**
 * Placeholders in a source with no rule. Check before compiling: the compiler
 * silently drops an unknown placeholder from a `cn()` or `cva()` argument.
 */
export function findUnstyledPlaceholders(
  source: string,
  styleMap: Record<string, unknown>
) {
  return findPlaceholders(source).filter((name) => !(name in styleMap))
}

type Literal = StringLiteral | NoSubstitutionTemplateLiteral

function isLiteral(node: Node | undefined): node is Literal {
  return (
    Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)
  )
}

function parseComponent(source: string) {
  return new Project({ useInMemoryFileSystem: true }).createSourceFile(
    "component.tsx",
    source,
    { scriptKind: ScriptKind.TSX }
  )
}

/** Swaps a literal's placeholders for their classes. Its own classes win. */
function expandLiteral(literal: Literal, styleMap: Record<string, string>) {
  const text = literal.getLiteralText()
  const names = new Set(
    text
      .split(/\s+/)
      .filter((name) => name in styleMap && !INSTALL_MARKERS.has(name))
  )
  if (names.size === 0) return
  const expanded = [...names].map((name) => styleMap[name]).join(" ")
  literal.setLiteralValue(
    twMerge(expanded, text)
      .split(/\s+/)
      .filter((name) => !names.has(name))
      .join(" ")
  )
}

/**
 * Expands the placeholders in every `cva()` literal, its base and its
 * variants. Run it before shadcn's style transform, which expands a
 * placeholder in the first cva that names it and strips it from the rest of
 * the file: right for one cva per part, but it blanks parts that share a class,
 * such as an input's two addons.
 */
export function expandCvaPlaceholders(
  source: string,
  styleMap: Record<string, string>
) {
  if (!source.includes("cva(")) return source
  const file = parseComponent(source)
  const literals: Literal[] = []
  file.forEachDescendant((node) => {
    if (!Node.isCallExpression(node)) return
    if (node.getExpression().getText() !== "cva") return
    const [base, config] = node.getArguments()
    if (isLiteral(base)) literals.push(base)
    if (!Node.isObjectLiteralExpression(config)) return
    const variants = config.getProperty("variants")
    if (!Node.isPropertyAssignment(variants)) return
    variants.forEachDescendant((child) => {
      if (isLiteral(child)) literals.push(child)
    })
  })
  for (const literal of literals) expandLiteral(literal, styleMap)
  return file.getFullText()
}

/**
 * Expands, where it stands, each placeholder shadcn's style transform can't
 * reach and leaves in place: one in a condition, in an object or in a prop
 * other than `className`. Run it on what the transform returns.
 */
export function expandLeftoverPlaceholders(
  compiled: string,
  styleMap: Record<string, string>
) {
  if (!findPlaceholders(compiled).some((name) => name in styleMap)) {
    return compiled
  }
  const file = parseComponent(compiled)
  const literals: Literal[] = []
  file.forEachDescendant((node) => {
    if (isLiteral(node)) literals.push(node)
  })
  for (const literal of literals) expandLiteral(literal, styleMap)
  return file.getFullText()
}

/** Assembles the per-component style maps, as style-fabricator.css is. */
export function assembleNativeStyleMap(parts: string[]) {
  return [
    "/* Generated from registry/styles/native/*.css by scripts/build-native-registry.mts. Do not edit. */",
    `.style-native {\n${parts.map((part) => part.trimEnd()).join("\n\n")}\n}`,
    "",
  ].join("\n")
}

const TEST_FILE = /\.test\.tsx?$/

/** A registry path for a native file, as the website's items write theirs. */
export function getPublishedPath(filePath: string) {
  if (TEST_FILE.test(filePath)) {
    throw new Error(`A test file can't be published: ${filePath}`)
  }
  return `registry/native/${filePath}`
}
