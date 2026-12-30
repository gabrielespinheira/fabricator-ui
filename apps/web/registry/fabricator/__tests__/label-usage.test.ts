import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

// A component's words live in its labels (`lib/<component>-labels.ts`, or
// `lib/control-labels.ts` for a control's own), so an app can change one or
// translate them all from its root. Text written straight into markup can't
// be, so it fails here. The files below still have some: the list only gets
// shorter.
const FOLDERS = [
  "registry/fabricator/shared/ui",
  "registry/bases/base/ui",
  "registry/native/ui",
  "registry/native/lib",
]

const TEXT_PROPS =
  "aria-label|aria-roledescription|aria-valuetext|accessibilityLabel|accessibilityHint|alt|placeholder|title|label|description"
/** Words in an attribute, as a plain or a template string. */
const IN_ATTRIBUTE = new RegExp(
  `\\s(?:${TEXT_PROPS})=(?:"[^"]*[A-Za-z]{2}[^"]*"|\\{\`[^\`$]*[A-Za-z]{2}[^\`]*\`\\}|\\{"[^"]*[A-Za-z]{2}[^"]*"\\})`,
  "g"
)
/** Words a text prop falls back to. */
const AS_DEFAULT = new RegExp(
  `(?:\\b(?:label|placeholder|title|description)(?:: \\w+)? = |\\?\\? )"[A-Z][a-z][^"]*"`,
  "g"
)
/** Words between two tags. */
const BETWEEN_TAGS = />\s*([A-Z][A-Za-z']*(?:[ ,.…'’&;a-zA-Z]*))\s*<\//g

function countText(source: string) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
  return (
    [...code.matchAll(IN_ATTRIBUTE)].length +
    [...code.matchAll(AS_DEFAULT)].length +
    [...code.matchAll(BETWEEN_TAGS)].length
  )
}

const files = FOLDERS.flatMap((folder) =>
  readdirSync(path.join(WEB, folder))
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => `${folder}/${name}`)
)
const withText = files.filter(
  (file) => countText(readFileSync(path.join(WEB, file), "utf8")) > 0
)

