// Shared by the docs, galleries and demo explorers.
export const COMPONENT_GROUPS = [
  "Basics",
  "App Shell",
  "Layout",
  "Forms",
  "Charts",
  "AI",
  "Advanced",
] as const

export function isComponentPage(url: string) {
  return url.startsWith("/docs/components/")
}

export type ComponentGroup = (typeof COMPONENT_GROUPS)[number]

const GROUP_BY_SLUG: Record<string, ComponentGroup> = {
  // Basics
  avatar: "Basics",
  badge: "Basics",
  button: "Basics",
  checkbox: "Basics",
  "dropdown-menu": "Basics",
  kbd: "Basics",
  progress: "Basics",
  resizable: "Basics",
  "scroll-area": "Basics",
  separator: "Basics",
  spinner: "Basics",
  table: "Basics",
  tabs: "Basics",
  text: "Basics",
  toggle: "Basics",
  // App Shell
  "app-shell": "App Shell",
  "app-nav": "App Shell",
  sidebar: "App Shell",
  "tab-strip": "App Shell",
  "theme-toggle": "App Shell",
  "user-menu": "App Shell",
  "workspace-switcher": "App Shell",
  // Layout
  accordion: "Layout",
  alert: "Layout",
  "alert-dialog": "Layout",
  "aspect-ratio": "Layout",
  breadcrumb: "Layout",
  card: "Layout",
  carousel: "Layout",
  collapsible: "Layout",
  command: "Layout",
  "context-menu": "Layout",
  dialog: "Layout",
  drawer: "Layout",
  empty: "Layout",
  "hover-card": "Layout",
  item: "Layout",
  "navigation-menu": "Layout",
  pagination: "Layout",
  popover: "Layout",
  "preview-rail": "Layout",
  sheet: "Layout",
  skeleton: "Layout",
  stepper: "Layout",
  toast: "Layout",
  toolbar: "Layout",
  tooltip: "Layout",
  trace: "Layout",
  // Forms
  "button-group": "Forms",
  calendar: "Forms",
  "color-picker": "Forms",
  combobox: "Forms",
  "date-picker": "Forms",
  "emoji-picker": "Forms",
  field: "Forms",
  "file-upload": "Forms",
  "hold-button": "Forms",
  input: "Forms",
  "input-group": "Forms",
  "input-otp": "Forms",
  label: "Forms",
  "multi-select": "Forms",
  "password-strength": "Forms",
  "radio-group": "Forms",
  rating: "Forms",
  select: "Forms",
  "slide-to-confirm": "Forms",
  slider: "Forms",
  switch: "Forms",
  textarea: "Forms",
  "time-input": "Forms",
  "toggle-group": "Forms",
  // Charts
  "area-chart": "Charts",
  "bar-chart": "Charts",
  "bump-chart": "Charts",
  "candlestick-chart": "Charts",
  "composition-chart": "Charts",
  delta: "Charts",
  "donut-chart": "Charts",
  "funnel-chart": "Charts",
  "heat-calendar": "Charts",
  "instrument-dial": "Charts",
  "line-chart": "Charts",
  "particle-chart": "Charts",
  "pie-chart": "Charts",
  "radar-chart": "Charts",
  "radial-chart": "Charts",
  "sankey-chart": "Charts",
  "segmented-meter": "Charts",
  "signal-map": "Charts",
  "status-bar": "Charts",
  treemap: "Charts",
  // AI
  "agent-chat": "AI",
  attachment: "AI",
  "bot-face": "AI",
  "chat-input": "AI",
  citation: "AI",
  "context-window": "AI",
  "file-diff": "AI",
  "image-generation": "AI",
  marker: "AI",
  message: "AI",
  "message-actions": "AI",
  "message-response": "AI",
  "message-scroller": "AI",
  "model-picker": "AI",
  reasoning: "AI",
  "chain-of-thought": "AI",
  "chat-component": "AI",
  artifact: "AI",
  "mcp-app": "AI",
  thread: "AI",
  questionnaire: "AI",
  "test-results": "AI",
  "todo-list": "AI",
  "tool-approval": "AI",
  "tool-call": "AI",
  // Advanced
  "audio-player": "Advanced",
  "bottom-nav": "Advanced",
  canvas: "Advanced",
  "canvas-agent": "Advanced",
  "canvas-automation": "Advanced",
  "canvas-diagram": "Advanced",
  "canvas-export": "Advanced",
  "canvas-inspector": "Advanced",
  "canvas-live": "Advanced",
  "canvas-whiteboard": "Advanced",
  "canvas-wireframe": "Advanced",
  "code-editor": "Advanced",
  controls: "Advanced",
  "data-table": "Advanced",
  device: "Advanced",
  editor: "Advanced",
  "event-calendar": "Advanced",
  "file-tree": "Advanced",
  folder: "Advanced",
  "image-compare": "Advanced",
  kanban: "Advanced",
  markdown: "Advanced",
  "media-grid": "Advanced",
  "morph-island": "Advanced",
  properties: "Advanced",
  "filter-builder": "Advanced",
  "record-view": "Advanced",
  sweep: "Advanced",
  "syntax-highlight": "Advanced",
  "text-motion": "Advanced",
  "resource-timeline": "Advanced",
  "video-player": "Advanced",
  // Compatibility and native helpers without standalone component pages.
  // Blueprint is documented with its foundation, on the Loader page; the
  // demo explorers still list it with the other advanced components.
  blueprint: "Advanced",
  form: "Forms",
  sounds: "Layout",
}

