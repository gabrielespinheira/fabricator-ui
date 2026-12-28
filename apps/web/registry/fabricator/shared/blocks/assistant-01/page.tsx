"use client"

import * as React from "react"

import {
  ASSISTANT_ARTIFACT_PANEL,
  AssistantArtifactPanel,
} from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-artifact-panel"
import {
  type AssistantChatDialog,
  AssistantChatDialogs,
} from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-chat-dialogs"
import { AssistantChatSearch } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-chat-search"
import { AssistantColumn } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-column"
import {
  AssistantComposer,
  type AssistantModelSettings,
} from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-composer"
import { notifyAssistant } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-controls"
import { AssistantHeader } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-header"
import { AssistantNewChat } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-new-chat"
import {
  ASSISTANT_SEARCH_SHORTCUT,
  AssistantSidebar,
} from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-sidebar"
import { AssistantThread } from "@/registry/bases/__base__/blocks/assistant-01/components/assistant-thread"
import { useAssistantChats } from "@/registry/bases/__base__/blocks/assistant-01/hooks/use-assistant-chats"
import {
  type AssistantChat,
  formatChatAsMarkdown,
  getChatArtifacts,
  toMarkdownFileName,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import {
  ASSISTANT_CHATS,
  ASSISTANT_USER,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chats"
import { downloadAssistantFile } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-download"
import { DEFAULT_ASSISTANT_MODEL } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-models"
import { runAssistantReply } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-replies"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import {
  type ThreadAttachment,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useShellPanel,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"

// An AI assistant: someone asks about their data, follows the work and reuses
// the answer. The work is what the screen shows: the steps a reply took, the
// pages it read, and the chart and table it made, which stay open beside the
// conversation. Thread runs each chat; runAssistantReply stands in for your
// model. Mount your Toaster once in the app's layout.

const PLACEHOLDER = ["Ask anything", "Drop a file to analyse it"] as const

/** The conversation keeps about 560px of text before the artifact docks. */
const MIN_MAIN_WIDTH = 616

export default function AssistantPage() {
  return (
    <AppShell storageKey="assistant-01" minMainWidth={MIN_MAIN_WIDTH}>
      <Assistant />
    </AppShell>
  )
}

function Assistant() {
  const assistant = useAssistantChats(ASSISTANT_CHATS)
  const [isSearchOpen, setSearchOpen] = React.useState(false)
  // Kept after closing, so the dialog keeps its title while it animates out.
  const [dialog, setDialog] = React.useState<AssistantChatDialog>({
    kind: "rename",
    chatId: "",
    title: "",
    open: false,
  })

  useShellShortcut(
    {
      id: "assistant.search",
      keys: ASSISTANT_SEARCH_SHORTCUT,
      label: "Search chats",
      allowInInputs: true,
    },
    () => setSearchOpen(true)
  )

  const openDialog = (kind: AssistantChatDialog["kind"], chatId: string) => {
    const target = assistant.chats.find((entry) => entry.id === chatId)
    if (!target) return
    setDialog({ kind, chatId, title: target.title, open: true })
  }

  return (
    <>
      <AssistantSidebar
        chats={assistant.chats}
        activeId={assistant.activeChat?.id ?? null}
        onSelect={assistant.select}
        onNewChat={assistant.startNewChat}
        onSearch={() => setSearchOpen(true)}
        onRename={(chatId) => openDialog("rename", chatId)}
        onTogglePin={assistant.togglePin}
        onDelete={(chatId) => openDialog("delete", chatId)}
      />
      {/* One thread per chat: switching chats stops the reply that runs. */}
      <AssistantChatView
        key={assistant.threadId}
        chatId={assistant.threadId}
        chat={assistant.activeChat}
        onSave={assistant.save}
        onNewChat={assistant.startNewChat}
        onTogglePin={assistant.togglePin}
        onDialog={openDialog}
      />
      <AssistantChatSearch
        open={isSearchOpen}
        onOpenChange={setSearchOpen}
        chats={assistant.chats}
        onSelect={assistant.select}
      />
      <AssistantChatDialogs
        dialog={dialog}
        onClose={() => setDialog((current) => ({ ...current, open: false }))}
        onRename={(title) => assistant.rename(dialog.chatId, title)}
        onDelete={() => assistant.remove(dialog.chatId)}
      />
    </>
  )
}

function AssistantChatView({
  chatId,
  chat,
  onSave,
  onNewChat,
  onTogglePin,
  onDialog,
}: {
  chatId: string
  chat: AssistantChat | null
  onSave: (chatId: string, tree: ThreadTree) => void
  onNewChat: () => void
  onTogglePin: (chatId: string) => void
  onDialog: (kind: AssistantChatDialog["kind"], chatId: string) => void
}) {
  const thread = useLocalThread({
    // Read once: the key gives each chat its own thread.
    initial: chat ? { tree: chat.tree } : undefined,
    run: runAssistantReply,
    onChange: (tree) => onSave(chatId, tree),
  })
  const artifactPanel = useShellPanel(ASSISTANT_ARTIFACT_PANEL)
  const [settings, setSettings] = React.useState<AssistantModelSettings>({
    modelId: DEFAULT_ASSISTANT_MODEL,
    effort: null,
  })
  const [artifactId, setArtifactId] = React.useState<string | null>(null)

  // Leaving a chat stops its reply, so it's saved stopped, not running.
  const stop = React.useEffectEvent(() => thread.stop?.())
  React.useEffect(() => () => stop(), [])

  // The artifact someone opened, or the newest one of the chat.
  const artifacts = getChatArtifacts(thread.messages)
  const artifact =
    artifacts.find((entry) => entry.id === artifactId) ?? artifacts.at(-1)
  const title = chat?.title ?? null

  const openArtifact = React.useCallback(
    (id: string) => {
      setArtifactId(id)
      artifactPanel.setOpen(true)
    },
    [artifactPanel]
  )

  const shareLink = () => {
    void navigator.clipboard
      .writeText(window.location.href)
      .then(() => notifyAssistant("Link copied"))
  }

  const send = (text: string, attachments: ThreadAttachment[]) =>
    thread.send({ text, attachments, data: { ...settings } })

  const composerProps = {
    onSend: send,
    settings,
    onSettingsChange: setSettings,
    placeholder: PLACEHOLDER,
  }

  return (
    <>
      <AppShellMain>
        <AssistantHeader
          title={title}
          artifactTitle={artifact?.title}
          menu={{
            isPinned: chat?.isPinned ?? false,
            onRename: () => chat && onDialog("rename", chat.id),
            onTogglePin: () => chat && onTogglePin(chat.id),
            onShare: shareLink,
            onExport: () =>
              chat &&
              downloadAssistantFile(
                toMarkdownFileName(chat.title),
                "text/markdown",
                formatChatAsMarkdown(chat.title, thread.messages)
              ),
            onDelete: () => chat && onDialog("delete", chat.id),
          }}
          onNewChat={onNewChat}
        />
        <AppShellContent className="flex flex-col overflow-hidden">
          <AssistantColumn>
            {thread.messages.length > 0 ? (
              <AssistantThread
                controller={thread}
                onOpenArtifact={openArtifact}
                composer={(composer) => (
                  <AssistantComposer
                    {...composerProps}
                    status={composer.status}
                    onStop={composer.onStop}
                    queue={composer.queue}
                    onRecall={composer.onRecall}
                    apiRef={composer.apiRef}
                    // The words under a running reply stay as they are.
                    placeholder={PLACEHOLDER[0]}
                  />
                )}
              />
            ) : (
              <AssistantNewChat
                name={ASSISTANT_USER.firstName}
                composer={
                  <AssistantComposer
                    {...composerProps}
                    status="ready"
                    autoFocus
                  />
                }
                onPick={(prompt) => send(prompt, [])}
              />
            )}
          </AssistantColumn>
        </AppShellContent>
      </AppShellMain>
      {artifact && <AssistantArtifactPanel artifact={artifact} />}
    </>
  )
}