/** Not converted yet. Take a file out once its words are labels. */
const NOT_YET = new Set<string>([
  "registry/bases/base/ui/multi-select.tsx",
  "registry/fabricator/shared/ui/agent-chat.tsx",
  "registry/fabricator/shared/ui/app-nav.tsx",
  "registry/fabricator/shared/ui/app-shell.tsx",
  "registry/fabricator/shared/ui/artifact.tsx",
  "registry/fabricator/shared/ui/attachment.tsx",
  "registry/fabricator/shared/ui/audio-player.tsx",
  "registry/fabricator/shared/ui/bottom-nav.tsx",
  "registry/fabricator/shared/ui/breadcrumb.tsx",
  "registry/fabricator/shared/ui/bump-chart.tsx",
  "registry/fabricator/shared/ui/candlestick-chart.tsx",
  "registry/fabricator/shared/ui/carousel.tsx",
  "registry/fabricator/shared/ui/chain-of-thought.tsx",
  "registry/fabricator/shared/ui/chart-kit.tsx",
  "registry/fabricator/shared/ui/chat-component.tsx",
  "registry/fabricator/shared/ui/chat-input.tsx",
  "registry/fabricator/shared/ui/citation.tsx",
  "registry/fabricator/shared/ui/code-editor-agent.tsx",
  "registry/fabricator/shared/ui/code-editor-commands.tsx",
  "registry/fabricator/shared/ui/code-editor-diff.tsx",
  "registry/fabricator/shared/ui/code-editor-find.tsx",
  "registry/fabricator/shared/ui/code-editor-language-menu.tsx",
  "registry/fabricator/shared/ui/code-editor-language.tsx",
  "registry/fabricator/shared/ui/code-editor-marks.tsx",
  "registry/fabricator/shared/ui/code-editor-problems.tsx",
  "registry/fabricator/shared/ui/code-editor-surface.tsx",
  "registry/fabricator/shared/ui/color-picker.tsx",
  "registry/fabricator/shared/ui/command.tsx",
  "registry/fabricator/shared/ui/composition-chart.tsx",
  "registry/fabricator/shared/ui/context-window.tsx",
  "registry/fabricator/shared/ui/control-choice.tsx",
  "registry/fabricator/shared/ui/control-color.tsx",
  "registry/fabricator/shared/ui/control-file.tsx",
  "registry/fabricator/shared/ui/control-layout.tsx",
  "registry/fabricator/shared/ui/control-list.tsx",
  "registry/fabricator/shared/ui/control-motion.tsx",
  "registry/fabricator/shared/ui/controls.tsx",
  "registry/fabricator/shared/ui/device.tsx",
  "registry/fabricator/shared/ui/editor.tsx",
  "registry/fabricator/shared/ui/file-diff.tsx",
  "registry/fabricator/shared/ui/file-tree.tsx",
  "registry/fabricator/shared/ui/file-upload.tsx",
  "registry/fabricator/shared/ui/heat-calendar.tsx",
  "registry/fabricator/shared/ui/hold-button.tsx",
  "registry/fabricator/shared/ui/image-generation.tsx",
  "registry/fabricator/shared/ui/markdown-table.tsx",
  "registry/fabricator/shared/ui/mcp-app.tsx",
  "registry/fabricator/shared/ui/message-actions.tsx",
  "registry/fabricator/shared/ui/message-response.tsx",
  "registry/fabricator/shared/ui/message-scroller.tsx",
  "registry/fabricator/shared/ui/model-picker.tsx",
  "registry/fabricator/shared/ui/pagination.tsx",
  "registry/fabricator/shared/ui/questionnaire.tsx",
  "registry/fabricator/shared/ui/sidebar.tsx",
  "registry/fabricator/shared/ui/slide-to-confirm.tsx",
  "registry/fabricator/shared/ui/spinner.tsx",
  "registry/fabricator/shared/ui/status-bar.tsx",
  "registry/fabricator/shared/ui/tab-strip.tsx",
  "registry/fabricator/shared/ui/test-results.tsx",
  "registry/fabricator/shared/ui/theme-toggle.tsx",
  "registry/fabricator/shared/ui/thread.tsx",
  "registry/fabricator/shared/ui/todo-list.tsx",
  "registry/fabricator/shared/ui/tool-approval.tsx",
  "registry/fabricator/shared/ui/tool-call.tsx",
  "registry/fabricator/shared/ui/tool-result.tsx",
  "registry/fabricator/shared/ui/video-player.tsx",
  "registry/fabricator/shared/ui/workspace-switcher.tsx",
  "registry/native/ui/agent-chat.tsx",
  "registry/native/ui/app-nav.tsx",
  "registry/native/ui/app-shell.tsx",
  "registry/native/ui/artifact.tsx",
  "registry/native/ui/attachment.tsx",
  "registry/native/ui/audio-player.tsx",
  "registry/native/ui/bottom-nav.tsx",
  "registry/native/ui/breadcrumb.tsx",
  "registry/native/ui/bump-chart.tsx",
  "registry/native/ui/candlestick-chart.tsx",
  "registry/native/ui/carousel.tsx",
  "registry/native/ui/chain-of-thought.tsx",
  "registry/native/ui/chart-kit.tsx",
  "registry/native/ui/chat-component.tsx",
  "registry/native/ui/chat-input.tsx",
  "registry/native/ui/citation.tsx",
  "registry/native/ui/code-editor-content.tsx",
  "registry/native/ui/code-editor-keyboard.tsx",
  "registry/native/ui/code-editor-language.tsx",
  "registry/native/ui/code-editor.tsx",
  "registry/native/ui/color-picker.tsx",
  "registry/native/ui/command.tsx",
  "registry/native/ui/composition-chart.tsx",
  "registry/native/ui/context-window.tsx",
  "registry/native/ui/control-choice.tsx",
  "registry/native/ui/control-color.tsx",
  "registry/native/ui/control-file.tsx",
  "registry/native/ui/control-layout.tsx",
  "registry/native/ui/control-list.tsx",
  "registry/native/ui/control-motion.tsx",
  "registry/native/ui/controls.tsx",
  "registry/native/ui/device.tsx",
  "registry/native/ui/editor.tsx",
  "registry/native/ui/file-diff.tsx",
  "registry/native/ui/file-tree.tsx",
  "registry/native/ui/file-upload.tsx",
  "registry/native/ui/heat-calendar.tsx",
  "registry/native/ui/hold-button.tsx",
  "registry/native/ui/image-compare.tsx",
  "registry/native/ui/image-generation.tsx",
  "registry/native/ui/input-otp.tsx",
  "registry/native/ui/markdown.tsx",
  "registry/native/ui/mcp-app.tsx",
  "registry/native/ui/message-actions.tsx",
  "registry/native/ui/message-response.tsx",
  "registry/native/ui/message-scroller.tsx",
  "registry/native/ui/model-picker.tsx",
  "registry/native/ui/multi-select.tsx",
  "registry/native/ui/pagination.tsx",
  "registry/native/ui/preview-rail.tsx",
  "registry/native/ui/questionnaire.tsx",
  "registry/native/ui/rating.tsx",
  "registry/native/ui/sidebar.tsx",
  "registry/native/ui/slide-to-confirm.tsx",
  "registry/native/ui/status-bar.tsx",
  "registry/native/ui/tab-strip.tsx",
  "registry/native/ui/test-results.tsx",
  "registry/native/ui/theme-toggle.tsx",
  "registry/native/ui/thread.tsx",
  "registry/native/ui/todo-list.tsx",
  "registry/native/ui/tool-approval.tsx",
  "registry/native/ui/tool-call.tsx",
  "registry/native/ui/tool-result.tsx",
  "registry/native/ui/user-menu.tsx",
  "registry/native/ui/video-player.tsx",
  "registry/native/ui/workspace-switcher.tsx",
])

describe("a component's words", () => {
  it("are labels an app can change", () => {
    expect(withText.filter((file) => !NOT_YET.has(file))).toEqual([])
  })

  it("leave the list once they are", () => {
    expect([...NOT_YET].filter((file) => !withText.includes(file))).toEqual([])
  })
})
