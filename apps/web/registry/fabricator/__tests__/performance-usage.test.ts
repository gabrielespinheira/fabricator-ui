import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// Three habits that cost frames or ignore the person's settings, and the files
// that may keep them (COMPONENTS.md, "Performance"). A new entry says why the
// shared path doesn't fit; an entry nothing needs any more fails too.

const ROOT = path.resolve(import.meta.dirname, "../..")
const STYLES = "styles/fabricator"
const SOURCES = ["bases/base/ui", "fabricator/shared"]
// Whole pages people copy and own.
const isPage = (file: string) => file.includes("/blocks/")

function listFiles(dir: string, extensions: string[]): string[] {
  return readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const file = path.join(dir, name)
    if (statSync(path.join(ROOT, file)).isDirectory())
      return listFiles(file, extensions)
    return extensions.some((extension) => file.endsWith(extension)) &&
      !file.includes(".test.")
      ? [file]
      : []
  })
}

function findFiles(files: string[], pattern: RegExp) {
  return files
    .filter((file) => pattern.test(readFileSync(path.join(ROOT, file), "utf8")))
    .sort()
}

const scripts = SOURCES.flatMap((dir) => listFiles(dir, [".ts", ".tsx"]))
const components = scripts.filter((file) => !isPage(file))

// Mostly one frame's wait for a layout, a focus or a mount, or the frames a
// mount holds still (data-instant), which have nothing to schedule. The rest
// are loops with a clock of their own.
const FRAMES = new Set([
  "bases/base/ui/scroll-area.tsx",
  "bases/base/ui/slider.tsx",
  "fabricator/shared/components/sound-effects.tsx",
  "fabricator/shared/hooks/use-accordion-shape.ts",
  "fabricator/shared/hooks/use-chip-presence.ts",
  "fabricator/shared/hooks/use-editor-block-drag.ts",
  "fabricator/shared/hooks/use-tooltip-travel.ts",
  "fabricator/shared/lib/avatar-group-parting.tsx",
  "fabricator/shared/lib/canvas-controller.ts",
  "fabricator/shared/lib/canvas-picker-model.ts",
  "fabricator/shared/lib/canvas-route-index.ts",
  "fabricator/shared/lib/fluid-hover.tsx",
  "fabricator/shared/lib/frame-scheduler.ts",
  "fabricator/shared/lib/markdown-stream.ts",
  "fabricator/shared/lib/media-progress.ts",
  "fabricator/shared/lib/smooth-scroll.ts",
  "fabricator/shared/ui/app-nav.tsx",
  "fabricator/shared/ui/blueprint.tsx",
  "fabricator/shared/ui/bottom-nav.tsx",
  "fabricator/shared/ui/canvas-engine.tsx",
  "fabricator/shared/ui/canvas-inspector.tsx",
  "fabricator/shared/ui/canvas-live.tsx",
  "fabricator/shared/ui/canvas-menus.tsx",
  "fabricator/shared/ui/canvas-popup-triggers.tsx",
  "fabricator/shared/ui/canvas-tools.tsx",
  "fabricator/shared/ui/canvas-wireframe.tsx",
  "fabricator/shared/ui/carousel.tsx",
  "fabricator/shared/ui/chart-kit.tsx",
  "fabricator/shared/ui/chat-input.tsx",
  "fabricator/shared/ui/code-editor-minimap.tsx",
  "fabricator/shared/ui/command.tsx",
  "fabricator/shared/ui/control-list.tsx",
  "fabricator/shared/ui/data-table-commands.tsx",
  "fabricator/shared/ui/data-table-editors.tsx",
  "fabricator/shared/ui/data-table-header.tsx",
  "fabricator/shared/ui/data-table-scroll.tsx",
  "fabricator/shared/ui/event-calendar-engine.tsx",
  "fabricator/shared/ui/event-calendar-root.tsx",
  "fabricator/shared/ui/file-diff.tsx",
  "fabricator/shared/ui/file-upload.tsx",
  "fabricator/shared/ui/kanban-drag.tsx",
  "fabricator/shared/ui/kanban.tsx",
  "fabricator/shared/ui/mcp-app.tsx",
  "fabricator/shared/ui/message-scroller.tsx",
  "fabricator/shared/ui/model-picker.tsx",
  "fabricator/shared/ui/morph-island.tsx",
  "fabricator/shared/ui/particle-chart.tsx",
  "fabricator/shared/ui/property-editor.tsx",
  "fabricator/shared/ui/property-list.tsx",
  "fabricator/shared/ui/resource-timeline-grid.tsx",
  "fabricator/shared/ui/sidebar.tsx",
  "fabricator/shared/ui/tab-strip.tsx",
  "fabricator/shared/ui/thread.tsx",
  "fabricator/shared/ui/time-input.tsx",
  "fabricator/shared/ui/time-wheel.tsx",
])

