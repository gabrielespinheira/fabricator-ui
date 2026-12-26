// Server only. The coding agents `createAgentRuntime` can run, each through
// @ai-sdk/harness-acp and the Agent Client Protocol, on the login the person
// already set up in that agent's own CLI. No preset reads, copies or passes a
// credential: Claude Code and Codex come from locked npm packages that run
// with the person's HOME, and the other agents are the CLIs already on the
// PATH, started through a wrapper that keeps the person's HOME.
import { execFileSync } from "node:child_process"
import { homedir } from "node:os"
import { createACP } from "@ai-sdk/harness-acp"
import { tool } from "ai"
import { z } from "zod"

import { CLAUDE_CODE_SOURCE, CODEX_SOURCE } from "./agent-sources"

type AgentHarness = ReturnType<typeof createACP>

type AgentPreset = {
  /** The id chats and `useAgentChat` use: `claude-code`. */
  id: string
  name: string
  /** The CLI this agent needs on the PATH, which also holds its login. */
  command: string
  /** What the person runs once to sign in. */
  signIn: string
  createHarness: () => AgentHarness
}

const loose = (shape: Record<string, z.ZodType> = {}) => z.looseObject(shape)

/**
 * An agent's own tool, declared so the harness knows it: the bridge then
 * waits for the fields an edit needs (its old and new text) before showing
 * the call.
 */
const native = (name: string, shape?: Record<string, z.ZodType>) => ({
  ...tool({ inputSchema: loose(shape) }),
  nativeName: name,
})

const CLAUDE_CODE_TOOLS = {
  Read: native("Read", { file_path: z.string() }),
  Write: native("Write", { file_path: z.string(), content: z.string() }),
  Edit: native("Edit", {
    file_path: z.string(),
    old_string: z.string(),
    new_string: z.string(),
  }),
  MultiEdit: native("MultiEdit", {
    file_path: z.string(),
    edits: z.array(z.unknown()),
  }),
  NotebookEdit: native("NotebookEdit"),
  Bash: native("Bash", { command: z.string() }),
  BashOutput: native("BashOutput"),
  KillShell: native("KillShell"),
  Glob: native("Glob", { pattern: z.string() }),
  Grep: native("Grep", { pattern: z.string() }),
  WebFetch: native("WebFetch", { url: z.string() }),
  WebSearch: native("WebSearch", { query: z.string() }),
  TodoWrite: native("TodoWrite", { todos: z.array(z.unknown()) }),
  Task: native("Task", { prompt: z.string() }),
  Agent: native("Agent", { prompt: z.string() }),
  ExitPlanMode: native("ExitPlanMode"),
  Skill: native("Skill"),
}

const CODEX_TOOLS = {
  exec_command: native("exec_command", { command: z.unknown() }),
  apply_patch: native("apply_patch"),
  update_plan: native("update_plan"),
  web_search: native("web_search"),
}

/** Claude Code names its MCP tools `mcp__<server>__<tool>`. */
function isMcpToolCall(toolCall: { title?: string | null; _meta?: unknown }) {
  const meta = toolCall._meta as
    { claudeCode?: { toolName?: unknown } } | null | undefined
  const name = meta?.claudeCode?.toolName ?? toolCall.title
  return typeof name === "string" && name.startsWith("mcp__")
}

/** Where a CLI lives on the PATH, or nothing when it isn't installed. */
function findCommand(command: string) {
  try {
    const found = execFileSync(
      process.platform === "win32" ? "where" : "which",
      [command],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    )
    return found.split(/\r?\n/)[0]?.trim() || undefined
  } catch {
    return undefined
  }
}

/**
 * Runs the CLI already installed, as the person. The harness gives an
 * installed agent a private HOME; the wrapper it installs there puts the
 * person's HOME back, so the CLI finds the login it already has.
 */
function installedCommand(command: string) {
  const location = findCommand(command) ?? command
  const wrapper = [
    "#!/usr/bin/env bash",
    `export HOME=${JSON.stringify(homedir())}`,
    `exec ${JSON.stringify(location)} "$@"`,
  ].join("\n")
  return {
    type: "install-command" as const,
    command: [
      `cat > "$HOME/.local/bin/${command}" <<'FABRICATOR_AGENT'`,
      wrapper,
      "FABRICATOR_AGENT",
      `chmod +x "$HOME/.local/bin/${command}"`,
    ].join("\n"),
  }
}

const common = {
  isMcpToolCall,
  // No host tools: the agents bring their own.
  resolveHostToolCall: () => undefined,
  modelMapping: { type: "session-config-option" as const, path: "model" },
}

const claudeCode: AgentPreset = {
  id: "claude-code",
  name: "Claude Code",
  command: "claude",
  signIn: "claude",
  createHarness: () =>
    createACP({
      ...common,
      harnessId: "claude-code",
      source: CLAUDE_CODE_SOURCE,
      executable: "claude-agent-acp",
      builtinTools: CLAUDE_CODE_TOOLS,
      permissionModeMapping: {
        "allow-reads": { type: "session-mode", modeId: "default" },
        "allow-edits": { type: "session-mode", modeId: "acceptEdits" },
        "allow-all": { type: "session-mode", modeId: "bypassPermissions" },
      },
    }),
}

const codex: AgentPreset = {
  id: "codex",
  name: "Codex",
  command: "codex",
  signIn: "codex login",
  createHarness: () =>
    createACP({
      ...common,
      harnessId: "codex",
      source: CODEX_SOURCE,
      executable: "codex-acp",
      builtinTools: CODEX_TOOLS,
    }),
}

const antigravity: AgentPreset = {
  id: "antigravity",
  name: "Antigravity",
  command: "agy",
  signIn: "agy",
  createHarness: () =>
    createACP({
      ...common,
      harnessId: "antigravity",
      source: installedCommand("agy"),
      executable: "agy",
      args: ["acp"],
    }),
}

const grokBuild: AgentPreset = {
  id: "grok-build",
  name: "Grok Build",
  command: "grok",
  signIn: "grok login",
  createHarness: () =>
    createACP({
      ...common,
      harnessId: "grok-build",
      source: installedCommand("grok"),
      executable: "grok",
      args: ["agent", "stdio"],
    }),
}

const cursor: AgentPreset = {
  id: "cursor",
  name: "Cursor",
  command: "cursor-agent",
  signIn: "cursor-agent login",
  createHarness: () =>
    createACP({
      ...common,
      harnessId: "cursor",
      source: installedCommand("cursor-agent"),
      executable: "cursor-agent",
      args: ["acp"],
    }),
}

/** Every preset, in the order a picker lists them. */
const AGENT_PRESETS: readonly AgentPreset[] = [
  claudeCode,
  codex,
  antigravity,
  grokBuild,
  cursor,
]

export {
  AGENT_PRESETS,
  antigravity,
  claudeCode,
  codex,
  cursor,
  findCommand,
  grokBuild,
  installedCommand,
  type AgentHarness,
  type AgentPreset,
}
