import {
  type BrandIconComponent,
  ClaudeIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons/brands"

// The models the agent can run on, by provider. List the ones your agent
// supports.

export type AgentModel = {
  id: string
  label: string
  /** The name beside send, where the provider's logo already says whose it is. */
  short: string
  context: string
  isFast?: boolean
}

export type AgentProvider = {
  id: string
  label: string
  icon: BrandIconComponent
  models: AgentModel[]
}

export const AGENT_PROVIDERS: AgentProvider[] = [
  {
    id: "anthropic",
    label: "Claude",
    icon: ClaudeIcon,
    models: [
      {
        id: "claude-opus-5-5",
        label: "Claude Opus 5.5",
        short: "Opus 5.5",
        context: "1M",
      },
      {
        id: "claude-sonnet-5-5",
        label: "Claude Sonnet 5.5",
        short: "Sonnet 5.5",
        context: "1M",
      },
      {
        id: "claude-haiku-5-5",
        label: "Claude Haiku 5.5",
        short: "Haiku 5.5",
        context: "1M",
        isFast: true,
      },
    ],
  },
  {
    id: "openai",
    label: "OpenAI",
    icon: OpenaiIcon,
    models: [
      {
        id: "gpt-6.3-astra",
        label: "GPT-6.3 Astra",
        short: "GPT-6.3 Astra",
        context: "1.05M",
      },
      {
        id: "gpt-6-luna",
        label: "GPT-6 Luna",
        short: "GPT-6 Luna",
        context: "1.05M",
        isFast: true,
      },
    ],
  },
]

export const AGENT_EFFORTS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" },
]

export const DEFAULT_AGENT_MODEL = "claude-opus-5-5"
export const DEFAULT_AGENT_EFFORT = "high"

/** What the person picked beside send. */
export type AgentModelSettings = {
  modelId: string
  effort: string | null
}

export function findAgentModel(id: string) {
  for (const provider of AGENT_PROVIDERS) {
    const model = provider.models.find((entry) => entry.id === id)
    if (model) return { provider, model }
  }
  throw new Error(`Unknown model: ${id}`)
}
