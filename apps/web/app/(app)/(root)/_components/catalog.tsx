"use client"

import * as React from "react"

// Every other component, shown with its docs demo (the Fabricator copy the
// docs render). Demos load lazily, so the homepage only downloads a demo's
// code when its card scrolls near the viewport.

type DemoModule = Record<string, unknown>

type CatalogSource = {
  slug: string
  title: string
  height: "sm" | "md" | "lg"
  load: () => Promise<DemoModule>
}

export type CatalogEntry = Omit<CatalogSource, "load"> & {
  /** Lazy: loads nothing until it first renders. */
  Demo: React.LazyExoticComponent<React.ComponentType>
}

const SOURCES: CatalogSource[] = [
  {
    slug: "bottom-nav",
    title: "Bottom Nav",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/bottom-nav-demo"),
  },
  {
    slug: "hold-button",
    title: "Hold Button",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/hold-button-demo"),
  },
  {
    slug: "morph-island",
    title: "Morph Island",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/morph-island-demo"),
  },
  {
    slug: "password-strength",
    title: "Password Strength",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/password-strength-demo"),
  },
  {
    slug: "delta",
    title: "Delta",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/delta-demo"),
  },
  {
    slug: "segmented-meter",
    title: "Segmented Meter",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/segmented-meter-demo"),
  },
  {
    slug: "slide-to-confirm",
    title: "Slide to Confirm",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/slide-to-confirm-demo"),
  },
  {
    slug: "stepper",
    title: "Stepper",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/stepper-demo"),
  },
  {
    slug: "sweep",
    title: "Sweep",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/sweep-demo"),
  },
  {
    slug: "theme-toggle",
    title: "Theme Toggle",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/theme-toggle-demo"),
  },
  {
    slug: "agent-chat",
    title: "Agent Chat",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/agent-chat-demo"),
  },
  {
    slug: "alert",
    title: "Alert",
    height: "md",
    // Homepage demo: the status alerts, in both contrasts.
    load: () =>
      import("./demos-status").then((mod) => ({
        AlertStatusDemo: mod.AlertStatusDemo,
      })),
  },
  {
    slug: "area-chart",
    title: "Area Chart",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/area-chart-demo"),
  },
  {
    slug: "artifact",
    title: "Artifact",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/artifact-demo"),
  },
  {
    slug: "aspect-ratio",
    title: "Aspect Ratio",
    height: "md",
    // A homepage demo: the photo reshapes between landscape, square and
    // portrait.
    load: () => import("./demos-media"),
  },
  {
    slug: "attachment",
    title: "Attachment",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/attachment-demo"),
  },
  {
    slug: "avatar",
    title: "Avatar",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/avatar-demo"),
  },
  {
    slug: "badge",
    title: "Badge",
    height: "sm",
    // Homepage demo: every variant, including the statuses.
    load: () =>
      import("./demos-status").then((mod) => ({
        BadgeStatusDemo: mod.BadgeStatusDemo,
      })),
  },
  {
    slug: "bar-chart",
    title: "Bar Chart",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/bar-chart-demo"),
  },
  {
    slug: "breadcrumb",
    title: "Breadcrumb",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/breadcrumb-demo"),
  },
  {
    slug: "bump-chart",
    title: "Bump Chart",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/bump-chart-demo"),
  },
  {
    slug: "button-group",
    title: "Button Group",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/button-group-demo"),
  },
  {
    slug: "candlestick-chart",
    title: "Candlestick Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/candlestick-chart-demo"),
  },
  {
    slug: "canvas",
    title: "Canvas",
    height: "md",
    // The docs demo is a full editor; the card shows a diagram at rest.
    load: () => import("@/examples/__styles__/base-fabricator/canvas-static"),
  },
  {
    slug: "canvas-agent",
    title: "Canvas Agent",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-agent-proposal"),
  },
  {
    slug: "canvas-automation",
    title: "Canvas Automation",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-automation-run"),
  },
  {
    slug: "canvas-diagram",
    title: "Canvas Diagram",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-diagram-static"),
  },
  {
    slug: "canvas-export",
    title: "Canvas Export",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-export-media"),
  },
  {
    slug: "canvas-inspector",
    title: "Canvas Inspector",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-inspector-rows"),
  },
  {
    slug: "canvas-live",
    title: "Canvas Live",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-live-comments"),
  },
  {
    slug: "canvas-whiteboard",
    title: "Canvas Whiteboard",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-whiteboard-static"),
  },
  {
    slug: "canvas-wireframe",
    title: "Canvas Wireframe",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/canvas-wireframe-prototype"),
  },
  {
    slug: "card",
    title: "Card",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/card-stat"),
  },
  {
    slug: "carousel",
    title: "Carousel",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/carousel-demo"),
  },
  {
    slug: "chain-of-thought",
    title: "Chain of Thought",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/chain-of-thought-demo"),
  },
  {
    slug: "chat-input",
    title: "Chat Input",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/chat-input-demo"),
  },
  {
    slug: "chat-component",
    title: "Chat Component",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/chat-component-demo"),
  },
  {
    slug: "citation",
    title: "Citation",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/citation-demo"),
  },
  {
    slug: "code-editor",
    title: "Code Editor",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/code-editor-save"),
  },
  {
    slug: "collapsible",
    title: "Collapsible",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/collapsible-demo"),
  },
  {
    slug: "color-picker",
    title: "Color Picker",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/color-picker-swatches"),
  },
  {
    slug: "composition-chart",
    title: "Composition Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/composition-chart-demo"),
  },
  {
    slug: "context-menu",
    title: "Context Menu",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/context-menu-demo"),
  },
  {
    slug: "context-window",
    title: "Context Window",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/context-window-demo"),
  },
  {
    slug: "controls",
    title: "Controls",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/controls-mixed"),
  },
  {
    slug: "date-picker",
    title: "Date Picker",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/date-picker-field"),
  },
  {
    slug: "time-input",
    title: "Time Input",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/time-input-field"),
  },
  {
    slug: "multi-select",
    title: "Multi Select",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/multi-select-demo"),
  },
  {
    slug: "device",
    title: "Device",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/device-demo"),
  },
  {
    slug: "dialog",
    title: "Dialog",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/dialog-demo"),
  },
  {
    slug: "donut-chart",
    title: "Donut Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/donut-chart-demo"),
  },
  {
    slug: "drawer",
    title: "Drawer",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/drawer-demo"),
  },
  {
    slug: "editor",
    title: "Rich Text Editor",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/editor-comment"),
  },
  {
    slug: "emoji-picker",
    title: "Emoji Picker",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/emoji-picker-demo"),
  },
  {
    slug: "empty",
    title: "Empty",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/empty-demo"),
  },
  {
    slug: "field",
    title: "Field",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/field-demo"),
  },
  {
    slug: "file-diff",
    title: "File Diff",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/file-diff-demo"),
  },
  {
    slug: "filter-builder",
    title: "Filter Builder",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/filter-builder-inline"),
  },
  {
    slug: "file-upload",
    title: "File Upload",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/file-upload-demo"),
  },
  {
    slug: "folder",
    title: "Folder",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/folder-demo"),
  },
  {
    slug: "funnel-chart",
    title: "Funnel Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/funnel-chart-demo"),
  },
  {
    slug: "heat-calendar",
    title: "Heat Calendar",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/heat-calendar-demo"),
  },
  {
    slug: "hover-card",
    title: "Hover Card",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/hover-card-demo"),
  },
  {
    slug: "image-compare",
    title: "Image Compare",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/image-compare-demo"),
  },
  {
    slug: "image-generation",
    title: "Image Generation",
    height: "lg",
    // The grid: four options arriving on their own clocks, one failing.
    load: () =>
      import("@/examples/__styles__/base-fabricator/image-generation-grid"),
  },
  {
    slug: "input",
    title: "Input",
    height: "md",
    // Homepage demo: a filled, an invalid and an empty field.
    load: () =>
      import("./demos-forms").then((mod) => ({ InputDemo: mod.InputDemo })),
  },
  {
    slug: "instrument-dial",
    title: "Instrument Dial",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/instrument-dial-demo"),
  },
  {
    slug: "item",
    title: "Item",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/item-demo"),
  },
  {
    slug: "kbd",
    title: "Kbd",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/kbd-demo"),
  },
  {
    slug: "label",
    title: "Label",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/label-demo"),
  },
  {
    slug: "line-chart",
    title: "Line Chart",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/line-chart-demo"),
  },
  {
    slug: "mcp-app",
    title: "MCP App",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/mcp-app-demo"),
  },
  {
    slug: "markdown",
    title: "Markdown",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/markdown-document"),
  },
  {
    slug: "marker",
    title: "Marker",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/marker-demo"),
  },
  {
    slug: "message",
    title: "Message",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/message-demo"),
  },
  {
    slug: "message-actions",
    title: "Message Actions",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/message-actions-demo"),
  },
  {
    slug: "message-response",
    title: "Message Response",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/message-response-demo"),
  },
  {
    slug: "message-scroller",
    title: "Message Scroller",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/message-scroller-demo"),
  },
  {
    slug: "model-picker",
    title: "Model Picker",
    height: "sm",
    load: () =>
      import("@/examples/__styles__/base-fabricator/model-picker-demo"),
  },
  {
    slug: "navigation-menu",
    title: "Navigation Menu",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/navigation-menu-demo"),
  },
  {
    slug: "pagination",
    title: "Pagination",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/pagination-demo"),
  },
  {
    slug: "particle-chart",
    title: "Particle Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/particle-chart-demo"),
  },
  {
    slug: "pie-chart",
    title: "Pie Chart",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/pie-chart-demo"),
  },
  {
    slug: "popover",
    title: "Popover",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/popover-demo"),
  },
  {
    slug: "preview-rail",
    title: "Preview Rail",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/preview-rail-demo"),
  },
  {
    slug: "questionnaire",
    title: "Questionnaire",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/questionnaire-demo"),
  },
  {
    slug: "radar-chart",
    title: "Radar Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/radar-chart-demo"),
  },
  {
    slug: "radial-chart",
    title: "Radial Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/radial-chart-demo"),
  },
  {
    slug: "rating",
    title: "Rating",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/rating-demo"),
  },
  {
    slug: "reasoning",
    title: "Reasoning",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/reasoning-demo"),
  },
  {
    slug: "resizable",
    title: "Resizable",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/resizable-demo"),
  },
  {
    slug: "sankey-chart",
    title: "Sankey Chart",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/sankey-chart-demo"),
  },
  {
    slug: "scroll-area",
    title: "Scroll Area",
    height: "lg",
    load: () =>
      import("@/examples/__styles__/base-fabricator/scroll-area-demo"),
  },
  {
    slug: "separator",
    title: "Separator",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/separator-demo"),
  },
  {
    slug: "sheet",
    title: "Sheet",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/sheet-demo"),
  },
  {
    slug: "signal-map",
    title: "Signal Map",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/signal-map-demo"),
  },
  {
    slug: "skeleton",
    title: "Skeleton",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/skeleton-demo"),
  },
  {
    slug: "spinner",
    title: "Spinner",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/spinner-demo"),
  },
  {
    slug: "status-bar",
    title: "Status Bar",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/status-bar-demo"),
  },
  {
    slug: "syntax-highlight",
    title: "Syntax Highlight",
    height: "md",
    // The numbered excerpt: short enough for a card, with every colour.
    load: () =>
      import("@/examples/__styles__/base-fabricator/syntax-highlight-line-numbers"),
  },
  {
    slug: "test-results",
    title: "Test Results",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/test-results-demo"),
  },
  {
    slug: "text",
    title: "Text",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/text-demo"),
  },
  {
    slug: "text-motion",
    title: "Text Motion",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/text-motion-demo"),
  },
  {
    slug: "textarea",
    title: "Textarea",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/textarea-demo"),
  },
  {
    slug: "thread",
    title: "Thread",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/thread-demo"),
  },
  {
    slug: "todo-list",
    title: "Todo List",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/todo-list-demo"),
  },
  {
    slug: "toggle",
    title: "Toggle",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/toggle-demo"),
  },
  {
    slug: "tool-approval",
    title: "Tool Approval",
    height: "md",
    load: () =>
      import("@/examples/__styles__/base-fabricator/tool-approval-demo"),
  },
  {
    slug: "tool-call",
    title: "Tool Call",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/tool-call-demo"),
  },
  {
    slug: "toolbar",
    title: "Toolbar",
    height: "sm",
    load: () => import("@/examples/__styles__/base-fabricator/toolbar-demo"),
  },
  {
    slug: "trace",
    title: "Trace",
    height: "md",
    load: () => import("@/examples/__styles__/base-fabricator/trace-demo"),
  },
  {
    slug: "treemap",
    title: "Treemap",
    height: "lg",
    load: () => import("@/examples/__styles__/base-fabricator/treemap-demo"),
  },
]

// Demos export their component as the default, as a named `…Demo`, or as
// their only named function.
function pickComponent(mod: DemoModule) {
  const functions = Object.entries(mod).filter(
    ([, value]) => typeof value === "function"
  )
  const candidate =
    mod.default ??
    functions.find(([name]) => name.endsWith("Demo"))?.[1] ??
    functions[0]?.[1]
  if (!candidate) throw new Error("The demo module exports no component.")
  return candidate as React.ComponentType
}

export const CATALOG: CatalogEntry[] = SOURCES.map(({ load, ...entry }) => ({
  ...entry,
  Demo: React.lazy(async () => ({ default: pickComponent(await load()) })),
}))
