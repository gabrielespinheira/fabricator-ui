// What the composer offers behind /, and the prompts a new session starts
// from. List your agent's own commands and the project's skills.

export type AgentCommand = {
  /** The name after the slash. */
  value: string
  description: string
  /** One of the project's skills, or a command of the app. */
  kind: "command" | "skill"
}

export const AGENT_COMMANDS: readonly AgentCommand[] = [
  {
    value: "goal",
    description: "Keep working toward an objective until it's done",
    kind: "command",
  },
  {
    value: "code-review",
    description: "Review the current diff for bugs",
    kind: "skill",
  },
  {
    value: "simplify",
    description: "Clean up the code that changed",
    kind: "skill",
  },
  {
    value: "write-tests",
    description: "Write tests for what changed",
    kind: "skill",
  },
]

const COMMAND_NAMES = new Set(
  AGENT_COMMANDS.map((command) => `/${command.value}`)
)

/** Whether a word in the draft is one of the commands, which colours it. */
export function isAgentCommand(mention: string) {
  return COMMAND_NAMES.has(mention)
}

export const AGENT_PLACEHOLDER = "Ask, or / for commands"

export const AGENT_SUGGESTIONS = [
  "Drafts vanish when a file upload fails. Fix it and add a test.",
  "Find what slowed the nightly build",
  "Write tests for the upload retry",
]
