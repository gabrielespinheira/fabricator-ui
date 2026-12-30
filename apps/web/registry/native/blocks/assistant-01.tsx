// An AI assistant: someone asks about their data, follows the work and reuses
// the answer. The work is what the screen shows: the steps a reply took, the
// pages it read, and the chart and table it made, which stay open beside the
// conversation where it keeps its width, float over it on a tablet, and rise
// as a drawer on a phone, as on the website. Thread runs each chat, as on the
// website; runAssistantReply stands in for your model.
//
// Each chat's thread lives above the layout, so rotating, the theme switch
// and the panel moving between docked and floating keep the open chat, the
// reply streaming into it and the question being written. The sidebar, the
// artifact's drawer or sheet and the dialogs each close on Android's back
// button while they're open; with nothing open it leaves the block.

import * as React from "react"
import * as Clipboard from "expo-clipboard"
import { View } from "react-native"
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useCSSVariable } from "uniwind"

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
import { DEFAULT_ASSISTANT_MODEL } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-models"
import { runAssistantReply } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-replies"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import {
  type ThreadAttachment,
  type ThreadTree,
} from "@/registry/bases/__base__/lib/thread-model"
import {
  ASSISTANT_ARTIFACT_PANEL,
  AssistantArtifactPanel,
} from "@/registry/native/blocks/assistant-01/components/assistant-artifact-panel"
import {
  type AssistantChatDialog,
  AssistantChatDialogs,
} from "@/registry/native/blocks/assistant-01/components/assistant-chat-dialogs"
import { AssistantChatSearch } from "@/registry/native/blocks/assistant-01/components/assistant-chat-search"
import {
  AssistantComposerSlot,
  useAssistantColumn,
} from "@/registry/native/blocks/assistant-01/components/assistant-column"
import {
  AssistantComposer,
  type AssistantModelSettings,
} from "@/registry/native/blocks/assistant-01/components/assistant-composer"
import { notifyAssistant } from "@/registry/native/blocks/assistant-01/components/assistant-controls"
import { AssistantHeader } from "@/registry/native/blocks/assistant-01/components/assistant-header"
import { AssistantNewChat } from "@/registry/native/blocks/assistant-01/components/assistant-new-chat"
import { AssistantSidebar } from "@/registry/native/blocks/assistant-01/components/assistant-sidebar"
import { AssistantThread } from "@/registry/native/blocks/assistant-01/components/assistant-thread"
import { downloadAssistantFile } from "@/registry/native/blocks/assistant-01/lib/assistant-download"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  AppShell,
  AppShellMain,
  useAppShell,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { useChatInputAttachments } from "@/registry/native/ui/chat-input"

const PLACEHOLDER = ["Ask anything", "Drop a file to analyse it"]

/** The conversation keeps about 560pt of text before the artifact docks. */
const MIN_MAIN_WIDTH = 616

/** The block's own address, which the website's Share link copies. */
const BLOCK_URL = "fabricator-ui://blocks/assistant-01"

