import * as React from "react"
import {
  ShieldCheckIcon,
  ShieldIcon,
  ShieldOffIcon,
  TerminalIcon,
} from "@fabricator-ui/icons-react-native"
import {
  type BrandIconComponent,
  ClaudeIcon,
  CursorIcon,
  GithubCopilotIcon,
  GoogleIcon,
  GrokIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons-react-native/brands"
import { cn } from "cn"
import { View } from "react-native"

import type { AgentChatController } from "@/registry/fabricator/shared/hooks/use-agent-chat"
import { Button } from "@/registry/native/ui/button"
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
  useChatInputState,
} from "@/registry/native/ui/chat-input"
import { ContextWindow } from "@/registry/native/ui/context-window"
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
} from "@/registry/native/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadBanner,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  type ThreadProps,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
} from "@/registry/native/ui/thread"

// Agent Chat: a coding agent's chat on the agent runtime. Thread holds the
// transcript, each reply's work and the approvals in the composer's place;
// Chat Input carries the agent's commands, the context meter and a settings
// button for the agent and its mode. The runtime starts the agent's session
// with both, so they're chosen before the first message and kept after it.
// `useAgentChat` streams through Expo's global `fetch`; an app that keeps
// React Native's own, which can't stream, passes `fetch` from `expo/fetch`.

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
  return Icon ? <Icon color="brand" /> : <TerminalIcon />
}

/** The runtime's modes, from the one that asks most to the one that never does. */
function AgentChatModeIcon({ mode }: { mode: string | undefined }) {
  if (mode === "full") return <ShieldOffIcon />
  if (mode === "edit") return <ShieldCheckIcon />
  return <ShieldIcon />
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

type AgentChatProps = React.ComponentProps<typeof View> &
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
      <View
        data-slot="agent-chat"
        data-agent={controller.agent}
        data-mode={controller.mode}
        data-runtime={controller.runtime.status}
        className={cn("cn-agent-chat min-h-0 flex-1", className)}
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
      </View>
    </AgentChatContext.Provider>
  )
}

/** "What should Claude Code work on?" until the first message. */
function AgentChatGreeting({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { current } = useAgentChatDetails()
  return (
    <Text
      role="heading"
      data-slot="agent-chat-greeting"
      className={cn("cn-agent-chat-greeting", className)}
      {...props}
    >
      {children ??
        (current
          ? `What should ${current.name} work on?`
          : "What should we work on?")}
    </Text>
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
          <Text className="cn-agent-chat-banner-text flex-1">
            The agent runtime isn't running.
          </Text>
          <Button variant="ghost" size="xs" onPress={runtime.refresh}>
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
  const { isNarrow } = useChatInputState()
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
            accessibilityLabel={label}
            className="cn-agent-chat-settings"
          />
        }
      >
        <AgentChatAgentIcon agent={agent} />
        {isNarrow ? null : (
          <Text className="cn-agent-chat-settings-name">{name}</Text>
        )}
        <TextStyle className="cn-agent-chat-settings-mode">
          <AgentChatModeIcon mode={mode} />
        </TextStyle>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        className={modelPickerContentVariants({
          className: "w-80 bg-surface-5 shadow-surface-5",
        })}
      >
        {view === "agents" && info ? (
          <ModelPicker>
            <ModelPickerHeader>
              <ModelPickerBack onPress={() => setView("settings")}>
                Agent
              </ModelPickerBack>
            </ModelPickerHeader>
            <ModelPickerGroup>
              {info.agents.map((entry) => (
                <ModelPickerItem
                  key={entry.id}
                  selected={entry.id === agent}
                  disabled={!entry.installed}
                  onPress={() => {
                    setAgent(entry.id)
                    setView("settings")
                  }}
                >
                  <AgentChatAgentIcon agent={entry.id} />
                  <ModelPickerItemName>{entry.name}</ModelPickerItemName>
                  {entry.installed ? null : (
                    <ModelPickerItemMeta>
                      <Text>Not installed</Text>
                    </ModelPickerItemMeta>
                  )}
                </ModelPickerItem>
              ))}
            </ModelPickerGroup>
          </ModelPicker>
        ) : view === "modes" && info ? (
          <ModelPicker>
            <ModelPickerHeader>
              <ModelPickerBack onPress={() => setView("settings")}>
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
                  onPress={() => setView("settings")}
                />
              ))}
            </ChatInputOptions>
          </ModelPicker>
        ) : (
          <ModelPicker>
            <ModelPickerHeader>
              <ModelPickerViewTrigger
                accessibilityLabel={`Agent: ${name}`}
                disabled={isStarted}
                onPress={() => setView("agents")}
              >
                <AgentChatAgentIcon agent={agent} />
                <Text>{name}</Text>
              </ModelPickerViewTrigger>
            </ModelPickerHeader>
            {model ? (
              <ModelPickerSetting label="Model">
                <Text
                  numberOfLines={1}
                  className="cn-agent-chat-settings-value shrink"
                >
                  {model}
                </Text>
              </ModelPickerSetting>
            ) : null}
            <ModelPickerSetting label="Permissions">
              <ModelPickerViewTrigger
                accessibilityLabel={`Permissions: ${currentMode?.name ?? "Default"}`}
                disabled={isStarted}
                onPress={() => setView("modes")}
              >
                <AgentChatModeIcon mode={mode} />
                <Text>{currentMode?.name ?? "Default"}</Text>
              </ModelPickerViewTrigger>
            </ModelPickerSetting>
            {isStarted ? (
              <Text
                data-slot="agent-chat-settings-note"
                className="cn-agent-chat-settings-note"
              >
                A chat keeps the agent and permissions it started with. Start a
                new chat to change them.
              </Text>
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
