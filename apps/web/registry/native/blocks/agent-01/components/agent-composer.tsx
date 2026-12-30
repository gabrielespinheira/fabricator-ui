// Chat Input for a coding agent: / opens the commands (a goal, the project's
// skills), the context meter opens what fills the window, and the model
// picker sits beside send. Sending while the agent works queues the message.
import * as React from "react"
import { TargetIcon, WandSparklesIcon } from "@fabricator-ui/icons-react-native"

import {
  AGENT_COMMANDS,
  AGENT_PLACEHOLDER,
  isAgentCommand,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-commands"
import {
  type AgentModelSettings,
  findAgentModel,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-models"
import {
  type AgentUsage,
  parseGoalCommand,
} from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { AgentModelPicker } from "@/registry/native/blocks/agent-01/components/agent-model-picker"
import {
  ChatInput,
  ChatInputActions,
  type ChatInputApi,
  type ChatInputCommand,
  ChatInputCommands,
  ChatInputContextMeter,
  ChatInputFooter,
  type ChatInputPart,
  type ChatInputStatus,
  ChatInputSubmit,
  ChatInputTextarea,
  formatTokenCount,
} from "@/registry/native/ui/chat-input"
import { ContextWindow } from "@/registry/native/ui/context-window"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { useThreadPlaceholder } from "@/registry/native/ui/thread"

const COMMANDS = AGENT_COMMANDS.map((command): ChatInputCommand => ({
  ...command,
  icon: command.kind === "skill" ? <WandSparklesIcon /> : <TargetIcon />,
}))

export function AgentComposer({
  status,
  onSubmit,
  onStop,
  queue,
  onRecall,
  apiRef,
  onGoal,
  usage,
  settings,
  onSettingsChange,
}: {
  status: ChatInputStatus
  onSubmit: (value: string, parts?: readonly ChatInputPart[]) => void
  onStop?: () => void
  /** Sending while a reply runs queues the message. */
  queue?: boolean
  onRecall?: () => void
  apiRef?: React.Ref<ChatInputApi>
  /** `/goal <objective>` sets the session's goal instead of sending. */
  onGoal: (objective: string) => void
  usage?: AgentUsage
  settings: AgentModelSettings
  onSettingsChange: (settings: AgentModelSettings) => void
}) {
  // While the agent waits for an answer, what the person types answers it.
  const placeholder = useThreadPlaceholder(AGENT_PLACEHOLDER)
  return (
    <ChatInput
      status={status}
      onStop={onStop}
      queue={queue}
      onRecall={onRecall}
      apiRef={apiRef}
      onSubmit={(value, parts) => {
        const objective = parseGoalCommand(value.trim())
        if (objective) return onGoal(objective)
        onSubmit(value, parts)
      }}
    >
      <ChatInputTextarea
        aria-label="Message"
        placeholder={placeholder}
        mentions={["/"]}
        isKnownMention={isAgentCommand}
      />
      <ChatInputCommands commands={COMMANDS} />
      <ChatInputFooter>
        <ChatInputActions>
          {usage ? (
            <AgentContextMeter usage={usage} modelId={settings.modelId} />
          ) : null}
          <AgentModelPicker
            modelId={settings.modelId}
            onModelChange={(modelId) =>
              onSettingsChange({ ...settings, modelId })
            }
            effort={settings.effort}
            onEffortChange={(effort) =>
              onSettingsChange({ ...settings, effort })
            }
          />
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

/** The ring fills with the context used; it opens what fills it. */
function AgentContextMeter({
  usage,
  modelId,
}: {
  usage: AgentUsage
  modelId: string
}) {
  const { model } = findAgentModel(modelId)
  return (
    <Popover>
      <PopoverTrigger
        render={
          <ChatInputContextMeter
            value={usage.limit ? usage.used / usage.limit : 0}
            label={formatTokenCount(usage.used)}
          />
        }
      />
      <PopoverContent
        accessibilityLabel="Context window"
        side="top"
        align="end"
        className="w-80"
      >
        <ContextWindow
          model={model.label}
          limit={usage.limit}
          categories={usage.categories}
        />
      </PopoverContent>
    </Popover>
  )
}
