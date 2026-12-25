import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ScrollView, View } from "react-native"

import { useAgentChat } from "@/registry/fabricator/shared/hooks/use-agent-chat"
import {
  type AgentReplayRequest,
  type AgentRuntimeInfo,
  createReplayTransport,
} from "@/registry/fabricator/shared/lib/agent-client"
import { AgentChat } from "@/registry/native/ui/agent-chat"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"

// The first three replay turns recorded through the agent runtime; the last
// talks to the runtime on this computer, if it runs.

function AgentChatExample() {
  return (
    <ExampleWrapper>
      <Example title="Claude Code with an approval" className="items-stretch">
        <Frame height={600}>
          <EditChat />
        </Frame>
      </Example>
      <Example title="Not signed in" className="items-stretch">
        <Frame height={440}>
          <SignInChat />
        </Frame>
      </Example>
      <Example title="Runtime not running" className="items-stretch">
        <RuntimeChat />
      </Example>
      <Example title="This computer's agents" className="items-stretch">
        <Frame height={600}>
          <LiveChat />
        </Frame>
      </Example>
    </ExampleWrapper>
  )
}

/**
 * The agents on the computer running the Simulator, through its runtime:
 * `bun apps/web/registry/fabricator/shared/lib/agent-runtime-serve.ts <folder>`
 * there. The iOS Simulator shares the computer's loopback; on the Android
 * emulator, run `adb reverse tcp:4111 tcp:4111` first.
 */
function LiveChat() {
  const controller = useAgentChat()
  return <AgentChat controller={controller} />
}

/** Reads a file, asks before editing it, then answers Allow or Deny. */
function EditChat() {
  const [transport] = React.useState(() => createReplayTransport(EDIT_TURN))
  const controller = useAgentChat({
    transport,
    runtime: runtimeWith(["claude-code"]),
  })
  return (
    <AgentChat
      controller={controller}
      suggestions={[
        {
          label: "Add removeNote to src/notes.js",
          prompt:
            "Add a removeNote(notes, id) function to src/notes.js. Keep it short.",
        },
      ]}
    />
  )
}

/** Cursor's CLI has no login: the notice names the command that signs in. */
function SignInChat() {
  const [transport] = React.useState(() => createReplayTransport(SIGNED_OUT))
  const controller = useAgentChat({
    transport,
    runtime: runtimeWith(["cursor"]),
  })
  return (
    <AgentChat
      controller={controller}
      suggestions={["Reply with exactly five words about notes."]}
    />
  )
}

/** Retry asks the runtime again; one agent here isn't installed. */
function RuntimeChat() {
  const [isRunning, setRunning] = React.useState(false)
  const running = React.useRef(isRunning)
  running.current = isRunning
  // Stands in for the network: `GET /agents` answers only while running.
  const [fetch] = React.useState(
    () =>
      (async () => {
        if (!running.current) throw new TypeError("Network request failed")
        return new Response(
          JSON.stringify(runtimeWith(AGENTS.map((agent) => agent.id))),
          {
            headers: { "content-type": "application/json" },
          }
        )
      }) as typeof globalThis.fetch
  )
  const [transport] = React.useState(() => createReplayTransport(SIGNED_OUT))
  const controller = useAgentChat({ transport, fetch })
  return (
    <View className="gap-3 self-stretch">
      <View className="flex-row items-center gap-2 self-center">
        <Switch
          size="sm"
          checked={isRunning}
          onCheckedChange={setRunning}
          accessibilityLabel="Runtime running"
        />
        <Text className="text-sm">Runtime running</Text>
      </View>
      <Frame height={400}>
        <AgentChat controller={controller} />
      </Frame>
    </View>
  )
}

function Frame({
  height,
  children,
}: {
  height: number
  children: React.ReactNode
}) {
  return (
    <ScrollView.Context value={null}>
      <View
        style={{ height }}
        className="self-stretch overflow-hidden rounded-xl border border-border"
      >
        {children}
      </View>
    </ScrollView.Context>
  )
}

const AGENTS: AgentRuntimeInfo["agents"] = [
  {
    id: "claude-code",
    name: "Claude Code",
    command: "claude",
    signIn: "claude",
    installed: true,
  },
  {
    id: "codex",
    name: "Codex",
    command: "codex",
    signIn: "codex login",
    installed: true,
  },
  {
    id: "cursor",
    name: "Cursor",
    command: "cursor-agent",
    signIn: "cursor-agent login",
    installed: true,
  },
  {
    id: "antigravity",
    name: "Antigravity",
    command: "agy",
    signIn: "agy",
    installed: false,
  },
]