function Assistant({ onSignOut }: { onSignOut: () => void }) {
  const assistant = useAssistantChats(ASSISTANT_CHATS)
  const [isSearchOpen, setSearchOpen] = React.useState(false)
  // Kept after closing, so the dialog keeps its title while it animates out.
  const [dialog, setDialog] = React.useState<AssistantChatDialog>({
    kind: "rename",
    chatId: "",
    title: "",
    open: false,
  })

  const openDialog = (kind: AssistantChatDialog["kind"], chatId: string) => {
    const target = assistant.chats.find((entry) => entry.id === chatId)
    if (!target) return
    setDialog({ kind, chatId, title: target.title, open: true })
  }

  const show = (chatId: string | null) => {
    if (chatId) assistant.select(chatId)
    else assistant.startNewChat()
  }

  return (
    <>
      <AssistantSidebar
        chats={assistant.chats}
        activeId={assistant.activeChat?.id ?? null}
        onSelect={show}
        onNewChat={() => show(null)}
        onSearch={() => setSearchOpen(true)}
        onRename={(chatId) => openDialog("rename", chatId)}
        onTogglePin={assistant.togglePin}
        onDelete={(chatId) => openDialog("delete", chatId)}
        onSignOut={onSignOut}
      />
      {/* One thread per chat: switching chats stops the reply that runs,
          and another chat starts with an empty composer. */}
      <AssistantChatView
        key={assistant.threadId}
        chatId={assistant.threadId}
        chat={assistant.activeChat}
        onSave={assistant.save}
        onNewChat={() => show(null)}
        onTogglePin={assistant.togglePin}
        onDialog={openDialog}
      />
      <AssistantChatSearch
        open={isSearchOpen}
        onOpenChange={setSearchOpen}
        chats={assistant.chats}
        onSelect={show}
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
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const column = useAssistantColumn()
  const insets = useSafeAreaInsets()
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const gap = parseNumber(useCSSVariable("--density-16"), 16)
  const [settings, setSettings] = React.useState<AssistantModelSettings>({
    modelId: DEFAULT_ASSISTANT_MODEL,
    effort: null,
  })
  const [artifactId, setArtifactId] = React.useState<string | null>(null)
  // The question being written and the files going with it, kept up here so
  // a rotation, the panel changing places or the first send doesn't drop them.
  const [draft, setDraft] = React.useState("")
  const files = useChatInputAttachments()

  // Leaving a chat stops its reply, so it's saved stopped, not running.
  const stop = React.useEffectEvent(() => thread.stop?.())
  React.useEffect(() => () => stop(), [])

  // The artifact someone opened, or the newest one of the chat.
  const artifacts = getChatArtifacts(thread.messages)
  const artifact =
    artifacts.find((entry) => entry.id === artifactId) ?? artifacts.at(-1)
  const hasMessages = thread.messages.length > 0

  const openArtifact = React.useCallback(
    (id: string) => {
      setArtifactId(id)
      artifactPanel.setOpen(true)
    },
    [artifactPanel]
  )

  const shareLink = () => {
    void Clipboard.setStringAsync(BLOCK_URL).then(() =>
      notifyAssistant("Link copied")
    )
  }

  const send = (text: string, attachments: ThreadAttachment[]) =>
    thread.send({ text, attachments, data: { ...settings } })

  const composerProps = {
    onSend: send,
    draft,
    onDraftChange: setDraft,
    files,
    settings,
    onSettingsChange: setSettings,
    placeholder: PLACEHOLDER,
  }

  // A phone's composer stays at the foot from a new chat to its first reply;
  // elsewhere a new chat holds it under the greeting.
  const isComposerDocked = isPhone || hasMessages
  // On a phone the composer clears the home indicator, until the keyboard
  // covers it. The other sizes' main column is a card that stops above it.
  const composerBottom =
    isPhone && !isKeyboardVisible ? Math.max(gap, insets.bottom) : gap

  const newChatComposer = (
    <AssistantComposer
      {...composerProps}
      status="ready"
      // A phone's keyboard would cover the greeting and the prompts.
      autoFocus={!isPhone}
    />
  )

  return (
    <>
      <AppShellMain>
        <AssistantHeader
          title={chat?.title ?? null}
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
        {/* The conversation and the composer make room for the keyboard. */}
        <KeyboardAvoidingView
          behavior="padding"
          automaticOffset
          style={{ flex: 1 }}
        >
          <View className="min-h-0 flex-1" onLayout={column.onLayout}>
            {hasMessages ? (
              <AssistantThread
                controller={thread}
                column={column.box}
                composerStyle={{ paddingBottom: composerBottom }}
                onOpenArtifact={openArtifact}
                composer={(composer) => (
                  <AssistantComposer
                    {...composerProps}
                    status={composer.status}
                    onStop={composer.onStop}
                    queue={composer.queue}
                    onRecall={composer.onRecall}
                    apiRef={composer.apiRef}
                  />
                )}
              />
            ) : (
              <>
                <AssistantNewChat
                  name={ASSISTANT_USER.firstName}
                  composer={isComposerDocked ? null : newChatComposer}
                  box={column.box}
                  isPhone={isPhone}
                  isWide={column.isWide}
                  onPick={(prompt) => send(prompt, [])}
                />
                {isComposerDocked ? (
                  <AssistantComposerSlot
                    box={column.box}
                    className="shrink-0"
                    style={{ paddingBottom: composerBottom }}
                  >
                    {newChatComposer}
                  </AssistantComposerSlot>
                ) : null}
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </AppShellMain>
      {artifact ? <AssistantArtifactPanel artifact={artifact} /> : null}
    </>
  )
}

export function Assistant01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <AppShell
      storage={null}
      storageKey="assistant-01"
      minMainWidth={MIN_MAIN_WIDTH}
    >
      <Assistant onSignOut={() => onSignOut?.()} />
    </AppShell>
  )
}
