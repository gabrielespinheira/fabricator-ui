"use client"

import * as React from "react"

import { AgentModelPicker } from "@/registry/bases/__base__/blocks/agent-01/components/agent-model-picker"
import { findAgentModel } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-models"
import { parseGoalCommand } from "@/registry/bases/__base__/blocks/agent-01/lib/agent-session-model"
import { type ThreadUsageCategory } from "@/registry/bases/__base__/lib/thread-model"
import {
  ChatInput,
  ChatInputActions,
  ChatInputCommands,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  formatTokenCount,
  type ChatInputApi,
  type ChatInputCommand,
  type ChatInputPart,
  type ChatInputStatus,
} from "@/registry/bases/__base__/ui/chat-input"
import { ContextWindow } from "@/registry/bases/__base__/ui/context-window"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Chat Input for a coding agent: / opens the commands (a goal, the project's
// skills), the context meter opens what fills the window, and the model
// picker sits beside send. Sending while the agent works queues the message.

export type AgentModelSettings = {
  modelId: string
  effort: string | null
}

export type AgentUsage = {
  used: number
  limit?: number
  categories: ThreadUsageCategory[]
}

const COMMANDS: ChatInputCommand[] = [
  {
    value: "goal",
    description: "Keep working toward an objective until it's done",
    icon: (
      <IconPlaceholder
        lucide="TargetIcon"
        tabler="IconTarget"
        hugeicons="Target02Icon"
        phosphor="TargetIcon"
        remixicon="RiFocus3Line"
      />
    ),
  },
  ...[
    ["code-review", "Review the current diff for bugs"],
    ["simplify", "Clean up the code that changed"],
    ["write-tests", "Write tests for what changed"],
  ].map(([value, description]): ChatInputCommand => ({
    value: value!,
    kind: "skill",
    description,
    icon: (
      <IconPlaceholder
        lucide="WandSparklesIcon"
        tabler="IconWand"
        hugeicons="MagicWand01Icon"
        phosphor="MagicWandIcon"
        remixicon="RiMagicLine"
      />
    ),
  })),
]

const COMMAND_NAMES = new Set(COMMANDS.map((command) => `/${command.value}`))

const PLACEHOLDER = ["Ask, or / for commands", "/goal sets an objective"]
// Only while a reply runs does sending queue, so only then can ↑ recall one.
const PLACEHOLDER_QUEUE = [...PLACEHOLDER, "↑ edits the last queued message"]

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
        placeholder={queue ? PLACEHOLDER_QUEUE : PLACEHOLDER}
        mentions={["/"]}
        isKnownMention={(mention) => COMMAND_NAMES.has(mention)}
      />
      <ChatInputCommands commands={COMMANDS} />
      <ChatInputFooter>
        <ChatInputActions>
          {usage && (
            <AgentContextMeter usage={usage} modelId={settings.modelId} />
          )}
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
      <PopoverContent side="top" align="end" className="w-80">
        <ContextWindow
          model={model.label}
          limit={usage.limit}
          categories={usage.categories}
        />
      </PopoverContent>
    </Popover>
  )
}
