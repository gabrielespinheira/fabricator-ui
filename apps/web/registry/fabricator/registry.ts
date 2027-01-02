// Registry items that are Fabricator UI's own, beside the ones each base tree
// declares in registry/bases/<base>/.
//
// A Fabricator item's files live in one of two places:
//
// - registry/fabricator/shared/<path>: one file for every base. A shared file
//   with the same path as a base file replaces it when the base compiles.
// - registry/bases/<base>/<path>: a file written per base, when the primitive
//   underneath differs.
//
// Shared files import other registry files through
// `@/registry/bases/__base__/…`; the build substitutes the base being compiled.
// See docs/STYLES.md.

import { type Registry } from "@fabricator-ui/setup/schema"

import { fabricatorBlocks } from "@/registry/fabricator/blocks"
import { FABRICATOR_FOUNDATIONS } from "@/registry/fabricator/foundations"
import {
  type RadiusSize,
  ROOT_RADIUS,
  toRadiusVars,
} from "@/registry/fabricator/radius"

/** A radius size for a copy-in project, whole so it also replaces another. */
function radiusCssVars(size: RadiusSize) {
  return { light: { ...toRadiusVars(size), radius: ROOT_RADIUS[size] } }
}

export const fabricatorItems = [
  {
    name: "theme-toggle",
    type: "registry:ui",
    title: "Theme Toggle",
    description:
      "A theme button with a morphing sun and moon, four page reveals that start at the pressed button.",
    dependencies: ["cn"],
    registryDependencies: ["@fabricator/button", "@fabricator/motion-policy"],
    files: [
      { path: "ui/theme-toggle.tsx", type: "registry:ui" },
      { path: "lib/theme-toggle-model.ts", type: "registry:lib" },
      { path: "lib/theme-transition.ts", type: "registry:lib" },
      { path: "hooks/use-theme-preference.ts", type: "registry:hook" },
    ],
    categories: ["basics"],
    meta: { fabricator: true },
  },
  {
    name: "bot-face",
    type: "registry:ui",
    title: "BotFace",
    description:
      "An assistant's face that acts out what it is doing and feeling: twenty-six states, fourteen silhouettes, gestures, and eyes that follow the pointer.",
    dependencies: ["cn", "class-variance-authority"],
    registryDependencies: ["frame-scheduler", "motion-policy"],
    files: [
      { path: "ui/bot-face.tsx", type: "registry:ui" },
      { path: "lib/bot-face-model.ts", type: "registry:lib" },
      { path: "lib/color-model.ts", type: "registry:lib" },
      { path: "lib/bot-face-motion.ts", type: "registry:lib" },
      { path: "lib/bot-face-acting.ts", type: "registry:lib" },
      { path: "lib/bot-face-body.ts", type: "registry:lib" },
      { path: "lib/bot-face-contour.ts", type: "registry:lib" },
      { path: "lib/bot-face-eye-morph.ts", type: "registry:lib" },
      { path: "lib/bot-face-marks.ts", type: "registry:lib" },
      { path: "lib/bot-face-session.ts", type: "registry:lib" },
      { path: "hooks/use-bot-face-state.ts", type: "registry:hook" },
    ],
    categories: ["chat"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/bot-face",
      },
    },
  },
  {
    name: "spinner-model",
    type: "registry:lib",
    title: "Spinner patterns",
    files: [{ path: "lib/spinner-model.ts", type: "registry:lib" }],
  },
  {
    name: "attachment-model",
    type: "registry:lib",
    title: "Attachment kinds, sizes and preview zoom",
    files: [{ path: "lib/attachment-model.ts", type: "registry:lib" }],
  },
  {
    name: "mention-model",
    type: "registry:lib",
    title: "Mention tokens and tones",
    files: [{ path: "lib/mention-model.ts", type: "registry:lib" }],
  },
  {
    name: "message-model",
    type: "registry:lib",
    title: "Message text segments and folding",
    registryDependencies: ["mention-model"],
    files: [{ path: "lib/message-model.ts", type: "registry:lib" }],
  },
  {
    name: "message-scroller-controls-model",
    type: "registry:lib",
    title: "Message Scroller controls",
    registryDependencies: ["frame-scheduler"],
    files: [
      { path: "lib/message-scroller-controls-model.ts", type: "registry:lib" },
      { path: "lib/message-scroller-render.ts", type: "registry:lib" },
      { path: "lib/message-scroller-components.tsx", type: "registry:lib" },
      { path: "lib/message-scroller-geometry.ts", type: "registry:lib" },
      { path: "lib/message-scroller-stores.ts", type: "registry:lib" },
      { path: "lib/message-scroller-types.ts", type: "registry:lib" },
      { path: "lib/message-scroller-commands.ts", type: "registry:lib" },
      { path: "lib/message-scroller-controller.ts", type: "registry:lib" },
      { path: "lib/message-scroller-refs.ts", type: "registry:lib" },
      { path: "lib/message-scroller-utils.ts", type: "registry:lib" },
    ],
  },
  {
    name: "questionnaire-model",
    type: "registry:lib",
    title: "Questionnaire rules and keys",
    files: [{ path: "lib/questionnaire-model.ts", type: "registry:lib" }],
  },
  {
    name: "command-model",
    type: "registry:lib",
    title: "Command pages and keys",
    files: [{ path: "lib/command-model.ts", type: "registry:lib" }],
  },
  {
    name: "command-set",
    type: "registry:lib",
    title: "Component commands",
    description:
      "What people can do in a component as one list: an app turns a command off, changes it, wraps it or adds its own, and every menu, bar, key and gesture follows.",
    files: [
      { path: "lib/command-set.ts", type: "registry:lib" },
      { path: "hooks/use-command-list.ts", type: "registry:hook" },
    ],
  },
  {
    name: "locale",
    type: "registry:lib",
    title: "Language",
    description:
      "The locale and the words components use, set once at the root or on one component.",
    files: [
      { path: "lib/locale.ts", type: "registry:lib" },
      { path: "lib/control-labels.ts", type: "registry:lib" },
    ],
  },
  {
    name: "date-locale",
    type: "registry:lib",
    title: "Date language",
    description:
      "Month and weekday names, the first day of the week and the way a date is written, from the root's locale.",
    dependencies: ["date-fns"],
    registryDependencies: ["locale"],
    files: [{ path: "lib/date-locale.ts", type: "registry:lib" }],
  },
  {
    name: "notices",
    type: "registry:lib",
    title: "Component messages",
    description:
      "What a component tells people, saved, failed or refused, for an app to show its own way.",
    files: [
      { path: "lib/notice-model.ts", type: "registry:lib" },
      { path: "lib/saved-ids.ts", type: "registry:lib" },
      { path: "hooks/use-notices.ts", type: "registry:hook" },
    ],
  },
  {
    name: "foundations",
    type: "registry:lib",
    title: "Foundations",
    description:
      "Fabricator surfaces, colour roles, interaction tokens, focus colour, motion, densities and scrollbars.",
    cssVars: FABRICATOR_FOUNDATIONS.cssVars,
    css: FABRICATOR_FOUNDATIONS.css,
  },
  {
    name: "fabricator-root",
    type: "registry:ui",
    title: "Fabricator Root",
    description:
      "Wraps the app once: the theme on the page (shape, density, motion, loader, typeface and colours), light and dark, and the providers the components share. FabricatorScope gives one part of it, or another window, a theme of its own.",
    dependencies: ["@fabricator-ui/theme"],
    registryDependencies: [
      "@fabricator/tooltip",
      "@fabricator/density",
      "@fabricator/network",
      "locale",
    ],
    files: [{ path: "ui/fabricator-root.tsx", type: "registry:ui" }],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/foundations/theme",
      },
    },
  },
  {
    name: "density",
    type: "registry:lib",
    title: "Density",
    description:
      "DensityProvider sets compact, default or spacious for everything inside it, including the popups and dialogs it opens.",
    registryDependencies: ["foundations"],
    files: [
      { path: "ui/density.tsx", type: "registry:ui" },
      { path: "lib/portal-scope.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/foundations/density",
      },
    },
  },
  {
    name: "spring-model",
    type: "registry:lib",
    title: "Spring Model",
    description:
      "Springs that keep their velocity when the target changes, and a highlight whose leading edge is stiff and trailing edge soft, read from the motion spring tokens.",
    files: [{ path: "lib/spring-model.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "use-render",
    type: "registry:lib",
    title: "Use Render",
    description:
      "The render prop for parts with no primitive behind them, such as Card, Badge and Sidebar rows.",
    files: [{ path: "lib/use-render.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "fluid-hover",
    type: "registry:lib",
    title: "Fluid Hover",
    description:
      "One highlight that glides to the item nearest the pointer, and a selection background that slides between selected items. Both stretch toward their target on springs.",
    registryDependencies: ["spring-model", "motion-policy"],
    files: [{ path: "lib/fluid-hover.tsx", type: "registry:lib" }],
  },
  {
    name: "combobox-window",
    type: "registry:lib",
    title: "Combobox Window",
    description:
      "Renders only the options in view when a Combobox or Multi Select is given more than 100 options as data, through Base UI's virtualized mode.",
    dependencies: ["@tanstack/react-virtual@^3.15.4"],
    files: [{ path: "lib/combobox-window.tsx", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "avatar-group-parting",
    type: "registry:lib",
    title: "Avatar Group Parting",
    description:
      "Parts an avatar group around the avatar a mouse enters or keyboard focus reaches, until the pointer leaves the group, and shows its name in one label that glides with it.",
    registryDependencies: ["density"],
    files: [{ path: "lib/avatar-group-parting.tsx", type: "registry:lib" }],
  },
  {
    name: "avatar-model",
    type: "registry:lib",
    title: "Avatar Model",
    description:
      "What an avatar shows from its props: the initials of a name and the tooltip it opens, for the web and React Native.",
    files: [{ path: "lib/avatar-model.ts", type: "registry:lib" }],
  },
  {
    name: "sounds",
    type: "registry:lib",
    title: "Sounds",
    description:
      "Interface sounds synthesized with the Web Audio API, and <SoundEffects /> to play them for every component. On by default.",
    files: [
      { path: "lib/sound-recipes.ts", type: "registry:lib" },
      { path: "lib/sounds.ts", type: "registry:lib" },
      { path: "components/sound-effects.tsx", type: "registry:component" },
    ],
  },
  {
    name: "desktop-window",
    type: "registry:hook",
    title: "Desktop Window",
    description:
      "Finds the Electron or Tauri window hosting the page and gives the App Shell what to lay out around, so one layout serves a browser and a desktop app.",
    files: [
      { path: "hooks/use-desktop-window.ts", type: "registry:hook" },
      { path: "lib/desktop-window.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "file-tree",
    type: "registry:ui",
    title: "File Tree",
    description:
      "A desktop file explorer with folder guides, file-type icons, keyboard navigation, single and range selection, and open and delete callbacks.",
    dependencies: ["@fabricator-ui/icons", "@tanstack/react-virtual@3.15.4"],
    registryDependencies: ["fluid-hover", "pointer-focus", "keyboard"],
    files: [
      { path: "ui/file-tree.tsx", type: "registry:ui" },
      { path: "lib/file-tree-model.ts", type: "registry:lib" },
    ],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/file-tree",
        examples:
          "https://fabricator.sharphaw.com/docs/components/file-tree#examples",
      },
    },
  },
  {
    name: "file-upload",
    type: "registry:ui",
    title: "File Upload",
    description:
      "A file picker with a drop zone: type, size and count checks with reasons, and the picked files as Attachment rows.",
    registryDependencies: ["attachment", "button", "motion-policy"],
    files: [
      { path: "ui/file-upload.tsx", type: "registry:ui" },
      { path: "lib/file-upload-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/file-upload",
        examples:
          "https://fabricator.sharphaw.com/docs/components/file-upload#examples",
      },
    },
  },
  {
    name: "chat-input",
    type: "registry:ui",
    title: "Chat Input",
    description:
      "The message box of a chat: a pill that stacks once the draft wraps, or a large card, attachments with drop and paste, voice chat with a glow and a level-following mic, a context meter, and one send slot that starts voice, sends, queues and stops.",
    // voice-glow (MIT, no runtime dependencies, React 18+) draws the voice
    // chat glow; pinned like Relay, which uses the same version.
    dependencies: ["voice-glow@^0.5.0"],
    registryDependencies: [
      "attachment",
      "button",
      "spinner",
      "density",
      "keyboard",
      "motion-policy",
      "deferred",
    ],
    files: [
      { path: "ui/chat-input.tsx", type: "registry:ui" },
      { path: "lib/chat-input-model.ts", type: "registry:lib" },
      { path: "lib/mention-model.ts", type: "registry:lib" },
      { path: "lib/chat-input-commands-model.ts", type: "registry:lib" },
      { path: "lib/chat-input-mentions-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/chat-input",
        examples:
          "https://fabricator.sharphaw.com/docs/components/chat-input#examples",
      },
    },
  },
  {
    name: "agent-status",
    type: "registry:lib",
    title: "Agent Status",
    description:
      "What every agent part reports with: one status vocabulary with its marks, a shared clock for live durations, and the header that folds a body away once the work finishes.",
    registryDependencies: ["spinner"],
    files: [
      { path: "lib/agent-status-model.ts", type: "registry:lib" },
      { path: "ui/agent-status.tsx", type: "registry:ui" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "tool-call",
    type: "registry:ui",
    title: "Tool Call",
    description:
      "A tool an agent ran, as a sentence in the reply: its work in words that shimmer while it runs, then what came of it. The tool's name, its time, its arguments, streamed output, nested calls or a question for the person wait behind the line, and a failure is one red word. Consecutive calls share one line that opens onto a list.",
    registryDependencies: ["agent-status", "button", "syntax-highlight"],
    files: [
      { path: "ui/tool-call.tsx", type: "registry:ui" },
      { path: "lib/tool-call-model.ts", type: "registry:lib" },
      { path: "lib/ansi-model.ts", type: "registry:lib" },
      { path: "lib/tool-content-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/tool-call",
        examples:
          "https://fabricator.sharphaw.com/docs/components/tool-call#examples",
      },
    },
  },
  {
    name: "trace",
    type: "registry:ui",
    title: "Trace",
    description:
      "Lines of work: each a 32px row with an icon slot whose state mark (waiting, running, failed) takes the icon's place while it matters, words that shimmer while the work runs, a quieter description and a ticking duration. A line can open onto a body whose lines hang from a rail. For deploy steps, CI jobs, imports and an agent's turn alike.",
    registryDependencies: ["agent-status"],
    files: [{ path: "ui/trace.tsx", type: "registry:ui" }],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/trace",
        examples:
          "https://fabricator.sharphaw.com/docs/components/trace#examples",
      },
    },
  },
  {
    name: "reasoning",
    type: "registry:ui",
    title: "Reasoning",
    description:
      'A model\'s thinking as one line in the reply: "Thinking", or the newest summary\'s title, shimmering while it streams, then "Thought for 8s" in the same place. The thinking waits behind the line, through Markdown, and only the person opens it. Hidden thinking keeps its line and has nothing to open.',
    registryDependencies: ["agent-status", "markdown"],
    files: [
      { path: "ui/reasoning.tsx", type: "registry:ui" },
      { path: "lib/reasoning-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/reasoning",
        examples:
          "https://fabricator.sharphaw.com/docs/components/reasoning#examples",
      },
    },
  },
  {
    name: "artifact",
    type: "registry:ui",
    title: "Artifact",
    description:
      "The frame a chat component draws in, named by its title: a pager across versions, the moves its host offers (open in a panel, dock the player, full screen), follow-ups, and a content box that keeps one size from the first moment to the last. While there is nothing to draw, the box says why in its middle: its place in line, how far it is, or what failed, with Try again. A picture is its own surface; the rest sits on a card. Spread useChatComponent() onto it and every part wires itself.",
    registryDependencies: ["agent-status", "button", "chat-component"],
    files: [{ path: "ui/artifact.tsx", type: "registry:ui" }],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/artifact",
        examples:
          "https://fabricator.sharphaw.com/docs/components/artifact#examples",
      },
    },
  },
  {
    name: "chat-component",
    type: "registry:ui",
    title: "Chat Component",
    description:
      "The app's own UI inside an AI chat, from one definition the server and the client share: defineChatComponent gives the agent a tool (toAiSdkTools, toMcpTools) and gives Thread and Chain of Thought a renderer with every state of the call: the input as it streams, progress, approval, the person's answer, failure. Components pin under the work, sit among its steps or ask at the end of the reply, keep versions, open in a panel, full screen or a docked player without restarting, send and draft messages with reference chips, and fall back to a line of text wherever they can't render. Includes askUser.",
    registryDependencies: ["agent-status", "button", "dialog"],
    files: [
      { path: "ui/chat-component.tsx", type: "registry:ui" },
      { path: "lib/chat-component-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/chat-component",
        examples:
          "https://fabricator.sharphaw.com/docs/components/chat-component#examples",
      },
    },
  },
  {
    name: "mcp-app",
    type: "registry:ui",
    title: "MCP App",
    description:
      "An MCP server's own UI in an AI chat, by the MCP Apps spec: the tool's ui:// page in a sandboxed frame under the CSP its resource declares, themed with the project's tokens in light and dark, sized as the page grows, full screen in place without reloading, with tool calls checked against their visibility, links confirmed by the person and messages drafted into the composer. mcpAppComponent renders every call whose tool has a page inside Thread; getMcpAppSandboxPage is the proxy page to serve from a second origin.",
    registryDependencies: [
      "density",
      "agent-status",
      "artifact",
      "button",
      "chat-component",
    ],
    files: [
      { path: "ui/mcp-app.tsx", type: "registry:ui" },
      { path: "lib/mcp-app-model.ts", type: "registry:lib" },
      { path: "lib/mcp-app-sandbox.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/mcp-app",
        examples:
          "https://fabricator.sharphaw.com/docs/components/mcp-app#examples",
      },
    },
  },
  {
    name: "chain-of-thought",
    type: "registry:ui",
    title: "Chain of Thought",
    description:
      'One reply\'s work as lines in the reply. The turn\'s own line reads "Working for 7s", then "Worked for 7s" in the same place, and folds what\'s under it: a line per kind of work ("Explored 2 files, 1 search", "Edited composer.tsx +6 −2") with what the agent says between them as normal text. The list only grows at its end, so nothing already written moves; each line opens onto its files, diffs, output or sources. Pure adapters for the AI SDK, ACP, the Claude Agent SDK and the Codex SDK.',
    dependencies: ["@fabricator-ui/icons"],
    registryDependencies: [
      "agent-status",
      "button",
      "chat-component",
      "reasoning",
      "tool-call",
      "file-diff",
      "todo-list",
      "citation",
      "markdown",
      "syntax-highlight",
      "bot-face",
    ],
    files: [
      { path: "ui/chain-of-thought.tsx", type: "registry:ui" },
      { path: "ui/agent-mark.tsx", type: "registry:ui" },
      { path: "ui/tool-result.tsx", type: "registry:ui" },
      { path: "lib/chain-of-thought-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/chain-of-thought",
        examples:
          "https://fabricator.sharphaw.com/docs/components/chain-of-thought#examples",
      },
    },
  },
  {
    name: "thread",
    type: "registry:ui",
    title: "Thread",
    description:
      "A whole AI chat: the transcript on Message Scroller, each reply's Chain of Thought and answer, and Chat Input docked under it. Edits and retries keep versions with a pager. Approvals and questions wait at the end of the reply, or are answered in words in the composer. One line over the composer says what is happening now and opens onto the plan and the queue. Nothing already written moves while a reply runs. Any controller: useLocalThread for the app's own model call, or the AI SDK binding.",
    registryDependencies: [
      "bot-face",
      "button",
      "chain-of-thought",
      "chat-component",
      "chat-input",
      "citation",
      "keyboard",
      "markdown",
      "message",
      "file-diff",
      "message-actions",
      "motion-policy",
      "message-response",
      "message-scroller",
      "popover",
      "questionnaire",
      "sheet",
      "todo-list",
      "tool-approval",
    ],
    files: [
      { path: "ui/thread.tsx", type: "registry:ui" },
      { path: "lib/thread-model.ts", type: "registry:lib" },
      { path: "lib/local-thread.ts", type: "registry:lib" },
      { path: "hooks/use-local-thread.ts", type: "registry:hook" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/thread",
        examples:
          "https://fabricator.sharphaw.com/docs/components/thread#examples",
      },
    },
  },
  {
    name: "agent-chat",
    type: "registry:ui",
    title: "Agent Chat",
    description:
      "A coding agent's chat on the agent runtime: Claude Code, Codex, Antigravity, Grok Build or Cursor, each on the login made in its own CLI. Thread shows the agent's work, asks for approvals at the end of the reply and queues what's sent meanwhile; Chat Input holds the agent's commands, the context meter, and the agent and its permissions, chosen before the first message. Stop cancels the turn on the runtime.",
    dependencies: ["@fabricator-ui/icons"],
    registryDependencies: [
      "agent-client",
      "button",
      "chat-input",
      "context-window",
      "model-picker",
      "popover",
      "thread",
    ],
    files: [{ path: "ui/agent-chat.tsx", type: "registry:ui" }],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/agent-chat",
        examples:
          "https://fabricator.sharphaw.com/docs/components/agent-chat#examples",
      },
    },
  },
  {
    name: "thread-ai-sdk",
    type: "registry:lib",
    title: "Thread from the AI SDK",
    description:
      "useAiSdkThread: the AI SDK's useChat as a Thread controller, with versions for retry and edit, a queue, approvals and client tool answers.",
    registryDependencies: ["thread", "chain-of-thought-ai-sdk"],
    files: [
      { path: "lib/thread-ai-sdk.ts", type: "registry:lib" },
      { path: "hooks/use-ai-sdk-thread.ts", type: "registry:hook" },
    ],
  },
  {
    name: "chain-of-thought-ai-sdk",
    type: "registry:lib",
    title: "Chain of Thought from the AI SDK",
    description:
      "fromAiSdkMessage: an AI SDK UIMessage as a chain run, for Claude, GPT, Gemini and Grok through useChat.",
    registryDependencies: ["chain-of-thought"],
    files: [{ path: "lib/chain-of-thought-ai-sdk.ts", type: "registry:lib" }],
  },
  {
    name: "agent-ui-message",
    type: "registry:lib",
    title: "Agent UI Message",
    description:
      "AgentUIMessage's metadata and data parts, shared by the agent runtime and its clients: usage and the context window, the plan, notices such as an agent that isn't signed in, and the session's state, modes, models and commands. Types and one merge function, no dependencies.",
    files: [{ path: "lib/agent-ui-message.ts", type: "registry:lib" }],
  },
  {
    name: "agent-client",
    type: "registry:lib",
    title: "Agent Client",
    description:
      "useAgentChat: a coding agent on the agent runtime as a Thread controller, with the agent's session for the Model Picker and Chat Input, approvals that continue the turn, and Stop that cancels it on the runtime. createReplayTransport plays recorded turns through the real useChat, for previews and tests.",
    dependencies: ["ai@^7.1.21", "@ai-sdk/react@^4.0.217"],
    registryDependencies: ["thread-ai-sdk", "agent-ui-message"],
    files: [
      { path: "lib/agent-client.ts", type: "registry:lib" },
      { path: "hooks/use-agent-chat.ts", type: "registry:hook" },
    ],
  },
  {
    name: "agent-stream",
    type: "registry:lib",
    title: "Agent Stream",
    description:
      "toAgentUIMessageStream: an AI SDK harness turn as an AgentUIMessage stream, with the agent, model, mode and usage as metadata, ACP plan and session updates as data parts, and a notice naming the sign-in command when the agent isn't signed in. Server code.",
    dependencies: ["ai@7.1.21"],
    registryDependencies: ["agent-ui-message"],
    files: [{ path: "lib/agent-stream.ts", type: "registry:lib" }],
  },
  {
    name: "agent-runtime",
    type: "registry:lib",
    title: "Agent Runtime",
    description:
      "createAgentRuntime and startAgentRuntime: Claude Code, Codex, Antigravity, Grok Build and Cursor through the AI SDK's ACP harness, each on the login made in its own CLI, served on loopback to a page, a desktop window or a phone. Chats, stop, resume and the installed agents, on web Request and Response. Server code.",
    dependencies: [
      "ai@7.1.21",
      "@ai-sdk/harness@2.0.15",
      "@ai-sdk/harness-acp@1.0.167",
      "ai-sdk-sandbox-local@0.1.2",
      "zod@^4.1.8",
    ],
    registryDependencies: ["agent-stream"],
    files: [
      { path: "lib/agent-runtime.ts", type: "registry:lib" },
      { path: "lib/agent-presets.ts", type: "registry:lib" },
      { path: "lib/agent-sources.ts", type: "registry:lib" },
      { path: "lib/agent-runtime-serve.ts", type: "registry:lib" },
    ],
  },
  {
    name: "chain-of-thought-acp",
    type: "registry:lib",
    title: "Chain of Thought from ACP",
    description:
      "applyAcpUpdate, applyAcpPermission and applyAcpStopReason: Agent Client Protocol updates as a chain run, for Claude, Codex, Gemini CLI, Grok Build and other ACP agents.",
    registryDependencies: ["chain-of-thought"],
    files: [{ path: "lib/chain-of-thought-acp.ts", type: "registry:lib" }],
  },
  {
    name: "chain-of-thought-claude-agent",
    type: "registry:lib",
    title: "Chain of Thought from the Claude Agent SDK",
    description:
      "applyClaudeAgentMessage and applyClaudeAgentPermission: the Claude Agent SDK's messages as a chain run, sub-agents nested under their Task calls.",
    registryDependencies: ["chain-of-thought"],
    files: [
      { path: "lib/chain-of-thought-claude-agent.ts", type: "registry:lib" },
    ],
  },
  {
    name: "chain-of-thought-codex",
    type: "registry:lib",
    title: "Chain of Thought from the Codex SDK",
    description:
      "applyCodexEvent: the Codex SDK's thread events (and codex exec --json lines) as a chain run.",
    registryDependencies: ["chain-of-thought"],
    files: [{ path: "lib/chain-of-thought-codex.ts", type: "registry:lib" }],
  },
  {
    name: "context-window",
    type: "registry:ui",
    title: "Context Window",
    description:
      "What fills a model's context window and how much is left: the used total in the composer meter's level colours, one bar with a part per category, and the categories as its legend, files under them removable. Clear and Compact end the panel. For a Popover from Chat Input's meter or a settings sheet.",
    registryDependencies: ["button", "skeleton", "spinner"],
    files: [
      { path: "ui/context-window.tsx", type: "registry:ui" },
      { path: "lib/context-window-model.ts", type: "registry:lib" },
      { path: "lib/chat-input-model.ts", type: "registry:lib" },
      { path: "lib/mention-model.ts", type: "registry:lib" },
      { path: "lib/segmented-meter-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/context-window",
        examples:
          "https://fabricator.sharphaw.com/docs/components/context-window#examples",
      },
    },
  },
  {
    name: "citation",
    type: "registry:ui",
    title: "Citation",
    description:
      'Where a reply\'s claims come from: small numbered marks in the line that preview their source on hover or focus and light its row in the list when pressed. Three or more marks in a row fold into "2 +2". Under the reply, a favicon stack and "4 sources" open the numbered list. Markdown turns [^1], [1] and 【1】 into marks.',
    dependencies: ["@fabricator-ui/icons", "class-variance-authority"],
    registryDependencies: ["button", "hover-card", "motion-policy", "skeleton"],
    files: [
      { path: "ui/citation.tsx", type: "registry:ui" },
      { path: "ui/citation-hover-card.tsx", type: "registry:ui" },
      { path: "lib/citation-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/citation",
        examples:
          "https://fabricator.sharphaw.com/docs/components/citation#examples",
      },
    },
  },
  {
    name: "message-response",
    type: "registry:ui",
    title: "Message Response",
    description:
      "An assistant's reply in a Message: Markdown with no frame, at the message's reading size, that streams in behind a caret, says it's thinking before the first word and that nothing came if nothing did. Files, skills and other mentions the app knows become Message's chips; citation markers go to Citation.",
    registryDependencies: ["message", "markdown", "mention-model"],
    files: [{ path: "ui/message-response.tsx", type: "registry:ui" }],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/message-response",
        examples:
          "https://fabricator.sharphaw.com/docs/components/message-response#examples",
      },
    },
  },
  {
    name: "message-actions",
    type: "registry:ui",
    title: "Message Actions",
    description:
      'What a person does with a finished reply, in a row of quiet icon buttons under it: Copy swaps to a check, Retry asks again, thumbs up and down rate it and a bad rating asks why in place, and "2 / 2" steps through the replies retries made. A stopped reply says so with Continue.',
    registryDependencies: ["button", "tooltip"],
    files: [
      { path: "ui/message-actions.tsx", type: "registry:ui" },
      { path: "ui/message-actions-button.tsx", type: "registry:ui" },
      { path: "lib/message-actions-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/message-actions",
        examples:
          "https://fabricator.sharphaw.com/docs/components/message-actions#examples",
      },
    },
  },
  {
    name: "file-diff",
    type: "registry:ui",
    title: "File Diff",
    description:
      'An edit an agent made to one file: the path with its counts and a five-square share, then unified rows that stream in with both line numbers, soft green and red, coloured in the file\'s language, and fold away once the edit lands. Long unchanged runs fold; split view on wide containers; too large, binary, renamed and failed edits keep to one row. Edits group under "Edited 3 files".',
    dependencies: ["@fabricator-ui/icons"],
    registryDependencies: [
      "agent-status",
      "badge",
      "button",
      "spring-model",
      "syntax-highlight",
      "motion-policy",
    ],
    files: [
      { path: "ui/file-diff.tsx", type: "registry:ui" },
      { path: "lib/file-diff-model.ts", type: "registry:lib" },
      { path: "lib/word-diff-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/file-diff",
        examples:
          "https://fabricator.sharphaw.com/docs/components/file-diff#examples",
      },
    },
  },
  {
    name: "image-generation",
    type: "registry:ui",
    title: "Image Generation",
    description:
      "An image being made, its box held at the image's aspect ratio from the first frame: a dot field that drifts, follows the progress and bends under the pointer, a partial image that sharpens, then the image opening out of the field with Copy, Download, Regenerate and a full preview. A failed or stopped one offers Try again. ImageGenerationGrid lays one to four results out as one object, with arrow keys, one opened large with thumbs, Use in chat and Regenerate.",
    registryDependencies: ["agent-status", "attachment", "button", "dialog"],
    files: [
      { path: "ui/image-generation.tsx", type: "registry:ui" },
      { path: "ui/image-generation-viewer.tsx", type: "registry:ui" },
      { path: "lib/image-generation-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/image-generation",
        examples:
          "https://fabricator.sharphaw.com/docs/components/image-generation#examples",
      },
    },
  },
  {
    name: "test-results",
    type: "registry:ui",
    title: "Test Results",
    description:
      "A test run an agent started. In a chat it is one line that opens onto what failed, with Fix both and Run again. On its own it is a card: passed, failed and skipped counts, a bar in status colours, a filter that opens on failures, and suites with each message, stack and Open at line. Reads JUnit XML and Vitest JSON.",
    registryDependencies: ["agent-status", "button", "syntax-highlight"],
    files: [
      { path: "ui/test-results.tsx", type: "registry:ui" },
      { path: "lib/test-results-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/test-results",
        examples:
          "https://fabricator.sharphaw.com/docs/components/test-results#examples",
      },
    },
  },
  {
    name: "tool-approval",
    type: "registry:ui",
    title: "Tool Approval",
    description:
      "An agent asks before it runs a tool: a small card with the question and what would run, then Allow once, with the ways to always allow in its menu, and Deny, with a reason when asked. Risky tools hold to allow. Once answered it is one line; in the composer's place it answers to ↵, ⌘↵ and Esc.",
    registryDependencies: [
      "agent-status",
      "button",
      "dropdown-menu",
      "hold-button",
      "input",
      "kbd",
      "syntax-highlight",
    ],
    files: [
      { path: "ui/tool-approval.tsx", type: "registry:ui" },
      { path: "ui/tool-approval-menu.tsx", type: "registry:ui" },
      { path: "lib/tool-approval-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/tool-approval",
        examples:
          "https://fabricator.sharphaw.com/docs/components/tool-approval#examples",
      },
    },
  },
  {
    name: "todo-list",
    type: "registry:ui",
    title: "Todo List",
    description:
      'An agent\'s plan for the run on a lifted card. Folded, it\'s one row: a ring that fills as tasks finish, the title, the task the agent is on and "2 of 5". Open, each task\'s mark moves from a ring to a spinner to a check and the current one is lit and shimmers by its active form. It keeps the current task in view and folds to "Plan done" once every task is finished.',
    registryDependencies: ["agent-status", "skeleton"],
    files: [
      { path: "ui/todo-list.tsx", type: "registry:ui" },
      { path: "lib/todo-list-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/todo-list",
        examples:
          "https://fabricator.sharphaw.com/docs/components/todo-list#examples",
      },
    },
  },
  {
    name: "video-player",
    type: "registry:ui",
    title: "Video Player",
    description:
      "A video with its own controls over the picture: a seek bar with chapters and a time preview, skip, volume, captions, speed, picture in picture, full screen and the common keyboard shortcuts. A compact variant keeps play, the seek bar, the time, mute and full screen, and a playing video can move to another place in the app.",
    registryDependencies: ["spinner", "pointer-focus", "network"],
    files: [
      { path: "ui/video-player.tsx", type: "registry:ui" },
      { path: "lib/media-progress.ts", type: "registry:lib" },
      { path: "lib/video-playback.ts", type: "registry:lib" },
      { path: "lib/video-player-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/video-player",
        examples:
          "https://fabricator.sharphaw.com/docs/components/video-player#examples",
      },
    },
  },
  {
    name: "media-grid",
    type: "registry:ui",
    title: "Media Grid",
    description:
      "Up to four pictures or videos in one block, each opening full screen to swipe through them all. More than four are counted on the last one, and a picture on its own keeps its shape.",
    registryDependencies: ["attachment", "locale", "spinner"],
    files: [
      { path: "ui/media-grid.tsx", type: "registry:ui" },
      { path: "lib/media-grid-labels.ts", type: "registry:lib" },
      { path: "lib/media-grid-model.ts", type: "registry:lib" },
      { path: "lib/video-player-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/media-grid",
        examples:
          "https://fabricator.sharphaw.com/docs/components/media-grid#examples",
      },
    },
  },
  {
    name: "audio-player",
    type: "registry:ui",
    title: "Audio Player",
    description:
      "An audio file on a card: the artwork, title and artist, a seek bar drawn as the file's waveform, the time played and left, skip back and forward, speed and volume. A cover variant shows a large artwork that breathes with the music, and a compact variant fits play, the waveform, the time and the speed on one row.",
    registryDependencies: ["spinner", "pointer-focus", "network"],
    files: [
      { path: "ui/audio-player.tsx", type: "registry:ui" },
      { path: "lib/media-progress.ts", type: "registry:lib" },
      { path: "lib/audio-player-model.ts", type: "registry:lib" },
      { path: "lib/video-player-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/audio-player",
        examples:
          "https://fabricator.sharphaw.com/docs/components/audio-player#examples",
      },
    },
  },
  {
    name: "image-compare",
    type: "registry:ui",
    title: "Image Compare",
    description:
      "Two pictures of one scene in a single frame, split by a line you drag. The line bends like jelly and the picture is cut along it; a click or a key glides it there and a flick sends it to the edge.",
    registryDependencies: ["frame-scheduler", "motion-policy"],
    files: [
      { path: "ui/image-compare.tsx", type: "registry:ui" },
      { path: "lib/image-compare-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/image-compare",
        examples:
          "https://fabricator.sharphaw.com/docs/components/image-compare#examples",
      },
    },
  },
  {
    name: "rating",
    type: "registry:ui",
    title: "Rating",
    description:
      "A row of stars that holds a score. Hover previews it, a click or a drag sets it, in whole or half stars; read-only it shows any fraction. Yellow by default, or primary and the status colours.",
    files: [
      { path: "ui/rating.tsx", type: "registry:ui" },
      { path: "lib/rating-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/rating",
        examples:
          "https://fabricator.sharphaw.com/docs/components/rating#examples",
      },
    },
  },
  {
    name: "folder",
    type: "registry:ui",
    title: "Folder",
    description:
      "A folder as a tile, the way a drive shows one: its first files or thumbnails peeking out, a cover for badges and avatars, its name and details. Hover lifts the files out and tips the front open. Any palette colour, solid or glass.",
    files: [
      { path: "ui/folder.tsx", type: "registry:ui" },
      { path: "lib/folder-model.ts", type: "registry:lib" },
    ],
    registryDependencies: ["palette-model"],
    categories: ["content"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/folder",
        examples:
          "https://fabricator.sharphaw.com/docs/components/folder#examples",
      },
    },
  },
  {
    name: "device",
    type: "registry:ui",
    title: "Device",
    description:
      "A device around anything you want to show: a screenshot, a video, an iframe or live components. Safari, Chrome and Windows 11 windows, and an iPhone, iPad and Android phone drawn in their real proportions, with status bars, cameras and buttons.",
    registryDependencies: ["pointer-focus"],
    files: [
      { path: "ui/device.tsx", type: "registry:ui" },
      { path: "lib/device-model.ts", type: "registry:lib" },
    ],
    categories: ["content"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/device",
        examples:
          "https://fabricator.sharphaw.com/docs/components/device#examples",
      },
    },
  },
  {
    name: "hold-button",
    type: "registry:ui",
    title: "Hold Button",
    description:
      "A button that confirms only when held for its whole duration: it fills as you hold, springs back and shakes if you let go early, and shows a check when done. For actions worth a second thought, without a dialog.",
    files: [
      { path: "ui/hold-button.tsx", type: "registry:ui" },
      { path: "lib/hold-button-model.ts", type: "registry:lib" },
    ],
    registryDependencies: ["fluid-hover", "spring-model", "motion-policy"],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/hold-button",
        examples:
          "https://fabricator.sharphaw.com/docs/components/hold-button#examples",
      },
    },
  },
  {
    name: "slide-to-confirm",
    type: "registry:ui",
    title: "Slide to Confirm",
    description:
      "A track whose thumb you slide to the end to commit. It follows the finger, gives like rubber past the ends, springs back short of the end, and confirms from the keyboard with Enter.",
    files: [
      { path: "ui/slide-to-confirm.tsx", type: "registry:ui" },
      { path: "lib/slide-to-confirm-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/slide-to-confirm",
        examples:
          "https://fabricator.sharphaw.com/docs/components/slide-to-confirm#examples",
      },
    },
  },
  {
    name: "stepper",
    type: "registry:ui",
    title: "Stepper",
    description:
      "The steps of a flow and where the person is in it. Each step's bar fills up to the current one, finished steps draw a check and a step with an error shows its mark. Steps can be buttons, in a row or a column.",
    files: [
      { path: "ui/stepper.tsx", type: "registry:ui" },
      { path: "lib/stepper-model.ts", type: "registry:lib" },
    ],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/stepper",
        examples:
          "https://fabricator.sharphaw.com/docs/components/stepper#examples",
      },
    },
  },
  {
    name: "morph-island",
    type: "registry:ui",
    title: "Morph Island",
    description:
      "One pill that morphs between live activities: a timer, an upload, a call. Width springs before height, so a change lands sideways and then drops, the island keeps its volume and gives a small squash, and the states cross-fade through a blur.",
    files: [
      { path: "ui/morph-island.tsx", type: "registry:ui" },
      { path: "lib/morph-island-model.ts", type: "registry:lib" },
    ],
    registryDependencies: ["spring-model", "motion-policy"],
    categories: ["basics"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/morph-island",
        examples:
          "https://fabricator.sharphaw.com/docs/components/morph-island#examples",
      },
    },
  },
  {
    name: "password-strength",
    type: "registry:ui",
    title: "Password Strength",
    description:
      "Four bars under a password field that fill one after another as the password gets stronger, from the destructive role to success, with a word for how strong it is.",
    files: [
      { path: "ui/password-strength.tsx", type: "registry:ui" },
      { path: "lib/password-strength-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/password-strength",
        examples:
          "https://fabricator.sharphaw.com/docs/components/password-strength#examples",
      },
    },
  },
  {
    name: "segmented-meter",
    type: "registry:ui",
    title: "Segmented Meter",
    description:
      "Parts of one total in a single bar with a legend, such as storage by kind. Each part takes a chart series colour and springs to a new size while the rest slide over.",
    files: [
      { path: "ui/segmented-meter.tsx", type: "registry:ui" },
      { path: "lib/segmented-meter-model.ts", type: "registry:lib" },
    ],
    categories: ["content"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/segmented-meter",
        examples:
          "https://fabricator.sharphaw.com/docs/components/segmented-meter#examples",
      },
    },
  },
  {
    name: "delta",
    type: "registry:ui",
    title: "Delta",
    description:
      "A change against the previous period as a status badge: a sign, one decimal and an arrow, green when it moved the way it should and red when it didn't, in percent or points. No change is an outline; a missing comparison says No data.",
    files: [
      { path: "ui/delta.tsx", type: "registry:ui" },
      { path: "lib/delta-model.ts", type: "registry:lib" },
    ],
    registryDependencies: ["badge"],
    categories: ["content"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/delta",
        examples:
          "https://fabricator.sharphaw.com/docs/components/delta#examples",
      },
    },
  },
  {
    name: "bottom-nav",
    type: "registry:ui",
    title: "Bottom Nav",
    description:
      "A phone app's bottom bar that adapts to the page: tabs whose current one opens its name on a sliding highlight, a search that splits off and opens into a field, capsules of actions, an accessory above, and a plane that folds the tabs while search is open or the page scrolls.",
    files: [
      { path: "ui/bottom-nav.tsx", type: "registry:ui" },
      { path: "lib/bottom-nav-model.ts", type: "registry:lib" },
    ],
    registryDependencies: [
      "fluid-hover",
      "spring-model",
      "spinner",
      "use-render",
      "motion-policy",
    ],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/bottom-nav",
        examples:
          "https://fabricator.sharphaw.com/docs/components/bottom-nav#examples",
      },
    },
  },
  {
    name: "text-motion",
    type: "registry:ui",
    title: "Text Motion",
    description:
      "Text that plays in by character, word or line. Effects are layers that combine (fade, blur, rise, mask, flip, scramble, typing), with shimmer and wave loops, a group that plays lines in sequence and a rotating word. Timed by the motion roles.",
    registryDependencies: ["frame-scheduler", "motion-policy"],
    files: [
      { path: "ui/text-motion.tsx", type: "registry:ui" },
      { path: "lib/text-motion-model.ts", type: "registry:lib" },
    ],
    categories: ["typography"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/text-motion",
        examples:
          "https://fabricator.sharphaw.com/docs/components/text-motion#examples",
      },
    },
  },
  {
    name: "sweep",
    type: "registry:ui",
    title: "Sweep",
    description:
      "Changes the whole page behind a light that crosses the screen, from an edge or from the control that was pressed. For the one step that changes everything: signing in, paying, opening the product.",
    registryDependencies: ["motion-policy", "palette-model"],
    files: [
      { path: "ui/sweep.tsx", type: "registry:ui" },
      { path: "lib/sweep-layers.ts", type: "registry:lib" },
      { path: "lib/sweep-light.ts", type: "registry:lib" },
      { path: "lib/sweep-model.ts", type: "registry:lib" },
    ],
    categories: ["overlay"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/sweep",
        examples:
          "https://fabricator.sharphaw.com/docs/components/sweep#examples",
      },
    },
  },
  {
    name: "blueprint",
    type: "registry:ui",
    title: "Blueprint",
    description:
      "Sketches a component into place: a dot field ripples out, guides and a dotted outline draw the frame with its size and a clock, each box, line of text and icon is traced under a reticle, then the content fades in as the drawing clears. Timed by the reveal motion role.",
    registryDependencies: ["motion-policy"],
    files: [
      { path: "ui/blueprint.tsx", type: "registry:ui" },
      { path: "lib/blueprint-model.ts", type: "registry:lib" },
    ],
    categories: ["basics"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/foundations/loader#blueprint",
        examples:
          "https://fabricator.sharphaw.com/docs/foundations/loader#blueprint",
      },
    },
  },
  {
    name: "preview-rail",
    type: "registry:ui",
    title: "Preview Rail",
    description:
      "A rail of thin ticks, one per section, that swell around the pointer like a dock, with a card beside the rail naming the section it's on. A finger scrubs along it.",
    files: [
      { path: "ui/preview-rail.tsx", type: "registry:ui" },
      { path: "lib/preview-rail-model.ts", type: "registry:lib" },
    ],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/preview-rail",
        examples:
          "https://fabricator.sharphaw.com/docs/components/preview-rail#examples",
      },
    },
  },
  {
    name: "model-picker",
    type: "registry:ui",
    title: "Model Picker",
    description:
      "The model switcher's panel: a reasoning effort slider that warms from blue to violet, routing tiles such as Auto, and the models grouped by provider. It goes in a popover of your own.",
    registryDependencies: ["motion-policy"],
    files: [
      { path: "ui/model-picker.tsx", type: "registry:ui" },
      { path: "lib/model-picker-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/model-picker",
        examples:
          "https://fabricator.sharphaw.com/docs/components/model-picker#examples",
      },
    },
  },
  {
    name: "date-picker",
    type: "registry:ui",
    title: "Date Picker",
    description:
      "A date field that opens a calendar, with an optional column of times, or a grid of months or years, a display format, a minimum and maximum, typing on request and a form value.",
    // @internationalized/date is for the React Aria calendar; date-fns reads
    // and writes the text in every base.
    dependencies: ["date-fns", "@internationalized/date"],
    registryDependencies: [
      "button",
      "calendar",
      "date-locale",
      "fluid-hover",
      "input-group",
      "popover",
      "time-input",
      "keyboard",
      "locale",
    ],
    files: [
      { path: "ui/date-picker.tsx", type: "registry:ui" },
      { path: "lib/date-picker-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/date-picker",
        examples:
          "https://fabricator.sharphaw.com/docs/components/date-picker#examples",
      },
    },
  },
  {
    name: "multi-select",
    type: "registry:ui",
    title: "Multi Select",
    description:
      "A searchable list for picking several options, shown as chips in the field that pop in, wipe out and glide into place. The list stays open between picks.",
    registryDependencies: ["fluid-hover", "density", "combobox-window"],
    files: [
      { path: "ui/multi-select.tsx", type: "registry:ui" },
      { path: "lib/multi-select-model.ts", type: "registry:lib" },
      { path: "hooks/use-chip-presence.ts", type: "registry:hook" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/multi-select",
        examples:
          "https://fabricator.sharphaw.com/docs/components/multi-select#examples",
      },
    },
  },
  {
    name: "toolbar",
    type: "registry:ui",
    title: "Toolbar",
    description:
      "A row or column of commands, icon-only or with labels, in groups split by hairlines: raised, ghost or inverted, with toggle groups, links and a field. One Tab stop and arrow keys between items.",
    registryDependencies: ["fluid-hover"],
    files: [
      { path: "ui/toolbar.tsx", type: "registry:ui" },
      { path: "lib/toolbar-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/toolbar",
        examples:
          "https://fabricator.sharphaw.com/docs/components/toolbar#examples",
      },
    },
  },
  {
    name: "data-table",
    type: "registry:ui",
    title: "Data Table",
    description:
      "A TanStack table drawn as one sticky-headed grid: typed columns, sorting, Notion-style filters in header popovers, rows in groups, cells that edit in place, pinned and resizable columns, 10,000 virtual rows, infinite scroll or pages from a loader, loading and empty states, a selection bar, table settings and an optional footer of calculations. From one line, or in parts of your own.",
    // @internationalized/date is for the React Aria date filter's
    // RangeCalendar, as with Date Picker.
    dependencies: [
      "@tanstack/react-table@^9.3.8",
      "@tanstack/react-virtual@^3.15.4",
      "@internationalized/date",
    ],
    registryDependencies: [
      "command-set",
      "control-menu",
      "locale",
      "palette-model",
      "avatar",
      "badge",
      "button",
      "calendar",
      "checkbox",
      "density",
      "dropdown-menu",
      "empty",
      "input",
      "input-group",
      "popover",
      "progress",
      "select",
      "separator",
      "skeleton",
      "sortable",
      "switch",
      "toggle-group",
      "keyboard",
    ],
    files: [
      { path: "ui/data-table.tsx", type: "registry:ui" },
      { path: "ui/data-table-cells.tsx", type: "registry:ui" },
      { path: "ui/data-table-commands.tsx", type: "registry:ui" },
      { path: "ui/data-table-content.tsx", type: "registry:ui" },
      { path: "ui/data-table-context.tsx", type: "registry:ui" },
      { path: "ui/data-table-editors.tsx", type: "registry:ui" },
      { path: "ui/data-table-filters.tsx", type: "registry:ui" },
      { path: "ui/data-table-footer.tsx", type: "registry:ui" },
      { path: "ui/data-table-header.tsx", type: "registry:ui" },
      { path: "ui/data-table-pagination.tsx", type: "registry:ui" },
      { path: "ui/data-table-rows.tsx", type: "registry:ui" },
      { path: "ui/data-table-scroll.tsx", type: "registry:ui" },
      { path: "ui/data-table-selection.tsx", type: "registry:ui" },
      { path: "ui/data-table-settings.tsx", type: "registry:ui" },
      { path: "hooks/use-data-table.ts", type: "registry:hook" },
      { path: "hooks/use-data-table-commands.ts", type: "registry:hook" },
      { path: "hooks/use-data-table-loader.ts", type: "registry:hook" },
      { path: "lib/data-table-column-model.ts", type: "registry:lib" },
      { path: "lib/data-table-features.ts", type: "registry:lib" },
      { path: "lib/data-table-group-model.ts", type: "registry:lib" },
      { path: "lib/data-table-labels.ts", type: "registry:lib" },
      { path: "lib/data-table-model.ts", type: "registry:lib" },
      { path: "lib/data-table-tree-model.ts", type: "registry:lib" },
    ],
    categories: ["data"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/data-table",
        examples:
          "https://fabricator.sharphaw.com/docs/components/data-table#examples",
      },
    },
  },
  {
    name: "controls",
    type: "registry:ui",
    title: "Controls",
    description:
      "The settings panel of a design tool, an editor or a playground: over twenty-five controls on one grid, from scrubbed numbers, segments and colors to gradients, easing curves, objects and lists, with search, groups, reset, mixed selections, variables and a store where a change draws one row.",
    registryDependencies: [
      "button",
      "checkbox",
      "collapsible",
      "color-picker",
      "combobox",
      "dropdown-menu",
      "frame-scheduler",
      "input",
      "input-group",
      "input-number-model",
      "keyboard",
      "network",
      "popover",
      "select",
      "skeleton",
      "slider",
      "sortable",
      "spinner",
      "spring-model",
      "switch",
      "tabs",
      "tracked-store",
    ],
    files: [
      { path: "ui/controls.tsx", type: "registry:ui" },
      { path: "ui/control.tsx", type: "registry:ui" },
      { path: "ui/control-number.tsx", type: "registry:ui" },
      { path: "ui/control-layout.tsx", type: "registry:ui" },
      { path: "ui/control-choice.tsx", type: "registry:ui" },
      { path: "ui/control-text.tsx", type: "registry:ui" },
      { path: "ui/control-color.tsx", type: "registry:ui" },
      { path: "ui/control-file.tsx", type: "registry:ui" },
      { path: "ui/control-motion.tsx", type: "registry:ui" },
      { path: "ui/control-list.tsx", type: "registry:ui" },
      { path: "ui/controls-fields.tsx", type: "registry:ui" },
      { path: "hooks/use-controls.ts", type: "registry:hook" },
      { path: "hooks/use-scrub.ts", type: "registry:hook" },
      { path: "lib/controls-model.ts", type: "registry:lib" },
      { path: "lib/control-gradient-model.ts", type: "registry:lib" },
      { path: "lib/control-motion-model.ts", type: "registry:lib" },
    ],
    categories: ["advanced"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/controls",
        examples:
          "https://fabricator.sharphaw.com/docs/components/controls#examples",
      },
    },
  },
  {
    name: "palette-model",
    type: "registry:lib",
    title: "Palette Model",
    description:
      "The colours a person gives an option, a column or an event, per theme.",
    files: [{ path: "lib/palette-model.ts", type: "registry:lib" }],
  },
  {
    name: "record-properties-model",
    type: "registry:lib",
    title: "Record Properties Model",
    description: "Shared field formatting, filtering and comparison.",
    files: [
      { path: "lib/file-upload-model.ts", type: "registry:lib" },
      { path: "lib/property-labels.ts", type: "registry:lib" },
      { path: "lib/data-table-model.ts", type: "registry:lib" },
      { path: "lib/property-model.ts", type: "registry:lib" },
      { path: "lib/property-types.ts", type: "registry:lib" },
      { path: "lib/phone-model.ts", type: "registry:lib" },
      { path: "hooks/use-property-types.ts", type: "registry:hook" },
    ],
  },
  {
    name: "control-menu",
    type: "registry:lib",
    title: "Control menu",
    description:
      "A menu written as data, from its own button or at a point of the window.",
    registryDependencies: ["button", "dropdown-menu", "tooltip"],
    files: [{ path: "ui/control-menu.tsx", type: "registry:ui" }],
  },
  {
    name: "properties",
    type: "registry:ui",
    title: "Properties",
    description:
      "Typed fields read and edited as rows: a picker per type, files and pictures, settings behind each label, validation, and your own types beside the built-in ones.",
    // @internationalized/date is for React Aria's calendar in the date picker.
    dependencies: ["@internationalized/date"],
    registryDependencies: [
      "command-set",
      "control-menu",
      "date-locale",
      "locale",
      "notices",
      "palette-model",
      "record-properties-model",
      "sortable",
      "audio-player",
      "button",
      "calendar",
      "checkbox",
      "color-picker",
      "command",
      "date-picker",
      "dropdown-menu",
      "file-upload",
      "input",
      "input-group",
      "popover",
      "rating",
      "spinner",
      "switch",
      "textarea",
      "time-input",
      "tooltip",
      "video-player",
      "keyboard",
      "deferred",
      "skeleton",
    ],
    files: [
      { path: "ui/properties.tsx", type: "registry:ui" },
      { path: "ui/property-controls.tsx", type: "registry:ui" },
      { path: "ui/property-editor.tsx", type: "registry:ui" },
      { path: "ui/property-files.tsx", type: "registry:ui" },
      { path: "ui/property-icons.tsx", type: "registry:ui" },
      { path: "ui/property-list.tsx", type: "registry:ui" },
      { path: "ui/property-list-root.tsx", type: "registry:ui" },
      { path: "ui/property-manager.tsx", type: "registry:ui" },
      { path: "ui/property-settings.tsx", type: "registry:ui" },
      { path: "ui/property-settings-panels.tsx", type: "registry:ui" },
      { path: "ui/property-value.tsx", type: "registry:ui" },
      { path: "hooks/use-delayed-save.ts", type: "registry:hook" },
      { path: "hooks/use-property-commands.ts", type: "registry:hook" },
      { path: "hooks/use-property-files.ts", type: "registry:hook" },
      { path: "hooks/use-property-format.ts", type: "registry:hook" },
      { path: "hooks/use-property-list.ts", type: "registry:hook" },
      { path: "hooks/use-property-settings.ts", type: "registry:hook" },
      { path: "lib/property-list-model.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "data-table-properties",
    type: "registry:lib",
    title: "Data Table Properties",
    description:
      "Data Table columns made from a list of properties: the same values, editors, order and filters as a card and a record.",
    registryDependencies: [
      "data-table",
      "properties",
      "record-properties-model",
      "keyboard",
    ],
    files: [
      { path: "ui/data-table-properties.tsx", type: "registry:ui" },
      { path: "lib/property-columns.ts", type: "registry:lib" },
    ],
  },
  {
    name: "filter-builder",
    type: "registry:ui",
    title: "Filter Builder",
    description:
      "Filters people build from their own properties: conditions in groups that match all or any, and a sort by several properties, in the page, a popover or a drawer.",
    registryDependencies: [
      "command-set",
      "locale",
      "properties",
      "record-properties-model",
      "sortable",
      "button",
      "drawer",
      "input",
      "popover",
      "use-mobile",
    ],
    files: [
      { path: "ui/filter-builder.tsx", type: "registry:ui" },
      { path: "ui/filter-builder-controls.tsx", type: "registry:ui" },
      { path: "ui/sort-builder.tsx", type: "registry:ui" },
      { path: "hooks/use-filter-builder.ts", type: "registry:hook" },
      { path: "hooks/use-sort-builder.ts", type: "registry:hook" },
      { path: "lib/filter-builder-labels.ts", type: "registry:lib" },
      { path: "lib/filter-builder-model.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "record-view",
    type: "registry:ui",
    title: "Record View",
    description:
      "One record in a side panel over a live screen, a center dialog or a full page.",
    registryDependencies: [
      "command-set",
      "control-menu",
      "locale",
      "button",
      "density",
      "dialog",
      "dropdown-menu",
      "skeleton",
      "spinner",
      "keyboard",
    ],
    files: [
      { path: "ui/record-view.tsx", type: "registry:ui" },
      { path: "ui/record-view-parts.tsx", type: "registry:ui" },
      { path: "ui/record-view-header.tsx", type: "registry:ui" },
      { path: "ui/record-view-title.tsx", type: "registry:ui" },
      { path: "hooks/use-record-view.ts", type: "registry:hook" },
      { path: "lib/record-view-model.ts", type: "registry:lib" },
      { path: "lib/record-view-labels.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "kanban",
    type: "registry:ui",
    title: "Kanban",
    description:
      "A board of columns and cards: drag and drop, keyboard moves, swimlanes, typed properties, filters, grouping, selection, quick create, limits and cursor pagination.",
    dependencies: ["@tanstack/react-virtual@^3.15.4"],
    registryDependencies: [
      "command-set",
      "control-menu",
      "locale",
      "notices",
      "palette-model",
      "record-properties-model",
      "properties",
      "sortable",
      "button",
      "drawer",
      "input",
      "input-group",
      "skeleton",
      "textarea",
      "keyboard",
      "motion-policy",
      "deferred",
    ],
    files: [
      { path: "ui/kanban.tsx", type: "registry:ui" },
      { path: "ui/kanban-actions.tsx", type: "registry:ui" },
      { path: "ui/kanban-card.tsx", type: "registry:ui" },
      { path: "ui/kanban-column.tsx", type: "registry:ui" },
      { path: "ui/kanban-composer.tsx", type: "registry:ui" },
      { path: "ui/kanban-drag.tsx", type: "registry:ui" },
      { path: "ui/kanban-messages.tsx", type: "registry:ui" },
      { path: "ui/kanban-toolbar.tsx", type: "registry:ui" },
      { path: "hooks/use-kanban.ts", type: "registry:hook" },
      { path: "hooks/use-kanban-commands.ts", type: "registry:hook" },
      { path: "hooks/use-kanban-keys.ts", type: "registry:hook" },
      { path: "hooks/use-kanban-pages.ts", type: "registry:hook" },
      { path: "lib/kanban-labels.ts", type: "registry:lib" },
      { path: "lib/kanban-model.ts", type: "registry:lib" },
      { path: "lib/kanban-steps.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "event-calendar-model",
    type: "registry:lib",
    title: "Event Calendar model and event store",
    description:
      "Events, recurrence, the month loader and the store that saves changes with undo, shared by the Event Calendar and the Resource Timeline.",
    dependencies: ["@date-fns/tz@^1.5.0", "date-fns"],
    registryDependencies: ["command-set", "locale", "notices", "palette-model"],
    files: [
      { path: "lib/event-calendar-model.ts", type: "registry:lib" },
      { path: "lib/event-calendar-recurrence.ts", type: "registry:lib" },
      { path: "lib/event-calendar-loader.ts", type: "registry:lib" },
      { path: "lib/event-calendar-labels.ts", type: "registry:lib" },
      { path: "hooks/use-event-store.ts", type: "registry:hook" },
      { path: "hooks/use-event-commands.ts", type: "registry:hook" },
      { path: "hooks/use-event-form.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    // The parts around either grid: neither installs the other's.
    name: "event-calendar-panels",
    type: "registry:lib",
    title: "Event Calendar panels",
    description:
      "The header's parts, event details, form, menu and dialogs the Event Calendar and the Resource Timeline share.",
    registryDependencies: [
      "density",
      "command-set",
      "event-calendar-model",
      "frame-scheduler",
      "locale",
      "use-render",
      "toast",
      "button",
      "calendar",
      "checkbox",
      "combobox",
      "context-menu",
      "date-picker",
      "dialog",
      "drawer",
      "field",
      "input",
      "kbd",
      "popover",
      "radio-group",
      "select",
      "switch",
      "textarea",
      "time-input",
      "deferred",
    ],
    files: [
      { path: "ui/event-calendar-panels.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-context.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-controls.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-details.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-dialogs.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-form.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-mini-month.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-event.tsx", type: "registry:ui" },
      { path: "ui/event-drag-source.tsx", type: "registry:ui" },
      { path: "hooks/use-event-drop.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "event-calendar",
    type: "registry:ui",
    title: "Event Calendar",
    description:
      "A Google Calendar-class scheduler on FullCalendar: day, N-day, week, month and agenda views, drag to create, move and resize, recurring events with scoped edits, time zones, a month-by-month loader, optimistic changes with undo, keyboard moves and shortcuts, settings, a mini month and a calendar list.",
    // FullCalendar 7 needs temporal-polyfill beside it, and
    // @tanstack/react-virtual draws the agenda's days in view.
    dependencies: [
      "@fullcalendar/react@^7.2.0",
      "temporal-polyfill@^1.0.9",
      "@tanstack/react-virtual@^3.15.4",
    ],
    registryDependencies: [
      "event-calendar-model",
      "event-calendar-panels",
      "button",
      "context-menu",
      "density",
      "empty",
      "locale",
      "motion-policy",
    ],
    files: [
      { path: "ui/event-calendar.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-root.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-engine.tsx", type: "registry:ui" },
      { path: "ui/event-calendar-agenda.tsx", type: "registry:ui" },
      { path: "hooks/use-event-calendar.ts", type: "registry:hook" },
    ],
    categories: ["data", "calendar"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/event-calendar",
        examples:
          "https://fabricator.sharphaw.com/docs/components/event-calendar#examples",
      },
    },
  },
  {
    name: "resource-timeline",
    type: "registry:ui",
    title: "Resource Timeline",
    description:
      "Rooms, people or machines down the side and time across: day, week and month views, nested and grouped rows, drag between rows, resizing, overlap rules, columns, zoom, keyboard moves, and events shared with the Event Calendar. Rows and time are windowed, so thousands of resources scroll smoothly.",
    dependencies: ["date-fns"],
    registryDependencies: [
      "event-calendar-model",
      "event-calendar-panels",
      "button",
      "context-menu",
      "density",
      "empty",
      "command-set",
      "frame-scheduler",
      "locale",
      "popover",
    ],
    files: [
      { path: "ui/resource-timeline.tsx", type: "registry:ui" },
      { path: "ui/resource-timeline-grid.tsx", type: "registry:ui" },
      { path: "ui/resource-timeline-header.tsx", type: "registry:ui" },
      { path: "ui/resource-timeline-row.tsx", type: "registry:ui" },
      { path: "ui/resource-timeline-event.tsx", type: "registry:ui" },
      { path: "ui/resource-timeline-drag.tsx", type: "registry:ui" },
      { path: "hooks/use-resource-timeline.ts", type: "registry:hook" },
      { path: "hooks/use-timeline-keys.ts", type: "registry:hook" },
      { path: "lib/resource-timeline-model.ts", type: "registry:lib" },
      { path: "lib/timeline-axis-model.ts", type: "registry:lib" },
    ],
    categories: ["data", "calendar"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/resource-timeline",
        examples:
          "https://fabricator.sharphaw.com/docs/components/resource-timeline#examples",
      },
    },
  },
  {
    name: "canvas",
    type: "registry:ui",
    title: "Canvas",
    description:
      "An infinite, zoomable surface of nodes and connections for workflow editors, diagrams, wireframes and whiteboards, on React Flow. Kits add kinds of node, line, tool and command; the canvas brings undo, copy and paste, alignment guides, lines that route around nodes, groups, search, keyboard control and every state from empty to failed.",
    // React Flow 13 draws the web canvas. Its structural stylesheet goes in
    // Tailwind's base layer, under the utilities, so the style map's classes
    // and the --xy-* variables it sets win without a layer order to set up.
    dependencies: ["@xyflow/react@^13.1.0"],
    registryDependencies: [
      "command-set",
      "palette-model",
      "toast",
      "properties",
      "alert",
      "button",
      "command",
      "empty",
      "fluid-hover",
      "frame-scheduler",
      "kbd",
      "keyboard",
      "motion-policy",
      "network",
      "popover",
      "sheet",
      "skeleton",
      "spinner",
      "toggle-group",
      "toolbar",
      "tracked-store",
      "use-mobile",
      "locale",
    ],
    css: { '@import "@xyflow/react/dist/base.css" layer(base)': {} },
    files: [
      { path: "ui/canvas.tsx", type: "registry:ui" },
      { path: "ui/canvas-context.tsx", type: "registry:ui" },
      { path: "ui/canvas-engine.tsx", type: "registry:ui" },
      { path: "ui/canvas-gestures.tsx", type: "registry:ui" },
      { path: "ui/canvas-node.tsx", type: "registry:ui" },
      { path: "ui/canvas-node-view.tsx", type: "registry:ui" },
      { path: "ui/canvas-edge.tsx", type: "registry:ui" },
      { path: "ui/canvas-panels.tsx", type: "registry:ui" },
      { path: "ui/canvas-popup-triggers.tsx", type: "registry:ui" },
      { path: "ui/canvas-popups.tsx", type: "registry:ui" },
      { path: "ui/canvas-tools.tsx", type: "registry:ui" },
      { path: "ui/canvas-menus.tsx", type: "registry:ui" },
      { path: "ui/canvas-commands.tsx", type: "registry:ui" },
      { path: "ui/canvas-icons.tsx", type: "registry:ui" },
      { path: "hooks/use-canvas.ts", type: "registry:hook" },
      { path: "lib/canvas-controller.ts", type: "registry:lib" },
      { path: "lib/canvas-model.ts", type: "registry:lib" },
      { path: "lib/canvas-kit-model.ts", type: "registry:lib" },
      { path: "lib/canvas-format.ts", type: "registry:lib" },
      { path: "lib/canvas-command-model.ts", type: "registry:lib" },
      { path: "lib/canvas-picker-model.ts", type: "registry:lib" },
      { path: "lib/canvas-tool-model.ts", type: "registry:lib" },
      { path: "lib/canvas-base-kinds.ts", type: "registry:lib" },
      { path: "lib/canvas-labels.ts", type: "registry:lib" },
      { path: "lib/canvas-document.ts", type: "registry:lib" },
      { path: "lib/canvas-structure.ts", type: "registry:lib" },
      { path: "lib/canvas-node-meta.ts", type: "registry:lib" },
      { path: "lib/canvas-rules.ts", type: "registry:lib" },
      { path: "lib/canvas-validation.ts", type: "registry:lib" },
      { path: "lib/canvas-insert.ts", type: "registry:lib" },
      { path: "lib/canvas-space.ts", type: "registry:lib" },
      { path: "lib/canvas-arrange.ts", type: "registry:lib" },
      { path: "lib/canvas-geometry.ts", type: "registry:lib" },
      { path: "lib/canvas-look.ts", type: "registry:lib" },
      { path: "lib/canvas-outline.ts", type: "registry:lib" },
      { path: "lib/canvas-anchors.ts", type: "registry:lib" },
      { path: "lib/canvas-measure-model.ts", type: "registry:lib" },
      { path: "lib/canvas-edge-model.ts", type: "registry:lib" },
      { path: "lib/canvas-edge-bends.ts", type: "registry:lib" },
      { path: "lib/canvas-routing.ts", type: "registry:lib" },
      { path: "lib/canvas-route-index.ts", type: "registry:lib" },
      { path: "lib/canvas-drag.ts", type: "registry:lib" },
      { path: "lib/canvas-marquee.ts", type: "registry:lib" },
      { path: "lib/canvas-stroke.ts", type: "registry:lib" },
      { path: "lib/canvas-glide.ts", type: "registry:lib" },
      { path: "lib/canvas-guides.ts", type: "registry:lib" },
      { path: "lib/canvas-history.ts", type: "registry:lib" },
      { path: "lib/canvas-viewport.ts", type: "registry:lib" },
      { path: "lib/canvas-keyboard.ts", type: "registry:lib" },
      { path: "lib/canvas-clipboard.ts", type: "registry:lib" },
      { path: "lib/canvas-layout.ts", type: "registry:lib" },
    ],
    categories: ["data", "diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas#examples",
      },
    },
  },
  {
    name: "canvas-layout",
    type: "registry:lib",
    title: "Canvas Layout",
    description:
      "Automatic layout for the Canvas, through its layout port: flows arranged down or across on dagre, mind maps and org charts as trees.",
    dependencies: ["@dagrejs/dagre@^3.1.5"],
    registryDependencies: ["canvas"],
    files: [
      { path: "lib/canvas-layout-dagre.ts", type: "registry:lib" },
      { path: "lib/canvas-layout-tree.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: { fabricator: true },
  },
  {
    name: "canvas-inspector",
    type: "registry:ui",
    title: "Canvas Inspector",
    description:
      "What's selected on a Canvas, as rows to change it: a node's fields from its kind, the ones several share, a part's own or a line's look. A panel beside the canvas, and a sheet over it on phones.",
    registryDependencies: [
      "canvas",
      "controls",
      "sheet",
      "toggle-group",
      "use-mobile",
      "locale",
    ],
    files: [
      { path: "ui/canvas-inspector.tsx", type: "registry:ui" },
      { path: "lib/canvas-inspector-model.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-inspector",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-inspector#examples",
      },
    },
  },
  {
    name: "canvas-automation",
    type: "registry:ui",
    title: "Canvas Automation",
    description:
      "The automation kit for the Canvas: steps with typed ports, branches with a line each, the models and tools an agent takes, eight ready steps and a way to define your own, a layout that follows the flow, and a run that lights up the path taken with what each step returned.",
    registryDependencies: ["canvas", "canvas-layout"],
    files: [
      { path: "ui/canvas-automation.tsx", type: "registry:ui" },
      { path: "lib/canvas-automation-model.ts", type: "registry:lib" },
      { path: "lib/canvas-automation-svg.ts", type: "registry:lib" },
      { path: "lib/canvas-layout-flow.ts", type: "registry:lib" },
    ],
    categories: ["workflow"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-automation",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-automation#examples",
      },
    },
  },
  {
    name: "canvas-diagram",
    type: "registry:ui",
    title: "Canvas Diagram",
    description:
      "The diagram kit for the Canvas: 14 shapes, text, notes, frames and swimlanes, tables with a line per field, mind maps that arrange themselves and system icons, with the tools and commands that draw them. Flowcharts, entity diagrams, state machines, mind maps, org charts and system maps.",
    registryDependencies: ["canvas"],
    files: [
      { path: "ui/canvas-diagram.tsx", type: "registry:ui" },
      { path: "lib/canvas-diagram-model.ts", type: "registry:lib" },
      { path: "lib/canvas-diagram-svg.ts", type: "registry:lib" },
      { path: "lib/canvas-layout-tree.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-diagram",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-diagram#examples",
      },
    },
  },
  {
    name: "canvas-export",
    type: "registry:ui",
    title: "Canvas Export",
    description:
      "Files for the Canvas: export to its own JSON, JSON Canvas, Mermaid, SVG and PNG, import the first three, and paste diagrams, pictures, links and text. What comes in is checked, and whatever a format can't hold is listed.",
    registryDependencies: [
      "density",
      "canvas",
      "canvas-layout",
      "button",
      "progress",
    ],
    files: [
      { path: "ui/canvas-export.tsx", type: "registry:ui" },
      { path: "lib/canvas-export-model.ts", type: "registry:lib" },
      { path: "lib/canvas-json-canvas.ts", type: "registry:lib" },
      { path: "lib/canvas-mermaid.ts", type: "registry:lib" },
      { path: "lib/canvas-svg.ts", type: "registry:lib" },
      { path: "lib/canvas-shades.ts", type: "registry:lib" },
      { path: "lib/canvas-safety.ts", type: "registry:lib" },
      { path: "lib/color-model.ts", type: "registry:lib" },
      { path: "lib/file-upload-model.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-export",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-export#examples",
      },
    },
  },
  {
    name: "canvas-whiteboard",
    type: "registry:ui",
    title: "Canvas Whiteboard",
    description:
      "The whiteboard kit for the Canvas: a pen that follows pressure, a highlighter, an eraser and loose arrows, with notes, shapes, words, frames, pictures and links, drawn clean or as if by hand.",
    // The handwriting of a hand-drawn board, which a page loads only for one.
    dependencies: ["@fabricator-ui/theme"],
    css: { '@import "@fabricator-ui/theme/hand-font.css"': {} },
    registryDependencies: [
      "canvas",
      "canvas-diagram",
      "canvas-export",
      "toggle-group",
    ],
    files: [
      { path: "ui/canvas-whiteboard.tsx", type: "registry:ui" },
      { path: "lib/canvas-sketch-look.ts", type: "registry:lib" },
      { path: "lib/canvas-whiteboard-model.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-whiteboard",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-whiteboard#examples",
      },
    },
  },
  {
    name: "canvas-wireframe",
    type: "registry:ui",
    title: "Canvas Wireframe",
    description:
      "The wireframe kit for the Canvas: phones, tablets and browser windows holding real components, joined by lines from the button that opens the next one, played as a prototype and exported as React or HTML.",
    registryDependencies: [
      "canvas",
      "canvas-diagram",
      "canvas-export",
      "alert",
      "avatar",
      "badge",
      "bottom-nav",
      "button",
      "card",
      "checkbox",
      "controls",
      "device",
      "field",
      "input",
      "item",
      "progress",
      "select",
      "separator",
      "switch",
      "table",
      "tabs",
      "text",
      "textarea",
    ],
    files: [
      { path: "ui/canvas-wireframe.tsx", type: "registry:ui" },
      { path: "ui/canvas-wireframe-icons.tsx", type: "registry:ui" },
      { path: "ui/canvas-markup.tsx", type: "registry:ui" },
      { path: "lib/canvas-wireframe-model.ts", type: "registry:lib" },
      { path: "lib/canvas-wireframe-elements.ts", type: "registry:lib" },
      { path: "lib/canvas-wireframe-tree.ts", type: "registry:lib" },
      { path: "lib/canvas-wireframe-layout.ts", type: "registry:lib" },
      { path: "lib/canvas-wireframe-svg.ts", type: "registry:lib" },
      { path: "lib/canvas-markup-model.ts", type: "registry:lib" },
    ],
    categories: ["diagram"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-wireframe",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-wireframe#examples",
      },
    },
  },
  {
    name: "canvas-agent",
    type: "registry:ui",
    title: "Canvas Agent",
    description:
      "An agent's hands on a Canvas: two tools it reads and changes the graph with, checked by the same rules as a person's edits, and a bar to step through what it proposes, drawn over the canvas until you accept it.",
    registryDependencies: [
      "canvas",
      "button",
      "popover",
      "sheet",
      "use-mobile",
      "locale",
    ],
    files: [
      { path: "ui/canvas-agent.tsx", type: "registry:ui" },
      { path: "lib/canvas-agent-model.ts", type: "registry:lib" },
      { path: "lib/canvas-agent-schema.ts", type: "registry:lib" },
      { path: "lib/canvas-diff.ts", type: "registry:lib" },
    ],
    categories: ["workflow"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-agent",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-agent#examples",
      },
    },
  },
  {
    name: "canvas-live",
    type: "registry:ui",
    title: "Canvas Live",
    description:
      "Several people on one Canvas: edits that merge field by field, pointers and selections as they move, who's here, and comments pinned to nodes. Your app brings the port the messages travel through, so it works over any backend.",
    registryDependencies: [
      "canvas",
      "avatar",
      "button",
      "dropdown-menu",
      "input-group",
      "popover",
      "sheet",
      "toast",
      "tooltip",
      "use-mobile",
    ],
    files: [
      { path: "ui/canvas-live.tsx", type: "registry:ui" },
      { path: "lib/canvas-live-model.ts", type: "registry:lib" },
      { path: "lib/canvas-live-doc.ts", type: "registry:lib" },
      { path: "lib/canvas-live-kit.ts", type: "registry:lib" },
      { path: "lib/canvas-safety.ts", type: "registry:lib" },
    ],
    categories: ["workflow"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/canvas-live",
        examples:
          "https://fabricator.sharphaw.com/docs/components/canvas-live#examples",
      },
    },
  },
  {
    name: "chart-kit",
    type: "registry:lib",
    title: "Chart Kit",
    description:
      "What every chart is drawn with: series colours from the chart palette, number formatting, value and time scales, the tooltip, the legend, axes, the keyboard inspector and the hidden data table. Also what an app adds to one: reference lines and areas, layers of its own marks, and a plot with no marks to build a scatter from. The same model lays charts out on React Native.",
    // d3-scale (ISC, no DOM) rounds value domains to clean ticks; tree-shaken
    // to the linear scale. Pinned: the model relies on its tick rules.
    dependencies: ["d3-scale@^4.0.3"],
    devDependencies: ["@types/d3-scale@^4.0.9"],
    registryDependencies: ["locale", "motion-policy", "skeleton"],
    files: [
      { path: "ui/chart-kit.tsx", type: "registry:ui" },
      { path: "ui/chart-layers.tsx", type: "registry:ui" },
      { path: "lib/chart-model.ts", type: "registry:lib" },
      { path: "lib/chart-cartesian-model.ts", type: "registry:lib" },
      { path: "lib/chart-labels.ts", type: "registry:lib" },
      { path: "lib/chart-plot-model.ts", type: "registry:lib" },
      { path: "lib/chart-reference-model.ts", type: "registry:lib" },
      { path: "lib/chart-time-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: { fabricator: true },
  },
  {
    name: "area-chart",
    type: "registry:ui",
    title: "Area Chart",
    description:
      "Change over time as filled areas: one or several series, stacked or stretched to 100%, smooth, straight or stepped, with a gliding crosshair and tooltip, a legend that hides and spotlights series, a draw-in and morphing data.",
    // d3-shape (ISC, no DOM) draws the curves and areas.
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/area-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-line-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-line-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/area-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/area-chart#examples",
      },
    },
  },
  {
    name: "line-chart",
    type: "registry:ui",
    title: "Line Chart",
    description:
      "Change over time as lines for comparing series, with dashed series for targets and forecasts, a gliding crosshair and tooltip, a legend that hides and spotlights series, a draw-in and morphing data.",
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/line-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-line-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-line-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/line-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/line-chart#examples",
      },
    },
  },
  {
    name: "bar-chart",
    type: "registry:ui",
    title: "Bar Chart",
    description:
      "Magnitude by category: bars side by side or stacked, as columns or rows, at most 24px thick with rounded data ends, a highlight that glides between categories, a tooltip, a legend that hides and spotlights series, bars that grow in and morph with the data.",
    registryDependencies: ["chart-kit", "locale"],
    files: [
      { path: "ui/bar-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-bar-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-bar-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/bar-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/bar-chart#examples",
      },
    },
  },
  {
    name: "pie-chart",
    type: "registry:ui",
    title: "Pie Chart",
    description:
      "Parts of one whole: slices clockwise from 12 o'clock as one unbroken disc, the smallest past seven folded into Other, shares printed inside on request, a slice that lifts under the pointer with a tooltip, a legend, a sweep-in and slices that turn with the data.",
    // d3-shape (ISC, no DOM) lays out the pie and draws its arcs.
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/pie-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-pie-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-pie-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/pie-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/pie-chart#examples",
      },
    },
  },
  {
    name: "donut-chart",
    type: "registry:ui",
    title: "Donut Chart",
    description:
      "Parts of one whole as a ring with the total in the centre, which swaps to the slice under the pointer, and a value list with share bars beside or under it, a sweep-in and slices that turn with the data.",
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/donut-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-pie-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-pie-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/donut-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/donut-chart#examples",
      },
    },
  },
  {
    name: "composition-chart",
    type: "registry:ui",
    title: "Composition Chart",
    description:
      "How the mix of a whole changes over time: a 100% column per period, each part its share, with a legend that reads every part's share of the inspected column, a highlight that glides between columns, a tooltip, columns that grow in and morph with the data.",
    registryDependencies: ["chart-kit", "locale"],
    files: [
      { path: "ui/composition-chart.tsx", type: "registry:ui" },
      { path: "ui/chart-bar-plot.tsx", type: "registry:ui" },
      { path: "lib/chart-bar-model.ts", type: "registry:lib" },
      { path: "lib/chart-composition-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/composition-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/composition-chart#examples",
      },
    },
  },
  {
    name: "candlestick-chart",
    type: "registry:ui",
    title: "Candlestick Chart",
    description:
      "Open, high, low and close per period, rising in the success colour and falling in destructive, with an optional volume band, a dashed line at the latest close with its price, a crosshair and tooltip with the signed change, bodies that grow in and candles that slide when a period is added.",
    registryDependencies: ["chart-kit", "locale"],
    files: [
      { path: "ui/candlestick-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-candlestick-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/candlestick-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/candlestick-chart#examples",
      },
    },
  },
  {
    name: "bump-chart",
    type: "registry:ui",
    title: "Bump Chart",
    description:
      "Rank over time, who overtook whom: a line per series through its rank at every index, ranks as given or scores ranked per index, rings holding each rank, names at the line ends, a tooltip with each move, a legend with the latest standing, a sweep-in and points that move to their new places.",
    // d3-shape (ISC, no DOM) draws the bump curves.
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/bump-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-bump-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/bump-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/bump-chart#examples",
      },
    },
  },
  {
    name: "treemap",
    type: "registry:ui",
    title: "Treemap",
    description:
      "Hierarchical parts of a whole: a cell per leaf sized by its value, washed in its top-level group's colour with its name and value inside when they fit, a deeper wash and tooltip under the pointer, a legend that hides and spotlights groups, cells that scale in and re-lay smoothly with the data.",
    // d3-hierarchy (ISC, no DOM) lays out the squarified treemap.
    dependencies: ["d3-hierarchy@^3.1.3"],
    devDependencies: ["@types/d3-hierarchy@^3.1.7"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/treemap.tsx", type: "registry:ui" },
      { path: "lib/chart-treemap-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/treemap",
        examples:
          "https://fabricator.sharphaw.com/docs/components/treemap#examples",
      },
    },
  },
  {
    name: "funnel-chart",
    type: "registry:ui",
    title: "Funnel Chart",
    description:
      "Ordered stages losing volume, vertical or horizontal: one shape split into stages joined by smooth tapers, in one hue that lightens stage by stage, each value on a pill and each conversion beside its taper, a highlight and tooltip with the share and conversion, stages that grow in and morph with the data.",
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/funnel-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-funnel-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/funnel-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/funnel-chart#examples",
      },
    },
  },
  {
    name: "sankey-chart",
    type: "registry:ui",
    title: "Sankey Chart",
    description:
      "Flow volumes between stages: nodes in columns sized by what flows through them, ribbons as thick as each flow in their source's colour, labels beside the nodes, a highlight of everything a node or link touches with a tooltip, links that extend from their sources and morph with the data.",
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/sankey-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-sankey-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/sankey-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/sankey-chart#examples",
      },
    },
  },
  {
    name: "heat-calendar",
    type: "registry:ui",
    title: "Heat Calendar",
    description:
      "A value per day over months, as a grid of weeks by weekdays in five levels of one hue: month and weekday labels, the range and a Less to More key, square cells sized to the width that scroll past their minimum, a lifted cell and tooltip that glide from day to day, a diagonal draw-in and levels that ease with the data.",
    // date-fns does the calendar maths and @date-fns/tz keeps it in UTC, so
    // a server and a browser put a value on the same day.
    dependencies: ["date-fns", "@date-fns/tz@^1.5.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/heat-calendar.tsx", type: "registry:ui" },
      { path: "lib/chart-heat-calendar-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/heat-calendar",
        examples:
          "https://fabricator.sharphaw.com/docs/components/heat-calendar#examples",
      },
    },
  },
  {
    name: "status-bar",
    type: "registry:ui",
    title: "Status Bar",
    description:
      "Uptime as one tall pill per day or period, coloured by status with the status roles: the first and last day and the uptime share under it, a legend naming every status shown, a lifted pill and tooltip with the day's note, pills that rise in a wave and crossfade when a status changes.",
    // date-fns and @date-fns/tz read dates as UTC days, as Heat Calendar does.
    dependencies: ["date-fns", "@date-fns/tz@^1.5.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/status-bar.tsx", type: "registry:ui" },
      { path: "lib/chart-status-bar-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/status-bar",
        examples:
          "https://fabricator.sharphaw.com/docs/components/status-bar#examples",
      },
    },
  },
  {
    name: "radial-chart",
    type: "registry:ui",
    title: "Radial Chart",
    description:
      "Progress of a few values against their target as concentric rings, round a full circle or a half gauge: a faint track and a round-capped arc per ring, the first ring's share in the centre, a tooltip, a legend, arcs that sweep in and turn with the data.",
    // d3-shape (ISC, no DOM) draws the round-capped arcs.
    dependencies: ["d3-shape@^3.2.1"],
    devDependencies: ["@types/d3-shape@^3.2.0"],
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/radial-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-radial-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/radial-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/radial-chart#examples",
      },
    },
  },
  {
    name: "instrument-dial",
    type: "registry:ui",
    title: "Instrument Dial",
    description:
      "Readings on hairline dials, as a mechanical gauge draws them: a ring of ticks over a 270° arc, a full circle or a half circle, lit up to the reading and fading toward the start, with a needle that swings in on a spring and an optional live drift. Each dial is a meter.",
    registryDependencies: [
      "chart-kit",
      "spring-model",
      "frame-scheduler",
      "motion-policy",
    ],
    files: [
      { path: "ui/instrument-dial.tsx", type: "registry:ui" },
      { path: "lib/chart-dial-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/instrument-dial",
        examples:
          "https://fabricator.sharphaw.com/docs/components/instrument-dial#examples",
      },
    },
  },
  {
    name: "particle-chart",
    type: "registry:ui",
    title: "Particle Chart",
    description:
      "A bar chart of sand: each bar a glass of loosely packed grains with a mounded top. Grains pour in the first time the chart is on screen and fly between piles when the data changes, the values counting with them; a pointer sloshes the sand and a press bursts a pile's top.",
    registryDependencies: ["chart-kit", "motion-policy"],
    files: [
      { path: "ui/particle-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-particle-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/particle-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/particle-chart#examples",
      },
    },
  },
  {
    name: "signal-map",
    type: "registry:ui",
    title: "Signal Map",
    description:
      "A dotted world map with signals arcing between places: land as a hex or square grid of dots in a Miller, Equal Earth or plate carrée projection, markers, signals with a fading trail that ring the dots where they land, autoplay while on screen, and a press that bursts signals from a point.",
    registryDependencies: [
      "chart-kit",
      "frame-scheduler",
      "motion-policy",
      "network",
    ],
    files: [
      { path: "ui/signal-map.tsx", type: "registry:ui" },
      { path: "lib/chart-signal-map-model.ts", type: "registry:lib" },
      { path: "lib/signal-map-land.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/signal-map",
        examples:
          "https://fabricator.sharphaw.com/docs/components/signal-map#examples",
      },
    },
  },
  {
    name: "radar-chart",
    type: "registry:ui",
    title: "Radar Chart",
    description:
      "Several measures of one or more subjects on shared axes: a hairline grid of polygons and spokes, a washed polygon per series, an inspector that steps through the axes with a ringed dot per series and a tooltip, a legend, polygons that grow in and morph with the data.",
    registryDependencies: ["chart-kit"],
    files: [
      { path: "ui/radar-chart.tsx", type: "registry:ui" },
      { path: "lib/chart-radar-model.ts", type: "registry:lib" },
    ],
    categories: ["charts"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/radar-chart",
        examples:
          "https://fabricator.sharphaw.com/docs/components/radar-chart#examples",
      },
    },
  },
  // MARK: next chart
  {
    name: "time-input",
    type: "registry:ui",
    title: "Time Input",
    description:
      "A text field that takes a typed time or one picked on a looping 3D wheel of hours, minutes and seconds, in 12- or 24-hour form, with a range and a form value.",
    registryDependencies: [
      "input-group",
      "popover",
      "spring-model",
      "keyboard",
      "locale",
      "motion-policy",
    ],
    files: [
      { path: "ui/time-input.tsx", type: "registry:ui" },
      { path: "ui/time-wheel.tsx", type: "registry:ui" },
      { path: "lib/time-input-model.ts", type: "registry:lib" },
      { path: "lib/time-wheel-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/time-input",
        examples:
          "https://fabricator.sharphaw.com/docs/components/time-input#examples",
      },
    },
  },
  {
    name: "syntax-highlight",
    type: "registry:ui",
    title: "Syntax Highlight",
    description:
      "Code coloured by the foundations' syntax tokens, in over 30 languages, read from a name or a file name: a title bar with the file and Copy, line numbers, highlighted, added and removed lines, and wrapping. The same tokenizer runs on React Native.",
    // refractor (MIT, typed, no DOM) reads the code: Prism's grammars as
    // plain ESM, synchronous, so it renders on the server and on React
    // Native alike. Core plus the bundled languages is ~37 kB gzipped.
    // Pinned: the model maps its token names.
    dependencies: ["refractor@^5.0.0"],
    registryDependencies: ["button", "pointer-focus"],
    files: [
      { path: "ui/syntax-highlight.tsx", type: "registry:ui" },
      { path: "ui/syntax-highlight-tokens.tsx", type: "registry:ui" },
      { path: "lib/syntax-highlight-model.ts", type: "registry:lib" },
      { path: "lib/syntax-language-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/syntax-highlight",
        examples:
          "https://fabricator.sharphaw.com/docs/components/syntax-highlight#examples",
      },
    },
  },
  {
    name: "markdown",
    type: "registry:ui",
    title: "Markdown",
    description:
      "Markdown drawn with the Editor's document typography in three sizes: headings, lists and tasks, quotes, code, tables, images and links, with anything it doesn't model kept as its source. Its own parser, no dependencies.",
    registryDependencies: ["button", "dialog", "syntax-highlight"],
    files: [
      { path: "ui/markdown.tsx", type: "registry:ui" },
      { path: "ui/markdown-image.tsx", type: "registry:ui" },
      { path: "ui/markdown-table.tsx", type: "registry:ui" },
      { path: "ui/markdown-viewer.tsx", type: "registry:ui" },
      { path: "lib/editor-model.ts", type: "registry:lib" },
      { path: "lib/markdown-parse.ts", type: "registry:lib" },
      { path: "lib/markdown-tree.ts", type: "registry:lib" },
      { path: "lib/markdown-stream.ts", type: "registry:lib" },
      { path: "lib/live-text.ts", type: "registry:lib" },
      { path: "lib/citation-model.ts", type: "registry:lib" },
      { path: "lib/mention-model.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/markdown",
        examples:
          "https://fabricator.sharphaw.com/docs/components/markdown#examples",
      },
    },
  },
  {
    name: "editor",
    type: "registry:ui",
    title: "Rich Text Editor",
    description:
      "A rich text editor whose value is Markdown: a toolbar, a selection bar, a keyboard bar on phones, shortcuts and Markdown shortcuts, saving unedited blocks byte for byte. Its own engine, shared with React Native, no dependencies.",
    registryDependencies: [
      "markdown",
      "syntax-highlight",
      "toggle",
      "keyboard",
    ],
    files: [
      { path: "ui/editor.tsx", type: "registry:ui" },
      { path: "hooks/use-editor-block-drag.ts", type: "registry:hook" },
      { path: "hooks/use-editor-floating.ts", type: "registry:hook" },
      { path: "hooks/use-editor-toolbar.ts", type: "registry:hook" },
      { path: "lib/editor-blocks.ts", type: "registry:lib" },
      { path: "lib/editor-commands.ts", type: "registry:lib" },
      { path: "lib/editor-dom.ts", type: "registry:lib" },
      { path: "lib/editor-input.ts", type: "registry:lib" },
      { path: "lib/editor-kit.ts", type: "registry:lib" },
      { path: "lib/editor-store.ts", type: "registry:lib" },
      { path: "lib/editor-surface-model.ts", type: "registry:lib" },
      { path: "lib/editor-table.ts", type: "registry:lib" },
      { path: "lib/editor-transaction.ts", type: "registry:lib" },
      { path: "lib/markdown-serialize.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/editor",
        examples:
          "https://fabricator.sharphaw.com/docs/components/editor#examples",
      },
    },
  },
  {
    name: "code-editor",
    type: "registry:ui",
    title: "Code Editor",
    description:
      "An editor for code with VS Code's keys: over a hundred languages in Syntax Highlight's colours, folding, several carets, find and replace, a diff, merge conflicts, problems, a language picker and an optional minimap. Agents get their own carets, changes to keep or undo, and suggestions as you type. Built on CodeMirror, loaded when an editor is on the page.",
    dependencies: [
      "@codemirror/autocomplete@^6.20.4",
      "@codemirror/commands@^6.11.2",
      "@codemirror/lang-javascript@^6.2.5",
      "@codemirror/lang-markdown@^6.5.3",
      "@codemirror/language@^6.13.1",
      "@codemirror/language-data@^6.5.2",
      "@codemirror/lint@^6.9.8",
      "@codemirror/merge@^6.13.0",
      "@codemirror/search@^6.7.3",
      "@codemirror/state@^6.7.6",
      "@codemirror/view@^6.44.5",
      "@lezer/common@^1.5.7",
      "@lezer/highlight@^1.2.5",
      "class-variance-authority",
      "cn",
    ],
    registryDependencies: [
      "button",
      "combobox",
      "command",
      "file-diff",
      "kbd",
      "keyboard",
      "spinner",
      "syntax-highlight",
      "toggle",
      "tracked-store",
    ],
    files: [
      { path: "ui/code-editor.tsx", type: "registry:ui" },
      { path: "ui/code-editor-agent.tsx", type: "registry:ui" },
      { path: "ui/code-editor-commands.tsx", type: "registry:ui" },
      { path: "ui/code-editor-context.tsx", type: "registry:ui" },
      { path: "ui/code-editor-diff.tsx", type: "registry:ui" },
      { path: "ui/code-editor-find.tsx", type: "registry:ui" },
      { path: "ui/code-editor-language.tsx", type: "registry:ui" },
      { path: "ui/code-editor-language-menu.tsx", type: "registry:ui" },
      { path: "ui/code-editor-marks.tsx", type: "registry:ui" },
      { path: "ui/code-editor-minimap.tsx", type: "registry:ui" },
      { path: "ui/code-editor-problems.tsx", type: "registry:ui" },
      { path: "ui/code-editor-surface.tsx", type: "registry:ui" },
      { path: "hooks/use-code-editor-root.ts", type: "registry:hook" },
      { path: "lib/code-document.ts", type: "registry:lib" },
      { path: "lib/code-editor-authors.ts", type: "registry:lib" },
      { path: "lib/code-editor-chunks.ts", type: "registry:lib" },
      { path: "lib/code-editor-keymap.ts", type: "registry:lib" },
      { path: "lib/code-editor-conflicts.ts", type: "registry:lib" },
      { path: "lib/code-editor-merge.ts", type: "registry:lib" },
      { path: "lib/code-editor-display.ts", type: "registry:lib" },
      { path: "lib/code-editor-drawn.ts", type: "registry:lib" },
      { path: "lib/code-editor-engine.ts", type: "registry:lib" },
      { path: "lib/code-editor-highlight.ts", type: "registry:lib" },
      { path: "lib/code-editor-languages.ts", type: "registry:lib" },
      { path: "lib/code-editor-decorations.ts", type: "registry:lib" },
      { path: "lib/code-editor-model.ts", type: "registry:lib" },
      { path: "lib/code-editor-overview.ts", type: "registry:lib" },
      { path: "lib/code-editor-draft.ts", type: "registry:lib" },
      { path: "lib/code-editor-prism.ts", type: "registry:lib" },
      { path: "lib/code-editor-diagnostics.ts", type: "registry:lib" },
      { path: "lib/code-editor-proposals.ts", type: "registry:lib" },
      { path: "lib/code-editor-search.ts", type: "registry:lib" },
      { path: "lib/code-editor-selection.ts", type: "registry:lib" },
      { path: "lib/code-editor-store.ts", type: "registry:lib" },
      { path: "lib/code-editor-suggestions.ts", type: "registry:lib" },
      { path: "lib/code-editor-theme.ts", type: "registry:lib" },
      { path: "lib/code-editor-tokens.ts", type: "registry:lib" },
      { path: "lib/code-editor-types.ts", type: "registry:lib" },
      { path: "lib/code-editor-words.ts", type: "registry:lib" },
    ],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/code-editor",
        examples:
          "https://fabricator.sharphaw.com/docs/components/code-editor#examples",
      },
    },
  },
  {
    name: "code-editor-lsp",
    type: "registry:lib",
    title: "Code Editor Language Server",
    description:
      "Connects Code Editor to a language server: names as you type, documentation under the pointer, go to definition, references, rename, format and the problems it finds.",
    dependencies: [
      "@codemirror/lint@^6.9.8",
      "@codemirror/lsp-client@^6.3.2",
      "@codemirror/state@^6.7.6",
      "@codemirror/view@^6.44.5",
    ],
    registryDependencies: ["code-editor", "syntax-highlight"],
    files: [{ path: "lib/code-editor-lsp.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "code-editor-textmate",
    type: "registry:lib",
    title: "Code Editor TextMate Grammars",
    description:
      "Colours Code Editor with Shiki's TextMate grammars, for languages CodeMirror has none for: Svelte, Astro, Prisma, fish and any VS Code has.",
    dependencies: ["shiki@^4.8.2"],
    registryDependencies: ["code-editor", "syntax-highlight"],
    files: [{ path: "lib/code-editor-textmate.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "color-picker",
    type: "registry:ui",
    title: "Color Picker",
    description:
      "A color picker with a saturation area, hue and alpha sliders, HEX, RGB, HSL and OKLCH fields, swatches and the eyedropper, inline or in a popover.",
    registryDependencies: [
      "button",
      "button-group",
      "input-group",
      "popover",
      "select",
      "slider",
      "tooltip",
      "fluid-hover",
      "keyboard",
    ],
    files: [
      { path: "ui/color-picker.tsx", type: "registry:ui" },
      { path: "lib/color-model.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/color-picker",
        examples:
          "https://fabricator.sharphaw.com/docs/components/color-picker#examples",
      },
    },
  },
  {
    name: "emoji-picker",
    type: "registry:ui",
    title: "Emoji Picker",
    description:
      "Every emoji by group, with search by name or meaning, the ones used lately, skin tones and the keyboard.",
    dependencies: ["@tanstack/react-virtual@^3.15.4"],
    registryDependencies: [
      "button",
      "input-group",
      "keyboard",
      "locale",
      "skeleton",
    ],
    files: [
      { path: "ui/emoji-picker.tsx", type: "registry:ui" },
      { path: "lib/emoji-picker-labels.ts", type: "registry:lib" },
      { path: "lib/emoji-model.ts", type: "registry:lib" },
      { path: "lib/emoji-data.ts", type: "registry:lib" },
    ],
    categories: ["forms"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/emoji-picker",
        examples:
          "https://fabricator.sharphaw.com/docs/components/emoji-picker#examples",
      },
    },
  },
  {
    name: "motion-policy",
    type: "registry:lib",
    title: "Motion policy",
    description:
      "How much a component may move: Reduce Motion, Reduce Transparency, the theme's motion switch and whether the page can be seen, read once for the whole page.",
    files: [{ path: "lib/motion-policy.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "network",
    type: "registry:lib",
    title: "Network policy",
    description:
      "Whether to spare the connection: the page's `data-network`, the browser's data saver and the connection speed, read once for the whole page.",
    files: [{ path: "lib/network.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "deferred",
    type: "registry:lib",
    title: "Deferred code",
    description:
      "Code that loads when the page is idle, or at once when someone asks for it: what popups hold, the library behind a drag.",
    registryDependencies: ["network"],
    files: [{ path: "lib/deferred.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "frame-scheduler",
    type: "registry:lib",
    title: "Frame scheduler",
    description:
      "One animation frame loop for everything scripted: every read before any write, paused while nobody can see it.",
    registryDependencies: ["motion-policy"],
    files: [{ path: "lib/frame-scheduler.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "tracked-store",
    type: "registry:lib",
    title: "Tracked store",
    description:
      "A value many components read where each renders again only when a field it has read changes. A hook that returned a context value can return this one instead, with the same shape.",
    files: [{ path: "lib/tracked-store.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "app-shell-model",
    type: "registry:lib",
    title: "App Shell model",
    description:
      "The App Shell's behaviour as plain data and pure functions: navigation, tabs, panels, layout, shortcuts, resize and breadcrumbs. No DOM, so a React Native shell can share it.",
    files: [{ path: "lib/app-shell-model.ts", type: "registry:lib" }],
  },
  {
    name: "sidebar-model",
    type: "registry:lib",
    title: "Sidebar model",
    description:
      "The Sidebar's plain data and rules: its toggle's glyph, and how the phone sidebar's reveal moves and settles. No DOM, so a React Native shell can share it.",
    files: [{ path: "lib/sidebar-model.ts", type: "registry:lib" }],
  },
  {
    name: "slider-model",
    type: "registry:lib",
    title: "Slider model",
    description:
      "The Slider's step dots and the rule that tells a drag from a press, so a click on the track glides and a drag follows the pointer.",
    files: [
      { path: "lib/slider-model.ts", type: "registry:lib" },
      { path: "hooks/use-slider-drag.ts", type: "registry:hook" },
    ],
  },
  {
    name: "input-type-model",
    type: "registry:lib",
    title: "Input type model",
    description:
      "What each Input type draws: a checkbox, radio or switch, or a text field with its keyboard; and how radios that share a name check one at a time where there is no form.",
    files: [{ path: "lib/input-type-model.ts", type: "registry:lib" }],
  },
  {
    name: "input-number-model",
    type: "registry:lib",
    title: "Input number model",
    description:
      "How Input type number reads its value, min, max and step, steps on PageUp and PageDown, repeats a held stepper and scrubs a dragged label.",
    files: [{ path: "lib/input-number-model.ts", type: "registry:lib" }],
  },
  {
    name: "input-search-model",
    type: "registry:lib",
    title: "Input search model",
    description:
      "When a search field offers its clear button and what Escape does: clears the text, or reaches the dialog around an empty field.",
    files: [{ path: "lib/input-search-model.ts", type: "registry:lib" }],
  },
  {
    name: "accordion-shape",
    type: "registry:lib",
    title: "Accordion shape",
    description:
      "Joins closed accordion items into one card and parts an open one from its neighbours, for the web and React Native.",
    files: [
      { path: "lib/accordion-model.ts", type: "registry:lib" },
      { path: "hooks/use-accordion-shape.ts", type: "registry:hook" },
    ],
  },
  {
    name: "toast-stack",
    type: "registry:lib",
    title: "Toast Stack",
    description:
      "Sizes toasts to their text and stacks them, for Toast and Sonner.",
    files: [
      { path: "lib/toast-stack-model.ts", type: "registry:lib" },
      { path: "hooks/use-toast-stack.ts", type: "registry:hook" },
    ],
  },
  {
    name: "tooltip-travel",
    type: "registry:lib",
    title: "Tooltip travel",
    description:
      "Moving between triggers, a tooltip starts where the last one is drawn and springs to its own place, so one tooltip follows the pointer along a toolbar. It closes when a scroll carries its trigger away.",
    dependencies: ["@base-ui/react"],
    registryDependencies: ["fluid-hover", "spring-model", "motion-policy"],
    files: [
      { path: "lib/tooltip-travel-model.ts", type: "registry:lib" },
      { path: "hooks/use-tooltip-travel.ts", type: "registry:hook" },
      { path: "hooks/use-tooltip-scroll.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "pointer-focus",
    type: "registry:lib",
    title: "Pointer focus",
    description:
      "Marks focus that arrives without Tab or F6, so a focusable region draws its focus ring for keyboard navigation and stays clean under a pointer.",
    files: [
      { path: "lib/pointer-focus-model.ts", type: "registry:lib" },
      { path: "hooks/use-pointer-focus.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "smooth-scroll",
    type: "registry:lib",
    title: "Smooth scroll",
    description: "Wheel easing for a Scroll viewport or the document.",
    registryDependencies: ["motion-policy"],
    files: [
      { path: "lib/scroll-model.ts", type: "registry:lib" },
      { path: "lib/smooth-scroll.ts", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "scroll-region",
    type: "registry:lib",
    title: "Scroll region",
    description:
      "Makes a sideways scroller, such as a wide table, a named and focusable region while its content overflows, so it can be scrolled from the keyboard.",
    registryDependencies: ["pointer-focus"],
    files: [
      { path: "lib/scroll-region-model.ts", type: "registry:lib" },
      { path: "hooks/use-scroll-region.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "keyboard",
    type: "registry:lib",
    title: "Keyboard",
    description:
      "Keys in text fields: tells an input method's Enter or Escape apart from the person's, so a field never commits half-composed Japanese, Chinese or Korean text.",
    files: [{ path: "lib/keyboard-model.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "field-control",
    type: "registry:lib",
    title: "Field control",
    description:
      "Ties a Field's label, description and error to the Input or Textarea inside it: ids, aria-describedby and aria-invalid, with the author's own props winning.",
    files: [
      { path: "lib/field-control-model.ts", type: "registry:lib" },
      { path: "lib/field-control.tsx", type: "registry:lib" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "carousel-model",
    type: "registry:lib",
    title: "Carousel model",
    description:
      "Carousel keys by orientation and text direction, slide positions and the status read after a scroll.",
    files: [{ path: "lib/carousel-model.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "carousel-nav-model",
    type: "registry:lib",
    title: "Carousel navigation model",
    description:
      "Which carousel edges fade, the dots' window and keys, and the glide's duration for the motion speed. Shared by the website and React Native.",
    files: [{ path: "lib/carousel-nav-model.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "scroll-reveal",
    type: "registry:lib",
    title: "Scroll reveal",
    description:
      "The offset that brings an item fully into a scrolling strip or list without moving the page, as Tabs and Tab Strip do for the selected tab.",
    files: [{ path: "lib/scroll-reveal-model.ts", type: "registry:lib" }],
    meta: { fabricator: true },
  },
  {
    name: "submenu-aim",
    type: "registry:lib",
    title: "Submenu aim",
    description:
      "Keeps a submenu open while the pointer heads for it, across the rows on the way, and hands the rows back when the pointer rests or turns away.",
    files: [
      { path: "lib/submenu-aim-model.ts", type: "registry:lib" },
      { path: "hooks/use-submenu-aim.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "menu-stagger",
    type: "registry:lib",
    title: "Menu stagger",
    description:
      "Brings a menu's rows in as one top-to-bottom sequence across its groups, labels and rules as it opens, and fits a long menu into the same short spread.",
    files: [
      { path: "lib/menu-stagger-model.ts", type: "registry:lib" },
      { path: "hooks/use-menu-stagger.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "number-roll",
    type: "registry:lib",
    title: "Number roll",
    description:
      "Rolls a number input's value into place when it steps: up when it grows, down when it shrinks, on the soft spring.",
    registryDependencies: ["fluid-hover", "spring-model", "motion-policy"],
    files: [
      { path: "lib/number-roll-model.ts", type: "registry:lib" },
      { path: "hooks/use-number-roll.ts", type: "registry:hook" },
    ],
    meta: { fabricator: true },
  },
  {
    name: "radio-glide",
    type: "registry:lib",
    title: "Radio glide",
    description:
      "Glides the Radio Group's checked dot from the radio it leaves to the one picked.",
    registryDependencies: ["fluid-hover"],
    files: [
      { path: "lib/radio-glide-model.ts", type: "registry:lib" },
      { path: "hooks/use-radio-glide.ts", type: "registry:hook" },
    ],
  },
  {
    name: "sortable",
    type: "registry:lib",
    title: "Sortable",
    description:
      "The one drag-and-drop adapter: pointer sorting in lists and between groups, used by Tab Strip, App Nav, Kanban and the Data Table.",
    // Pinned exactly: @dnd-kit/react is pre-1.0 and changes its API between
    // minors. The engine is the only file that imports it.
    registryDependencies: ["deferred"],
    dependencies: [
      "@dnd-kit/react@^0.5.4",
      "@dnd-kit/dom@^0.5.4",
      "@dnd-kit/abstract@^0.5.4",
    ],
    files: [
      { path: "lib/sortable.tsx", type: "registry:lib" },
      { path: "lib/sortable-engine.tsx", type: "registry:lib" },
    ],
  },
  {
    name: "app-shell",
    type: "registry:ui",
    title: "App Shell",
    description:
      "The frame an app lives in: sidebar, main column with header and breadcrumb, panels that dock or float by the room left, a bottom bar for phones, one shortcut registry, and native-window chrome for Electron and Tauri.",
    registryDependencies: [
      "app-shell-model",
      "bottom-nav",
      "tracked-store",
      "sidebar",
      "breadcrumb",
      "button",
      "collapsible",
      "drawer",
      "dropdown-menu",
      "kbd",
      "sheet",
      "tabs",
      "tooltip",
      "pointer-focus",
      "use-render",
      "motion-policy",
    ],
    files: [{ path: "ui/app-shell.tsx", type: "registry:ui" }],
    categories: ["layout"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/app-shell",
        examples:
          "https://fabricator.sharphaw.com/docs/components/app-shell#examples",
      },
    },
  },
  {
    name: "tab-strip",
    type: "registry:ui",
    title: "Tab Strip",
    description:
      "Document tabs as in a browser or an editor: pinned and preview tabs, drag to reorder, close variants, reopen, rename and the usual shortcuts.",
    registryDependencies: [
      "app-shell-model",
      "app-shell",
      "sortable",
      "fluid-hover",
      "button",
      "context-menu",
      "dropdown-menu",
      "spinner",
      "tooltip",
      "keyboard",
      "scroll-reveal",
    ],
    files: [{ path: "ui/tab-strip.tsx", type: "registry:ui" }],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/tab-strip",
        examples:
          "https://fabricator.sharphaw.com/docs/components/tab-strip#examples",
      },
    },
  },
  {
    name: "app-nav",
    type: "registry:component",
    title: "App Nav",
    description:
      "Renders a navigation model into the Sidebar: groups, badges, statuses, children, row actions, reordering, pinning and hiding.",
    registryDependencies: [
      "app-shell-model",
      "app-shell",
      "sortable",
      "sidebar",
      "button",
      "context-menu",
      "dialog",
      "dropdown-menu",
      "switch",
    ],
    files: [{ path: "ui/app-nav.tsx", type: "registry:ui" }],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/app-nav",
        examples:
          "https://fabricator.sharphaw.com/docs/components/app-nav#examples",
      },
    },
  },
  {
    name: "workspace-switcher",
    type: "registry:component",
    title: "Workspace Switcher",
    description:
      "Switches the organization or workspace: a menu for a few, a searchable dialog for many, and an overlay while the next one loads.",
    registryDependencies: [
      "density",
      "app-shell",
      "sidebar",
      "command",
      "dropdown-menu",
      "kbd",
      "spinner",
      "tooltip",
    ],
    files: [{ path: "ui/workspace-switcher.tsx", type: "registry:ui" }],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/workspace-switcher",
        examples:
          "https://fabricator.sharphaw.com/docs/components/workspace-switcher#examples",
      },
    },
  },
  {
    name: "user-menu",
    type: "registry:component",
    title: "User Menu",
    description:
      "The signed-in person's menu, as a sidebar row or an avatar mark, with tabs for the theme.",
    registryDependencies: [
      "sidebar",
      "avatar",
      "avatar-model",
      "dropdown-menu",
      "theme-toggle",
    ],
    files: [{ path: "ui/user-menu.tsx", type: "registry:ui" }],
    categories: ["navigation"],
    meta: {
      fabricator: true,
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/user-menu",
        examples:
          "https://fabricator.sharphaw.com/docs/components/user-menu#examples",
      },
    },
  },
  ...[
    {
      name: "app-shell-01",
      title: "App Shell 01",
      description:
        "A workspace app: account and organization in the sidebar's first row, customizable grouped navigation, a breadcrumb that hands over to the page title, and a details panel.",
      registryDependencies: [
        "app-shell",
        "app-nav",
        "workspace-switcher",
        "user-menu",
      ],
    },
    {
      name: "app-shell-02",
      title: "App Shell 02",
      description:
        "A workbench: document tabs above the content, a resources panel switched from the tab row, a status bar, and a sidebar that peeks.",
      registryDependencies: ["app-shell", "app-nav", "tab-strip"],
    },
    {
      name: "app-shell-03",
      title: "App Shell 03",
      description:
        "A classic SaaS layout: team switcher on top, the person's menu at the bottom, and a sidebar that collapses to icons.",
      registryDependencies: [
        "app-shell",
        "app-nav",
        "workspace-switcher",
        "user-menu",
      ],
    },
    {
      name: "app-shell-04",
      title: "App Shell 04",
      description:
        "A desktop app for Electron or Tauri: tabs in a titlebar row that clears the native window controls, with drag regions.",
      registryDependencies: ["app-shell", "app-nav", "tab-strip"],
    },
    {
      name: "app-shell-05",
      title: "App Shell 05",
      description:
        "Mobile first: a bottom bar with tabs, search and the primary action on phones, and a selection whose actions take the bar, and a message that swaps in over the list.",
      registryDependencies: ["app-shell", "app-nav", "bottom-nav"],
    },
  ].map((block) => ({
    ...block,
    type: "registry:block" as const,
    files: [
      {
        path: `blocks/${block.name}/page.tsx`,
        type: "registry:page" as const,
        target: "app/dashboard/page.tsx",
      },
    ],
    categories: ["app-shell", "dashboard"],
    meta: { fabricator: true },
  })),
  ...fabricatorBlocks,
  {
    name: "radius-small",
    type: "registry:theme",
    title: "Small radius",
    description: "Almost square corners: 3px controls, 6px containers.",
    cssVars: radiusCssVars("small"),
  },
  {
    name: "radius-medium",
    type: "registry:theme",
    title: "Medium radius",
    description: "The default corners: 9px controls, 14px containers.",
    cssVars: radiusCssVars("medium"),
  },
  {
    name: "radius-large",
    type: "registry:theme",
    title: "Large radius",
    description:
      "Softer corners: 11px controls, 17px containers and 26px cards.",
    cssVars: radiusCssVars("large"),
  },
  {
    name: "radius-xlarge",
    type: "registry:theme",
    title: "Extra large radius",
    description:
      "As round as a control gets before it turns into a pill: 13px controls, 20px containers and 32px cards.",
    cssVars: radiusCssVars("xlarge"),
  },
] satisfies Registry["items"]

/**
 * Upstream items the Fabricator library leaves out of its registry, mapped
 * to the item that replaces them in other items' dependencies (null drops the
 * dependency). The library doesn't ship controls that only restyle a raw
 * native element: Native Select is replaced by Select everywhere. Menubar is
 * left out: desktop apps take their menus from the window, and pages use a
 * Dropdown Menu. Chart is
 * left out for now, together with the blocks built on it (dashboard-01 and
 * the preview / preview-02 showcase blocks). Items that used an excluded one
 * use the replacement instead.
 */
export const FABRICATOR_EXCLUDED_ITEMS: Record<string, string | null> = {
  "native-select": "select",
  "native-select-example": null,
  menubar: null,
  "menubar-example": null,
  chart: null,
  "chart-example": null,
  "dashboard-01": null,
  preview: null,
  "preview-02": null,
}

/**
 * Whether a demo file (`<item>-<intent>.tsx`) belongs to an excluded item.
 * A Fabricator item whose name only starts with an excluded one keeps its
 * demos: `preview-rail-demo.tsx` is Preview Rail's, not the `preview` block's.
 */
export function isFabricatorExcludedDemo(file: string) {
  const isOwnedByFabricatorItem = (excluded: string) =>
    fabricatorItems.some(
      (item) =>
        item.name.length > excluded.length &&
        item.name.startsWith(`${excluded}-`) &&
        file.startsWith(`${item.name}-`)
    )
  return Object.keys(FABRICATOR_EXCLUDED_ITEMS).some(
    (name) => file.startsWith(`${name}-`) && !isOwnedByFabricatorItem(name)
  )
}

/** Items that every Fabricator component installs alongside itself. */
export const FABRICATOR_REQUIRED_ITEMS = ["foundations"]