/** What the runtime's `GET /agents` answers, with these agents. */
function runtimeWith(ids: string[]): AgentRuntimeInfo {
  return {
    agents: AGENTS.filter((agent) => ids.includes(agent.id)),
    modes: [
      { id: "ask", name: "Ask first", description: "Asks before every change" },
      {
        id: "edit",
        name: "Auto-edit",
        description: "Edits files, asks for commands",
      },
      {
        id: "full",
        name: "Full access",
        description: "Runs anything without asking",
      },
    ],
    defaultMode: "ask",
  }
}

// Recorded through the agent runtime and trimmed: each request's chunks, with
// when each arrived in milliseconds. The edit asks first, so the turn has two
// endings: one plays after Allow, the other after Deny.
const EDIT_TURN: AgentReplayRequest[] = [
  {
    chunks: [
      {
        t: 0,
        chunk: {
          type: "data-agent-session",
          data: { state: "running" },
          transient: true,
        },
      },
      {
        t: 10,
        chunk: { type: "start", messageMetadata: { agent: "claude-code" } },
      },
      { t: 910, chunk: { type: "start-step" } },
      {
        t: 1810,
        chunk: {
          type: "tool-input-available",
          toolCallId: "read-1",
          toolName: "Read",
          input: { file_path: "src/notes.js" },
          providerExecuted: true,
        },
      },
      {
        t: 1820,
        chunk: {
          type: "tool-output-available",
          toolCallId: "read-1",
          output:
            "1\texport function addNote(notes, text) {\n2\t  return [...notes, { id: notes.length + 1, text, done: false }];\n3\t}\n4\t\n5\texport function toggleNote(notes, id) {\n6\t  return notes.map((note) => (note.id === id ? { ...note, done: !note.done } : note));\n7\t}\n8\t",
          providerExecuted: true,
        },
      },
      { t: 1830, chunk: { type: "finish-step" } },
      { t: 2730, chunk: { type: "start-step" } },
      {
        t: 2740,
        chunk: {
          type: "tool-input-available",
          toolCallId: "edit-1",
          toolName: "Edit",
          input: {
            file_path: "src/notes.js",
            old_string:
              "  return notes.map((note) => (note.id === id ? { ...note, done: !note.done } : note));\n}\n",
            new_string:
              "  return notes.map((note) => (note.id === id ? { ...note, done: !note.done } : note));\n}\n\nexport function removeNote(notes, id) {\n  return notes.filter((note) => note.id !== id);\n}\n",
            replace_all: false,
          },
          providerExecuted: true,
        },
      },
      {
        t: 2750,
        chunk: {
          type: "tool-input-available",
          toolCallId: "file-1",
          toolName: "fileChange",
          input: { event: "modify", path: "src/notes.js" },
          providerExecuted: true,
          providerMetadata: { acp: { toolCallId: "edit-1" } },
          dynamic: true,
        },
      },
      {
        t: 2760,
        chunk: {
          type: "tool-output-available",
          toolCallId: "file-1",
          output: { event: "modify", path: "src/notes.js" },
          providerExecuted: true,
          dynamic: true,
        },
      },
      {
        t: 3000,
        chunk: {
          type: "tool-approval-request",
          approvalId: "approval-1",
          toolCallId: "edit-1",
        },
      },
      { t: 3010, chunk: { type: "finish-step" } },
      {
        t: 3020,
        chunk: {
          type: "data-agent-session",
          data: { state: "awaiting" },
          transient: true,
        },
      },
      {
        t: 3020,
        chunk: {
          type: "finish",
          finishReason: "tool-calls",
          messageMetadata: { finishReason: "tool-calls" },
        },
      },
    ],
  },
  {
    approved: true,
    chunks: [
      {
        t: 0,
        chunk: {
          type: "data-agent-session",
          data: { state: "running" },
          transient: true,
        },
      },
      {
        t: 10,
        chunk: { type: "start", messageMetadata: { agent: "claude-code" } },
      },
      { t: 40, chunk: { type: "start-step" } },
      {
        t: 50,
        chunk: {
          type: "tool-output-available",
          toolCallId: "edit-1",
          output: "The file src/notes.js has been updated successfully.",
        },
      },
      { t: 950, chunk: { type: "start-step" } },
      { t: 960, chunk: { type: "text-start", id: "text-1" } },
      {
        t: 1070,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            "I added `removeNote` to `src/notes.js:9`. It returns a new array without the note that",
        },
      },
      {
        t: 1180,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            " has the given id and leaves the original array unchanged, like the other",
        },
      },
      {
        t: 1290,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            " functions in the file. I haven't run it.\n\n```js\nexport function",
        },
      },
      {
        t: 1400,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            " removeNote(notes, id) {\n  return notes.filter((note) => note",
        },
      },
      {
        t: 1510,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            ".id !== id);\n}\n```\n\nThere's a problem with how ids are made: `addN",
        },
      },
      {
        t: 1620,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            "ote` uses `notes.length + 1`, so two notes can end up with the same id once you remove",
        },
      },
      {
        t: 1730,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta: " one. For example, with notes 1, 2 and 3, removing 1 and",
        },
      },
      {
        t: 1840,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta: " then adding a note gives the new note id 3, the same as an",
        },
      },
      {
        t: 1950,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            " existing note. Then `toggleNote` and `removeNote` would change both not",
        },
      },
      {
        t: 2060,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta:
            "es. Using the highest existing id plus one in `addNote` would fix this. I",
        },
      },
      {
        t: 2170,
        chunk: {
          type: "text-delta",
          id: "text-1",
          delta: " can make that change if you want.",
        },
      },
      { t: 3070, chunk: { type: "text-end", id: "text-1" } },
      { t: 3080, chunk: { type: "finish-step" } },
      {
        t: 3100,
        chunk: {
          type: "data-agent-session",
          data: { state: "idle" },
          transient: true,
        },
      },
      {
        t: 3100,
        chunk: {
          type: "finish",
          finishReason: "stop",
          messageMetadata: { finishReason: "stop" },
        },
      },
    ],
  },
  {
    approved: false,
    chunks: [
      {
        t: 0,
        chunk: {
          type: "data-agent-session",
          data: { state: "running" },
          transient: true,
        },
      },
      {
        t: 10,
        chunk: { type: "start", messageMetadata: { agent: "claude-code" } },
      },
      { t: 30, chunk: { type: "start-step" } },
      {
        t: 40,
        chunk: {
          type: "tool-output-error",
          toolCallId: "edit-1",
          errorText: "User refused permission to run tool",
          providerExecuted: true,
        },
      },
      { t: 940, chunk: { type: "start-step" } },
      { t: 950, chunk: { type: "text-start", id: "text-2" } },
      {
        t: 1060,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            "You declined the edit, so `src/notes.js` hasn't changed. Here",
        },
      },
      {
        t: 1170,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            "'s the function I was going to add at the end of the file:\n\n```",
        },
      },
      {
        t: 1280,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            "js\nexport function removeNote(notes, id) {\n  return notes.filter((",
        },
      },
      {
        t: 1390,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            "note) => note.id !== id);\n}\n```\n\nLike `toggleNote`, it returns a new array and",
        },
      },
      {
        t: 1500,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            " leaves the original alone.\n\nOne thing to know: `addNote` s",
        },
      },
      {
        t: 1610,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            "ets the id to `notes.length + 1`. After a note is removed, the",
        },
      },
      {
        t: 1720,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta: " next note added can get the same id as one that's still in",
        },
      },
      {
        t: 1830,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta: " the list. For example, remove note 1 from `[1, 2]`, add a",
        },
      },
      {
        t: 1940,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta:
            " note, and you have two notes with id 2.\n\nSay the word if you want me to",
        },
      },
      {
        t: 2050,
        chunk: {
          type: "text-delta",
          id: "text-2",
          delta: " make the edit, and whether to fix the id issue too.",
        },
      },
      { t: 2950, chunk: { type: "text-end", id: "text-2" } },
      { t: 2960, chunk: { type: "finish-step" } },
      {
        t: 2970,
        chunk: {
          type: "data-agent-session",
          data: { state: "idle" },
          transient: true,
        },
      },
      {
        t: 2970,
        chunk: {
          type: "finish",
          finishReason: "stop",
          messageMetadata: { finishReason: "stop" },
        },
      },
    ],
  },
]

const SIGNED_OUT: AgentReplayRequest[] = [
  {
    chunks: [
      {
        t: 0,
        chunk: {
          type: "data-agent-session",
          data: { state: "running" },
          transient: true,
        },
      },
      { t: 10, chunk: { type: "start", messageMetadata: { agent: "cursor" } } },
      {
        t: 910,
        chunk: {
          type: "data-agent-notice",
          data: {
            severity: "error",
            code: "sign-in",
            message:
              "Cursor isn't signed in. Sign in once in a terminal, then try again.",
            command: "cursor-agent login",
          },
        },
      },
      {
        t: 910,
        chunk: {
          type: "error",
          errorText:
            "Error: ACP session initialization failed: Authentication required",
        },
      },
    ],
  },
]

export { AgentChatExample }
