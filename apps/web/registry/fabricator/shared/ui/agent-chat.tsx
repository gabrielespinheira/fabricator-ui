"use client"

// Agent Chat: a coding agent's chat on the agent runtime. Thread holds the
// transcript, each reply's work and the approvals in the composer's place;
// Chat Input carries the agent's commands, the context meter and a settings
// button for the agent and its mode. The runtime starts the agent's session
// with both, so they're chosen before the first message and kept after it.
import * as React from "react"
import {
  type BrandIconComponent,
  ClaudeIcon,
  CursorIcon,
  GithubCopilotIcon,
  GoogleIcon,
  GrokIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons/brands"
import { cn } from "cn"

import type { AgentChatController } from "@/registry/bases/__base__/hooks/use-agent-chat"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  type ChatInputCommand,
  ChatInputCommands,
  ChatInputContextMeter,
  ChatInputFooter,
  ChatInputOption,
  ChatInputOptions,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
  formatTokenCount,
} from "@/registry/bases/__base__/ui/chat-input"
import { ContextWindow } from "@/registry/bases/__base__/ui/context-window"
import {
  ModelPicker,
  ModelPickerBack,
  modelPickerContentVariants,
  ModelPickerGroup,
  ModelPickerHeader,
  ModelPickerItem,
  ModelPickerItemMeta,
  ModelPickerItemName,
  ModelPickerSetting,
  ModelPickerViewTrigger,
} from "@/registry/bases/__base__/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import {
  Thread,
  ThreadBanner,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/bases/__base__/ui/thread"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const AgentChatContext = React.createContext<AgentChatController | null>(null)

function useAgentChatContext(part = "useAgentChatContext") {
  const context = React.useContext(AgentChatContext)
  if (!context) throw new Error(`${part} must be used within <AgentChat>`)
  return context
}

/** Each preset's mark. Another agent shows a terminal. */
const AGENT_ICONS: Record<string, BrandIconComponent> = {
  "claude-code": ClaudeIcon,
  codex: OpenaiIcon,
  antigravity: GoogleIcon,
  "grok-build": GrokIcon,
  cursor: CursorIcon,
  "github-copilot": GithubCopilotIcon,
}

function AgentChatAgentIcon({ agent }: { agent: string | undefined }) {
  const Icon = agent ? AGENT_ICONS[agent] : undefined
  if (Icon) return <Icon color="brand" />
  return (
    <IconPlaceholder
      lucide="TerminalIcon"
      tabler="IconTerminal"
      hugeicons="ComputerTerminal01Icon"
      phosphor="TerminalIcon"
      remixicon="RiTerminalLine"
    />
  )
}

/** The runtime's modes, from the one that asks most to the one that never does. */
function AgentChatModeIcon({ mode }: { mode: string | undefined }) {
  if (mode === "full")
    return (
      <IconPlaceholder
        lucide="ShieldOffIcon"
        tabler="IconShieldOff"
        hugeicons="SecurityBlockIcon"
        phosphor="ShieldSlashIcon"
        remixicon="RiShieldLine"
      />
    )
  if (mode === "edit")
    return (
      <IconPlaceholder
        lucide="ShieldCheckIcon"
        tabler="IconShieldCheck"
        hugeicons="SecurityCheckIcon"
        phosphor="ShieldCheckIcon"
        remixicon="RiShieldCheckLine"
      />
    )
  return (
    <IconPlaceholder
      lucide="ShieldIcon"
      tabler="IconShield"
      hugeicons="Shield01Icon"
      phosphor="ShieldIcon"
      remixicon="RiShieldLine"
    />
  )
}

/** Names the transcript after the agent, so two chats on a page differ. */
function getConversationLabel({ runtime, agent }: AgentChatController) {
  const name =
    runtime.status === "ready"
      ? runtime.agents.find((entry) => entry.id === agent)?.name
      : undefined
  return name ? `Conversation with ${name}` : undefined
}

/** What the controller knows about the agent the chat runs. */
function useAgentChatDetails() {
  const { runtime, agent, mode, session, chat } = useAgentChatContext(
    "useAgentChatDetails"
  )
  const info = runtime.status === "ready" ? runtime : undefined
  const current = info?.agents.find((entry) => entry.id === agent)
  const currentMode = info?.modes.find((entry) => entry.id === mode)
  // Live while a turn runs; after it, the last reply's metadata says.
  const usage = [...chat.messages]
    .reverse()
    .find((message) => message.metadata?.usage?.contextWindow)?.metadata?.usage
  const context =
    session.context ??
    (usage?.contextUsed !== undefined && usage.contextWindow
      ? { used: usage.contextUsed, size: usage.contextWindow }
      : undefined)
  const model = session.model
    ? (session.models?.find((entry) => entry.id === session.model)?.name ??
      session.model)
    : undefined
  return { info, current, currentMode, context, model }
}

type ThreadProps = React.ComponentProps<typeof Thread>

