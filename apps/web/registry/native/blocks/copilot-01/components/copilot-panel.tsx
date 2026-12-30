// The copilot beside the page: a small Thread in the App Shell's side panel,
// which becomes a sheet on tablets and a drawer on phones. The composer sits
// at the bottom from the start, so the first message doesn't move it, and
// carries the page as context, so every question is about what's on screen.
import { FileTextIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

import { type CopilotTask } from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import { type ThreadController } from "@/registry/bases/__base__/lib/thread-model"
import {
  COPILOT_COMPONENTS,
  CopilotTasksProvider,
} from "@/registry/native/blocks/copilot-01/components/copilot-proposal"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import {
  ChatInput,
  ChatInputActions,
  ChatInputFooter,
  ChatInputHeader,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/registry/native/ui/chat-input"
import { Text } from "@/registry/native/ui/text"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadSuggestions,
  ThreadViewport,
  useThreadComposer,
  useThreadPlaceholder,
} from "@/registry/native/ui/thread"

export const COPILOT_PANEL = "copilot"

const COPILOT = { id: "copilot", name: "Copilot" }

function CopilotComposer({ page }: { page: string }) {
  const composer = useThreadComposer()
  const placeholder = useThreadPlaceholder("Ask about this page")
  return (
    <ChatInput {...composer}>
      <ChatInputHeader>
        <Badge variant="secondary" accessibilityLabel={`This page, ${page}`}>
          <FileTextIcon />
          This page
        </Badge>
      </ChatInputHeader>
      <ChatInputTextarea
        accessibilityLabel="Message"
        placeholder={placeholder}
      />
      <ChatInputFooter>
        <ChatInputTools />
        <ChatInputActions>
          <ChatInputSubmit />
        </ChatInputActions>
      </ChatInputFooter>
    </ChatInput>
  )
}

export function CopilotPanel({
  controller,
  tasks,
  page,
  suggestions,
}: {
  controller: ThreadController
  tasks: readonly CopilotTask[]
  page: string
  suggestions: string[]
}) {
  const { isFloating } = useShellPanel(COPILOT_PANEL)
  return (
    <AppShellPanel
      id={COPILOT_PANEL}
      label="Copilot"
      defaultOpen
      defaultWidth={380}
    >
      <AppShellPanelHeader>
        <AppShellPanelTitle>Copilot</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      {/* A sheet and a drawer make room for the keyboard themselves. */}
      <KeyboardAvoidingView
        behavior="padding"
        automaticOffset
        enabled={!isFloating}
        style={{ flex: 1, minHeight: 0 }}
      >
        {/* Inside the panel: a sheet and a drawer draw at the app's root, which
            a provider around the panel doesn't reach. */}
        <CopilotTasksProvider tasks={tasks}>
          <Thread
            controller={controller}
            components={COPILOT_COMPONENTS}
            size="sm"
            assistant={COPILOT}
            // In a sheet or a drawer, the conversation sits on its surface.
            className={cn("min-h-0 flex-1", isFloating && "bg-transparent")}
          >
            <ThreadViewport>
              <ThreadEmpty placement="bottom">
                <Text weight="semibold">{`Ask about ${page}`}</Text>
                <ThreadSuggestions suggestions={suggestions} />
              </ThreadEmpty>
              <ThreadMessages />
            </ThreadViewport>
            <ThreadComposer>
              <CopilotComposer page={page} />
            </ThreadComposer>
          </Thread>
        </CopilotTasksProvider>
      </KeyboardAvoidingView>
    </AppShellPanel>
  )
}