// Boxes whose content has to move with them, so no transform draws the same:
// a panel that pushes the page, a bar that folds, a stack that spreads. The
// widest reaching (Accordion, Sidebar, App Shell) cost about 1ms of layout a
// frame at 4x throttle on a full page; the others move inside their own box.
const LAYOUT_MOTION = new Set([
  "bases/base/ui/drawer.tsx",
  "bases/base/ui/navigation-menu.tsx",
  "styles/fabricator/accordion.css",
  "styles/fabricator/agent-status.css",
  "styles/fabricator/app-shell.css",
  "styles/fabricator/audio-player.css",
  "styles/fabricator/bottom-nav.css",
  "styles/fabricator/carousel.css",
  "styles/fabricator/chat-input.css",
  "styles/fabricator/color-picker.css",
  "styles/fabricator/command.css",
  "styles/fabricator/context-window.css",
  "styles/fabricator/data-table.css",
  "styles/fabricator/input.css",
  "styles/fabricator/kanban.css",
  "styles/fabricator/mcp-app.css",
  "styles/fabricator/model-picker.css",
  "styles/fabricator/navigation-menu.css",
  "styles/fabricator/questionnaire.css",
  "styles/fabricator/scroll-area.css",
  "styles/fabricator/segmented-meter.css",
  "styles/fabricator/sidebar.css",
  "styles/fabricator/slider.css",
  "styles/fabricator/stepper.css",
  "styles/fabricator/switch.css",
  "styles/fabricator/test-results.css",
  "styles/fabricator/toast.css",
  "styles/fabricator/todo-list.css",
  "styles/fabricator/video-player.css",
])

const LAYOUT_PROPERTY =
  /^(?:all|(?:min-|max-)?(?:width|height)|(?:margin|padding|inset)(?:-.+)?|top|left|right|bottom|gap|flex-grow|grid-template-.+)$/

function findLayoutMotion(file: string) {
  const source = readFileSync(path.join(ROOT, file), "utf8")
  const transitions = source.matchAll(/transition-(?:\[([^\]]+)\]|(all)\b)/g)
  return [...transitions].some(([, list, all]) =>
    (list ?? all).split(",").some((property) => LAYOUT_PROPERTY.test(property))
  )
}

describe("performance rules", () => {
  it("asks for reduced motion through the motion policy", () => {
    // Text Motion swaps in its still text with CSS, before any script runs.
    expect(findFiles(components, /prefers-reduced-motion/)).toEqual([
      "fabricator/shared/lib/motion-policy.ts",
      "fabricator/shared/ui/text-motion.tsx",
    ])
  })

  it("runs scripted animation on the frame scheduler", () => {
    expect(findFiles(components, /requestAnimationFrame\(/)).toEqual(
      [...FRAMES].sort()
    )
  })

  it("moves with transforms, not layout", () => {
    const files = [
      ...listFiles(STYLES, [".css"]),
      ...components.filter((file) => file.endsWith(".tsx")),
    ]
    expect(files.filter(findLayoutMotion).sort()).toEqual(
      [...LAYOUT_MOTION].sort()
    )
  })

  // Every insert on the page checks its neighbours against such a rule, and
  // restyles all that is inside them. One row in a list of a thousand is enough.
  it("ends no rule at any child of a place in a list", () => {
    const files = [
      ...listFiles(STYLES, [".css"]),
      ...listFiles("bases/base/ui", [".tsx"]),
      ...listFiles("fabricator/shared", [".tsx"]),
    ]
    expect(findFiles(files, /\*\+\*|-child(?:\([^)\s]*\))?>\*\]/)).toEqual([])
  })
})