type AgentChatProps = React.ComponentProps<"div"> &
  Pick<
    ThreadProps,
    | "assistant"
    | "chain"
    | "approvals"
    | "size"
    | "components"
    | "scrollPosition"
  > & {
    /** From `useAgentChat`. */
    controller: AgentChatController
    /** Starters under the greeting, before the first message. */
    suggestions?: React.ComponentProps<typeof ThreadSuggestions>["suggestions"]
  }

/**
 * A whole agent chat. Without children it renders the greeting, the
 * transcript and the composer; children replace them inside the Thread.
 */
function AgentChat({
  controller,
  suggestions,
  assistant,
  chain,
  approvals,
  size,
  components,
  scrollPosition,
  className,
  children,
  ...props
}: AgentChatProps) {
  return (
    <AgentChatContext.Provider value={controller}>
      <div
        data-slot="agent-chat"
        data-agent={controller.agent}
        data-mode={controller.mode}
        data-runtime={controller.runtime.status}
        className={cn(
          "cn-agent-chat flex size-full min-h-0 flex-col",
          className
        )}
        {...props}
      >
        <Thread
          controller={controller.thread}
          assistant={assistant}
          chain={chain}
          approvals={approvals}
          size={size}
          components={components}
          scrollPosition={scrollPosition}
        >
          {children ?? (
            <>
              <ThreadViewport aria-label={getConversationLabel(controller)}>
                <ThreadEmpty>
                  <AgentChatGreeting />
                  {suggestions?.length ? (
                    <ThreadSuggestions suggestions={suggestions} />
                  ) : null}
                </ThreadEmpty>
                <ThreadMessages />
              </ThreadViewport>
              <ThreadComposer>
                <AgentChatBanner />
                <AgentChatComposer />
              </ThreadComposer>
            </>
          )}
        </Thread>
      </div>
    </AgentChatContext.Provider>
  )
}

/** "What should Claude Code work on?" until the first message. */
function AgentChatGreeting({
  className,
  children,
  ...props
}: React.ComponentProps<"p">) {
  const { current } = useAgentChatDetails()
  return (
    <p
      data-slot="agent-chat-greeting"
      className={cn("cn-agent-chat-greeting", className)}
      {...props}
    >
      {children ??
        (current
          ? `What should ${current.name} work on?`
          : "What should we work on?")}
    </p>
  )
}

/** A line over the composer when the runtime isn't running, with Retry. */
function AgentChatBanner({ children }: { children?: React.ReactNode }) {
  const { runtime } = useAgentChatContext("AgentChatBanner")
  if (runtime.status !== "offline" && !children) return null
  return (
    <ThreadBanner data-slot="agent-chat-banner">
      {runtime.status === "offline" ? (
        <>
          <span className="cn-agent-chat-banner-text">
            The agent runtime isn't running.
          </span>
          <Button variant="ghost" size="xs" onClick={runtime.refresh}>
            Retry
          </Button>
        </>
      ) : null}
      {children}
    </ThreadBanner>
  )
}

/**
 * Chat Input for the agent: its slash commands once the session reports
 * them, the context meter, the agent's settings and send. Children go in
 * the tools, at the start of the footer.
 */