export class UngroupedComponentError extends Error {
  constructor(slug: string) {
    super(
      `Component "${slug}" has no group. Add it to GROUP_BY_SLUG in lib/component-groups.ts.`
    )
    this.name = "UngroupedComponentError"
  }
}

export function getComponentGroup(slug: string): ComponentGroup {
  const group = GROUP_BY_SLUG[slug]
  if (!group) throw new UngroupedComponentError(slug)
  return group
}

/**
 * App Shell's group reads as the shell does: its regions, with the sidebar, the
 * right panel and the tab strip first because they change most between apps,
 * then what fills the sidebar. `panel`, `header`, `main`, `bottom-nav` and
 * `titlebar` are pages under /docs/app-shell, the rest components.
 */
const APP_SHELL_ORDER = [
  "sidebar",
  "panel",
  "tab-strip",
  "header",
  "main",
  "bottom-nav",
  "titlebar",
  "app-nav",
  "workspace-switcher",
  "user-menu",
  "theme-toggle",
]

/** Sorts App Shell's pages into the shell's order; other pages keep theirs. */
export function orderAppShellPages<T>(pages: T[], slug: (page: T) => string) {
  const rank = (page: T) => {
    const index = APP_SHELL_ORDER.indexOf(slug(page))
    return index === -1 ? APP_SHELL_ORDER.length : index
  }
  return [...pages].sort((a, b) => rank(a) - rank(b))
}

/** Pages that sit under the component they only work with, in this order. */
const COMPANIONS: Record<string, readonly string[]> = {
  kanban: ["record-view"],
  // What a product builds first, then what works with any of them.
  canvas: [
    "canvas-automation",
    "canvas-diagram",
    "canvas-whiteboard",
    "canvas-wireframe",
    "canvas-inspector",
    "canvas-export",
    "canvas-agent",
    "canvas-live",
  ],
}

/** A filtered directory can include a companion without its parent. */
export function getComponentHierarchy<T>(
  pages: T[],
  slug: (page: T) => string
) {
  const bySlug = new Map(pages.map((page) => [slug(page), page]))
  const overview = bySlug.get("app-shell")
  const childrenOf = (page: T) =>
    (COMPANIONS[slug(page)] ?? []).flatMap((child): T[] => {
      const found = bySlug.get(child)
      return found === undefined ? [] : [found]
    })
  const nested = new Set(pages.flatMap(childrenOf))
  const peers = orderAppShellPages(
    pages.filter((page) => page !== overview && !nested.has(page)),
    slug
  )
  return { overview, peers, childrenOf }
}

export function orderComponentPages<T>(pages: T[], slug: (page: T) => string) {
  const { overview, peers, childrenOf } = getComponentHierarchy(pages, slug)
  return [
    ...(overview ? [overview] : []),
    ...peers.flatMap((page) => [page, ...childrenOf(page)]),
  ]
}

/** Splits component doc pages into the groups, in group order. */
export function groupComponentPages<Page extends { url: string }>(
  pages: Page[]
) {
  const slug = (page: Page) => page.url.split("/").at(-1) ?? ""
  return COMPONENT_GROUPS.map((group) => ({
    group,
    pages: orderComponentPages(
      pages.filter((page) => getComponentGroup(slug(page)) === group),
      slug
    ),
  })).filter(({ pages }) => pages.length > 0)
}