function AgentChatComposer({
  placeholder,
  children,
}: {
  /** "Ask Claude Code" by default. */
  placeholder?: string | readonly string[]
  children?: React.ReactNode
}) {
  const { session } = useAgentChatContext("AgentChatComposer")
  const { current } = useAgentChatDetails()
  const composer = useThreadComposer()
  const commands = React.useMemo<ChatInputCommand[]>(
    () =>
      (session.commands ?? []).map((command) => ({
        value: command.name,
        description: command.description,
      })),
    [session.commands]
  )
  const names = React.useMemo(
    () => new Set(commands.map((command) => `/${command.value}`)),
    [commands]
  )
  const ask = current ? `Ask ${current.name}` : "Ask the agent"
  return (
    <ChatInput {...composer} data-slot="agent-chat-composer">
      <ChatInputTextarea
        aria-label="Message"
        placeholder={
          placeholder ?? (commands.length ? [ask, "/ for commands"] : ask)
        }
        mentions={commands.length ? ["/"] : undefined}
        isKnownMention={(mention) => names.has(mention)}
        mentionChips
      />
      {commands.length ? <ChatInputCommands commands={commands} /> : null}
      <ChatInputFooter>
        <ChatInputTools>{children}</ChatInputTools>
        <ChatInputActions>
          <AgentChatContextMeter />
          <AgentChatSettings />
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

/** The ring fills as the agent's context window does; it opens the numbers. */
function AgentChatContextMeter() {
  const { current, context, model } = useAgentChatDetails()
  if (!context) return null
  return (
    <Popover>
      <PopoverTrigger
        render={
          <ChatInputContextMeter
            data-slot="agent-chat-context-meter"
            value={context.size ? context.used / context.size : 0}
            label={formatTokenCount(context.used)}
          />
        }
      />
      <PopoverContent side="top" align="end" className="w-80">
        <ContextWindow
          model={model ?? current?.name}
          limit={context.size}
          categories={[
            { id: "chat", label: "This chat", tokens: context.used },
          ]}
        />
      </PopoverContent>
    </Popover>
  )
}

/**
 * The agent and its mode beside send. Before the first message both can
 * change; after it the popover shows them, and the model the agent reports.
 */
function AgentChatSettings() {
  const { agent, mode, setAgent, setMode, isStarted } =
    useAgentChatContext("AgentChatSettings")
  const { info, current, currentMode, model } = useAgentChatDetails()
  const [isOpen, setOpen] = React.useState(false)
  const [view, setView] = React.useState<"settings" | "agents" | "modes">(
    "settings"
  )
  const name = current?.name ?? "Agent"
  const label = currentMode
    ? `Agent: ${name}, ${currentMode.name}`
    : `Agent: ${name}`

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setOpen(open)
        if (open) setView("settings")
      }}
    >
      <PopoverTrigger
        disabled={!info}
        render={
          <ChatInputButton
            data-slot="agent-chat-settings"
            aria-label={label}
            className="cn-agent-chat-settings"
          />
        }
      >
        <AgentChatAgentIcon agent={agent} />
        <span className="cn-agent-chat-settings-name @max-md/chat-input:hidden">
          {name}
        </span>
        <span aria-hidden className="cn-agent-chat-settings-mode flex">
          <AgentChatModeIcon mode={mode} />
        </span>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Agent settings"
        side="top"
        align="end"
        sideOffset={10}
        className={cn(
          modelPickerContentVariants(),
          "w-80 bg-surface-5 shadow-surface-5"
        )}
      >
        {view === "agents" && info ? (
          <ModelPicker className="max-h-80">
            <ModelPickerHeader>
              <ModelPickerBack onClick={() => setView("settings")}>
                Agent
              </ModelPickerBack>
            </ModelPickerHeader>
            <ModelPickerGroup>
              {info.agents.map((entry) => (
                <ModelPickerItem
                  key={entry.id}
                  selected={entry.id === agent}
                  disabled={!entry.installed}
                  onClick={() => {
                    setAgent(entry.id)
                    setView("settings")
                  }}
                >
                  <AgentChatAgentIcon agent={entry.id} />
                  <ModelPickerItemName>{entry.name}</ModelPickerItemName>
                  {entry.installed ? null : (
                    <ModelPickerItemMeta>Not installed</ModelPickerItemMeta>
                  )}
                </ModelPickerItem>
              ))}
            </ModelPickerGroup>
          </ModelPicker>
        ) : view === "modes" && info ? (
          <ModelPicker>
            <ModelPickerHeader>
              <ModelPickerBack onClick={() => setView("settings")}>
                Permissions
              </ModelPickerBack>
            </ModelPickerHeader>
            <ChatInputOptions
              aria-label="Permissions"
              value={mode}
              onValueChange={setMode}
            >
              {info.modes.map((entry) => (
                <ChatInputOption
                  key={entry.id}
                  value={entry.id}
                  icon={<AgentChatModeIcon mode={entry.id} />}
                  label={entry.name}
                  description={entry.description}
                  onClick={() => setView("settings")}
                />
              ))}
            </ChatInputOptions>
          </ModelPicker>
        ) : (
          <ModelPicker>
            <ModelPickerHeader>
              <ModelPickerViewTrigger
                aria-label={`Agent: ${name}`}
                disabled={isStarted}
                onClick={() => setView("agents")}
              >
                <AgentChatAgentIcon agent={agent} />
                <span>{name}</span>
              </ModelPickerViewTrigger>
            </ModelPickerHeader>
            {model ? (
              <ModelPickerSetting label="Model">
                <span className="cn-agent-chat-settings-value truncate">
                  {model}
                </span>
              </ModelPickerSetting>
            ) : null}
            <ModelPickerSetting label="Permissions">
              <ModelPickerViewTrigger
                aria-label={`Permissions: ${currentMode?.name ?? "Default"}`}
                disabled={isStarted}
                onClick={() => setView("modes")}
              >
                <AgentChatModeIcon mode={mode} />
                <span>{currentMode?.name ?? "Default"}</span>
              </ModelPickerViewTrigger>
            </ModelPickerSetting>
            {isStarted ? (
              <p
                data-slot="agent-chat-settings-note"
                className="cn-agent-chat-settings-note"
              >
                A chat keeps the agent and permissions it started with. Start a
                new chat to change them.
              </p>
            ) : null}
          </ModelPicker>
        )}
      </PopoverContent>
    </Popover>
  )
}

export {
  AgentChat,
  AgentChatBanner,
  AgentChatComposer,
  AgentChatContextMeter,
  AgentChatGreeting,
  AgentChatSettings,
  useAgentChatContext,
}
